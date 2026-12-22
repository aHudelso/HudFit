// Garmin numbers: turns Garmin's answers into HudFit's daily files, and works out recovery and cardio status.
// The phone uses this to show them, and Claude uses it through .hudfit/garmin.mjs.

export interface Activity { id: string; type: string; startedAt: string; minutes?: number; distanceMi?: number; avgHr?: number; load?: number }
export interface GarminDay {
  schemaVersion: 1; date: string; pulledAt: string;
  sleep?: { score?: number; minutes?: number; needMinutes?: number };
  hrv?: { status?: string; lastNightMs?: number; weeklyAvgMs?: number; normalLowMs?: number; normalHighMs?: number };
  bodyBattery?: { high?: number; low?: number; atWake?: number };
  stressAvg?: number; restingHr?: number; steps?: number; intensityMinutes?: number; vo2max?: number;
  activities?: Activity[];
}
/** Recovery numbers the user typed in, for when Garmin isn't available. */
export interface Manual { sleepScore?: number; sleepHours?: number; hrvStatus?: string }

const DAY = 86_400_000;
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
const round = (n: number | null, places = 0) => (n === null ? null : Number(n.toFixed(places)));

export const hoursText = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`);

// --- Reading Garmin's answers ---

/** What Garmin sent back for each kind of data. Left out if it couldn't be read. */
export interface Raw { sleep?: unknown; hrv?: unknown; summaries?: unknown; vo2max?: unknown; activities?: unknown; today?: unknown; lastSleep?: unknown }

// Nothing about the shape of Garmin's answers is trusted.
type Any = Record<string, any>;
const obj = (x: unknown): Any => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Any) : {});
const list = (x: unknown): Any[] => (Array.isArray(x) ? x.map(obj) : []);

/** A sensible number, or nothing. Garmin uses negative numbers to mean "not measured". */
function number(x: unknown, { min = 0, max = Infinity, places = 0, scale = 1 } = {}): number | undefined {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0) return undefined;
  const n = Number((x * scale).toFixed(places));
  return n >= min && n <= max ? n : undefined;
}
const word = (x: unknown) => (typeof x === 'string' && x && !/^(none|invalid|unknown)$/i.test(x) ? x.toLowerCase() : undefined);

/** Garmin's "2030-01-15 18:30:00" in local time and GMT, as one time with its offset. */
function startTime(local: unknown, gmt: unknown): string | null {
  const at = (x: unknown) => (typeof x === 'string' ? Date.parse(`${x.slice(0, 19).replace(' ', 'T')}Z`) : NaN);
  const l = at(local);
  if (Number.isNaN(l)) return null;
  const offset = Number.isNaN(at(gmt)) ? 0 : Math.round((l - at(gmt)) / 60_000);
  const two = (n: number) => String(n).padStart(2, '0');
  const zone = offset ? `${offset < 0 ? '-' : '+'}${two(Math.floor(Math.abs(offset) / 60))}:${two(Math.abs(offset) % 60)}` : 'Z';
  return `${new Date(l).toISOString().slice(0, 19)}${zone}`;
}

/** Drops empty values and empty groups. */
function tidy<T>(x: T): T {
  const out: Any = {};
  for (const [k, v] of Object.entries(x as Any)) {
    const value = v && typeof v === 'object' && !Array.isArray(v) ? tidy(v) : v;
    if (value === undefined || (value && typeof value === 'object' && !Object.keys(value).length)) continue;
    out[k] = value;
  }
  return out as T;
}

/**
 * Garmin's answers as one entry per day. Activity names and GPS locations are left out on purpose,
 * because they can show where someone lives.
 */
export function toDays(raw: Raw, from: string, to: string, pulledAt: string): GarminDay[] {
  const days = new Map<string, GarminDay>();
  const day = (date: unknown): GarminDay | null => {
    if (typeof date !== 'string') return null;
    const d = date.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < from || d > to) return null;
    if (!days.has(d)) days.set(d, { schemaVersion: 1, date: d, pulledAt });
    return days.get(d)!;
  };

  const one = obj(raw.lastSleep);
  for (const s of [...list(raw.sleep), obj(one.dailySleepDTO ?? one)]) {
    const minutes = number(s.sleepTimeSeconds, { min: 1, max: 1440, scale: 1 / 60 });
    const d = minutes ? day(s.calendarDate) : null;
    if (!d) continue;
    d.sleep = { ...d.sleep, ...tidy({ score: number(obj(obj(s.sleepScores).overall).value, { min: 1, max: 100 }), minutes, needMinutes: number(obj(s.sleepNeed).actual, { min: 1, max: 1440 }) }) };
  }
  for (const h of list(obj(raw.hrv).hrvSummaries)) {
    const d = day(h.calendarDate);
    if (d) d.hrv = { status: word(h.status), lastNightMs: number(h.lastNightAvg, { min: 1 }), weeklyAvgMs: number(h.weeklyAvg, { min: 1 }), normalLowMs: number(obj(h.baseline).balancedLow, { min: 1 }), normalHighMs: number(obj(h.baseline).balancedUpper, { min: 1 }) };
  }
  for (const s of list(Array.isArray(raw.summaries) ? raw.summaries : obj(raw.summaries).data)) {
    const d = day(s.calendarDate);
    if (!d) continue;
    const [moderate, vigorous] = [number(obj(s.intensityMinutes).moderate), number(obj(s.intensityMinutes).vigorous)];
    d.bodyBattery = { high: number(obj(s.bodyBattery).maxValue, { max: 100 }), low: number(obj(s.bodyBattery).minValue, { max: 100 }) };
    d.stressAvg = number(obj(s.stress).avgLevel, { max: 100 });
    d.restingHr = number(obj(s.heartRate).restingValue, { min: 1 });
    d.steps = number(obj(obj(s.movement).steps).value);
    // Garmin counts a vigorous minute twice.
    if (moderate !== undefined || vigorous !== undefined) d.intensityMinutes = (moderate ?? 0) + 2 * (vigorous ?? 0);
  }
  const now = obj(raw.today);
  const wake = number(now.bodyBatteryAtWakeTime, { max: 100 });
  const woke = wake === undefined ? null : day(now.calendarDate);
  if (woke) woke.bodyBattery = { ...woke.bodyBattery, atWake: wake };

  for (const v of list(raw.vo2max)) {
    const g = obj(v.generic);
    const d = day(g.calendarDate);
    if (d) d.vo2max = number(g.vo2MaxPreciseValue ?? g.vo2MaxValue, { min: 1, places: 1 });
  }
  for (const a of list(raw.activities)) {
    const startedAt = startTime(a.startTimeLocal, a.startTimeGMT);
    const type = word(typeof a.activityType === 'string' ? a.activityType : obj(a.activityType).typeKey);
    const d = startedAt ? day(startedAt) : null;
    if (!d || !type || a.activityId === undefined) continue;
    (d.activities ??= []).push(tidy({
      id: String(a.activityId), type, startedAt: startedAt!,
      minutes: number(a.duration, { min: 1, scale: 1 / 60 }),
      distanceMi: number(a.distance, { min: 0.01, scale: 1 / 1609.344, places: 2 }),
      avgHr: number(a.averageHR, { min: 1 }), load: number(a.activityTrainingLoad, { min: 1 }),
    }));
  }
  return [...days.values()].map((d) => tidy(d)).filter((d) => Object.keys(d).length > 3).sort((a, b) => a.date.localeCompare(b.date));
}

/** Adds new numbers to a saved day, keeping any that weren't sent this time. */
export function mergeDay(old: GarminDay | null, next: GarminDay): GarminDay {
  if (!old) return next;
  const group = <K extends 'sleep' | 'hrv' | 'bodyBattery'>(k: K) => (old[k] || next[k] ? { [k]: { ...old[k], ...next[k] } } : {});
  const merged = { ...old, ...next, ...group('sleep'), ...group('hrv'), ...group('bodyBattery') };
  const same = JSON.stringify({ ...merged, pulledAt: '' }) === JSON.stringify({ ...old, pulledAt: '' });
  return same ? old : merged;
}

/** Fills in whatever Garmin didn't have with what the user typed. */
export function withManual(day: GarminDay | undefined, m: Manual | undefined, date: string): GarminDay | undefined {
  if (!m) return day;
  const typed = tidy({ sleep: { score: m.sleepScore, minutes: m.sleepHours === undefined ? undefined : Math.round(m.sleepHours * 60) }, hrv: { status: m.hrvStatus } });
  return { schemaVersion: 1, date, pulledAt: '', ...day, sleep: { ...typed.sleep, ...day?.sleep }, hrv: { ...typed.hrv, ...day?.hrv } };
}

// --- Recovery ---

export const RECOVERY = {
  good: ['Good', 'Go ahead as planned.'],
  fair: ['Fair', 'Train, but ease off if it feels harder than usual.'],
  low: ['Low', 'A lighter day would help.'],
} as const;
export type Recovery = keyof typeof RECOVERY;

/** HudFit's own estimate of how recovered you are. Garmin's training readiness isn't available to it. */
export function recovery(days: GarminDay[], day: GarminDay | undefined): { level: Recovery | null; reasons: string[] } {
  if (!day) return { level: null, reasons: [] };
  const marks: number[] = []; // 0 is good, 1 is a little off, 2 is poor
  const reasons: string[] = [];
  const mark = (n: number, why: string) => {
    marks.push(n);
    if (n) reasons.push(why);
  };

  const { score, minutes } = day.sleep ?? {};
  if (score !== undefined) mark(score < 60 ? 2 : score < 80 ? 1 : 0, `Your sleep score was ${score}.`);
  else if (minutes !== undefined) mark(minutes < 360 ? 2 : minutes < 420 ? 1 : 0, `You slept ${hoursText(minutes)}.`);

  const { status, lastNightMs, normalLowMs } = day.hrv ?? {};
  if (status) {
    const below = lastNightMs !== undefined && normalLowMs !== undefined && lastNightMs < normalLowMs;
    if (status === 'balanced') mark(below ? 1 : 0, 'Your HRV was below your normal range last night.');
    else mark(/low|poor/.test(status) ? 2 : 1, `Your HRV is ${status}.`);
  }

  const usual = days.filter((d) => d.date < day.date && d.date >= addDays(day.date, -28)).flatMap((d) => d.restingHr ?? []);
  if (day.restingHr !== undefined && usual.length >= 7) {
    const up = Math.round(day.restingHr - mean(usual)!);
    mark(up >= 7 ? 2 : up >= 4 ? 1 : 0, `Your resting heart rate is ${up} above your usual ${Math.round(mean(usual)!)}.`);
  }
  const wake = day.bodyBattery?.atWake;
  if (wake !== undefined) mark(wake < 30 ? 2 : wake < 60 ? 1 : 0, `Your Body Battery was ${wake} when you woke up.`);

  if (marks.length < 2) return { level: null, reasons };
  const poor = marks.filter((n) => n === 2).length;
  const off = marks.filter((n) => n === 1).length;
  return { level: poor >= 2 ? 'low' : poor || off >= 2 ? 'fair' : 'good', reasons };
}

// --- Cardio ---

export const CARDIO = {
  improving: ['Improving', 'Your cardio fitness is going up.'],
  maintaining: ['Maintaining', "You're holding your cardio fitness steady."],
  slipping: ['Slipping', 'Your cardio fitness has dropped a little.'],
  ramping: ['Ramping up fast', "You're doing much more cardio than usual. Build up gradually to avoid injury."],
  detraining: ['Detraining', "You haven't done cardio in two weeks."],
  'not-enough-data': ['Not enough data yet', 'This needs at least 3 cardio activities recorded by Garmin in the last 4 weeks.'],
} as const;
export type Cardio = keyof typeof CARDIO;

export const isRun = (a: Activity) => /run/.test(a.type);
export const isCardio = (a: Activity) => /run|cycl|bik|ride|swim|row|elliptical|stair|cardio|hiit|hik|ski|paddl|skat|soccer|basketball|tennis|box/.test(a.type);

export function cardio(days: GarminDay[], today: string) {
  const recent = days.filter((d) => d.date <= today && d.date > addDays(today, -28));
  const done = recent.flatMap((d) => (d.activities ?? []).filter(isCardio).map((a) => ({ date: d.date, a })));
  const minutes = (xs: typeof done) => xs.reduce((n, x) => n + (x.a.minutes ?? 0), 0);
  const week = (x: { date: string }) => x.date > addDays(today, -7);
  const [last7, usual] = [minutes(done.filter(week)), minutes(done.filter((x) => !week(x))) / 3];
  const vo2 = recent.filter((d) => d.vo2max !== undefined);
  const vo2max = vo2.at(-1)?.vo2max ?? null;
  const change = vo2.length && vo2.at(-1)!.date >= addDays(vo2[0].date, 14) ? round(vo2max! - vo2[0].vo2max!, 1)! : null;

  const status: Cardio = done.length < 3 ? 'not-enough-data'
    : !done.some((x) => x.date > addDays(today, -14)) ? 'detraining'
    : last7 >= 60 && usual > 0 && last7 > usual * 1.5 ? 'ramping'
    : change !== null && change >= 1 ? 'improving'
    : change !== null && change <= -1 ? 'slipping'
    : 'maintaining';
  return {
    status, vo2max, vo2maxChange: change, minutesLast7Days: Math.round(last7), minutesUsualWeek: Math.round(usual),
    activities: done.reverse().map(({ date, a }) => ({ date, type: a.type, ...tidy({ minutes: a.minutes, distanceMi: a.distanceMi, avgHr: a.avgHr }) })),
  };
}

// --- Report for Claude ---

export interface Checkin { id: string; date: string; when: string; text?: string; manual?: Manual;
  /** Weekly check-ins only. */
  week?: string; skipped?: boolean; feel?: number; upcoming?: string; answers?: { questionId: string; question: string; text: string }[] }

export function garminReport(days: GarminDay[], checkins: Checkin[], handled: string[], today: string) {
  const at = (date: string) => days.find((d) => d.date === date);
  const show = (d: GarminDay | undefined) => {
    if (!d) return null;
    const { schemaVersion: _, pulledAt: __, ...rest } = d;
    return rest;
  };
  const typed = checkins.find((c) => c.date === today && c.when === 'morning')?.manual;
  const now = withManual(at(today), typed, today);
  const avg = (from: number, to: number) => {
    const some = days.filter((d) => d.date <= addDays(today, -from) && d.date > addDays(today, -to));
    const of = (f: (d: GarminDay) => number | undefined, places = 0) => round(mean(some.flatMap((d) => f(d) ?? [])), places);
    return {
      sleepHours: round((of((d) => d.sleep?.minutes) ?? 0) / 60, 1) || null, sleepScore: of((d) => d.sleep?.score), hrvMs: of((d) => d.hrv?.lastNightMs),
      restingHr: of((d) => d.restingHr), stress: of((d) => d.stressAvg), steps: of((d) => d.steps),
    };
  };
  const seen = new Set(handled);
  return {
    today,
    hasLastNight: !!now?.sleep?.minutes || !!now?.sleep?.score,
    recovery: recovery(days, now),
    todayNumbers: show(now),
    yesterdayNumbers: show(at(addDays(today, -1))),
    averages: { last7Days: avg(0, 7), threeWeeksBefore: avg(7, 28) },
    cardio: cardio(days, today),
    newCheckins: checkins.filter((c) => !seen.has(c.id) && c.when !== 'weekly' && c.when !== 'soreness').map(({ id, date, when, text, manual }) => ({ id, date, when, text, manual })),
    /** For the weekly summary. */
    newWeeklyCheckins: checkins.filter((c) => !seen.has(c.id) && c.when === 'weekly').map(({ id, date, week, skipped, feel, text, upcoming, answers }) => ({ id, date, week, skipped, feel, text, upcoming, answers })),
  };
}
