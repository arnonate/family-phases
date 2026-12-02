import { smsBody } from '@/lib/sms';
import { smsConfigured, adminClient, sendSms, DEAD_NUMBER_CODES } from '@/lib/sms-server';

export const dynamic = 'force-dynamic';

// Called by the notifications insert trigger (schema.sql, SMS) for recipients
// with a verified number. Texts the types that warrant one; the bell and
// digest still cover everything.
export async function POST(request) {
  const secret = process.env.SMS_WEBHOOK_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  if (!smsConfigured()) return Response.json({ ok: false, skipped: 'sms not configured' });

  const { record } = await request.json();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const body = smsBody(record, appUrl);
  if (!body) return Response.json({ ok: true, skipped: 'not a text type' });

  const admin = adminClient();
  const { data: num } = await admin.from('sms_numbers')
    .select('phone').eq('user_id', record.user_id).maybeSingle();
  if (!num) return Response.json({ ok: true, skipped: 'no number' });

  const res = await sendSms(num.phone, body);
  // Replied STOP or the number is unusable: stop trying until they re-verify
  if (!res.ok && DEAD_NUMBER_CODES.has(res.code)) {
    await admin.from('sms_numbers').delete().eq('user_id', record.user_id);
  }
  return Response.json({ ok: res.ok });
}
