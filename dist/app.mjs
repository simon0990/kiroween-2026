import { applyAction, createPage, decodePage, demoPage, encodePage, isOverdue, pageStatus, reconcilePage } from './pager.mjs';

const find = (id) => document.getElementById(id);
const cacheKey = 'decision-pager-active';
const demoId = 'DP-104';
const states = {
  sent: { screen: 'New page', title: 'Page sent', mark: '•', role: 'sender' },
  read: { screen: 'Read', title: 'Page read', mark: '○', role: 'recipient' },
  callback: { screen: 'Callback requested', title: 'Callback requested', mark: '?', role: 'recipient' },
  clarified: { screen: 'Clarification received', title: 'Clarification sent', mark: '↵', role: 'sender' },
  acknowledged: { screen: 'Acknowledged', title: 'Handoff acknowledged', mark: '✓', role: 'recipient' },
};
const actionLabels = {
  read: 'Mark as read',
  callback: 'Request callback',
  clarified: 'Send clarification',
  acknowledged: 'Acknowledge',
};
const descriptions = {
  recipient: {
    sent: 'Mark the page as read to start the handoff.',
    read: 'Acknowledge the decision or send one focused question back.',
    callback: 'Waiting for the outgoing shift to answer your question.',
    clarified: 'Review the reply before acknowledging the decision.',
    acknowledged: 'You acknowledged the decision. This handoff is closed.',
  },
  sender: {
    sent: 'Waiting for the incoming shift to read this page.',
    read: 'The incoming shift has read your page. Acknowledgment is pending.',
    callback: 'Reply to the incoming shift’s question.',
    clarified: 'Clarification sent. The incoming shift can now acknowledge.',
    acknowledged: 'The incoming shift acknowledged the decision. This handoff is closed.',
  },
};
const timeFormat = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZoneName: 'short' });
const fullTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium' });

let { page, role } = loadCached();
let replyAction;
let displayedClock;

function loadCached() {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (cached) return { page: decodePage(cached.token), role: cached.role === 'sender' ? 'sender' : 'recipient' };
  } catch {
    // The demo still works when browser storage is unavailable or invalid.
  }
  return { page: demoPage(), role: 'recipient' };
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
    const local = reconcilePage(page, imported);
    if (local !== page || pageStatus(imported) === pageStatus(local)) {
      page = local;
      const status = pageStatus(page);
      role = ['sent', 'clarified'].includes(status) ? 'recipient' : 'sender';
    }
    displayNotice('');
  } catch (error) {
    displayNotice(error.message);
  }
  history.replaceState(null, '', location.pathname + location.search);
}

function render() {
  const status = pageStatus(page);
  const badge = document.createElement('span');
  badge.className = 'signal';
  badge.setAttribute('aria-hidden', 'true');
  find('context-label').lastChild.textContent = page.id.startsWith(`${demoId}-`) ? ' Synthetic incident' : ' Handoff workspace';
  find('page-id').textContent = displayId(page.id);
  find('screen-state').replaceChildren(badge, states[status].screen);
  find('page-heading').textContent = page.decision;
  find('screen-owner').textContent = page.owner;
  find('screen-sender').textContent = page.sender;
  find('evidence-text').textContent = page.evidence;
  find('role-sender').setAttribute('aria-pressed', role === 'sender');
  find('role-recipient').setAttribute('aria-pressed', role === 'recipient');
  find('response-heading').textContent = status === 'acknowledged' ? 'Handoff complete' : 'Your response';
  find('response-description').textContent = descriptions[role][status];
  const latestReply = find('latest-reply');
  latestReply.textContent = page.events.at(-1).message ?? '';
  latestReply.hidden = !latestReply.textContent;
  const deadline = new Date(page.dueAt);
  find('due-time').dateTime = deadline.toISOString();
  find('due-time').textContent = timeFormat.format(deadline);
  find('due-date').textContent = shortDate.format(deadline);
  renderActions(status);
  renderHistory();
  renderClock();
  remember();
}

