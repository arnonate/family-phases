import { timingSafeEqual } from 'node:crypto';
import { OPT_IN_TEXT } from '@/lib/sms';
import { adminClient, currentUser, sendSms, codeHash } from '@/lib/sms-server';

export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 5;

// Confirms the code from /api/sms/number and turns texts on for that number.
export async function POST(request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: 'Not signed in' }, { status: 401 });
  const { code } = await request.json().catch(() => ({}));

  const admin = adminClient();
  const { data: ver } = await admin.from('sms_verifications')
    .select('*').eq('user_id', user.id).maybeSingle();
  if (!ver || new Date(ver.expires_at) <= new Date()) {
    return Response.json({ ok: false, error: 'That code expired. Send a new one.' }, { status: 400 });
  }
  if (ver.attempts >= MAX_ATTEMPTS) {
    return Response.json({ ok: false, error: 'Too many tries. Send a new code.' }, { status: 429 });
  }

  const given = Buffer.from(codeHash(user.id, String(code || '').replace(/\D/g, '')), 'hex');
  if (!timingSafeEqual(given, Buffer.from(ver.code_hash, 'hex'))) {
    await admin.from('sms_verifications').update({ attempts: ver.attempts + 1 }).eq('user_id', user.id);
    return Response.json({ ok: false, error: 'That code isn’t right.' }, { status: 400 });
  }

  const { error } = await admin.from('sms_numbers').upsert({
    user_id: user.id, phone: ver.phone, verified_at: new Date().toISOString(),
  });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  await admin.from('sms_verifications').delete().eq('user_id', user.id);
  await sendSms(ver.phone, OPT_IN_TEXT);
  return Response.json({ ok: true, phone: ver.phone });
}
