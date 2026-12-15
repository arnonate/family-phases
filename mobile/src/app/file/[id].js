import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui';
import { C, T, themed, useTheme } from '@/lib/theme';

// Image preview, like the web Files modal: the picture, plus "Full size",
// which opens it in the in-app browser to zoom.
export default function FilePreview() {
  useTheme();
  const { id } = useLocalSearchParams();
  const { arrangements } = useStore();
  const f = arrangements.flatMap(a => a.files || []).find(x => x.id === id);
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!f) return;
    supabase.storage.from('files').createSignedUrl(f.path, 3600)
      .then(({ data, error: e }) => (e ? setError(e.message) : setUrl(data.signedUrl)));
  }, [f?.path]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!f) return <Text style={s.muted}>This file was deleted.</Text>;
  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: f.name }} />
      <View style={s.frame}>
        {url ? <Image source={{ uri: url }} style={s.image} resizeMode="contain" accessibilityLabel={f.name} />
          : error ? <Text style={s.muted}>Couldn&apos;t load the image: {error}</Text>
          : <ActivityIndicator color={C.accentInk} />}
      </View>
      {url && <Button tone="subtle" title="Full size" onPress={() => WebBrowser.openBrowserAsync(url)} style={s.btn} />}
    </View>
  );
}

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper, padding: 16, gap: 14 },
  frame: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  muted: { ...T.body, color: C.muted, padding: 16 },
  btn: { marginBottom: 16 },
}));