function displayId(id) {
  return id.startsWith(`${demoId}-`) ? demoId : id;
}

function renderActions(status) {
  let actions = [];
  if (role === 'sender' && status === 'callback') actions = ['clarified'];
  if (role === 'recipient' && status === 'sent') actions = ['read'];
  if (role === 'recipient' && ['read', 'clarified'].includes(status)) {
    actions = ['acknowledged'];
    if (page.events.filter(({ type }) => type === 'callback').length < 3) actions.push('callback');
  }
  find('actions').replaceChildren(...actions.map((action, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = index === 0 ? 'button primary' : 'button';
    button.textContent = actionLabels[action];
    button.addEventListener('click', () => {
      if (['callback', 'clarified'].includes(action)) openReply(action);
      else commitAction(action);
    });
    return button;
  }));
}

function renderHistory() {
  find('entry-count').textContent = `${page.events.length} ${page.events.length === 1 ? 'event' : 'events'}`;
  find('timeline').replaceChildren(...page.events.toReversed().map((event) => {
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
    person.textContent = info.role === 'sender' ? page.sender : page.owner;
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
  }));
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
  find('reply-label').textContent = action === 'callback' ? 'Your question' : 'Your clarification';
  find('send-reply').textContent = action === 'callback' ? 'Send question' : 'Send clarification';
  find('reply-dialog').showModal();
}

function showFormError(form, message) {
  const error = form.querySelector('.form-error');
  error.textContent = message;
  error.hidden = !message;
}

function commitAction(action, message = '') {
  try {
    page = applyAction(page, role, action, message, Math.max(Date.now(), page.events.at(-1).at));
  } catch (error) {
    if (find('reply-dialog').open) showFormError(find('reply-form'), error.message);
    else displayNotice(error.message);
    return;
  }
  if (find('reply-dialog').open) find('reply-dialog').close();
  displayNotice('');
  render();
  announce(states[action].title);
  const next = find('actions').querySelector('button') ?? find('share-page');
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
  try {
    page = createPage({ decision, evidence, sender, owner, dueAt: now + Number(minutes) * 60_000 }, now);
  } catch (error) {
    showFormError(form, error.message);
    return;
  }
  find('compose-dialog').close();
  displayNotice('');
  setRole('sender');
  announce('Page created. Copy the handoff link to deliver it.');
  find('share-page').focus();
}

async function sharePage() {
  const url = new URL(location.href);
  url.hash = `page=${encodePage(page)}`;
  let copied = false;
  try {
    await navigator.clipboard.writeText(url.href);
    copied = true;
  } catch {
    // The selected field offers the same link if clipboard access is denied.
  }
  find('share-result').textContent = copied ? 'Copied to clipboard.' : 'Select and copy the link below.';
  find('share-url').value = url.href;
  const dialog = find('share-dialog');
  if (!dialog.open) dialog.showModal();
  if (!copied) {
    find('share-url').focus();
    find('share-url').select();
  }
}

function freshDemo() {
  return { ...demoPage(), id: `${demoId}-${crypto.randomUUID()}` };
}

if (page.id === demoId) page = freshDemo();
importLink();
render();
window.setInterval(renderClock, 1000);
window.addEventListener('hashchange', () => {
  importLink();
  render();
});
find('role-sender').addEventListener('click', () => setRole('sender'));
find('role-recipient').addEventListener('click', () => setRole('recipient'));
find('open-compose').addEventListener('click', openCompose);
find('compose-form').addEventListener('submit', saveCompose);
find('reply-form').addEventListener('submit', (event) => {
  event.preventDefault();
  commitAction(replyAction, new FormData(event.currentTarget).get('message'));
});
find('share-page').addEventListener('click', sharePage);
find('reset-demo').addEventListener('click', () => find('reset-dialog').showModal());
find('confirm-reset').addEventListener('click', () => {
  page = freshDemo();
  find('reset-dialog').close();
  displayNotice('');
  setRole('recipient');
  announce('Demo reset. A new synthetic page is ready.');
});
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => find(button.dataset.close).close());
}
