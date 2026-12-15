// Calendar dates as local 'YYYY-MM-DD' strings, so a day never shifts with
// the time zone. Shared by the custody engine and the holiday rules.
export function ds(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function pd(s) { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); }
export function addDays(s, n) { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); }
export function diffDays(a, b) { return Math.round((pd(b) - pd(a)) / 864e5); }
