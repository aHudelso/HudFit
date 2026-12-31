// Which logged workouts get a Garmin activity file with HudFit's sets in it, and what goes in each.
import type { Activity, GarminDay } from './garmin.ts';
import { CATEGORIES, guessCategory, type Category, type FitSet } from './fit.ts';
import { lineage, type LibraryExercise, type Workout } from './workout.ts';

export interface GarminFile {
  workoutId: string; activityId: string; date: string; path: string; name: string; createdAt: string;
  watchSets: number; hudfitSets: number; filled: number;
}
export interface GarminFiles { schemaVersion: 1; files: GarminFile[] }

/** How far back to look for workouts that don't have a file yet. */
export const MERGE_DAYS = 7;
/** A workout and an activity this far apart (in minutes) aren't the same session. */
const NEAR = 180;

export const isStrength = (a: Activity) => /strength/.test(a.type);

export interface Match { workout: Workout; activity: Activity }

/** Pairs each recent workout without a file with the watch's strength activity that started closest to it. */
export function toMerge(workouts: Workout[], days: GarminDay[], index: GarminFiles, today: string): Match[] {
  const from = new Date(Date.parse(today) - MERGE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const done = new Set(index.files.map((f) => f.workoutId));
  const used = new Set(index.files.map((f) => f.activityId));
  const out: Match[] = [];
  for (const workout of [...workouts].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    if (done.has(workout.id) || workout.date < from || workout.date > today || !workout.exercises.some((x) => x.sets.length)) continue;
    const start = Date.parse(workout.startedAt);
    const candidates = days.filter((d) => d.date === workout.date).flatMap((d) => d.activities ?? [])
      .filter((a) => isStrength(a) && !used.has(a.id) && Math.abs(Date.parse(a.startedAt) - start) <= NEAR * 60_000)
      .sort((a, b) => Math.abs(Date.parse(a.startedAt) - start) - Math.abs(Date.parse(b.startedAt) - start));
    if (!candidates.length) continue;
    used.add(candidates[0].id);
    out.push({ workout, activity: candidates[0] });
  }
  return out;
}

const sameSets = (a: Workout, b: Workout) => JSON.stringify(a.exercises) === JSON.stringify(b.exercises) && a.startedAt === b.startedAt;

/**
 * Moves each file to the newest version of its workout when only the name or notes changed, such as
 * after Rename, so the file isn't remade or lost. `entries` are every workout log, replaced ones included.
 */
export function carryOver(index: GarminFiles, workouts: Workout[], entries: Workout[]): GarminFiles {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const files = index.files.map((f) => {
    if (workouts.some((w) => w.id === f.workoutId)) return f;
    const old = byId.get(f.workoutId);
    const now = workouts.find((w) => lineage(entries, w.id).includes(f.workoutId));
    return old && now && Array.isArray(old.exercises) && sameSets(old, now) ? { ...f, workoutId: now.id } : f;
  });
  return { ...index, files };
}

/** Index entries whose workout was since changed or deleted. Their files are out of date. */
export const outdated = (index: GarminFiles, workouts: Workout[]) => {
  const ids = new Set(workouts.map((w) => w.id));
  return index.files.filter((f) => !ids.has(f.workoutId));
};

export type GarminLibraryExercise = LibraryExercise & { garmin?: Category };

/** Every set HudFit logged, warm-ups included, in the order they were done. */
export function fitSets(workout: Workout, library: GarminLibraryExercise[]): FitSet[] {
  return workout.exercises.flatMap((x) => {
    const known = library.find((l) => l.id === x.exerciseId);
    const category = known?.garmin && known.garmin in CATEGORIES ? known.garmin : guessCategory(x.name);
    return x.sets.map((s) => ({ exercise: x.name, category, reps: s.reps, weightLb: s.weightLb }));
  });
}

export const filePath = (w: Workout) => `external/garmin-files/${w.date}-${w.id}.fit`;
