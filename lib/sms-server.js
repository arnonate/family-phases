import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';

// Server-only: Twilio credentials and the service-role key.

export const smsConfigured = () => !!(
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

// Next caches GET fetches in route handlers; live data must bypass it
const noStore = { fetch: (url, opts) => fetch(url, { ...opts, cache: 'no-store' }) };

export function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false }, global: noStore },
  );
}

// The signed-in user from the request cookies, or null.
export async function currentUser() {
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} }, global: noStore },
  );
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// Verification codes are stored hashed, salted with the user id.
export const codeHash = (userId, code) =>
  createHash('sha256').update(`${userId}:${code}`).digest('hex');

// Twilio error codes that mean this number will never accept our texts:
// 21610 replied STOP, 21211/21614 invalid or not a mobile number.
export const DEAD_NUMBER_CODES = new Set([21610, 21211, 21614]);

// Sends one text. TWILIO_FROM is a phone number or a Messaging Service SID.
// Returns { ok, code } where code is Twilio's error code on failure.
export async function sendSms(to, body) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const from = process.env.TWILIO_FROM;
  const form = new URLSearchParams({ To: to, Body: body });
  form.set(from.startsWith('MG') ? 'MessagingServiceSid' : 'From', from);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form,
    cache: 'no-store',
  });
  if (res.ok) return { ok: true };
  const err = await res.json().catch(() => ({}));
  console.error('sms failed:', res.status, err.code, err.message);
  return { ok: false, code: err.code, message: err.message };
}
