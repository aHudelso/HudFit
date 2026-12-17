// How recovered each muscle is, for the body map. HudFit's own estimate, not a measurement.
// docs/science.md ("Muscle recovery") explains the numbers here and their sources.
import { inLibrary, MUSCLES, type Muscle } from './training.ts';
import type { LibraryExercise, Workout } from './workout.ts';

/**
 * Each set adds fatigue to the muscles it works: 1 for a main muscle and half for one that assists, more for a set
 * close to failure and less for an easy one. Fatigue halves every so many hours, so more work takes longer to clear.
 * These are the starting halving times. Arms and hamstrings take more damage from heavy lowering, squats slow people
 * down for up to 3 days, and muscles used all day (calves, forearms, core) are the most used to work.
 */
export const HALF_LIFE: Record<Muscle, number> = {
  chest: 26, back: 26, shoulders: 24, biceps: 26, triceps: 26, forearms: 20, core: 20, quads: 30, hamstrings: 32, glutes: 30, calves: 20,
};
/** Below this, a muscle is ready to train again. */
export const READY = 1.5;
/**
 * How soreness reports change a muscle's halving time: 10% a report, never below 0.6 or above 1.6 times its start,
 * using the last 90 days of reports, so it follows the user as they adapt.
 */
export const LEARN = { step: 0.1, min: 0.6, max: 1.6, days: 90 };
const HOUR = 3_600_000;

export type Level = 'worked' | 'sore' | 'recovering' | 'nearly' | 'ready';
/** Red right after hard work, then orange, yellow and grey, and green once it's ready. */
export const LEVELS: Record<Level, { label: string; color: string; from: number }> = {
  worked: { label: 'Just worked', color: '#ef4444', from: 4.5 },
  sore: { label: 'Recovering', color: '#f97316', from: 3 },
  recovering: { label: 'Partly recovered', color: '#eab308', from: 2 },
  nearly: { label: 'Nearly ready', color: '#94a3b8', from: READY },
  ready: { label: 'Ready', color: '#22c55e', from: 0 },
};

/** How much one set counts, by how hard it was (RPE). A set with no RPE counts as a normal hard set. */
export function effort(rpe: number | undefined): number {
  if (rpe === undefined) return 1;
  if (rpe >= 9.5) return 1.25;
  if (rpe >= 9) return 1.15;
  if (rpe >= 8) return 1;
  if (rpe >= 7) return 0.85;
  return 0.5;
}

export const levelOf = (fatigue: number): Level => (Object.keys(LEVELS) as Level[]).find((l) => fatigue >= LEVELS[l].from)!;

/** "Still sore" or "Feels fresh" for one muscle, from a soreness check-in. */
export interface SorenessReport { loggedAt: string; muscle: string; soreness: 'sore' | 'fresh' }

const zero = () => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;

/** Fatigue in each muscle at `now`, and when each was last worked. Looks back 7 days. */
function fatigueAt(workouts: Workout[], library: LibraryExercise[], now: number, halfLives: Record<Muscle, number>) {
  const fatigue = zero();
  const lastWorked = zero();
  for (const w of workouts) {
    const at = Date.parse(w.endedAt ?? w.startedAt);
    const hours = (now - at) / HOUR;
    if (!(hours >= 0) || hours > 7 * 24) continue;
    for (const x of w.exercises) {
      const found = inLibrary(library, x);
      if (!found?.primary?.length) continue;
      const load = x.sets.filter((s) => !s.warmup && s.reps > 0).length * effort(x.rpe);
      if (!load) continue;
      const add = (m: string, share: number) => {
        if (!(m in fatigue)) return;
        fatigue[m as Muscle] += load * share * 0.5 ** (hours / halfLives[m as Muscle]);
        lastWorked[m as Muscle] = Math.max(lastWorked[m as Muscle], at);
      };
      for (const m of found.primary) add(m, 1);
      for (const m of found.secondary ?? []) if (!found.primary.includes(m)) add(m, 0.5);
    }
  }
  return { fatigue, lastWorked };
}

