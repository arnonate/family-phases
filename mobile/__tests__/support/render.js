import { act, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '@/lib/store';
import { makeFakeSupabase } from './fake-supabase';
import { makeFixture } from './fixture';
import { setParams, setWide, useFake } from './current';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

// Screens mount once the store has loaded, as they do under the tabs layout
function Loaded({ children }) {
  return useStore().loading ? null : children;
}

// Renders a screen signed in as the fixture's user, once the store has
// loaded. Returns the fake client so tests can read what was written.
export async function renderScreen(ui, { fixture = makeFixture(), wide = false, params = {} } = {}) {
  const fake = makeFakeSupabase(fixture);
  useFake(fake);
  setWide(wide);
  setParams(params);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <StoreProvider session={{ user: { id: fixture.me.id } }}><Loaded>{ui}</Loaded></StoreProvider>
    </SafeAreaProvider>,
  );
  // Let the store's queries resolve
  await act(async () => {});
  return { fake, fixture };
}

export { screen };
