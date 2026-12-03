import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIMITS,
  applyAction,
  classifyImport,
  createPage,
  decodePage,
  demoPage,
  encodePage,
  isOverdue,
  pageStatus,
  reconcilePage,
} from '../dist/pager.mjs';

const now = Date.UTC(2026, 10, 30, 4);
const input = {
  decision: ' 배포를 계속할까요? ',
  evidence: ' 응답 시간 OK 🌱 ',
  owner: ' 민준 ',
  sender: ' 지우 ',
  dueAt: now + 60_000,
};

function tokenFor(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function read(page = demoPage(now)) {
  return applyAction(page, 'recipient', 'read', '', now);
}

test('creates a versioned page and trims required fields', () => {
  assert.deepEqual(createPage(input, now, 'k-2026_1'), {
    version: 1,
    id: 'k-2026_1',
    decision: '배포를 계속할까요?',
    evidence: '응답 시간 OK 🌱',
    owner: '민준',
    sender: '지우',
    dueAt: input.dueAt,
    events: [{ type: 'sent', at: now }],
  });
  assert.match(createPage(input, now).id, /^[a-f0-9-]{36}$/u);

  for (const field of ['decision', 'evidence', 'owner', 'sender']) {
    assert.throws(() => createPage({ ...input, [field]: ' \n ' }, now), /required/u);
    assert.throws(() => createPage({ ...input, [field]: 'a'.repeat(LIMITS[field] + 1) }, now), /characters/u);
  }
  assert.throws(() => createPage({ ...input, dueAt: now }, now), /later/u);
  assert.throws(() => createPage({ ...input, dueAt: now + 0.5 }, now), /valid due/u);
  assert.throws(() => createPage(input, now, 'invalid\n'), /ID/u);
  assert.throws(() => createPage(input, now, 'a'.repeat(65)), /ID/u);
  assert.throws(() => createPage(null, now), /page details/u);
});

test('moves from sent through a callback and clarification to acknowledgment', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  const callback = applyAction(opened, 'recipient', 'callback', ' Which window? ', now);
  const clarified = applyAction(callback, 'sender', 'clarified', '  Last five minutes.  ', now + 1);
  const acknowledged = applyAction(clarified, 'recipient', 'acknowledged', '', now + 2);

  assert.equal(pageStatus(sent), 'sent');
  assert.equal(pageStatus(opened), 'read');
  assert.equal(pageStatus(callback), 'callback');
  assert.equal(pageStatus(clarified), 'clarified');
  assert.equal(pageStatus(acknowledged), 'acknowledged');
  assert.deepEqual(sent.events, [{ type: 'sent', at: now - 3 * 60_000 }]);
  assert.deepEqual(acknowledged.events.slice(1), [
    { type: 'read', at: now },
    { type: 'callback', at: now, message: 'Which window?' },
    { type: 'clarified', at: now + 1, message: 'Last five minutes.' },
    { type: 'acknowledged', at: now + 2 },
  ]);
  assert.throws(() => applyAction(acknowledged, 'recipient', 'callback', '?', now + 3), /unavailable/u);
});

test('enforces actor, ordering, message, and callback round limits', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  assert.throws(() => applyAction(sent, 'recipient', 'acknowledged', '', now), /unavailable/u);
  assert.throws(() => applyAction(sent, 'sender', 'read', '', now), /role/u);
  assert.throws(() => applyAction(opened, 'recipient', 'read', '', now), /unavailable/u);
  assert.throws(() => applyAction(opened, 'recipient', 'callback', '?', now - 1), /previous action/u);
  assert.throws(() => applyAction(opened, 'recipient', 'callback', ' ', now), /required/u);
  assert.throws(() => applyAction(opened, 'recipient', 'callback', '?'.repeat(LIMITS.message + 1), now), /characters/u);

  let page = opened;
  for (let round = 0; round < 3; round += 1) {
    page = applyAction(page, 'recipient', 'callback', `Question ${round + 1}`, now);
    assert.throws(() => applyAction(page, 'recipient', 'acknowledged', '', now), /unavailable/u);
    assert.throws(() => applyAction(page, 'recipient', 'clarified', 'Answer', now), /role/u);
    page = applyAction(page, 'sender', 'clarified', 'Answer', now);
  }
  assert.throws(() => applyAction(page, 'recipient', 'callback', 'One more?', now), /three-callback/u);
  const acknowledged = applyAction(page, 'recipient', 'acknowledged', '', now);
  assert.equal(acknowledged.events.length, 9);
  assert.deepEqual(decodePage(encodePage(acknowledged)), acknowledged);
});

