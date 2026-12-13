import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { when } from '@/components/ui';
import { mySide, needsRead, receiptText } from '@shared/arrangements';

// Records that I've read a conversation ('post') or to-do ('todo') while it's
// on screen: when it opens, and again when a new message arrives. A screen
// left open on another tab or in the background doesn't count. Viewers'
// reads aren't kept.
export function useMarkRead(kind, item, arr, meId) {
  const focused = useIsFocused();
  const active = useAppActive();
  const due = !!(focused && active && item && arr && meId && mySide(arr, meId) && needsRead(item, meId));
  const id = item?.id;
  useEffect(() => {
    // The realtime refresh brings back the new read, which clears `due`
    if (due) supabase.rpc('mark_seen', { kind, item: id }).then(() => {}, () => {});
  }, [due, kind, id]);
}

// currentState can be unknown at launch (and in tests), so only a known
// background or inactive state counts as away
const isActive = st => st !== 'background' && st !== 'inactive';

function useAppActive() {
  const [active, setActive] = useState(isActive(AppState.currentState));
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => setActive(isActive(st)));
    return () => sub.remove();
  }, []);
  return active;
}

// "Seen by Jordan · Dec 12, 3:04 PM", "Seen by Jordan & Sam" or "Not seen yet"
export function receiptLine(receipt) {
  if (!receipt) return null;
  const one = receipt.seen.length === 1 ? ` · ${when(receipt.seen[0].at)}` : '';
  return receiptText(receipt) + one;
}
