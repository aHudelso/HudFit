// Activity files (.FIT). Everything here is made up.
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, fitCrc, getNumber, getString, guessCategory, mergeSets, messages, MSG, readFit, unzipFit, writeFit, type FitSet } from '../src/core/fit.ts';
import { zip } from '../src/core/zip.ts';
import { sampleActivity } from './fit-sample.ts';

const sets: FitSet[] = [
  { exercise: 'Bench press', category: 'bench_press', reps: 8, weightLb: 135 },
  { exercise: 'Bench press', category: 'bench_press', reps: 8, weightLb: 135 },
  { exercise: 'Lat pulldown', category: 'pull_up', reps: 12, weightLb: 100 },
];
const WATCH = [true, false, true, false, true];

describe('FIT files', () => {
  it('read and write back unchanged', () => {
    const bytes = sampleActivity(WATCH);
    expect(fitCrc(bytes)).toBe(0);
    expect(writeFit(readFit(bytes))).toEqual(bytes);
  });
  it('reject anything else', () => {
    expect(() => readFit(new TextEncoder().encode('not a fit file at all'))).toThrow("isn't a FIT file");
    const broken = sampleActivity(WATCH);
    broken[40] ^= 0xff;
    expect(() => readFit(broken)).toThrow('checksum');
  });

  for (const options of [{}, { bigEndian: true }, { withReps: false }]) {
    it(`get HudFit's sets, in order (${JSON.stringify(options)})`, () => {
      const r = mergeSets(sampleActivity(WATCH, options), sets, 'Upper body A');
      expect(r).toMatchObject({ watchSets: 3, hudfitSets: 3, filled: 3 });
      const file = readFit(r.bytes);
      const all = messages(file, MSG.set);
      expect(all.map((m) => getNumber(m, 5))).toEqual([1, 0, 1, 0, 1]);
      const active = all.filter((m) => getNumber(m, 5) === 1);
      expect(active.map((m) => getNumber(m, 3))).toEqual([8, 8, 12]);
      expect(active.map((m) => getNumber(m, 7))).toEqual([CATEGORIES.bench_press, CATEGORIES.bench_press, CATEGORIES.pull_up]);
      expect(active.map((m) => Math.round((getNumber(m, 4)! / 16) / 0.45359237))).toEqual([135, 135, 100]);
      expect(active.map((m) => getNumber(m, 9))).toEqual([2, 2, 2]);
      // Rests keep their time, and other messages are untouched.
      expect(all.map((m) => getNumber(m, 0))).toEqual([45_000, 45_000, 45_000, 45_000, 45_000]);
      expect(messages(file, MSG.record).map((m) => getNumber(m, 3))).toEqual([100, 101, 102]);
      expect(getNumber(messages(file, MSG.session)[0], 11)).toBe(321);
    });
  }

  it('get the workout name, and lose every GPS position', () => {
    const r = mergeSets(sampleActivity(WATCH), sets, 'Upper body A');
    const file = readFit(r.bytes);
    expect(getString(messages(file, MSG.workout)[0], 8)).toBe('Upper body A');
    expect(getString(messages(file, MSG.sport)[0], 3)).toBe('Upper body A');
    expect(r.positionsCleared).toBe(8);
    for (const m of messages(file, MSG.record)) expect([getNumber(m, 0), getNumber(m, 1)]).toEqual([null, null]);
    expect([getNumber(messages(file, MSG.session)[0], 3), getNumber(messages(file, MSG.session)[0], 4)]).toEqual([null, null]);
    // The next message still uses its own definition after the inserted one.
    expect(messages(file, MSG.sport)).toHaveLength(1);
  });
  it('shorten a long name to fit', () => {
    const file = readFit(mergeSets(sampleActivity(WATCH), sets, 'Ü'.repeat(40)).bytes);
    expect(getString(messages(file, MSG.workout)[0], 8)).toBe('Ü'.repeat(15));
    expect(getString(messages(file, MSG.sport)[0], 3)).toBe('Ü'.repeat(7));
  });
  it('fill what they can when the counts differ', () => {
    expect(mergeSets(sampleActivity([true, true]), sets, 'A')).toMatchObject({ watchSets: 2, hudfitSets: 3, filled: 2 });
    const r = mergeSets(sampleActivity([true, true, true, true]), sets, 'A');
    expect(r).toMatchObject({ watchSets: 4, filled: 3 });
    expect(messages(readFit(r.bytes), MSG.set).map((m) => getNumber(m, 3))).toEqual([8, 8, 12, 10]);
  });
  it('come out of a ZIP', async () => {
    const fit = sampleActivity(WATCH);
    expect(await unzipFit(fit, () => new Uint8Array())).toEqual(fit);
    expect(await unzipFit(zip(new Map([['123_ACTIVITY.fit', fit]])), () => new Uint8Array())).toEqual(fit);
    // A compressed ZIP, as Garmin sends it.
    const packed = zip(new Map([['123_ACTIVITY.fit', fit]]));
    const deflated = deflateRawSync(fit);
    const head = packed.slice(0, 30 + '123_ACTIVITY.fit'.length);
    const view = new DataView(head.buffer);
    view.setUint16(8, 8, true);
    view.setUint32(18, deflated.length, true);
    const { inflateRawSync } = await import('node:zlib');
    expect(await unzipFit(new Uint8Array([...head, ...deflated]), (b) => new Uint8Array(inflateRawSync(b)))).toEqual(fit);
  });
  it('keep data from Connect IQ fields, after the fields added to a set', () => {
    const file = readFit(sampleActivity(WATCH, { withReps: false }));
    const setDef = file.records.find((r) => r.kind === 'def' && r.def.global === MSG.set)!;
    if (setDef.kind !== 'def') throw new Error();
    const old = setDef.def;
    const def = { ...old, devSize: 2, devBytes: Uint8Array.of(1, 0, 2, 0) };
    setDef.def = def;
    for (const r of file.records) if (r.kind === 'data' && r.msg.def === old) r.msg = { ...r.msg, def, bytes: Uint8Array.of(...r.msg.bytes, 0xab, 0xcd) };
    const merged = readFit(mergeSets(writeFit(file), sets, 'A').bytes);
    const active = messages(merged, MSG.set).filter((m) => getNumber(m, 5) === 1);
    expect(active.map((m) => getNumber(m, 3))).toEqual([8, 8, 12]);
    for (const m of messages(merged, MSG.set)) expect([...m.bytes.slice(-2)]).toEqual([0xab, 0xcd]);
  });
  it('guess a category from the name', () => {
    expect(['Barbell bench press', 'Romanian deadlift', 'Seated leg curl', 'Dumbbell curl', 'Cable triceps pushdown', 'Bulgarian split squat', 'Leg press', 'Seated cable row', 'Mystery machine'].map(guessCategory))
      .toEqual(['bench_press', 'deadlift', 'leg_curl', 'curl', 'triceps_extension', 'lunge', 'squat', 'row', 'unknown']);
  });
});
