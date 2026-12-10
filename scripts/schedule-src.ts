// Runs inside a private data repo, as .hudfit/schedule.mjs (bundled, no install needed).
//   node .hudfit/schedule.mjs    print free time, conflicts, and what's waiting to go on the calendar
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogEntry } from '../src/core/db.ts';
import { scheduleReport, type Calendar, type Schedule, type ScheduleFacts } from '../src/core/schedule.ts';
import { isDone, workouts, type PlanSession } from '../src/core/workout.ts';

const root = process.cwd();

function json<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
  } catch {
    return null;
  }
}

const dir = join(root, 'logs/workouts');
const logs = existsSync(dir)
  ? readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .flatMap((e) => {
        try {
          return [JSON.parse(readFileSync(join(e.parentPath, e.name), 'utf8')) as LogEntry];
        } catch {
          return [];
        }
      })
  : [];
const done = workouts(logs);
const schedule = json<Schedule>('plans/schedule.json');
const calendar = json<Calendar>('external/calendar/next-14-days.json');

// The cloud runs on UTC, so work out the user's own date.
const timeZone = json<{ timezone?: string }>('settings.json')?.timezone;
const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const now = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());

console.log(JSON.stringify(scheduleReport({
  schedule: { ...schedule, blocks: schedule?.blocks ?? [] },
  calendar: { ...calendar, events: calendar?.events ?? [] },
  facts: json<{ schedule?: ScheduleFacts }>('profile/facts.json')?.schedule ?? {},
  sessions: json<{ sessions?: PlanSession[] }>('plans/workout-plan.json')?.sessions ?? [],
  isDone: (s) => isDone(s, done),
}, today, timeZone, now), null, 1));
