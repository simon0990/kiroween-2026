import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { demoPage, encodePage } from '../dist/pager.mjs';
import { handleHandoffs } from '../server/handoffs.mjs';

const origin = 'https://pager.example';
const collection = '/api/handoffs';
const page = demoPage(Date.UTC(2026, 10, 30, 4));
const snapshot = encodePage(page);
const migration = readFileSync(new URL('../drizzle/0000_handoffs.sql', import.meta.url), 'utf8');

function setup(t, afterRead) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(migration);

  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...values) {
          return {
            async first() {
              const row = statement.get(...values) ?? null;
              if (afterRead) await afterRead();
              return row;
            },
            async run() {
              return { success: true, meta: statement.run(...values) };
            },
          };
        },
      };
    },
  };

  async function request(path, { body, token, method = body === undefined ? 'GET' : 'POST', ...options } = {}) {
    const headers = new Headers(options.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    const req = new Request(origin + path, { ...options, method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const response = await handleHandoffs(req, db);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    return { status: response.status, data: await response.json() };
  }

  const create = (role = 'sender') => request(collection, { body: { snapshot, role } });
  const get = (id, token) => request(`${collection}/${id}`, { token });
  const action = (id, token, body) => request(`${collection}/${id}/actions`, { token, body });
  return { sqlite, db, request, create, get, action };
}

test('creates a handoff with independently verifiable role tokens and stores only their digests', async (t) => {
  const { sqlite, create, get } = setup(t);
  const { status, data } = await create('recipient');
  assert.equal(status, 201);
  const { id, token, inviteToken, role } = data;
  assert.match(id, /^[0-9a-f]{32}$/u);
  assert.match(token, /^[0-9a-f]{64}$/u);
  assert.match(inviteToken, /^[0-9a-f]{64}$/u);
  assert.notEqual(token, inviteToken);
  assert.equal(role, 'recipient');
  assert.deepEqual(data.page, page);

  const row = sqlite.prepare('SELECT * FROM handoffs WHERE id = ?').get(id);
  const digest = (value) => createHash('sha256').update(value).digest('hex');
  assert.equal(row.sender_token_hash, digest(inviteToken));
  assert.equal(row.recipient_token_hash, digest(token));
  assert.equal(row.revision, page.events.length);
  assert.deepEqual(JSON.parse(row.page_json), page);
  assert.equal(JSON.stringify(row).includes(token), false);
  assert.equal(JSON.stringify(row).includes(inviteToken), false);

  assert.deepEqual(await get(id, token), { status: 200, data: { page, role: 'recipient' } });
  assert.deepEqual(await get(id, inviteToken), { status: 200, data: { page, role: 'sender' } });
  const other = (await create()).data;
  assert.notEqual(other.id, id);
  assert.equal((await get(other.id, token)).status, 404);
});

test('shares role-specific actions across clients and rejects unauthorized writes', async (t) => {
  const { create, get, action } = setup(t);
  const { id, token: sender, inviteToken: recipient } = (await create()).data;
  const read = { type: 'read', message: '', revision: 1 };
  const missing = await get('0'.repeat(32), recipient);
  assert.equal(missing.status, 404);
  assert.deepEqual(await get(id), missing);
  assert.deepEqual(await action(id, '0'.repeat(64), read), missing);
  assert.equal((await action(id, sender, { ...read, role: 'recipient' })).status, 400);
  assert.deepEqual((await get(id, recipient)).data.page, page);

  assert.equal((await action(id, recipient, read)).status, 200);
  assert.equal((await action(id, recipient, { type: 'callback', message: ' 확인해 주세요 🔔 ', revision: 2 })).status, 200);
  const senderView = await get(id, sender);
  assert.equal(senderView.data.page.events.at(-1).message, '확인해 주세요 🔔');
  assert.equal((await action(id, sender, { type: 'clarified', message: 'Confirmed.', revision: 3 })).status, 200);
  assert.equal((await action(id, recipient, { type: 'acknowledged', revision: 4 })).status, 200);
  assert.equal((await get(id, sender)).data.page.events.at(-1).type, 'acknowledged');
});

test('enforces request size and JSON shape before changing the handoff', async (t) => {
  const { db, request, create, get, action } = setup(t);
  assert.equal((await request(collection, { body: { snapshot, role: 'operator' } })).status, 400);
  assert.equal((await request(collection, { body: { snapshot: 'invalid', role: 'sender' } })).status, 400);
  assert.equal((await request(collection, { body: [] })).status, 400);
  assert.equal((await request(collection, { body: { snapshot: 'x'.repeat(21 * 1024), role: 'sender' } })).status, 400);

  const { id, inviteToken: recipient } = (await create()).data;
  const actions = `${collection}/${id}/actions`;
  for (const body of ['{', '"not an object"']) {
    const response = await handleHandoffs(new Request(origin + actions, {
      method: 'POST', headers: { Authorization: `Bearer ${recipient}` }, body,
    }), db);
    assert.equal(response.status, 400);
  }
  assert.equal((await action(id, recipient, { type: 'read', revision: '1' })).status, 400);
  assert.equal((await action(id, recipient, { type: 'read', message: null, revision: 1 })).status, 400);
  assert.equal((await action(id, recipient, { type: 'read', message: ' '.repeat(4 * 1024), revision: 1 })).status, 400);
  assert.equal((await request(actions, { method: 'OPTIONS' })).status, 404);
  assert.deepEqual((await get(id, recipient)).data.page, page);
});

test('accepts only one concurrent update and rejects retries made with the old revision', async (t) => {
  let reads = 0;
  let release;
  const bothRead = new Promise((resolve) => { release = resolve; });
  const { create, get, action } = setup(t, async () => {
    reads += 1;
    if (reads === 2) release();
    await bothRead;
  });
  const { id, inviteToken: recipient } = (await create()).data;
  const read = { type: 'read', message: '', revision: 1 };

  const results = await Promise.all([action(id, recipient, read), action(id, recipient, read)]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  const conflict = results.find(({ status }) => status === 409);
  assert.equal(typeof conflict.data.error, 'string');
  assert.deepEqual(await action(id, recipient, read), conflict);
  assert.deepEqual(await action(id, recipient, { type: 'unknown', revision: 1 }), conflict);
  const latest = (await get(id, recipient)).data.page;
  assert.equal(latest.events.length, 2);
  assert.equal(latest.events.at(-1).type, 'read');
});
