// Meals, daily totals, targets and weight trend. Used by the app, and by Claude through .hudfit/nutrition.mjs.
import type { LogEntry } from './db.ts';
import { add, scale, sumItems, ZERO, type Food, type Macros, type MealItem } from './food.ts';
import { slug } from './ids.ts';
import { current, type PlanSession, type Workout } from './workout.ts';

export interface Meal extends LogEntry { status: 'eaten' | 'planned'; description?: string; items?: MealItem[]; estimate?: Macros; eatingOut?: boolean; replaces?: string;
  photos?: string[];
  /** Set when `photos` has the food's nutrition label. */
  label?: { servings: number; servingSize?: string };
}
export interface Processed { logId: string; date: string; items: MealItem[]; note?: string; confidence?: string }
export interface Targets {
  trainingDay: Macros | null; restDay: Macros | null; whyThisFits?: string; updatedAt?: string;
  /** Claude's way of saying these are for health reasons, so the app shouldn't suggest others. */
  locked?: boolean; lockedReason?: string;
}
/** Suggested targets the user accepted in the app. */
export interface ChosenTargets { trainingDay: Macros; restDay: Macros; setAt: string }
export type Body = NonNullable<Facts['body']>;
export interface Weighin extends LogEntry { weightLb: number }
export interface Favorite extends LogEntry { mealId: string; alias: string }
export interface Facts {
  body?: { heightIn?: number; birthDate?: string; sex?: 'male' | 'female'; goalWeightLb?: number };
  diet?: { excluded?: string[]; allergies?: string[]; dislikes?: string[]; likes?: string[] };
  health?: { conditions?: { name: string; note?: string }[]; medications?: { name: string; note?: string }[] };
  training?: { daysPerWeek?: { min: number; max: number } };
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

export const mealName = (m: MealView) => m.meal.description ?? (m.items.map((i) => i.name).join(', ') || (m.meal.label ? 'Scanned label' : 'Meal'));

/** A meal's latest version. If it was deleted, the last version before that. */
function latest(id: string, all: Meal[]): Meal | undefined {
  const next = all.find((m) => m.replaces === id && !m.deleted);
  return next ? latest(next.id, all) : all.find((m) => m.id === id);
}

/** What one of a favorite is worth: the whole meal, or one serving of a scanned label. */
function favoriteMacros({ meal, items, macros }: MealView): Macros | null {
  const servings = meal.label && items.length === 1 && items[0].amount?.unit === 'portion' ? items[0].amount.quantity : 1;
  return macros && scale(macros, 1 / servings);
}

/** Meals the user saved as favorites, usable right away until Claude adds them to the library. `meals` includes replaced ones. */
export function favoriteFoods(favorites: Favorite[], meals: Meal[], processed: Map<string, Processed>, library: Food[]): Food[] {
  const taken = new Set(library.map((f) => f.id));
  return favorites.flatMap((f): Food[] => {
    const last = latest(f.mealId, meals);
    const meal = last && viewMeal(last, processed.get(last.id));
    const id = slug(f.alias);
    const macros = meal && favoriteMacros(meal);
    if (!meal || !macros || !id || taken.has(id)) return [];
    taken.add(id);
    return [{ source: 'library', id, name: f.alias, macros, per: { quantity: 1, unit: 'portion', portionName: 'serving' }, ingredients: meal.items.map((i) => i.name) }];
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

// --- Weight against the phase ---

/** How fast weight should change in each phase, in percent of body weight a week (docs/science.md). */
export const PHASE_RATE = {
  cutting: { min: -1, max: -0.5 },
  maintaining: { min: -0.25, max: 0.25 },
  bulking: { min: 0.25, max: 0.5 },
} as const;
type PhaseName = keyof typeof PHASE_RATE;
export type WeightVerdict = 'on-track' | 'slow' | 'fast' | 'wrong-way' | 'drifting-up' | 'drifting-down' | 'waiting';
export interface WeightCheck {
  phase: PhaseName; verdict: WeightVerdict;
  /** One plain sentence for the user. */
  text: string;
  perWeekLb?: number; percentPerWeek?: number;
  /** The phase's range in pounds a week at today's weight, negative for losing. */
  expectedLb?: { min: number; max: number };
}

/**
 * Whether the weight trend suits the phase. Weigh-ins from before the phase started don't count, and
 * the check waits until 2 weeks into a phase. Null when no phase is set.
 */
export function weightCheck(weighins: Weighin[], today: string, phase: string | null | undefined, phaseSince?: string): WeightCheck | null {
  if (!phase || !(phase in PHASE_RATE)) return null;
  const p = phase as PhaseName;
  const days = phaseSince ? daysBetween(phaseSince, today) : Infinity;
  if (days < 14) return { phase: p, verdict: 'waiting', text: `Your phase changed ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}. This check starts 2 weeks into it.` };
  const trend = weightTrend(weighins.filter((w) => !phaseSince || w.date >= phaseSince), today);
  if (trend?.perWeekLb == null) return { phase: p, verdict: 'waiting', text: 'This check needs at least 4 weigh-ins over 2 weeks.' };

  const lb = trend.perWeekLb;
  const pct = (lb / trend.nowLb) * 100;
  const r = PHASE_RATE[p];
  const toLb = (x: number) => Math.round((x * trend.nowLb) / 10) / 10;
  const expectedLb = { min: toLb(r.min), max: toLb(r.max) };
  const [lo, hi] = [Math.abs(expectedLb.min), Math.abs(expectedLb.max)].sort((a, b) => a - b);
  const size = `${Math.abs(lb)} lb a week (${Math.abs(Math.round(pct * 10) / 10)}%)`;
  const range = `${lo}–${hi} lb`;
  let verdict: WeightVerdict;
  let text: string;
  if (p === 'cutting') {
    verdict = pct > 0 ? 'wrong-way' : pct > r.max ? 'slow' : pct < r.min ? 'fast' : 'on-track';
    text = {
      'wrong-way': `Gaining ${size}. A cut aims to lose ${range} a week.`,
      slow: lb === 0 ? `Holding steady. A cut aims to lose ${range} a week.` : `Losing ${size}, a little slow. A cut aims for ${range} a week.`,
      fast: `Losing ${size}, faster than 1%, which risks losing muscle. Eat a little more.`,
      'on-track': `Losing ${size}, right in the range for a cut.`,
    }[verdict as 'slow'];
  } else if (p === 'bulking') {
    verdict = pct < 0 ? 'wrong-way' : pct < r.min ? 'slow' : pct > r.max ? 'fast' : 'on-track';
    text = {
      'wrong-way': `Losing ${size}. A bulk aims to gain ${range} a week.`,
      slow: lb === 0 ? `Holding steady. A bulk aims to gain ${range} a week.` : `Gaining ${size}, a little slow. A bulk aims for ${range} a week.`,
      fast: `Gaining ${size}, faster than 0.5%, so more of it is likely fat.`,
      'on-track': `Gaining ${size}, right in the range for a bulk.`,
    }[verdict as 'slow'];
  } else {
    verdict = pct > r.max ? 'drifting-up' : pct < r.min ? 'drifting-down' : 'on-track';
    text = verdict === 'on-track'
      ? (lb === 0 ? 'Holding steady, right where maintaining should be.' : `Steady: ${lb > 0 ? 'up' : 'down'} ${Math.abs(lb)} lb a week, within the ${hi} lb a week that maintaining allows.`)
      : `${verdict === 'drifting-up' ? 'Gaining' : 'Losing'} ${size}. Maintaining aims to stay within ${hi} lb a week either way.`;
  }
  return { phase: p, verdict, text, perWeekLb: lb, percentPerWeek: Math.round(pct * 100) / 100, expectedLb };
}

// --- Working out targets ---

export interface SuggestedTargets { trainingDay: Macros; restDay: Macros; maintenanceKcal: number; basis: string }
/** What the user really ate, and what their weight did. `days` is how many days that's based on. */
export interface Measured { avgKcal: number; perWeekLb: number; days?: number }

/** A starting point for daily targets (see docs/science.md). Says what's missing if it can't work them out. */
export function suggestTargets(
  facts: Facts, weightLb: number | null, phase: string | null, trainingDaysPerWeek: number, today: string,
  measured: Measured | null = null, perWeekLb: number | null = null,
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
  // The more days it's based on, the more it counts.
  const trust = Math.min(1, (measured?.days ?? 12) / 12);
  const maintenance = real === null ? formula : formula * (1 - trust) + Math.max(formula * 0.8, Math.min(formula * 1.2, real)) * trust;
  const bmi = kg / (heightIn * 0.0254) ** 2;

  // Appetite is low on a GLP-1 medicine, so keep intake high enough for good nutrition, and protein within reach (see docs/science.md).
  const glp1 = takesGlp1(facts);
  const least = Math.min(maintenance, sex === 'male' ? (glp1 ? 1800 : 1500) : 1200);
  let kcal = maintenance;
  if (phase === 'cutting' && bmi >= 18.5) kcal = Math.max(maintenance - Math.min((weightLb * 0.006 * 3500) / 7, maintenance * 0.22), least, resting * 0.95);
  if (phase === 'bulking') kcal = maintenance * 1.12;
  // Losing faster than 1% a week is too fast, whatever the formula says.
  if (!measured && perWeekLb !== null && perWeekLb < -0.01 * weightLb) kcal = Math.max(kcal, maintenance * 0.95);

  // At a high body weight, base protein on the goal weight.
  const proteinKg = bmi >= 30 && goalWeightLb && goalWeightLb < weightLb ? goalWeightLb / 2.20462 : kg;
  const protein = proteinKg * (glp1 ? 1.6 : phase === 'cutting' ? 2 : 1.8);

  // Same protein and fat every day. Training days get about 50 g more carbs, with the same weekly total.
  const fat = Math.max((kcal * 0.27) / 9, proteinKg * 0.6);
  const shift = days > 0 && days < 7 ? 200 : 0;
  const day = (k: number): Macros => {
    const p = Math.round(protein / 5) * 5, f = Math.round(fat / 5) * 5;
    const c = Math.max(50, Math.round((k - p * 4 - f * 9) / 4 / 5) * 5);
    return { kcal: Math.round((p * 4 + c * 4 + f * 9) / 10) * 10, proteinG: p, carbsG: c, fatG: f };
  };
  return {
    trainingDay: day(kcal + (shift * (7 - days)) / 7), restDay: day(Math.max(kcal - (shift * days) / 7, Math.min(kcal, least))),
    maintenanceKcal: Math.round(maintenance / 10) * 10,
    basis: real === null ? 'a formula, until there are enough meals and weigh-ins to measure it' : 'logged meals compared with the weight trend',
  };
}

/** How the user has been eating, training and weighing in lately. */
export function habits(d: { meals: MealView[]; weighins: Weighin[]; workouts: Workout[]; sessions: PlanSession[]; trainingDaysPerWeek?: number }, today: string) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i)).map((date) => {
    const on = d.meals.filter((v) => v.meal.date === date);
    const t = dayTotals(on);
    return { date, training: isTrainingDay(date, d.workouts, d.sessions, today), meals: on.filter((v) => v.meal.status === 'eaten').length, ...t.total, ...(t.pending ? { pending: t.pending } : {}) };
  });
  const trend = weightTrend(d.weighins, today);
  // Only days that look fully logged: two meals or more, nothing pending, and a believable total.
  const complete = days.slice(1).filter((x) => x.meals >= 2 && !x.pending && x.kcal >= 1000);
  const avg = (k: keyof Macros) => (complete.length ? Math.round(complete.reduce((n, x) => n + x[k], 0) / complete.length) : null);
  const measured: Measured | null = complete.length >= 7 && trend?.perWeekLb != null ? { avgKcal: avg('kcal')!, perWeekLb: trend.perWeekLb, days: complete.length } : null;
  const recentWorkouts = new Set(d.workouts.filter((w) => w.date > addDays(today, -28) && w.date <= today).map((w) => w.date)).size / 4;
  const perWeek = d.sessions.length ? new Set(d.sessions.filter((s) => s.kind === 'lift' || s.kind === 'run').map((s) => s.date)).size : recentWorkouts || d.trainingDaysPerWeek || 3;
  const mealsPerDay = complete.length >= 3 ? Math.max(3, Math.min(6, Math.round(complete.reduce((n, x) => n + x.meals, 0) / complete.length))) : 3;
  return { days, complete, avg, trend, measured, perWeek: Math.round(perWeek), mealsPerDay };
}

const onFile = (f: Facts) => [...(f.health?.conditions ?? []), ...(f.health?.medications ?? [])];
/** Conditions and medicines where a formula could do harm, so only Claude or a professional should choose. */
const NEEDS_CARE = /kidney (disease|failure|problem|transplant)|\brenal|dialysis|diabet|insulin|pregnan|breast ?feed|postpartum|eating disorder|disordered eating|anorexi|bulimi|binge|\bliver (disease|failure)|cirrhosis|heart failure|phenylketonuria|\bpku\b|lithium|bariatric|gastric (bypass|sleeve)/i;
const NOT_THESE = /pre[- ]?diabet\w*|insulin[- ]resistan\w*|\b(no|not|non)[- ]+\w*[- ]?diabet\w*|family history of [^.;,]*/gi;
/** What in the bio rules out a suggestion, if anything. */
export const careReason = (f: Facts): string | null => onFile(f).find((x) => NEEDS_CARE.test(`${x.name} ${x.note ?? ''}`.replace(NOT_THESE, '')))?.name ?? null;

/** GLP-1 medicines for weight or blood sugar. They're fine to suggest targets with. The spellings allow for typos. */
const GLP1 = /t[eir]{1,2}z[aei]p[ae]?t[ie]d|s[ei]m[ai]glutide|l[ie]raglutide|dulaglutide|retatrutide|orforglipron|ozempic|wegovy|rybelsus|mounjaro|zepbound|saxenda|victoza|trulicity|glp-?1/i;
export const takesGlp1 = (f: Facts): boolean => GLP1.test(JSON.stringify(f.health ?? {}));

/** Whether Claude's targets are off limits to change. Older locks don't give a reason, and may only have been for a GLP-1 medicine, which isn't one. */
export const isLocked = (t: Targets | null, f: Facts): boolean => {
  if (!t?.locked) return false;
  const why = t.whyThisFits ?? '';
  return !!t.lockedReason || !(takesGlp1(f) || GLP1.test(why)) || !!careReason(f) || NEEDS_CARE.test(why.replace(NOT_THESE, ''));
};

/** Whichever was set last: Claude's targets, or a suggestion the user accepted. */
export function activeTargets(claude: Targets | null, chosen: ChosenTargets | null | undefined, facts: Facts = {}): { targets: Targets | null; from: 'claude' | 'phone' | null } {
  const set = !!(claude?.trainingDay || claude?.restDay);
  if (isLocked(claude, facts) || (set && !(chosen && Date.parse(chosen.setAt) > Date.parse(claude!.updatedAt ?? '2000-01-01')))) return { targets: claude, from: 'claude' };
  return chosen ? { targets: { trainingDay: chosen.trainingDay, restDay: chosen.restDay, updatedAt: chosen.setAt }, from: 'phone' } : { targets: null, from: null };
}

const average = (t: { trainingDay: Macros | null; restDay: Macros | null }, k: keyof Macros) => ((t.trainingDay ?? t.restDay)![k] + (t.restDay ?? t.trainingDay)![k]) / 2;
/** Whether a suggestion is different enough from the current targets to be worth changing them. Small or frequent changes aren't. */
export function worthChanging(now: Targets, s: SuggestedTargets, today: string, phaseSince?: string): boolean {
  if (!now.trainingDay && !now.restDay) return true;
  const kcal = Math.abs(average(now, 'kcal') - average(s, 'kcal'));
  if (kcal < 100 && Math.abs(average(now, 'proteinG') - average(s, 'proteinG')) < 15) return false;
  const set = now.updatedAt?.slice(0, 10);
  // They need a couple of weeks to work, unless something big changed.
  return !set || daysBetween(set, today) >= 14 || kcal >= 250 || (!!phaseSince && phaseSince > set);
}

/** What to aim for at the next meal, from what's left today. Null if there's nothing useful to say. */
export function nextMeal(left: Macros, target: Macros, eaten: number, mealsPerDay: number, hour: number): { macros: Macros; mealsLeft: number } | null {
  if (left.kcal < 150 || hour >= 22 || hour < 4) return null;
  // Roughly one meal every 3 and a half hours until 9:30 pm.
  const mealsLeft = Math.max(1, Math.min(mealsPerDay - eaten, Math.ceil((21.5 - hour) / 3.5)));
  // Never a giant meal to catch up.
  const kcal = Math.min(left.kcal / mealsLeft, target.kcal * 0.45);
  const five = (n: number) => Math.max(0, Math.round(n / 5) * 5);
  const p = five(Math.min(left.proteinG / mealsLeft, 60, kcal / 4));
  const f = five(Math.max(0, Math.min((left.fatG * kcal) / left.kcal, (kcal - p * 4) / 9)));
  const c = five((kcal - p * 4 - f * 9) / 4);
  return { macros: { kcal: Math.round((p * 4 + c * 4 + f * 9) / 10) * 10, proteinG: p, carbsG: c, fatG: f }, mealsLeft };
}

/** A sentence or two on where a suggestion came from. */
export function whySuggested(s: SuggestedTargets, phase: string | null, perWeekLb: number | null): string {
  const kcal = s.maintenanceKcal.toLocaleString('en-US');
  const aim = phase === 'cutting' ? `A bit under your maintenance of about ${kcal} kcal, to lose weight steadily.`
    : phase === 'bulking' ? `A bit over your maintenance of about ${kcal} kcal, to gain slowly.`
    : `Right around your maintenance of about ${kcal} kcal.`;
  const trend = perWeekLb === null || Math.abs(perWeekLb) < 0.1 ? '' : ` You've been ${perWeekLb < 0 ? 'losing' : 'gaining'} about ${Math.abs(perWeekLb)} lb a week.`;
  const basis = s.basis.startsWith('a formula')
    ? ' This comes from your height, weight, age and training. It gets more accurate as you log meals and weigh-ins.'
    : ' This comes from your meals and weigh-ins.';
  return aim + trend + basis;
}

// --- Report for Claude ---

export interface NutritionData {
  /** Every meal log, including replaced ones. */
  meals: Meal[]; processed: Processed[]; favorites: Favorite[]; weighins: Weighin[]; workouts: Workout[]; sessions: PlanSession[];
  targets: Targets | null; facts: Facts; phase: string | null; phaseSince?: string; handled: { meals?: string[]; favorites?: string[] }; library: Food[]; chosen?: ChosenTargets | null; trainingDaysPerWeek?: number;
}

export function nutritionReport(d: NutritionData, today: string, full = false) {
  const byId = new Map(d.processed.map((p) => [p.logId, p]));
  const views = current(d.meals).map((m) => viewMeal(m, byId.get(m.id)));
  const on = (date: string) => views.filter((v) => v.meal.date === date);
  const seen = new Set(d.handled.meals ?? []);
  const originals = new Map(d.meals.map((m) => [m.id, m]));
  const training = isTrainingDay(today, d.workouts, d.sessions, today);
  const now = activeTargets(d.targets, d.chosen, d.facts);
  const target = targetFor(now.targets, training);
  const totals = dayTotals(on(today));

  const report = {
    today,
    trainingDay: training,
    target, eaten: totals.total, left: target && minus(target, totals.total),
    /** Meals with no macros yet, or only the user's guess. */
    mealsToCount: views.filter((v) => v.from === 'pending' || v.from === 'estimate').map(({ meal: m }) => ({
      logId: m.id, date: m.date, time: m.loggedAt.slice(11, 16), status: m.status, description: m.description,
      ...(m.eatingOut ? { eatingOut: true } : {}), ...(m.estimate ? { userEstimate: m.estimate } : {}),
      ...(m.label ? { label: m.label } : {}), ...(m.photos?.length ? { photos: m.photos } : {}),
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
      return { id: slug(f.alias), alias: f.alias, items: v?.items ?? [], macros: v ? favoriteMacros(v) : null };
    }),
    libraryIds: d.library.map((f) => f.id),
  };
  if (!full) return report;

  const { days, complete, avg, trend, measured, perWeek } = habits({ ...d, meals: views }, today);
  const suggested = suggestTargets(d.facts, trend?.nowLb ?? null, d.phase, perWeek, today, measured, trend?.perWeekLb ?? null);
  const weeklyPercent = trend?.perWeekLb != null ? Math.round((trend.perWeekLb / trend.nowLb) * 1000) / 10 : null;

  return {
    ...report,
    last14Days: days.filter((x) => x.meals),
    average: complete.length ? { fullyLoggedDays: complete.length, kcal: avg('kcal'), proteinG: avg('proteinG'), carbsG: avg('carbsG'), fatG: avg('fatG') } : null,
    weight: trend && { ...trend, percentPerWeek: weeklyPercent, ...(weeklyPercent !== null && weeklyPercent < -1 ? { warning: 'Losing faster than 1% a week. Raise calories.' } : {}) },
    phase: d.phase, phaseCheck: weightCheck(d.weighins, today, d.phase, d.phaseSince), currentTargets: now.targets, targetsSetBy: now.from === 'phone' ? 'the user, in the app' : now.from, suggestedTargets: suggested,
  };
}
