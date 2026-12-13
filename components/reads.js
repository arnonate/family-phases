'use client';
import { useEffect, useState } from 'react';
import { supa } from '@/lib/supabase/client';
import { mySide, needsRead, receiptText } from '@/lib/arrangements';

// Records that I've read a conversation ('post') or to-do ('todo') while it's
// open and the tab is visible: on opening, and again when a new message
// arrives. Viewers' reads aren't kept. Renders nothing, so a modal built
// inline can include it.
export function MarkRead({ kind, item, arr, meId }) {
  const visible = useVisible();
  const due = !!(visible && item && arr && meId && mySide(arr, meId) && needsRead(item, meId));
  const id = item?.id;
  useEffect(() => {
    // The realtime refresh brings back the new read, which clears `due`
    if (due) supa().rpc('mark_seen', { kind, item: id }).then(() => {}, () => {});
  }, [due, kind, id]);
  return null;
}

function useVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible');
  useEffect(() => {
    const on = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

// "Seen by Jordan · Dec 12, 3:04 PM", "Seen by Jordan & Sam" or "Not seen yet"
export function receiptLine(receipt) {
  if (!receipt) return null;
  const at = receipt.seen.length === 1
    ? ' · ' + new Date(receipt.seen[0].at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  return receiptText(receipt) + at;
}
