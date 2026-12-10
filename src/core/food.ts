// Foods, amounts and macros. No screens, and nothing here needs a signal.

export interface Macros { kcal: number; proteinG: number; carbsG: number; fatG: number }
export type MacroKey = keyof Macros;
export interface Amount { quantity: number; unit: 'g' | 'oz' | 'ml' | 'portion'; portionName?: string }
export interface Food {
  source: 'library' | 'reference'; id: string; name: string; aliases?: string[];
  macros: Macros; /** The amount the macros describe. */ per: Amount;
  portions?: { name: string; grams: number }[]; ingredients?: string[];
  /** Built-in foods only: 'protein' and 'carb' mark good ways to fill a gap. The rest are allergens and food types. */
  tags?: string[];
}
export interface MealItem { name: string; food?: { source: 'library' | 'reference'; id: string }; amount?: Amount; macros: Macros; confidence?: 'low' | 'medium' | 'high' }

export const ZERO: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
const G_PER_OZ = 28.3495;

export function scale(m: Macros, by: number): Macros {
  const one = (n: number) => Math.round(n * by * 10) / 10;
  return { kcal: Math.round(m.kcal * by), proteinG: one(m.proteinG), carbsG: one(m.carbsG), fatG: one(m.fatG) };
}
export function add(...all: Macros[]): Macros {
  const sum = (k: MacroKey) => Math.round(all.reduce((n, m) => n + m[k], 0) * 10) / 10;
  return { kcal: sum('kcal'), proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG') };
}
export const sumItems = (items: MealItem[]) => add(ZERO, ...items.map((i) => i.macros));

// --- Amounts ---

/** A unit a food can be measured in. `factor` is how many lots of its macros are in one unit. */
export interface UnitOption { label: string; unit: Amount['unit']; portionName?: string; factor: number; grams?: number }

export function units(food: Food): UnitOption[] {
  const { per } = food;
  const portion = (name: string, factor: number, grams?: number): UnitOption => ({ label: name, unit: 'portion', portionName: name, factor, grams });
  if (per.unit === 'ml') return [{ label: 'ml', unit: 'ml', factor: 1 / per.quantity }, portion('cup', 240 / per.quantity), portion('fl oz', 29.57 / per.quantity)];

  let perGrams = per.unit === 'g' ? per.quantity : per.unit === 'oz' ? per.quantity * G_PER_OZ : 0;
  const own: UnitOption[] = [];
  if (per.unit === 'portion') {
    const name = per.portionName ?? 'serving';
    const grams = food.portions?.find((p) => p.name === name)?.grams;
    own.push(portion(name, 1 / per.quantity, grams));
    if (grams) perGrams = grams * per.quantity;
  }
  if (!perGrams) return own;
  return [
    ...own,
    ...(food.portions ?? []).filter((p) => p.name !== own[0]?.portionName).map((p) => portion(p.name, p.grams / perGrams, p.grams)),
    { label: 'g', unit: 'g', factor: 1 / perGrams, grams: 1 },
    { label: 'oz', unit: 'oz', factor: G_PER_OZ / perGrams, grams: G_PER_OZ },
  ];
}

export function makeItem(food: Food, quantity: number, u: UnitOption): MealItem {
  return {
    name: food.name, food: { source: food.source, id: food.id },
    amount: { quantity, unit: u.unit, ...(u.portionName ? { portionName: u.portionName } : {}) },
    macros: scale(food.macros, quantity * u.factor),
  };
}

function plural(n: number, name: string): string {
  if (n <= 1 || /s$|oz$|sp$/.test(name)) return name;
  return /(ch|sh)$/.test(name) ? `${name}es` : /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;
}
export function amountText(a: Amount | undefined): string {
  if (!a) return '';
  const n = Math.round(a.quantity * 100) / 100;
  return a.unit === 'portion' ? `${n} ${plural(n, a.portionName ?? 'serving')}` : `${n} ${a.unit}`;
}

/** Portion calculator: how much of a food has this much of something? Null if it has none. */
export function amountFor(food: Food, macro: MacroKey, want: number): { quantity: number; unit: UnitOption } | null {
  if (!food.macros[macro] || want <= 0) return null;
  const all = units(food);
  const unit = all.find((u) => u.unit === 'g') ?? all[0];
  const exact = want / (food.macros[macro] * unit.factor);
  const step = unit.unit === 'g' || unit.unit === 'ml' ? 5 : 0.25;
  return { quantity: Math.max(step, Math.round(exact / step) * step), unit };
}

// --- Finding foods ---

/** Lowercase, no punctuation, and singular, so "Eggs!" matches "egg". */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/(\d)(g|oz)\b/g, '$1 $2').replace(/[^\p{L}\p{N}./ ]+/gu, ' ').replace(/\.(?!\d)/g, ' ').trim().split(/\s+/)
    .map((w) => (w.length < 4 ? w : w.replace(/ies$/, 'y').replace(/(o|ch|sh)es$/, '$1').replace(/([^su])s$/, '$1'))).join(' ');
}

