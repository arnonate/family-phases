import { Pressable, Text } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { PostThread, removePost } from '@/components/thread';
import { C, T, themed, useTheme } from '@/lib/theme';
import { arrName } from '@shared/arrangements';

export default function ThreadScreen() {
  useTheme();
  const { id } = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const arr = arrangements.find(a => (a.posts || []).some(p => p.id === id));
  const p = arr?.posts.find(x => x.id === id);
  if (!me) return null;
  if (!p) return <Text style={s.muted}>This conversation was deleted.</Text>;

  return (
    <>
      <Stack.Screen options={{
        title: arrangements.length > 1 ? arrName(arr) : 'Conversation',
        headerRight: p.author === me.id ? () => (
          <Pressable onPress={() => removePost(p, refresh, () => router.back())} hitSlop={10}
            accessibilityLabel="Delete conversation">
            <Trash2 size={19} color={C.accentInk} />
          </Pressable>
        ) : undefined,
      }} />
      <PostThread p={p} arr={arr} me={me} refresh={refresh} />
    </>
  );
}

const s = themed(() => ({
  muted: { ...T.body, color: C.muted, padding: 16 },
}));
