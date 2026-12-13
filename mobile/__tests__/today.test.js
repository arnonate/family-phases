import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Today from '@/app/(tabs)/index';
import { takeOpenThread } from '@/lib/layout';
import { fmt, todayStr, addDays } from '@shared/custody';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';

it('greets by first name and says who is home tonight', async () => {
  await renderScreen(<Today />);
  expect(screen.getByText(/Hello, Nate/)).toBeTruthy();
  expect(screen.getByText('Tonight: Full house')).toBeTruthy();
  expect(screen.getByText('Home: Jude, Molly')).toBeTruthy();
});

it('shows the balance and what is waiting on me', async () => {
  await renderScreen(<Today />);
  expect(screen.getByText('$75.00 · You owe Christin')).toBeTruthy();
  await fireEvent.press(screen.getByText('A $40.00 expense'));
  expect(router.navigate).toHaveBeenCalledWith('/expenses');
});

it('flags overdue to-dos and checks them off', async () => {
  const { fake } = await renderScreen(<Today />);
  expect(screen.getByText(`Overdue · ${fmt(addDays(todayStr(), -1))}`)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Mark Turn in camp form done'));
  await waitFor(() => expect(fake.writes).toContainEqual(
    { table: 'todos', op: 'update', values: { done: true }, filters: { id: 't1' } }));
});

it('lists conversations by latest activity', async () => {
  await renderScreen(<Today />);
  const titles = screen.getAllByText(/Spring break plans|Dentist reminder/).map(t => t.props.children);
  expect(titles).toEqual(['Spring break plans', 'Dentist reminder']);
  expect(screen.getByText('Christin · 1 reply')).toBeTruthy();
});

it('opens a conversation as its own screen on a phone', async () => {
  await renderScreen(<Today />);
  await fireEvent.press(screen.getByText('Dentist reminder'));
  expect(router.push).toHaveBeenCalledWith('/thread/p2');
});

it('opens a conversation in Messages on a wide screen', async () => {
  await renderScreen(<Today />, { wide: true });
  await fireEvent.press(screen.getByText('Dentist reminder'));
  expect(router.navigate).toHaveBeenCalledWith('/messages');
  expect(takeOpenThread()).toBe('p2');
});

it('leads switches with the time and never truncates them, however long the name', async () => {
  const fixture = makeFixture({ two: true });
  fixture.arrangements[0].c_household.household_members[0].profiles.name = 'Christin Alexandra Montgomery-Whitfield';
  // 2-2-3 switches to Christin's home two days from now
  fixture.arrangements[0].schedules = [{ type: '223', anchor_date: todayStr(), cycle: [] }];
  await renderScreen(<Today />, { fixture });
  const line = screen.getAllByText(/Switch to Christin Alexandra Montgomery-Whitfield/)[0];
  expect(line.props.numberOfLines).toBeUndefined();
  expect(line).toHaveTextContent(/^6:00 PM Jude & Molly: Switch to Christin Alexandra Montgomery-Whitfield$/);
});

it('gives each day of the week its moon', async () => {
  await renderScreen(<Today />);
  expect(screen.getByLabelText(/^Today, full house, /)).toBeTruthy();
});
