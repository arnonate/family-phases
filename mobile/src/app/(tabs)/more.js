import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CalendarClock, ChevronRight, FolderOpen, ListChecks, Settings } from 'lucide-react-native';
import { C, card, readable } from '@/lib/theme';

// Sections that don't get their own tab
const ITEMS = [
  ['/todos', 'To-Dos', ListChecks],
  ['/activities', 'Activities', CalendarClock],
  ['/files', 'Files', FolderOpen],
  ['/settings', 'Settings', Settings],
];

export default function More() {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[s.content, readable]}>
        <Text style={s.h1}>More</Text>
        <View style={[card, s.list]}>
          {ITEMS.map(([href, label, Icon], i) => (
            <Pressable key={href} onPress={() => router.push(href)} accessibilityRole="button"
              style={({ pressed }) => [s.row, i > 0 && s.divider, pressed && { backgroundColor: C.meSofter }]}>
              <Icon size={20} color={C.midNavy} />
              <Text style={s.label}>{label}</Text>
              <ChevronRight size={18} color={C.muted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14 },
  h1: { fontSize: 24, fontWeight: '800', color: C.navy, letterSpacing: -0.4, marginTop: 4 },
  list: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 15 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  label: { flex: 1, fontSize: 16, fontWeight: '600', color: C.ink },
});
