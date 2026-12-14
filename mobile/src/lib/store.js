import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { MEMBER_COLS, ARRANGEMENT_SELECT, normalizeArrangement } from '@shared/arrangements';
import { notifyDiff, notifyPrefs } from '@shared/notify';

// Mobile counterpart of the web app's lib/store.js: the same query and
// normalization (shared from ../lib), loaded once a session exists.
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const EMPTY = { loading: true, me: null, households: [], arrangements: [], notifications: [], invites: [], dismissed: [], notify: notifyPrefs() };
const SIGNED_OUT = { ...EMPTY, loading: false };

export function StoreProvider({ session, children }) {
  const [state, setState] = useState(EMPTY);
  const claimed = useRef(false);
  const userId = session?.user?.id;

  const refresh = useCallback(async () => {
    if (!userId) return;
    if (!claimed.current) {
      claimed.current = true;
      await supabase.rpc('claim_invites').then(() => {}, () => {});
    }
    const [profileQ, houseQ, arrQ, notifQ, inviteQ, prefsQ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('households').select(`*, ${MEMBER_COLS}`),
      supabase.from('arrangements').select(ARRANGEMENT_SELECT),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
      // RLS returns only invites I sent (or ones addressed to me)
      supabase.from('invites').select('*').eq('claimed', false).order('created_at'),
      supabase.from('user_prefs').select('dismissed, notify').eq('user_id', userId).maybeSingle(),
    ]);
    setState({
      for: userId,
      loading: false,
      error: profileQ.error?.message || arrQ.error?.message || null,
      me: profileQ.data,
      households: houseQ.data || [],
      arrangements: (arrQ.data || []).map(normalizeArrangement),
      notifications: notifQ.data || [],
      invites: inviteQ.data || [],
      dismissed: prefsQ.data?.dismissed || [],
      notify: notifyPrefs(prefsQ.data?.notify),
    });
  }, [userId]);

  // Save notification settings (merged prefs from lib/notify). Optimistic;
  // only the changes from the defaults are stored. Returns any error.
  const setNotify = useCallback(async next => {
    if (!userId) return null;
    setState(v => ({ ...v, notify: next }));
    const { error } = await supabase.from('user_prefs').upsert({ user_id: userId, notify: notifyDiff(next) });
    if (error) refresh();
    return error;
  }, [userId, refresh]);

  // Hide a card for good on this account, every device (optimistic). Merges
  // with what's stored so another phone's dismissals aren't lost.
  const dismiss = useCallback(async key => {
    if (!userId) return;
    setState(v => ({ ...v, dismissed: [...new Set([...v.dismissed, key])] }));
    const { data } = await supabase.from('user_prefs').select('dismissed').eq('user_id', userId).maybeSingle();
    await supabase.from('user_prefs').upsert({ user_id: userId, dismissed: [...new Set([...(data?.dismissed || []), key])] });
  }, [userId]);

  // refresh only sets state once its queries return, which the rule can't see
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  // Realtime: refetch (debounced) when shared data changes
  useEffect(() => {
    if (!userId) return;
    let t;
    const bump = () => { clearTimeout(t); t = setTimeout(refresh, 400); };
    const ch = supabase.channel('familysync')
      .on('postgres_changes', { event: '*', schema: 'public' }, bump)
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(ch); };
  }, [userId, refresh]);

  // Signed out there's nothing to load. Data loaded for someone else counts
  // as still loading, so a new sign-in never sees an empty family.
  const current = !userId ? SIGNED_OUT : state.for === userId ? state : EMPTY;
  return <Ctx.Provider value={{ ...current, refresh, dismiss, setNotify }}>{children}</Ctx.Provider>;
}