test('marks open pages overdue at the deadline and still allows action', () => {
  const sent = demoPage(now);
  assert.equal(sent.dueAt, now + 5 * 60_000);
  assert.equal(isOverdue(sent, sent.dueAt - 1), false);
  assert.equal(isOverdue(sent, sent.dueAt), true);

  const opened = applyAction(sent, 'recipient', 'read', '', sent.dueAt + 1);
  assert.equal(isOverdue(opened, sent.dueAt + 1), true);
  const acknowledged = applyAction(opened, 'recipient', 'acknowledged', '', sent.dueAt + 2);
  assert.equal(isOverdue(acknowledged, sent.dueAt + 3), false);
});

test('shares Unicode and validates the complete decoded event history', () => {
  const unicodePage = applyAction(read(createPage(input, now)), 'recipient', 'callback', '再確認 부탁해요 🔔', now);
  const token = encodePage(unicodePage);
  assert.match(token, /^[A-Za-z0-9_-]+$/u);
  assert.deepEqual(decodePage(token), unicodePage);

  const badTokens = [
    null,
    '',
    'A',
    'YR',
    'A'.repeat(16_385),
    `${token}=`,
    `${token}\n`,
    Buffer.from([0xff]).toString('base64url'),
    tokenFor(null),
    tokenFor({ ...unicodePage, version: 2 }),
    tokenFor({ ...unicodePage, extra: true }),
    tokenFor({ ...unicodePage, dueAt: now }),
    tokenFor({ ...unicodePage, owner: ' ' }),
    tokenFor({ ...unicodePage, decision: ' with extra space' }),
    tokenFor({ ...unicodePage, events: [] }),
    tokenFor({ ...unicodePage, events: [{ type: 'read', at: now }] }),
    tokenFor({ ...unicodePage, events: [{ type: 'sent', at: now }, { type: 'clarified', at: now, message: 'Answer' }] }),
    tokenFor({ ...unicodePage, events: [{ type: 'sent', at: now }, { type: 'read', at: now - 1 }] }),
    tokenFor({ ...unicodePage, events: [...unicodePage.events.slice(0, 2), { type: 'callback', at: now }] }),
    tokenFor({ ...unicodePage, events: [...unicodePage.events, { type: 'clarified', at: now, message: '!'.repeat(LIMITS.message + 1) }] }),
  ];
  for (const badToken of badTokens) {
    assert.throws(() => decodePage(badToken), (error) => error.constructor === Error);
  }
});

test('shares a page at the maximum field lengths and history length', () => {
  const maxField = (field) => '\u0000'.repeat(LIMITS[field]);
  let page = read(createPage({
    dueAt: input.dueAt,
    decision: maxField('decision'),
    evidence: maxField('evidence'),
    owner: maxField('owner'),
    sender: maxField('sender'),
  }, now, 'i'.repeat(64)));

  for (let round = 0; round < 3; round += 1) {
    page = applyAction(page, 'recipient', 'callback', maxField('message'), now);
    page = applyAction(page, 'sender', 'clarified', maxField('message'), now);
  }
  page = applyAction(page, 'recipient', 'acknowledged', '', now);
  assert.deepEqual(decodePage(encodePage(page)), page);
});

test('rejects malformed JavaScript objects without evaluating their getters', () => {
  const page = demoPage(now);
  const accessor = Object.defineProperty({ ...page }, 'owner', {
    enumerable: true,
    get() { assert.fail('owner getter should not run'); },
  });
  const sparseEvents = { ...page, events: Array(1) };
  assert.throws(() => encodePage(accessor), /page data/u);
  assert.throws(() => encodePage(sparseEvents), /history/u);
  assert.throws(() => applyAction(null, 'recipient', 'read', '', now), /page data/u);
});

