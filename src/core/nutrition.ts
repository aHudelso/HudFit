// Meals, daily totals, targets and weight trend. Used by the app, and by Claude through .hudfit/nutrition.mjs.
import type { LogEntry } from './db.ts';
import { add, scale, sumItems, ZERO, type Food, type Macros, type MealItem } from './food.ts';
import { slug } from './ids.ts';
import { current, type PlanSession, type Workout } from './workout.ts';

export interface Meal extends LogEntry { status: 'eaten' | 'planned'; description?: string; items?: MealItem[]; estimate?: Macros; eatingOut?: boolean; replaces?: string }
export interface Processed { logId: string; date: string; items: MealItem[]; note?: string; confidence?: string }
export interface Targets { trainingDay: Macros | null; restDay: Macros | null; whyThisFits?: string }
export interface Weighin extends LogEntry { weightLb: number }
export interface Favorite extends LogEntry { mealId: string; alias: string }
export interface Facts {
  body?: { heightIn?: number; birthDate?: string; sex?: 'male' | 'female'; goalWeightLb?: number };
  diet?: { excluded?: string[]; allergies?: string[]; dislikes?: string[]; likes?: string[] };
}

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);

// --- Meals ---

/** A meal with its macros worked out. `macros` is null until Claude has counted it. */
export interface MealView { meal: Meal; items: MealItem[]; macros: Macros | null; from: 'known' | 'claude' | 'estimate' | 'pending'; note?: string; confidence?: string }

export function viewMeal(meal: Meal, processed?: Processed): MealView {
  const known = meal.items?.length ? meal.items : null;
  // The user's own correction beats Claude's reading.
  if (known && meal.replaces) return { meal, items: known, macros: sumItems(known), from: 'known' };
  if (Array.isArray(processed?.items)) return { meal, items: processed.items, macros: sumItems(processed.items), from: 'claude', note: processed.note, confidence: processed.confidence };
  if (known) return { meal, items: known, macros: sumItems(known), from: 'known' };
  if (meal.estimate) return { meal, items: [], macros: meal.estimate, from: 'estimate' };
  return { meal, items: [], macros: null, from: 'pending' };
}

export interface DayTotals { solid: Macros; estimated: Macros; total: Macros; pending: number }
/** Planned meals don't count until they're eaten. */
export function dayTotals(meals: MealView[]): DayTotals {
  const eaten = meals.filter((m) => m.meal.status === 'eaten');
  const sum = (pick: (m: MealView) => boolean) => add(ZERO, ...eaten.filter(pick).map((m) => m.macros ?? ZERO));
  const [solid, estimated] = [sum((m) => m.from === 'known' || m.from === 'claude'), sum((m) => m.from === 'estimate')];
  return { solid, estimated, total: add(solid, estimated), pending: eaten.filter((m) => !m.macros).length };
}

export const mealName = (m: MealView) => m.meal.description ?? (m.items.map((i) => i.name).join(', ') || 'Meal');

/** A meal's latest version. If it was deleted, the last version before that. */
function latest(id: string, all: Meal[]): Meal | undefined {
  const next = all.find((m) => m.replaces === id && !m.deleted);
  return next ? latest(next.id, all) : all.find((m) => m.id === id);
}

/** Meals the user saved as favorites, usable right away until Claude adds them to the library. `meals` includes replaced ones. */
export function favoriteFoods(favorites: Favorite[], meals: Meal[], processed: Map<string, Processed>, library: Food[]): Food[] {
  const taken = new Set(library.map((f) => f.id));
  return favorites.flatMap((f): Food[] => {
    const last = latest(f.mealId, meals);
    const meal = last && viewMeal(last, processed.get(last.id));
    const id = slug(f.alias);
    if (!meal?.macros || !id || taken.has(id)) return [];
    taken.add(id);
    return [{ source: 'library', id, name: f.alias, macros: meal.macros, per: { quantity: 1, unit: 'portion', portionName: 'serving' }, ingredients: meal.items.map((i) => i.name) }];
  });
}

// --- Targets ---

/** Whether a date has training on it. Today and later go by the plan too. Missed lifts don't count, but runs do, since they aren't logged. */
export function isTrainingDay(date: string, workouts: Workout[], sessions: PlanSession[], today: string): boolean {
  return workouts.some((w) => w.date === date) || sessions.some((s) => s.date === date && (s.kind === 'run' || (s.kind === 'lift' && date >= today)));
}

export const targetFor = (t: Targets | null, training: boolean): Macros | null => (training ? t?.trainingDay : t?.restDay) ?? t?.trainingDay ?? t?.restDay ?? null;

export const minus = (a: Macros, b: Macros): Macros => add(a, scale(b, -1));

