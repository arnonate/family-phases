import { supabase } from '@/lib/supabase';

// The web app's API routes, on the deployed site.
export const APP_URL = process.env.EXPO_PUBLIC_APP_URL || 'https://family-phases.vercel.app';

// Fire-and-forget instant email for message activity, same as the web app.
// The bell and the daily digest cover any failure.
export async function emailMessage(arrangementId, title, body, kind) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  fetch(`${APP_URL}/api/notify-message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ arrangementId, title, body, kind }),
  }).catch(() => {});
}
