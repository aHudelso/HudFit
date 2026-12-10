import type { Food } from '../core/food.ts';
import { slug } from '../core/ids.ts';
import data from './foods.json';

/**
 * Common foods, from USDA FoodData Central (SR Legacy, public domain). `fdc` is each food's ID there.
 * `m` is kcal, protein, carbs and fat per 100 g.
 */
interface Row { fdc: number; name: string; aliases?: string[]; m: number[]; portions?: Record<string, number>; tags?: string[] }

export const reference: Food[] = (data as Row[]).map((r) => ({
  source: 'reference', id: slug(r.name), name: r.name, aliases: r.aliases,
  macros: { kcal: r.m[0], proteinG: r.m[1], carbsG: r.m[2], fatG: r.m[3] },
  per: { quantity: 100, unit: 'g' },
  portions: Object.entries(r.portions ?? {}).map(([name, grams]) => ({ name, grams })),
  tags: r.tags,
}));
