// Creates the account App Review and Google Play reviewers sign in with, and
// gives it a small made-up family so every screen has something on it. The
// app shows a password field instead of emailing a code for this one address
// (EXPO_PUBLIC_REVIEW_EMAIL; see mobile/src/app/login.js).
//
// Usage, from the repo root:
//   set -a; source .env.local; set +a
//   REVIEW_EMAIL=... REVIEW_PASSWORD=... node scripts/create-review-account.mjs
//
// Running it again for an existing account only resets the password.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const URL_ = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = (process.env.REVIEW_EMAIL || '').trim().toLowerCase();
const PASSWORD = process.env.REVIEW_PASSWORD || '';
if (!URL_ || !SERVICE || !ANON || !EMAIL || PASSWORD.length < 12) {
  console.error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, REVIEW_EMAIL and a REVIEW_PASSWORD of 12+ characters.');
  process.exit(1);
}

const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });

async function must(label, promise) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

// yyyy-mm-dd, `days` from today
function day(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = users.find(u => u.email?.toLowerCase() === EMAIL);
  if (existing) {
    await must('reset password', admin.auth.admin.updateUserById(existing.id, { password: PASSWORD }));
    console.log(`${EMAIL} already exists; its password is reset. Data left as it was.`);
    return;
  }

  const { user } = await must('create user', admin.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true }));
  const me = createClient(URL_, ANON, { auth: { persistSession: false } });
  await must('sign in', me.auth.signInWithPassword({ email: EMAIL, password: PASSWORD }));
  await must('name', me.from('profiles').update({ name: 'Alex' }).eq('id', user.id));

  // Alex's home and one arrangement with a co-parent who hasn't joined, so
  // the reviewer sees both homes without a second account.
  const home = randomUUID();
  await must('home', me.rpc('create_household_with_membership', { hid: home, hname: 'Alex' }));
  const arr = randomUUID();
  await must('arrangement', me.from('arrangements').insert({
    id: arr, h_household_id: home, name: 'Maya & Sam', c_label: 'Jordan', split_pct: 50,
  }));
  await must('identity', me.from('member_identities').insert({ arrangement_id: arr, user_id: user.id, identity: 'dad' }));
  // 2-2-3 starting this week, so tonight and the next switch are both live
  const monday = day(-((new Date().getDay() + 6) % 7));
  await must('schedule', me.from('schedules').insert({ arrangement_id: arr, type: '223', anchor_date: monday }));
  const kids = await must('kids', me.from('children').insert([
    { arrangement_id: arr, name: 'Maya', color: '#2563eb', birthdate: '2016-04-12' },
    { arrangement_id: arr, name: 'Sam', color: '#16a34a', birthdate: '2019-09-03' },
  ]).select());
  const [maya, sam] = kids;

  await must('activities', me.from('activities').insert([
    { arrangement_id: arr, name: 'Soccer practice', child_ids: [maya.id], start_date: day(-30), end_date: day(60), days: [2, 4], time: '5:30 PM', location: 'Riverside Park', created_by: user.id },
    { arrangement_id: arr, name: 'Piano', child_ids: [sam.id], start_date: day(-30), end_date: day(60), days: [1], time: '4:00 PM', created_by: user.id },
  ]));
  await must('expenses', me.from('expenses').insert([
    { arrangement_id: arr, date: day(-12), amount: 240, category: 'Activities', description: 'Soccer season fee', child_ids: [maya.id], paid_by: 'h', created_by: user.id },
    { arrangement_id: arr, date: day(-5), amount: 86.5, category: 'Clothing', description: 'Winter boots', child_ids: [sam.id], paid_by: 'c', created_by: user.id },
  ]));
  await must('todos', me.from('todos').insert([
    { arrangement_id: arr, title: 'Sign field trip form', due: day(2), child_id: sam.id, created_by: user.id },
    { arrangement_id: arr, title: 'Book dentist cleanings', due: day(10), created_by: user.id },
  ]));
  const post = await must('post', me.from('posts').insert({
    arrangement_id: arr, title: 'Winter break plans', author: user.id,
    body: 'Could we swap the first weekend of break? The kids have a cousin visit on the 20th.',
  }).select().single());
  await must('reply', me.from('post_comments').insert({
    post_id: post.id, arrangement_id: arr, author: user.id, body: 'Happy to make up the days in January.',
  }));
  await must('proposal', me.from('deviations').insert({
    arrangement_id: arr, start_date: day(6), end_date: day(7), who: 'h', note: 'Cousin visit', proposed_by: user.id,
  }));

  console.log(`Created ${EMAIL} with a demo family. Put the email and password in App Review's sign-in notes.`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
