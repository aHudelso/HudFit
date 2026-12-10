// HudFit's own trends from Garmin's daily numbers, for the Insights card on Today.
// Each metric's average over a chosen period is compared with the user's normal: their average over the 4 weeks before it.
import { addDays, hoursText, type GarminDay } from './garmin.ts';

export const RANGES = [
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 28, label: '1 month' },
] as const;
export type Range = (typeof RANGES)[number]['days'];

/** How long "normal" is, before the period being looked at. */
export const NORMAL_DAYS = 28;
/** Changes smaller than this, in percent, count as steady. */
const STEADY = 3;

interface Metric {
  key: string; label: string;
  /** A glossary term in docs/help.md, for tap-to-explain. */
  term?: string;
  better: 'up' | 'down';
  /** Overnight numbers are complete in the morning. The rest are only complete once the day is over. */
  overnight: boolean;
  get: (d: GarminDay) => number | undefined;
  show: (n: number) => string;
}

const whole = (n: number) => Math.round(n).toLocaleString('en-US');

export const METRICS: Metric[] = [
  { key: 'steps', label: 'Steps', better: 'up', overnight: false, get: (d) => d.steps, show: whole },
  { key: 'sleepScore', label: 'Sleep score', term: 'Sleep score', better: 'up', overnight: true, get: (d) => d.sleep?.score, show: whole },
  { key: 'sleep', label: 'Sleep', better: 'up', overnight: true, get: (d) => d.sleep?.minutes, show: (n) => hoursText(Math.round(n)) },
  { key: 'hrv', label: 'HRV', term: 'HRV', better: 'up', overnight: true, get: (d) => d.hrv?.lastNightMs, show: (n) => `${whole(n)} ms` },
  { key: 'restingHr', label: 'Resting heart rate', term: 'RHR', better: 'down', overnight: false, get: (d) => d.restingHr, show: (n) => `${whole(n)} bpm` },
  { key: 'stress', label: 'Stress', term: 'Stress', better: 'down', overnight: false, get: (d) => d.stressAvg, show: whole },
  { key: 'bodyBattery', label: 'Body Battery high', term: 'Body Battery', better: 'up', overnight: false, get: (d) => d.bodyBattery?.high, show: whole },
  { key: 'intensity', label: 'Intensity minutes', term: 'Intensity minutes', better: 'up', overnight: false, get: (d) => d.intensityMinutes, show: whole },
];

export interface Insight {
  key: string; label: string; term?: string;
  /** The average per day over the period, ready to show. */
  value: string;
  /** Percent above (+) or below (-) the user's normal. Null until there's enough history. */
  change: number | null;
  tone: 'good' | 'bad' | 'steady' | 'none';
  /** How many days in the period had this number. */
  days: number;
}

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

/** One entry per metric Garmin has numbers for in the period. Empty when there's nothing to show. */
export function insights(days: GarminDay[], today: string, range: Range): Insight[] {
  return METRICS.flatMap((m): Insight[] => {
    const last = m.overnight ? today : addDays(today, -1);
    const start = addDays(last, -range); // the day before the period
    const values = (from: string, to: string) => days.filter((d) => d.date > from && d.date <= to).flatMap((d) => m.get(d) ?? []);
    const now = values(start, last);
    if (!now.length) return [];
    const normal = values(addDays(start, -NORMAL_DAYS), start);
    const value = mean(now);
    // A trend needs a fair share of the period, and at least a week of normal to compare with.
    const enough = now.length >= Math.ceil(range / 2) && normal.length >= 7 && mean(normal) > 0;
    const change = enough ? Math.round(((value - mean(normal)) / mean(normal)) * 100) : null;
    const tone = change === null ? 'none' : Math.abs(change) < STEADY ? 'steady' : (change > 0) === (m.better === 'up') ? 'good' : 'bad';
    return [{ key: m.key, label: m.label, ...(m.term ? { term: m.term } : {}), value: m.show(value), change, tone, days: now.length }];
  });
}

/** "▲ 8%", "▼ 5%", "Steady" or "No normal yet" */
export function changeText(i: Insight): string {
  if (i.change === null) return 'No normal yet';
  if (i.tone === 'steady') return 'Steady';
  return `${i.change > 0 ? '▲' : '▼'} ${Math.abs(i.change)}%`;
}

/** The same, for screen readers. */
export function changeLabel(i: Insight): string {
  if (i.change === null) return 'Not enough history to compare yet';
  if (i.tone === 'steady') return 'About the same as your normal';
  return `${i.change > 0 ? 'Up' : 'Down'} ${Math.abs(i.change)}% on your normal, which is ${i.tone === 'good' ? 'good' : 'not so good'}`;
}
