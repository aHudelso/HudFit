// Runs inside a private data repo, as .hudfit/training.mjs (bundled, no install needed).
//   node .hudfit/training.mjs    print training numbers for Claude to plan with
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogEntry } from '../src/core/db.ts';
import { liftChecks, STALL_WEEKS, weeklyDue } from '../src/core/progress.ts';
import { HALF_LIFE, learnRecovery, type SorenessReport } from '../src/core/recovery-map.ts';
import { trainingReport } from '../src/core/training.ts';
import { current, workouts, type LibraryExercise, type WorkoutPlan } from '../src/core/workout.ts';

const root = process.argv[2] ?? process.cwd();

function json<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return null;
  }
}

const folder = (path: string) => {
  const dir = join(root, path);
  return existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name.endsWith('.json'))
        .flatMap((e) => json<LogEntry>(join(e.parentPath, e.name)) ?? [])
    : [];
};
const logs = folder('logs/workouts');
const library = json<{ exercises?: LibraryExercise[] }>(join(root, 'libraries/exercises.json'))?.exercises ?? [];
const plan = json<WorkoutPlan>(join(root, 'plans/workout-plan.json')) ?? { sessions: [] };

// The cloud runs on UTC, so work out the user's own date.
const timeZone = json<{ timezone?: string }>(join(root, 'settings.json'))?.timezone;
const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const done = workouts(logs);
const summaryWeeks = existsSync(join(root, 'coach/weekly')) ? readdirSync(join(root, 'coach/weekly')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
const questionsWeek = json<{ week?: string }>(join(root, 'coach/weekly-questions.json'))?.week;
const checkins = current(folder('logs/checkins')) as (LogEntry & { when?: string; week?: string; muscle?: string; soreness?: 'sore' | 'fresh' })[];
const weekly = weeklyDue(today, done, checkins, summaryWeeks, questionsWeek);

// How fast each muscle recovers for this user, learned on the phone from "Still sore" and "Feels fresh" taps.
const soreness = checkins.filter((c): c is typeof c & SorenessReport => c.when === 'soreness' && !!c.muscle && !!c.soreness);
const learned = learnRecovery(done, library, soreness, Date.now());
const since = new Date(Date.parse(today) - 14 * 864e5).toISOString().slice(0, 10);
const recovery = {
  learnedHalvingHours: Object.fromEntries(Object.entries(learned.hours).filter(([m, h]) => h !== HALF_LIFE[m as keyof typeof HALF_LIFE]).map(([m, h]) => [m, { hours: h, startedAt: HALF_LIFE[m as keyof typeof HALF_LIFE], fromReports: learned.used[m as keyof typeof HALF_LIFE] }])),
  sorenessLast14Days: soreness.filter((c) => c.date >= since).sort((a, b) => a.loggedAt.localeCompare(b.loggedAt)).map(({ date, muscle, soreness: s }) => ({ date, muscle, soreness: s })),
};

// Lifts with no new best in 4 weeks, judged against the phase. The phone shows the same on the Progress page.
const phase = json<{ phase?: string | null }>(join(root, 'goals.json'))?.phase ?? null;
const plateaus = { phase, weeks: STALL_WEEKS, lifts: liftChecks(done, library, today, phase).filter((l) => l.state !== 'progressing') };

console.log(JSON.stringify({ ...trainingReport(done, library, plan, today), weekly, recovery, plateaus }, null, 1));
