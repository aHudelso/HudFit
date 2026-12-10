// Reading nutrition labels, and saving their photos. The labels are made up.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { openDb, type LogEntry } from '../src/core/db.ts';
import { collectData } from '../src/core/export.ts';
import { GitHub } from '../src/core/github.ts';
import { addsUp, readLabel } from '../src/core/label.ts';
import { favoriteFoods, mealName, nutritionReport, viewMeal, type Favorite, type Meal } from '../src/core/nutrition.ts';
import { photoPath, pull, push, saveLog } from '../src/core/sync.ts';
import { MockGitHub } from './mock-github.ts';

const want = { kcal: 230, proteinG: 3, carbsG: 37, fatG: 8 };
const label = (fat: string, carbs: string, protein: string, calories = 'Calories 230') => `Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
${calories}
% Daily Value*
Total Fat ${fat} 10%
Saturated Fat 1g 5%
Trans Fat 0g
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate ${carbs} 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Protein ${protein}
* The % Daily Value (DV) tells you how much a nutrient in
a serving of food contributes to a daily diet. 2,000 calories
a day is used for general nutrition advice.`;

describe('reading a label', () => {
  it('finds the serving and the four numbers', () => {
    expect(readLabel(label('8g', '37g', '3g'))).toEqual({ servingSize: '2/3 cup (55g)', macros: want });
  });
  it('copes with a "g" misread as a digit, using the calories', () => {
    expect(readLabel(label('89', '374', '39')).macros).toEqual(want);
    expect(readLabel(label('8q', '37 g', '3 q')).macros).toEqual(want);
    // "14" with no unit really is 14 here.
    expect(readLabel(label('14', '20g', '6g', 'Calories 230')).macros).toEqual({ kcal: 230, fatG: 14, carbsG: 20, proteinG: 6 });
  });
  it('leaves out what it cannot be sure of', () => {
    expect(readLabel(label('89', '374', '39', 'Calor1es')).macros).toEqual({ carbsG: 37 });
    expect(readLabel(label('8g', '???', '39')).macros).toEqual({ kcal: 230, fatG: 8 });
    expect(readLabel('Ingredients: whey protein isolate, milk fat, sugar')).toEqual({ macros: {} });
    expect(readLabel('')).toEqual({ macros: {} });
  });
  it('finds calories in their usual places, and not in the fine print', () => {
    const kcal = (s: string) => readLabel(s).macros.kcal;
    expect(kcal('Calories 230 Calories from Fat 72')).toBe(230);
    expect(kcal('Amount per serving\nCalories\n230')).toBe(230);
    expect(kcal('Amount per serving\n230\nCalories')).toBe(230);
    expect(kcal('Calories 0')).toBe(0);
    expect(kcal('Calories from Fat 72')).toBeUndefined();
    expect(kcal('Percent daily values are based on a 2,000 calorie diet.\nCalories: 2,000 2,500')).toBeUndefined();
  });
  it('handles zeros, small amounts and other kinds of fat and carbs', () => {
    expect(readLabel('Calories 5\nTotal Fat Og 0%\nTotal Carb. less than 1g\nNet Carbs 9g\nProtein Og').macros).toEqual({ kcal: 5, fatG: 0, carbsG: 1, proteinG: 0 });
    expect(readLabel('Saturated Fat 4g\nPolyunsaturated Fat 2g').macros).toEqual({});
    expect(readLabel('Total Fat 2.5g\nProtein 0,5g').macros).toEqual({ fatG: 2.5, proteinG: 0.5 });
  });
  it('leaves labels per 100 g to the user, so servings are not mixed up', () => {
    expect(readLabel('Per 100 g\nEnergy 1046 kJ / 250 kcal\nFat 8g\nCarbohydrate 37g\nProtein 3g').macros).toEqual({});
  });
  it('notices numbers that do not add up', () => {
    expect(addsUp(want)).toBe(true);
    expect(addsUp({ ...want, fatG: 89 })).toBe(false);
    expect(addsUp({ kcal: 15, proteinG: 0, carbsG: 3, fatG: 0 })).toBe(true);
  });
});

