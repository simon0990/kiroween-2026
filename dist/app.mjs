import { applyAction, classifyImport, createPage, decodePage, demoPage, encodePage, isOverdue, pageStatus } from './pager.mjs';

const find = (id) => document.getElementById(id);
const cacheKey = 'decision-pager-active';
const demoId = 'DP-104';
const livePath = '/api/handoffs';
const liveHash = /^#live=([0-9a-f]{32})\.([0-9a-f]{64})$/u;
const states = {
  sent: { screen: 'New page', title: 'Page sent', mark: '•', role: 'sender' },
  read: { screen: 'Read', title: 'Page read', mark: '○', role: 'recipient' },
  callback: { screen: 'Callback requested', title: 'Callback requested', mark: '?', role: 'recipient' },
  clarified: { screen: 'Clarification received', title: 'Clarification sent', mark: '↵', role: 'sender' },
  held: { screen: 'On hold', title: 'Placed on hold', mark: '‖', role: 'recipient' },
  resolved: { screen: 'Hold resolved', title: 'Hold resolved', mark: '↺', role: 'sender' },
  acknowledged: { screen: 'Acknowledged', title: 'Handoff acknowledged', mark: '✓', role: 'recipient' },
};
const actionLabels = {
  read: 'Mark as read',
  callback: 'Request callback',
  clarified: 'Send clarification',
  held: 'Place on hold',
  resolved: 'Resolve and request acknowledgment',
  acknowledged: 'Acknowledge',
};
const replyActions = {
  callback: ['Your question', 'Send question'],
  clarified: ['Your clarification', 'Send clarification'],
  held: ['Hold reason', 'Place on hold'],
  resolved: ['Resolution note', 'Resolve and request acknowledgment'],
};
const timeFormat = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZoneName: 'short' });
const fullTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium' });

let { page, role } = loadCached();
let replyAction;
let displayedClock;
let live;
let creating = false;
let pendingConflict;

function loadCached() {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (cached) return { page: decodePage(cached.token), role: cached.role === 'sender' ? 'sender' : 'recipient' };
  } catch {
    // The demo still works when browser storage is unavailable or invalid.
  }
  return { page: freshDemo(), role: 'recipient' };
}

function remember() {
  try {
    localStorage.setItem(cacheKey, JSON.stringify({ token: encodePage(page), role }));
  } catch {
    // Keep the current state in memory so it can still be copied into a link.
  }
}

function displayNotice(message) {
  find('notice').textContent = message;
  find('notice').hidden = !message;
}

function announce(message) {
  find('feedback').textContent = message;
}

function importLink() {
  if (!location.hash.startsWith('#page=')) return;
  try {
    const imported = decodePage(location.hash.slice('#page='.length));
    const result = classifyImport(page, imported);
    if (result.kind === 'changed-details') {
      displayNotice('This snapshot changes the original handoff details. Ask for a new page.');
    } else if (result.kind === 'conflict') {
      pendingConflict = result.incoming;
      find('conflict-local').replaceChildren(...activityRows(result.local));
      find('conflict-incoming').replaceChildren(...activityRows(result.incoming));
      find('conflict-dialog').showModal();
    } else if (result.page !== page || pageStatus(imported) === pageStatus(page)) {
      page = result.page;
      role = defaultRole(pageStatus(page));
    }
  } catch (error) {
    displayNotice(error.message);
  }
  history.replaceState(null, '', location.pathname + location.search);
}

function defaultRole(status) {
  return status === 'callback' || status === 'held' ? 'sender' : 'recipient';
}

function responseCopy(status) {
  const nextRole = defaultRole(status);
  const actor = nextRole === 'sender' ? page.sender : page.owner;
  const guidance = {
    sent: [`${actor} needs to read this page`, 'Mark it as read to start the handoff.'],
    read: [`${actor} needs to acknowledge`, 'Acknowledge the decision, ask a question or place it on hold.'],
    callback: [`${actor} needs to answer`, 'Reply to the question below.'],
    clarified: [`${actor} needs to acknowledge`, 'Review the answer before accepting the decision.'],
    held: [`${actor} needs to resolve the hold`, 'Resolve the hold and request acknowledgment again.'],
    resolved: [`${actor} needs to acknowledge`, 'Review the resolution before accepting the decision.'],
    acknowledged: [`${actor} acknowledged`, 'This handoff is complete.'],
  };
  const [heading, instruction] = guidance[status];
  return [heading, status === 'acknowledged' || role === nextRole ? instruction : `Waiting for ${actor}.`];
}

