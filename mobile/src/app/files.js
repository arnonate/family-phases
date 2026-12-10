import { useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { FileText, Trash2 } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, confirm } from '@/components/ui';
import { CATS, isImage, fmtSize, fileWhen, openFile, deleteFile } from '@/components/files';
import { C, card } from '@/lib/theme';
import { mySide, childIdentity, kidName, arrName } from '@shared/arrangements';

export default function Files() {
  const { loading, arrangements, me, refresh } = useStore();
  const [sel, setSel] = useState(null);
  const [urls, setUrls] = useState({});   // path -> signed URL, for thumbnails

  const selected = sel ?? (arrangements.length > 1 ? 'all' : arrangements[0]?.id);
  const active = selected === 'all' ? null : arrangements.find(a => a.id === selected);
  const shown = active ? [active] : arrangements;
  const files = shown.flatMap(a => (a.files || []).map(f => ({ ...f, arr: a })));
  const imagePaths = files.filter(isImage).map(f => f.path).filter(p => !urls[p]);
  const pathsKey = imagePaths.join('|');

  // Batch-sign thumbnails for images we haven't signed yet (private bucket)
  useEffect(() => {
    if (!imagePaths.length) return;
    supabase.storage.from('files').createSignedUrls(imagePaths, 3600).then(({ data }) => {
      if (!data) return;
      setUrls(u => ({ ...u, ...Object.fromEntries(data.filter(d => d.signedUrl).map(d => [d.path, d.signedUrl])) }));
    });
  }, [pathsKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return null;
  if (!arrangements.length) return <Text style={s.empty}>No arrangements yet.</Text>;
  if (childIdentity(arrangements, me.id)) {
    return <Text style={s.empty}>Nothing here for you — check the Calendar and To-Dos.</Text>;
  }

  const uploadable = arrangements.filter(a => mySide(a, me.id));

  function open(f) {
    if (isImage(f)) router.push({ pathname: '/file/[id]', params: { id: f.id } });
    else openFile(f);
  }
  async function remove(f) {
    if (!(await confirm(`Delete "${f.name}"?`, 'This can’t be undone.'))) return;
    if (await deleteFile(f)) refresh();
  }

  return (
    <ScrollView contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <ArrChips arrangements={arrangements} value={selected} onChange={setSel} withAll />
      <View style={[card, { gap: 4 }]}>
        <View style={s.head}>
          <Text style={s.h2}>{arrangements.length < 2 ? 'Files' : active ? `${arrName(active)}'s files` : 'All files'}</Text>
          {uploadable.length > 0 && (
            <Button small title="+ Upload" onPress={() => router.push({
              pathname: '/upload', params: { arr: active && mySide(active, me.id) ? active.id : '' },
            })} />
          )}
        </View>
        {!files.length && (
          <Text style={s.muted}>No files yet{uploadable.length ? ' — upload an insurance card to start' : ''}.</Text>
        )}
        {CATS.map(cat => {
          const group = files.filter(f => (CATS.includes(f.category) ? f.category : 'Other') === cat);
          if (!group.length) return null;
          return (
            <View key={cat} style={{ marginTop: 8 }}>
              <Text style={s.group}>{cat.toUpperCase()}</Text>
              {group.map(f => (
                <Pressable key={f.id} onPress={() => open(f)} accessibilityRole="button"
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
                  {isImage(f) && urls[f.path]
                    ? <Image source={{ uri: urls[f.path] }} style={s.thumb} accessibilityIgnoresInvertColors />
                    : <View style={[s.thumb, s.thumbIcon]}><FileText size={20} color={C.slateBlue} /></View>}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.title} numberOfLines={1}>{f.name}</Text>
                    <Text style={s.meta} numberOfLines={2}>
                      {f.child_id ? `${kidName(f.arr, f.child_id)} · ` : ''}
                      {f.profiles?.name || f.profiles?.email} · {fileWhen(f.created_at)}
                      {f.size ? ` · ${fmtSize(f.size)}` : ''}
                      {arrangements.length > 1 && !active ? ` · ${arrName(f.arr)}` : ''}
                    </Text>
                  </View>
                  {f.uploaded_by === me.id && (
                    <Pressable onPress={() => remove(f)} hitSlop={10} accessibilityLabel={`Delete ${f.name}`}>
                      <Trash2 size={17} color={C.red} />
                    </Pressable>
                  )}
                </Pressable>
              ))}
            </View>
          );
        })}
      </View>
      <Text style={s.hint}>
        Everyone in both homes can open these files. Only whoever uploaded a file can delete it. Kids never see this page.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  empty: { padding: 16, fontSize: 15, color: C.muted },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  h2: { flex: 1, fontSize: 17, fontWeight: '800', color: C.navy },
  muted: { fontSize: 14, color: C.muted, lineHeight: 20, marginTop: 6 },
  hint: { fontSize: 13, color: C.muted, lineHeight: 18, paddingHorizontal: 4 },
  group: { fontSize: 12, fontWeight: '800', color: C.muted, letterSpacing: 0.6, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  thumb: { width: 46, height: 46, borderRadius: 8, backgroundColor: C.meSofter },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15.5, fontWeight: '700', color: C.ink },
  meta: { fontSize: 13, color: C.muted, lineHeight: 18 },
});
