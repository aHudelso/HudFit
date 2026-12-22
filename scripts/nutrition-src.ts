// Runs inside a private data repo, as .hudfit/nutrition.mjs (bundled, no install needed).
//   node .hudfit/nutrition.mjs              what's new, and today's totals
//   node .hudfit/nutrition.mjs --full       plus the last 14 days, weight trend and suggested targets
//   node .hudfit/nutrition.mjs --find egg   look up foods, in the user's library first
//   node .hudfit/nutrition.mjs --handled    mark every meal, favorite and weigh-in here as handled, in sync-state.json
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LogEntry } from '../src/core/db.ts';
import { search, type Food } from '../src/core/food.ts';
import { nutritionReport, type Body, type ChosenTargets, type Facts, type Favorite, type Meal, type Processed, type Targets, type Weighin } from '../src/core/nutrition.ts';
import { workouts, type PlanSession } from '../src/core/workout.ts';
import { reference } from '../src/data/reference.ts';

const root = process.cwd();
const args = process.argv.slice(2);

function json<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
  } catch {
    return null;
  }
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

const library = (json<{ foods?: Food[] }>('libraries/foods.json')?.foods ?? []).map((f): Food => ({ ...f, source: 'library' }));

if (args[0] === '--find') {
  console.log(JSON.stringify(search([...library, ...reference], args.slice(1).join(' '), 8).map(({ tags: _, ...f }) => f), null, 1));
} else {
  const meals = folder<Meal>('logs/meals');
  const weighins = folder<Weighin>('logs/weighins');
  const favorites = folder<Favorite>('logs/favorites');
  const state: { handledLogs?: Record<string, string[]> } & Record<string, unknown> = json('sync-state.json') ?? { schemaVersion: 1, runs: {} };
  const handled = state.handledLogs ?? {};

  if (args[0] === '--handled') {
    const ids = (list: LogEntry[], had: string[] = []) => [...new Set([...had, ...list.map((x) => x.id)])].sort();
    state.handledLogs = { ...handled, meals: ids(meals, handled.meals), favorites: ids(favorites, handled.favorites), weighins: ids(weighins, handled.weighins) };
    writeFileSync(join(root, 'sync-state.json'), JSON.stringify(state, null, 2) + '\n');
    console.log('Marked all meals, favorites and weigh-ins as handled.');
  } else {
    // The cloud runs on UTC, so work out the user's own date.
    const settings = json<{ timezone?: string; body?: Body; nutritionTargets?: ChosenTargets }>('settings.json');
    const timeZone = settings?.timezone;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const facts = json<Facts>('profile/facts.json') ?? {};
    // The user may have filled in what was missing, in the app.
    facts.body = { ...settings?.body, ...facts.body };
    const usual = facts.training?.daysPerWeek;
    const goals = json<{ phase?: string | null; phaseSince?: string }>('goals.json');
    console.log(JSON.stringify(nutritionReport({
      meals, favorites, library, handled, facts,
      processed: folder<Processed>('processed/meals'),
      weighins,
      workouts: workouts(folder<LogEntry>('logs/workouts')),
      sessions: json<{ sessions?: PlanSession[] }>('plans/workout-plan.json')?.sessions ?? [],
      targets: json<Targets>('plans/nutrition-targets.json'),
      chosen: settings?.nutritionTargets,
      phase: goals?.phase ?? null,
      phaseSince: goals?.phaseSince,
      trainingDaysPerWeek: usual && (usual.min + usual.max) / 2,
    }, today, args.includes('--full')), null, 1));
  }
}
