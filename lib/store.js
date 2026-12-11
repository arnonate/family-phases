'use client';
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supa } from '@/lib/supabase/client';
import { MEMBER_COLS, ARRANGEMENT_SELECT, normalizeArrangement } from './arrangements';
import { notifyPrefs, notifyDiff } from './notify';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [state, setState] = useState({ loading: true, me: null, households: [], arrangements: [], notifications: [], invites: [], dismissed: [], notify: notifyPrefs() });
  const claimed = useRef(false);

  const refresh = useCallback(async () => {
    const s = supa();
    const { data: { user } } = await s.auth.getUser();
    if (!user) { setState(v => ({ ...v, loading: false })); return; }

    if (!claimed.current) {
      claimed.current = true;
      await s.rpc('claim_invites').then(() => {}, () => {});
    }

    const [profileQ, houseQ, arrQ, notifQ, inviteQ, prefsQ] = await Promise.all([
      s.from('profiles').select('*').eq('id', user.id).single(),
      s.from('households').select(`*, ${MEMBER_COLS}`),
      s.from('arrangements').select(ARRANGEMENT_SELECT),
      s.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
      // RLS returns only invites I sent (or ones addressed to me)
      s.from('invites').select('*').eq('claimed', false).order('created_at'),
      s.from('user_prefs').select('dismissed, notify'),   // RLS: own row only
    ]);

    const arrangements = (arrQ.data || []).map(normalizeArrangement);

    setState({
      loading: false,
      me: profileQ.data,
      households: houseQ.data || [],
      arrangements,
      notifications: notifQ.data || [],
      invites: inviteQ.data || [],
      dismissed: prefsQ.data?.[0]?.dismissed || [],
      notify: notifyPrefs(prefsQ.data?.[0]?.notify),
    });
  }, []);

  // Permanently dismiss a UI element for this account (optimistic).
  const dismiss = useCallback(async key => {
    setState(v => ({ ...v, dismissed: [...new Set([...v.dismissed, key])] }));
    const s = supa();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return;
    const { data } = await s.from('user_prefs').select('dismissed').eq('user_id', user.id);
    const cur = data?.[0]?.dismissed || [];
    await s.from('user_prefs').upsert({ user_id: user.id, dismissed: [...new Set([...cur, key])] });
  }, []);

  // Save notification settings (merged prefs from lib/notify). Optimistic;
  // only the changes from the defaults are stored.
  const setNotify = useCallback(async next => {
    setState(v => ({ ...v, notify: next }));
    const s = supa();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return;
    const { error } = await s.from('user_prefs').upsert({ user_id: user.id, notify: notifyDiff(next) });
    if (error) refresh();
    return error;
  }, [refresh]);

  useEffect(() => { refresh(); }, [refresh]);

  // Realtime: refetch (debounced) when shared data changes
  useEffect(() => {
    const s = supa();
    let t;
    const bump = () => { clearTimeout(t); t = setTimeout(refresh, 400); };
    const ch = s.channel('familysync')
      .on('postgres_changes', { event: '*', schema: 'public' }, bump)
      .subscribe();
    return () => { clearTimeout(t); s.removeChannel(ch); };
  }, [refresh]);

  return <Ctx.Provider value={{ ...state, refresh, dismiss, setNotify }}>{children}</Ctx.Provider>;
}

export * from './arrangements';

export async function logActivity(arrangementId, userId, action, detail = {}) {
  await supa().from('activity_log').insert({ arrangement_id: arrangementId, user_id: userId, action, detail });
}
