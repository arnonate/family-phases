// Holiday rotation: rules saved on an arrangement's schedule (schedules.holidays)
// that override the regular pattern on those days. Accepted schedule changes
// still win over a holiday.
//
// A rule: { id, key, rule, who, year }
//   key    one of HOLIDAYS. School breaks and trips aren't holidays: those go
//          through schedule changes.
//   rule   'alternate': `who` has it in `year`, then the homes take turns
//          'always': `who` has it every year
//          'split': `who` has the first half in `year`, the other home the
//                   second half; the halves swap each year
import { ds, pd, addDays, diffDays } from './dates';

const other = w => (w === 'h' ? 'c' : 'h');
const ymd = (y, m, d) => ds(new Date(y, m - 1, d));

// The nth given weekday (0 = Sunday) of a month; n = -1 for the last one
function nthWeekday(y, m, weekday, n) {
  if (n < 0) {
    const last = new Date(y, m, 0);
    last.setDate(last.getDate() - ((last.getDay() - weekday + 7) % 7));
    return ds(last);
  }
  const first = new Date(y, m - 1, 1);
  return ds(new Date(y, m - 1, 1 + ((weekday - first.getDay() + 7) % 7) + 7 * (n - 1)));
}

// Western Easter Sunday (the anonymous Gregorian algorithm)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, day);
}

const one = date => [date, date];

// The holidays, in calendar order. `dates(year)` gives [first, last] day.
export const HOLIDAYS = {
  new_year: { name: "New Year's Day", dates: y => one(ymd(y, 1, 1)) },
  easter: { name: 'Easter', dates: y => one(easter(y)) },
  mothers_day: { name: "Mother's Day", dates: y => one(nthWeekday(y, 5, 0, 2)) },
  memorial_day: { name: 'Memorial Day', dates: y => one(nthWeekday(y, 5, 1, -1)) },
  fathers_day: { name: "Father's Day", dates: y => one(nthWeekday(y, 6, 0, 3)) },
  july_4: { name: 'Fourth of July', dates: y => one(ymd(y, 7, 4)) },
  labor_day: { name: 'Labor Day', dates: y => one(nthWeekday(y, 9, 1, 1)) },
  halloween: { name: 'Halloween', dates: y => one(ymd(y, 10, 31)) },
  thanksgiving: {
    name: 'Thanksgiving', detail: 'Thursday to Sunday',
    dates: y => { const thu = nthWeekday(y, 11, 4, 4); return [thu, addDays(thu, 3)]; },
  },
  christmas_eve: { name: 'Christmas Eve', dates: y => one(ymd(y, 12, 24)) },
  christmas: { name: 'Christmas Day', dates: y => one(ymd(y, 12, 25)) },
};

export const holidayName = h => HOLIDAYS[h.key]?.name || 'Holiday';

// The days a holiday covers in year y, or null for a key we don't know
export const occurrence = (h, y) => HOLIDAYS[h.key]?.dates(y) || null;

// Which home has the holiday in year y; for a split rule, which home has the
// first half
export function holderIn(h, y) {
  if (h.rule === 'always') return h.who;
  return Math.abs(y - (h.year || y)) % 2 === 0 ? h.who : other(h.who);
}

// The holiday covering this day, if any: { holiday, name, who, first, last }.
// The holidays never overlap, so the first match is the only one.
export function holidayOn(schedule, dateStr) {
  const y = pd(dateStr).getFullYear();
  for (const h of schedule?.holidays || []) {
    const occ = occurrence(h, y);
    if (!occ || dateStr < occ[0] || dateStr > occ[1]) continue;
    let who = holderIn(h, y);
    const span = diffDays(occ[0], occ[1]) + 1;
    if (h.rule === 'split' && diffDays(occ[0], dateStr) >= Math.ceil(span / 2)) who = other(who);
    return { holiday: h, name: holidayName(h), who, first: occ[0], last: occ[1] };
  }
  return null;
}

// The next time a holiday comes round, from today: [first, last, year]
export function nextOccurrence(h, today) {
  const y = pd(today).getFullYear();
  for (const year of [y, y + 1]) {
    const occ = occurrence(h, year);
    if (occ && occ[1] >= today) return [...occ, year];
  }
  return null;
}

// A rule in words, as of a given year: "Nate in 2026, then the homes take turns"
export function ruleText(h, nameOf, year) {
  const w = nameOf(holderIn(h, year));
  if (h.rule === 'always') return `${w} every year`;
  if (h.rule === 'split') return `Split in half, ${w} first in ${year}, then the homes take turns`;
  return `${w} in ${year}, then the homes take turns`;
}
