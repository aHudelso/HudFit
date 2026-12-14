// Streaks, worked out on the phone from the logs. There's deliberately none for calories.
import type { MealView } from './nutrition.ts';
import { dayTotals } from './nutrition.ts';

export interface Streak { current: number; best: number }
/** `skip` neither adds to a streak nor breaks it: it isn't over yet, or there's no data. */
type Result = 'hit' | 'miss' | 'skip';

/** Counts a streak. `results` goes from oldest to newest. More than `maxSkips` in a row breaks it. */
export function countStreak(results: Result[], maxSkips = 2): Streak {
  let current = 0, best = 0, skips = 0;
  for (const r of results) {
    if (r === 'hit') best = Math.max(best, ++current);
    skips = r === 'skip' ? skips + 1 : 0;
    if (r === 'miss' || skips > maxSkips) current = 0;
  }
  return { current, best };
}

const DAY = 86_400_000;
const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
/** The Monday of that date's week. */
export const monday = (date: string) => addDays(date, -((new Date(Date.parse(date)).getUTCDay() + 6) % 7));

/** Every date from the earliest one given until today, or none if there isn't one. */
function since(dates: Iterable<string>, today: string, step = 1, from = (d: string) => d): string[] {
  const first = [...dates].filter((d) => d <= today).sort()[0];
  const out: string[] = [];
  if (first) for (let d = from(first); d <= today; d = addDays(d, step)) out.push(d);
  return out;
}

/** A night counts if its sleep score is at least this… */
export const SLEEP_SCORE = 80;
/** …or if it was longer than this many minutes. */
export const SLEEP_LONG = 480;
/** Close enough to the protein target to count. */
export const PROTEIN_SHARE = 0.9;

export interface Night { minutes?: number; score?: number }

export interface StreakData {
  /** Days with a workout or a run. */
  training: Set<string>;
  /** Workouts a week that count as a good week. */
  perWeek: number;
  meals: MealView[];
  proteinTarget: number | null;
  /** Each night's sleep, by date. Check-ins have minutes but no score. */
  sleep: Map<string, Night>;
}

/** Each is null until there's something to count. */
export function streaks(d: StreakData, today: string) {
  const inWeek = (start: string) => [...d.training].filter((t) => monday(t) === start && t <= today).length;
  const weeks = since(d.training, today, 7, monday);
  const thisWeek = inWeek(monday(today));
  const workouts = weeks.length ? { ...countStreak(weeks.map((w) => (inWeek(w) >= d.perWeek ? 'hit' : w === monday(today) ? 'skip' : 'miss'))), thisWeek, perWeek: d.perWeek } : null;

  const byDay = new Map<string, MealView[]>();
  for (const m of d.meals) byDay.set(m.meal.date, [...(byDay.get(m.meal.date) ?? []), m]);
  const proteinDay = (date: string): Result => {
    const t = dayTotals(byDay.get(date) ?? []);
    if (t.total.proteinG >= d.proteinTarget! * PROTEIN_SHARE) return 'hit';
    return date === today || t.pending ? 'skip' : 'miss';
  };
  const eaten = [...byDay].filter(([, ms]) => ms.some((m) => m.meal.status === 'eaten')).map(([date]) => date);
  const protein = d.proteinTarget && eaten.length ? countStreak(since(eaten, today).map(proteinDay)) : null;

  const nights = since(d.sleep.keys(), today).map((date): Result => {
    const n = d.sleep.get(date);
    if (n?.minutes === undefined && n?.score === undefined) return 'skip';
    return (n.score ?? 0) >= SLEEP_SCORE || (n.minutes ?? 0) > SLEEP_LONG ? 'hit' : 'miss';
  });
  return { workouts, protein, sleep: nights.length ? countStreak(nights) : null };
}
