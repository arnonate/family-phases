import { createClient } from '@supabase/supabase-js';
import { pushPayload } from '@/lib/notify';
import { expoMessage, sendExpoPush } from '@/lib/expo-push';

export const dynamic = 'force-dynamic';

// Called by the notifications insert trigger (schema.sql, PUSH WEBHOOK
// (mobile app)). Pushes it to each of the recipient's phones if its
// category has push on for them (lib/notify.js); the bell covers the rest.
export async function POST(request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const { record } = await request.json();
  if (!pushPayload(record)) return Response.json({ ok: true, skipped: 'not a push type' });

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false },
      // Next caches GET fetches in route handlers; live data must bypass it
      global: { fetch: (url, opts) => fetch(url, { ...opts, cache: 'no-store' }) },
    }
  );
  const [{ data: tokens }, { count: unread }, { data: prefs }] = await Promise.all([
    admin.from('push_tokens').select('token').eq('user_id', record.user_id),
    admin.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', record.user_id).eq('read', false),
    admin.from('user_prefs').select('notify').eq('user_id', record.user_id).maybeSingle(),
  ]);
  // The recipient may have turned this category's push off in Settings
  const payload = pushPayload(record, prefs?.notify);
  if (!payload) return Response.json({ ok: true, skipped: 'turned off' });
  if (!tokens?.length) return Response.json({ ok: true, sent: 0 });

  // The app opens the right screen from `type` and marks `id` read on tap
  const data = { id: record.id, type: record.type };
  const messages = tokens.map(t => expoMessage(t.token, payload, data, unread ?? undefined));
  const { sent, dead } = await sendExpoPush(messages);
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
  return Response.json({ ok: true, sent, removed: dead.length });
}
