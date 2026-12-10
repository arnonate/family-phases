import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';

// Same categories, size limit and helpers as the web Files page
export const CATS = ['Insurance', 'Medical', 'School', 'Legal', 'Photos', 'Other'];
export const MAX_BYTES = 20 * 1024 * 1024;   // matches the bucket's limit

export const isImage = f => (f.mime || '').startsWith('image/');
export const fmtSize = b => !b ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
export const baseName = n => n.replace(/\.[^.]+$/, '');
export const fileWhen = ts => new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// Non-image files open in the in-app browser from a short-lived signed URL
// (the bucket is private).
export async function openFile(f) {
  const { data, error } = await supabase.storage.from('files').createSignedUrl(f.path, 300);
  if (error) { Alert.alert("Couldn't open file", error.message); return; }
  await WebBrowser.openBrowserAsync(data.signedUrl);
}

// Delete the row, then the stored object (web does the same, in that order).
export async function deleteFile(f) {
  const { error } = await supabase.from('files').delete().eq('id', f.id);
  if (error) { Alert.alert("Couldn't delete", error.message); return false; }
  await supabase.storage.from('files').remove([f.path]);
  return true;
}
