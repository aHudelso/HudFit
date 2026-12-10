import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { describe, expect, it } from 'vitest';
import { amountFor, amountText, closeGap, indexFoods, isExcluded, makeItem, normalize, recognize, search, units, weightText, type Food, type Macros } from '../src/core/food.ts';
import { activeTargets, dayTotals, favoriteFoods, careReason, isLocked, isTrainingDay, nextMeal, nutritionReport, suggestTargets, targetFor, viewMeal, weightTrend, takesGlp1, worthChanging, type Facts, type Favorite, type Meal, type Measured, type NutritionData, type Processed, type Weighin } from '../src/core/nutrition.ts';
import type { PlanSession, Workout } from '../src/core/workout.ts';
import { reference } from '../src/data/reference.ts';

const TODAY = '2030-03-01';
const back = (days: number) => new Date(Date.parse(TODAY) - days * 86_400_000).toISOString().slice(0, 10);
const m = (kcal: number, proteinG = 0, carbsG = 0, fatG = 0): Macros => ({ kcal, proteinG, carbsG, fatG });
const ref = (name: string) => reference.find((f) => f.name === name)!;
const shake: Food = { source: 'library', id: 'shake', name: 'Protein shake', aliases: ['normal shake'], macros: m(240, 40, 12, 3), per: { quantity: 1, unit: 'portion', portionName: 'shake' } };
const foods = [shake, ...reference];
const index = indexFoods(foods);
const meal = (id: string, more: Partial<Meal> = {}): Meal => ({ schemaVersion: 1, id, type: 'meal', loggedAt: `${TODAY}T12:00:00Z`, date: TODAY, status: 'eaten', ...more });
const item = (name: string, macros: Macros) => ({ name, macros });

describe('built-in foods', () => {
  it('have unique names and believable numbers', () => {
    expect(new Set(reference.map((f) => f.id)).size).toBe(reference.length);
    const names = reference.flatMap((f) => [...new Set([f.name, ...(f.aliases ?? [])].map(normalize))]);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    for (const f of reference) {
      const { kcal, proteinG, carbsG, fatG } = f.macros;
      expect([kcal, proteinG, carbsG, fatG].every((n) => Number.isFinite(n) && n >= 0), f.name).toBe(true);
      expect(proteinG + carbsG + fatG, f.name).toBeLessThanOrEqual(101);
      expect(f.portions!.every((p) => p.grams > 0), f.name).toBe(true);
    }
  });
});

describe('amounts', () => {
  it('converts grams, ounces and portions', () => {
    const at = (food: Food, q: number, label: string) => makeItem(food, q, units(food).find((u) => u.label === label)!).macros.kcal;
    expect(at(ref('Chicken breast, cooked'), 200, 'g')).toBe(330);
    expect(at(ref('Chicken breast, cooked'), 6, 'oz')).toBe(281);
    expect(at(ref('Egg'), 2, 'large egg')).toBe(143);
    expect(at(shake, 0.5, 'shake')).toBe(120);
    expect(units(shake).map((u) => u.label)).toEqual(['shake']); // its weight isn't known
  });
  it('handles library foods measured other ways', () => {
    const milk: Food = { ...shake, per: { quantity: 240, unit: 'ml' } };
    expect(makeItem(milk, 2, units(milk).find((u) => u.label === 'cup')!).macros.kcal).toBe(480);
    const bar: Food = { ...shake, per: { quantity: 2, unit: 'portion', portionName: 'bar' }, portions: [{ name: 'bar', grams: 50 }] };
    const unit = (l: string) => units(bar).find((u) => u.label === l)!;
    expect(makeItem(bar, 1, unit('bar')).macros.kcal).toBe(120);
    expect(makeItem(bar, 50, unit('g')).macros.kcal).toBe(120);
  });
  it('reads naturally', () => {
    expect(amountText({ quantity: 2, unit: 'portion', portionName: 'large egg' })).toBe('2 large eggs');
    expect(amountText({ quantity: 2, unit: 'portion', portionName: 'tbsp' })).toBe('2 tbsp');
    expect(weightText(160, 'g')).toBe('160 g (5.6 oz)');
    expect(weightText(160, 'oz')).toBe('5.6 oz (160 g)');
  });
});

