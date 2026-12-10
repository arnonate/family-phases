import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

// Next caches GET fetches in route handlers; live data must bypass it.
const noStore = (url, opts) => fetch(url, { ...opts, cache: 'no-store' });

// Supabase client acting as the caller of an API route, plus that user.
// The web app authenticates with session cookies; the mobile app sends its
// access token as `Authorization: Bearer <token>`. Either way RLS applies.
export async function routeClient(request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (token) {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` }, fetch: noStore },
    });
    const { data: { user } } = await supabase.auth.getUser(token);
    return { supabase, user };
  }

  const cookieStore = cookies();
  const supabase = createServerClient(url, key, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
    global: { fetch: noStore },
  });
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}
