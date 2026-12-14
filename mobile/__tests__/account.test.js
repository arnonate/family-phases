import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import Login from '@/app/login';
import SettingsSection from '@/app/settings/[section]';
import { renderScreen, screen } from './support/render';

// Press the destructive button of the next Alert, as if the person confirmed
function confirmAlerts() {
  return jest.spyOn(Alert, 'alert').mockImplementation((title, msg, buttons) => {
    buttons?.find(b => b.style === 'destructive')?.onPress?.();
  });
}

describe('delete account', () => {
  afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

  it('asks the server to delete the account, then signs out', async () => {
    confirmAlerts();
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
    const { fake } = await renderScreen(<SettingsSection />, { params: { section: 'delete' } });

    expect(screen.getByText(/stays with them/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(fake.auth.signOut).toHaveBeenCalled());
    expect(global.fetch).toHaveBeenCalledWith('https://example.com/api/delete-account', expect.objectContaining({
      method: 'POST', headers: { Authorization: 'Bearer test-token' },
    }));
  });

  it('stays signed in and says so when the server fails', async () => {
    const alert = confirmAlerts();
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => ({ ok: false, error: 'Nope' }) }));
    const { fake } = await renderScreen(<SettingsSection />, { params: { section: 'delete' } });

    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("Couldn't delete your account", 'Nope'));
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });
});

describe('App Review sign-in', () => {
  const before = process.env.EXPO_PUBLIC_REVIEW_EMAIL;
  beforeEach(() => { process.env.EXPO_PUBLIC_REVIEW_EMAIL = 'review@example.com'; });
  afterEach(() => { process.env.EXPO_PUBLIC_REVIEW_EMAIL = before; });

  it('takes a password for the review account instead of emailing a code', async () => {
    const { fake } = await renderScreen(<Login />);
    await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), ' Review@Example.com ');
    await fireEvent.press(screen.getByText('Email me a sign-in code'));

    expect(fake.auth.signInWithOtp).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Password'), 'correct horse');
    await fireEvent.press(screen.getByText('Sign in'));

    await waitFor(() => expect(fake.auth.signInWithPassword)
      .toHaveBeenCalledWith({ email: 'review@example.com', password: 'correct horse' }));
  });

  it('emails everyone else a code', async () => {
    const { fake } = await renderScreen(<Login />);
    await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'parent@example.com');
    await fireEvent.press(screen.getByText('Email me a sign-in code'));

    await waitFor(() => expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'parent@example.com' }));
    expect(screen.getByText('Sign-in code')).toBeTruthy();
  });
});
