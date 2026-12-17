// Runs inside a private data repo, as .hudfit/training.mjs (bundled, no install needed).
//   node .hudfit/training.mjs    print training numbers for Claude to plan with
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogEntry } from '../src/core/db.ts';
import { weeklyDue } from '../src/core/progress.ts';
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
const weekly = weeklyDue(today, done, current(folder('logs/checkins')) as { id: string; when?: string; week?: string }[], summaryWeeks, questionsWeek);

console.log(JSON.stringify({ ...trainingReport(done, library, plan, today), weekly }, null, 1));
