import { Appearance, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import SettingsSection from '@/app/settings/[section]';
import { C, ThemeProvider, themed, useAppTheme } from '@/lib/theme';
import { renderScreen, screen } from './support/render';

// The phone's light or dark setting, which the tests flip
let mockPhone = 'light';
const mockListeners = new Set();
const setPhone = v => { mockPhone = v; mockListeners.forEach(l => l()); };
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  return { __esModule: true, default: () => useSyncExternalStore(l => { mockListeners.add(l); return () => mockListeners.delete(l); }, () => mockPhone) };
});

let stored;
beforeEach(() => {
  stored = {};
  global.localStorage = { getItem: k => stored[k] ?? null, setItem: (k, v) => { stored[k] = String(v); } };
});

describe('appearance setting', () => {
  it('saves the choice and applies it to the app', async () => {
    const set = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    await renderScreen(<SettingsSection />, { params: { section: 'appearance' } });
    expect(screen.getByRole('radio', { name: 'System' })).toBeSelected();

    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    expect(stored.theme).toBe('dark');
    expect(set).toHaveBeenLastCalledWith('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeSelected();

    await fireEvent.press(screen.getByRole('radio', { name: 'System' }));
    expect(set).toHaveBeenLastCalledWith('unspecified'); // follow the phone again
    set.mockRestore();
  });
});

describe('theme colors', () => {
  const s = themed(() => ({ text: { color: C.ink } }));
  function Probe() {
    const theme = useAppTheme();
    return <ThemeProvider value={theme}><Text testID="t" style={s.text}>Hi</Text></ThemeProvider>;
  }

  it('restyles with the night palette and back', async () => {
    await render(<Probe />);
    const light = screen.getByTestId('t').props.style.color;
    await act(() => setPhone('dark'));
    const dark = screen.getByTestId('t').props.style.color;
    expect(dark).not.toBe(light);
    await act(() => setPhone('light'));
    expect(screen.getByTestId('t').props.style.color).toBe(light);
  });
});
