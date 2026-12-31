// Garmin numbers, and the script Claude runs, against a pretend Garmin. All data here is made up.
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getNumber, getString, messages, MSG, readFit } from '../src/core/fit.ts';
import { zip } from '../src/core/zip.ts';
import { sampleActivity } from './fit-sample.ts';
import { addDays, cardio, mergeDay, recovery, toDays, withManual, type GarminDay } from '../src/core/garmin.ts';

const TODAY = '2030-03-01';
const day = (back: number, more: Partial<GarminDay> = {}): GarminDay => ({ schemaVersion: 1, date: addDays(TODAY, -back), pulledAt: '2030-03-01T12:00:00Z', ...more });
const run = (minutes: number) => ({ id: String(minutes), type: 'running', startedAt: '2030-03-01T07:00:00Z', minutes });

/** Garmin's answers, in the format its documentation gives. */
const garmin = (date: string) => ({
  '/sleep-service/sleep/dailySleepSummariesByDate': [{ calendarDate: date, sleepTimeSeconds: 26_400, sleepScores: { overall: { value: 82, qualifierKey: 'GOOD' } }, sleepNeed: { actual: 480 } }],
  '/sleep-service/sleep/dailySleep': { calendarDate: date, sleepTimeSeconds: 26_400, sleepScores: { overall: { value: 82 } } },
  [`/hrv-service/hrv/daily/${addDays(date, -27)}/${date}`]: { hrvSummaries: [{ calendarDate: date, weeklyAvg: 51, lastNightAvg: 48, baseline: { lowUpper: 40, balancedLow: 43, balancedUpper: 60 }, status: 'BALANCED' }] },
  '/usersummary-service/v2/dailysummaries': { data: [{ calendarDate: date, movement: { steps: { value: 8123 } }, heartRate: { restingValue: 55 }, intensityMinutes: { moderate: 10, vigorous: 20 }, stress: { avgLevel: 31 }, bodyBattery: { minValue: 22, maxValue: 88 } }] },
  '/usersummary-service/usersummary/daily': { calendarDate: date, bodyBatteryAtWakeTime: 85 },
  [`/metrics-service/metrics/maxmet/daily/${addDays(date, -27)}/${date}`]: [{ generic: { calendarDate: date, vo2MaxPreciseValue: 45.26, vo2MaxValue: 45 } }],
  '/activitylist-service/activities/search/activities': [{ activityId: 123, activityName: 'Secretville Running', startTimeLocal: `${date} 06:30:00`, startTimeGMT: `${date} 11:30:00`, activityType: { typeKey: 'running' }, distance: 5000, duration: 1800, averageHR: 148.4, startLatitude: 12.345, startLongitude: 67.89, activityTrainingLoad: 90.2 }],
});

describe("Garmin's answers", () => {
  const raw = (g = garmin(TODAY)) => {
    const v = Object.values(g);
    return { sleep: v[0], lastSleep: v[1], hrv: v[2], summaries: v[3], today: v[4], vo2max: v[5], activities: v[6] };
  };
  it('become one file per day', () => {
    expect(toDays(raw(), addDays(TODAY, -27), TODAY, '2030-03-01T12:00:00Z')).toEqual([{
      schemaVersion: 1, date: TODAY, pulledAt: '2030-03-01T12:00:00Z',
      sleep: { score: 82, minutes: 440, needMinutes: 480 },
      hrv: { status: 'balanced', lastNightMs: 48, weeklyAvgMs: 51, normalLowMs: 43, normalHighMs: 60 },
      bodyBattery: { high: 88, low: 22, atWake: 85 },
      stressAvg: 31, restingHr: 55, steps: 8123, intensityMinutes: 50, vo2max: 45.3,
      activities: [{ id: '123', type: 'running', startedAt: `${TODAY}T06:30:00-05:00`, minutes: 30, distanceMi: 3.11, avgHr: 148, load: 90 }],
    }]);
  });
  it('never include names or locations', () => {
    expect(JSON.stringify(toDays(raw(), TODAY, TODAY, ''))).not.toMatch(/Secretville|12\.345|67\.89/);
  });
  it('can be missing, empty or strange', () => {
    const odd = [undefined, null, 'x', 7, [], {}, [null], [{ calendarDate: 5 }], { data: 'x' }, { hrvSummaries: [null] }];
    for (const x of odd) expect(toDays({ sleep: x, lastSleep: x, hrv: x, summaries: x, today: x, vo2max: x, activities: x }, TODAY, TODAY, '')).toEqual([]);
    const unmeasured = { data: [{ calendarDate: TODAY, stress: { avgLevel: -1 }, heartRate: { restingValue: 0 }, bodyBattery: { maxValue: null } }] };
    expect(toDays({ summaries: unmeasured, hrv: { hrvSummaries: [{ calendarDate: TODAY, status: 'NONE' }] } }, TODAY, TODAY, '')).toEqual([]);
    expect(toDays(raw(), '2031-01-01', '2031-01-28', '')).toEqual([]); // outside the dates asked for
  });
  it('are added to what was saved before', () => {
    const old = day(0, { bodyBattery: { high: 80, atWake: 79 }, steps: 100 });
    expect(mergeDay(old, day(0, { bodyBattery: { high: 80, low: 20 }, steps: 900, pulledAt: 'later' }))).toEqual(day(0, { bodyBattery: { high: 80, atWake: 79, low: 20 }, steps: 900, pulledAt: 'later' }));
    expect(mergeDay(old, { ...old, pulledAt: 'later' })).toBe(old);
  });
});

