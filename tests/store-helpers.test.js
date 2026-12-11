import { describe, it, expect } from 'vitest';
import {
  sideName, mySide, isViewer, bothSidesJoined, arrName, kidName, identityOf, identityLabel,
} from '@/lib/store';

// Homes model: members are synthesized from the two side households by the
// store; identities are self-declared per arrangement.
const arr = {
  h_label: 'Us', c_label: 'Them',
  name: 'SJ',
  members: [
    { user_id: 'erin', side: 'h', profiles: { name: 'Erin' } },   // partner, listed first on purpose
    { user_id: 'nate', side: 'h', profiles: { name: 'Nate' } },
    { user_id: 'chris', side: 'c', profiles: { name: 'Christin' } },
  ],
  member_identities: [
    { user_id: 'nate', identity: 'dad', label: null },
    { user_id: 'erin', identity: 'stepmom', label: null },
    { user_id: 'chris', identity: 'mom', label: null },
  ],
  arrangement_prefs: [],
  arrangement_viewers: [{ user_id: 'gran', profiles: { name: 'Gran' } }],
  children: [{ id: 'k1', name: 'Molly Arnold' }, { id: 'k2', name: 'Jude' }],
};

describe('side names', () => {
  it('shows the parent (mom/dad identity), not the partner, even when listed later', () => {
    expect(sideName(arr, 'h')).toBe('Nate');
    expect(sideName(arr, 'c')).toBe('Christin');
  });
  it('uses placeholders only while a side is empty', () => {
    const empty = { ...arr, members: arr.members.filter(m => m.side === 'h') };
    expect(sideName(empty, 'c')).toBe('Them');
    const bare = { members: [], children: [] };
    expect(sideName(bare, 'h')).toBe('Us');
    expect(sideName(bare, 'c')).toBe('Them');
  });
  it('custom identity labels win', () => {
    const withLabel = {
      ...arr,
      member_identities: [{ user_id: 'nate', identity: 'other', label: 'Papa Bear' }],
    };
    expect(identityLabel(identityOf(withLabel, 'nate'))).toBe('Papa Bear');
  });
});

describe('roles', () => {
  it('identifies sides, partners, and viewers', () => {
    expect(mySide(arr, 'nate')).toBe('h');
    expect(mySide(arr, 'erin')).toBe('h');   // partner has full side membership
    expect(mySide(arr, 'chris')).toBe('c');
    expect(mySide(arr, 'gran')).toBe(null);
    expect(isViewer(arr, 'gran')).toBe(true);
    expect(isViewer(arr, 'nate')).toBe(false);
  });
  it('knows when both homes have joined', () => {
    expect(bothSidesJoined(arr)).toBe(true);
    expect(bothSidesJoined({ ...arr, members: arr.members.filter(m => m.side === 'h') })).toBe(false);
  });
  it('resolves kid names', () => {
    expect(kidName(arr, 'k2')).toBe('Jude');
    expect(kidName(arr, 'nope')).toBe('?');
  });
});

describe('arrangement display name', () => {
  it('defaults to the kids’ first names', () => {
    expect(arrName(arr)).toBe('Molly & Jude');
  });
  it('a personal nickname wins', () => {
    expect(arrName({ ...arr, arrangement_prefs: [{ user_id: 'nate', nickname: 'The crew' }] })).toBe('The crew');
  });
  it('falls back to the stored name with no children', () => {
    expect(arrName({ ...arr, children: [] })).toBe('SJ');
  });
  it('reads as prose with three or more kids', () => {
    const kids = ['Emery', 'Macy', 'Molly', 'Jude'].map((n, i) => ({ id: 'k' + i, name: n }));
    expect(arrName({ ...arr, children: kids })).toBe('Emery, Macy, Molly & Jude');
  });
});
