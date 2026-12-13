// Framework-free arrangement data: the query, its normalization, and the
// name/side helpers. Shared by the web app (lib/store.js) and the mobile app,
// so keep it free of React, Next, and platform APIs, and use relative imports.
import { listNames } from './custody';

export const MEMBER_COLS = 'household_members(user_id, profiles(id,name,email))';

export const ARRANGEMENT_SELECT = `*,
  h_household:households!arrangements_h_household_id_fkey(id, name, ${MEMBER_COLS}),
  c_household:households!arrangements_c_household_id_fkey(id, name, ${MEMBER_COLS}),
  member_identities(*), arrangement_prefs(*),
  arrangement_viewers(user_id, profiles(id,name,email)),
  children(*), schedules(*), deviations(*), expenses(*), settlements(*),
  day_comments(*, profiles(id,name,email)), activities(*),
  todos(*, todo_comments(*, profiles(id,name,email)), todo_reads(user_id, seen_at)),
  posts(*, profiles(id,name,email), post_comments(*, profiles(id,name,email)), post_reads(user_id, seen_at)),
  files(*, profiles(id,name,email))`;

// Flatten members, pick the schedule, and sort every child collection.
export function normalizeArrangement(a) {
  return {
    ...a,
    // Flat member list across both homes: [{ user_id, side, profiles }]
    members: ['h', 'c'].flatMap(side =>
      (a[side + '_household']?.household_members || []).map(m => ({ ...m, side }))),
    schedule: Array.isArray(a.schedules) ? a.schedules[0] || null : a.schedules,
    children: (a.children || []).sort((x, y) => x.name.localeCompare(y.name)),
    deviations: (a.deviations || []).sort((x, y) => (x.start_date < y.start_date ? -1 : 1)),
    expenses: (a.expenses || []).sort((x, y) => (x.date < y.date ? 1 : -1)),
    settlements: (a.settlements || []).sort((x, y) => (x.date < y.date ? 1 : -1)),
    day_comments: (a.day_comments || []).sort((x, y) => (x.created_at < y.created_at ? -1 : 1)),
    // 24h times sort chronologically; untimed activities sink to the bottom
    activities: (a.activities || []).sort((x, y) => (x.time || '99') < (y.time || '99') ? -1 : 1),
    posts: (a.posts || [])
      .map(p => ({
        ...p,
        comments: (p.post_comments || []).sort((x, y) => (x.created_at < y.created_at ? -1 : 1)),
      }))
      // newest activity first: latest reply, else the post itself
      .sort((x, y) => {
        const lx = x.post_comments?.length ? x.post_comments[x.post_comments.length - 1].created_at : x.created_at;
        const ly = y.post_comments?.length ? y.post_comments[y.post_comments.length - 1].created_at : y.created_at;
        return lx < ly ? 1 : -1;
      }),
    files: (a.files || []).sort((x, y) => (x.created_at < y.created_at ? 1 : -1)),
    todos: (a.todos || [])
      .map(t => ({
        ...t,
        comments: (t.todo_comments || []).sort((x, y) => (x.created_at < y.created_at ? -1 : 1)),
      }))
      .sort((x, y) => ((x.due || '9999') < (y.due || '9999') ? -1 : 1)),
  };
}

/* ---------- helpers ---------- */

const PARENT_IDENTITIES = ['mom', 'dad'];

export function identityOf(arr, userId) {
  return (arr.member_identities || []).find(i => i.user_id === userId) || null;
}

export function identityLabel(ident) {
  if (!ident) return null;
  if (ident.label) return ident.label;
  return ident.identity === 'other' ? null
    : ident.identity[0].toUpperCase() + ident.identity.slice(1);
}

// The parent on a side: the member who declared mom/dad, else anyone with a
// declared identity, else the first member.
function sideParent(arr, side) {
  const members = (arr.members || []).filter(m => m.side === side);
  return members.find(m => PARENT_IDENTITIES.includes(identityOf(arr, m.user_id)?.identity))
    || members.find(m => identityOf(arr, m.user_id))
    || members[0] || null;
}

// Display name for a side of an arrangement ('h'/'c'). Real people win;
// the stored labels are placeholders for a side nobody has joined yet.
export function sideName(arr, side) {
  const p = sideParent(arr, side);
  if (p) return p.profiles?.name || p.profiles?.email;
  const placeholder = side === 'h' ? arr.h_label : arr.c_label;
  return placeholder || (side === 'h' ? 'Us' : 'Them');
}

// The side ('h'/'c') I personally am on, or null when I'm a viewer/child.
export function mySide(arr, meId) {
  const m = (arr.members || []).find(x => x.user_id === meId);
  return m ? m.side : null;
}

// Have both homes got someone in them yet?
export function bothSidesJoined(arr) {
  return ['h', 'c'].every(s => (arr.members || []).some(m => m.side === s));
}

export function isViewer(arr, meId) {
  return (arr.arrangement_viewers || []).some(v => v.user_id === meId);
}

// Arrangement display name: my nickname, else the kids' names, else the
// stored name. Kids' names read correctly from every chair; "My kids" doesn't.
// (RLS only ever returns the signed-in user's prefs rows.)
export function arrName(arr) {
  const nick = (arr.arrangement_prefs || [])[0]?.nickname;
  if (nick) return nick;
  const kids = (arr.children || []).map(k => k.name.split(' ')[0]);
  if (kids.length) return listNames(kids);
  return arr.name;
}

export function kidName(arr, id) {
  return (arr.children || []).find(k => k.id === id)?.name || '?';
}

/* ---------- read receipts ---------- */

// The latest message on a post or to-do: its last reply, else the item itself.
function latest(item) {
  const c = item.comments || [];
  const m = c.length ? c[c.length - 1] : item;
  return { author: m.author ?? m.created_by, at: new Date(m.created_at) };
}

const readsOf = item => item.post_reads || item.todo_reads || [];

// Who has read my latest message on a post or to-do, as { seen: [{ name, at }] }.
// Null unless I wrote that message (otherwise the reply is mine to give) and
// someone else in the arrangement could read it. Viewers' reads aren't kept.
export function readReceipt(arr, item, meId) {
  const last = latest(item);
  if (last.author !== meId) return null;
  const others = (arr.members || []).filter(m => m.user_id !== meId);
  if (!others.length) return null;
  const seen = others.flatMap(m => {
    const r = readsOf(item).find(x => x.user_id === m.user_id);
    return r && new Date(r.seen_at) >= last.at ? [{ name: m.profiles?.name || m.profiles?.email, at: r.seen_at }] : [];
  });
  return { seen };
}

// "Seen by Jordan" or "Not seen yet"
export function receiptText(receipt) {
  if (!receipt) return null;
  return receipt.seen.length ? `Seen by ${listNames(receipt.seen.map(s => s.name))}` : 'Not seen yet';
}

// Should opening this record a read? Yes when someone else wrote the latest
// message and I haven't opened it since.
export function needsRead(item, meId) {
  const last = latest(item);
  if (last.author === meId) return false;
  const mine = readsOf(item).find(r => r.user_id === meId);
  return !mine || new Date(mine.seen_at) < last.at;
}