const keys = (f: Food) => [f.name, ...(f.aliases ?? [])].map(normalize);

export function search(foods: Food[], query: string, limit = 12): Food[] {
  const q = normalize(query);
  const words = q.split(' ').filter(Boolean);
  if (!words.length) return foods.filter((f) => f.source === 'library').slice(0, limit);
  const rank = (f: Food) => {
    const names = keys(f);
    if (names.includes(q)) return 0;
    if (names.some((n) => n.startsWith(q))) return 1;
    return 2;
  };
  return foods
    .filter((f) => { const text = ` ${keys(f).join(' ')}`; return words.every((w) => text.includes(` ${w}`)); })
    .map((f, i) => ({ f, r: rank(f) - (f.source === 'library' ? 0.5 : 0), i }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, limit).map((x) => x.f);
}

const COUNTS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 };

/** Portions too vague to assume, since "rice" could be any number of cups. */
const MEASURE = /\b(cup|tbsp|tsp|glass|oz)\b/;

/** The amount meant when none is given, such as 1 egg. Foods sold by weight have none. */
function usualUnit(food: Food): { unit: UnitOption; quantity: number } | null {
  const all = units(food);
  const first = all.find((u) => u.unit === 'portion');
  if (food.source === 'reference' && first && MEASURE.test(first.label)) return null;
  if (first && food.per.unit !== 'ml') return { unit: first, quantity: 1 };
  if (food.source === 'library' && food.per.quantity !== 100) return { unit: all.find((u) => u.unit === food.per.unit)!, quantity: food.per.quantity };
  return null;
}

function parsePart(text: string, index: Map<string, Food>): MealItem | null {
  let t = normalize(text).replace(/^(i )?(had|ate) /, '').replace(/^(my|the|some) /, '');
  const usual = (key: string, n: number) => {
    const food = index.get(key);
    const u = food && usualUnit(food);
    return u ? makeItem(food, u.quantity * n, u.unit) : null;
  };
  // "Eggs" could be any number of eggs, unless it's the user's own name for something.
  const named = index.get(t);
  const vague = named?.source === 'reference' && ((/[a-z]s$/i.test(text.trim()) && !t.endsWith('s')) || /^slice\b/.test(named.portions?.[0]?.name ?? ''));
  const whole = vague ? null : usual(t, 1);
  if (whole) return whole;

  const m = t.match(/^(\d+\/\d+|\d*\.?\d+|[a-z]+) (.+)$/);
  if (!m) return null;
  const fraction = m[1].match(/^(\d+)\/(\d+)$/);
  const n = fraction ? Number(fraction[1]) / Number(fraction[2]) : /^[a-z]/.test(m[1]) ? COUNTS[m[1]] : Number(m[1]);
  if (!n || !Number.isFinite(n)) return null;
  t = m[2].replace(/^x /, '').replace(/^(a|an|of|my) /, '');

  const weight = t.match(/^(g|gram|oz|ounce) (?:of )?(.+)$/);
  if (weight) {
    const food = index.get(weight[2]);
    const u = food && units(food).find((o) => o.unit === (weight[1][0] === 'g' ? 'g' : 'oz'));
    return u ? makeItem(food, n, u) : null;
  }
  const plain = usual(t, n);
  if (plain) return plain;
  // "2 slices of bread"
  const ws = t.split(' ');
  for (let i = 1; i < ws.length; i++) {
    const food = index.get(ws.slice(i).join(' '));
    const name = ws.slice(0, i).join(' ').replace(/ of$/, '');
    const u = food && units(food).find((o) => o.portionName && normalize(o.portionName) === name);
    if (u) return makeItem(food, n, u);
  }
  return null;
}

