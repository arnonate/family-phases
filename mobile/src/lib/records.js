import { holidayName, occurrence, ruleText } from '@shared/holidays';
import { owesLine, payLabel } from '@/components/expenses';
import {
  PATTERN_LABELS, addDays, balance, daySummary, expenseSplit, money, pd, todayStr,
} from '@shared/custody';
import { arrName, kidName, sideName } from '@shared/arrangements';

// The dated records export (Settings → Export records): one arrangement over
// a period, as an HTML page that expo-print turns into a PDF. Plain and
// factual, for a mediator or lawyer as much as for the family: every entry
// carries its date and who made it, and the header says when the copy was
// made and that later deletions won't show in it.

export const SECTIONS = [
  ['schedule', 'Schedule and changes'],
  ['expenses', 'Expenses and payments'],
  ['messages', 'Messages'],
  ['todos', 'To-dos'],
];

const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]));
const day = d => pd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const stamp = ts => new Date(ts).toLocaleString(undefined,
  { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const inRange = (d, from, to) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;

// "UTC−06:00", for the device's zone on `now`
export function utcOffset(now) {
  const m = -now.getTimezoneOffset();
  const hh = String(Math.floor(Math.abs(m) / 60)).padStart(2, '0');
  const mm = String(Math.abs(m) % 60).padStart(2, '0');
  return `UTC${m < 0 ? '−' : '+'}${hh}:${mm}`;
}

// Names for everyone the arrangement mentions. Anyone no longer in it (a
// deleted account, or someone disconnected) reads as a former member.
function people(arr) {
  const names = new Map();
  const add = p => p?.id && names.set(p.id, p.name || p.email);
  (arr.members || []).forEach(m => add(m.profiles));
  (arr.arrangement_viewers || []).forEach(v => add(v.profiles));
  (arr.posts || []).forEach(p => { add(p.profiles); (p.comments || []).forEach(c => add(c.profiles)); });
  (arr.day_comments || []).forEach(c => add(c.profiles));
  (arr.todos || []).forEach(t => (t.comments || []).forEach(c => add(c.profiles)));
  return id => (id ? names.get(id) || 'Former member' : '');
}

function table(head, rows, empty) {
  if (!rows.length) return `<p class="empty">${esc(empty)}</p>`;
  return `<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function kids(arr, ids) {
  return ids?.length ? ids.map(id => esc(kidName(arr, id))).join(', ') : 'All';
}

// The holiday rules as they stand, with their dates in the period's last year
function holidayRules(arr, to) {
  const rules = arr.schedule?.holidays || [];
  if (!rules.length) return '';
  const y = Number(to.slice(0, 4));
  const rows = rules.map(h => {
    const occ = occurrence(h, y);
    return [
      esc(holidayName(h)),
      occ ? (occ[0] === occ[1] ? day(occ[0]) : `${day(occ[0])} – ${day(occ[1])}`) : 'Dates not set',
      esc(ruleText(h, w => sideName(arr, w), y)),
    ];
  });
  return `<h3>Holidays</h3>
    <p class="meta">The holiday rules when this copy was made. On these days they override the regular pattern.</p>
    ${table(['Holiday', `Dates in ${y}`, 'Who has it'], rows, '')}`;
}

function schedule(arr, from, to, who) {
  const h = sideName(arr, 'h');
  const c = sideName(arr, 'c');
  const sch = arr.schedule;
  const regular = sch?.anchor_date
    ? `${esc(PATTERN_LABELS[sch.type] || sch.type)}, with the cycle starting ${day(sch.anchor_date)}${arr.transfer_time ? `. Handoffs at ${esc(arr.transfer_time)}` : ''}.`
    : 'No regular schedule set.';

  // Nights with each home per month, from the regular schedule plus accepted
  // changes. Counting starts when the cycle did: nights before it would be made up.
  const start = sch?.anchor_date && sch.anchor_date > from ? sch.anchor_date : from;
  const months = new Map();
  for (let d = start; sch?.anchor_date && d <= to; d = addDays(d, 1)) {
    const w = daySummary(sch, arr.deviations, arr.children, d);
    const key = d.slice(0, 7);
    const m = months.get(key) || { h: 0, c: 0, mix: 0 };
    if (w) m[w] += 1;
    months.set(key, m);
  }
  const nightRows = [...months].map(([key, m]) => [
    esc(pd(`${key}-01`).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })),
    m.h, m.c, m.mix,
  ]);

  const changes = arr.deviations
    .filter(d => (d.start_date <= to && d.end_date >= from) || inRange(d.created_at, from, to))
    .map(d => [
      d.start_date === d.end_date ? day(d.start_date) : `${day(d.start_date)} – ${day(d.end_date)}`,
      esc(sideName(arr, d.who)), kids(arr, d.child_ids), esc(d.status),
      `${esc(who(d.proposed_by))}${d.created_at ? `<br><span class="meta">${stamp(d.created_at)}</span>` : ''}`,
      esc(who(d.decided_by)),
      esc([d.note, d.decision_note].filter(Boolean).join(' · ')),
    ]);

  const notes = (arr.day_comments || []).filter(n => inRange(n.date, from, to)).map(n => [
    day(n.date), esc(who(n.author)), `<span class="meta">${stamp(n.created_at)}</span>`, esc(n.body),
  ]);

  return `<h2>Schedule</h2>
    <p>${regular}</p>
    ${holidayRules(arr, to)}
    <h3>Nights with each home</h3>
    ${start > from ? `<p class="meta">Counted from ${day(start)}, when the cycle started.</p>` : ''}
    ${table(['Month', `With ${h}`, `With ${c}`, 'Split'], nightRows, 'No nights in this period.')}
    <h3>Schedule changes</h3>
    ${table(['Dates', 'With', 'Kids', 'Status', 'Proposed by', 'Decided by', 'Note'], changes, 'No schedule changes in this period.')}
    ${notes.length ? `<h3>Notes on calendar days</h3>${table(['Day', 'By', 'Written', 'Note'], notes, '')}` : ''}`;
}

function expenses(arr, from, to, who) {
  const h = sideName(arr, 'h');
  const list = arr.expenses.filter(e => inRange(e.date, from, to))
    .sort((x, y) => (x.date < y.date ? -1 : 1));
  const rows = list.map(e => [
    day(e.date), esc(e.description || ''), esc(e.category), kids(arr, e.child_ids),
    `<span class="num">${money(Number(e.amount))}</span>`,
    esc(sideName(arr, e.paid_by)),
    `<span class="num">${money(Number(e.amount) * expenseSplit(arr, e))}</span>`,
    esc(e.status) + (e.decision_note ? `<br><span class="meta">${esc(e.decision_note)}</span>` : ''),
    `${esc(who(e.created_by))}${e.created_at ? `<br><span class="meta">${stamp(e.created_at)}</span>` : ''}`,
  ]);
  const pays = arr.settlements.filter(p => inRange(p.date, from, to))
    .sort((x, y) => (x.date < y.date ? -1 : 1))
    .map(p => [
      day(p.date), `<span class="num">${money(Number(p.amount))}</span>`, esc(payLabel(arr, p)), esc(p.note || ''),
      `${esc(who(p.created_by))}${p.created_at ? `<br><span class="meta">${stamp(p.created_at)}</span>` : ''}`,
    ]);
  const approved = list.filter(e => e.status === 'approved').reduce((n, e) => n + Number(e.amount), 0);
  const bal = balance(arr, arr.expenses, arr.settlements);
  return `<h2>Expenses and payments</h2>
    ${table(['Date', 'Description', 'Category', 'Kids', 'Amount', 'Paid by', `${h}'s share`, 'Status', 'Added by'], rows, 'No expenses in this period.')}
    <p>Approved expenses in this period: <b>${money(approved)}</b>. Balance across all records when this copy was made:
      <b>${Math.abs(bal) < 0.005 ? 'all settled up' : `${money(Math.abs(bal))}, ${esc(owesLine(arr, bal))}`}</b>.</p>
    <h3>Payments</h3>
    ${table(['Date', 'Amount', 'From → to', 'Note', 'Recorded by'], pays, 'No payments in this period.')}`;
}

function messages(arr, from, to, who) {
  const threads = arr.posts
    .filter(p => inRange(p.created_at, from, to) || (p.comments || []).some(c => inRange(c.created_at, from, to)))
    .sort((x, y) => (x.created_at < y.created_at ? -1 : 1));
  if (!threads.length) return '<h2>Messages</h2><p class="empty">No messages in this period.</p>';
  return `<h2>Messages</h2>${threads.map(p => `
    <div class="thread">
      <h3>${esc(p.title)}</h3>
      <p class="meta">Started by ${esc(who(p.author))} · ${stamp(p.created_at)}</p>
      ${p.body ? `<p class="body">${esc(p.body)}</p>` : ''}
      ${(p.comments || []).map(c => `<div class="reply"><p class="meta"><b>${esc(who(c.author))}</b> · ${stamp(c.created_at)}</p>
        <p class="body">${esc(c.body)}</p></div>`).join('')}
    </div>`).join('')}`;
}

function todos(arr, from, to, who) {
  const rows = arr.todos
    .filter(t => inRange(t.created_at, from, to) || inRange(t.due, from, to))
    .map(t => [
      esc(t.title), t.child_id ? esc(kidName(arr, t.child_id)) : '', esc(who(t.assigned_to)),
      t.due ? day(t.due) : '', t.done ? 'Done' : 'Open',
      `${esc(who(t.created_by))}${t.created_at ? `<br><span class="meta">${stamp(t.created_at)}</span>` : ''}`,
    ]);
  return `<h2>To-dos</h2>${table(['To-do', 'Kid', 'Assigned to', 'Due', 'Status', 'Added by'], rows, 'No to-dos in this period.')}`;
}

export function recordsHtml({ arr, me, from, to, include, now = new Date() }) {
  const who = people(arr);
  const home = side => {
    const names = (arr.members || []).filter(m => m.side === side).map(m => m.profiles?.name || m.profiles?.email);
    return names.length ? names.join(', ') : `${sideName(arr, side)} (not joined)`;
  };
  const parts = {
    schedule: () => schedule(arr, from, to, who),
    expenses: () => expenses(arr, from, to, who),
    messages: () => messages(arr, from, to, who),
    todos: () => todos(arr, from, to, who),
  };
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(arrName(arr))} records</title>
<style>
  @page { margin: 44px 40px; }
  body { font: 10.5px/1.45 -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #1c2333; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 15px; margin: 26px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #c9cfdc; }
  h3 { font-size: 12px; margin: 16px 0 6px; }
  h2, h3 { page-break-after: avoid; break-after: avoid; }
  p { margin: 4px 0; }
  .sub { font-size: 12.5px; color: #48506a; }
  .meta { color: #6b7389; font-size: 9.5px; }
  .empty { color: #6b7389; font-style: italic; }
  .facts td { border: none; padding: 1px 12px 1px 0; vertical-align: top; }
  .facts td:first-child { color: #6b7389; white-space: nowrap; }
  .note { margin-top: 10px; padding: 8px 10px; background: #f2f4f9; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; }
  thead { display: table-header-group; }
  th { text-align: left; font-weight: 600; background: #eef1f7; }
  th, td { border: 1px solid #d5dae5; padding: 4px 5px; vertical-align: top; }
  tr, .reply { page-break-inside: avoid; }
  .num { white-space: nowrap; }
  .thread { margin-bottom: 14px; }
  .reply { margin: 6px 0 0 14px; padding-left: 8px; border-left: 2px solid #d5dae5; }
  .body { white-space: pre-wrap; }
</style></head><body>
  <h1>Family Phases records</h1>
  <p class="sub">${esc(arrName(arr))} · ${day(from)} to ${day(to)}</p>
  <table class="facts">
    <tr><td>${esc(sideName(arr, 'h'))}'s home</td><td>${esc(home('h'))}</td></tr>
    <tr><td>${esc(sideName(arr, 'c'))}'s home</td><td>${esc(home('c'))}</td></tr>
    <tr><td>Children</td><td>${esc(arr.children.map(k => k.name).join(', ') || 'None listed')}</td></tr>
    <tr><td>Created</td><td>${stamp(now)} by ${esc(me?.name || me?.email || '')}. Times are ${utcOffset(now)}.</td></tr>
  </table>
  <p class="note">A copy of the records in Family Phases as they stood when it was created. Messages, replies and
    expenses can be deleted in the app, and anything deleted before this copy was made does not appear in it.</p>
  ${SECTIONS.filter(([k]) => include.includes(k)).map(([k]) => parts[k]()).join('')}
</body></html>`;
}

// The first date anything in the arrangement is about, for "Everything"
function earliest(arr, fallback) {
  const dates = [
    arr.schedule?.anchor_date,
    ...arr.expenses.map(e => e.date), ...arr.settlements.map(p => p.date),
    ...arr.deviations.map(d => d.start_date),
    ...arr.posts.map(p => p.created_at?.slice(0, 10)),
    ...arr.todos.map(t => t.created_at?.slice(0, 10)),
    ...(arr.day_comments || []).map(c => c.date),
  ].filter(Boolean).sort();
  return dates[0] && dates[0] < fallback ? dates[0] : fallback;
}

export function periodRange(period, arr, today = todayStr()) {
  if (period === '3m') return [addDays(today, -91), today];
  if (period === 'year') return [`${today.slice(0, 4)}-01-01`, today];
  if (period === 'all') return [earliest(arr, addDays(today, -365)), today];
  return [addDays(today, -365), today];
}

export const recordsTitle = (name, to) => `family-phases-records-${name.replace(/[^\w-]+/g, '-')}-${to}`;
