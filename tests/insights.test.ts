// Garmin trends on Today, the nutrition overview, and inbox replies between syncs. All numbers made up.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readGlossary } from '../src/core/glossary.ts';
import { addDays, type GarminDay } from '../src/core/garmin.ts';
import { changeText, insights, METRICS } from '../src/core/insights.ts';
import { inboxThreads, waiting } from '../src/core/inbox.ts';
import { freshOverview, overviewText, type EatingDay } from '../src/core/overview.ts';
import type { LogEntry } from '../src/core/db.ts';

const TODAY = '2030-03-01';
/** Days counting back from today: `at(0)` is today. */
const day = (back: number, more: Partial<GarminDay>): GarminDay => ({ schemaVersion: 1, date: addDays(TODAY, -back), pulledAt: '2030-03-01T08:00:00Z', ...more });
const span = (from: number, to: number, f: (back: number) => Partial<GarminDay>) => Array.from({ length: to - from + 1 }, (_, i) => day(from + i, f(from + i)));
const find = (list: ReturnType<typeof insights>, key: string) => list.find((i) => i.key === key);

describe('insights', () => {
  it('compare the last week with the 4 weeks before it', () => {
    // Steps are all-day numbers, so the week ends yesterday: days 1 to 7, then the normal is days 8 to 35.
    const days = [...span(1, 7, () => ({ steps: 11000 })), ...span(8, 35, () => ({ steps: 10000 })), day(0, { steps: 400 })];
    expect(find(insights(days, TODAY, 7), 'steps')).toMatchObject({ value: '11,000', change: 10, tone: 'good', days: 7 });
  });
  it('know which way is better for each number', () => {
    const days = [...span(1, 7, () => ({ restingHr: 55, stressAvg: 40 })), ...span(8, 35, () => ({ restingHr: 50, stressAvg: 40 }))];
    const list = insights(days, TODAY, 7);
    expect(find(list, 'restingHr')).toMatchObject({ change: 10, tone: 'bad' });
    expect(find(list, 'stress')).toMatchObject({ change: 0, tone: 'steady' });
    expect(changeText(find(list, 'restingHr')!)).toBe('▲ 10%');
    expect(changeText(find(list, 'stress')!)).toBe('Steady');
  });
  it("count last night's sleep, but not today's unfinished steps", () => {
    const days = [day(0, { sleep: { score: 90, minutes: 480 }, steps: 300 }), ...span(1, 30, () => ({ sleep: { score: 70, minutes: 420 }, steps: 9000 }))];
    const list = insights(days, TODAY, 3);
    expect(find(list, 'sleepScore')).toMatchObject({ value: '77', days: 3 });
    expect(find(list, 'sleep')?.value).toBe('7 h 20 min');
    expect(find(list, 'steps')?.value).toBe('9,000');
  });
  it('wait for enough history before showing a trend', () => {
    const list = insights([...span(1, 7, () => ({ steps: 8000 })), ...span(8, 12, () => ({ steps: 6000 }))], TODAY, 7);
    expect(find(list, 'steps')).toMatchObject({ change: null, tone: 'none' });
    expect(changeText(find(list, 'steps')!)).toBe('No normal yet');
    // Too little of the period itself.
    expect(find(insights([day(1, { steps: 8000 }), ...span(15, 50, () => ({ steps: 6000 }))], TODAY, 14), 'steps')?.change).toBeNull();
  });
  it('leave out numbers Garmin has nothing for, and are empty with no Garmin data', () => {
    expect(insights([], TODAY, 7)).toEqual([]);
    expect(insights([day(1, { steps: 5000 })], TODAY, 7).map((i) => i.key)).toEqual(['steps']);
  });
  it('explain every term they use', () => {
    const glossary = readGlossary(readFileSync('docs/help.md', 'utf8'));
    for (const m of METRICS) if (m.term) expect(glossary.has(m.term.toLowerCase()), m.term).toBe(true);
  });
});