/** Foods by every name they go by. The user's own come first. */
export function indexFoods(foods: Food[]): Map<string, Food> {
  const index = new Map<string, Food>();
  for (const f of foods) for (const k of keys(f)) if (!index.has(k)) index.set(k, f);
  return index;
}

/** Reads a description of a meal. Null unless every part of it is a food we know, so nothing is left out by accident. */
export function recognize(text: string, index: Map<string, Food>): MealItem[] | null {
  const whole = parsePart(text, index);
  if (whole) return [whole];
  const parts = text.split(/[,;\n+&]|\band\b|\bwith\b/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const items = parts.map((p) => parsePart(p, index));
  return items.every((i) => i !== null) ? items : null;
}

// --- Foods to avoid ---

const KINDS: [tag: string, inFood: RegExp, inRule: RegExp][] = [
  ['dairy', /(?<!almond |soy|soy |oat |coconut |rice )milk|cheese|yogurt|whey|casein|(?<!ice )cream(?! of)|ice cream|(?<!peanut |almond |nut |apple )butter(?!nut)|custard|latte|pizza|protein (shake|powder)/, /dairy|milk|lactose/],
  ['egg', /\begg(?!plant)|mayo|omelet|pancake|waffle/, /\begg/],
  ['gluten', /bread|bagel|pasta|spaghetti|macaroni|noodle|wheat|flour|couscous|cracker|cereal|muffin|pancake|waffle|pizza|croissant|bun\b|roll\b|cookie|doughnut|pretzel|beer|burrito|burger|sandwich|granola|oat/, /gluten|wheat|celiac|coeliac/],
  ['peanut', /peanut/, /peanut|\bnuts?\b/],
  ['nut', /almond|walnut|cashew|pecan|pistachio|hazelnut|macadamia|mixed nut|trail mix|granola/, /\bnuts?\b|almond/],
  ['soy', /\bsoy|tofu|edamame|tempeh|miso/, /soy/],
  ['shellfish', /shrimp|crab|lobster|clam|scallop|oyster|mussel|prawn/, /shellfish|seafood|crustacean|vegetarian|vegan/],
  ['fish', /salmon|tuna|tilapia|\bcod\b|halibut|trout|sardine|\bfish/, /seafood|\bfish|vegetarian|vegan/],
  ['beef', /beef|steak|burger|jerky|meatball/, /beef|red meat|\bmeat\b|vegetarian|vegan/],
  ['pork', /pork|bacon|\bham\b|sausage|pepperoni|hot dog|bologna/, /pork|red meat|\bmeat\b|vegetarian|vegan/],
  ['lamb', /lamb/, /lamb|red meat|\bmeat\b|vegetarian|vegan/],
  ['poultry', /chicken|turkey/, /poultry|\bmeat\b|vegetarian|vegan/],
];

/** Whether a food breaks one of the user's rules, such as "dairy" or "mushrooms". Errs toward yes. */
export function isExcluded(food: Food, rules: string[]): boolean {
  const text = [food.name, ...(food.aliases ?? []), ...(food.ingredients ?? [])].join(' ').toLowerCase();
  return rules.some((raw) => {
    const rule = raw.toLowerCase();
    if (` ${normalize(text)} `.includes(` ${normalize(rule)}`)) return true;
    if (/vegan/.test(rule) && (KINDS[0][1].test(text) || KINDS[1][1].test(text) || food.tags?.some((t) => t === 'dairy' || t === 'egg'))) return true;
    return KINDS.some(([tag, inFood, inRule]) => inRule.test(rule) && (inFood.test(text) || food.tags?.includes(tag)));
  });
}

// --- Closing a gap ---

const CARB_KINDS = [/bread|bagel|muffin|tortilla/, /rice|pasta|noodle|couscous|quinoa|oat/, /potato/];

export interface FoodIdea { food: Food; quantity: number; unit: UnitOption; item: MealItem }

/** Foods that would supply what's still needed, within the calories and fat that are left. */
export function closeGap(foods: Food[], macro: 'proteinG' | 'carbsG', need: number, left: Macros, rules: { avoid: string[]; like: string[] }, limit = 4): FoodIdea[] {
  const perKcal = (f: Food) => (f.macros[macro] * 4) / Math.max(1, f.macros.kcal);
  // Protein per calorie. For carbs nearly everything scores alike, so prefer what's less bulky to eat.
  const fit = (f: Food, grams: number) => (macro === 'proteinG' ? perKcal(f) : Math.min(perKcal(f), 0.85) - grams / 1000);
  const wanted = macro === 'proteinG' ? 'protein' : 'carb';
  const ideas = foods
    .filter((f) => (f.source === 'reference' ? f.tags?.includes(wanted) : perKcal(f) >= (macro === 'proteinG' ? 0.4 : 0.7)))
    .filter((f) => f.macros[macro] > 0 && !isExcluded(f, rules.avoid))
    .flatMap((food): (FoodIdea & { score: number })[] => {
      const a = amountFor(food, macro, need);
      if (!a) return [];
      const step = a.unit.unit === 'g' || a.unit.unit === 'ml' ? 5 : 0.5;
      const one = food.macros;
      const most = Math.min(
        a.quantity, (left.kcal + 25) / (one.kcal * a.unit.factor || 1), one.fatG ? (Math.max(0, left.fatG) + 3) / (one.fatG * a.unit.factor) : Infinity,
        a.unit.grams ? 300 / a.unit.grams : a.unit.unit === 'ml' ? 700 : 3,
      );
      const quantity = Math.floor(most / step + 1e-9) * step;
      if (quantity <= 0) return [];
      const item = makeItem(food, quantity, a.unit);
      if (item.macros[macro] < need * 0.5) return [];
      const liked = isLiked(food, rules.like);
      return [{ food, quantity, unit: a.unit, item, score: fit(food, quantity * (a.unit.grams ?? 0)) + (liked ? 0.5 : 0) + (food.source === 'library' ? 0.3 : 0) }];
    })
    .sort((a, b) => b.score - a.score);

  // One of each kind, so it isn't four sorts of chicken.
  const kinds = new Set<string>();
  return ideas.filter(({ food }) => {
    const text = food.name.toLowerCase();
    const kind = macro === 'carbsG' && food.source === 'reference'
      ? (CARB_KINDS.find((k) => k.test(text))?.source ?? 'fruit')
      : (KINDS.find(([tag, inFood]) => tag !== 'gluten' && inFood.test(text))?.[0] ?? food.id);
    return !kinds.has(kind) && kinds.add(kind);
  }).slice(0, limit).map(({ food, quantity, unit, item }) => ({ food, quantity, unit, item }));
}

function isLiked(food: Food, likes: string[]): boolean {
  const names = keys(food);
  return likes.map(normalize).some((l) => l.length > 2 && names.some((n) => ` ${n} `.includes(` ${l} `) || l.includes(n)));
}

// --- Showing numbers ---

export const macroText = (m: Macros) => `${Math.round(m.kcal).toLocaleString()} kcal · ${Math.round(m.proteinG)} P · ${Math.round(m.carbsG)} C · ${Math.round(m.fatG)} F`;

/** "160 g (5.6 oz)", with the user's own unit first. */
export function weightText(grams: number, unit: 'g' | 'oz'): string {
  const g = `${Math.round(grams)} g`, oz = `${Math.round((grams / G_PER_OZ) * 10) / 10} oz`;
  return unit === 'oz' ? `${oz} (${g})` : `${g} (${oz})`;
}

/** An amount of a food, in words. */
export const ideaText = (quantity: number, u: UnitOption, unit: 'g' | 'oz') =>
  u.unit === 'g' ? weightText(quantity, unit) : amountText({ quantity, unit: u.unit, portionName: u.portionName });
