// Reads and rewrites Garmin activity files (.FIT), written from the published FIT protocol.
// Used to put HudFit's exercises, reps and weights into the sets a watch recorded, keeping everything else.

/** FIT's own CRC-16. */
const CRC = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
export function fitCrc(bytes: Uint8Array, crc = 0): number {
  for (const b of bytes) {
    let t = CRC[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ t ^ CRC[b & 0xf];
    t = CRC[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ t ^ CRC[(b >> 4) & 0xf];
  }
  return crc;
}

export class FitError extends Error {}

/** A field in a definition: its number, size in bytes and base type. */
export interface FieldDef { num: number; size: number; base: number }
export interface Definition { local: number; global: number; bigEndian: boolean; fields: FieldDef[]; devSize: number; devBytes: Uint8Array }
export interface Message { def: Definition; bytes: Uint8Array; header: number }
export type FitRecord = { kind: 'def'; def: Definition } | { kind: 'data'; msg: Message };

// Base types: the low 5 bits are the type, and each has an "invalid" value meaning "no value".
const SIZE: Record<number, number> = { 0x00: 1, 0x01: 1, 0x02: 1, 0x83: 2, 0x84: 2, 0x85: 4, 0x86: 4, 0x07: 1, 0x88: 4, 0x89: 8, 0x0a: 1, 0x8b: 2, 0x8c: 4, 0x0d: 1, 0x8e: 8, 0x8f: 8, 0x90: 8 };
const INVALID: Record<number, number> = { 0x00: 0xff, 0x01: 0x7f, 0x02: 0xff, 0x83: 0x7fff, 0x84: 0xffff, 0x85: 0x7fffffff, 0x86: 0xffffffff, 0x07: 0, 0x88: 0xffffffff, 0x0a: 0, 0x8b: 0, 0x8c: 0, 0x0d: 0xff };

export const BASE = { enum: 0x00, uint8: 0x02, uint16: 0x84, sint32: 0x85, uint32: 0x86, string: 0x07 } as const;

/** Fills `bytes` with a base type's "no value". */
function blank(bytes: Uint8Array, base: number, bigEndian: boolean) {
  const size = SIZE[base] ?? 1;
  const invalid = INVALID[base];
  if (invalid === undefined) return bytes.fill(0xff);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 0; at + size <= bytes.length; at += size) {
    if (size === 1) view.setUint8(at, invalid);
    else if (size === 2) view.setUint16(at, invalid, !bigEndian);
    else if (size === 4) view.setUint32(at, invalid, !bigEndian);
    else bytes.fill(0xff, at, at + size);
  }
  return bytes;
}

export interface FitFile { headerSize: number; protocol: number; profile: number; records: FitRecord[]; rest: Uint8Array }

export function readFit(input: Uint8Array): FitFile {
  const headerSize = input[0];
  if (input.length < 14 || (headerSize !== 12 && headerSize !== 14) || String.fromCharCode(...input.subarray(8, 12)) !== '.FIT') throw new FitError("This isn't a FIT file.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const dataSize = view.getUint32(4, true);
  const end = headerSize + dataSize;
  if (end + 2 > input.length) throw new FitError('The FIT file is cut short.');
  if (fitCrc(input.subarray(0, end + 2)) !== 0) throw new FitError("The FIT file's checksum is wrong.");

  const defs = new Map<number, Definition>();
  const records: FitRecord[] = [];
  let at = headerSize;
  while (at < end) {
    const header = input[at++];
    if (header & 0x80) {
      // A compressed timestamp header: a data message for local types 0 to 3.
      const def = defs.get((header >> 5) & 0x3);
      if (!def) throw new FitError('The FIT file uses a message before defining it.');
      const size = def.fields.reduce((n, f) => n + f.size, 0) + def.devSize;
      records.push({ kind: 'data', msg: { def, header, bytes: input.slice(at, at + size) } });
      at += size;
    } else if (header & 0x40) {
      const bigEndian = input[at + 1] === 1;
      const global = bigEndian ? view.getUint16(at + 2, false) : view.getUint16(at + 2, true);
      const count = input[at + 4];
      at += 5;
      const fields: FieldDef[] = [];
      for (let i = 0; i < count; i++, at += 3) fields.push({ num: input[at], size: input[at + 1], base: input[at + 2] });
      let devSize = 0, devBytes = new Uint8Array(0);
      if (header & 0x20) {
        const n = input[at];
        devBytes = input.slice(at, at + 1 + n * 3);
        for (let i = 0; i < n; i++) devSize += input[at + 2 + i * 3];
        at += 1 + n * 3;
      }
      const def: Definition = { local: header & 0xf, global, bigEndian, fields, devSize, devBytes };
      defs.set(def.local, def);
      records.push({ kind: 'def', def });
    } else {
      const def = defs.get(header & 0xf);
      if (!def) throw new FitError('The FIT file uses a message before defining it.');
      const size = def.fields.reduce((n, f) => n + f.size, 0) + def.devSize;
      records.push({ kind: 'data', msg: { def, header, bytes: input.slice(at, at + size) } });
      at += size;
    }
    if (at > end) throw new FitError('The FIT file is cut short.');
  }
  return { headerSize, protocol: input[1], profile: view.getUint16(2, true), records, rest: input.slice(end + 2) };
}

export function writeFit(file: FitFile): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const r of file.records) {
    if (r.kind === 'def') {
      const d = r.def;
      const head = new Uint8Array(6 + d.fields.length * 3);
      head[0] = 0x40 | (d.devBytes.length ? 0x20 : 0) | d.local;
      head[2] = d.bigEndian ? 1 : 0;
      new DataView(head.buffer).setUint16(3, d.global, !d.bigEndian);
      head[5] = d.fields.length;
      d.fields.forEach((f, i) => head.set([f.num, f.size, f.base], 6 + i * 3));
      parts.push(head, d.devBytes);
    } else {
      parts.push(Uint8Array.of(r.msg.header), r.msg.bytes);
    }
  }
  const dataSize = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(14 + dataSize + 2 + file.rest.length);
  const view = new DataView(out.buffer);
  out[0] = 14; out[1] = file.protocol;
  view.setUint16(2, file.profile, true);
  view.setUint32(4, dataSize, true);
  out.set([0x2e, 0x46, 0x49, 0x54], 8);
  view.setUint16(12, fitCrc(out.subarray(0, 12)), true);
  let at = 14;
  for (const p of parts) { out.set(p, at); at += p.length; }
  view.setUint16(at, fitCrc(out.subarray(0, at)), true);
  out.set(file.rest, at + 2);
  return out;
}