describe('portion calculator', () => {
  it('finds how much chicken has 50 g of protein', () => {
    const chicken = ref('Chicken breast, cooked');
    const a = amountFor(chicken, 'proteinG', 50)!;
    expect(a).toMatchObject({ quantity: 160, unit: { unit: 'g' } });
    expect(makeItem(chicken, a.quantity, a.unit).macros.kcal).toBe(264);
  });
  it('works for other macros and foods without a weight', () => {
    expect(amountFor(ref('Banana'), 'kcal', 178)!.quantity).toBe(200);
    expect(amountFor(shake, 'proteinG', 60)).toMatchObject({ quantity: 1.5, unit: { label: 'shake' } });
    expect(amountFor(ref('Olive oil'), 'proteinG', 50)).toBeNull();
    expect(amountFor(shake, 'proteinG', 0)).toBeNull();
  });
});

describe('finding foods', () => {
  it("puts the user's own first", () => {
    expect(search(foods, 'shake')[0].id).toBe('shake');
    expect(search(foods, 'chicken breast')[0].name).toBe('Chicken breast, cooked');
    expect(search(foods, 'eggs')[0].name).toBe('Egg');
    expect(search(foods, 'zzz')).toEqual([]);
    expect(search(foods, '')).toEqual([shake]);
  });
  const read = (text: string) => recognize(text, index)?.map((i) => `${i.name} ${i.macros.kcal}`) ?? null;
  it('recognizes meals it knows', () => {
    expect(read('normal shake')).toEqual(['Protein shake 240']);
    expect(read('My Protein Shake!')).toEqual(['Protein shake 240']);
    expect(read('2 eggs and a banana')).toEqual(['Egg 143', 'Banana 105']);
    expect(read('6oz chicken breast, 1 cup of white rice')).toEqual(['Chicken breast, cooked 281', 'White rice, cooked 205']);
    expect(read('two slices of bacon')).toEqual(['Bacon, cooked 112']);
    expect(read('1/2 cup granola')).toBeNull(); // "half cup" is the portion it knows
    expect(read('1.5 normal shakes')).toEqual(['Protein shake 360']);
  });
  it("leaves anything it isn't sure of to Claude", () => {
    for (const t of ['rice', 'eggs', 'chicken breast', 'cheese', 'burger from that place', '2 eggs and leftover curry', '2 rice', '', 'and', '0 eggs', '2% milk']) expect(read(t), t).toBeNull();
  });
});

describe('foods to avoid', () => {
  const out = (name: string, ...rules: string[]) => isExcluded(ref(name), rules);
  it('understands allergies and diets', () => {
    expect(out('Cottage cheese, 2%', 'Dairy')).toBe(true);
    expect(out('Whey protein powder', 'lactose intolerant')).toBe(true);
    expect(out('Shrimp, cooked', 'shellfish')).toBe(true);
    expect(out('Almonds', 'tree nuts')).toBe(true);
    expect(out('Peanut butter', 'nut allergy')).toBe(true);
    expect(out('Pasta, cooked', 'gluten')).toBe(true);
    expect(out('Salmon, cooked', 'vegetarian')).toBe(true);
    expect(out('Egg', 'vegan')).toBe(true);
    expect(out('Mushrooms, raw', 'mushrooms')).toBe(true);
    expect(out('Canned tuna in water', 'fish')).toBe(true);
  });
  it("doesn't rule out everything", () => {
    expect(out('Peanut butter', 'dairy')).toBe(false);
    expect(out('Almond milk, unsweetened', 'dairy')).toBe(false);
    expect(out('Chicken breast, cooked', 'dairy', 'shellfish', 'pork')).toBe(false);
    expect(out('Egg', 'gluten')).toBe(false);
    expect(out('White rice, cooked', 'gluten')).toBe(false);
  });
  it('checks the ingredients of library foods', () => {
    expect(isExcluded({ ...shake, name: 'Usual', aliases: [], ingredients: ['Whey protein powder'] }, ['dairy'])).toBe(true);
  });
});

