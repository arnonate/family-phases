import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { MEMBER_COLS, ARRANGEMENT_SELECT, normalizeArrangement } from '@shared/arrangements';

// Mobile counterpart of the web app's lib/store.js: the same query and
// normalization (shared from ../lib), loaded once a session exists.
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const EMPTY = { loading: true, me: null, households: [], arrangements: [], notifications: [], invites: [] };

export function StoreProvider({ session, children }) {
  const [state, setState] = useState(EMPTY);
  const claimed = useRef(false);
  const userId = session?.user?.id;

  const refresh = useCallback(async () => {
    if (!userId) { setState({ ...EMPTY, loading: false }); return; }
    if (!claimed.current) {
      claimed.current = true;
      await supabase.rpc('claim_invites').then(() => {}, () => {});
    }
    const [profileQ, houseQ, arrQ, notifQ, inviteQ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('households').select(`*, ${MEMBER_COLS}`),
      supabase.from('arrangements').select(ARRANGEMENT_SELECT),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
      // RLS returns only invites I sent (or ones addressed to me)
      supabase.from('invites').select('*').eq('claimed', false).order('created_at'),
    ]);
    setState({
      loading: false,
      error: profileQ.error?.message || arrQ.error?.message || null,
      me: profileQ.data,
      households: houseQ.data || [],
      arrangements: (arrQ.data || []).map(normalizeArrangement),
      notifications: notifQ.data || [],
      invites: inviteQ.data || [],
    });
  }, [userId]);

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

  return <Ctx.Provider value={{ ...state, refresh }}>{children}</Ctx.Provider>;
}
