// Decides the next weight and reps for an exercise. The phone uses this between syncs,
// and Claude uses it (through .hudfit/training.mjs) when writing a plan.
import type { ExerciseLog, Past, PlanExercise, Progression } from './workout.ts';

/** A workout rated this low or lower doesn't affect future weights. */
export const LOW_DAY = 2;

export interface Suggestion { weightLb: number; reps: number[]; up: boolean; why: string }
export interface NextSet { reps: number; weightLb: number | null; warmup?: boolean }

/** Sessions in a planned lighter week have IDs that start with this, so their weights don't become the new normal. */
export const DELOAD = 'deload-';

export const countsForProgress = ({ workout: w }: Past) => !(w.strengthRating && w.strengthRating <= LOW_DAY) && !w.plannedSessionId?.startsWith(DELOAD);

/** What to do after one workout. `planned` is how many sets the plan calls for, if known. */
export function suggest(rule: Progression, last: ExerciseLog, targetRpe = 8, planned = 0): Suggestion | null {
  const sets = last.sets.filter((s) => !s.warmup);
  if (!sets.length) return null;
  const top = Math.max(...sets.map((s) => s.weightLb));
  const n = planned || sets.length;
  const tooHard = (last.rpe ?? 0) > targetRpe;
  const climbing = rule.rule === 'double-progression';

  const reachedTop = sets.length >= n && sets.every((s) => s.reps >= rule.repMax);
  if (climbing && reachedTop && !tooHard && top > 0 && rule.incrementLb > 0) {
    return {
      weightLb: top + rule.incrementLb, reps: Array(n).fill(rule.repMin), up: true,
      why: `Up ${rule.incrementLb} lb, because you did ${rule.repMax} or more reps on every set last time.`,
    };
  }
  const reps = Array.from({ length: n }, (_, i) => {
    const did = sets[Math.min(i, sets.length - 1)].reps + (climbing && !tooHard ? 1 : 0);
    return Math.max(rule.repMin, Math.min(rule.repMax, did));
  });
  const why = !climbing || (reachedTop && !tooHard) ? 'Same as last time.'
    : tooHard ? 'Same weight, because last time felt harder than planned.'
    : 'Same weight. Try to add a rep.';
  return { weightLb: top, reps, up: false, why };
}

/**
 * The sets to do for a planned exercise. If it's been done since the plan was written, the weights
 * follow from that workout. Otherwise the plan's own weights are used. `past` is newest first.
 */
export function nextSets(x: PlanExercise, past: Past[], plan: { createdAt?: string; deload?: boolean }): { sets: NextSet[]; why?: string } {
  const counted = past.filter(countsForProgress);
  const usual = (counted[0] ?? past[0])?.exercise.sets.find((s) => !s.warmup)?.weightLb ?? null;
  const asPlanned = () => x.sets.map((s) => ({ ...s, weightLb: s.weightLb ?? (s.warmup ? null : usual) }));

  if (plan.deload || x.progression?.rule !== 'double-progression') return { sets: asPlanned() };
  const last = counted.find((p) => !plan.createdAt || Date.parse(p.workout.startedAt) > Date.parse(plan.createdAt));
  const working = x.sets.filter((s) => !s.warmup);
  const next = last && suggest(x.progression, last.exercise, x.targetRpe, working.length);
  if (!next) return { sets: asPlanned() };

  // Move every set by the same amount, so a plan with lighter and heavier sets keeps its shape.
  const planned = working.flatMap((s) => (s.weightLb === null ? [] : [s.weightLb]));
  const shift = planned.length ? next.weightLb - Math.max(...planned) : 0;
  let i = 0;
  const sets = x.sets.map((s) => (s.warmup ? s : { ...s, reps: next.reps[i++], weightLb: s.weightLb === null ? next.weightLb : Math.max(0, s.weightLb + shift) }));
  return { sets, why: next.why };
}
