import { describe, it, expect } from 'vitest';
import { needsRead, readReceipt, receiptText } from '@/lib/arrangements';

const member = (user_id, name) => ({ user_id, profiles: { id: user_id, name } });
const arr = { members: [member('me', 'Nate'), member('cp', 'Christin'), member('pt', 'Sam')] };
const post = (comments, reads, author = 'me') => ({
  author, created_at: '2026-12-10T12:00:00Z', comments, post_reads: reads,
});
const reply = (author, created_at) => ({ author, created_at });

describe('read receipts', () => {
  it('shows nothing when the latest message is someone else’s', () => {
    expect(readReceipt(arr, post([reply('cp', '2026-12-11T09:00:00Z')], []), 'me')).toBe(null);
  });

  it('counts a read only if it came after my latest message', () => {
    const p = post([reply('cp', '2026-12-11T09:00:00Z'), reply('me', '2026-12-11T10:00:00Z')], [
      { user_id: 'cp', seen_at: '2026-12-11T09:30:00Z' },   // before my reply
      { user_id: 'pt', seen_at: '2026-12-11T11:00:00Z' },
    ]);
    expect(receiptText(readReceipt(arr, p, 'me'))).toBe('Seen by Sam');
  });

  it('says when nobody has opened it yet, and treats the post itself as the latest message', () => {
    expect(receiptText(readReceipt(arr, post([], []), 'me'))).toBe('Not seen yet');
  });

  it('reads to-dos by their creator and their reads', () => {
    const todo = { created_by: 'me', created_at: '2026-12-10T12:00:00Z', comments: [],
      todo_reads: [{ user_id: 'cp', seen_at: '2026-12-10T13:00:00Z' }, { user_id: 'pt', seen_at: '2026-12-10T14:00:00Z' }] };
    expect(receiptText(readReceipt(arr, todo, 'me'))).toBe('Seen by Christin & Sam');
  });

  it('has no receipt while nobody else is in the arrangement', () => {
    expect(readReceipt({ members: [member('me', 'Nate')] }, post([], []), 'me')).toBe(null);
  });

  it('records a read only when someone else wrote since I last looked', () => {
    const theirs = post([reply('cp', '2026-12-11T09:00:00Z')], [{ user_id: 'me', seen_at: '2026-12-11T08:00:00Z' }]);
    expect(needsRead(theirs, 'me')).toBe(true);
    expect(needsRead({ ...theirs, post_reads: [{ user_id: 'me', seen_at: '2026-12-11T09:05:00Z' }] }, 'me')).toBe(false);
    expect(needsRead(post([], []), 'me')).toBe(false);   // my own post
  });
});
