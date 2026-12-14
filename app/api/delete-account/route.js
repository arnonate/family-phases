import { createClient } from '@supabase/supabase-js';
import { routeClient } from '@/lib/supabase/route';

export const dynamic = 'force-dynamic';

// Deletes the caller's account (Settings → Delete account in the app).
// delete_account() in schema.sql (ACCOUNT DELETION) clears their data and
// returns the storage objects of arrangements nobody else had joined; those
// go next, then the sign-in itself. Calling it again after a failure is
// safe: the data step does nothing new the second time.
export async function POST(request) {
  const { user } = await routeClient(request);
  if (!user) return Response.json({ ok: false, error: 'Not signed in' }, { status: 401 });

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false },
      global: { fetch: (url, opts) => fetch(url, { ...opts, cache: 'no-store' }) },
    }
  );

  const { data: paths, error } = await admin.rpc('delete_account', { uid: user.id });
  if (error) return fail('delete_account', error);

  for (const bucket of ['files', 'receipts']) {
    const list = paths?.[bucket] || [];
    // Storage takes at most 1,000 paths per call
    for (let i = 0; i < list.length; i += 1000) {
      // Their rows are already gone, so nobody can reach a leftover object;
      // log it rather than leave the account half deleted.
      const { error: e } = await admin.storage.from(bucket).remove(list.slice(i, i + 1000));
      if (e) console.error(`delete-account remove ${bucket}:`, e.message);
    }
  }

  const { error: authError } = await admin.auth.admin.deleteUser(user.id);
  if (authError) return fail('deleteUser', authError);
  return Response.json({ ok: true });
}

function fail(step, error) {
  console.error(`delete-account ${step}:`, error.message);
  return Response.json({ ok: false, error: "Couldn't delete the account. Please try again." }, { status: 500 });
}
