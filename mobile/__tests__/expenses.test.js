import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Expenses from '@/app/(tabs)/expenses';
import { renderScreen, screen } from './support/render';
import { makeFixture } from './support/fixture';

it('shows the balance and who owes whom', async () => {
  await renderScreen(<Expenses />);
  expect(screen.getByText('$75.00')).toBeTruthy();
  expect(screen.getByText('You owe Christin')).toBeTruthy();
  expect(screen.getByText('0 approved expenses')).toBeTruthy();
  expect(screen.getByText('No payments recorded yet.')).toBeTruthy();
});

it('tags only the expenses that need attention', async () => {
  await renderScreen(<Expenses />);
  expect(screen.getByText('pending')).toBeTruthy();
  expect(screen.queryByText('approved')).toBe(null);
});

it('deletes my own expense by press and hold, with no trash can on the row', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => buttons[1].onPress());
  const fixture = makeFixture();
  fixture.arrangements[0].expenses.push({ id: 'e3', date: fixture.arrangements[0].expenses[0].date, amount: 12,
    category: 'Clothing', description: 'Socks', child_ids: [], paid_by: 'h', status: 'approved', created_by: 'nate' });
  const { fake } = await renderScreen(<Expenses />, { fixture });
  expect(screen.queryByLabelText('Delete expense')).toBe(null);
  await fireEvent(screen.getByText('Socks'), 'longPress');
  await waitFor(() => expect(fake.writes).toContainEqual(
    { table: 'expenses', op: 'delete', values: undefined, filters: { id: 'e3' } }));
});

it('approves an expense the other home added', async () => {
  const { fake } = await renderScreen(<Expenses />);
  await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
  await waitFor(() => expect(fake.writes).toContainEqual({
    table: 'expenses', op: 'update', filters: { id: 'e2' },
    values: { status: 'approved', decided_by: 'nate', decision_note: null },
  }));
});

it('opens the add and record sheets for this arrangement', async () => {
  await renderScreen(<Expenses />);
  await fireEvent.press(screen.getByRole('button', { name: '+ Add' }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/new-expense', params: { arr: 'arr-sj' } });
  await fireEvent.press(screen.getByRole('button', { name: '+ Record' }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/settle', params: { arr: 'arr-sj' } });
});
