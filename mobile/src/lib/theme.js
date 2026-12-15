// Brand tokens, mirroring the :root variables in the web app's globals.css.
export const C = {
  navyDeep: '#0B0D12', navy: '#171A23', midNavy: '#26386F', slateBlue: '#4A5C93',
  periwinkle: '#6E84BD', moonlight: '#A9B9DC', paleMoon: '#C6D0E8', fullMoon: '#DCE3F0',
  paper: '#F9F9F1', card: '#FFFFFF', ink: '#171A23', muted: '#5A6475', line: '#E3E7F0',
  me: '#26386F', meSoft: '#C6D0E8', meSofter: '#EDF1F9',
  // The two homes in moon colors, told apart by lightness rather than hue:
  // the household is the dark new moon (navy), the co-parent the lit moon.
  // cp marks bars and swatches, cpInk is text, cpSoft is a chip fill.
  cp: '#6E84BD', cpInk: '#4A5C93', cpSoft: '#DCE3F0',
  // Red and green only where they carry meaning: done, overdue, disputed, errors.
  green: '#2F7D57', greenSoft: '#E2F0E8', red: '#C2352B', redInk: '#9B2A22', redSoft: '#F8E4E1',
  white: '#FFFFFF', placeholder: '#9AA3B2',
};

// Preset kid colors, with names for VoiceOver. Saved on each child, so the
// values match the web app's. Kids are told apart by these dots only.
export const KID_COLORS = [
  ['#2563eb', 'Blue'], ['#16a34a', 'Green'], ['#9333ea', 'Purple'],
  ['#e11d48', 'Red'], ['#0891b2', 'Teal'], ['#ca8a04', 'Gold'],
];

// Who has the kids on a day ('h', 'c', 'mix' or none), as a bar color and a
// text color. The calendar grid, the week at a glance and the legend share it.
export const sideTone = w => w === 'h' ? { bar: C.midNavy, text: C.midNavy }
  : w === 'c' ? { bar: C.cp, text: C.cpInk }
  : { bar: C.line, text: C.muted };

// Day fills for schedule previews: the household's days darker, the co-parent's lighter.
export const sideFill = w => (w === 'h' ? C.moonlight : C.meSofter);

export const card = {
  backgroundColor: C.card, borderRadius: 14, padding: 16,
  shadowColor: C.navy, shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
};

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
