import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs } from 'react-native-svg';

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
      <Circle cx="10" cy="10" r="8.5" fill="#DCE3F0" />
      <Circle cx={10 + 17 * (1 - f)} cy="10" r="8.5" fill="#171A23" clipPath={`url(#${id})`} />
      <Circle cx="10" cy="10" r="8.5" fill="none" stroke="#A9B9DC" strokeWidth="1" />
    </Svg>
  );
}

export function phaseLabel(home, total) {
  if (!total) return '';
  if (home === total) return 'Full house';
  if (home === 0) return 'Quiet night';
  return `${home} of ${total} home`;
}
