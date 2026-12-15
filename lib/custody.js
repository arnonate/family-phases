// Custody engine. Sides: 'h' = household parent, 'c' = co-parent.
// Who has the kids on a day: the regular pattern, then any holiday rule on the
// schedule, then accepted deviations (schedule changes both homes agreed to).
// Only ACCEPTED deviations affect the calendar.
import { ds, pd, addDays, diffDays } from './dates';
import { holidayOn } from './holidays';

export const PRESETS = {
  weeks: [...Array(14)].map((_, i) => (i < 7 ? 'h' : 'c')),
  223: ['h','h','c','c','h','h','h','c','c','h','h','c','c','c'],
  2255: ['h','h','c','c','h','h','h','h','h','c','c','c','c','c'],
  eow: ['h','h','h','c','c','c','c','c','c','c','c','c','c','c'],
};
export const PATTERN_LABELS = {
  weeks: 'Alternating weeks (7/7)',
  223: '2-2-3 rotation',
  2255: '2-2-5-5 rotation',
  eow: 'Every other weekend',
  custom: 'Custom 14-day cycle',
};
export const CATS = ['Medical', 'School', 'Extra-curricular', 'Other'];

export { ds, pd, addDays, diffDays } from './dates';
export function todayStr() { return ds(new Date()); }
export function fmt(s, opts) { return pd(s).toLocaleDateString(undefined, opts || { weekday: 'short', month: 'short', day: 'numeric' }); }
export function money(n) { return (n < 0 ? '-' : '') + '$' + Math.abs(n).toFixed(2); }
// Canonical activity times are 24h "HH:MM"; render as "5:30 PM".
// Legacy free-text values pass through untouched.
export function fmtTime(t) {
  if (!t) return '';
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return t;
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}

// "A", "A & B", "A, B & C" — reads as prose at any length.
export function listNames(names) {
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

function cycleArr(schedule) {
  if (!schedule) return null;
  if (schedule.type === 'custom') return schedule.cycle?.length ? schedule.cycle : PRESETS.weeks;
  return PRESETS[schedule.type] || PRESETS.weeks;
}

export function baseCustody(schedule, dateStr) {
  if (!schedule?.anchor_date) return null;
  const arr = cycleArr(schedule);
  let idx = diffDays(schedule.anchor_date, dateStr) % arr.length;
  if (idx < 0) idx += arr.length;
  return arr[idx];
}

// The schedule before any changes: the regular pattern, with holidays on top
export function scheduledCustody(schedule, dateStr) {
  return holidayOn(schedule, dateStr)?.who ?? baseCustody(schedule, dateStr);
}

export function custodyFor(schedule, deviations, dateStr, childId) {
  let who = scheduledCustody(schedule, dateStr);
  for (const d of deviations) {
    if (d.status !== 'accepted') continue;
    if (dateStr >= d.start_date && dateStr <= d.end_date &&
        (!d.child_ids?.length || d.child_ids.includes(childId))) who = d.who;
  }
  return who;
}

// 'h' | 'c' | 'mix' | null across an arrangement's children
export function daySummary(schedule, deviations, children, dateStr) {
  if (!children.length) return scheduledCustody(schedule, dateStr);
  const set = new Set(children.map(k => custodyFor(schedule, deviations, dateStr, k.id)));
  return set.size === 1 ? [...set][0] : (set.has(null) ? null : 'mix');
}

export function isTransfer(schedule, deviations, children, dateStr) {
  const prev = addDays(dateStr, -1);
  const kids = children.length ? children : [{ id: null }];
  return kids.some(k => {
    const a = custodyFor(schedule, deviations, prev, k.id);
    const b = custodyFor(schedule, deviations, dateStr, k.id);
    return a && b && a !== b;
  });
}

export function nextTransfer(schedule, deviations, children, fromStr, horizon = 60) {
  for (let i = 1; i <= horizon; i++) {
    const d = addDays(fromStr, i);
    if (isTransfer(schedule, deviations, children, d)) return d;
  }
  return null;
}

// Does an activity occur on this date? One-day activities (start = end) always
// count; recurring ones match the season range and weekday list.
export function activityOn(act, dateStr) {
  if (dateStr < act.start_date || dateStr > act.end_date) return false;
  if (act.start_date === act.end_date) return true;
  return (act.days || []).includes(pd(dateStr).getDay());
}

// Positive = household side owes co-parent. Only approved expenses count.
// The h-side share of one expense: its own override, else the arrangement's.
export function expenseSplit(arrangement, e) {
  return (e.split_pct ?? arrangement.split_pct) / 100;
}

export function balance(arrangement, expenses, settlements) {
  let b = 0;
  for (const e of expenses) {
    if (e.status !== 'approved') continue;
    const split = expenseSplit(arrangement, e);
    if (e.paid_by === 'c') b += Number(e.amount) * split;
    else b -= Number(e.amount) * (1 - split);
  }
  for (const p of settlements) {
    if (p.direction === 'h2c') b -= Number(p.amount);
    else b += Number(p.amount);
  }
  return b;
}
