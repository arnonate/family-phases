import { fireEvent } from '@testing-library/react-native';
import Calendar from '@/app/(tabs)/calendar';
import { arrName } from '@shared/arrangements';
import { addDays, fmt, todayStr } from '@shared/custody';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';

const day = d => fmt(d, { weekday: 'long', month: 'long', day: 'numeric' });

it('gives each arrangement its own lane and says which one switches', async () => {
  const fixture = makeFixture({ two: true });
  const [sj, kc] = fixture.arrangements;
  // SJ's weeks start today, so its kids come back from Christin today;
  // KC's started three days ago, so Kai stays put.
  kc.schedules = [{ type: 'weeks', anchor_date: addDays(todayStr(), -3), cycle: [] }];
  await renderScreen(<Calendar />, { fixture });

  expect(screen.getByLabelText(
    `${day(todayStr())}, ${arrName(sj)} switch from Christin to Nate, ${arrName(kc)} with Nate`)).toBeTruthy();
  expect(screen.getByText(`Top line ${arrName(sj)}, bottom line ${arrName(kc)}`)).toBeTruthy();
  expect(screen.queryByText('Split')).toBeNull();
});

it('names the homes in the key when one arrangement is shown', async () => {
  await renderScreen(<Calendar />);
  expect(screen.getByText('With Nate')).toBeTruthy();
  expect(screen.getByText('With Christin')).toBeTruthy();
  expect(screen.getByText('Switch day')).toBeTruthy();
  expect(screen.queryByText(/Top line/)).toBeNull();
});

it('shows each night as a moon in the phases view', async () => {
  await renderScreen(<Calendar />);
  await fireEvent.press(screen.getByLabelText('Moon phases'));
  // The fixture's weeks start today with both kids at Nate's
  expect(screen.getByLabelText(`${day(todayStr())}, full house`)).toBeTruthy();
  expect(screen.getByText('Quiet night')).toBeTruthy();
});
