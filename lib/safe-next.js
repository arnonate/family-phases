// Only same-site paths, so a crafted link can't bounce someone elsewhere
export function safeNext(next) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/dashboard';
}