describe('closing a gap', () => {
  const gap = (avoid: string[] = [], like: string[] = [], left = m(600, 50, 60, 20)) => closeGap(reference, 'proteinG', 50, left, { avoid, like });
  it('suggests different foods that fit', () => {
    const ideas = gap();
    expect(ideas).toHaveLength(4);
    for (const i of ideas) {
      expect(i.item.macros.proteinG, i.food.name).toBeGreaterThanOrEqual(25);
      expect(i.item.macros.kcal, i.food.name).toBeLessThanOrEqual(625);
      expect(i.item.macros.fatG, i.food.name).toBeLessThanOrEqual(23);
    }
    expect(ideas.filter((i) => /chicken|turkey/i.test(i.food.name)).length).toBeLessThanOrEqual(1);
  });
  it('respects what the user avoids and likes', () => {
    expect(gap(['fish', 'shellfish', 'dairy']).some((i) => /tuna|cod|shrimp|tilapia|salmon|whey|cottage|yogurt/i.test(i.food.name))).toBe(false);
    expect(gap([], ['cottage cheese'])[0].food.name).toMatch(/Cottage/);
    expect(gap(['vegan']).every((i) => /tofu|soy|edamame|lentil/i.test(i.food.name))).toBe(true);
  });
  it('stays within the calories left', () => {
    expect(gap([], [], m(150, 50, 0, 5)).every((i) => i.item.macros.kcal <= 175)).toBe(true);
    expect(gap([], [], m(-200, 50, 0, 5))).toEqual([]);
  });
  it('can fill carbs', () => {
    const ideas = closeGap(reference, 'carbsG', 60, m(500, 5, 60, 10), { avoid: [], like: [] });
    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas.every((i) => i.item.macros.carbsG >= 30 && i.quantity <= 300)).toBe(true);
    expect(ideas.filter((i) => /rice|pasta|oat/i.test(i.food.name)).length).toBeLessThanOrEqual(1);
  });
});

describe('which macros count', () => {
  const processed = (logId: string, kcal: number): Processed => ({ logId, date: TODAY, items: [item('Curry', m(kcal))] });
  it('follows the order in schemas/README.md', () => {
    const known = meal('a', { items: [item('Egg', m(70))] });
    expect(viewMeal({ ...known, replaces: 'z' }, processed('a', 500))).toMatchObject({ from: 'known', macros: m(70) });
    expect(viewMeal(known, processed('a', 500))).toMatchObject({ from: 'claude', macros: m(500) });
    expect(viewMeal(known)).toMatchObject({ from: 'known' });
    expect(viewMeal(meal('a', { description: 'x', estimate: m(400) }))).toMatchObject({ from: 'estimate', macros: m(400) });
    expect(viewMeal(meal('a', { description: 'x' }))).toMatchObject({ from: 'pending', macros: null });
    expect(viewMeal(meal('a', { description: 'water' }), { ...processed('a', 0), items: [] })).toMatchObject({ from: 'claude', macros: m(0) });
  });
  it('adds up a day, leaving out planned meals', () => {
    const day = [
      meal('a', { items: [item('Egg', m(70, 6))] }), meal('b', { description: 'x', estimate: m(400, 30) }),
      meal('c', { description: 'y' }), meal('d', { status: 'planned', items: [item('Steak', m(500))] }),
    ].map((x) => viewMeal(x));
    expect(dayTotals(day)).toEqual({ solid: m(70, 6), estimated: m(400, 30), total: m(470, 36), pending: 1 });
  });
  it('keeps favorites through corrections and deletions', () => {
    const fav = { schemaVersion: 1, id: 'f', type: 'favorite', loggedAt: '', date: TODAY, mealId: 'a', alias: 'Usual lunch' } as Favorite;
    const first = meal('a', { items: [item('Wrap', m(500))] });
    const fixed = meal('b', { replaces: 'a', items: [item('Wrap', m(450))] });
    const kcal = (meals: Meal[], lib: Food[] = []) => favoriteFoods([fav], meals, new Map(), lib).map((f) => f.macros.kcal);
    expect(kcal([first])).toEqual([500]);
    expect(kcal([first, fixed])).toEqual([450]);
    expect(kcal([first, fixed, meal('c', { replaces: 'b', deleted: true })])).toEqual([450]);
    expect(kcal([first], [{ ...shake, id: 'usual-lunch' }])).toEqual([]);
    expect(recognize('usual lunch', indexFoods(favoriteFoods([fav], [first], new Map(), [])))![0].macros.kcal).toBe(500);
  });
});