export interface Learned {
  /** Each muscle's halving time for this user, in hours. */
  hours: Record<Muscle, number>;
  /** Soreness reports that changed it, in the last 90 days. */
  used: Record<Muscle, number>;
}

/**
 * Learns each muscle's halving time from soreness reports, oldest first. "Still sore" when the map would say
 * nearly ready or ready makes it 10% longer. "Feels fresh" while the map still says partly recovered or worse makes it
 * 10% shorter. A report that agrees with the map, or is about a muscle not worked in the last week, changes nothing.
 */
export function learnRecovery(workouts: Workout[], library: LibraryExercise[], reports: SorenessReport[], now: number): Learned {
  const factor = Object.fromEntries(MUSCLES.map((m) => [m, 1])) as Record<Muscle, number>;
  const used = zero();
  const hours = () => Object.fromEntries(MUSCLES.map((m) => [m, Math.round(HALF_LIFE[m] * factor[m] * 10) / 10])) as Record<Muscle, number>;
  const recent = reports
    .filter((r) => (MUSCLES as readonly string[]).includes(r.muscle) && (r.soreness === 'sore' || r.soreness === 'fresh'))
    .map((r) => ({ ...r, at: Date.parse(r.loggedAt) }))
    // The app's clock moves once a minute, so a report from just now can be a little ahead of it.
    .filter((r) => r.at <= now + 10 * 60_000 && now - r.at <= LEARN.days * 24 * HOUR)
    .sort((a, b) => a.at - b.at);
  for (const r of recent) {
    const m = r.muscle as Muscle;
    const { fatigue, lastWorked } = fatigueAt(workouts, library, r.at, hours());
    if (!lastWorked[m]) continue;
    const f = fatigue[m];
    const change = r.soreness === 'sore' && f < LEVELS.recovering.from ? 1 + LEARN.step : r.soreness === 'fresh' && f >= LEVELS.recovering.from ? 1 / (1 + LEARN.step) : 1;
    if (change === 1) continue;
    factor[m] = Math.min(LEARN.max, Math.max(LEARN.min, factor[m] * change));
    used[m]++;
  }
  return { hours: hours(), used };
}

export interface MuscleRecovery {
  fatigue: number; level: Level; readyAt: number | null;
  /** What the user said since the muscle was last worked, which wins over the estimate until it's worked again. */
  said?: 'sore' | 'fresh';
}

/**
 * Each muscle's fatigue now, its color, and when it should be ready (null if it already is). Looks back 7 days.
 * A soreness report since the muscle was last worked wins for 24 hours: sore shows it at least partly recovered,
 * and fresh shows it ready.
 */
export function muscleRecovery(workouts: Workout[], library: LibraryExercise[], now: number, halfLives: Record<Muscle, number> = HALF_LIFE, reports: SorenessReport[] = []): Record<Muscle, MuscleRecovery> {
  const { fatigue, lastWorked } = fatigueAt(workouts, library, now, halfLives);
  return Object.fromEntries(MUSCLES.map((m) => {
    const f = fatigue[m];
    const said = reports
      .filter((r) => r.muscle === m && Date.parse(r.loggedAt) > lastWorked[m] && Date.parse(r.loggedAt) <= now + 10 * 60_000 && now - Date.parse(r.loggedAt) < 24 * HOUR)
      .sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))[0]?.soreness;
    let level = levelOf(f);
    let readyAt = f >= READY ? now + Math.log2(f / READY) * halfLives[m] * HOUR : null;
    if (said === 'fresh') { level = 'ready'; readyAt = null; }
    if (said === 'sore' && (level === 'ready' || level === 'nearly')) level = 'recovering';
    return [m, { fatigue: Math.round(f * 10) / 10, level, readyAt, ...(said ? { said } : {}) }];
  })) as Record<Muscle, MuscleRecovery>;
}