// --- Reading and changing fields ---

function where(def: Definition, num: number): { at: number; field: FieldDef } | null {
  let at = 0;
  for (const field of def.fields) {
    if (field.num === num) return { at, field };
    at += field.size;
  }
  return null;
}

/** The first value of a number field, or null if it's missing or has no value. */
export function getNumber(msg: Message, num: number): number | null {
  const w = where(msg.def, num);
  if (!w) return null;
  const size = SIZE[w.field.base];
  if (!size || size > 4 || size > w.field.size) return null;
  const view = new DataView(msg.bytes.buffer, msg.bytes.byteOffset + w.at, size);
  const le = !msg.def.bigEndian;
  const signed = [0x01, 0x83, 0x85].includes(w.field.base);
  const v = size === 1 ? (signed ? view.getInt8(0) : view.getUint8(0))
    : size === 2 ? (signed ? view.getInt16(0, le) : view.getUint16(0, le))
    : signed ? view.getInt32(0, le) : view.getUint32(0, le);
  const invalid = INVALID[w.field.base];
  return v === invalid || (signed && v === (invalid | 0)) ? null : v;
}

export function getString(msg: Message, num: number): string | null {
  const w = where(msg.def, num);
  if (!w) return null;
  const raw = msg.bytes.subarray(w.at, w.at + w.field.size);
  const text = new TextDecoder().decode(raw.subarray(0, raw.indexOf(0) < 0 ? raw.length : raw.indexOf(0)));
  return text || null;
}

/** Sets a field's first value, and clears the rest of an array. Returns false if the message has no such field. */
export function setNumber(msg: Message, num: number, value: number | null): boolean {
  const w = where(msg.def, num);
  if (!w) return false;
  const slot = msg.bytes.subarray(w.at, w.at + w.field.size);
  blank(slot, w.field.base, msg.def.bigEndian);
  const size = SIZE[w.field.base];
  if (value === null || !size || size > 4) return true;
  const view = new DataView(slot.buffer, slot.byteOffset, size);
  const le = !msg.def.bigEndian;
  if (size === 1) view.setUint8(0, value & 0xff);
  else if (size === 2) view.setUint16(0, value & 0xffff, le);
  else view.setUint32(0, value >>> 0, le);
  return true;
}

