import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { makeFixture, makeFakeSupa } from './fake-supabase.js';

vi.mock('@/lib/supabase/client', () => ({ supa: () => globalThis.__fakeSupa }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a>,
}));

import { StoreProvider } from '@/lib/store';
import Shell from '@/components/Shell';
import Dashboard from '@/app/(app)/dashboard/page';
import CalendarPage from '@/app/(app)/calendar/page';
import ExpensesPage from '@/app/(app)/expenses/page';
import Landing from '@/app/page';
import FilesPage from '@/app/(app)/files/page';
import MessagesPage from '@/app/(app)/messages/page';
import SettingsPage from '@/app/(app)/settings/page';
import ActivitiesPage from '@/app/(app)/activities/page';

function mount(ui, fx) {
  globalThis.__fakeSupa = makeFakeSupa(fx);
  return render(<StoreProvider>{ui}</StoreProvider>);
}

beforeEach(() => localStorage.clear());

describe('landing page', () => {
  it('links to sign in from the header, hero, and footer', () => {
    render(<Landing />);
    expect(screen.getByText(/One calendar\./)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Sign in' }).map(a => a.getAttribute('href'))).toEqual(['/login', '/login']);
    expect(screen.getAllByRole('link', { name: 'Get started' }).every(a => a.getAttribute('href') === '/login')).toBe(true);
    expect(screen.getByRole('link', { name: /Already have an account/ }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toBe('/privacy');
  });

  it('draws two weeks of nights as moons', () => {
    const { container } = render(<Landing />);
    expect(container.querySelectorAll('.lp-night')).toHaveLength(14);
  });
});

describe('parent experience', () => {
  it('dashboard greets by name and shows custody, balance, and activities', async () => {
    mount(<Dashboard />, makeFixture());
    await waitFor(() => screen.getByText(/Hello, Nate/));
    // anchor = today, so tonight is an "h" night — named after the parent now
    expect(screen.getAllByText('Nate').length).toBeGreaterThan(0);
    // balance: co-parent paid $100, our share 75%
    expect(screen.getByText('$75.00')).toBeTruthy();
    // week list shows the one-off activity
    expect(screen.getAllByText(/Soccer/).length).toBeGreaterThan(0);
    // open to-do listed
    expect(screen.getByText('Turn in camp form')).toBeTruthy();
  });

  it('shell shows the full nav and notification bell', async () => {
    mount(<Shell><div>page</div></Shell>, makeFixture());
    await waitFor(() => screen.getByText('Expenses'));
    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.getByText('Files')).toBeTruthy();
    expect(screen.getByTitle('Notifications')).toBeTruthy();
  });

  it('files are grouped by category, with thumbnails and own-only delete', async () => {
    const { container } = mount(<FilesPage />, makeFixture());
    await waitFor(() => screen.getByText('Molly BCBS card'));
    expect(screen.getByText('Insurance')).toBeTruthy();
    expect(screen.getByText('School')).toBeTruthy();
    expect(screen.getByText('+ Upload')).toBeTruthy();
    // child tag and size in the meta line
    expect(screen.getByText(/Molly · Nate/)).toBeTruthy();
    expect(screen.getByText(/3\.3 MB/)).toBeTruthy();
    // image gets a signed thumbnail; the PDF gets an icon
    await waitFor(() => expect(container.querySelector('img.file-thumb')?.getAttribute('src')).toBe('signed:arr-sj/f1-card.jpg'));
    // I can delete my upload, not the co-parent's
    expect(screen.getByLabelText('Delete Molly BCBS card')).toBeTruthy();
    expect(screen.queryByLabelText('Delete Enrollment form')).toBe(null);
  });

  it('tapping an image file opens a preview', async () => {
    mount(<FilesPage />, makeFixture());
    await waitFor(() => screen.getByText('Molly BCBS card'));
    fireEvent.click(screen.getByText('Molly BCBS card'));
    await waitFor(() => screen.getByAltText('Molly BCBS card'));
    expect(screen.getByText('Full size')).toBeTruthy();
  });

  it('settings verifies a mobile number before turning texts on', async () => {
    const calls = [];
    const replies = {
      'GET /api/sms/number': { ok: true, configured: true, phone: null, pending: null },
      'POST /api/sms/number': { ok: true, pending: '+15551234567' },
      'POST /api/sms/verify': { ok: true, phone: '+15551234567' },
    };
    vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
      const key = `${opts.method || 'GET'} ${url}`;
      calls.push([key, opts.body && JSON.parse(opts.body)]);
      return { json: async () => replies[key] };
    }));
    try {
      mount(<SettingsPage />, makeFixture());
      await waitFor(() => screen.getByText('Text notifications'));
      fireEvent.change(screen.getByPlaceholderText('(555) 123-4567'), { target: { value: '555 123 4567' } });
      fireEvent.click(screen.getByText('Text me a code'));
      await waitFor(() => screen.getByText(/We texted a code to \(555\) 123-4567/));
      fireEvent.change(screen.getByPlaceholderText('123456'), { target: { value: '042917' } });
      fireEvent.click(screen.getByText('Confirm'));
      await waitFor(() => screen.getByText(/for \(555\) 123-4567/));
      expect(screen.getByText('Turn off')).toBeTruthy();
      expect(calls.map(c => c[0])).toEqual(['GET /api/sms/number', 'POST /api/sms/number', 'POST /api/sms/verify']);
      expect(calls[1][1]).toEqual({ phone: '555 123 4567' });
      expect(calls[2][1]).toEqual({ code: '042917' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('settings hides the text card when texting is not configured', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ ok: true, configured: false }) })));
    try {
      mount(<SettingsPage />, makeFixture());
      await waitFor(() => screen.getByText('My profile'));
      await new Promise(r => setTimeout(r, 0));
      expect(screen.queryByText('Text notifications')).toBe(null);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('calendar renders with multiple arrangements, named after the kids', async () => {
    mount(<CalendarPage />, makeFixture({ twoArrangements: true }));
    await waitFor(() => screen.getByText('All'));
    // tabs show derived names
    expect(screen.getByText('Jude & Molly')).toBeTruthy();
    expect(screen.getByText('Kai')).toBeTruthy();
    // list view renders per-arrangement labels (regression: arrName import)
    fireEvent.click(screen.getByLabelText('List view'));
    await waitFor(() => screen.getAllByText(/Jude & Molly/));
  });

  it('activities default to All across arrangements, labeled by arrangement', async () => {
    const fx = makeFixture({ twoArrangements: true });
    fx.arrangements[1].activities = [
      { id: 'act2', arrangement_id: 'arr-kc', name: 'Swim', child_ids: ['k3'], start_date: '2026-08-01', end_date: '2026-08-01', days: [], time: null, location: null },
    ];
    mount(<ActivitiesPage />, fx);
    await waitFor(() => screen.getByText('Soccer'));
    expect(screen.getByRole('heading', { name: /^Activities/ })).toBeTruthy();
    expect(screen.getByText('Swim')).toBeTruthy();
    expect(screen.getByText(/Molly · Jude & Molly/)).toBeTruthy();
    // narrowing to one arrangement hides the other's activities and labels
    fireEvent.click(screen.getByRole('button', { name: 'Kai' }));
    await waitFor(() => expect(screen.queryByText('Soccer')).toBe(null));
    expect(screen.getByText("Kai's activities")).toBeTruthy();
  });

  it('paid expenses show as paid and cannot be deleted', async () => {
    const fx = makeFixture();
    const arr = fx.arrangements[0];
    arr.settlements = [{ id: 's1', arrangement_id: 'arr-sj', date: '2026-08-05', amount: 75, direction: 'h2c', created_by: 'nate' }];
    arr.expenses = [
      { id: 'e2', arrangement_id: 'arr-sj', date: '2026-08-02', amount: 40, category: 'Other', description: 'Paid one', child_ids: [], paid_by: 'h', status: 'approved', created_by: 'nate', settlement_id: 's1' },
      { id: 'e3', arrangement_id: 'arr-sj', date: '2026-08-10', amount: 20, category: 'Other', description: 'Open one', child_ids: [], paid_by: 'h', status: 'approved', created_by: 'nate', settlement_id: null },
    ];
    const { container } = mount(<ExpensesPage />, fx);
    await waitFor(() => screen.getAllByText('Paid one'));
    const paidRows = container.querySelectorAll('.exp-item.paid');
    expect(paidRows.length).toBe(1);
    expect(paidRows[0].textContent).toMatch(/paid/);
    expect(paidRows[0].querySelector('button').disabled).toBe(true);
    const openRow = [...container.querySelectorAll('.exp-item')].find(r => r.textContent.includes('Open one'));
    expect(openRow.querySelector('button').disabled).toBe(false);
    expect(screen.getAllByText(/covers 1 expense\b/).length).toBeGreaterThan(0);
  });

  it('messages page 15 at a time, newest activity first across arrangements', async () => {
    const fx = makeFixture({ twoArrangements: true });
    const prof = { id: 'nate', name: 'Nate', email: 'n@x' };
    const post = (id, arrangement_id, day, post_comments = []) => ({
      id, arrangement_id, title: `Post ${id}`, body: null, author: 'nate',
      created_at: `2026-11-${String(day).padStart(2, '0')}T12:00:00Z`, profiles: prof, post_comments,
    });
    // 19 in SJ (days 1–19), one in KC on day 20; a fresh reply bumps SJ's oldest to the top
    fx.arrangements[0].posts = Array.from({ length: 19 }, (_, i) => post(`s${i + 1}`, 'arr-sj', i + 1));
    fx.arrangements[0].posts[0].post_comments = [{ id: 'c1', post_id: 's1', author: 'nate', body: 'hi', created_at: '2026-11-25T12:00:00Z', profiles: prof }];
    fx.arrangements[1].posts = [post('k1', 'arr-kc', 20)];
    const { container } = mount(<MessagesPage />, fx);
    await waitFor(() => screen.getByText('1–15 of 20'));
    const titles = () => [...container.querySelectorAll('.t-title')].map(n => n.textContent);
    expect(titles().slice(0, 3)).toEqual(['Post s1', 'Post k1', 'Post s19']);
    expect(titles()).toHaveLength(15);
    fireEvent.click(screen.getByText('Next ›'));
    expect(screen.getByText('16–20 of 20')).toBeTruthy();
    expect(titles()).toEqual(['Post s6', 'Post s5', 'Post s4', 'Post s3', 'Post s2']);
  });

  it('dashboard renders with multiple arrangements', async () => {
    mount(<Dashboard />, makeFixture({ twoArrangements: true }));
    await waitFor(() => screen.getByText(/Hello, Nate/));
    expect(screen.getAllByText('Jude & Molly').length).toBeGreaterThan(0);
  });

  it('calendar toggles between grid and list views', async () => {
    mount(<CalendarPage />, makeFixture());
    await waitFor(() => screen.getByLabelText('List view'));
    // grid view first: weekday headers visible
    expect(screen.getByText('Sun')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('List view'));
    // list view: activity rows appear
    await waitFor(() => screen.getAllByText(/Soccer/));
    expect(localStorage.getItem('fp_calview')).toBe('list');
  });
});

