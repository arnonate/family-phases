// Notification rules shared by the web app, the mobile app, and the server:
// where each type leads, and who gets it by push and email.

// Where a notification points, by its type prefix (parent routes are enough).
const NOTIF_ROUTES = [
  ['expense', '/expenses'],
  ['support', '/expenses'],
  ['deviation', '/calendar'],
  ['day_comment', '/calendar'],
  ['todo', '/todos'],
  ['post', '/messages'],
  ['file', '/files'],
];
export const notifHref = type =>
  NOTIF_ROUTES.find(([prefix]) => (type || '').startsWith(prefix))?.[1] || '/dashboard';

// Who notification emails come from. People are told to add it to their
// contacts so the emails stay out of spam.
export const EMAIL_FROM_ADDRESS = 'phases@apps.natearnold.me';
export const EMAIL_FROM = `Family Phases <${EMAIL_FROM_ADDRESS}>`;

// Where people write to us: the help screen, support page and policies
export const SUPPORT_EMAIL = 'phases@apps.natearnold.me';

// The groups people turn push and email on or off for, by type prefix.
export const NOTIF_CATEGORIES = [
  { key: 'messages', label: 'Messages', prefixes: ['post'] },
  { key: 'schedule', label: 'Schedule changes', prefixes: ['deviation'] },
  { key: 'expenses', label: 'Expenses', prefixes: ['expense', 'support'] },
  { key: 'comments', label: 'Comments', hint: 'On to-dos and calendar days', prefixes: ['todo', 'day_comment'] },
  { key: 'files', label: 'Files', prefixes: ['file'] },
];
export const notifCategory = type =>
  NOTIF_CATEGORIES.find(c => c.prefixes.some(p => (type || '').startsWith(p)))?.key || null;

// What everyone gets until they change it (user_prefs.notify stores only
// their changes). The digest is the morning email that carries every
// emailed category except messages, which email right away.
export const DEFAULT_NOTIFY = {
  push: { messages: true, schedule: true, expenses: true, comments: false, files: false },
  email: { messages: true, schedule: true, expenses: true, comments: true, files: true },
  digest: true,
};

export function notifyPrefs(stored) {
  const s = stored || {};
  return {
    push: { ...DEFAULT_NOTIFY.push, ...s.push },
    email: { ...DEFAULT_NOTIFY.email, ...s.email },
    digest: s.digest ?? DEFAULT_NOTIFY.digest,
  };
}

// The part of merged prefs that differs from the defaults: what gets stored,
// so a later change to a default still reaches people who never touched it.
export function notifyDiff(prefs) {
  const p = notifyPrefs(prefs);
  const out = {};
  for (const ch of ['push', 'email']) {
    const changed = Object.entries(p[ch]).filter(([k, v]) => DEFAULT_NOTIFY[ch][k] !== v);
    if (changed.length) out[ch] = Object.fromEntries(changed);
  }
  if (p.digest !== DEFAULT_NOTIFY.digest) out.digest = p.digest;
  return out;
}

// Whether a notification type should go out on a channel for these prefs
// (raw user_prefs.notify or already merged). Types outside every category
// never push and always email.
export function wants(prefs, channel, type) {
  const p = notifyPrefs(prefs);
  const cat = notifCategory(type);
  if (channel === 'digest') return p.digest && (!cat || p.email[cat]);
  return cat ? !!p[channel][cat] : channel === 'email';
}

// Who gets a morning digest and what's in it. The digest is a daily habit,
// so everyone with it on gets one every morning, updates or not.
//   people:   Map of userId -> { to, name } for everyone in a home on an arrangement
//   pending:  notification rows not yet emailed
//   prefsOf:  Map of userId -> their stored user_prefs.notify
// Rows that won't be in anyone's digest come back in skipIds so the caller
// can mark them emailed instead of letting them pile up.
export function planDigests(people, pending, prefsOf) {
  const digests = new Map();
  for (const [userId, p] of people) {
    if (notifyPrefs(prefsOf.get(userId)).digest) digests.set(userId, { userId, ...p, items: [] });
  }
  const skipIds = [];
  for (const n of pending) {
    const d = digests.get(n.user_id);
    if (d && wants(prefsOf.get(n.user_id), 'digest', n.type)) d.items.push(n);
    else skipIds.push(n.id);
  }
  return { digests: [...digests.values()], skipIds };
}

// Push headline for each type. A type missing here never pushes.
const PUSH_TITLES = {
  post: 'New conversation',
  post_comment: 'New reply',
  deviation_proposed: 'Schedule change proposed',
  deviation_accepted: 'Schedule change accepted',
  deviation_declined: 'Schedule change declined',
  expense_pending: 'Expense needs approval',
  expense_approved: 'Expense approved',
  expense_disputed: 'Expense disputed',
  support_due: 'Support due',
  todo_comment: 'New comment on a to-do',
  day_comment: 'New comment on the calendar',
  file: 'New file',
};

// The push payload for a notifications row, or null when it shouldn't push:
// pre-read rows are the actor's own copy, and prefs (the recipient's
// user_prefs.notify) can turn a category off.
export function pushPayload(n, prefs) {
  if (!n || n.read || !PUSH_TITLES[n.type] || !wants(prefs, 'push', n.type)) return null;
  return {
    title: PUSH_TITLES[n.type],
    body: n.message,
    url: notifHref(n.type),
    // Same source row (e.g. one conversation) replaces rather than stacks
    tag: n.ref_id || String(n.id),
  };
}
