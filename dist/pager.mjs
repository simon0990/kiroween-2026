export const LIMITS = Object.freeze({
  decision: 80,
  evidence: 280,
  owner: 40,
  sender: 40,
  message: 180,
});

const LEGACY_VERSION = 1;
const HOLD_VERSION = 2;
const MAX_CALLBACKS = 3;
const MAX_EVENTS = 3 + 2 * MAX_CALLBACKS + 2;
const MAX_TOKEN_LENGTH = 16_384;
const MAX_DATE = 8_640_000_000_000_000;
const DETAIL_FIELDS = ['decision', 'evidence', 'owner', 'sender', 'dueAt'];
const PAGE_FIELDS = ['version', 'id', ...DETAIL_FIELDS, 'events'];
const EVENT_FIELDS = ['type', 'at'];
const EVENT_WITH_MESSAGE_FIELDS = [...EVENT_FIELDS, 'message'];
const ACTION_ROLES = new Map([
  ['read', 'recipient'],
  ['callback', 'recipient'],
  ['clarified', 'sender'],
  ['acknowledged', 'recipient'],
  ['held', 'recipient'],
  ['resolved', 'sender'],
]);
const NEXT_EVENTS = new Map([
  ['sent', ['read']],
  ['read', ['callback', 'acknowledged', 'held']],
  ['callback', ['clarified']],
  ['clarified', ['callback', 'acknowledged', 'held']],
  ['held', ['resolved']],
  ['resolved', ['callback', 'acknowledged']],
  ['acknowledged', []],
]);

function descriptorsOf(value, array = false) {
  if (value === null || typeof value !== 'object') {
    return null;
  }

  try {
    if (array) {
      return Array.isArray(value) ? Object.getOwnPropertyDescriptors(value) : null;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      return Object.getOwnPropertyDescriptors(value);
    }
  } catch {
    return null;
  }

  return null;
}

function readField(descriptors, field, error) {
  const descriptor = descriptors?.[field];
  if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
    throw new Error(error);
  }
  return descriptor.value;
}

function readFields(descriptors, fields, error, exact = true) {
  if (!descriptors || (exact && Reflect.ownKeys(descriptors).length !== fields.length)) {
    throw new Error(error);
  }

  return Object.fromEntries(fields.map((field) => [field, readField(descriptors, field, error)]));
}

function requiredText(value, field, mustBeTrimmed = false) {
  const label = field[0].toUpperCase() + field.slice(1);
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }

  if (mustBeTrimmed && trimmed !== value) {
    throw new Error(`${label} has extra whitespace.`);
  }
  if (trimmed.length > LIMITS[field]) {
    throw new Error(`${label} must be ${LIMITS[field]} characters or fewer.`);
  }
  return trimmed;
}

function validTime(value, message) {
  if (!Number.isInteger(value) || Math.abs(value) > MAX_DATE) {
    throw new Error(message);
  }
  return value;
}

function validId(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 64 || /[^A-Za-z0-9_-]/u.test(value)) {
    throw new Error('The page ID is invalid.');
  }
  return value;
}

function pageDetails(fields, sentAt, mustBeTrimmed = false) {
  const dueAt = validTime(fields.dueAt, 'Enter a valid due time.');
  if (dueAt <= sentAt) {
    throw new Error('The due time must be later than the send time.');
  }

  return {
    decision: requiredText(fields.decision, 'decision', mustBeTrimmed),
    evidence: requiredText(fields.evidence, 'evidence', mustBeTrimmed),
    owner: requiredText(fields.owner, 'owner', mustBeTrimmed),
    sender: requiredText(fields.sender, 'sender', mustBeTrimmed),
    dueAt,
  };
}

function isMessageEvent(type) {
  return type === 'callback' || type === 'clarified' || type === 'held' || type === 'resolved';
}

function hasHold(events) {
  return events.some(({ type }) => type === 'held');
}

function versionOf(events) {
  return hasHold(events) ? HOLD_VERSION : LEGACY_VERSION;
}

function validateTransition(events, event) {
  const previous = events.at(-1);
  if (!NEXT_EVENTS.get(previous.type).includes(event.type)) {
    throw new Error('That action is unavailable at this stage.');
  }
  if (event.at < previous.at) {
    throw new Error('The action time must be at or after the previous action.');
  }
  if (event.type === 'held' && hasHold(events)) {
    throw new Error('This page allows only one hold.');
  }
  if (event.type === 'callback' && events.filter(({ type }) => type === 'callback').length >= MAX_CALLBACKS) {
    throw new Error('This page has reached its three-callback limit.');
  }
}

