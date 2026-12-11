import { describe, it, expect } from 'vitest';
import { notifHref, notifCategory, notifyDiff, notifyPrefs, planDigests, pushPayload, wants } from '@/lib/notify';

describe('notification routing', () => {
  it('maps types to their page', () => {
    expect(notifHref('post_comment')).toBe('/messages');
    expect(notifHref('deviation_accepted')).toBe('/calendar');
    expect(notifHref('file')).toBe('/files');
    expect(notifHref('mystery')).toBe('/dashboard');
  });

  it('groups types into the categories people toggle', () => {
    expect(notifCategory('post_comment')).toBe('messages');
    expect(notifCategory('support_due')).toBe('expenses');
    expect(notifCategory('day_comment')).toBe('comments');
    expect(notifCategory('todo_comment')).toBe('comments');
    expect(notifCategory('mystery')).toBe(null);
  });
});

describe('notification prefs', () => {
  it('fills in defaults around what someone changed', () => {
    const p = notifyPrefs({ push: { files: true }, digest: false });
    expect(p.push).toMatchObject({ messages: true, comments: false, files: true });
    expect(p.email.expenses).toBe(true);
    expect(p.digest).toBe(false);
  });

  it('stores only what differs from the defaults', () => {
    const p = notifyPrefs({});
    expect(notifyDiff(p)).toEqual({});
    p.push.files = true; p.email.messages = false; p.digest = false;
    expect(notifyDiff(p)).toEqual({ push: { files: true }, email: { messages: false }, digest: false });
    p.push.files = false;
    expect(notifyDiff(p)).toEqual({ email: { messages: false }, digest: false });
  });

  it('checks a type against its category', () => {
    expect(wants(null, 'push', 'expense_pending')).toBe(true);
    expect(wants(null, 'push', 'file')).toBe(false);
    expect(wants({ email: { messages: false } }, 'email', 'post')).toBe(false);
    expect(wants(null, 'push', 'mystery')).toBe(false);
    expect(wants(null, 'email', 'mystery')).toBe(true);
  });

  it('only digests categories that email, and nothing with the digest off', () => {
    expect(wants(null, 'digest', 'file')).toBe(true);
    expect(wants({ email: { files: false } }, 'digest', 'file')).toBe(false);
    expect(wants({ digest: false }, 'digest', 'expense_pending')).toBe(false);
  });
});

describe('push payloads', () => {
  const base = { id: 7, user_id: 'u', read: false, message: 'Nate replied in "Fall break": sounds good', ref_id: 'ref-1' };

  it('pushes messages, schedule changes, and expenses by default', () => {
    expect(pushPayload({ ...base, type: 'post_comment' })).toEqual({
      title: 'New reply', body: base.message, url: '/messages', tag: 'ref-1',
    });
    expect(pushPayload({ ...base, type: 'deviation_proposed' }).url).toBe('/calendar');
    expect(pushPayload({ ...base, type: 'deviation_declined' }).title).toBe('Schedule change declined');
    expect(pushPayload({ ...base, type: 'expense_pending' }).title).toBe('Expense needs approval');
  });

  it("skips the actor's own (pre-read) copy", () => {
    expect(pushPayload({ ...base, type: 'post', read: true })).toBe(null);
  });

  it('follows the recipient’s prefs', () => {
    expect(pushPayload({ ...base, type: 'file' })).toBe(null);
    expect(pushPayload({ ...base, type: 'file' }, { push: { files: true } }).title).toBe('New file');
    expect(pushPayload({ ...base, type: 'post' }, { push: { messages: false } })).toBe(null);
  });

  it('falls back to the row id as the tag', () => {
    expect(pushPayload({ ...base, type: 'post', ref_id: null }).tag).toBe('7');
  });
});

describe('morning digest', () => {
  const people = new Map([
    ['a', { to: 'a@example.com', name: 'A' }],
    ['b', { to: 'b@example.com', name: 'B' }],
    ['c', { to: 'c@example.com', name: 'C' }],
  ]);
  const row = (id, user_id, type) => ({ id, user_id, type, message: `m${id}` });

  it('goes to everyone with it on every morning, even with nothing new', () => {
    const { digests } = planDigests(people, [], new Map());
    expect(digests.map(d => [d.userId, d.items.length])).toEqual([['a', 0], ['b', 0], ['c', 0]]);
  });

  it('carries only the categories each person emails', () => {
    const prefs = new Map([['b', { email: { files: false } }], ['c', { digest: false }]]);
    const pending = [row(1, 'a', 'file'), row(2, 'b', 'file'), row(3, 'b', 'expense_pending'), row(4, 'c', 'post'), row(5, 'z', 'post')];
    const { digests, skipIds } = planDigests(people, pending, prefs);
    expect(digests.map(d => [d.userId, d.items.map(n => n.id)])).toEqual([['a', [1]], ['b', [3]]]);
    // Rows nobody will get (category off, digest off, no address) are marked emailed
    expect(skipIds).toEqual([2, 4, 5]);
  });
});
