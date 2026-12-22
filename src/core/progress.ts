// The Progress page and the weekly check-in: trends over weeks, worked out on the phone.
import { addDays, type Weighin } from './nutrition.ts';
import { MUSCLES, muscleSets, within, type Muscle } from './training.ts';
import { current, est1rm, exerciseKey, history, type LibraryExercise, type Workout } from './workout.ts';
import type { LogEntry } from './db.ts';
import { isCardio, isRun, type GarminDay } from './garmin.ts';
import { countsForProgress } from './progression.ts';

const DAY = 864e5;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

/** The Thursday on or before `date`. It names the check-in week, which runs Thursday to Wednesday. */
export const weekOf = (date: string) => addDays(date, -((weekday(date) + 3) % 7));

export interface WeeklyCheckin extends LogEntry { when: 'weekly'; week: string; skipped?: true; feel?: number; text?: string; upcoming?: string; answers?: { questionId: string; question: string; text: string }[] }
export interface WeeklyQuestions { week: string; createdAt: string; questions: { id: string; text: string; why?: string }[] }
export interface WeeklySummary {
  week: string; from: string; to: string; createdAt: string; checkin: 'answered' | 'skipped' | 'none';
  headline: string; text: string; highlights?: string[]; nextWeek?: string[];
  numbers?: { workouts?: number; planned?: number; hardSets?: number; volumeLb?: number; avgKcal?: number; avgProteinG?: number; weightChangeLb?: number };
}

/**
 * The week whose check-in is open today, or null. It opens on Thursday once there's a full week of
 * workouts before it, and stays open until it's answered or skipped, or the week ends on Wednesday.
 */
export function openCheckin(today: string, workouts: Workout[], checkins: { when?: string; week?: string }[]): string | null {
  const week = weekOf(today);
  const first = workouts.reduce<string | null>((min, w) => (!min || w.date < min ? w.date : min), null);
  if (!first || first > addDays(week, -7)) return null;
  return checkins.some((c) => c.when === 'weekly' && c.week === week) ? null : week;
}

/** Claude's summaries, newest first. */
export function summaries(files: Record<string, unknown>): WeeklySummary[] {
  return Object.entries(files)
    .filter(([p, s]) => /^coach\/weekly\/[^/]+\.json$/.test(p) && !!s && typeof (s as WeeklySummary).week === 'string' && typeof (s as WeeklySummary).text === 'string')
    .map(([, s]) => s as WeeklySummary)
    .sort((a, b) => b.week.localeCompare(a.week));
}

/** Hard sets per muscle in each 7-day block counting back from today, newest first. Secondary muscles count half. */
export function muscleWeeks(all: Workout[], library: LibraryExercise[], today: string, count: number): { to: string; sets: Record<Muscle, number> }[] {
  return Array.from({ length: count }, (_, i) => ({ to: addDays(today, -i * 7), sets: muscleSets(within(all, today, 7, i * 7), library).sets }));
}

/** Muscles that were trained at all in these weeks, in body order. */
export const trainedMuscles = (ws: { sets: Record<Muscle, number> }[]) => MUSCLES.filter((m) => ws.some((w) => w.sets[m] > 0));

export interface Point { date: string; value: number }

