// Pin the clock's zone so dates format the same on every machine
process.env.TZ = 'UTC';

// Screens talk to a fake Supabase; renderScreen() in ./render.js picks its data
jest.mock('@/lib/supabase', () => ({ supabase: require('./current').supabase }));

// Width is a switch rather than a window size, so tests can ask for the iPad layout
jest.mock('@/lib/layout', () => ({
  ...jest.requireActual('@/lib/layout'),
  useWide: () => require('./current').isWide(),
}));

// Screens are rendered on their own, without a navigator. Tests check where
// they navigate through `router`. (expo-router's own renderRouter leaves the
// next render in the same file blank once a test has navigated.)
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  const router = { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn() };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => require('./current').getParams(),
    useFocusEffect: effect => useEffect(effect, [effect]),
    useIsFocused: () => true,
    Stack: { Screen: () => null },
  };
});

// Swipe-to-delete rows (components/SwipeRow.js): the swipe itself is native,
// so tests get the row without it. Press-and-hold and the screen-reader
// Delete action still run.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ children }) => children);
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useAnimatedStyle: () => ({}),
}));

// Emails go through the web app's API; tests only check they were asked for
jest.mock('@/lib/api', () => ({ APP_URL: 'https://example.com', emailMessage: jest.fn() }));

// The real module expects a device. Nothing under test sends or reads pushes.
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove() {} })),
  setBadgeCountAsync: jest.fn(async () => {}),
}));

afterEach(() => {
  const current = require('./current');
  current.setWide(false);
  current.setParams({});
});
