import { applyAction, decodePage } from '../dist/pager.mjs';

const COLLECTION_PATH = '/api/handoffs';
const HANDOFF_PATH = /^\/api\/handoffs\/([0-9a-f]{32})(\/actions)?$/u;
const BEARER = /^Bearer ([0-9a-f]{64})$/iu;
const MAX_CREATE_BYTES = 20 * 1024;
const MAX_ACTION_BYTES = 4 * 1024;
const STALE = 'This handoff has changed. Reload it before trying again.';

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function problem(status, error) {
  return json({ error }, status);
}

function notFound() {
  return problem(404, 'Handoff not found.');
}

async function readBody(request, limit) {
  if (!request.body || Number(request.headers.get('Content-Length')) > limit) {
    return null;
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }

    const body = JSON.parse(text + decoder.decode());
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomHex(size) {
  return hex(crypto.getRandomValues(new Uint8Array(size)));
}

async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return hex(new Uint8Array(digest));
}

async function createHandoff(request, db) {
  const body = await readBody(request, MAX_CREATE_BYTES);
  if (!body || (body.role !== 'sender' && body.role !== 'recipient') || typeof body.snapshot !== 'string') {
    return problem(400, 'Provide a page snapshot and a valid role.');
  }

  let page;
  try {
    page = decodePage(body.snapshot);
  } catch (error) {
    return problem(400, error.message);
  }

  const id = randomHex(16);
  const senderToken = randomHex(32);
  const recipientToken = randomHex(32);
  const [senderHash, recipientHash] = await Promise.all([tokenHash(senderToken), tokenHash(recipientToken)]);
  const result = await db.prepare(`
    INSERT INTO handoffs (id, sender_token_hash, recipient_token_hash, page_json, revision)
    VALUES (?, ?, ?, ?, ?)
  `).bind(id, senderHash, recipientHash, JSON.stringify(page), page.events.length).run();
  if (!result.success) {
    return problem(500, 'Unable to save the handoff.');
  }

  const isSender = body.role === 'sender';
  return json({
    id,
    token: isSender ? senderToken : recipientToken,
    inviteToken: isSender ? recipientToken : senderToken,
    page,
    role: body.role,
  }, 201);
}

async function findHandoff(request, db, id) {
  const token = BEARER.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) return null;

  const digest = await tokenHash(token);
  return db.prepare(`
    SELECT page_json, revision,
      CASE WHEN sender_token_hash = ? THEN 'sender' ELSE 'recipient' END AS role
    FROM handoffs
    WHERE id = ? AND (sender_token_hash = ? OR recipient_token_hash = ?)
  `).bind(digest, id, digest, digest).first();
}

async function actOnHandoff(request, db, id, row) {
  const body = await readBody(request, MAX_ACTION_BYTES);
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 1) {
    return problem(400, 'Provide a valid handoff revision.');
  }
  if (body.revision !== row.revision) {
    return problem(409, STALE);
  }
  if (typeof body.type !== 'string' || (body.message !== undefined && typeof body.message !== 'string')) {
    return problem(400, 'Provide an action type and a valid message.');
  }

  const current = JSON.parse(row.page_json);
  let page;
  try {
    const at = Math.max(Date.now(), current.events.at(-1).at);
    page = applyAction(current, row.role, body.type, body.message, at);
  } catch (error) {
    return problem(400, error.message);
  }

  const result = await db.prepare(`
    UPDATE handoffs SET page_json = ?, revision = ? WHERE id = ? AND revision = ?
  `).bind(JSON.stringify(page), page.events.length, id, body.revision).run();
  if (!result.success) {
    return problem(500, 'Unable to save the handoff.');
  }
  return result.meta.changes === 1 ? json({ page, role: row.role }) : problem(409, STALE);
}

export async function handleHandoffs(request, db) {
  const { pathname } = new URL(request.url);
  try {
    if (pathname === COLLECTION_PATH && request.method === 'POST') {
      return await createHandoff(request, db);
    }

    const route = HANDOFF_PATH.exec(pathname);
    if (!route) return notFound();
    const [, id, actions] = route;
    if (request.method !== (actions ? 'POST' : 'GET')) return notFound();

    const row = await findHandoff(request, db, id);
    if (!row) return notFound();
    if (actions) return await actOnHandoff(request, db, id, row);
    return json({ page: JSON.parse(row.page_json), role: row.role });
  } catch {
    return problem(500, 'Unable to load or save the handoff.');
  }
}
