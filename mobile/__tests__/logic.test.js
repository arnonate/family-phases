import { ledgerCsv, owesLine, payLabel } from '@/components/expenses';
import { todoMeta } from '@/components/todos';
import { describeActivity } from '@/components/activities';
import { clampPage } from '@/components/ui';
import { phaseLabel } from '@/components/Moon';
import { baseName, fmtSize } from '@/components/files';
import { notifRoute } from '@/lib/push';
import { openThreadNext, takeOpenThread } from '@/lib/layout';
import { normalizeArrangement } from '@shared/arrangements';
import { makeFixture } from './support/fixture';

const arrangement = (patch = {}) => normalizeArrangement({ ...makeFixture().arrangements[0], ...patch });

describe('owesLine', () => {
  const arr = arrangement();
  it('speaks to the reader when they are in the balance', () => {
    expect(owesLine(arr, 75, 'h')).toBe('You owe Christin');
    expect(owesLine(arr, 75, 'c')).toBe('Nate owes you');
    expect(owesLine(arr, -20, 'h')).toBe('Christin owes you');
  });
  it('names both homes for a viewer, and settles small remainders', () => {
    expect(owesLine(arr, -20, null)).toBe('Christin owes Nate');
    expect(owesLine(arr, 0.004, 'h')).toBe('All settled up');
  });
});

describe('ledger CSV', () => {
  const arr = arrangement({
    expenses: [
      { date: '2026-03-01', amount: 100, category: 'Medical', description: 'Copay, "urgent"', child_ids: ['k1'], paid_by: 'c', status: 'approved' },
      { date: '2026-03-05', amount: 80, category: 'School', description: '', child_ids: [], paid_by: 'h', status: 'approved', split_pct: 25 },
      { date: '2026-03-06', amount: 999, category: 'Other', paid_by: 'c', status: 'pending' },
    ],
    settlements: [{ date: '2026-03-10', amount: 15, direction: 'h2c', note: '' }],
  });
  const lines = ledgerCsv(arr).split('\n');

  it('names both homes in the header', () => {
    expect(lines[0]).toContain('"Nate share"');
    expect(lines[0]).toContain('"Running balance (+ = Nate owes Christin)"');
  });

  it('lists approved expenses and payments by date with a running balance', () => {
    expect(lines).toHaveLength(4);   // header + two approved expenses + one payment
    // Christin paid 100 at Nate's 75%: Nate owes 75
    expect(lines[1]).toBe('"2026-03-01","Expense","Medical","Copay, ""urgent""","Molly","100.00","Christin","75.00","75.00"');
    // Nate paid 80 with a 25% override: Christin owes 60 of it
    expect(lines[2]).toBe('"2026-03-05","Expense","School","","","80.00","Nate","20.00","15.00"');
    expect(lines[3]).toBe('"2026-03-10","Payment","","","","15.00","Nate → Christin","","0.00"');
  });
});

it('labels payments by direction', () => {
  const arr = arrangement();
  expect(payLabel(arr, { direction: 'h2c' })).toBe('Nate → Christin');
  expect(payLabel(arr, { direction: 'c2h' })).toBe('Christin → Nate');
});

describe('to-do meta line', () => {
  const arr = arrangement();
  const todo = patch => ({ arr, done: false, due: null, child_id: null, assigned_to: null, ...patch });

  it('flags overdue to-dos and names the kid and assignee', () => {
    expect(todoMeta(todo({ due: '2026-03-01', child_id: 'k1', assigned_to: 'nate' }), { tod: '2026-03-02', meId: 'nate' }))
      .toEqual({ text: 'Overdue · Sun, Mar 1 · Molly · Nate (you)', overdue: true });
  });

  it('says Today, and never calls a done to-do overdue', () => {
    expect(todoMeta(todo({ due: '2026-03-02' }), { tod: '2026-03-02' }).text).toBe('Today');
    expect(todoMeta(todo({ due: '2026-03-01', done: true }), { tod: '2026-03-02' }).overdue).toBe(false);
  });

  it('adds the arrangement when asked', () => {
    expect(todoMeta(todo({ assigned_to: 'chris' }), { tod: '2026-03-02', meId: 'nate', arrLabel: 'Kai' }).text)
      .toBe('Christin · Kai');
  });
});

it('describes one-time and weekly activities', () => {
  expect(describeActivity({ start_date: '2026-03-02', end_date: '2026-03-02', time: '17:30', location: 'Riverside' }))
    .toBe('Mon, Mar 2 · 5:30 PM · Riverside');
  expect(describeActivity({ start_date: '2026-09-01', end_date: '2026-11-15', days: [1, 3] }))
    .toBe('MW · Sep 1–Nov 15');
});

it('keeps the page in range after rows go away', () => {
  expect(clampPage(2, 25, 10)).toBe(2);
  expect(clampPage(2, 20, 10)).toBe(1);
  expect(clampPage(1, 0, 10)).toBe(0);
});

it('names the moon phase', () => {
  expect(phaseLabel(2, 2)).toBe('Full house');
  expect(phaseLabel(0, 2)).toBe('Quiet night');
  expect(phaseLabel(1, 3)).toBe('1 of 3 home');
  expect(phaseLabel(0, 0)).toBe('');
});

it('formats file sizes and names', () => {
  expect(fmtSize(0)).toBe('');
  expect(fmtSize(200)).toBe('1 KB');
  expect(fmtSize(240000)).toBe('234 KB');
  expect(fmtSize(3500000)).toBe('3.3 MB');
  expect(baseName('scan.final.pdf')).toBe('scan.final');
});

it('opens a notification on its screen', () => {
  expect(notifRoute('expense_pending')).toBe('/expenses');
  expect(notifRoute('post_reply')).toBe('/messages');
  // The web's dashboard is the app's Today tab
  expect(notifRoute('something_new')).toBe('/');
});

it('hands a conversation to Messages once', () => {
  openThreadNext('p1');
  expect(takeOpenThread()).toBe('p1');
  expect(takeOpenThread()).toBe(null);
});
