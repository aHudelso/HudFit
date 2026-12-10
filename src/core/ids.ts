/** A name turned into an ID, such as "Leg press" into "leg-press". */
export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A unique ID that sorts by creation time and can be made offline. */
export function ulid(now = Date.now()): string {
  let time = '';
  for (let i = 0, t = now; i < 10; i++, t = Math.floor(t / 32)) time = ALPHABET[t % 32] + time;
  const random = crypto.getRandomValues(new Uint8Array(16));
  return time + Array.from(random, (b) => ALPHABET[b % 32]).join('');
}