export function setString(msg: Message, num: number, text: string): boolean {
  const w = where(msg.def, num);
  if (!w) return false;
  const slot = msg.bytes.subarray(w.at, w.at + w.field.size).fill(0);
  let bytes = new TextEncoder().encode(text);
  // Leave room for the closing zero, and don't cut a character in half.
  while (bytes.length > w.field.size - 1) bytes = new TextEncoder().encode((text = text.slice(0, -1)));
  slot.set(bytes);
  return true;
}

/**
 * Adds fields that a kind of message is missing, so they can be filled in.
 * Messages already in the file get them with no value.
 */
export function addFields(file: FitFile, global: number, wanted: FieldDef[]): void {
  const grown = new Map<Definition, Definition>();
  for (const r of file.records) {
    if (r.kind === 'def' && r.def.global === global) {
      const missing = wanted.filter((f) => !r.def.fields.some((x) => x.num === f.num));
      if (!missing.length) continue;
      const def: Definition = { ...r.def, fields: [...r.def.fields, ...missing] };
      grown.set(r.def, def);
      r.def = def;
    } else if (r.kind === 'data' && grown.has(r.msg.def)) {
      const old = r.msg.def, def = grown.get(old)!;
      const fixed = old.fields.reduce((n, f) => n + f.size, 0);
      const extra = def.fields.slice(old.fields.length);
      const bytes = new Uint8Array(r.msg.bytes.length + extra.reduce((n, f) => n + f.size, 0));
      bytes.set(r.msg.bytes.subarray(0, fixed));
      let at = fixed;
      for (const f of extra) { blank(bytes.subarray(at, at + f.size), f.base, def.bigEndian); at += f.size; }
      // Developer fields come last.
      bytes.set(r.msg.bytes.subarray(fixed), at);
      r.msg = { ...r.msg, def, bytes };
    }
  }
}

/** Data messages of one kind, in file order. */
export const messages = (file: FitFile, global: number) =>
  file.records.flatMap((r) => (r.kind === 'data' && r.msg.def.global === global ? [r.msg] : []));

/** Adds a new message after the first message of kind `after`, and restores whatever used its local number. */
export function insertMessage(file: FitFile, after: number, global: number, fields: FieldDef[], fill: (msg: Message) => void): void {
  const index = file.records.findIndex((r) => r.kind === 'data' && r.msg.def.global === after);
  const local = 15;
  const def: Definition = { local, global, bigEndian: false, fields, devSize: 0, devBytes: new Uint8Array(0) };
  const msg: Message = { def, header: local, bytes: new Uint8Array(fields.reduce((n, f) => n + f.size, 0)) };
  let at = 0;
  for (const f of fields) { blank(msg.bytes.subarray(at, at + f.size), f.base, false); at += f.size; }
  fill(msg);
  const before = file.records.slice(0, index + 1).findLast((r) => r.kind === 'def' && r.def.local === local);
  const added: FitRecord[] = [{ kind: 'def', def }, { kind: 'data', msg }];
  if (before) added.push(before);
  file.records.splice(index + 1, 0, ...added);
}

// --- Garmin's message and field numbers ---

export const MSG = { fileId: 0, sport: 12, session: 18, lap: 19, record: 20, event: 21, workout: 26, location: 29, gpsMetadata: 160, set: 225 } as const;

/** Fields that hold a location. They're cleared, so no GPS position leaves the data repo. */
const POSITIONS: Record<number, number[]> = {
  [MSG.record]: [0, 1],
  [MSG.session]: [3, 4, 29, 30, 31, 32, 38, 39],
  [MSG.lap]: [3, 4, 5, 6, 27, 28, 29, 30],
  [MSG.location]: [1, 2],
  [MSG.gpsMetadata]: [1, 2],
};
export function clearPositions(file: FitFile): number {
  let cleared = 0;
  for (const r of file.records) {
    if (r.kind !== 'data') continue;
    for (const n of POSITIONS[r.msg.def.global] ?? []) if (getNumber(r.msg, n) !== null && setNumber(r.msg, n, null)) cleared++;
  }
  return cleared;
}