test('reconciles identical pages and prefix histories without rewriting either input', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  const reordered = Object.fromEntries(Object.entries(opened).reverse());
  reordered.events = opened.events.map(({ type, at }) => ({ at, type }));

  assert.equal(reconcilePage(null, sent), sent);
  assert.equal(reconcilePage(opened, reordered), opened);
  assert.equal(reconcilePage(sent, opened), opened);
  assert.equal(reconcilePage(opened, sent), opened);

  const newPage = createPage(input, now, 'another-page');
  assert.equal(reconcilePage(opened, newPage), newPage);
});

test('rejects shared IDs with changed details or divergent histories', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  const firstCallback = applyAction(opened, 'recipient', 'callback', 'Question A', now);
  const competingCallback = applyAction(opened, 'recipient', 'callback', 'Question B', now);
  const acknowledged = applyAction(opened, 'recipient', 'acknowledged', '', now);

  assert.throws(() => reconcilePage(sent, { ...sent, owner: 'Different owner' }), /conflicts/u);
  assert.throws(() => reconcilePage(sent, { ...sent, events: [{ type: 'sent', at: now - 1 }] }), /conflicts/u);
  assert.throws(() => reconcilePage(firstCallback, competingCallback), /conflicts/u);
  assert.throws(() => reconcilePage(firstCallback, acknowledged), /conflicts/u);
});

test('distinguishes snapshot conflicts and preserves both competing histories', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  const local = applyAction(opened, 'recipient', 'callback', 'Question A', now);
  const incoming = applyAction(opened, 'recipient', 'callback', 'Question B', now);

  assert.deepEqual(classifyImport(local, incoming), { kind: 'conflict', local, incoming });
  assert.deepEqual(classifyImport(local, { ...local, owner: 'Different owner' }), { kind: 'changed-details' });
  for (const [existing, shared] of [[null, local], [sent, local], [local, local], [local, opened]]) {
    const result = classifyImport(existing, shared);
    assert.equal(result.kind, 'compatible');
    assert.equal(result.page, local);
  }
});

function callbackRounds(page, rounds, at = now) {
  for (let round = 0; round < rounds; round += 1) {
    page = applyAction(page, 'recipient', 'callback', `Question ${round + 1}`, at);
    page = applyAction(page, 'sender', 'clarified', `Answer ${round + 1}`, at);
  }
  return page;
}

test('places a read or clarified page on hold, then resolves it', () => {
  const opened = read();
  const firstHold = applyAction(opened, 'recipient', 'held', '  Dashboard unavailable.  ', now + 1);
  const lastHold = applyAction(callbackRounds(opened, 3), 'recipient', 'held', 'Still blocked.', now + 1);
  const afterCallback = applyAction(opened, 'recipient', 'callback', 'Which window?', now);
  const clarified = applyAction(afterCallback, 'sender', 'clarified', 'Five minutes.', now);
  const holdAfterClarified = applyAction(clarified, 'recipient', 'held', 'Blocked.', now);

  assert.equal(opened.version, 1);
  assert.equal(firstHold.version, 2);
  assert.equal(pageStatus(firstHold), 'held');
  assert.deepEqual(firstHold.events.at(-1), { type: 'held', at: now + 1, message: 'Dashboard unavailable.' });
  assert.equal(firstHold.dueAt, opened.dueAt);
  assert.equal(lastHold.events.length, 9);
  assert.equal(holdAfterClarified.version, 2);
  assert.equal(opened.events.length, 2);
  const lastResolution = applyAction(lastHold, 'sender', 'resolved', 'Access restored.', now + 2);
  assert.throws(() => applyAction(lastResolution, 'recipient', 'callback', 'More?', now + 3), /three-callback/u);
  assert.equal(applyAction(lastResolution, 'recipient', 'acknowledged', '', now + 3).events.length, 11);

  const resolved = applyAction(firstHold, 'sender', 'resolved', ' Dashboard restored. ', now + 2);
  assert.equal(pageStatus(resolved), 'resolved');
  assert.equal(resolved.events.at(-1).message, 'Dashboard restored.');
  assert.ok(isOverdue(firstHold, firstHold.dueAt));
  assert.ok(isOverdue(resolved, resolved.dueAt));
  assert.equal(pageStatus(applyAction(resolved, 'recipient', 'acknowledged', '', now + 3)), 'acknowledged');
  const followUp = applyAction(resolved, 'recipient', 'callback', 'Which dashboard?', now + 3);
  assert.throws(() => applyAction(followUp, 'recipient', 'acknowledged', '', now + 4), /unavailable/u);
  assert.throws(() => applyAction(followUp, 'recipient', 'held', 'Again', now + 4), /unavailable/u);
  const answered = applyAction(followUp, 'sender', 'clarified', 'Checkout errors.', now + 4);
  assert.throws(() => applyAction(answered, 'recipient', 'held', 'Again', now + 5), /one hold/u);
  assert.equal(pageStatus(applyAction(answered, 'recipient', 'acknowledged', '', now + 5)), 'acknowledged');

  const exhausted = applyAction(callbackRounds(resolved, 2, now + 5), 'recipient', 'callback', 'Third?', now + 5);
  const last = applyAction(exhausted, 'sender', 'clarified', 'Third.', now + 5);
  assert.equal(last.events.length, 10);
  assert.throws(() => applyAction(last, 'recipient', 'callback', 'More?', now + 5), /three-callback/u);
  const done = applyAction(last, 'recipient', 'acknowledged', '', now + 5);
  assert.equal(done.events.length, 11);
  assert.throws(() => applyAction(done, 'recipient', 'callback', 'More?', now + 5), /unavailable/u);
});