describe('recovery', () => {
  const past = Array.from({ length: 20 }, (_, i) => day(i + 1, { restingHr: 55 }));
  const level = (d: Partial<GarminDay>) => recovery(past, day(0, d)).level;
  it('compares last night with normal', () => {
    expect(level({ sleep: { score: 85 }, hrv: { status: 'balanced' }, restingHr: 56 })).toBe('good');
    expect(level({ sleep: { score: 75 }, hrv: { status: 'balanced' } })).toBe('good'); // one thing a little off is fine
    expect(level({ sleep: { score: 75 }, hrv: { status: 'unbalanced' } })).toBe('fair');
    expect(level({ sleep: { score: 50 }, hrv: { status: 'balanced' } })).toBe('fair');
    expect(level({ sleep: { score: 50 }, hrv: { status: 'low' } })).toBe('low');
    expect(level({ sleep: { minutes: 300 }, restingHr: 63 })).toBe('low');
    expect(level({ bodyBattery: { atWake: 20 }, hrv: { status: 'balanced', lastNightMs: 30, normalLowMs: 40 } })).toBe('fair');
  });
  it('explains itself, in order', () => {
    expect(recovery(past, day(0, { sleep: { score: 50 }, restingHr: 63 })).reasons).toEqual(['Your sleep score was 50.', 'Your resting heart rate is 8 above your usual 55.']);
  });
  it("doesn't guess from too little", () => {
    expect(level({ sleep: { score: 20 } })).toBeNull();
    expect(recovery([], undefined).level).toBeNull();
    expect(recovery([day(1, { restingHr: 50 })], day(0, { restingHr: 80, sleep: { score: 90 } })).level).toBeNull(); // no normal yet
  });
  it('uses numbers the user typed, but prefers Garmin', () => {
    expect(withManual(undefined, { sleepHours: 7.5, hrvStatus: 'low' }, TODAY)).toMatchObject({ sleep: { minutes: 450 }, hrv: { status: 'low' } });
    expect(withManual(day(0, { sleep: { score: 80 } }), { sleepScore: 10 }, TODAY)!.sleep!.score).toBe(80);
    expect(withManual(undefined, undefined, TODAY)).toBeUndefined();
  });
});

describe('cardio', () => {
  const status = (...d: GarminDay[]) => cardio(d.sort((a, b) => a.date.localeCompare(b.date)), TODAY).status;
  const on = (back: number, minutes = 30) => day(back, { activities: [run(minutes)] });
  it('gets a status from runs and VO2 max', () => {
    expect(status()).toBe('not-enough-data');
    expect(status(on(1), on(3))).toBe('not-enough-data');
    expect(status(on(2), on(9), on(16), on(23))).toBe('maintaining');
    expect(status(on(15), on(18), on(22))).toBe('detraining');
    expect(status(on(1, 90), on(3, 60), on(9), on(16))).toBe('ramping');
    expect(status(day(20, { vo2max: 44 }), on(2), on(9), on(16), day(1, { vo2max: 45.5 }))).toBe('improving');
    expect(status(day(20, { vo2max: 45 }), on(2), on(9), on(16), day(1, { vo2max: 43.5 }))).toBe('slipping');
  });
  it("doesn't count lifting", () => {
    expect(status(...[1, 8, 15, 22].map((n) => day(n, { activities: [{ ...run(60), type: 'strength_training' }] })))).toBe('not-enough-data');
  });
});

