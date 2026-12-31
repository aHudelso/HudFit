import { localDate, localIso } from './dates.ts';
import type { LogEntry } from './db.ts';
import { ulid } from './ids.ts';

export type Rest = 'short' | 'medium' | 'long';
export interface SetLog { reps: number; weightLb: number; warmup?: boolean; note?: string }
export interface ExerciseLog { name: string; exerciseId?: string; rpe?: number; note?: string; sets: SetLog[]; swappedFrom?: { name: string; exerciseId?: string }; photos?: string[] }
export interface Workout extends LogEntry {
  startedAt: string; endedAt: string; exercises: ExerciseLog[];
  plannedSessionId?: string; rest?: Rest; strengthRating?: number; note?: string;
  /** The planned session's title when it started. */
  plannedTitle?: string;
  /** The user's own name for it, from Rename. */
  title?: string;
}

export interface LibraryExercise { id: string; name: string; aliases?: string[]; primary?: string[]; secondary?: string[]; region?: 'upper' | 'lower' | 'full' }

export interface Progression { rule: 'double-progression' | 'hold'; repMin: number; repMax: number; incrementLb: number }
export interface PlanExercise { exerciseId: string; name: string; sets: { reps: number; weightLb: number | null; warmup?: boolean }[]; targetRpe?: number; progression?: Progression; note?: string; substitutes?: { exerciseId: string; name: string }[] }
export interface PlanSession {
  id: string; date: string; kind: 'lift' | 'run' | 'recovery' | 'rest'; title: string; minutes?: number; adjusted?: string; note?: string;
  exercises?: PlanExercise[]; run?: { minutes: number; style: string; instructions?: string };
}

export interface WorkoutPlan { createdAt?: string; startDate?: string; endDate?: string; whyThisFits?: string; deload?: boolean; travel?: boolean; sessions: PlanSession[] }

/** A workout being logged right now. Only sets marked `done` are saved to the log. */
export interface DraftSet { reps: number | null; weightLb: number | null; warmup: boolean; note: string; done: boolean }
export interface DraftExercise { key: string; name: string; exerciseId?: string; rpe?: number; note: string; sets: DraftSet[]; targetRpe?: number; planNote?: string; substitutes?: { exerciseId: string; name: string }[];
  /** Set when it replaced a planned exercise for the day. */
  swappedFrom?: { name: string; exerciseId?: string };
  /** Photos of the equipment for an exercise the user added. `base64` is there until it's saved with the workout. */
  photos?: { path: string; base64?: string }[] }
export interface Draft {
  id: string; startedAt: string; lastSetAt?: string; rest: Rest; exercises: DraftExercise[]; strengthRating?: number; note: string;
  plannedSessionId?: string; plannedTitle?: string; title?: string; weighed?: number;
  /** Set when correcting a saved workout. */
  replaces?: string; endedAt?: string;
}

/** Drops entries that a later one deleted or replaced. */
export function current<T extends LogEntry>(entries: T[]): T[] {
  const gone = new Set(entries.map((e) => e.replaces));
  return entries.filter((e) => !e.deleted && !gone.has(e.id));
}