test('rejects holds and resolutions outside their stage, role, message, and time', () => {
  const sent = demoPage(now);
  const opened = read(sent);
  const held = applyAction(opened, 'recipient', 'held', 'Blocked.', now);
  const resolved = applyAction(held, 'sender', 'resolved', 'Fixed.', now);
  const callback = applyAction(opened, 'recipient', 'callback', '?', now);
  const acknowledged = applyAction(opened, 'recipient', 'acknowledged', '', now);

  for (const page of [sent, callback, held, resolved, acknowledged]) {
    assert.throws(() => applyAction(page, 'recipient', 'held', 'Blocked.', now), /unavailable/u);
  }
  for (const page of [sent, opened, callback, resolved, acknowledged]) {
    assert.throws(() => applyAction(page, 'sender', 'resolved', 'Fixed.', now), /unavailable/u);
  }
  for (const type of ['acknowledged', 'callback']) {
    assert.throws(() => applyAction(held, 'recipient', type, type === 'callback' ? '?' : '', now), /unavailable/u);
  }
  assert.throws(() => applyAction(opened, 'sender', 'held', 'Blocked.', now), /role/u);
  assert.throws(() => applyAction(held, 'recipient', 'resolved', 'Fixed.', now), /role/u);
  assert.throws(() => applyAction(opened, 'recipient', 'held', ' ', now), /Message is required\./u);
  assert.throws(() => applyAction(held, 'sender', 'resolved', ' ', now), /Message is required\./u);
  const long = 'x'.repeat(LIMITS.message + 1);
  assert.throws(() => applyAction(opened, 'recipient', 'held', long, now), /180 characters/u);
  assert.throws(() => applyAction(held, 'sender', 'resolved', long, now), /180 characters/u);
  assert.equal(applyAction(opened, 'recipient', 'held', 'x'.repeat(LIMITS.message), now).events.length, 3);
  assert.throws(() => applyAction(opened, 'recipient', 'held', 'Blocked.', now - 1), /previous action/u);
  assert.throws(() => applyAction(held, 'sender', 'resolved', 'Fixed.', now - 1), /previous action/u);
  assert.equal(opened.events.length, 2);
});

