import { notifHref } from '@/lib/notify';

// Pure helpers for the texting layer, shared by the API routes, the
// Settings card, and tests.

// US numbers only for now. Returns E.164 (+15551234567) or null.
export function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits[0] === '1') return `+${digits}`;
  return null;
}

// +15551234567 -> (555) 123-4567
export function formatPhone(e164) {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164 || '');
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164 || '';
}

// Which notification types also go out as a text. Everything else stays in
// the bell and the daily digest.
const SMS_TYPES = new Set([
  'post', 'post_comment',
  'deviation_proposed', 'deviation_accepted', 'deviation_declined',
]);

const MAX_MESSAGE = 280;

// The text for a notifications row, or null when it shouldn't text
// (pre-read rows are the actor's own copy).
export function smsBody(n, appUrl) {
  if (!n || n.read || !SMS_TYPES.has(n.type)) return null;
  const msg = n.message.length > MAX_MESSAGE ? n.message.slice(0, MAX_MESSAGE - 1) + '…' : n.message;
  return `Family Phases: ${msg}${appUrl ? `\n${appUrl}${notifHref(n.type)}` : ''}`;
}

export const OPT_IN_TEXT =
  'Family Phases: texts are on. You’ll get one when there’s a new message or a schedule change. Msg & data rates may apply. Reply STOP to opt out.';