function validateEvents(value) {
  const descriptors = descriptorsOf(value, true);
  const length = descriptors?.length?.value;
  const error = 'The page history is invalid.';
  if (!Number.isInteger(length) || length < 1 || length > MAX_EVENTS ||
      Reflect.ownKeys(descriptors).length !== length + 1) {
    throw new Error(error);
  }

  const events = [];
  for (let index = 0; index < length; index += 1) {
    const eventDescriptors = descriptorsOf(readField(descriptors, index, error));
    const type = readField(eventDescriptors, 'type', error);
    const hasMessage = isMessageEvent(type);
    const fields = readFields(eventDescriptors, hasMessage ? EVENT_WITH_MESSAGE_FIELDS : EVENT_FIELDS, error);
    const at = validTime(fields.at, 'The page contains an invalid action time.');
    const event = hasMessage ? { type, at, message: requiredText(fields.message, 'message', true) } : { type, at };

    if (index === 0) {
      if (type !== 'sent') {
        throw new Error('The page history must start with a send event.');
      }
    } else {
      validateTransition(events, event);
    }
    events.push(event);
  }

  return events;
}

function validatePage(value) {
  const fields = readFields(descriptorsOf(value), PAGE_FIELDS, 'The page data is invalid.');
  if (fields.version !== LEGACY_VERSION && fields.version !== HOLD_VERSION) {
    throw new Error('This version of the page is unsupported.');
  }

  const id = validId(fields.id);
  const events = validateEvents(fields.events);
  if (fields.version !== versionOf(events)) {
    throw new Error('The page version does not match its history.');
  }
  return { version: fields.version, id, ...pageDetails(fields, events[0].at, true), events };
}

export function createPage(data, now = Date.now(), id = globalThis.crypto.randomUUID()) {
  const fields = readFields(descriptorsOf(data), DETAIL_FIELDS, 'Fill in the page details.', false);
  const at = validTime(now, 'The send time is invalid.');
  return { version: LEGACY_VERSION, id: validId(id), ...pageDetails(fields, at), events: [{ type: 'sent', at }] };
}

export function demoPage(now = Date.now()) {
  const at = validTime(now, 'The current time is invalid.');
  return createPage({
    decision: 'Hold the checkout rollback until the next error-rate check.',
    evidence: 'Checkout errors fell from 6.4% to 1.1% after the feature flag was disabled. At the next five-minute check, roll back only if errors exceed 2%.',
    owner: 'Jordan Lee',
    sender: 'Maya Chen',
    dueAt: at + 5 * 60_000,
  }, at - 3 * 60_000, 'DP-104');
}

export function pageStatus(page) {
  return validatePage(page).events.at(-1).type;
}

export function applyAction(page, role, type, message = '', now = Date.now()) {
  const current = validatePage(page);
  if (!ACTION_ROLES.has(type) || ACTION_ROLES.get(type) !== role) {
    throw new Error('This role cannot perform that action.');
  }

  const at = validTime(now, 'The action time is invalid.');
  const event = { type, at };
  validateTransition(current.events, event);
  if (isMessageEvent(type)) {
    event.message = requiredText(message, 'message');
  } else if (message !== '') {
    throw new Error('This action does not take a message.');
  }

  const events = [...current.events, event];
  return { ...current, version: versionOf(events), events };
}

export function isOverdue(page, now = Date.now()) {
  const { dueAt, events } = validatePage(page);
  const at = validTime(now, 'The current time is invalid.');
  return events.at(-1).type !== 'acknowledged' && at >= dueAt;
}

function base64url(binary) {
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

export function encodePage(page) {
  const json = JSON.stringify(validatePage(page));
  const bytes = new TextEncoder().encode(json);
  const token = base64url(String.fromCharCode(...bytes));
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new Error('This page is too large to share.');
  }
  return token;
}

export function decodePage(token) {
  const error = 'This page link is invalid.';
  if (typeof token !== 'string' || !token.length || token.length > MAX_TOKEN_LENGTH ||
      /[^A-Za-z0-9_-]/u.test(token)) {
    throw new Error(error);
  }

  let value;
  try {
    const binary = atob(token.replaceAll('-', '+').replaceAll('_', '/'));
    if (base64url(binary) !== token) {
      throw new Error(error);
    }

    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    value = JSON.parse(json);
  } catch {
    throw new Error(error);
  }

  return validatePage(value);
}

export function classifyImport(local, imported) {
  const incoming = validatePage(imported);
  if (local == null) return { kind: 'compatible', page: imported };

  const current = validatePage(local);
  if (current.id !== incoming.id) return { kind: 'compatible', page: imported };
  const sameDetails = DETAIL_FIELDS.every((field) => current[field] === incoming[field]);
  if (!sameDetails) return { kind: 'changed-details' };

  const sharedLength = Math.min(current.events.length, incoming.events.length);
  const sharedPrefix = current.events.slice(0, sharedLength).every((event, index) => {
    const other = incoming.events[index];
    return event.type === other.type && event.at === other.at && event.message === other.message;
  });
  if (!sharedPrefix) return { kind: 'conflict', local: current, incoming };

  return { kind: 'compatible', page: current.events.length >= incoming.events.length ? local : imported };
}

export function reconcilePage(local, imported) {
  const result = classifyImport(local, imported);
  if (result.kind !== 'compatible') {
    throw new Error('This page link conflicts with the history already on this device.');
  }
  return result.page;
}