describe('meals with a label', () => {
  const photo = photoPath('2030-01-15', '01J00000000000000000000009');
  const meal = (more: Partial<Meal>): Meal => ({ schemaVersion: 1, id: '01J00000000000000000000001', type: 'meal', loggedAt: '2030-01-15T12:00:00-05:00', date: '2030-01-15', status: 'eaten', photos: [photo], label: { servings: 1.5 }, ...more });
  const items = [{ name: 'Bar', amount: { quantity: 1.5, unit: 'portion' as const, portionName: 'serving' }, macros: { kcal: 300, proteinG: 30, carbsG: 33, fatG: 6 } }];
  const favorite = { schemaVersion: 1, id: '01J00000000000000000000002', type: 'favorite', loggedAt: '2030-01-15T12:00:00-05:00', date: '2030-01-15', mealId: '01J00000000000000000000001', alias: 'usual bar' } as Favorite;

  it('match the schema', () => {
    const ajv = new Ajv({ strict: false, formats: { date: true, 'date-time': true } });
    for (const f of ['common', 'log-meal']) ajv.addSchema(JSON.parse(readFileSync(`schemas/${f}.schema.json`, 'utf8')));
    const valid = ajv.getSchema('https://hudfit.invalid/schemas/log-meal.schema.json')!;
    expect(valid(meal({}))).toBe(true);
    expect(valid(meal({ items, label: { servings: 1.5, servingSize: '1 bar' } }))).toBe(true);
    expect(valid(meal({ label: { servings: 0 } }))).toBe(false);
  });
  it('give Claude the photo and servings to count', () => {
    const report = (m: Meal) => nutritionReport({ meals: [m], processed: [], favorites: [], weighins: [], workouts: [], sessions: [], targets: null, facts: {}, phase: null, handled: {}, library: [] }, '2030-01-15');
    expect(mealName(viewMeal(meal({})))).toBe('Scanned label');
    expect(report(meal({})).mealsToCount).toMatchObject([{ label: { servings: 1.5 }, photos: [photo] }]);
    expect(report(meal({ items })).mealsToCount).toEqual([]);
  });
  it('become favorites by the serving', () => {
    const saved = (m: Meal) => favoriteFoods([favorite], [m], new Map(), [])[0].macros;
    expect(saved(meal({ items }))).toEqual({ kcal: 200, proteinG: 20, carbsG: 22, fatG: 4 });
    expect(saved(meal({ items, label: undefined, photos: undefined }))).toMatchObject({ kcal: 300 });
  });
});

describe('photos', () => {
  it('upload with their entry, exactly as they were, and stay off the phone', async () => {
    const server = new MockGitHub();
    server.write({ 'README.md': 'x' });
    const gh = new GitHub({ owner: 'someone', repo: 'hudfit-data', token: 'test-token' }, server.fetch);
    const db = await openDb('photos');
    const bytes = Uint8Array.from({ length: 600 }, (_, i) => (i * 7) % 256);
    const path = photoPath('2030-01-15');
    const entry: LogEntry = { schemaVersion: 1, id: '01J00000000000000000000001', type: 'meal', loggedAt: '2030-01-15T12:00:00-05:00', date: '2030-01-15', status: 'eaten', photos: [path], label: { servings: 1 } };
    expect(path).toMatch(/^logs\/media\/2030-01\/[0-9A-Z]{26}\.jpg$/);
    await saveLog(db, 'meal', entry, [{ path, base64: Buffer.from(bytes).toString('base64') }]);

    server.offline = true;
    expect((await collectData(db, gh)).files.get(path)).toEqual(bytes);
    await expect(push(db, gh)).rejects.toMatchObject({ kind: 'offline' });
    expect(await db.count('outbox')).toBe(2);

    server.offline = false;
    const before = server.commits.size;
    await push(db, gh);
    expect(server.commits.size).toBe(before + 1);
    expect([...server.commits.values()].at(-1)!.message).toBe('phone: 1 entry');
    expect(await db.count('outbox')).toBe(0);
    const tree = await gh.list(await gh.headCommit());
    expect(await gh.readBytes(tree.find((e) => e.path === path)!.sha)).toEqual(bytes);
    await pull(db, gh);
    expect(await db.get('files', path)).toBeUndefined();
    expect((await collectData(db, gh)).files.get(path)).toEqual(bytes);
  });
});
