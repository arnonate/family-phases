import { addDays, todayStr } from '@shared/custody';

// One arrangement between Nate (the signed-in user, "h" side) and Christin
// ("c" side), with two kids. The schedule is anchored on today, so tonight is
// always an "h" night. Pass `two` for a second arrangement, so the
// multi-arrangement labels show.
export function makeFixture({ two = false } = {}) {
  const tod = todayStr();
  const nate = { id: 'nate', name: 'Nate', email: 'nate@example.com' };
  const chris = { id: 'chris', name: 'Christin', email: 'c@example.com' };
  const at = (days, hour = 12) => `${addDays(tod, days)}T${String(hour).padStart(2, '0')}:00:00Z`;

  const sj = {
    id: 'arr-sj', name: 'SJ', split_pct: 75, approval_threshold: 500, transfer_time: '6:00 PM',
    h_label: null, c_label: null,
    h_household: { id: 'house-1', name: "Nate's home", household_members: [{ user_id: 'nate', profiles: nate }] },
    c_household: { id: 'house-2', name: "Christin's home", household_members: [{ user_id: 'chris', profiles: chris }] },
    member_identities: [
      { user_id: 'nate', identity: 'dad', label: null },
      { user_id: 'chris', identity: 'mom', label: null },
    ],
    arrangement_prefs: [],
    arrangement_viewers: [],
    children: [
      { id: 'k1', name: 'Molly', color: '#a78bfa' },
      { id: 'k2', name: 'Jude', color: '#f472b6' },
    ],
    schedules: [{ type: 'weeks', anchor_date: tod, cycle: [] }],
    deviations: [],
    expenses: [
      // Christin paid $100 and Nate's share is 75%, so Nate owes $75. Always
      // last month or earlier, so "This month" is empty.
      { id: 'e1', date: addDays(tod, -40), amount: 100, category: 'Medical', description: 'Copay',
        child_ids: ['k1'], paid_by: 'c', status: 'approved', created_by: 'chris' },
      // Waiting on Nate: Christin created it
      { id: 'e2', date: addDays(tod, -2), amount: 40, category: 'School', description: 'Field trip',
        child_ids: ['k2'], paid_by: 'c', status: 'pending', created_by: 'chris' },
    ],
    settlements: [],
    todos: [
      { id: 't1', title: 'Turn in camp form', due: addDays(tod, -1), child_id: 'k1', assigned_to: 'nate', done: false, todo_comments: [] },
    ],
    day_comments: [],
    activities: [],
    files: [],
    posts: [
      { id: 'p1', title: 'Spring break plans', body: 'Beach or mountains?', author: 'chris', created_at: at(-3),
        profiles: chris, post_comments: [{ id: 'c1', body: 'Beach!', author: 'nate', created_at: at(-1), profiles: nate }],
        post_reads: [{ user_id: 'chris', seen_at: at(0) }] },
      { id: 'p2', title: 'Dentist reminder', body: '', author: 'nate', created_at: at(-2), profiles: nate, post_comments: [] },
    ],
  };

  const kc = {
    ...sj,
    id: 'arr-kc', name: 'KC', c_household: null, c_label: 'Sam',
    member_identities: [{ user_id: 'nate', identity: 'dad', label: null }],
    children: [{ id: 'k3', name: 'Kai', color: '#34d399' }],
    expenses: [], todos: [],
    posts: [{ id: 'p3', title: 'Kai’s recital', body: '', author: 'nate', created_at: at(-5), profiles: nate, post_comments: [] }],
  };

  return {
    me: nate,
    households: [sj.h_household],
    arrangements: two ? [sj, kc] : [sj],
    notifications: [],
  };
}
