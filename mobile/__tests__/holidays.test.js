import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Stack, router } from 'expo-router';
import SettingsSection from '@/app/settings/[section]';
import { DayRow } from '@/components/days';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';
import { normalizeArrangement } from '@shared/arrangements';

// The header isn't rendered in tests; show its Save button so it can be pressed
const realScreen = Stack.Screen;
beforeAll(() => { Stack.Screen = ({ options }) => options?.headerRight?.() ?? null; });
afterAll(() => { Stack.Screen = realScreen; });

const savedHolidays = fake => fake.writes.filter(w => w.table === 'schedules').at(-1)?.values;

describe('holidays in settings', () => {
  it('adds Thanksgiving with the other home this year, taking turns after', async () => {
    const { fake } = await renderScreen(<SettingsSection />, { params: { section: 'holiday', arr: 'arr-sj', key: 'thanksgiving' } });
    expect(screen.getByText(/^Next: Thu, Nov/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Christin'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const { arrangement_id, holidays } = savedHolidays(fake);
    expect(arrangement_id).toBe('arr-sj');
    expect(holidays).toEqual([expect.objectContaining({ key: 'thanksgiving', rule: 'alternate', who: 'c' })]);
    expect(holidays[0]).not.toHaveProperty('start');
  });

  it('offers a split for a holiday longer than a day', async () => {
    await renderScreen(<SettingsSection />, { params: { section: 'holiday', arr: 'arr-sj', key: 'thanksgiving' } });
    expect(screen.getByText('Split in half, taking turns')).toBeTruthy();
  });

  it('offers no split for a one-day holiday', async () => {
    await renderScreen(<SettingsSection />, { params: { section: 'holiday', arr: 'arr-sj', key: 'july_4' } });
    expect(screen.queryByText('Split in half, taking turns')).toBeNull();
  });

  it('lists what is set, and what can still be added', async () => {
    const fx = makeFixture();
    fx.arrangements[0].schedules[0].holidays = [{ id: 'x', key: 'july_4', rule: 'always', who: 'h', year: 2026 }];
    await renderScreen(<SettingsSection />, { fixture: fx, params: { section: 'holidays', arr: 'arr-sj' } });
    expect(screen.getByRole('button', { name: 'Fourth of July, Always Nate' })).toBeTruthy();
    expect(screen.queryAllByText('Fourth of July')).toHaveLength(1); // not offered again
    expect(screen.getByText('Thanksgiving')).toBeTruthy();
  });
});

describe('holidays on the calendar', () => {
  it('names the holiday on its day', async () => {
    const arr = normalizeArrangement(makeFixture().arrangements[0]);
    arr.schedule = { ...arr.schedule, holidays: [{ id: 'x', key: 'christmas', rule: 'always', who: 'c', year: 2026 }] };
    await render(<DayRow date="2026-12-25" arrangements={[arr]} />);
    expect(screen.getByText('Christmas Day')).toBeTruthy();
    expect(screen.getByText(/With Christin|Switch to Christin/)).toBeTruthy();
  });
});
