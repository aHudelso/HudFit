// Makes sense of the text on a US Nutrition Facts label, which a phone's camera often reads imperfectly.
import type { MacroKey, Macros } from './food.ts';

export interface LabelFacts { servingSize?: string; macros: Partial<Macros> }

const PER_G: Record<Exclude<MacroKey, 'kcal'>, number> = { proteinG: 4, carbsG: 4, fatG: 9 };
const energy = (m: Macros) => m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;

/** Whether the calories roughly match the rest. If not, something was probably misread. */
export const addsUp = (m: Macros) => Math.abs(energy(m) - m.kcal) <= Math.max(40, m.kcal * 0.25);

/** The amounts one line could mean, likeliest first. A "g" is easily misread as a digit, so "89" or "84" may really be "8g". */
function grams(after: string): number[] {
  const clear = after.replace(/^([^\d]{0,4}?)[oO]\s?[gq9]/, '$10g').replace(/^([^\d]{0,4}?)[lI|](\d?)\s?[gq]/, '$11$2g');
  const m = /^[^\d<]{0,4}(?:less than\s*)?<?\s*(\d{1,4}(?:[.,]\d)?)(?![\d.,]*\s*%)\s*([a-z]*)/i.exec(clear);
  if (!m || /^m[gq]/i.test(m[2])) return [];
  const all = [Number(m[1].replace(',', '.'))];
  if (!/^[gq]/i.test(m[2]) && /^\d+[4689]$/.test(m[1])) all.push(Number(m[1].slice(0, -1)));
  return all.filter((n) => n <= 200);
}

const FIND: Record<keyof typeof PER_G, { word: RegExp; not: RegExp }> = {
  fatG: { word: /fat\b/i, not: /sat|trans|poly|mono|from|free/i },
  carbsG: { word: /carb[a-z.]*/i, not: /\bnet\b/i },
  proteinG: { word: /prote[il1]n\w*/i, not: /(?!)/ },
};

export function readLabel(text: string): LabelFacts {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  // Labels with kJ usually list amounts per 100 g, not per serving. Leave those to the user and Claude.
  if (/\bkj\b|per\s*100\s*(g|ml)/i.test(text)) return { macros: {} };

  const size = /serv[il1]ng\s*s[il1]ze[:.\s]*([^\n]{2,40})/i.exec(text)?.[1].replace(/\((\d{1,3})9\)/, '($1g)').replace(/\).*$/, ')').trim();

  let kcal: number | undefined;
  for (const [i, line] of lines.entries()) {
    const m = /ca[l1i]or[il1]es?\b(?!\s*from)[^\d]{0,12}(\d{1,4})(?![\d,]*\d)/i.exec(line);
    // The number is in much bigger type, so it can end up on a line of its own.
    const alone = !m && /ca[l1i]or[il1]es?\b(?!\s*from)/i.test(line) && !/\d|day|diet/i.test(line) ? [lines[i + 1], lines[i - 1]].map((l) => /^(\d{1,4})$/.exec(l ?? '')).find((x) => x) : null;
    const n = Number((m ?? alone)?.[1] ?? NaN);
    if (n <= 2500) {
      kcal = n;
      break;
    }
  }

  const maybe = (key: keyof typeof PER_G): (number | undefined)[] => {
    for (const line of lines) {
      const m = FIND[key].word.exec(line);
      if (!m || FIND[key].not.test(line.slice(0, m.index))) continue;
      const found = grams(line.slice(m.index + m[0].length));
      if (found.length) return found;
    }
    return [undefined];
  };
  const [fats, carbs, proteins] = [maybe('fatG'), maybe('carbsG'), maybe('proteinG')];

  // When a number could be read two ways, go with the one that fits the calories. Without enough to tell, leave it blank.
  const sure = (all: (number | undefined)[]) => (all.length === 1 ? all[0] : undefined);
  let best = { fatG: sure(fats), carbsG: sure(carbs), proteinG: sure(proteins) };
  if (kcal !== undefined && [fats, carbs, proteins].every((all) => all[0] !== undefined)) {
    let closest = Infinity;
    for (const fatG of fats) for (const carbsG of carbs) for (const proteinG of proteins) {
      const off = Math.abs(energy({ kcal, fatG: fatG ?? 0, carbsG: carbsG ?? 0, proteinG: proteinG ?? 0 }) - kcal);
      if (off < closest) [closest, best] = [off, { fatG, carbsG, proteinG }];
    }
  }
  const macros = Object.fromEntries(Object.entries({ kcal, ...best }).filter(([, n]) => n !== undefined)) as Partial<Macros>;
  return { ...(size ? { servingSize: size } : {}), macros };
}