function render() {
  const loading = live && !live.loaded;
  find('workspace').hidden = Boolean(loading);
  find('handoff-history').hidden = Boolean(loading);
  find('role-switch').hidden = Boolean(live);
  find('live-role').hidden = !live;
  find('shift-label').textContent = live ? 'Live handoff' : 'View as';
  find('reset-demo').textContent = live ? 'Back to demo' : 'Reset demo';
  if (loading) {
    find('live-role').textContent = '';
    return;
  }
  const status = pageStatus(page);
  const badge = document.createElement('span');
  badge.className = 'signal';
  badge.setAttribute('aria-hidden', 'true');
  const isDemo = page.id === demoId || page.id.startsWith(`${demoId}-`);
  find('context-label').lastChild.textContent = isDemo ? ' Synthetic incident' : ' Handoff workspace';
  find('page-id').textContent = displayId(page.id);
  find('screen-state').replaceChildren(badge, states[status].screen);
  find('page-heading').textContent = page.decision;
  find('screen-owner').textContent = page.owner;
  find('screen-sender').textContent = page.sender;
  find('evidence-text').textContent = page.evidence;
  find('role-sender').setAttribute('aria-pressed', role === 'sender');
  find('role-recipient').setAttribute('aria-pressed', role === 'recipient');
  if (live) find('live-role').textContent = `${role === 'sender' ? page.sender : page.owner} · ${role === 'sender' ? 'Outgoing shift' : 'Incoming shift'}`;
  const [heading, instruction] = responseCopy(status);
  find('response-heading').textContent = heading;
  find('response-description').textContent = instruction;
  const latestReply = find('latest-reply');
  latestReply.textContent = page.events.at(-1).message ?? '';
  latestReply.hidden = !latestReply.textContent;
  const deadline = new Date(page.dueAt);
  find('due-time').dateTime = deadline.toISOString();
  find('due-time').textContent = timeFormat.format(deadline);
  find('due-date').textContent = shortDate.format(deadline);
  renderActions(status);
  renderShare();
  renderHistory();
  renderClock();
  if (!live) remember();
}

function displayId(id) {
  return id.startsWith(`${demoId}-`) ? demoId : id;
}

function renderActions(status) {
  let actions = [];
  if (role === 'sender' && status === 'callback') actions = ['clarified'];
  if (role === 'sender' && status === 'held') actions = ['resolved'];
  if (role === 'recipient' && status === 'sent') actions = ['read'];
  if (role === 'recipient' && ['read', 'clarified', 'resolved'].includes(status)) {
    actions = ['acknowledged'];
    if (page.events.filter(({ type }) => type === 'callback').length < 3) actions.push('callback');
    if (status !== 'resolved' && !page.events.some(({ type }) => type === 'held')) actions.push('held');
  }
  find('actions').replaceChildren(...actions.map((action, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = index === 0 ? 'button primary' : 'button';
    button.textContent = actionLabels[action];
    button.disabled = creating || Boolean(live?.writing);
    button.addEventListener('click', () => {
      if (action in replyActions) openReply(action);
      else commitAction(action);
    });
    return button;
  }));
}

function renderShare() {
  const shareable = !live || Boolean(live.inviteToken);
  find('share-page').hidden = !shareable;
  find('share-page').disabled = creating;
  find('share-snapshot').hidden = Boolean(live);
  find('share-snapshot').disabled = creating;
  find('share-label').textContent = live ? 'Copy invite link' : 'Create live link';
  const other = role === 'sender' ? page.owner : page.sender;
  find('share-description').textContent = live
    ? `Questions, answers and acknowledgment update here automatically.${shareable ? ` Share the invite with ${other} once.` : ''}`
    : `Invite ${other}. Both people see updates on the same handoff.`;
}

function renderHistory() {
  find('entry-count').textContent = `${page.events.length} ${page.events.length === 1 ? 'event' : 'events'}`;
  find('timeline').replaceChildren(...activityRows(page));
}

function activityRows(snapshot) {
  return snapshot.events.toReversed().map((event) => {
    const info = states[event.type];
    const row = document.createElement('li');
    row.className = 'activity';
    const mark = document.createElement('span');
    mark.className = 'event-mark';
    mark.dataset.type = event.type;
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = info.mark;
    const detail = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'event-title';
    title.textContent = info.title;
    const person = document.createElement('div');
    person.className = 'event-person';
    person.textContent = info.role === 'sender' ? snapshot.sender : snapshot.owner;
    detail.append(title, person);
    if (event.message) {
      const text = document.createElement('p');
      text.className = 'event-text';
      text.textContent = event.message;
      detail.append(text);
    }
    const time = document.createElement('time');
    const date = new Date(event.at);
    time.dateTime = date.toISOString();
    time.title = fullTime.format(date);
    time.textContent = timeFormat.format(date);
    row.append(mark, detail, time);
    return row;
  });
}