describe('targets', () => {
  const session = (date: string, kind: PlanSession['kind']) => ({ id: date, date, kind, title: 'x' });
  it('knows a training day', () => {
    const w = [{ date: back(1) } as Workout];
    expect(isTrainingDay(back(1), w, [], TODAY)).toBe(true);
    expect(isTrainingDay(TODAY, w, [session(TODAY, 'lift')], TODAY)).toBe(true);
    expect(isTrainingDay(TODAY, w, [session(TODAY, 'rest')], TODAY)).toBe(false);
    expect(isTrainingDay(back(2), w, [session(back(2), 'lift')], TODAY)).toBe(false); // missed
    expect(isTrainingDay(back(2), w, [session(back(2), 'run')], TODAY)).toBe(true);
  });
  it('uses the other target if one is missing', () => {
    expect(targetFor({ trainingDay: m(2000), restDay: null }, false)).toEqual(m(2000));
    expect(targetFor(null, true)).toBeNull();
  });

  const body = { heightIn: 70, birthDate: '2000-01-01', sex: 'male' as const };
  const suggest = (phase: string | null, days = 4, measured: Measured | null = null) => {
    const s = suggestTargets({ body }, 180, phase, days, TODAY, measured);
    if ('missing' in s) throw new Error('missing');
    return s;
  };
  it('keeps protein the same, with more carbs on training days', () => {
    const { trainingDay: t, restDay: r } = suggest('cutting');
    expect(t.proteinG).toBe(r.proteinG);
    expect(t.fatG).toBe(r.fatG);
    expect(t.carbsG - r.carbsG).toBe(50);
    for (const d of [t, r]) expect(Math.abs(d.proteinG * 4 + d.carbsG * 4 + d.fatG * 9 - d.kcal)).toBeLessThanOrEqual(5);
  });
  it('fits the phase, and never cuts too fast', () => {
    const avg = (p: string | null) => { const s = suggest(p); return (s.trainingDay.kcal * 4 + s.restDay.kcal * 3) / 7; };
    const maintain = suggest('maintaining').maintenanceKcal;
    expect(avg('bulking')).toBeGreaterThan(maintain * 1.08);
    expect(avg('bulking')).toBeLessThan(maintain * 1.2);
    expect(Math.abs(avg('maintaining') - maintain)).toBeLessThan(40);
    const lossPerWeek = ((maintain - avg('cutting')) * 7) / 3500;
    expect(lossPerWeek / 180).toBeGreaterThan(0.004);
    expect(lossPerWeek / 180).toBeLessThan(0.01);
    expect(suggest('cutting').trainingDay.proteinG / (180 / 2.20462)).toBeGreaterThanOrEqual(1.6);
  });
  it('learns from real intake, within reason', () => {
    const formula = suggest('maintaining').maintenanceKcal;
    const { maintenanceKcal, basis } = suggest('maintaining', 4, { avgKcal: 2400, perWeekLb: -0.5 });
    expect(maintenanceKcal).toBe(2650);
    expect(basis).toMatch(/logged meals/);
    expect(suggest('maintaining', 4, { avgKcal: 1000, perWeekLb: 0 }).maintenanceKcal).toBeGreaterThanOrEqual(formula * 0.79);
  });
  it('never suggests too little, even on rest days or when already light', () => {
    const small = suggestTargets({ body: { heightIn: 60, birthDate: '1980-01-01', sex: 'female' } }, 115, 'cutting', 4, TODAY);
    if ('missing' in small) throw new Error('missing');
    expect(small.restDay.kcal).toBeGreaterThanOrEqual(1180);
    const thin = (phase: string) => suggestTargets({ body }, 120, phase, 4, TODAY);
    expect((thin('cutting') as { restDay: { kcal: number } }).restDay.kcal).toBeGreaterThan(suggest('cutting').restDay.kcal * 0.8);
    expect((thin('cutting') as { trainingDay: { kcal: number } }).trainingDay.kcal).toBe((thin('maintaining') as { trainingDay: { kcal: number } }).trainingDay.kcal);
    const fast = suggestTargets({ body }, 180, 'cutting', 4, TODAY, null, -2.5);
    expect((fast as { trainingDay: { kcal: number } }).trainingDay.kcal).toBeGreaterThan(suggest('cutting').trainingDay.kcal);
  });
  it('trusts real intake more as more days are logged', () => {
    const at = (d: number) => suggest('maintaining', 4, { avgKcal: 2400, perWeekLb: -0.5, days: d }).maintenanceKcal;
    const formula = suggest('maintaining').maintenanceKcal;
    expect(Math.abs(at(7) - 2650)).toBeLessThan(Math.abs(formula - 2650));
    expect(at(12)).toBe(2650);
  });
  it('uses whichever targets were set last, unless Claude locked them', () => {
    const claude = { trainingDay: m(2000), restDay: m(1800), updatedAt: '2030-03-01T12:00:00Z' };
    const chosen = (setAt: string) => ({ trainingDay: m(2200), restDay: m(2000), setAt });
    const older = chosen('2030-02-28T12:00:00-05:00'), newer = chosen('2030-03-01T09:00:00-05:00');
    expect(activeTargets(claude, older)).toEqual({ targets: claude, from: 'claude' });
    expect(activeTargets(claude, newer)).toMatchObject({ targets: { trainingDay: m(2200) }, from: 'phone' });
    expect(activeTargets({ ...claude, locked: true }, newer).from).toBe('claude');
    expect(activeTargets({ trainingDay: null, restDay: null, locked: true }, newer).targets?.trainingDay).toBeNull();
    expect(activeTargets({ trainingDay: null, restDay: null }, newer).from).toBe('phone');
    expect(activeTargets(null, null)).toEqual({ targets: null, from: null });
  });
  it('offers a change only when it matters', () => {
    const s = suggest('cutting');
    const set = (kcal: number, daysAgo: number) => {
      const shift = (x: typeof s.restDay) => ({ ...x, kcal: x.kcal + kcal });
      return { trainingDay: shift(s.trainingDay), restDay: shift(s.restDay), updatedAt: `${back(daysAgo)}T12:00:00Z` };
    };
    expect(worthChanging(set(50, 30), s, TODAY)).toBe(false);
    expect(worthChanging(set(150, 30), s, TODAY)).toBe(true);
    expect(worthChanging(set(150, 3), s, TODAY)).toBe(false); // give it time
    expect(worthChanging(set(150, 3), s, TODAY, back(1))).toBe(true); // the phase changed
    expect(worthChanging(set(400, 3), s, TODAY)).toBe(true);
  });
  it("won't guess when a health condition makes it risky", () => {
    const condition = (name: string, note?: string) => careReason({ health: { conditions: [{ name, note }] } });
    expect(condition('Type 2 diabetes')).toBe('Type 2 diabetes');
    expect(condition('Made-up thing', 'History of an eating disorder')).toBe('Made-up thing');
    expect(careReason({ health: { medications: [{ name: 'Insulin glargine' }] } })).toBe('Insulin glargine');
    for (const x of ['Seasonal allergies', 'Prediabetes', 'Pre-diabetes', 'Insulin resistance', 'Family history of diabetes']) expect(condition(x), x).toBeNull();
    expect(careReason({})).toBeNull();
  });
  it('suggests targets to people taking a GLP-1 medicine', () => {
    const taking = (name: string): Facts => ({ body, health: { medications: [{ name, note: 'Weekly, for weight loss' }] } });
    for (const x of ['Tirzepatide', 'trizepetide', 'Trizepatide 5 mg', 'Zepbound', 'Mounjaro', 'semaglutide', 'GLP-1 shot']) {
      expect(takesGlp1(taking(x)), x).toBe(true);
      expect(careReason(taking(x)), x).toBeNull();
    }
    expect(takesGlp1(taking('Cetirizine'))).toBe(false);

    const s = suggestTargets(taking('Tirzepatide'), 180, 'cutting', 4, TODAY);
    if ('missing' in s) throw new Error('missing');
    expect(s.trainingDay.proteinG).toBe(130); // 1.6 g per kg
    expect(s.restDay.kcal).toBeGreaterThanOrEqual(1780);
    expect(s.restDay.kcal).toBeLessThan(s.maintenanceKcal);
    const small = suggestTargets({ ...taking('Tirzepatide'), body: { heightIn: 63, birthDate: '1960-01-01', sex: 'male' } }, 130, 'cutting', 1, TODAY);
    if ('missing' in small) throw new Error('missing');
    expect(small.restDay.kcal).toBeLessThanOrEqual(small.maintenanceKcal + 10);
  });
  it('ignores an old lock that was only for a GLP-1 medicine', () => {
    const t = { trainingDay: m(2000), restDay: m(1800), locked: true, updatedAt: `${back(0)}T12:00:00Z` };
    const glp1: Facts = { health: { medications: [{ name: 'Tirzepatide' }] } };
    expect(isLocked(t, glp1)).toBe(false);
    expect(isLocked({ ...t, whyThisFits: 'You take tirzepatide, so this stays gentle.' }, {})).toBe(false);
    expect(isLocked(t, {})).toBe(true);
    expect(isLocked({ ...t, lockedReason: 'Made-up reason' }, glp1)).toBe(true);
    expect(isLocked({ ...t, whyThisFits: 'You have kidney disease.' }, glp1)).toBe(true);
    expect(isLocked(t, { health: { ...glp1.health, conditions: [{ name: 'Type 1 diabetes' }] } })).toBe(true);
    expect(isLocked({ ...t, locked: false }, {})).toBe(false);
    const chosen = { trainingDay: m(2200), restDay: m(2000), setAt: `${back(-1)}T12:00:00Z` };
    expect(activeTargets(t, chosen, glp1).from).toBe('phone');
    expect(activeTargets(t, chosen).from).toBe('claude');
  });
  it('splits what is left into a sensible next meal', () => {
    const target = { kcal: 2400, proteinG: 180, carbsG: 250, fatG: 75 };
    const morning = nextMeal(target, target, 0, 3, 8)!;
    expect(morning.mealsLeft).toBe(3);
    expect(morning.macros).toMatchObject({ kcal: expect.closeTo(800, -2), proteinG: 60, fatG: 25 });
    const late = nextMeal(target, target, 0, 3, 19)!;
    expect(late.mealsLeft).toBe(1);
    expect(late.macros.kcal).toBeLessThanOrEqual(1100); // no giant meal to catch up
    const fatSpent = nextMeal({ kcal: 500, proteinG: 90, carbsG: 20, fatG: -10 }, target, 2, 3, 18)!;
    expect(fatSpent.macros.fatG).toBe(0);
    for (const x of [morning, late, fatSpent]) expect(Math.abs(x.macros.proteinG * 4 + x.macros.carbsG * 4 + x.macros.fatG * 9 - x.macros.kcal)).toBeLessThanOrEqual(5);
    expect(nextMeal({ ...target, kcal: 100 }, target, 3, 3, 18)).toBeNull();
    expect(nextMeal(target, target, 0, 3, 23)).toBeNull();
  });
  it('asks instead of guessing', () => {
    expect(suggestTargets({}, null, null, 3, TODAY)).toEqual({ missing: ['height', 'birth date', 'sex', 'weight'] });
    expect(suggestTargets({ body: { ...body, birthDate: '2015-01-01' } }, 120, 'cutting', 3, TODAY)).toHaveProperty('missing');
  });
});

