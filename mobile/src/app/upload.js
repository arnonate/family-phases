import { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { randomUUID } from 'expo-crypto';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button } from '@/components/ui';
import { Toggle, f } from '@/components/activities';
import { CATS, MAX_BYTES, baseName, fmtSize } from '@/components/files';
import { card, readable } from '@/lib/theme';
import { mySide } from '@shared/arrangements';

const MIME_BY_EXT = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif', webp: 'image/webp',
  pdf: 'application/pdf', txt: 'text/plain', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const DOC_TYPES = ['image/*', ...new Set(Object.values(MIME_BY_EXT))];

// One picked file, whatever picker it came from: { uri, name, mime, size }.
// If a picker already handed back JPEG bytes under a .HEIC name, the name
// is fixed to match.
function normalize(asset, fallbackName) {
  let name = asset.name || asset.fileName || fallbackName;
  const ext = (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
  const mime = asset.mimeType || MIME_BY_EXT[ext] || null;
  if (mime === 'image/jpeg' && !['jpg', 'jpeg'].includes(ext)) name = `${baseName(name)}.jpg`;
  return { uri: asset.uri, name, mime, size: asset.size ?? asset.fileSize ?? null };
}

// Same rule as the web's shrinkImage: phone photos over 1 MB become a
// still-legible 2400px JPEG, unless that comes out bigger. HEIC is always
// converted, since most browsers can't show it. Returns { file, bytes }.
const SHRINKABLE = /^image\/(jpeg|png|heic|heif|webp)$/;
async function readForUpload(file) {
  const raw = async () => ({ file, bytes: await fetch(file.uri).then(r => r.arrayBuffer()) });
  const heic = /^image\/hei[cf]$/.test(file.mime || '');
  if (!SHRINKABLE.test(file.mime || '') || (!heic && file.size != null && file.size < 1024 * 1024)) return raw();
  try {
    const img = await ImageManipulator.manipulate(file.uri, { maxWidth: 2400, maxHeight: 2400 }).renderAsync();
    const out = await img.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
    const bytes = await fetch(out.uri).then(r => r.arrayBuffer());
    if (heic || file.size == null || bytes.byteLength < file.size) {
      return { file: { ...file, name: `${baseName(file.name)}.jpg`, mime: 'image/jpeg' }, bytes };
    }
  } catch {
    // Fall through and upload the original, as the web does
  }
  return raw();
}

export default function Upload() {
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const uploadable = arrangements.filter(a => mySide(a, me?.id));
  const [arrId, setArrId] = useState((uploadable.find(a => a.id === params.arr) || uploadable[0])?.id);
  const [picked, setPicked] = useState([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Insurance');
  const [childId, setChildId] = useState('');
  const [busy, setBusy] = useState(false);
  const arr = uploadable.find(a => a.id === arrId) || uploadable[0];
  const single = picked.length === 1;

  if (!arr) return <Text style={[f.hint, { padding: 16 }]}>You can&apos;t upload files here.</Text>;

  function choose(list) {
    if (!list.length) return;
    setPicked(list);
    if (list.length === 1) setName(baseName(list[0].name));
  }
  // Full quality from the pickers; readForUpload does the shrinking once.
  async function pickPhotos() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 });
    if (!r.canceled) choose(r.assets.map((a, i) => normalize(a, `photo-${i + 1}.jpg`)));
  }
  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert('Camera access is off', 'Allow camera access for Family Phases in Settings to take a photo.'); return; }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!r.canceled) choose(r.assets.map(a => normalize(a, 'photo.jpg')));
  }
  async function pickDocs() {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, type: DOC_TYPES, copyToCacheDirectory: true });
    if (!r.canceled) choose(r.assets.map(a => normalize(a, 'file')));
  }

  async function submit() {
    if (!picked.length) { Alert.alert('Choose a file to upload.'); return; }
    if (single && !name.trim()) { Alert.alert('Give the file a name.'); return; }
    setBusy(true);
    let done = 0;
    for (const pickedFile of picked) {
      let file, bytes;
      try { ({ file, bytes } = await readForUpload(pickedFile)); }
      catch (e) { Alert.alert(`Couldn't read ${pickedFile.name}`, e.message); continue; }
      const size = bytes.byteLength;
      if (size > MAX_BYTES) { Alert.alert(`${file.name} is over 20 MB.`); continue; }
      const id = randomUUID();
      const path = `${arr.id}/${id}-${file.name.replace(/[^\w.\-]/g, '_')}`;
      const up = await supabase.storage.from('files').upload(path, bytes, { contentType: file.mime || undefined });
      if (up.error) { Alert.alert(`Upload failed for ${file.name}`, up.error.message); continue; }
      const { error } = await supabase.from('files').insert({
        id, arrangement_id: arr.id, child_id: childId || null, category,
        name: single ? name.trim() : baseName(file.name),
        path, mime: file.mime, size, uploaded_by: me.id,
      });
      if (error) {
        await supabase.storage.from('files').remove([path]);
        Alert.alert(`Couldn't save ${file.name}`, error.message);
        continue;
      }
      done++;
    }
    setBusy(false);
    if (done) {
      refresh();
      router.back();
    }
  }

  return (
    <ScrollView contentContainerStyle={[f.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <ArrChips arrangements={uploadable} value={arr.id} onChange={id => { setArrId(id); setChildId(''); }} />
      <View style={[card, { gap: 8 }]}>
        <Text style={f.label}>File</Text>
        <View style={f.row}>
          <Button small tone="subtle" title="Photos" onPress={pickPhotos} />
          <Button small tone="subtle" title="Take photo" onPress={takePhoto} />
          <Button small tone="subtle" title="Files" onPress={pickDocs} />
        </View>
        {picked.length > 0 && (
          <Text style={f.hint}>
            {single ? `${picked[0].name}${picked[0].size ? ` · ${fmtSize(picked[0].size)}` : ''}`
              : `${picked.length} files — each keeps its own filename.`}
          </Text>
        )}

        {single && (
          <>
            <Text style={[f.label, { marginTop: 6 }]}>Name</Text>
            <TextInput style={f.input} value={name} onChangeText={setName}
              placeholder="e.g. Molly — BCBS card (front)" placeholderTextColor="#9aa3b2" />
          </>
        )}

        <Text style={[f.label, { marginTop: 6 }]}>Category</Text>
        <View style={f.row}>
          {CATS.map(c => <Toggle key={c} on={category === c} label={c} onPress={() => setCategory(c)} />)}
        </View>

        {arr.children?.length > 0 && (
          <>
            <Text style={[f.label, { marginTop: 6 }]}>Child</Text>
            <View style={f.row}>
              <Toggle on={!childId} label="All kids" onPress={() => setChildId('')} />
              {arr.children.map(k => <Toggle key={k.id} on={childId === k.id} label={k.name} dot={k.color} onPress={() => setChildId(k.id)} />)}
            </View>
          </>
        )}
      </View>
      <Button title={busy ? 'Uploading…' : 'Upload'} disabled={busy || !picked.length} onPress={submit} />
    </ScrollView>
  );
}