test('keeps legacy snapshots as version 1 and upgrades only held histories', () => {
  const legacy = callbackRounds(read(createPage(input, now, 'legacy')), 3);
  const bytes = Buffer.from(JSON.stringify(legacy), 'utf8').toString('base64url');
  assert.equal(encodePage(legacy), bytes);
  assert.equal(decodePage(bytes).version, 1);
  assert.deepEqual(decodePage(bytes), legacy);

  const held = applyAction(read(createPage(input, now, 'upgrade')), 'recipient', 'held', 'Blocked.', now);
  const resolved = applyAction(held, 'sender', 'resolved', 'Fixed.', now);
  for (const page of [held, resolved]) {
    assert.equal(page.version, 2);
    assert.deepEqual(decodePage(encodePage(page)), page);
  }

  const withEvents = (page, events, version) => ({ ...page, version, events });
  assert.throws(() => decodePage(tokenFor(withEvents(held, held.events, 1))), /version/u);
  assert.throws(() => decodePage(tokenFor(withEvents(legacy, legacy.events, 2))), /version/u);
  assert.throws(() => decodePage(tokenFor({ ...held, version: 3 })), /unsupported/u);
  assert.throws(() => decodePage(tokenFor({ ...held, version: 0 })), /unsupported/u);
  const [sent, opened] = held.events;
  const bad = [
    [sent, opened, { type: 'held', at: now }],
    [sent, opened, { type: 'held', at: now, message: ' padded ' }],
    [sent, opened, { type: 'held', at: now, message: 'x', extra: 1 }],
    [sent, opened, { type: 'held', at: now, message: 'x' }, { type: 'acknowledged', at: now }],
    [sent, opened, { type: 'held', at: now, message: 'x' }, { type: 'held', at: now, message: 'y' }],
    [sent, opened, { type: 'resolved', at: now, message: 'x' }],
    [sent, opened, { type: 'held', at: now, message: 'x' }, { type: 'resolved', at: now }],
    [sent, opened, { type: 'held', at: now, message: 'x' }, { type: 'callback', at: now, message: 'y' }],
    [sent, opened, { type: 'paused', at: now, message: 'x' }],
  ];
  for (const events of bad) {
    assert.throws(() => decodePage(tokenFor({ ...held, events })), (error) => error.constructor === Error);
  }
});

test('encodes the worst-case page within the snapshot limit', () => {
  const text = (field) => '\u0001'.repeat(LIMITS[field]);
  const earliestAt = -8_640_000_000_000_000;
  let page = createPage({
    decision: text('decision'), evidence: text('evidence'), owner: text('owner'), sender: text('sender'), dueAt: earliestAt + 1,
  }, earliestAt, 'i'.repeat(64));
  page = applyAction(page, 'recipient', 'read', '', earliestAt);
  page = applyAction(page, 'recipient', 'held', text('message'), earliestAt);
  page = applyAction(page, 'sender', 'resolved', text('message'), earliestAt);
  for (let round = 0; round < 3; round += 1) {
    page = applyAction(page, 'recipient', 'callback', text('message'), earliestAt);
    page = applyAction(page, 'sender', 'clarified', text('message'), earliestAt);
  }
  page = applyAction(page, 'recipient', 'acknowledged', '', earliestAt);

  const token = encodePage(page);
  assert.equal(page.events.length, 11);
  assert.ok(token.length <= 16_384, `token has ${token.length} characters`);
  assert.deepEqual(decodePage(token), page);
  assert.throws(() => applyAction(page, 'recipient', 'held', 'More', earliestAt), /unavailable/u);
});

test('reconciles version 1 prefixes with version 2 histories and keeps conflict branches', () => {
  const opened = read();
  const held = applyAction(opened, 'recipient', 'held', 'Blocked.', now);
  const resolved = applyAction(held, 'sender', 'resolved', 'Fixed.', now);
  const callback = applyAction(opened, 'recipient', 'callback', 'Question?', now);
  const olderTokenPage = decodePage(encodePage(opened));

  assert.equal(reconcilePage(olderTokenPage, resolved), resolved);
  assert.equal(reconcilePage(resolved, olderTokenPage), resolved);
  assert.equal(reconcilePage(held, resolved), resolved);
  assert.deepEqual(classifyImport(held, callback), { kind: 'conflict', local: held, incoming: callback });
  assert.deepEqual(classifyImport(callback, held), { kind: 'conflict', local: callback, incoming: held });
  const otherReason = applyAction(opened, 'recipient', 'held', 'Different.', now);
  assert.equal(classifyImport(held, otherReason).kind, 'conflict');
  assert.equal(classifyImport(held, { ...resolved, owner: 'Someone else' }).kind, 'changed-details');
});
