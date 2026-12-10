// The nutrition overview under the rings. Claude writes one at each /sync and /sync-food.
// When Claude's is missing or out of date, the phone writes this simpler one from the logs and targets.
import type { Macros } from './food.ts';
import { addDays, targetFor, type Targets } from './nutrition.ts';

/** Claude's overview is shown for this long after it was written. */
export const FRESH_HOURS = 48;

export interface Overview { schemaVersion: 1; updatedAt: string; text: string }

/** Claude's overview, if it's recent enough to describe the last few days. */
export function freshOverview(o: Overview | null, now: number): Overview | null {
  if (typeof o?.text !== 'string' || !o.text.trim()) return null;
  const at = Date.parse(o.updatedAt ?? '');
  return Number.isNaN(at) || now - at > FRESH_HOURS * 3_600_000 ? null : o;
}

/** One day of eating, as `habits()` gives it. */
export interface EatingDay extends Macros { date: string; training: boolean; meals: number; pending?: number }

/** Days that look fully logged: two meals or more, nothing pending, and a believable total. The same test the targets use. */
const complete = (d: EatingDay) => d.meals >= 2 && !d.pending && d.kcal >= 1000;
const n = (x: number) => Math.round(Math.abs(x)).toLocaleString('en-US');

/**
 * 2 to 4 plain sentences about the last week's fully logged days, against the targets.
 * Advice to eat less only ever comes when intake was over target. Null when there are no targets.
 */
export function overviewText(days: EatingDay[], targets: Targets | null, today: string): string | null {
  if (!targets?.trainingDay && !targets?.restDay) return null;
  const recent = days.filter((d) => d.date < today && d.date >= addDays(today, -7) && complete(d));
  if (recent.length < 2) return "Log a couple of full days of eating, and this will show how they compared with your targets. Today isn't counted until it's over.";

  const rows = recent.map((d) => ({ d, t: targetFor(targets, d.training)! }));
  const avg = (f: (r: (typeof rows)[number]) => number, of = rows) => of.reduce((s, r) => s + f(r), 0) / of.length;
  const [kcal, target] = [avg((r) => r.d.kcal), avg((r) => r.t.kcal)];
  const [protein, proteinTarget] = [avg((r) => r.d.proteinG), avg((r) => r.t.proteinG)];
  const diff = kcal - target;
  const close = Math.abs(diff) < Math.max(100, target * 0.05);

  const out: string[] = [];
  out.push(`Over your last ${recent.length} fully logged days, you averaged ${n(kcal)} kcal, ${close ? 'right around your target' : `about ${n(diff)} ${diff < 0 ? 'under' : 'over'} target`}, and ${n(protein)} g of protein a day.`);

  // Training days and rest days have different targets, so look at each.
  const training = rows.filter((r) => r.d.training), rest = rows.filter((r) => !r.d.training);
  const off = (of: typeof rows) => (of.length ? avg((r) => r.d.kcal - r.t.kcal, of) : 0);
  const [trainingOff, restOff] = [off(training), off(rest)];
  if (training.length && trainingOff <= -150 && Math.abs(trainingOff) >= Math.abs(restOff)) {
    out.push(`Training days came in about ${n(trainingOff)} kcal short, so add some carbs to the meals around your workouts.`);
  } else if (rest.length && restOff >= 150) {
    out.push(`Rest days ran about ${n(restOff)} kcal over, so go a little lighter on carbs and fats when you aren't training.`);
  } else if (training.length && trainingOff >= 150) {
    out.push(`Training days ran about ${n(trainingOff)} kcal over, so trim portions a little, mostly from fats.`);
  } else if (rest.length && restOff <= -150 && diff < 0) {
    out.push(`Rest days came in about ${n(restOff)} kcal short. You still need fuel to recover on those days.`);
  }

  const short = proteinTarget - protein;
  if (short >= Math.max(10, proteinTarget * 0.1)) out.push(`Protein was about ${n(short)} g a day short, so add a protein food to one more meal or snack.`);
  else out.push('Protein was on track, so keep it up.');

  if (diff < -target * 0.2 && out.length < 4) out.push('Eating well under target for long can cost energy and strength, so try to eat closer to it.');
  else if (!close && diff > 0 && out.length < 4) {
    const fat = avg((r) => r.d.fatG - r.t.fatG);
    if (fat >= 15) out.push(`Fat ran about ${n(fat)} g a day over, which is where most of the extra calories came from.`);
  }
  return out.slice(0, 4).join(' ');
}
