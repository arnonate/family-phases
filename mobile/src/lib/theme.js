import { createContext, useContext, useSyncExternalStore } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

// Brand tokens, mirroring the :root variables in the web app's globals.css.
const LIGHT = {
  navyDeep: '#0B0D12', navy: '#171A23', midNavy: '#26386F', slateBlue: '#4A5C93',
  periwinkle: '#6E84BD', moonlight: '#A9B9DC', paleMoon: '#C6D0E8', fullMoon: '#DCE3F0',
  paper: '#F9F9F1', card: '#FFFFFF', ink: '#171A23', muted: '#5A6475', line: '#E3E7F0',
  me: '#26386F', meSoft: '#C6D0E8', meSofter: '#EDF1F9',
  // midNavy fills buttons, chips and switches (with white on top); accentInk
  // is the same accent as text and icons. In light they match; in dark the
  // text has to be brighter than a fill can be.
  accentInk: '#26386F',
  // The two homes in moon colors, told apart by lightness rather than hue:
  // the household is the dark new moon (navy), the co-parent the lit moon.
  // home and cp mark bars and swatches, cpInk is text, cpSoft is a chip fill,
  // homeFill and cpFill shade days in schedule previews.
  home: '#26386F', cp: '#6E84BD', cpInk: '#4A5C93', cpSoft: '#DCE3F0',
  homeFill: '#A9B9DC', cpFill: '#EDF1F9',
  // Red and green only where they carry meaning: done, overdue, disputed, errors.
  green: '#2F7D57', greenSoft: '#E2F0E8', red: '#C2352B', redInk: '#9B2A22', redSoft: '#F8E4E1',
  // white is for text and icons on a filled accent; raised is the selected
  // segment of a toggle
  white: '#FFFFFF', placeholder: '#9AA3B2', raised: '#FFFFFF',
};

// Night: the same moon colors on a dark sky. The household's home stays the
// stronger of the two, now by being brighter. navy, navyDeep, moonlight and
// fullMoon stay as they are: they draw the moon itself.
const DARK = {
  ...LIGHT,
  midNavy: '#4F6BC0', slateBlue: '#9FB1E3', periwinkle: '#7F95D1', paleMoon: '#34406A',
  paper: '#0F1219', card: '#1A1E29', ink: '#E6EAF3', muted: '#99A2B5', line: '#2C3242',
  me: '#4F6BC0', meSoft: '#34406A', meSofter: '#1F2740',
  accentInk: '#A7B8EE',
  home: '#8FA8F0', cp: '#55638F', cpInk: '#8E9AB8', cpSoft: '#2A3350',
  homeFill: '#40549A', cpFill: '#1F2740',
  green: '#3E9E6E', greenSoft: '#173326', red: '#E0574C', redInk: '#F08A80', redSoft: '#3A1E1E',
  placeholder: '#6B7386', raised: '#3A4154',
};

// The palette in use, swapped in place when the theme changes, so code that
// reads C while rendering gets the current colors.
export const C = { ...LIGHT };
let scheme = 'light';

const cardFor = c => ({
  backgroundColor: c.card, borderRadius: 14, padding: 16,
  shadowColor: c.navy, shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
});

function applyScheme(next) {
  if (next === scheme) return;
  scheme = next;
  Object.assign(C, next === 'dark' ? DARK : LIGHT);
}

// A value built from C, rebuilt (once) for each theme: live(() => ({ ... })).
// Each theme gets new objects: mutating one in place would look unchanged to
// React, and the screen would keep its old colors.
export function live(make) {
  const built = {};
  return new Proxy({}, { get: (_, k) => (built[scheme] ??= make())[k] });
}
// A style sheet that follows the theme: themed(() => ({ row: { color: C.ink } }))
export const themed = make => live(() => StyleSheet.create(make()));

// Shared styles: ui.card is the white (or night) rounded card
export const ui = themed(() => ({ card: cardFor(C) }));

// The theme setting: 'system', 'light' or 'dark'. Stored on this device.
const PREF_KEY = 'theme';
export const THEMES = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
export function themePref() {
  try { const v = localStorage.getItem(PREF_KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
}
// Native views (alerts, pickers, keyboards, tab bar) follow this too
export const applyThemePref = (pref = themePref()) =>
  Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
const prefListeners = new Set();
export function setThemePref(pref) {
  try { localStorage.setItem(PREF_KEY, pref); } catch {}
  applyThemePref(pref);
  prefListeners.forEach(l => l());
}
export const useThemePref = () => useSyncExternalStore(
  l => { prefListeners.add(l); return () => prefListeners.delete(l); }, themePref);

// The root layout calls useAppTheme() and wraps the app in ThemeProvider
// with its result; every screen calls useTheme(), so a theme change
// re-renders each screen with the new colors.
const ThemeContext = createContext('light');
export function useAppTheme() {
  const next = useColorScheme() === 'dark' ? 'dark' : 'light';
  applyScheme(next);
  return next;
}
export const ThemeProvider = ({ value, children }) => <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
export const useTheme = () => useContext(ThemeContext);

// Preset kid colors, with names for VoiceOver. Saved on each child, so the
// values match the web app's. Kids are told apart by these dots only.
export const KID_COLORS = [
  ['#2563eb', 'Blue'], ['#16a34a', 'Green'], ['#9333ea', 'Purple'],
  ['#e11d48', 'Red'], ['#0891b2', 'Teal'], ['#ca8a04', 'Gold'],
];

// Who has the kids on a day ('h', 'c', 'mix' or none), as a bar color and a
// text color. The calendar grid, the week at a glance and the legend share it.
export const sideTone = w => w === 'h' ? { bar: C.home, text: C.accentInk }
  : w === 'c' ? { bar: C.cp, text: C.cpInk }
  : { bar: C.line, text: C.muted };

// Day fills for schedule previews: the household's days darker, the co-parent's lighter.
export const sideFill = w => (w === 'h' ? C.homeFill : C.cpFill);

// Content column on wide screens (iPad): centered and capped so text and
// forms stay a readable width. On a phone it's just the full width.
export const readable = { width: '100%', maxWidth: 720, alignSelf: 'center' };

// Page width for the tabs that go side by side on iPad, so they don't
// sprawl across a 13" screen.
export const page = { width: '100%', maxWidth: 1200, alignSelf: 'center' };

// Type scale. Every text style in the app is one of these, plus a color from
// C (ink, muted, slateBlue for actions, red/green only where they carry meaning).
export const T = {
  stat: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }, // the balance
  statSm: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }, // other figures
  h1: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 }, // screen titles
  h2: { fontSize: 17, fontWeight: '700' }, // card, sheet and conversation titles
  title: { fontSize: 15, fontWeight: '600' }, // list row titles
  button: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21 },
  input: { fontSize: 15 }, // body without line height, which misaligns TextInput
  control: { fontSize: 14, fontWeight: '600' }, // chips, toggles, small buttons, links
  meta: { fontSize: 13, lineHeight: 18 }, // secondary lines, dates, hints
  label: { fontSize: 13, fontWeight: '600' }, // form labels, units, counts
  tag: { fontSize: 12, fontWeight: '700' }, // pills and tags
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }, // section headers
  tiny: { fontSize: 11, fontWeight: '700' }, // badges, calendar cells
};