/** Finished workouts, newest first. Anything unreadable is skipped. */
export function workouts(entries: LogEntry[]): Workout[] {
  return (current(entries) as Workout[])
    .filter((w) => w.startedAt && Array.isArray(w.exercises) && w.exercises.every((x) => x?.name && Array.isArray(x.sets)))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

const LOWER = ['quads', 'hamstrings', 'glutes', 'calves'];
const REGION = { upper: 'Upper', lower: 'Lower', full: 'Full body' } as const;
const cap = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

/** What an exercise trains, such as "Lower - Quads", and its secondary muscles. Null if the library doesn't say. */
export function muscleLabel(library: LibraryExercise[], x: { name: string; exerciseId?: string }): { main: string; secondary: string } | null {
  const found = library.find((l) => l.id === x.exerciseId) ?? findExercise(library, x.name);
  const main = found?.primary?.[0];
  if (!found || !main) return null;
  const region = found.region ? REGION[found.region] : main === 'core' ? 'Core' : LOWER.includes(main) ? 'Lower' : 'Upper';
  const rest = [...found.primary!.slice(1), ...(found.secondary ?? [])].filter((m, i, all) => m !== main && all.indexOf(m) === i);
  return { main: region === 'Core' ? 'Core' : `${region} - ${cap(main)}`, secondary: rest.map(cap).join(', ') };
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Finds an exercise by its name, or by the user's own name for it. */
export function findExercise(library: LibraryExercise[], name: string): LibraryExercise | undefined {
  const n = norm(name);
  return library.find((x) => norm(x.name) === n || x.aliases?.some((a) => norm(a) === n));
}

/** What an exercise is grouped by in history, so different names for the same one are counted together. */
export function exerciseKey(library: LibraryExercise[], x: { name: string; exerciseId?: string }): string {
  return x.exerciseId ?? findExercise(library, x.name)?.id ?? norm(x.name);
}

export interface Past { workout: Workout; exercise: ExerciseLog }
export function history(all: Workout[], library: LibraryExercise[], key: string): Past[] {
  return all.flatMap((workout) => workout.exercises.filter((x) => exerciseKey(library, x) === key).map((exercise) => ({ workout, exercise })));
}

type Countable = { reps: number | null; weightLb: number | null; warmup?: boolean; done?: boolean };
/** Reps × weight, added up. Warm-ups and sets not done yet don't count. */
export function volume(sets: Countable[]): number {
  return sets.reduce((sum, s) => (s.warmup || s.done === false ? sum : sum + (s.reps ?? 0) * (s.weightLb ?? 0)), 0);
}
export const totalVolume = (exercises: { sets: Countable[] }[]) => exercises.reduce((sum, x) => sum + volume(x.sets), 0);

/** Estimated one-rep max (Epley). Null when no set is heavy enough to estimate from. */
export function est1rm(sets: SetLog[]): number | null {
  const best = Math.max(0, ...sets.filter((s) => !s.warmup && s.reps >= 1 && s.reps <= 12).map((s) => (s.reps === 1 ? s.weightLb : s.weightLb * (1 + s.reps / 30))));
  return best || null;
}

export function setText(s: { reps: number | null; weightLb: number | null }): string {
  return `${s.reps ?? '?'}×${s.weightLb === null ? '?' : s.weightLb || 'BW'}`;
}
export const minutes = (w: { startedAt: string; endedAt: string }) => Math.max(0, Math.round((Date.parse(w.endedAt) - Date.parse(w.startedAt)) / 60_000));

/** Reads a number the user typed. Null if it isn't one. */
export function num(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(n) && n >= 0 ? n : null;
}

// --- Drafts ---

export function newDraft(rest: Rest = 'medium'): Draft {
  return { id: ulid(), startedAt: localIso(), rest, exercises: [], note: '' };
}

const toDraftSet = (s: { reps: number; weightLb: number | null; warmup?: boolean }, done = false): DraftSet => ({ reps: s.reps, weightLb: s.weightLb, warmup: !!s.warmup, note: '', done });

/** An exercise with last time's sets filled in, ready to confirm. */
export function draftExercise(x: { name: string; exerciseId?: string }, last?: ExerciseLog): DraftExercise {
  return { key: ulid(), name: x.name, ...(x.exerciseId ? { exerciseId: x.exerciseId } : {}), note: '', sets: (last?.sets ?? []).map((s) => toDraftSet(s)) };
}

export function draftFromPlan(s: PlanSession, rest: Rest, next: (x: PlanExercise) => { sets: PlanExercise['sets']; why?: string }): Draft {
  return {
    ...newDraft(rest),
    plannedSessionId: s.id, plannedTitle: s.title,
    exercises: (s.exercises ?? []).map((x) => {
      const { sets, why } = next(x);
      return {
        ...draftExercise(x),
        sets: sets.map((p) => toDraftSet(p)),
        targetRpe: x.targetRpe, planNote: [why, x.note].filter(Boolean).join(' ') || undefined, substitutes: x.substitutes,
      };
    }),
  };
}

export function draftFromLog(w: Workout, rest: Rest): Draft {
  return { ...newDraft(rest), exercises: w.exercises.map((x) => draftExercise(x, x)) };
}

/** Opens a saved workout for correcting. */
export function draftToEdit(w: Workout): Draft {
  return {
    ...newDraft(w.rest), startedAt: w.startedAt, endedAt: w.endedAt, replaces: w.id, strengthRating: w.strengthRating, note: w.note ?? '', plannedSessionId: w.plannedSessionId, plannedTitle: w.plannedTitle, title: w.title,
    exercises: w.exercises.map((x) => ({
      ...draftExercise(x), rpe: x.rpe, note: x.note ?? '', sets: x.sets.map((s) => ({ ...toDraftSet(s, true), note: s.note ?? '' })),
      ...(x.swappedFrom ? { swappedFrom: x.swappedFrom } : {}), ...(x.photos?.length ? { photos: x.photos.map((path) => ({ path })) } : {}),
    })),
  };
}

export const doneSets = (d: Draft) => d.exercises.reduce((n, x) => n + x.sets.filter((s) => s.done).length, 0);
export const undoneSets = (d: Draft) => d.exercises.reduce((n, x) => n + x.sets.filter((s) => !s.done).length, 0);

/** Photos in a draft that still have to upload with it. */
export const newPhotos = (d: Draft) => d.exercises.flatMap((x) => (x.sets.some((s) => s.done) ? (x.photos ?? []) : [])).filter((p): p is { path: string; base64: string } => !!p.base64);

/** Turns a draft into a finished log, leaving out sets that weren't done. */
export function finish(d: Draft, now = new Date()): Record<string, unknown> {
  // If Finish was tapped long after the last set, the workout really ended at that set.
  const late = d.lastSetAt && now.getTime() - Date.parse(d.lastSetAt) > 30 * 60_000;
  const exercises: ExerciseLog[] = d.exercises.flatMap((x) => {
    const sets = x.sets.filter((s) => s.done && s.reps !== null).map((s) => ({
      reps: s.reps!, weightLb: s.weightLb ?? 0, ...(s.warmup ? { warmup: true } : {}), ...(s.note.trim() ? { note: s.note.trim() } : {}),
    }));
    if (!sets.length) return [];
    return [{
      name: x.name, ...(x.exerciseId ? { exerciseId: x.exerciseId } : {}), ...(x.rpe ? { rpe: x.rpe } : {}), ...(x.note.trim() ? { note: x.note.trim() } : {}),
      ...(x.swappedFrom ? { swappedFrom: x.swappedFrom } : {}), ...(x.photos?.length ? { photos: x.photos.map((p) => p.path) } : {}), sets,
    }];
  });
  return {
    id: d.id, date: d.startedAt.slice(0, 10), startedAt: d.startedAt, endedAt: d.endedAt ?? (late ? d.lastSetAt : localIso(now)), exercises, rest: d.rest,
    ...(d.strengthRating ? { strengthRating: d.strengthRating } : {}),
    ...(d.note.trim() ? { note: d.note.trim() } : {}),
    ...(d.plannedSessionId ? { plannedSessionId: d.plannedSessionId } : {}),
    ...(d.plannedTitle ? { plannedTitle: d.plannedTitle } : {}),
    ...(d.title ? { title: d.title } : {}),
    ...(d.replaces ? { replaces: d.replaces } : {}),
  };
}

/**
 * An entry's ID, then the IDs of the earlier versions it corrected, newest first. Things saved
 * against an earlier version, such as Claude's title or a Garmin file, still belong to it.
 */
export function lineage(entries: LogEntry[], id: string): string[] {
  const earlier = new Map(entries.map((e) => [e.id, typeof e.replaces === 'string' ? e.replaces : undefined]));
  const ids = [id];
  for (let r = earlier.get(id); r && !ids.includes(r); r = earlier.get(r)) ids.push(r);
  return ids;
}

export interface WorkoutTitle { workoutId: string; title: string; why?: string; createdAt?: string }

/**
 * What to call a logged workout: the user's own name for it, then Claude's (for this version or an
 * earlier one), then the planned title, then "Workout".
 */
export function workoutTitle(w: Workout, ids: string[], claude: WorkoutTitle[], sessions: { id: string; title: string }[] = []): { text: string; by: 'you' | 'claude' | 'plan' | 'none'; why?: string } {
  if (w.title?.trim()) return { text: w.title.trim(), by: 'you' };
  const c = ids.map((id) => claude.find((t) => t.workoutId === id && t.title?.trim())).find(Boolean);
  if (c) return { text: c.title.trim(), by: 'claude', ...(c.why ? { why: c.why } : {}) };
  const planned = w.plannedTitle ?? sessions.find((s) => s.id === w.plannedSessionId)?.title;
  return planned ? { text: planned, by: 'plan' } : { text: 'Workout', by: 'none' };
}

/** Whether a planned session has been logged. Session IDs can repeat from week to week, so the date has to be close too. */
export function isDone(s: PlanSession, all: Workout[]): boolean {
  return all.some((w) => w.plannedSessionId === s.id && Math.abs(Date.parse(w.date) - Date.parse(s.date)) < 5 * 86_400_000);
}

/** Planned sessions from today on, plus any lift missed earlier in the plan. */
export function upcoming(sessions: PlanSession[], all: Workout[], today = localDate()): PlanSession[] {
  return sessions
    .filter((s) => s.date >= today || (s.kind === 'lift' && !isDone(s, all) && Date.parse(today) - Date.parse(s.date) < 7 * 86_400_000))
    .sort((a, b) => a.date.localeCompare(b.date));
}
