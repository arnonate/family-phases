import { fireEvent, waitFor } from '@testing-library/react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import ExportRecords from '@/app/export';
import { periodRange, recordsHtml, utcOffset } from '@/lib/records';
import { addDays, todayStr } from '@shared/custody';
import { normalizeArrangement } from '@shared/arrangements';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(async () => ({ uri: 'file:///tmp/print.pdf' })) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    constructor(...parts) { this.uri = parts.join('/'); this.exists = false; }
    move(to) { this.uri = to.uri; }
    delete() {}
  },
}));

const tod = todayStr();
const fixtureArr = () => normalizeArrangement(makeFixture().arrangements[0]);
const me = { id: 'nate', name: 'Nate' };
const build = (arr, include = ['schedule', 'expenses', 'messages', 'todos']) =>
  recordsHtml({ arr, me, from: addDays(tod, -60), to: tod, include, now: new Date() });

describe('records export', () => {
  it('lists the homes, kids, and every section asked for, with who and when', () => {
    const html = build(fixtureArr());
    expect(html).toContain('Family Phases records');
    expect(html).toContain('Christin');
    expect(html).toContain('Jude, Molly');
    expect(html).toContain('Nights with each home');
    expect(html).toContain('Copay');                 // an expense in the period
    expect(html).toContain('Spring break plans');    // a message thread
    expect(html).toContain('Beach!');                // and its reply
    expect(html).toContain('Turn in camp form');     // a to-do
    expect(html).toContain(`Times are ${utcOffset(new Date())}`);
  });

  it('leaves out sections that were turned off, and records outside the period', () => {
    const html = build(fixtureArr(), ['expenses']);
    expect(html).not.toContain('Nights with each home');
    expect(html).not.toContain('Spring break plans');
    const narrow = recordsHtml({ arr: fixtureArr(), me, from: addDays(tod, -10), to: tod, include: ['expenses'] });
    expect(narrow).not.toContain('Copay');           // 40 days ago
    expect(narrow).toContain('Field trip');           // 2 days ago
  });

  it('escapes what people typed, and names people who left as former members', () => {
    const arr = fixtureArr();
    arr.posts[0].title = '<script>alert(1)</script>';
    arr.expenses[1].created_by = 'someone-gone';
    const html = build(arr);
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Former member');
  });

  it('counts nights from the schedule', () => {
    const arr = fixtureArr();   // alternating weeks, Nate's week starting today
    const html = recordsHtml({ arr, me, from: tod, to: addDays(tod, 6), include: ['schedule'] });
    // One row (or two, across a month boundary) adding up to 7 nights with Nate
    const cells = [...html.matchAll(/<tr><td>[^<]+<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><\/tr>/g)];
    expect(cells.reduce((n, m) => n + Number(m[1]), 0)).toBe(7);
    expect(cells.reduce((n, m) => n + Number(m[2]), 0)).toBe(0);
  });

  it('does not count nights from before the cycle started', () => {
    const arr = fixtureArr();
    arr.schedule = { ...arr.schedule, anchor_date: addDays(tod, -3) };
    const html = recordsHtml({ arr, me, from: addDays(tod, -60), to: tod, include: ['schedule'] });
    const cells = [...html.matchAll(/<tr><td>[^<]+<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><\/tr>/g)];
    expect(cells.reduce((n, m) => n + Number(m[1]) + Number(m[2]) + Number(m[3]), 0)).toBe(4);
    expect(html).toContain('when the cycle started');
  });

  it('picks the period', () => {
    expect(periodRange('3m', fixtureArr(), '2026-12-14')).toEqual(['2026-09-14', '2026-12-14']);
    expect(periodRange('year', fixtureArr(), '2026-12-14')).toEqual(['2026-01-01', '2026-12-14']);
  });
});

describe('export screen', () => {
  it('builds the PDF and opens the share sheet', async () => {
    await renderScreen(<ExportRecords />);
    await fireEvent(screen.getByLabelText('To-dos'), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Create PDF' }));

    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
    const { html } = Print.printToFileAsync.mock.calls[0][0];
    expect(html).toContain('Turn in camp form');
    expect(Sharing.shareAsync.mock.calls[0][0]).toMatch(/family-phases-records-.*\.pdf$/);
  });
});
