// Runs inside a private data repo, as .hudfit/garmin.mjs (bundled, no install needed).
//   node .hudfit/garmin.mjs             get the last 4 weeks from Garmin, save them, and print a report
//   node .hudfit/garmin.mjs --report    print the report without contacting Garmin
//   node .hudfit/garmin.mjs --test      check the connection, and save nothing
//   node .hudfit/garmin.mjs --handled   mark every check-in here as handled, in sync-state.json
//
// Signing in: the Garmin key comes from the GARMIN_API_KEY environment variable. Without one, the request is sent
// with no key, so that a "network secret" can add it. The key and Garmin's token are never printed or saved.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import type { LogEntry } from '../src/core/db.ts';
import { FitError, mergeSets, readFit, unzipFit } from '../src/core/fit.ts';
import { addDays, garminReport, mergeDay, toDays, type Activity, type Checkin, type GarminDay, type Raw } from '../src/core/garmin.ts';
import { carryOver, filePath, fitSets, isStrength, outdated, toMerge, type GarminFiles, type GarminLibraryExercise } from '../src/core/garmin-files.ts';
import { current, lineage, workouts as finished, workoutTitle, type Workout, type WorkoutPlan, type WorkoutTitle } from '../src/core/workout.ts';

const root = process.cwd();
const mode = process.argv[2] ?? '';
const HOST = 'personal.connectapi.garmin.com';
// Tests can point this at their own computer, but nowhere else, so the key can't be sent to a stranger.
const local = /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env.HUDFIT_GARMIN_TEST_URL ?? '')?.[0];
const base = local ?? `https://${HOST}`;

/** Something went wrong in a way the user can fix. */
class Problem extends Error {}

function json<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
  } catch {
    return null;
  }
}
function save(path: string, data: unknown): void {
  writeFileSync(join(root, path), JSON.stringify(data, null, 2) + '\n');
}
function folder<T>(path: string): T[] {
  const dir = join(root, path);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .flatMap((e) => {
      try {
        return [JSON.parse(readFileSync(join(e.parentPath, e.name), 'utf8')) as T];
      } catch {
        return [];
      }
    });
}

// The cloud runs on UTC, so work out the user's own date.
const timeZone = json<{ timezone?: string }>('settings.json')?.timezone;
const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// --- Talking to Garmin ---

interface Reply { status: number; denied: boolean; text: string }

