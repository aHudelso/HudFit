// Training numbers: sets per muscle, trends, status and signs that a lighter week is due.
import { countsForProgress, suggest } from './progression.ts';
import { est1rm, exerciseKey, findExercise, history, isDone, setText, totalVolume, type LibraryExercise, type PlanSession, type Progression, type Workout, type WorkoutPlan } from './workout.ts';

export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'quads', 'hamstrings', 'glutes', 'calves'] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Hard sets per muscle each week (see docs/science.md). */
export const WEEKLY_SETS = { min: 10, max: 20 };
/** A set this hard or harder counts toward muscle growth. Sets with no RPE count too. */
const HARD_RPE = 7;

export const STATUS = {
  productive: ['Productive', "Your training is working and you're improving."],
  maintaining: ['Maintaining', "You're holding steady."],
  overreaching: ['Overreaching', "You're doing more than you're recovering from."],
  recovering: ['Recovering', "You're in a lighter period so your body can catch up."],
  detraining: ['Detraining', "You've trained too little recently to hold your progress."],
  'not-enough-data': ['Not enough data yet', 'This needs about two weeks of workouts.'],
} as const;
export type Status = keyof typeof STATUS;

const DAY = 86_400_000;
const daysAgo = (date: string, today: string) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);
const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
const round = (n: number | null, places = 1) => (n === null ? null : Number(n.toFixed(places)));

/** Workouts from the `days` days that ended `skip` days ago. */
export const within = (all: Workout[], today: string, days: number, skip = 0) =>
  all.filter((w) => {
    const d = daysAgo(w.date, today);
    return d >= skip && d < skip + days;
  });

export const inLibrary = (library: LibraryExercise[], x: { name: string; exerciseId?: string }) =>
  (x.exerciseId ? library.find((l) => l.id === x.exerciseId) : undefined) ?? findExercise(library, x.name);

/** Hard sets per muscle: 1 for each main muscle, and half for each one that assists. */
export function muscleSets(all: Workout[], library: LibraryExercise[]): { sets: Record<Muscle, number>; unmatched: string[] } {
  const sets = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const unmatched = new Set<string>();
  for (const x of all.flatMap((w) => w.exercises)) {
    const found = inLibrary(library, x);
    if (!found?.primary?.length) {
      unmatched.add(x.name);
      continue;
    }
    if (x.rpe !== undefined && x.rpe < HARD_RPE) continue;
    const n = x.sets.filter((s) => !s.warmup && s.reps > 0).length;
    for (const m of found.primary) if (m in sets) sets[m as Muscle] += n;
    for (const m of found.secondary ?? []) if (m in sets) sets[m as Muscle] += n / 2;
  }
  return { sets, unmatched: [...unmatched] };
}

export interface Week { from: string; to: string; workouts: number; sets: number; volumeLb: number; avgRpe: number | null; avgStrength: number | null }
/** 7-day blocks counting back from today, newest first. */
export function weeks(all: Workout[], today: string, count: number): Week[] {
  const date = (back: number) => new Date(Date.parse(today) - back * DAY).toISOString().slice(0, 10);
  return Array.from({ length: count }, (_, i) => {
    const ws = within(all, today, 7, i * 7);
    const xs = ws.flatMap((w) => w.exercises);
    return {
      from: date(i * 7 + 6), to: date(i * 7), workouts: ws.length,
      sets: xs.reduce((n, x) => n + x.sets.filter((s) => !s.warmup).length, 0),
      volumeLb: Math.round(totalVolume(xs)),
      avgRpe: round(mean(xs.flatMap((x) => x.rpe ?? []))),
      avgStrength: round(mean(ws.flatMap((w) => w.strengthRating ?? []))),
    };
  });
}

/**
 * How an exercise's estimated 1RM is changing: the best of the last two workouts against the rest of
 * the past 8 weeks, in percent. Null until there are three to compare.
 */
export function trend(all: Workout[], library: LibraryExercise[], key: string, today: string): number | null {
  const values = history(within(all, today, 56), library, key).filter(countsForProgress).flatMap((p) => est1rm(p.exercise.sets) ?? []);
  if (values.length < 3) return null;
  const before = Math.max(...values.slice(2));
  return round(((Math.max(values[0], values[1]) - before) / before) * 100);
}

const keysIn = (all: Workout[], library: LibraryExercise[]) => [...new Set(all.flatMap((w) => w.exercises.map((x) => exerciseKey(library, x))))];
const trends = (all: Workout[], library: LibraryExercise[], today: string) =>
  keysIn(within(all, today, 21), library).flatMap((k) => trend(all, library, k, today) ?? []);

