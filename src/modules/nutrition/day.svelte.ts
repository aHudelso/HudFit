import { app } from '../../app/state.svelte.ts';
import { localDate } from '../../core/dates.ts';
import { add, ZERO, type Macros } from '../../core/food.ts';
import { addDays, dayTotals, isTrainingDay, minus, nextMeal, targetFor } from '../../core/nutrition.ts';

export const today = () => localDate(new Date(app.now));
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Everything about one day of eating. */
export function nutritionDay(date: string) {
  const meals = app.meals.filter((m) => m.meal.date === date);
  const totals = dayTotals(meals);
  const training = isTrainingDay(date, app.workouts, app.workoutPlan.sessions, today());
  const target = targetFor(app.targets, training);
  const planned = add(ZERO, ...meals.filter((m) => m.meal.status === 'planned' && m.macros).map((m) => m.macros!));
  const left = target && minus(target, totals.total);
  // What to aim for next, counting planned meals as eaten.
  const next = left && date === today() ? nextMeal(minus(left, planned), target, meals.length, app.habits.mealsPerDay, new Date(app.now).getHours()) : null;
  return { meals, totals, training, target, planned, left, next };
}

const KEPT = 'hudfit-kept-targets';
let kept = $state(localStorage.getItem(KEPT) ?? '');
/** New suggested targets, unless the user already said no to ones like them in the past 2 weeks. */
export function offeredTargets() {
  const s = app.newTargets;
  const [kcal, until] = kept.split('|');
  return s && !(until > today() && Math.abs(Number(kcal) - s.trainingDay.kcal) < 100) ? s : null;
}
export function keepTargets(kcal: number) {
  kept = `${kcal}|${addDays(today(), 14)}`;
  localStorage.setItem(KEPT, kept);
}

/** "52 g protein · 610 kcal left" */
export function leftText(left: Macros): string {
  const kcal = Math.round(left.kcal), protein = Math.round(left.proteinG);
  const energy = kcal >= 0 ? `${kcal.toLocaleString()} kcal left` : `${(-kcal).toLocaleString()} kcal over`;
  return protein > 0 ? `${protein} g protein · ${energy}` : `Protein done · ${energy}`;
}
