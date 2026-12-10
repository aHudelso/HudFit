// Runs inside a private data repo, as .hudfit/training.mjs (bundled, no install needed).
//   node .hudfit/training.mjs    print training numbers for Claude to plan with
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogEntry } from '../src/core/db.ts';
import { trainingReport } from '../src/core/training.ts';
import { workouts, type LibraryExercise, type WorkoutPlan } from '../src/core/workout.ts';

const root = process.argv[2] ?? process.cwd();

function json<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return null;
  }
}

const dir = join(root, 'logs/workouts');
const logs = existsSync(dir)
  ? readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .flatMap((e) => json<LogEntry>(join(e.parentPath, e.name)) ?? [])
  : [];
const library = json<{ exercises?: LibraryExercise[] }>(join(root, 'libraries/exercises.json'))?.exercises ?? [];
const plan = json<WorkoutPlan>(join(root, 'plans/workout-plan.json')) ?? { sessions: [] };

// The cloud runs on UTC, so work out the user's own date.
const timeZone = json<{ timezone?: string }>(join(root, 'settings.json'))?.timezone;
const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

console.log(JSON.stringify(trainingReport(workouts(logs), library, plan, today), null, 1));
