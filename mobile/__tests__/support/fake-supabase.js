// A small stand-in for the Supabase client: enough for StoreProvider and the
// screens to run against fixture data. Every write is recorded in `writes`
// so tests can check what a screen saved, and every RPC call in `rpcs`.
export function makeFakeSupabase(fx) {
  const writes = [];
  const rpcs = [];
  const rows = {
    profiles: single => (single ? fx.me : [fx.me]),
    households: () => fx.households,
    arrangements: () => fx.arrangements,
    notifications: () => fx.notifications || [],
    invites: () => [],
    user_prefs: () => null,
  };

  function from(table) {
    let write = null;
    let single = false;
    const record = (op, values) => { write = { table, op, values, filters: {} }; writes.push(write); return b; };
    const b = {
      select: () => b, order: () => b, limit: () => b, in: () => b,
      eq: (col, val) => { if (write) write.filters[col] = val; return b; },
      single: () => { single = true; return b; },
      maybeSingle: () => { single = true; return b; },
      insert: v => record('insert', v),
      update: v => record('update', v),
      upsert: v => record('upsert', v),
      delete: () => record('delete'),
      then(resolve, reject) {
        const data = write ? (single ? { id: 'new-id' } : null) : rows[table]?.(single) ?? [];
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      },
    };
    return b;
  }

  return {
    writes,
    rpcs,
    from,
    rpc: async (fn, args) => { rpcs.push({ fn, args }); return { data: null, error: null }; },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel() {},
    auth: {
      signOut: jest.fn(async () => ({})),
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      signInWithOtp: jest.fn(async () => ({ error: null })),
      verifyOtp: jest.fn(async () => ({ error: null })),
      signInWithPassword: jest.fn(async () => ({ error: null })),
    },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'https://example.com/f' }, error: null }) }) },
  };
}
