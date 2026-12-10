import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { notifHref } from '@shared/notify';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { when } from '@/components/ui';
import { C } from '@/lib/theme';

// Web routes from notifHref, mapped to the app's screens
const route = type => {
  const href = notifHref(type);
  return href === '/dashboard' ? '/' : href;
};

export default function Notifications() {
  const { notifications, refresh } = useStore();
  // Like the web bell: opening the list marks everything read, but the rows
  // that were unread stay highlighted while you're looking at them.
  const [wasUnread] = useState(() => new Set(notifications.filter(n => !n.read).map(n => n.id)));

  useEffect(() => {
    if (!wasUnread.size) return;
    supabase.from('notifications').update({ read: true }).in('id', [...wasUnread]).then(() => refresh());
  }, [wasUnread, refresh]);

  return (
    <FlatList
      data={notifications}
      keyExtractor={n => n.id}
      contentContainerStyle={s.content}
      ListEmptyComponent={<Text style={s.muted}>No notifications yet.</Text>}
      renderItem={({ item: n }) => (
        <Pressable onPress={() => router.navigate(route(n.type))}
          style={({ pressed }) => [s.row, wasUnread.has(n.id) && s.unread, pressed && { opacity: 0.7 }]}>
          {wasUnread.has(n.id) && <View style={s.dot} />}
          <View style={{ flex: 1 }}>
            <Text style={s.msg}>{n.message}</Text>
            <Text style={s.when}>{when(n.created_at)}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  muted: { color: C.muted, fontSize: 14.5 },
  row: { flexDirection: 'row', gap: 10, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.line },
  unread: { backgroundColor: C.meSofter, borderColor: C.paleMoon },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.midNavy, marginTop: 6 },
  msg: { fontSize: 15, color: C.ink, lineHeight: 20 },
  when: { fontSize: 12.5, color: C.muted, marginTop: 3 },
});