describe('nutrition overview', () => {
  const targets = { trainingDay: { kcal: 2600, proteinG: 180, carbsG: 300, fatG: 75 }, restDay: { kcal: 2200, proteinG: 180, carbsG: 220, fatG: 70 } };
  const eat = (back: number, training: boolean, kcal: number, proteinG: number, fatG = 70, more: Partial<EatingDay> = {}): EatingDay => ({ date: addDays(TODAY, -back), training, meals: 3, kcal, proteinG, carbsG: 200, fatG, ...more });

  it("uses Claude's when it's recent, and its own once it's 2 days old", () => {
    const o = { schemaVersion: 1 as const, updatedAt: '2030-03-01T08:00:00Z', text: 'Nice work.' };
    expect(freshOverview(o, Date.parse('2030-03-02T08:00:00Z'))).toBe(o);
    expect(freshOverview(o, Date.parse('2030-03-03T09:00:00Z'))).toBeNull();
    expect(freshOverview(null, 0)).toBeNull();
    expect(freshOverview({ ...o, text: ' ' }, Date.parse(o.updatedAt))).toBeNull();
  });
  it('says how training and rest days went, and what to change', () => {
    const days = [eat(1, true, 2200, 150), eat(2, false, 2250, 150), eat(3, true, 2250, 150), eat(4, false, 2200, 150)];
    const text = overviewText(days, targets, TODAY)!;
    expect(text).toMatch(/^Over your last 4 fully logged days, you averaged 2,225 kcal, about 175 under target, and 150 g of protein a day\./);
    expect(text).toContain('Training days came in about 375 kcal short, so add some carbs');
    expect(text).toContain('Protein was about 30 g a day short');
    expect(text.split('. ').length).toBeLessThanOrEqual(4);
  });
  it('only suggests eating less when it was over target', () => {
    const over = overviewText([eat(1, false, 2600, 185, 100), eat(2, false, 2600, 185, 100)], targets, TODAY)!;
    expect(over).toContain('Rest days ran about 400 kcal over');
    expect(over).toContain('Protein was on track');
    expect(over).toContain('Fat ran about 30 g a day over');
    const under = overviewText([eat(1, false, 1500, 185), eat(2, false, 1500, 185)], targets, TODAY)!;
    expect(under).not.toMatch(/lighter|trim/);
    expect(under).toContain('Eating well under target');
  });
  it("skips today and unfinished days, and asks for logging when there's too little", () => {
    const days = [eat(0, true, 3000, 200), eat(1, true, 2600, 180), eat(2, true, 1200, 90, 40, { pending: 1 })];
    expect(overviewText(days, targets, TODAY)).toMatch(/^Log a couple of full days/);
    expect(overviewText(days, null, TODAY)).toBeNull();
  });
});

describe('inbox between syncs', () => {
  const msg = (id: string, hour: number, more: Record<string, unknown> = {}): LogEntry => ({ schemaVersion: 1, id, type: 'inbox', loggedAt: `2030-01-15T${String(hour).padStart(2, '0')}:00:00Z`, date: '2030-01-15', text: id, ...more });
  it("knows which conversations still need Claude's answer", () => {
    const threads = inboxThreads([msg('A', 1), msg('B', 2), msg('C', 3, { replyTo: 'B' })], [{ inboxId: 'A', status: 'done', reply: 'Yes.' }, { inboxId: 'B', status: 'summarized', reply: 'Maybe.' }]);
    expect(threads.map((t) => [t.id, waiting(t)])).toEqual([['B', true], ['A', false]]);
  });
  it('shows when Claude will finish something at the next full sync', () => {
    const [t] = inboxThreads([msg('A', 1)], [{ inboxId: 'A', status: 'planned', reply: 'Will do.', nextSync: 'Move leg day.' }]);
    expect(t.followUp).toBe(true);
    expect(inboxThreads([msg('A', 1)], [])[0].followUp).toBeUndefined();
  });
});
