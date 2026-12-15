import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Setup from '@/app/setup';
import Today from '@/app/(tabs)/index';
import { addDays, todayStr } from '@shared/custody';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';

describe('setup', () => {
  afterEach(() => { delete global.fetch; });

  it('walks through you, kids, schedule and invite, then saves it all at once', async () => {
    global.fetch = jest.fn(async () => ({ json: async () => ({ ok: true }) }));
    const { fake } = await renderScreen(<Setup />);

    await fireEvent.changeText(screen.getByPlaceholderText('Their first name'), 'Jordan');
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    await fireEvent.changeText(screen.getByLabelText('Child’s name'), 'Maya');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    await fireEvent.changeText(screen.getByLabelText('Child’s name'), 'Sam');
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Nothing is saved while stepping through
    expect(fake.writes).toEqual([]);

    await fireEvent.press(screen.getByText('2-2-3 rotation'));
    expect(screen.getByText(/Next switch/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'A day earlier' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Invite Jordan')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Co-parent’s email'), 'jordan@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send invite and finish' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    const inserted = table => fake.writes.find(w => w.table === table && w.op === 'insert')?.values;
    expect(fake.rpcs.map(r => r.fn)).toContain('create_household_with_membership');
    expect(inserted('arrangements')).toMatchObject({ name: 'Maya & Sam', c_label: 'Jordan', split_pct: 50 });
    expect(inserted('schedules')).toMatchObject({ type: '223', anchor_date: addDays(todayStr(), -1) });
    expect(inserted('children').map(k => k.name)).toEqual(['Maya', 'Sam']);
    expect(inserted('invites')).toMatchObject({ email: 'jordan@example.com', role: 'coparent' });
  });

  it('needs a name before moving on', async () => {
    const fx = makeFixture();
    fx.me = { ...fx.me, name: 'nate' };   // still the email's default
    await renderScreen(<Setup />, { fixture: fx });
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('About you')).toBeTruthy();
  });
});

describe('Today for a new arrangement', () => {
  it('lists the steps still missing, and hides them when dismissed', async () => {
    const fx = makeFixture();
    const sj = fx.arrangements[0];
    sj.children = [];
    sj.schedules = [{ type: 'weeks', anchor_date: null, cycle: [] }];
    const { fake } = await renderScreen(<Today />, { fixture: fx });

    expect(screen.getByText('Getting started')).toBeTruthy();
    expect(screen.getByText('Add the kids')).toBeTruthy();
    expect(screen.getByText('Set when the schedule starts')).toBeTruthy();
    // Christin has joined, so there's no one to invite
    expect(screen.queryByText(/^Invite/)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Hide getting started'));
    expect(screen.queryByText('Getting started')).toBeNull();
    await waitFor(() => expect(fake.writes).toContainEqual(expect.objectContaining({
      table: 'user_prefs', op: 'upsert', values: { user_id: 'nate', dismissed: ['getting-started'] },
    })));
  });

  it('shows nothing once the arrangement is set up', async () => {
    await renderScreen(<Today />);
    expect(screen.queryByText('Getting started')).toBeNull();
    expect(screen.queryByText(/^Welcome to/)).toBeNull();
  });
});

describe('Today for a co-parent who just joined', () => {
  it('explains how it works and asks what the kids call them', async () => {
    const fx = makeFixture();
    const sj = fx.arrangements[0];
    fx.me = { id: 'chris', name: 'Christin', email: 'c@example.com' };
    sj.member_identities = sj.member_identities.filter(i => i.user_id !== 'chris');
    const { fake } = await renderScreen(<Today />, { fixture: fx });

    expect(screen.getByText('Welcome to Family Phases')).toBeTruthy();
    expect(screen.getByText(/Nate set this up/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Mom'));
    await waitFor(() => expect(fake.writes).toContainEqual(expect.objectContaining({
      table: 'member_identities', op: 'insert', values: { arrangement_id: 'arr-sj', user_id: 'chris', identity: 'mom' },
    })));
  });
});