/** Estimated 1RM at each workout with the exercise, oldest first. */
export function liftSeries(all: Workout[], library: LibraryExercise[], key: string): Point[] {
  return history(current(all), library, key)
    .flatMap((p) => { const e = est1rm(p.exercise.sets); return e ? [{ date: p.workout.date, value: Math.round(e) }] : []; })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Exercises with an estimated 1RM, most often done first. */
export function lifts(all: Workout[], library: LibraryExercise[]): { key: string; name: string; count: number }[] {
  const by = new Map<string, { key: string; name: string; count: number }>();
  for (const w of current(all)) for (const x of w.exercises) {
    if (!est1rm(x.sets)) continue;
    const key = exerciseKey(library, x);
    const e = by.get(key) ?? { key, name: library.find((l) => l.id === key)?.name ?? x.name, count: 0 };
    e.count++;
    by.set(key, e);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Weigh-ins from the last `days` days (one per day, the latest), with a 7-day average for the trend line. */
export function weightSeries(weighins: Weighin[], today: string, days: number): { readings: Point[]; average: Point[] } {
  const byDay = new Map<string, number>();
  for (const w of [...current(weighins)].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt))) if (w.weightLb > 0) byDay.set(w.date, w.weightLb);
  const all = [...byDay].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
  const from = addDays(today, -days + 1);
  const readings = all.filter((p) => p.date >= from && p.date <= today);
  const average = readings.map((p) => {
    const near = all.filter((q) => q.date <= p.date && Date.parse(p.date) - Date.parse(q.date) < 7 * DAY);
    return { date: p.date, value: Math.round((near.reduce((n, q) => n + q.value, 0) / near.length) * 10) / 10 };
  });
  return { readings, average };
}

export interface WeeklyDue {
  /** The check-in that's open now, or opens next. */
  checkinWeek: string; checkinOpen: boolean;
  /** Set when Claude should write `coach/weekly-questions.json` for this week. */
  writeQuestions: string | null;
  /** Summaries to write now, with the days each covers. */
  summaries: { week: string; from: string; to: string; checkin: 'answered' | 'skipped' | 'none'; checkinId?: string }[];
}

/**
 * What the sync owes the weekly check-in. A week's summary is due once its check-in is answered or
 * skipped, or, if neither, once the week is over. It covers the 7 days before the check-in opened.
 */
export function weeklyDue(today: string, workouts: { date: string }[], checkins: WeeklyCheckin[] | { id: string; when?: string; week?: string; skipped?: boolean }[], summaryWeeks: string[], questionsWeek?: string): WeeklyDue {
  const week = weekOf(today);
  const last = addDays(week, -7);
  const first = workouts.reduce<string | null>((min, w) => (!min || w.date < min ? w.date : min), null);
  const ready = (w: string) => !!first && first <= addDays(w, -7);
  const given = (w: string) => (checkins as { id: string; when?: string; week?: string; skipped?: boolean }[]).find((c) => c.when === 'weekly' && c.week === w);
  const due = (w: string) => {
    const c = given(w);
    return { week: w, from: addDays(w, -7), to: addDays(w, -1), checkin: c ? (c.skipped ? 'skipped' : 'answered') : 'none', ...(c ? { checkinId: c.id } : {}) } as const;
  };
  const summaries = [
    ...(ready(last) && !summaryWeeks.includes(last) ? [due(last)] : []),
    ...(ready(week) && given(week) && !summaryWeeks.includes(week) ? [due(week)] : []),
  ];
  const checkinWeek = ready(week) && !given(week) ? week : addDays(week, 7);
  return { checkinWeek, checkinOpen: checkinWeek === week, writeQuestions: ready(checkinWeek) && questionsWeek !== checkinWeek ? checkinWeek : null, summaries };
}

// --- Plateaus ---

/** A lift with no new best in this many weeks is flagged. */
export const STALL_WEEKS = 4;
/** A drop this big, in percent, is flagged in any phase. */
const DROP = 5;
export type LiftState = 'progressing' | 'stalled' | 'holding' | 'dropping';
export interface LiftCheck {
  key: string; name: string; state: LiftState;
  /** Best estimated 1RM before the last 4 weeks (within 6 months), and the best since. */
  beforeLb: number; recentLb: number; changePercent: number;
  /** Workouts with this lift in the last 4 weeks. */
  workouts: number;
}
const ORDER: LiftState[] = ['dropping', 'stalled', 'holding', 'progressing'];

/**
 * Lifts done at least 3 times in the last 4 weeks, with earlier history to compare. A lift is progressing
 * if its best estimated 1RM in those weeks beats the earlier best. Otherwise it's stalled, or holding in a
 * cut, where keeping strength is the goal. Dropping 5% or more is flagged in any phase. Days rated low
 * and lighter weeks don't count, as for the progression engine.
 */
export function liftChecks(all: Workout[], library: LibraryExercise[], today: string, phase: string | null | undefined): LiftCheck[] {
  const since = addDays(today, -STALL_WEEKS * 7);
  const oldest = addDays(today, -182);
  return lifts(all, library).flatMap(({ key, name }): LiftCheck[] => {
    const points = history(current(all), library, key).filter(countsForProgress)
      .flatMap((p) => { const e = est1rm(p.exercise.sets); return e && p.workout.date <= today && p.workout.date > oldest ? [{ date: p.workout.date, value: Math.round(e) }] : []; });
    const recent = points.filter((p) => p.date > since);
    const before = points.filter((p) => p.date <= since);
    if (recent.length < 3 || !before.length) return [];
    const [beforeLb, recentLb] = [Math.max(...before.map((p) => p.value)), Math.max(...recent.map((p) => p.value))];
    const changePercent = Math.round(((recentLb - beforeLb) / beforeLb) * 1000) / 10;
    const state: LiftState = recentLb > beforeLb ? 'progressing' : changePercent <= -DROP ? 'dropping' : phase === 'cutting' ? 'holding' : 'stalled';
    return [{ key, name, state, beforeLb, recentLb, changePercent, workouts: recent.length }];
  }).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name));
}

// --- Cardio ---

/** Garmin's VO2 max estimates, oldest first. */
export const vo2Series = (days: GarminDay[], today: string): Point[] =>
  days.filter((d) => d.vo2max !== undefined && d.date <= today).map((d) => ({ date: d.date, value: d.vo2max! })).sort((a, b) => a.date.localeCompare(b.date));

/** Run miles and cardio minutes in each 7-day block counting back from today, oldest first, starting with the first block Garmin has days for. */
export function cardioWeeks(days: GarminDay[], today: string, count: number): { to: string; runMiles: number; cardioMinutes: number }[] {
  const first = days.reduce<string | null>((min, d) => (!min || d.date < min ? d.date : min), null);
  if (!first) return [];
  return Array.from({ length: count }, (_, i) => addDays(today, -i * 7)).reverse()
    .filter((to) => to >= first)
    .map((to) => {
      const acts = days.filter((d) => d.date <= to && d.date > addDays(to, -7)).flatMap((d) => d.activities ?? []);
      return {
        to,
        runMiles: Math.round(acts.filter(isRun).reduce((n, a) => n + (a.distanceMi ?? 0), 0) * 10) / 10,
        cardioMinutes: Math.round(acts.filter(isCardio).reduce((n, a) => n + (a.minutes ?? 0), 0)),
      };
    });
}
