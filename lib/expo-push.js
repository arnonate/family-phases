// Sends pushes through Expo's push service (which relays to Apple and Google)
// and reports which tokens are dead so the caller can delete them.
// https://docs.expo.dev/push-notifications/sending-notifications/

const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100; // Expo's per-request limit

// The Expo message for one token, from a pushPayload() result plus routing
// data the app uses when the notification is tapped.
export function expoMessage(token, payload, data, badge) {
  return {
    to: token,
    title: payload.title,
    body: payload.body,
    sound: 'default',
    data,
    // Same source (e.g. one conversation) replaces rather than stacks, like the web's tag
    collapseId: payload.tag,
    ...(badge != null ? { badge } : {}),
  };
}

// Returns { sent, dead } where dead lists tokens Expo says are no longer
// registered. Throws only on a network failure; a rejected batch counts as
// nothing sent.
export async function sendExpoPush(messages, fetchImpl = fetch) {
  let sent = 0;
  const dead = [];
  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    const res = await fetchImpl(SEND_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(batch),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(json?.data)) {
      console.error('expo push failed:', res.status, json?.errors || json);
      continue;
    }
    // Tickets come back in the same order as the messages
    json.data.forEach((ticket, j) => {
      if (ticket.status === 'ok') sent++;
      else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(batch[j].to);
      else console.error('expo push ticket error:', ticket.message);
    });
  }
  return { sent, dead };
}