function renderClock() {
  const now = Date.now();
  const badge = find('countdown');
  const last = page.events.at(-1);
  let state = 'pending';
  let label;
  if (last.type === 'acknowledged') {
    state = 'done';
    label = last.at < page.dueAt ? 'Closed on time' : 'Closed late';
  } else if (isOverdue(page, now)) {
    state = 'overdue';
    label = 'Overdue';
  } else {
    const seconds = Math.ceil((page.dueAt - now) / 1000);
    label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`;
  }
  if (label !== displayedClock) {
    badge.textContent = label;
    badge.dataset.state = state;
    displayedClock = label;
  }
}

function setRole(nextRole) {
  role = nextRole;
  render();
}

function openReply(action) {
  replyAction = action;
  const form = find('reply-form');
  form.reset();
  showFormError(form, '');
  find('reply-heading').textContent = actionLabels[action];
  const [label, send] = replyActions[action];
  find('reply-label').textContent = label;
  find('send-reply').textContent = send;
  find('reply-dialog').showModal();
}

function showFormError(form, message) {
  const error = form.querySelector('.form-error');
  error.textContent = message;
  error.hidden = !message;
}

async function commitAction(action, message = '') {
  const connection = live;
  if (creating || connection?.writing) return;
  try {
    if (connection) {
      connection.writing = true;
      find('send-reply').disabled = true;
      renderActions(pageStatus(page));
      const updated = await liveRequest(`${livePath}/${connection.id}/actions`, {
        token: connection.token,
        body: { type: action, message, revision: page.events.length },
      });
      if (connection !== live) return;
      page = updated.page;
    } else {
      page = applyAction(page, role, action, message, Math.max(Date.now(), page.events.at(-1).at));
    }
  } catch (error) {
    if (connection !== live) return;
    const message = error.status === 409 ? 'Someone updated this handoff. Review the latest activity before trying again.' : error.message;
    if (find('reply-dialog').open) showFormError(find('reply-form'), message);
    else displayNotice(message);
    return;
  } finally {
    if (connection && connection === live) {
      connection.writing = false;
      find('send-reply').disabled = false;
      renderActions(pageStatus(page));
      void refreshLive();
    }
  }
  if (find('reply-dialog').open) find('reply-dialog').close();
  displayNotice('');
  render();
  announce(states[action].title);
  const next = find('actions').querySelector('button') ?? (find('share-page').hidden ? find('response-heading') : find('share-page'));
  next.focus({ preventScroll: true });
}

function openCompose() {
  const form = find('compose-form');
  form.reset();
  showFormError(form, '');
  find('compose-dialog').showModal();
}

function saveCompose(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const { decision, evidence, sender, owner, minutes } = Object.fromEntries(new FormData(form));
  const now = Date.now();
  let draft;
  try {
    draft = createPage({ decision, evidence, sender, owner, dueAt: now + Number(minutes) * 60_000 }, now);
  } catch (error) {
    showFormError(form, error.message);
    return;
  }
  leaveLive();
  page = draft;
  find('compose-dialog').close();
  displayNotice('');
  setRole('sender');
  announce('Page created. Create a live link to share it.');
  find('share-page').focus();
}

async function showSharedLink(hash, heading, hint) {
  const url = new URL(location.href);
  url.hash = hash;
  let copied = false;
  try {
    await navigator.clipboard.writeText(url.href);
    copied = true;
  } catch {
    // The selected field offers the same link if clipboard access is denied.
  }
  find('share-heading').textContent = heading;
  find('share-hint').textContent = hint;
  find('share-result').textContent = copied ? 'Copied to clipboard.' : 'Select and copy the link below.';
  find('share-url').value = url.href;
  const dialog = find('share-dialog');
  if (!dialog.open) dialog.showModal();
  if (!copied) {
    find('share-url').focus();
    find('share-url').select();
  }
}

function shareSnapshot() {
  return showSharedLink(`page=${encodePage(page)}`, 'Snapshot link', 'Share an updated snapshot after each reply.');
}

async function sharePage() {
  if (creating) return;
  if (!live) {
    creating = true;
    const draft = page;
    render();
    try {
      const created = await liveRequest(livePath, { body: { snapshot: encodePage(page), role } });
      if (page !== draft || live) return;
      const { id, token, inviteToken } = created;
      live = { id, token, inviteToken, loaded: true };
      page = created.page;
      role = created.role;
      try {
        sessionStorage.setItem(`decision-pager-invite:${id}`, JSON.stringify({ token, inviteToken }));
      } catch {
        // The invitation stays available while the page is open.
      }
      history.replaceState(null, '', `#live=${id}.${token}`);
      displayNotice('');
    } catch (error) {
      displayNotice(error.message);
      return;
    } finally {
      creating = false;
      render();
    }
  }
  if (live.inviteToken) {
    const other = role === 'sender' ? page.owner : page.sender;
    await showSharedLink(`live=${live.id}.${live.inviteToken}`, `Invite ${other}`, 'Send this link once. Anyone with it can act as the invited person.');
  }
}

