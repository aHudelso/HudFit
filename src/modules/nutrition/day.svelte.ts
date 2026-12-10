import { app } from '../../app/state.svelte.ts';
import { localDate } from '../../core/dates.ts';
import { add, ZERO, type Macros } from '../../core/food.ts';
import { dayTotals, isTrainingDay, minus, targetFor } from '../../core/nutrition.ts';

export const today = () => localDate(new Date(app.now));
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Everything about one day of eating. */
export function nutritionDay(date: string) {
  const meals = app.meals.filter((m) => m.meal.date === date);
  const totals = dayTotals(meals);
  const training = isTrainingDay(date, app.workouts, app.workoutPlan.sessions, today());
  const target = targetFor(app.targets, training);
  const planned = add(ZERO, ...meals.filter((m) => m.meal.status === 'planned' && m.macros).map((m) => m.macros!));
  return { meals, totals, training, target, planned, left: target && minus(target, totals.total) };
}

/** "52 g protein · 610 kcal left" */
export function leftText(left: Macros): string {
  const kcal = Math.round(left.kcal), protein = Math.round(left.proteinG);
  const energy = kcal >= 0 ? `${kcal.toLocaleString()} kcal left` : `${(-kcal).toLocaleString()} kcal over`;
  return protein > 0 ? `${protein} g protein · ${energy}` : `Protein done · ${energy}`;
}