describe('child experience', () => {
  it('files page is off limits', async () => {
    mount(<FilesPage />, makeFixture({ asChild: true }));
    await waitFor(() => screen.getByText(/Nothing here for you/));
    expect(screen.queryByText('Molly BCBS card')).toBe(null);
  });

  it('dashboard greets the child and uses kid-facing labels', async () => {
    mount(<Dashboard />, makeFixture({ asChild: true }));
    await waitFor(() => screen.getByText(/Hello, Molly/));
    // anchor = today → with Dad tonight (kid label, not "Us")
    expect(screen.getAllByText('Dad').length).toBeGreaterThan(0);
    // no balance card for children
    expect(screen.queryByText(/Balance/)).toBe(null);
  });

  it('shell hides parent-only nav and the bell', async () => {
    mount(<Shell><div>page</div></Shell>, makeFixture({ asChild: true }));
    await waitFor(() => screen.getByText('Calendar'));
    expect(screen.queryByText('Expenses')).toBe(null);
    expect(screen.queryByText('Settings')).toBe(null);
    expect(screen.queryByTitle('Notifications')).toBe(null);
    expect(screen.queryByText('Files')).toBe(null);
    expect(screen.getByText('To-Dos')).toBeTruthy();
  });

  it('calendar hides the propose button for children', async () => {
    mount(<CalendarPage />, makeFixture({ asChild: true }));
    await waitFor(() => screen.getByText('Sun'));
    expect(screen.queryByText('+ Propose change')).toBe(null);
  });
});