/** Uses curl, because Claude's cloud sends its traffic through a proxy that curl follows and Node doesn't. */
function request(method: 'GET' | 'POST', path: string, auth?: string): Reply {
  // Settings go in through stdin, so the key never shows up in the list of running programs.
  const config = [
    'silent', 'max-time = 30', `url = "${base}${path}"`, 'header = "Accept: */*"',
    ...(method === 'POST' ? ['data = ""', 'header = "Content-Type:"'] : []),
    ...(auth ? [`header = "Authorization: ${auth}"`] : []),
    ...(local ? ['noproxy = "127.0.0.1"'] : ['proto = "=https"']),
    'write-out = "\\n%{http_code} %header{x-deny-reason}"',
  ].join('\n');
  const r = spawnSync('curl', ['-q', '-K', '-'], { input: config, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = r.stdout ?? '';
  const end = out.lastIndexOf('\n');
  const [code = '0', reason = ''] = out.slice(end + 1).split(' ');
  return { status: Number(code) || 0, denied: /not_allowed/.test(reason), text: out.slice(0, Math.max(0, end)).trim() };
}

/** Downloads a file to `dest`. Returns the HTTP status. */
function fetchFile(path: string, auth: string, dest: string): number {
  const config = [
    'silent', 'max-time = 60', `url = "${base}${path}"`, 'header = "Accept: */*"', `header = "Authorization: ${auth}"`,
    `output = "${dest.replace(/["\\]/g, '')}"`,
    ...(local ? ['noproxy = "127.0.0.1"'] : ['proto = "=https"']),
    'write-out = "%{http_code}"',
  ].join('\n');
  const r = spawnSync('curl', ['-q', '-K', '-'], { input: config, encoding: 'utf8' });
  return Number((r.stdout ?? '').trim()) || 0;
}

const CANT_REACH = `This session can't reach Garmin. Check that it's using the HudFit environment, and that the environment's Allowed domains include ${HOST}.`;
const NO_HIDDEN = "Garmin's sign-in doesn't work with a hidden key (a network secret). Delete the network secret, and add the key as an environment variable named GARMIN_API_KEY instead.";
const SLOW_DOWN = 'Garmin is asking HudFit to slow down. Try again in an hour or so.';

const key = (process.env.GARMIN_API_KEY ?? '').trim();

function signIn(): string {
  if (key && !/^[A-Za-z0-9._~+/=:-]+$/.test(key)) throw new Problem("The Garmin key has characters that don't belong in it, so it may not have been copied correctly. Paste it into GARMIN_API_KEY again.");
  const r = request('POST', '/personalapitoken-service/personal-api/personal-api-key/token', key ? `ApiKey ${key}` : undefined);
  if (!r.status || r.denied) throw new Problem(CANT_REACH);
  if (r.status === 429) throw new Problem(SLOW_DOWN);
  if (r.status >= 500) throw new Problem('Garmin is having problems right now. Try again later.');
  if (r.status >= 400) {
    throw new Problem(key
      ? `Garmin didn't accept the key (error ${r.status}). It may have expired, been deleted, or been copied incorrectly. Make a new one in Garmin Connect.`
      : "Garmin didn't get a working key. This session may not be using the HudFit environment. If it is, the key is missing, expired, or not set up correctly.");
  }
  const token = r.text.replace(/^"|"$/g, '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new Problem("Garmin accepted the key, but sent something HudFit doesn't understand.");
  return token;
}

const from = addDays(today, -27);
const SOURCES: [keyof Raw, string, string][] = [
  ['sleep', 'sleep', `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${today}`],
  ['lastSleep', "last night's sleep", `/sleep-service/sleep/dailySleep?date=${today}`],
  ['hrv', 'HRV', `/hrv-service/hrv/daily/${from}/${today}`],
  ['summaries', 'daily totals', `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${today}`],
  ['today', 'Body Battery at wake-up', `/usersummary-service/usersummary/daily?calendarDate=${today}`],
  ['vo2max', 'VO2 max', `/metrics-service/metrics/maxmet/daily/${from}/${today}`],
  ['activities', 'activities', `/activitylist-service/activities/search/activities?startDate=${from}&endDate=${today}&limit=99`],
];

function download(): { days: GarminDay[]; unavailable: string[]; auth: string } {
  const auth = `Bearer ${signIn()}`;
  const raw: Raw = {};
  const unavailable: string[] = [];
  let worked = false;
  for (const [name, label, path] of SOURCES) {
    const r = request('GET', path, auth);
    if (r.status === 429) throw new Problem(SLOW_DOWN);
    if (!worked && !key && [400, 401, 403].includes(r.status)) throw new Problem(NO_HIDDEN);
    if (r.status >= 200 && r.status < 300) {
      worked = true;
      if (!r.text) continue; // Garmin has nothing for these dates
      try {
        raw[name] = JSON.parse(r.text);
        continue;
      } catch {
        // falls through
      }
    }
    unavailable.push(`${label} (${r.status || 'no answer'})`);
  }
  if (!worked) throw new Problem(`Signed in to Garmin, but couldn't read any data: ${unavailable.join(', ')}.`);
  return { days: toDays(raw, from, today, `${new Date().toISOString().slice(0, 19)}Z`), unavailable, auth };
}

// --- Activity files with HudFit's sets in them ---

const FILES = 'external/garmin-files.json';

/** An activity's original file from Garmin, or the HTTP status if it couldn't be downloaded. */
async function activityFile(id: string, auth: string): Promise<Uint8Array | number> {
  if (!/^\d+$/.test(id)) return 0;
  const dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
  try {
    const status = fetchFile(`/download-service/files/activity/${id}`, auth, join(dir, 'file'));
    if (status === 429) throw new Problem(SLOW_DOWN);
    if (status < 200 || status >= 300 || !existsSync(join(dir, 'file'))) return status;
    return await unzipFit(new Uint8Array(readFileSync(join(dir, 'file'))), (b) => new Uint8Array(inflateRawSync(b)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * For each recent workout with a matching strength activity on the watch, saves a copy of the activity's file
 * with HudFit's exercises, reps and weights in its sets. Only strength activities are downloaded, and GPS positions are removed.
 */
async function mergeFiles(auth: string) {
  const logs = folder<LogEntry>('logs/workouts');
  const all = finished(logs);
  // A renamed workout keeps its file.
  const before = json<GarminFiles>(FILES) ?? { schemaVersion: 1, files: [] };
  const index: GarminFiles = carryOver(before, all, logs as Workout[]);
  const moved = index.files.some((f, i) => f.workoutId !== before.files[i]?.workoutId);
  const titles = json<{ titles?: WorkoutTitle[] }>('coach/workout-titles.json')?.titles ?? [];
  const removed = outdated(index, all);
  for (const f of removed) rmSync(join(root, f.path), { force: true });
  index.files = index.files.filter((f) => !removed.includes(f));
  const days = folder<GarminDay>('external/garmin').filter((d) => d?.date);
  const library = json<{ exercises?: GarminLibraryExercise[] }>('libraries/exercises.json')?.exercises ?? [];
  const plan = json<WorkoutPlan>('plans/workout-plan.json');
  const made: unknown[] = [], problems: string[] = [];
  for (const { workout, activity } of toMerge(all, days, index, today).slice(0, 3)) {
    const title = workoutTitle(workout, lineage(logs, workout.id), titles, plan?.sessions ?? []);
    const name = title.by === 'none' ? 'HudFit workout' : title.text;
    try {
      const original = await activityFile(activity.id, auth);
      if (typeof original === 'number') {
        problems.push(`Couldn't download the watch's activity for the ${workout.date} workout (${original || 'no answer'}).`);
        continue;
      }
      const sets = fitSets(workout, library);
      const r = mergeSets(original, sets, name);
      const path = filePath(workout);
      mkdirSync(join(root, 'external/garmin-files'), { recursive: true });
      writeFileSync(join(root, path), r.bytes);
      const entry = { workoutId: workout.id, activityId: activity.id, date: workout.date, path, name, createdAt: `${new Date().toISOString().slice(0, 19)}Z`, watchSets: r.watchSets, hudfitSets: r.hudfitSets, filled: r.filled };
      index.files.push(entry);
      made.push({ date: entry.date, name, watchSets: r.watchSets, hudfitSets: r.hudfitSets, filled: r.filled, unknownExercises: [...new Set(sets.filter((s) => s.category === 'unknown').map((s) => s.exercise))] });
    } catch (e) {
      if (e instanceof Problem) {
        problems.push(e.message);
        break;
      }
      problems.push(`Couldn't merge the ${workout.date} workout: ${(e as Error).message}`);
    }
  }
  if (made.length || removed.length || moved) {
    index.files.sort((a, b) => a.date.localeCompare(b.date));
    save(FILES, index);
  }
  if (!made.length && !removed.length && !problems.length) return {};
  return { files: { made, ...(removed.length ? { removed: removed.length } : {}), ...(problems.length ? { problems } : {}) } };
}

// --- What to do ---

type State = { handledLogs?: Record<string, string[]>; garmin?: { lastOkDate?: string; error?: string } } & Record<string, unknown>;
const state: State = json<State>('sync-state.json') ?? { schemaVersion: 1, runs: {} };
const checkins = () => current(folder<LogEntry>('logs/checkins')).sort((a, b) => (a.id < b.id ? 1 : -1)) as unknown as Checkin[];

if (mode === '--handled') {
  const had = state.handledLogs?.checkins ?? [];
  const all = folder<LogEntry>('logs/checkins').map((c) => c.id);
  state.handledLogs = { ...state.handledLogs, checkins: [...new Set([...had, ...all])].sort() };
  save('sync-state.json', state);
  console.log('Marked all check-ins as handled.');
} else if (mode === '--test') {
  console.log(`Key: ${key ? "found in this environment's variables" : 'none in the variables, so trying a hidden key (network secret)'}`);
  try {
    const { days, unavailable, auth } = download();
    console.log('Sign-in: worked');
    const count = (label: string, f: (d: GarminDay) => unknown) => {
      const found = days.filter((d) => f(d) !== undefined);
      console.log(`${label}: ${found.length ? `${found.length} ${found.length === 1 ? 'day' : 'days'}, latest ${found.at(-1)!.date}` : 'nothing found'}`);
    };
    count('Sleep time', (d) => d.sleep?.minutes);
    count('Sleep score', (d) => d.sleep?.score);
    count('HRV', (d) => d.hrv?.status ?? d.hrv?.lastNightMs);
    count('Resting heart rate', (d) => d.restingHr);
    count('Body Battery', (d) => d.bodyBattery?.high);
    count('Body Battery at wake-up (today only)', (d) => d.bodyBattery?.atWake);
    count('Stress', (d) => d.stressAvg);
    count('Steps', (d) => d.steps);
    count('Intensity minutes', (d) => d.intensityMinutes);
    count('VO2 max', (d) => d.vo2max);
    count('Activities', (d) => d.activities);
    const strength = days.flatMap((d) => d.activities ?? []).filter(isStrength).at(-1) as Activity | undefined;
    if (strength) {
      try {
        const file = await activityFile(strength.id, auth);
        if (typeof file !== 'number') readFit(file);
        console.log(`Strength activity file: ${typeof file === 'number' ? `couldn't download it (${file || 'no answer'})` : 'downloaded and readable'}`);
      } catch (e) {
        if (!(e instanceof FitError)) throw e;
        console.log(`Strength activity file: downloaded, but HudFit couldn't read it. ${e.message}`);
      }
    } else console.log('Strength activity file: no strength activity in the last 4 weeks to try');
    if (unavailable.length) console.log(`Couldn't read: ${unavailable.join(', ')}`);
    console.log("RESULT: Garmin works from this session. It's normal for a few of these to be missing, depending on the watch.");
  } catch (e) {
    if (!(e instanceof Problem)) throw e;
    console.log(`RESULT: It didn't work. ${e.message}`);
    process.exitCode = 1;
  }
} else {
  let garmin: Record<string, unknown> = {};
  if (mode !== '--report') {
    try {
      const { days, unavailable, auth } = download();
      mkdirSync(join(root, 'external/garmin'), { recursive: true });
      for (const d of days) {
        const path = `external/garmin/${d.date}.json`;
        const old = json<GarminDay>(path);
        const merged = mergeDay(old, d);
        if (merged !== old) save(path, merged);
      }
      state.garmin = { lastOkDate: today };
      garmin = { ok: true, ...(unavailable.length ? { unavailable } : {}), ...(await mergeFiles(auth)) };
    } catch (e) {
      if (!(e instanceof Problem)) throw e;
      state.garmin = { ...state.garmin, error: e.message };
      garmin = { ok: false, problem: e.message };
    }
    save('sync-state.json', state);
  }
  const days = folder<GarminDay>('external/garmin').filter((d) => d?.date).sort((a, b) => a.date.localeCompare(b.date));
  console.log(JSON.stringify({ garmin, ...garminReport(days, checkins(), state.handledLogs?.checkins ?? [], today) }, null, 1));
}
