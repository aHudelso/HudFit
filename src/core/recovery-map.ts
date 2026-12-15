// How recovered each muscle is, for the body map. HudFit's own estimate, not a measurement.
import { inLibrary, MUSCLES, type Muscle } from './training.ts';
import type { LibraryExercise, Workout } from './workout.ts';

/**
 * Each set adds fatigue to the muscles it works: 1 for a main muscle and half for one that assists, more for a set
 * close to failure and less for an easy one. Fatigue halves every HALF_LIFE hours, so more work takes longer to clear:
 * about 1 day after 3 hard sets, 2 days after 6, and 3 days after 12.
 */
export const HALF_LIFE = 24;
/** Below this, a muscle is ready to train again. */
export const READY = 1.5;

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

export interface MuscleRecovery { fatigue: number; level: Level; readyAt: number | null }

/** Each muscle's fatigue now, its color, and when it should be ready (null if it already is). Looks back 7 days. */
export function muscleRecovery(workouts: Workout[], library: LibraryExercise[], now: number): Record<Muscle, MuscleRecovery> {
  const fatigue = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const w of workouts) {
    const at = Date.parse(w.endedAt ?? w.startedAt);
    const hours = (now - at) / 3_600_000;
    if (!(hours >= 0) || hours > 7 * 24) continue;
    const fade = 0.5 ** (hours / HALF_LIFE);
    for (const x of w.exercises) {
      const found = inLibrary(library, x);
      if (!found?.primary?.length) continue;
      const load = x.sets.filter((s) => !s.warmup && s.reps > 0).length * effort(x.rpe) * fade;
      for (const m of found.primary) if (m in fatigue) fatigue[m as Muscle] += load;
      for (const m of found.secondary ?? []) if (m in fatigue && !found.primary.includes(m)) fatigue[m as Muscle] += load / 2;
    }
  }
  return Object.fromEntries(MUSCLES.map((m) => {
    const f = fatigue[m];
    const readyAt = f >= READY ? now + Math.log2(f / READY) * HALF_LIFE * 3_600_000 : null;
    return [m, { fatigue: Math.round(f * 10) / 10, level: levelOf(f), readyAt }];
  })) as Record<Muscle, MuscleRecovery>;
}
