import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { C, readable, T } from '@/lib/theme';
import { EndSpacer } from '@/components/EndSpacer';

// A form sheet: Cancel, the title and the submit button in a row lined up
// with the form below it, then the form. It replaces the native header, whose
// iOS 26 buttons sit tight in the sheet's corners.
//
// The row is the scroll view's sticky first child rather than a sibling above
// it: iPad form sheets stretch a sheet's scroll view over the whole sheet,
// which would cover a sibling. Pinned, it stays clear of the keyboard too.
export function Sheet({ title, submit, children }) {
  const { title: label, onPress, busy, disabled } = submit;
  // Android opens a "modal" as a full-screen page, so the row has to clear
  // the status bar itself; an iOS sheet starts below it.
  const { top } = useSafeAreaInsets();
  const clear = Platform.OS === 'android' && { paddingTop: top + 12 };
  return (
    <ScrollView style={s.sheet} contentContainerStyle={readable} stickyHeaderIndices={[0]}
      automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      {/* The sticky wrapper, so the row inside keeps its own layout */}
      <View style={s.pin}>
        <View style={[s.head, clear]}>
          <View style={s.side}>
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
              <Text style={s.cancel}>Cancel</Text>
            </Pressable>
          </View>
          <Text style={s.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
          <View style={[s.side, s.right]}>
            <Button small title={label} onPress={onPress} disabled={busy || disabled} />
          </View>
        </View>
      </View>
      <View style={s.body}>{children}</View>
      <EndSpacer />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.paper },
  pin: { backgroundColor: C.paper },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 12 },
  side: { flex: 1, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  cancel: { ...T.body, color: C.slateBlue },
  title: { ...T.h2, color: C.ink },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 14, paddingBottom: 40 },
});