describe('weight trend', () => {
  const w = (daysAgo: number, weightLb: number) => ({ schemaVersion: 1, id: `w${daysAgo}`, type: 'weighin', loggedAt: '', date: back(daysAgo), weightLb }) as Weighin;
  it('averages recent readings and finds the direction', () => {
    expect(weightTrend([w(21, 183), w(14, 182), w(7, 181), w(0, 180)], TODAY)).toEqual({ nowLb: 181, readings: 3, perWeekLb: -1 });
  });
  it('waits for enough readings, and forgets old ones', () => {
    expect(weightTrend([], TODAY)).toBeNull();
    expect(weightTrend([w(3, 180), w(2, 178), w(1, 182), w(0, 180)], TODAY)).toMatchObject({ nowLb: 180, perWeekLb: null });
    expect(weightTrend([w(300, 220), w(0, 180)], TODAY)).toMatchObject({ nowLb: 180, readings: 1 });
  });
});

describe('report for Claude', () => {
  const data = (more: Partial<NutritionData> = {}): NutritionData => ({ meals: [], processed: [], favorites: [], weighins: [], workouts: [], sessions: [], targets: null, facts: {}, phase: null, handled: {}, library: [], ...more });
  it('lists what needs counting, and corrections', () => {
    const a = meal('a', { items: [item('Egg', m(210))] });
    const meals = [a, meal('b', { replaces: 'a', items: [item('Egg', m(140))] }), meal('c', { description: 'curry' }), meal('d', { description: 'pie', estimate: m(300) }), meal('e', { description: 'soup' })];
    const r = nutritionReport(data({ meals, processed: [{ logId: 'e', date: TODAY, items: [item('Soup', m(200))] }], targets: { trainingDay: m(2000), restDay: m(1800) } }), TODAY);
    expect(r.mealsToCount.map((x) => x.logId)).toEqual(['c', 'd']);
    expect(r.corrections).toHaveLength(1);
    expect(r.eaten.kcal).toBe(640);
    expect(r.left!.kcal).toBe(1160);
    expect(nutritionReport(data({ meals, handled: { meals: ['b'] } }), TODAY).corrections).toEqual([]);
  });
  it('warns about losing weight too fast', () => {
    const weighins = [21, 14, 7, 0].map((d) => ({ schemaVersion: 1, id: `w${d}`, type: 'weighin', loggedAt: '', date: back(d), weightLb: 180 + d / 2 }) as Weighin);
    expect(nutritionReport(data({ weighins }), TODAY, true)).toMatchObject({ weight: { warning: expect.any(String) } });
  });

  it('runs in a data repo, and leaves it valid', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    const put = (path: string, data: unknown) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), typeof data === 'string' ? data : JSON.stringify(data));
    };
    const node = (...args: string[]) => execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
    try {
      for (const [p, t] of Object.entries({ ...template, ...kit })) put(p, t);
      expect(JSON.parse(node('.hudfit/nutrition.mjs', '--full'))).toMatchObject({ mealsToCount: [], suggestedTargets: { missing: expect.any(Array) } });
      const settings = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8'));
      const macros = { kcal: 2000, proteinG: 150, carbsG: 200, fatG: 65 };
      put('settings.json', { ...settings, body: { heightIn: 70, birthDate: '2000-01-01', sex: 'male' }, nutritionTargets: { trainingDay: macros, restDay: macros, setAt: '2030-03-01T09:00:00-05:00' } });
      expect(JSON.parse(node('.hudfit/nutrition.mjs', '--full'))).toMatchObject({ suggestedTargets: { missing: ['weight'] }, currentTargets: { trainingDay: macros }, targetsSetBy: 'the user, in the app' });
      put('plans/nutrition-targets.json', { schemaVersion: 1, trainingDay: macros, restDay: macros, locked: true, lockedReason: 'Made up' });
      const check = node('.hudfit/validate.mjs');
      expect(check).toContain('OK');
      expect(check).not.toContain('WARNING');
      const id = '01J00000000000000000000001';
      put(`logs/meals/2030-03/${id}.json`, meal(id, { loggedAt: '2030-03-01T12:00:00Z', description: 'curry' }));
      put('logs/meals/2030-03/broken.json', '{broken');
      expect(JSON.parse(node('.hudfit/nutrition.mjs')).mealsToCount).toHaveLength(1);
      expect(JSON.parse(node('.hudfit/nutrition.mjs', '--find', 'chicken', 'breast'))[0]).toMatchObject({ source: 'reference', id: 'chicken-breast-cooked' });
      rmSync(join(dir, 'logs/meals/2030-03/broken.json'));
      node('.hudfit/nutrition.mjs', '--handled');
      node('.hudfit/nutrition.mjs', '--handled');
      expect(JSON.parse(readFileSync(join(dir, 'sync-state.json'), 'utf8')).handledLogs.meals).toEqual([id]);
      expect(node('.hudfit/validate.mjs')).toContain('OK');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
