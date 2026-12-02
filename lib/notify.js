// Shared by the bell (Shell), the SMS sender (/api/sms), and tests.

// Where a notification points, by its type prefix (parent routes are enough).
const NOTIF_ROUTES = [
  ['expense', '/expenses'],
  ['support', '/expenses'],
  ['deviation', '/calendar'],
  ['day_comment', '/calendar'],
  ['todo', '/todos'],
  ['post', '/messages'],
  ['file', '/files'],
];
export const notifHref = type =>
  NOTIF_ROUTES.find(([prefix]) => (type || '').startsWith(prefix))?.[1] || '/dashboard';
