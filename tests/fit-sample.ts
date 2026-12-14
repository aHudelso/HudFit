// Builds a made-up strength activity file, shaped like a watch's, for tests.
import { BASE, writeFit, type Definition, type FieldDef, type FitFile, type FitRecord, setNumber, setString } from '../src/core/fit.ts';

const def = (local: number, global: number, fields: FieldDef[], bigEndian = false): Definition => ({ local, global, bigEndian, fields, devSize: 0, devBytes: new Uint8Array(0) });
const f = (num: number, base: number, size?: number): FieldDef => ({ num, base, size: size ?? ({ 0x00: 1, 0x02: 1, 0x84: 2, 0x85: 4, 0x86: 4, 0x07: 16 } as Record<number, number>)[base] });

/** `sets` is the watch's sets in order: true for a set, false for a rest. */
export function sampleActivity(sets: boolean[], options: { bigEndian?: boolean; withReps?: boolean; gps?: boolean } = {}): Uint8Array {
  const { bigEndian = false, withReps = true, gps = true } = options;
  const records: FitRecord[] = [];
  const add = (d: Definition, fill: (set: (n: number, v: number) => void, str: (n: number, s: string) => void) => void) => {
    const bytes = new Uint8Array(d.fields.reduce((n, x) => n + x.size, 0)).fill(0xff);
    const msg = { def: d, header: d.local, bytes };
    for (const x of d.fields) if (x.base === BASE.string) setString(msg, x.num, '');
    fill((n, v) => setNumber(msg, n, v), (n, s) => setString(msg, n, s));
    records.push({ kind: 'data', msg });
  };
  const fileId = def(0, 0, [f(0, BASE.enum), f(1, BASE.uint16), f(4, BASE.uint32)], bigEndian);
  records.push({ kind: 'def', def: fileId });
  add(fileId, (set) => { set(0, 4); set(1, 1); set(4, 1_000_000_000); });
  const sport = def(1, 12, [f(0, BASE.enum), f(1, BASE.enum), f(3, BASE.string)], bigEndian);
  records.push({ kind: 'def', def: sport });
  add(sport, (set, str) => { set(0, 10); set(1, 20); str(3, 'Strength'); });
  const record = def(2, 20, [f(253, BASE.uint32), f(0, BASE.sint32), f(1, BASE.sint32), f(3, BASE.uint8)], bigEndian);
  records.push({ kind: 'def', def: record });
  for (let i = 0; i < 3; i++) add(record, (set) => { set(253, 1_000_000_000 + i); if (gps) { set(0, 123456789); set(1, -98765432); } set(3, 100 + i); });
  const setFields = [f(254, BASE.uint16), f(0, BASE.uint32), f(5, BASE.uint8), f(4, BASE.uint16), ...(withReps ? [f(3, BASE.uint16), f(7, BASE.uint16, 4), f(8, BASE.uint16, 4), f(9, BASE.uint16)] : [])];
  const setDef = def(3, 225, setFields, bigEndian);
  records.push({ kind: 'def', def: setDef });
  sets.forEach((active, i) => add(setDef, (set) => { set(254, i); set(0, 45_000); set(5, active ? 1 : 0); if (active && withReps) set(3, 10); }));
  const session = def(4, 18, [f(5, BASE.enum), f(3, BASE.sint32), f(4, BASE.sint32), f(11, BASE.uint16)], bigEndian);
  records.push({ kind: 'def', def: session });
  add(session, (set) => { set(5, 10); if (gps) { set(3, 123456789); set(4, -98765432); } set(11, 321); });
  const file: FitFile = { headerSize: 14, protocol: 0x20, profile: 2100, records, rest: new Uint8Array(0) };
  return writeFit(file);
}
