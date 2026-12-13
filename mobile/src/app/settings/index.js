import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { signOut } from '@/lib/push';
import { Button } from '@/components/ui';
import { EndSpacer } from '@/components/EndSpacer';
import { C, readable, T } from '@/lib/theme';
import { PATTERN_LABELS } from '@shared/custody';
import { arrName, identityLabel, identityOf, mySide } from '@shared/arrangements';

// Settings as a grouped list of short screens, as in iOS Settings: your own
// things first, then one group per arrangement, then calendar feeds. Each row
// opens app/settings/[section].js.
export default function SettingsScreen() {
  const { arrangements, households, me } = useStore();
  if (!me) return null;

  const myHouse = households.find(h => (h.household_members || []).some(m => m.user_id === me.id));
  const member = arrangements.some(a => mySide(a, me.id));
  const canAdd = myHouse && (!arrangements.length || arrangements.some(a => mySide(a, me.id) === 'h'));
  const open = (section, a) => router.push({ pathname: '/settings/[section]', params: { section, ...(a && { arr: a.id }) } });

  return (
    <ScrollView contentContainerStyle={[s.content, readable]}>
      <Group>
        <Row title="Profile" detail={me.name} onPress={() => open('profile')} />
        <Row title="Notifications" onPress={() => open('notifications')} />
      </Group>

      {arrangements.map(a => {
        const side = mySide(a, me.id);
        const people = (a.members || []).length + (a.arrangement_viewers || []).length;
        return (
          <Group key={a.id} title={arrangements.length > 1 ? arrName(a) : 'Your arrangement'}>
            <Row title="How the kids know me" detail={identityLabel(identityOf(a, me.id))} onPress={() => open('me', a)} />
            {side === 'h' && <Row title="Split and support" detail={`${a.split_pct}% your share`} onPress={() => open('arrangement', a)} />}
            {side === 'h' && <Row title="Kids" detail={a.children.map(k => k.name).join(', ')} onPress={() => open('kids', a)} />}
            {side === 'h' && <Row title="Schedule" detail={PATTERN_LABELS[a.schedule?.type || 'weeks']} onPress={() => open('schedule', a)} />}
            {side && <Row title="People & invites" detail={`${people} ${people === 1 ? 'person' : 'people'}`} onPress={() => open('people', a)} />}
          </Group>
        );
      })}

      {(member || canAdd) && (
        <Group>
          {member && <Row title="Calendar feeds" onPress={() => open('feeds')} />}
          {canAdd && <Row title="Add another arrangement" onPress={() => open('new')} />}
        </Group>
      )}

      <Button title="Sign out" tone="red" onPress={signOut} />
      <EndSpacer />
    </ScrollView>
  );
}

function Group({ title, children }) {
  // Rows hidden by a condition come through as false
  const rows = [children].flat(2).filter(Boolean);
  return (
    <View style={{ gap: 6 }}>
      {!!title && <Text style={s.groupTitle}>{title}</Text>}
      <View style={s.group}>
        {rows.map((row, i) => <View key={i}>{i > 0 && <View style={s.rule} />}{row}</View>)}
      </View>
    </View>
  );
}

function Row({ title, detail, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: C.meSofter }]}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.detail} numberOfLines={1}>{detail}</Text>
      <ChevronRight size={18} color={C.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 22, paddingBottom: 48 },
  groupTitle: { ...T.eyebrow, color: C.muted, paddingHorizontal: 4 },
  group: { backgroundColor: C.card, borderRadius: 14, overflow: 'hidden' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingLeft: 16, paddingRight: 12 },
  title: { ...T.body, color: C.ink },
  detail: { ...T.body, color: C.muted, flex: 1, textAlign: 'right' },
});
