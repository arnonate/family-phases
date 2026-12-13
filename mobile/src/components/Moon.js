import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs } from 'react-native-svg';
import { C } from '@/lib/theme';
import { custodyFor } from '@shared/custody';

// Moon glyph: `frac` = share of kids home (0 = new moon, 1 = full moon).
// Same drawing as the web app's components/Moon.js.
export default function Moon({ frac = 1, size = 16 }) {
  const id = useId().replace(/:/g, '');
  const f = Math.max(0, Math.min(1, frac));
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Defs>
        <ClipPath id={id}><Circle cx="10" cy="10" r="8.5" /></ClipPath>
      </Defs>
      <Circle cx="10" cy="10" r="8.5" fill={C.fullMoon} />
      {/* The shadow slides off to the right as more kids are home, so a full
          house is a bright full moon and a quiet night is a dark new moon. */}
      <Circle cx={10 + 17 * f} cy="10" r="8.5" fill={C.navy} clipPath={`url(#${id})`} />
      <Circle cx="10" cy="10" r="8.5" fill="none" stroke={C.moonlight} strokeWidth="1" />
    </Svg>
  );
}

export function phaseLabel(home, total) {
  if (!total) return '';
  if (home === total) return 'Full house';
  if (home === 0) return 'Quiet night';
  return `${home} of ${total} home`;
}

// How many of the kids across these arrangements are home on a night
export function phaseOn(arrangements, date) {
  const kids = arrangements.flatMap(a => a.children.map(k => custodyFor(a.schedule, a.deviations, date, k.id)));
  return { home: kids.filter(w => w === 'h').length, total: kids.length };
}
