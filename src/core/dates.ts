const two = (n: number) => String(n).padStart(2, '0');

/** The local calendar date, as YYYY-MM-DD. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Local time with its UTC offset, such as 2030-01-15T18:30:00-05:00. */
export function localIso(d = new Date(), offsetMinutes = -d.getTimezoneOffset()): string {
  const shifted = new Date(d.getTime() + offsetMinutes * 60_000).toISOString().slice(0, 19);
  const abs = Math.abs(offsetMinutes);
  return `${shifted}${offsetMinutes < 0 ? '-' : '+'}${two(Math.floor(abs / 60))}:${two(abs % 60)}`;
}

export function ago(iso: string, now = Date.now()): string {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} hr ago`;
  const days = Math.floor(min / 1440);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Whole days from today until a YYYY-MM-DD date. Negative if it has passed. */
export function daysUntil(date: string, today = localDate()): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
}

/** "18:30" the way this phone writes times, such as 6:30 PM. */
export function timeText(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