/** Garmin's exercise categories, by FIT's number. */
export const CATEGORIES = {
  bench_press: 0, calf_raise: 1, cardio: 2, carry: 3, chop: 4, core: 5, crunch: 6, curl: 7, deadlift: 8, flye: 9,
  hip_raise: 10, hip_stability: 11, hip_swing: 12, hyperextension: 13, lateral_raise: 14, leg_curl: 15, leg_raise: 16,
  lunge: 17, olympic_lift: 18, plank: 19, plyo: 20, pull_up: 21, push_up: 22, row: 23, shoulder_press: 24,
  shoulder_stability: 25, shrug: 26, sit_up: 27, squat: 28, total_body: 29, triceps_extension: 30, warm_up: 31,
  run: 32, bike: 33, banded_exercises: 37, battle_rope: 38, elliptical: 39, floor_climb: 40, indoor_bike: 41,
  indoor_row: 42, ladder: 43, sandbag: 44, sled: 45, sledge_hammer: 46, stair_stepper: 47, suspension: 49, tire: 50,
  unknown: 65534,
} as const;
export type Category = keyof typeof CATEGORIES;

/** A best guess from the exercise's name, for exercises the library hasn't given a category. */
const GUESSES: [RegExp, Category][] = [
  [/leg curl|hamstring curl|nordic/, 'leg_curl'],
  [/triceps|tricep|pushdown|push-down|skull|\bdips?\b/, 'triceps_extension'],
  [/curl/, 'curl'],
  [/deadlift|rdl|good morning/, 'deadlift'],
  [/hip thrust|glute bridge|hip raise/, 'hip_raise'],
  [/lunge|split squat|step-up|step up/, 'lunge'],
  [/squat|leg press|hack/, 'squat'],
  [/bench|chest press|floor press/, 'bench_press'],
  [/fly|flye|pec deck/, 'flye'],
  [/push-up|push up|pushup/, 'push_up'],
  [/overhead press|shoulder press|military|arnold|ohp/, 'shoulder_press'],
  [/lateral raise|side raise|rear delt|reverse fly|front raise/, 'lateral_raise'],
  [/pull-up|pull up|pullup|\bchin|pulldown|pull-down/, 'pull_up'],
  [/\brows?\b|\browing\b|face pull/, 'row'],
  [/shrug/, 'shrug'],
  [/calf/, 'calf_raise'],
  [/plank/, 'plank'],
  [/crunch/, 'crunch'],
  [/sit-up|sit up|situp/, 'sit_up'],
  [/leg raise|knee raise/, 'leg_raise'],
  [/back extension|hyperextension/, 'hyperextension'],
  [/carry|farmer/, 'carry'],
  [/clean|snatch|jerk/, 'olympic_lift'],
  [/swing/, 'hip_swing'],
  [/chop|woodchop/, 'chop'],
];
export function guessCategory(name: string): Category {
  const n = name.toLowerCase();
  return GUESSES.find(([re]) => re.test(n))?.[1] ?? 'unknown';
}

export interface FitSet { exercise: string; category: Category; reps: number; weightLb: number }
export interface MergeResult { bytes: Uint8Array; watchSets: number; hudfitSets: number; filled: number; positionsCleared: number }

const LB = 0.45359237;

/**
 * Fills the watch's sets with HudFit's, in order, renames the activity, and clears any GPS positions.
 * Rest periods the watch recorded stay as they are.
 */