describe('the Garmin script', () => {
  const KEY = 'made-up-key-for-tests';
  const TOKEN = 'aaaa.bbbb.cccc';
  let dir: string;
  let server: Server;
  let url: string;
  let answer: (req: IncomingMessage) => { status: number; body?: unknown };
  let asked: { method: string; path: string; auth: string }[];

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const read = (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8'));
  /** Runs it without blocking, because the pretend Garmin is in this same process. */
  const script = (args: string[] = [], env: Record<string, string> = { GARMIN_API_KEY: KEY }, name = 'garmin') =>
    new Promise<{ code: number; out: string }>((done) => {
      const { GARMIN_API_KEY: _, ...rest } = process.env;
      execFile(process.execPath, [join(dir, `.hudfit/${name}.mjs`), ...args], { cwd: dir, env: { ...rest, HUDFIT_GARMIN_TEST_URL: url, ...env } }, (e, stdout, stderr) => done({ code: e ? Number(e.code) : 0, out: stdout + stderr }));
    });
  const normal = (req: IncomingMessage) => {
    const path = req.url!.split('?')[0];
    if (req.method === 'POST') return req.headers.authorization === `ApiKey ${KEY}` ? { status: 200, body: TOKEN } : { status: 401 };
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return { status: 401 };
    const found = (garmin(today) as Record<string, unknown>)[path];
    return found ? { status: 200, body: JSON.stringify(found) } : { status: 404 };
  };

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    for (const [p, t] of Object.entries({ ...template, ...kit })) put(p, t);
    answer = normal;
    asked = [];
    server = createServer((req, res) => {
      asked.push({ method: req.method!, path: req.url!, auth: req.headers.authorization ?? '' });
      const { status, body } = answer(req);
      res.writeHead(status).end((body as string | Uint8Array | undefined) ?? '');
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('saves valid files and reports on them', async () => {
    const { code, out } = await script();
    expect(code).toBe(0);
    expect(JSON.parse(out)).toMatchObject({ today, garmin: { ok: true }, hasLastNight: true, recovery: { level: 'good' }, todayNumbers: { restingHr: 55 }, cardio: { vo2max: 45.3 } });
    expect(read(`external/garmin/${today}.json`)).toMatchObject({ sleep: { score: 82 }, bodyBattery: { atWake: 85 } });
    expect(read('sync-state.json').garmin).toEqual({ lastOkDate: today });
    expect((await script([], {}, 'validate')).out).toContain('OK');
    expect(asked.filter((a) => a.method !== 'GET')).toHaveLength(1);
    expect(asked).toHaveLength(8);
  });
  it("doesn't rewrite days that haven't changed", async () => {
    await script();
    const before = readFileSync(join(dir, `external/garmin/${today}.json`), 'utf8');
    await new Promise((r) => setTimeout(r, 1100));
    await script();
    expect(readFileSync(join(dir, `external/garmin/${today}.json`), 'utf8')).toBe(before);
  });
  it('tests the connection without saving anything', async () => {
    const before = readFileSync(join(dir, 'sync-state.json'), 'utf8');
    const { code, out } = await script(['--test']);
    expect(code).toBe(0);
    expect(out).toContain(`Sleep score: 1 day, latest ${today}`);
    expect(out).toContain('RESULT: Garmin works');
    expect(readFileSync(join(dir, 'sync-state.json'), 'utf8')).toBe(before);
    expect(readdirSync(join(dir, 'external/garmin')).filter((f) => f.endsWith('.json'))).toEqual([]);
  });
  it('works with a hidden key that only applies to signing in', async () => {
    answer = (req) => (req.method === 'POST' && !req.headers.authorization ? { status: 200, body: TOKEN } : normal(req));
    expect((await script(['--test'], {})).out).toContain('RESULT: Garmin works');
  });
  it('says so when a hidden key gets in the way', async () => {
    answer = (req) => (req.method === 'POST' ? { status: 200, body: TOKEN } : { status: 401 });
    const { code, out } = await script(['--test'], {});
    expect(code).toBe(1);
    expect(out).toContain("doesn't work with a hidden key");
  });
  it('explains what went wrong, and never shows the key', async () => {
    const cases: [typeof answer, Record<string, string>, RegExp][] = [
      [normal, { GARMIN_API_KEY: 'wrong-key' }, /didn't accept the key/],
      [normal, {}, /didn't get a working key/],
      [normal, { GARMIN_API_KEY: 'bad "key"' }, /copied correctly/],
      [() => ({ status: 429 }), { GARMIN_API_KEY: KEY }, /slow down/],
      [() => ({ status: 503 }), { GARMIN_API_KEY: KEY }, /having problems/],
      [() => ({ status: 200, body: '<html>' }), { GARMIN_API_KEY: KEY }, /doesn't understand/],
      [(req) => (req.method === 'POST' ? { status: 200, body: TOKEN } : { status: 500 }), { GARMIN_API_KEY: KEY }, /couldn't read any data/],
      [normal, { GARMIN_API_KEY: KEY, HUDFIT_GARMIN_TEST_URL: 'http://127.0.0.1:9' }, /can't reach Garmin/],
    ];
    for (const [a, env, expected] of cases) {
      answer = a;
      const { out } = await script([], env);
      expect(JSON.parse(out).garmin).toMatchObject({ ok: false, problem: expect.stringMatching(expected) });
      expect(out).not.toMatch(/made-up-key|wrong-key|bad "key|aaaa\.bbbb/);
    }
    expect(read('sync-state.json').garmin.error).toMatch(/can't reach/);
    expect((await script([], {}, 'validate')).out).toContain('OK');
  });
  it('keeps going when one kind of data is unavailable', async () => {
    answer = (req) => (req.url!.includes('hrv') ? { status: 403 } : req.url!.includes('maxmet') ? { status: 204 } : normal(req));
    const report = JSON.parse((await script()).out);
    expect(report.garmin).toEqual({ ok: true, unavailable: ['HRV (403)'] });
    expect(report.todayNumbers.sleep.score).toBe(82);
  });
  it('reports check-ins once', async () => {
    const id = '01J00000000000000000000001';
    put(`logs/checkins/${today.slice(0, 7)}/${id}.json`, JSON.stringify({ schemaVersion: 1, id, type: 'checkin', loggedAt: `${today}T08:00:00-05:00`, date: today, when: 'morning', text: 'Sore', manual: { sleepScore: 70 } }));
    const first = JSON.parse((await script(['--report'], {})).out);
    expect(first.newCheckins).toMatchObject([{ id, text: 'Sore' }]);
    expect(first.todayNumbers.sleep.score).toBe(70);
    expect(asked).toEqual([]);
    await script(['--handled'], {});
    expect(JSON.parse((await script(['--report'], {})).out).newCheckins).toEqual([]);
    expect((await script([], {}, 'validate')).out).toContain('OK');
  });

  describe('activity files', () => {
    const W1 = '01J00000000000000000000010', W2 = '01J00000000000000000000011';
    const workout = (id: string, more: Record<string, unknown> = {}) => put(`logs/workouts/${today.slice(0, 7)}/${id}.json`, JSON.stringify({
      schemaVersion: 1, id, type: 'workout', loggedAt: `${today}T18:30:00-05:00`, date: today, startedAt: `${today}T17:40:00-05:00`, endedAt: `${today}T18:30:00-05:00`,
      exercises: [{ name: 'Bench press', exerciseId: 'bench-press', sets: [{ reps: 8, weightLb: 135 }, { reps: 8, weightLb: 135 }] }, { name: 'Mystery machine', sets: [{ reps: 12, weightLb: 50 }] }],
      ...more,
    }));
    const activity = { activityId: 456, activityName: 'Secret Gym Strength', startTimeLocal: `${today} 17:45:00`, startTimeGMT: `${today} 22:45:00`, activityType: { typeKey: 'strength_training' }, duration: 2700 };
    const fit = sampleActivity([true, false, true, false, true]);
    let downloads = 0;
    const withFile = (req: IncomingMessage) => {
      if (req.url!.startsWith('/activitylist-service/')) return req.headers.authorization === `Bearer ${TOKEN}` ? { status: 200, body: JSON.stringify([activity]) } : { status: 401 };
      if (req.url === '/download-service/files/activity/456') {
        downloads++;
        return req.headers.authorization === `Bearer ${TOKEN}` ? { status: 200, body: zip(new Map([['456_ACTIVITY.fit', fit]])) } : { status: 401 };
      }
      return normal(req);
    };
    beforeEach(() => {
      downloads = 0;
      answer = withFile;
      put('libraries/exercises.json', JSON.stringify({ schemaVersion: 1, exercises: [{ id: 'bench-press', name: 'Bench press', equipment: 'barbell', primary: ['chest'], garmin: 'bench_press' }] }));
      put('plans/workout-plan.json', JSON.stringify({ schemaVersion: 1, sessions: [] }));
    });

    it("put HudFit's sets into the watch's strength activity", async () => {
      workout(W1);
      const report = JSON.parse((await script()).out);
      expect(report.garmin.files).toEqual({ made: [{ date: today, name: 'HudFit workout', watchSets: 3, hudfitSets: 3, filled: 3, unknownExercises: ['Mystery machine'] }] });
      const index = read('external/garmin-files.json');
      expect(index.files).toMatchObject([{ workoutId: W1, activityId: '456', path: `external/garmin-files/${today}-${W1}.fit` }]);
      const file = readFit(new Uint8Array(readFileSync(join(dir, index.files[0].path))));
      expect(messages(file, MSG.set).filter((m) => getNumber(m, 5) === 1).map((m) => [getNumber(m, 7), getNumber(m, 3)])).toEqual([[0, 8], [0, 8], [65534, 12]]);
      expect(getString(messages(file, MSG.workout)[0], 8)).toBe('HudFit workout');
      expect(messages(file, MSG.record).every((m) => getNumber(m, 0) === null)).toBe(true);
      expect((await script([], {}, 'validate')).out).toContain('OK');
      // Nothing to do the second time.
      expect(JSON.parse((await script()).out).garmin.files).toBeUndefined();
      expect(downloads).toBe(1);
    });
    it('make a new file when the workout is changed', async () => {
      workout(W1);
      await script();
      workout(W2, { replaces: W1, exercises: [{ name: 'Bench press', exerciseId: 'bench-press', sets: [{ reps: 9, weightLb: 135 }, { reps: 8, weightLb: 135 }] }] });
      const report = JSON.parse((await script()).out);
      expect(report.garmin.files).toMatchObject({ made: [{ date: today }], removed: 1 });
      expect(read('external/garmin-files.json').files).toMatchObject([{ workoutId: W2, activityId: '456' }]);
      expect(readdirSync(join(dir, 'external/garmin-files'))).toEqual([`${today}-${W2}.fit`]);
    });
    it('keep the file when the workout is only renamed, and name new files after the workout', async () => {
      workout(W1, { title: 'Chest day' });
      await script();
      expect(read('external/garmin-files.json').files).toMatchObject([{ workoutId: W1, name: 'Chest day' }]);
      workout(W2, { replaces: W1, title: 'Chest and arms' });
      const report = JSON.parse((await script()).out);
      expect(report.garmin.files).toBeUndefined();
      expect(read('external/garmin-files.json').files).toMatchObject([{ workoutId: W2, activityId: '456' }]);
      expect(readdirSync(join(dir, 'external/garmin-files'))).toEqual([`${today}-${W1}.fit`]);
      expect(downloads).toBe(1);
    });
    it('say so when Garmin won\'t send the file', async () => {
      workout(W1);
      answer = (req) => (req.url!.startsWith('/download-service/') ? { status: 403 } : withFile(req));
      const report = JSON.parse((await script()).out);
      expect(report.garmin).toMatchObject({ ok: true, files: { made: [], problems: [expect.stringContaining('(403)')] } });
    });
    it('are tried by the connection test', async () => {
      expect((await script(['--test'])).out).toContain('Strength activity file: downloaded and readable');
      answer = (req) => (req.url!.startsWith('/download-service/') ? { status: 404 } : withFile(req));
      expect((await script(['--test'])).out).toContain("Strength activity file: couldn't download it (404)");
    });
  });
});
