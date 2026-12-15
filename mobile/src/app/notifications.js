import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { notifRoute as route } from '@/lib/push';
import { when } from '@/components/ui';
import { C, readable, T, themed, useTheme } from '@/lib/theme';
import { EndSpacer } from '@/components/EndSpacer';

export default function Notifications() {
  useTheme();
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
      contentContainerStyle={[s.content, readable]}
      ListFooterComponent={<EndSpacer />}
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

const s = themed(() => ({
  content: { padding: 16, gap: 8 },
  muted: { ...T.body, color: C.muted },
  row: { flexDirection: 'row', gap: 10, backgroundColor: C.card, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.line },
  unread: { backgroundColor: C.meSofter, borderColor: C.paleMoon },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.midNavy, marginTop: 6 },
  msg: { ...T.body, color: C.ink },
  when: { ...T.meta, color: C.muted, marginTop: 3 },
}));