/** Signs of fatigue. Two or more suggest a deload. */
export function fatigueSigns(all: Workout[], library: LibraryExercise[], today: string): string[] {
  const signs: string[] = [];
  const rpes = (ws: Workout[]) => ws.flatMap((w) => w.exercises.flatMap((x) => x.rpe ?? []));
  const [now, before] = [rpes(within(all, today, 14)), rpes(within(all, today, 14, 14))];
  if (now.length >= 4 && before.length >= 4 && mean(now)! - mean(before)! >= 1) signs.push(`Effort is up: average RPE went from ${round(mean(before))} to ${round(mean(now))}.`);

  const ratings = within(all, today, 14).flatMap((w) => w.strengthRating ?? []).slice(0, 3);
  if (ratings.length === 3 && mean(ratings)! <= 2) signs.push('The last 3 workouts were rated low for strength.');

  const t = trends(all, library, today);
  const down = t.filter((p) => p <= -3).length;
  if (t.length >= 2 && down >= t.length / 2) signs.push(`${down} of ${t.length} lifts are getting weaker.`);

  const recent = weeks(all, today, 12);
  const typical = mean(recent.filter((w) => w.workouts).map((w) => w.volumeLb)) ?? 0;
  const easy = recent.findIndex((w) => w.workouts < 2 || w.volumeLb < typical * 0.6);
  const streak = easy < 0 ? recent.length : easy;
  if (streak >= 8) signs.push(`${streak}${easy < 0 ? ' or more' : ''} weeks of steady training without a lighter one.`);
  return signs;
}

export function trainingStatus(all: Workout[], library: LibraryExercise[], today: string, deloading = false): Status {
  const days = all.map((w) => daysAgo(w.date, today)).filter((d) => d >= 0);
  if (days.length < 3 || Math.max(...days) < 13) return 'not-enough-data';
  if (Math.min(...days) >= 14) return 'detraining';
  if (deloading) return 'recovering';
  if (fatigueSigns(all, library, today).length >= 2) return 'overreaching';
  const t = trends(all, library, today);
  const up = t.filter((p) => p >= 2).length;
  return up > t.filter((p) => p <= -2).length ? 'productive' : 'maintaining';
}

/** The usual rule, for exercises the plan doesn't cover yet. */
function usualRule(x: LibraryExercise | undefined): Progression {
  const legs = ['quads', 'hamstrings', 'glutes'];
  const lower = x?.region ? x.region === 'lower' : !!x?.primary?.some((m) => legs.includes(m));
  return { rule: 'double-progression', repMin: 8, repMax: 12, incrementLb: lower ? 10 : 5 };
}

/** Everything Claude needs to plan training, worked out from the logs. */
export function trainingReport(all: Workout[], library: LibraryExercise[], plan: WorkoutPlan, today: string) {
  const sessions: PlanSession[] = plan.sessions ?? [];
  const planned = new Map(sessions.flatMap((s) => s.exercises ?? []).map((x) => [x.exerciseId, x]));
  const [w7, w14] = [7, 14].map((n) => muscleSets(within(all, today, n), library));
  const deloading = !!plan.deload && !!plan.endDate && plan.endDate >= today;
  const signs = fatigueSigns(all, library, today);

  return {
    today,
    suggestedStatus: trainingStatus(all, library, today, deloading),
    deload: { suggested: signs.length >= 2 && !deloading, signs },
    weeks: weeks(all, today, 6),
    hardSetsPerMuscle: Object.fromEntries(MUSCLES.map((m) => [m, { last7Days: w7.sets[m], last14Days: w14.sets[m] }])),
    exercisesNotInLibrary: muscleSets(all, library).unmatched,
    exercises: keysIn(within(all, today, 42), library).map((key) => {
      const past = history(all, library, key);
      const { workout, exercise } = past[0];
      const x = planned.get(key);
      const rms = past.map((p) => est1rm(p.exercise.sets) ?? 0);
      const basis = past.find(countsForProgress);
      const next = basis && suggest(x?.progression ?? usualRule(inLibrary(library, exercise)), basis.exercise, x?.targetRpe);
      return {
        id: key, name: exercise.name, timesDone: past.length, lastDate: workout.date,
        lastSets: exercise.sets.map((s) => (s.warmup ? `(${setText(s)} warm-up)` : setText(s))).join(', '),
        ...(exercise.rpe ? { rpe: exercise.rpe } : {}),
        ...(workout.strengthRating ? { dayRating: workout.strengthRating } : {}),
        ...(rms[0] ? { est1rmLb: Math.round(rms[0]) } : {}),
        trendPercent: trend(all, library, key, today),
        ...(past.length > 1 && rms[0] > Math.max(...rms.slice(1)) ? { personalRecord: true } : {}),
        ...(next ? { next: { weightLb: next.weightLb, reps: next.reps.join(', '), why: next.why } } : {}),
      };
    }),
    notes: within(all, today, 14).flatMap((w) => [
      ...(w.note ? [{ date: w.date, about: 'workout', note: w.note }] : []),
      ...w.exercises.flatMap((x) => [
        ...(x.note ? [{ date: w.date, about: x.name, note: x.note }] : []),
        ...x.sets.flatMap((s, i) => (s.note ? [{ date: w.date, about: `${x.name}, set ${i + 1} (${setText(s)})`, note: s.note }] : [])),
      ]),
    ]),
    currentPlan: sessions.length
      ? { createdAt: plan.createdAt, endDate: plan.endDate, deload: !!plan.deload, sessions: sessions.map((s) => ({ id: s.id, date: s.date, kind: s.kind, title: s.title, ...(s.kind === 'lift' ? { done: isDone(s, all) } : {}) })) }
      : null,
  };
}
