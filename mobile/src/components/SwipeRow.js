import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { C, T } from '@/lib/theme';

// Rows delete the way Mail and Reminders do: swipe left for a Delete button,
// or press and hold. No trash can sits on the row. `onDelete` should confirm
// first, as every caller's does.
//
// The row reads as one element to VoiceOver and TalkBack, with Delete (and any
// `actions`, e.g. View receipt) as custom actions. A row whose parts must stay
// separately focusable, like a to-do's checkbox, passes `hold={false}` and
// spreads holdToDelete() onto its own main Pressable instead.
export function SwipeRow({ onDelete, label = 'Delete', actions = [], hold = true, enabled = true, style, containerStyle, children }) {
  const ref = useRef(null);
  const content = hold
    ? <Pressable style={style} {...holdToDelete(onDelete, label, actions)}>{children}</Pressable>
    : <View style={style}>{children}</View>;
  if (!enabled || !onDelete) return hold ? <View style={style}>{children}</View> : content;
  return (
    <Swipeable ref={ref} friction={2} rightThreshold={40} overshootRight={false}
      containerStyle={containerStyle} childrenContainerStyle={s.front}
      renderRightActions={progress => (
        <Action progress={progress} label={label} onPress={() => { ref.current?.close(); onDelete(); }} />
      )}>
      {content}
    </Swipeable>
  );
}

// The button sits behind the row, so it stays hidden until a swipe starts;
// otherwise it would peek out past a rounded row's corners.
function Action({ progress, label, onPress }) {
  const shown = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }));
  return (
    <Animated.View style={[s.actionWrap, shown]}>
      <Pressable onPress={onPress} style={s.action} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={s.actionText}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

// Long-press and screen-reader props for a Pressable that deletes on hold
export function holdToDelete(onDelete, label = 'Delete', actions = []) {
  const all = [{ name: 'delete', label, run: onDelete }, ...actions];
  return {
    onLongPress: onDelete,
    delayLongPress: 400,
    accessibilityActions: all.map(({ name, label: l }) => ({ name, label: l })),
    onAccessibilityAction: e => all.find(a => a.name === e.nativeEvent.actionName)?.run(),
  };
}

const s = StyleSheet.create({
  front: { backgroundColor: C.card },
  actionWrap: { paddingLeft: 8 },
  action: { flex: 1, backgroundColor: C.red, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 10 },
  actionText: { ...T.button, color: C.white },
});
