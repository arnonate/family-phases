import { describe, it, expect } from 'vitest';
import { HOLIDAYS, holidayOn, nextOccurrence, occurrence } from '@/lib/holidays';
import { custodyFor, daySummary, isTransfer } from '@/lib/custody';

const weeks = { type: 'weeks', anchor_date: '2026-07-27' }; // h has the week of Monday Jul 27
const withRules = (...holidays) => ({ ...weeks, holidays });
const rule = (key, extra) => ({ id: key, key, rule: 'alternate', who: 'h', year: 2026, ...extra });

describe('holiday dates', () => {
  it('works out the moving holidays', () => {
    expect(HOLIDAYS.thanksgiving.dates(2026)).toEqual(['2026-11-26', '2026-11-29']);
    expect(HOLIDAYS.thanksgiving.dates(2027)).toEqual(['2027-11-25', '2027-11-28']);
    expect(HOLIDAYS.easter.dates(2026)).toEqual(['2026-04-05', '2026-04-05']);
    expect(HOLIDAYS.easter.dates(2027)).toEqual(['2027-03-28', '2027-03-28']);
    expect(HOLIDAYS.mothers_day.dates(2026)[0]).toBe('2026-05-10');
    expect(HOLIDAYS.fathers_day.dates(2026)[0]).toBe('2026-06-21');
    expect(HOLIDAYS.memorial_day.dates(2026)[0]).toBe('2026-05-25');
    expect(HOLIDAYS.labor_day.dates(2026)[0]).toBe('2026-09-07');
  });

  it('ignores a holiday it does not know', () => {
    expect(occurrence(rule('winter_break'), 2026)).toBeNull();
    expect(holidayOn(withRules(rule('winter_break')), '2026-12-25')).toBeNull();
  });

  it('finds the next time it comes round', () => {
    expect(nextOccurrence(rule('july_4'), '2026-12-15')).toEqual(['2027-07-04', '2027-07-04', 2027]);
    expect(nextOccurrence(rule('thanksgiving'), '2026-11-28')).toEqual(['2026-11-26', '2026-11-29', 2026]); // under way
  });
});

describe('holiday rotation', () => {
  it('alternates years, starting with the home named for that year', () => {
    const s = withRules(rule('thanksgiving', { who: 'c' }));
    expect(holidayOn(s, '2026-11-26').who).toBe('c');
    expect(holidayOn(s, '2027-11-25').who).toBe('h');
    expect(holidayOn(s, '2028-11-23').who).toBe('c');
    expect(holidayOn(s, '2025-11-27').who).toBe('h'); // and backwards
    expect(holidayOn(s, '2026-11-30')).toBeNull();    // Monday after
  });

  it('keeps an every-year holiday with the same home', () => {
    const s = withRules(rule('mothers_day', { rule: 'always', who: 'c' }));
    expect(holidayOn(s, '2026-05-10').who).toBe('c');
    expect(holidayOn(s, '2027-05-09').who).toBe('c');
  });

  it('splits Thanksgiving in half and swaps the halves each year', () => {
    const s = withRules(rule('thanksgiving', { rule: 'split' })); // Thu Nov 26 – Sun Nov 29
    expect(holidayOn(s, '2026-11-26').who).toBe('h');
    expect(holidayOn(s, '2026-11-27').who).toBe('h');
    expect(holidayOn(s, '2026-11-28').who).toBe('c');
    expect(holidayOn(s, '2026-11-29').who).toBe('c');
    expect(holidayOn(s, '2027-11-25').who).toBe('c'); // next year, c starts
  });

  it('keeps Christmas Eve and Christmas Day apart', () => {
    const s = withRules(rule('christmas_eve', { who: 'c' }), rule('christmas', { who: 'h' }));
    expect(holidayOn(s, '2026-12-24')).toMatchObject({ who: 'c', name: 'Christmas Eve' });
    expect(holidayOn(s, '2026-12-25')).toMatchObject({ who: 'h', name: 'Christmas Day' });
  });
});

describe('holidays in the custody engine', () => {
  const s = withRules(rule('july_4', { who: 'c' }));

  it('overrides the regular pattern, and shows as a switch', () => {
    // Jul 4 2026 is a Saturday; with an anchor of Jul 27 (h week), Jun 29 – Jul 5 is also an h week
    expect(custodyFor(weeks, [], '2026-07-04', 'a')).toBe('h');
    expect(custodyFor(s, [], '2026-07-04', 'a')).toBe('c');
    expect(daySummary(s, [], [], '2026-07-04')).toBe('c');
    expect(isTransfer(s, [], [{ id: 'a' }], '2026-07-04')).toBe(true);
    expect(isTransfer(s, [], [{ id: 'a' }], '2026-07-05')).toBe(true); // back to h
  });

  it('gives way to a schedule change both homes accepted', () => {
    const change = { status: 'accepted', start_date: '2026-07-04', end_date: '2026-07-04', who: 'h', child_ids: [] };
    expect(custodyFor(s, [change], '2026-07-04', 'a')).toBe('h');
    expect(custodyFor(s, [{ ...change, status: 'proposed' }], '2026-07-04', 'a')).toBe('c');
  });
});