async function liveRequest(path, { token, body } = {}) {
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body) headers.set('Content-Type', 'application/json');
  let response;
  try {
    response = await fetch(path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Error('Could not connect to the live handoff. Try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.page) {
    const error = new Error(data.error || 'Live handoff is unavailable. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function refreshLive() {
  const connection = live;
  if (!connection || connection.reading || connection.writing || connection.missing) return;
  connection.reading = true;
  try {
    const updated = await liveRequest(`${livePath}/${connection.id}`, { token: connection.token });
    if (live !== connection || connection.writing) return;
    if (connection.offline || !connection.loaded) displayNotice('');
    connection.offline = false;
    if (!connection.loaded || updated.page.events.length > page.events.length) {
      const firstLoad = !connection.loaded;
      connection.loaded = true;
      page = updated.page;
      role = updated.role;
      render();
      if (!firstLoad) announce(responseCopy(pageStatus(page))[0]);
    }
  } catch (error) {
    if (live !== connection || connection.writing) return;
    connection.offline = true;
    connection.missing = error.status === 404;
    displayNotice(error.message);
  } finally {
    connection.reading = false;
  }
}

function loadLocation() {
  find('reply-dialog').close();
  find('send-reply').disabled = false;
  pendingConflict = undefined;
  find('conflict-dialog').close();
  if (location.hash.startsWith('#live=')) {
    const [, id, token] = liveHash.exec(location.hash) ?? [];
    live = { id, token };
    if (id) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(`decision-pager-invite:${id}`));
        if (saved?.token === token) live.inviteToken = saved.inviteToken;
      } catch {
        // An invited participant only needs their own link.
      }
      displayNotice('Opening live handoff…');
    } else {
      live.missing = true;
      displayNotice('This live handoff link is incomplete. Ask for the full invite link.');
    }
    render();
    void refreshLive();
    return;
  }
  if (live) ({ page, role } = loadCached());
  live = undefined;
  displayNotice('');
  importLink();
  render();
}

function leaveLive() {
  if (!live) return;
  live = undefined;
  find('send-reply').disabled = false;
  history.replaceState(null, '', location.pathname + location.search);
}

function freshDemo() {
  return { ...demoPage(), id: `${demoId}-${crypto.randomUUID()}` };
}

loadLocation();
window.setInterval(renderClock, 1000);
window.setInterval(() => { if (!document.hidden) void refreshLive(); }, 2500);
window.addEventListener('focus', refreshLive);
window.addEventListener('hashchange', loadLocation);
find('role-sender').addEventListener('click', () => setRole('sender'));
find('role-recipient').addEventListener('click', () => setRole('recipient'));
find('open-compose').addEventListener('click', openCompose);
find('compose-form').addEventListener('submit', saveCompose);
find('reply-form').addEventListener('submit', (event) => {
  event.preventDefault();
  commitAction(replyAction, new FormData(event.currentTarget).get('message'));
});
find('share-page').addEventListener('click', sharePage);
find('share-snapshot').addEventListener('click', shareSnapshot);
find('conflict-dialog').addEventListener('close', (event) => {
  if (!event.currentTarget.open) pendingConflict = undefined;
});
find('use-incoming-snapshot').addEventListener('click', () => {
  if (!pendingConflict) return;
  page = pendingConflict;
  find('conflict-dialog').close();
  setRole(defaultRole(pageStatus(page)));
  announce('Now showing the incoming snapshot.');
  find('response-heading').focus({ preventScroll: true });
});
find('reset-demo').addEventListener('click', () => find('reset-dialog').showModal());
find('confirm-reset').addEventListener('click', () => {
  leaveLive();
  page = freshDemo();
  find('reset-dialog').close();
  displayNotice('');
  setRole('recipient');
  announce('Demo reset. A new synthetic page is ready.');
});
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => find(button.dataset.close).close());
}