// --- Weight ---

export interface WeightTrend { nowLb: number; readings: number; /** Pounds per week. Null until there's enough to tell. */ perWeekLb: number | null }
/** A rolling average that drops old readings, plus the direction over the past 6 weeks. */
export function weightTrend(weighins: Weighin[], today: string): WeightTrend | null {
  const list = current(weighins).filter((w) => w.weightLb > 0 && w.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return null;
  const last = list.at(-1)!;
  const recent = list.filter((w) => daysBetween(w.date, last.date) <= 14).slice(-5);
  const nowLb = Math.round((recent.reduce((n, w) => n + w.weightLb, 0) / recent.length) * 10) / 10;

  const points = list.filter((w) => daysBetween(w.date, today) <= 42).map((w) => ({ x: daysBetween(today, w.date), y: w.weightLb }));
  if (points.length < 4 || points.at(-1)!.x - points[0].x < 13) return { nowLb, readings: recent.length, perWeekLb: null };
  const mx = points.reduce((n, p) => n + p.x, 0) / points.length;
  const my = points.reduce((n, p) => n + p.y, 0) / points.length;
  const slope = points.reduce((n, p) => n + (p.x - mx) * (p.y - my), 0) / points.reduce((n, p) => n + (p.x - mx) ** 2, 0);
  return { nowLb, readings: recent.length, perWeekLb: Math.round(slope * 70) / 10 };
}

// --- Working out targets ---

export interface SuggestedTargets { trainingDay: Macros; restDay: Macros; maintenanceKcal: number; basis: string }

/** A starting point for daily targets (see docs/science.md). Says what's missing if it can't work them out. */
export function suggestTargets(
  facts: Facts, weightLb: number | null, phase: string | null, trainingDaysPerWeek: number, today: string,
  measured: { avgKcal: number; perWeekLb: number } | null = null,
): SuggestedTargets | { missing: string[] } {
  const { heightIn, birthDate, sex, goalWeightLb } = facts.body ?? {};
  const missing = [...(heightIn ? [] : ['height']), ...(birthDate ? [] : ['birth date']), ...(sex ? [] : ['sex']), ...(weightLb ? [] : ['weight'])];
  if (!heightIn || !birthDate || !sex || !weightLb) return { missing };
  const age = Math.floor(daysBetween(birthDate, today) / 365.25);
  if (age < 18) return { missing: ['a professional: HudFit only sets targets for adults'] };

  const kg = weightLb / 2.20462;
  const days = Math.max(0, Math.min(7, trainingDaysPerWeek));
  const resting = 10 * kg + 6.25 * heightIn * 2.54 - 5 * age + (sex === 'male' ? 5 : -161);
  const formula = resting * (days <= 2 ? 1.375 : days <= 4 ? 1.465 : 1.55);

  // What they actually ate, adjusted for the weight they gained or lost. Kept near the formula in case meals went unlogged.
  const real = measured ? measured.avgKcal - (measured.perWeekLb * 3500) / 7 : null;
  const maintenance = real === null ? formula : Math.max(formula * 0.8, Math.min(formula * 1.2, real));

  let kcal = maintenance;
  if (phase === 'cutting') kcal = Math.max(maintenance - Math.min((weightLb * 0.006 * 3500) / 7, maintenance * 0.22), sex === 'male' ? 1500 : 1200, resting * 0.95);
  if (phase === 'bulking') kcal = maintenance * 1.12;

  // At a high body weight, base protein on the goal weight.
  const bmi = kg / (heightIn * 0.0254) ** 2;
  const proteinKg = bmi >= 30 && goalWeightLb && goalWeightLb < weightLb ? goalWeightLb / 2.20462 : kg;
  const protein = proteinKg * (phase === 'cutting' ? 2 : 1.8);

  // Same protein and fat every day. Training days get about 50 g more carbs, with the same weekly total.
  const fat = Math.max((kcal * 0.27) / 9, proteinKg * 0.6);
  const shift = days > 0 && days < 7 ? 200 : 0;
  const day = (k: number): Macros => {
    const p = Math.round(protein / 5) * 5, f = Math.round(fat / 5) * 5;
    const c = Math.max(50, Math.round((k - p * 4 - f * 9) / 4 / 5) * 5);
    return { kcal: Math.round((p * 4 + c * 4 + f * 9) / 10) * 10, proteinG: p, carbsG: c, fatG: f };
  };
  return {
    trainingDay: day(kcal + (shift * (7 - days)) / 7), restDay: day(kcal - (shift * days) / 7),
    maintenanceKcal: Math.round(maintenance / 10) * 10,
    basis: real === null ? 'a formula, until there are enough meals and weigh-ins to measure it' : 'logged meals compared with the weight trend',
  };
}

// --- Report for Claude ---

export interface NutritionData {
  /** Every meal log, including replaced ones. */
  meals: Meal[]; processed: Processed[]; favorites: Favorite[]; weighins: Weighin[]; workouts: Workout[]; sessions: PlanSession[];
  targets: Targets | null; facts: Facts; phase: string | null; handled: { meals?: string[]; favorites?: string[] }; library: Food[]; trainingDaysPerWeek?: number;
}

export function nutritionReport(d: NutritionData, today: string, full = false) {
  const byId = new Map(d.processed.map((p) => [p.logId, p]));
  const views = current(d.meals).map((m) => viewMeal(m, byId.get(m.id)));
  const on = (date: string) => views.filter((v) => v.meal.date === date);
  const oldest = addDays(today, -13);
  const seen = new Set(d.handled.meals ?? []);
  const originals = new Map(d.meals.map((m) => [m.id, m]));
  const training = isTrainingDay(today, d.workouts, d.sessions, today);
  const target = targetFor(d.targets, training);
  const totals = dayTotals(on(today));

  const report = {
    today,
    trainingDay: training,
    target, eaten: totals.total, left: target && minus(target, totals.total),
    /** Meals with no macros yet, or only the user's guess. */
    mealsToCount: views.filter((v) => v.from === 'pending' || v.from === 'estimate').map(({ meal: m }) => ({
      logId: m.id, date: m.date, time: m.loggedAt.slice(11, 16), status: m.status, description: m.description,
      ...(m.eatingOut ? { eatingOut: true } : {}), ...(m.estimate ? { userEstimate: m.estimate } : {}),
    })),
    /** Where the user changed the amounts or foods. */
    corrections: views.flatMap(({ meal: m }) => {
      const old = m.replaces ? originals.get(m.replaces) : undefined;
      if (!old || seen.has(m.id) || !m.items) return [];
      const before = viewMeal(old, byId.get(old.id)).items;
      return JSON.stringify(before) === JSON.stringify(m.items) ? [] : [{ description: m.description ?? old.description, before, after: m.items }];
    }),
    newFavorites: current(d.favorites).filter((f) => !d.handled.favorites?.includes(f.id)).map((f) => {
      const last = latest(f.mealId, d.meals);
      const v = last && viewMeal(last, byId.get(last.id));
      return { id: slug(f.alias), alias: f.alias, items: v?.items ?? [], macros: v?.macros ?? null };
    }),
    libraryIds: d.library.map((f) => f.id),
  };
  if (!full) return report;

  const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i)).map((date) => {
    const t = dayTotals(on(date));
    return { date, training: isTrainingDay(date, d.workouts, d.sessions, today), meals: on(date).filter((v) => v.meal.status === 'eaten').length, ...t.total, ...(t.pending ? { pending: t.pending } : {}) };
  });
  const trend = weightTrend(d.weighins, today);
  // Only days that look fully logged: two meals or more, nothing pending, and a believable total.
  const complete = days.slice(1).filter((x) => x.meals >= 2 && !x.pending && x.kcal >= 1000);
  const avg = (k: keyof Macros) => (complete.length ? Math.round(complete.reduce((n, x) => n + x[k], 0) / complete.length) : null);
  const measured = complete.length >= 10 && trend?.perWeekLb != null ? { avgKcal: avg('kcal')!, perWeekLb: trend.perWeekLb } : null;
  const recentWorkouts = new Set(d.workouts.filter((w) => w.date > addDays(today, -28) && w.date <= today).map((w) => w.date)).size / 4;
  const perWeek = d.sessions.length ? new Set(d.sessions.filter((s) => s.kind === 'lift' || s.kind === 'run').map((s) => s.date)).size : recentWorkouts || d.trainingDaysPerWeek || 3;
  const suggested = suggestTargets(d.facts, trend?.nowLb ?? null, d.phase, Math.round(perWeek), today, measured);
  const weeklyPercent = trend?.perWeekLb != null ? Math.round((trend.perWeekLb / trend.nowLb) * 1000) / 10 : null;

  return {
    ...report,
    last14Days: days.filter((x) => x.date >= oldest && x.meals),
    average: complete.length ? { fullyLoggedDays: complete.length, kcal: avg('kcal'), proteinG: avg('proteinG'), carbsG: avg('carbsG'), fatG: avg('fatG') } : null,
    weight: trend && { ...trend, percentPerWeek: weeklyPercent, ...(weeklyPercent !== null && weeklyPercent < -1 ? { warning: 'Losing faster than 1% a week. Raise calories.' } : {}) },
    phase: d.phase, currentTargets: d.targets, suggestedTargets: suggested,
  };
}
