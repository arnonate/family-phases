import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Moon from '@/components/Moon';
import { C } from '@/lib/theme';

// Full-screen placeholder while the family's data loads: a moon cycling
// through its phases. It fades in after a beat so a fast load shows
// nothing at all instead of a flicker.
export default function Loading() {
  const [step, setStep] = useState(0);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const id = setInterval(() => setStep(n => (n + 1) % 24), 80);
    Animated.timing(opacity, { toValue: 1, duration: 250, delay: 200, useNativeDriver: true }).start();
    return () => clearInterval(id);
  }, [opacity]);

  return (
    <View style={s.screen} accessibilityLabel="Loading" accessibilityRole="progressbar">
      <Animated.View style={[s.inner, { opacity }]}>
        {/* new moon → full → new over 24 steps */}
        <Moon size={56} frac={1 - Math.abs(1 - step / 12)} />
        <Text style={s.text}>Loading your family…</Text>
      </Animated.View>
    </View>
  );
}

// A paper-colored cover that fades away on mount, so content replaces
// Loading smoothly. It sits on top rather than fading the content itself:
// animating a parent's opacity stops iOS from drawing the glass tab bar.
export function FadeCover() {
  const [opacity] = useState(() => new Animated.Value(1));
  const [done, setDone] = useState(false);
  useEffect(() => {
    Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setDone(true));
  }, [opacity]);
  if (done) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.paper, opacity }]} />;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  inner: { alignItems: 'center', gap: 14 },
  text: { color: C.muted, fontSize: 14.5 },
});
