import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Expenses from '@/app/(tabs)/expenses';
import { renderScreen, screen } from './support/render';

it('shows the balance and who owes whom', async () => {
  await renderScreen(<Expenses />);
  expect(screen.getByText('$75.00')).toBeTruthy();
  expect(screen.getByText('Nate owes Christin')).toBeTruthy();
  expect(screen.getByText('0 approved expenses')).toBeTruthy();
  expect(screen.getByText('No payments recorded yet.')).toBeTruthy();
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