export function mergeSets(input: Uint8Array, sets: FitSet[], name: string): MergeResult {
  const file = readFit(input);
  addFields(file, MSG.set, [
    { num: 3, size: 2, base: BASE.uint16 }, { num: 4, size: 2, base: BASE.uint16 }, { num: 7, size: 2, base: BASE.uint16 },
    { num: 8, size: 2, base: BASE.uint16 }, { num: 9, size: 2, base: BASE.uint16 },
  ]);
  const active = messages(file, MSG.set).filter((m) => getNumber(m, 5) === 1);
  const filled = Math.min(active.length, sets.length);
  for (let i = 0; i < filled; i++) {
    const m = active[i], s = sets[i];
    setNumber(m, 3, Math.max(0, Math.round(s.reps)));
    setNumber(m, 4, Math.min(0xfffe, Math.round(s.weightLb * LB * 16)));
    setNumber(m, 7, CATEGORIES[s.category]);
    setNumber(m, 8, null);
    setNumber(m, 9, 2); // show it in pounds
  }

  // The name: Garmin Connect takes it from the workout, if there is one.
  const workouts = messages(file, MSG.workout);
  if (workouts.length) {
    addFields(file, MSG.workout, [{ num: 8, size: 32, base: BASE.string }]);
    for (const w of messages(file, MSG.workout)) setString(w, 8, name);
  } else {
    insertMessage(file, MSG.fileId, MSG.workout, [
      { num: 4, size: 1, base: BASE.enum }, { num: 11, size: 1, base: BASE.enum }, { num: 8, size: 32, base: BASE.string },
    ], (m) => { setNumber(m, 4, 10); setNumber(m, 11, 20); setString(m, 8, name); });
  }
  for (const s of messages(file, MSG.sport)) setString(s, 3, name);

  const positionsCleared = clearPositions(file);
  return { bytes: writeFit(file), watchSets: active.length, hudfitSets: sets.length, filled, positionsCleared };
}

/** What's in a ZIP that couldn't be read, without its contents: entry names, sizes and compression methods. */
export class ZipError extends FitError {
  readonly structure: string;
  constructor(message: string, structure: string) {
    super(`${message} (${structure || 'no entries found'})`);
    this.structure = structure;
  }
}

interface ZipEntry { name: string; method: number; size: number; packed: number; offset: number }

/** Reads a ZIP's central directory, which has the right sizes even when the entries were written as a stream. */
function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 0xffff); at--) {
    if (view.getUint32(at, true) === 0x06054b50) { end = at; break; }
  }
  const entries: ZipEntry[] = [];
  if (end >= 0) {
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    for (let i = 0; i < count && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014b50; i++) {
      const nameLength = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true);
      entries.push({
        name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)), method: view.getUint16(at + 10, true),
        packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), offset: view.getUint32(at + 42, true),
      });
      at += 46 + nameLength + extra + comment;
    }
  }
  if (entries.length) return entries;
  // No directory, perhaps cut short: walk the entries from the start instead.
  for (let at = 0; at + 30 <= bytes.length && view.getUint32(at, true) === 0x04034b50; ) {
    const nameLength = view.getUint16(at + 26, true), extra = view.getUint16(at + 28, true);
    const e = { name: new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + nameLength)), method: view.getUint16(at + 8, true), packed: view.getUint32(at + 18, true), size: view.getUint32(at + 22, true), offset: at };
    entries.push(e);
    if (view.getUint16(at + 6, true) & 0x08 || !e.packed) break;
    at += 30 + nameLength + extra + e.packed;
  }
  return entries;
}

const structure = (entries: ZipEntry[]) => entries.map((e) => `${e.name}: ${e.packed} bytes packed, ${e.size} unpacked, method ${e.method}`).join('; ');

/**
 * Garmin sends activity files inside a ZIP. Returns the FIT file in it, or the bytes themselves if they're already one.
 * Folders inside the ZIP, and a FIT file without the .fit ending, are fine.
 */
export async function unzipFit(bytes: Uint8Array, inflate: (raw: Uint8Array) => Promise<Uint8Array> | Uint8Array): Promise<Uint8Array> {
  const isFit = (b: Uint8Array) => b.length >= 12 && String.fromCharCode(...b.subarray(8, 12)) === '.FIT';
  if (isFit(bytes)) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = zipEntries(bytes);
  // .fit files first, then anything else that isn't a folder.
  const order = [...entries.filter((e) => /\.fit$/i.test(e.name)), ...entries.filter((e) => !/\.fit$/i.test(e.name) && !e.name.endsWith('/'))];
  for (const e of order) {
    if (e.offset + 30 > bytes.length || view.getUint32(e.offset, true) !== 0x04034b50) continue;
    const start = e.offset + 30 + view.getUint16(e.offset + 26, true) + view.getUint16(e.offset + 28, true);
    const body = bytes.subarray(start, start + e.packed);
    let out: Uint8Array;
    try {
      if (e.method === 0) out = body.slice();
      else if (e.method === 8) out = await inflate(body);
      else continue;
    } catch {
      continue;
    }
    if (isFit(out)) return out;
  }
  throw new ZipError(entries.length ? "Garmin's ZIP file had no FIT file HudFit could read" : "Garmin's download wasn't a ZIP or FIT file", structure(entries));
}
