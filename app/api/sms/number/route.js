import { randomInt } from 'node:crypto';
import { normalizePhone } from '@/lib/sms';
import { smsConfigured, adminClient, currentUser, sendSms, codeHash } from '@/lib/sms-server';

export const dynamic = 'force-dynamic';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_AFTER_MS = 30 * 1000;

// Settings card status: is texting available, which number is on, and
// whether a code is waiting to be confirmed.
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: 'Not signed in' }, { status: 401 });
  if (!smsConfigured()) return Response.json({ ok: true, configured: false });
  const admin = adminClient();
  const [{ data: num }, { data: ver }] = await Promise.all([
    admin.from('sms_numbers').select('phone').eq('user_id', user.id).maybeSingle(),
    admin.from('sms_verifications').select('phone, expires_at').eq('user_id', user.id).maybeSingle(),
  ]);
  const pending = ver && new Date(ver.expires_at) > new Date() ? ver.phone : null;
  return Response.json({ ok: true, configured: true, phone: num?.phone || null, pending });
}

// Texts a 6-digit code to the number being added.
export async function POST(request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: 'Not signed in' }, { status: 401 });
  if (!smsConfigured()) return Response.json({ ok: false, error: 'Texting isn’t set up on the server.' }, { status: 503 });

  const { phone: raw } = await request.json().catch(() => ({}));
  const phone = normalizePhone(raw);
  if (!phone) return Response.json({ ok: false, error: 'Enter a 10-digit US mobile number.' }, { status: 400 });

  const admin = adminClient();
  const { data: prev } = await admin.from('sms_verifications')
    .select('sent_at').eq('user_id', user.id).maybeSingle();
  if (prev && Date.now() - new Date(prev.sent_at).getTime() < RESEND_AFTER_MS) {
    return Response.json({ ok: false, error: 'A code was just sent. Wait a few seconds and try again.' }, { status: 429 });
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const now = new Date();
  const { error } = await admin.from('sms_verifications').upsert({
    user_id: user.id, phone, code_hash: codeHash(user.id, code), attempts: 0,
    sent_at: now.toISOString(), expires_at: new Date(now.getTime() + CODE_TTL_MS).toISOString(),
  });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  const sent = await sendSms(phone, `Your Family Phases code is ${code}. It expires in 10 minutes.`);
  if (!sent.ok) {
    await admin.from('sms_verifications').delete().eq('user_id', user.id);
    return Response.json({ ok: false, error: 'Couldn’t text that number. Check it and try again.' }, { status: 400 });
  }
  return Response.json({ ok: true, pending: phone });
}

// Turns texts off and cancels any pending code. With ?only=pending, cancels
// just the code and leaves a verified number on.
export async function DELETE(request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: 'Not signed in' }, { status: 401 });
  const admin = adminClient();
  const pendingOnly = new URL(request.url).searchParams.get('only') === 'pending';
  await Promise.all([
    !pendingOnly && admin.from('sms_numbers').delete().eq('user_id', user.id),
    admin.from('sms_verifications').delete().eq('user_id', user.id),
  ]);
  return Response.json({ ok: true });
}
