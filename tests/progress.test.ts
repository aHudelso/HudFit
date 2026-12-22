// The Progress page and the weekly check-in. All made up.
import { describe, expect, it } from 'vitest';
import { cardioWeeks, liftChecks, liftSeries, lifts, muscleWeeks, openCheckin, summaries, trainedMuscles, vo2Series, weekOf, weeklyDue, weightSeries } from '../src/core/progress.ts';
import { weightCheck, type Weighin } from '../src/core/nutrition.ts';
import type { GarminDay } from '../src/core/garmin.ts';
import type { ExerciseLog, LibraryExercise, Workout } from '../src/core/workout.ts';

const library: LibraryExercise[] = [{ id: 'squat', name: 'Back squat', primary: ['quads'], secondary: ['glutes'] }, { id: 'press', name: 'Bench press', primary: ['chest'] }];
const ex = (exerciseId: string, weightLb: number, reps = 5, n = 3): ExerciseLog => ({ name: exerciseId, exerciseId, sets: Array.from({ length: n }, () => ({ reps, weightLb })) });
const workout = (date: string, ...exercises: ExerciseLog[]): Workout =>
  ({ schemaVersion: 1, id: `w-${date}`, type: 'workout', loggedAt: `${date}T18:00:00Z`, date, startedAt: `${date}T17:00:00Z`, endedAt: `${date}T18:00:00Z`, exercises });
const weighin = (date: string, weightLb: number, hour = 7): Weighin => ({ schemaVersion: 1, id: `${date}-${hour}`, type: 'weighin', loggedAt: `${date}T${String(hour).padStart(2, '0')}:00:00Z`, date, weightLb });

describe('the weekly check-in', () => {
  it('names each week by its Thursday', () => {
    // 2030-01-17 is a Thursday.
    expect(weekOf('2030-01-17')).toBe('2030-01-17');
    expect(weekOf('2030-01-23')).toBe('2030-01-17'); // Wednesday
    expect(weekOf('2030-01-24')).toBe('2030-01-24');
    expect(weekOf('2030-01-16')).toBe('2030-01-10');
  });
  it('opens on Thursday once there is a full week of workouts, until it is answered or skipped', () => {
    const ws = [workout('2030-01-10')];
    expect(openCheckin('2030-01-17', [], [])).toBeNull();
    expect(openCheckin('2030-01-17', [workout('2030-01-11')], [])).toBeNull(); // less than a week
    expect(openCheckin('2030-01-17', ws, [])).toBe('2030-01-17');
    expect(openCheckin('2030-01-23', ws, [])).toBe('2030-01-17');
    expect(openCheckin('2030-01-19', ws, [{ when: 'weekly', week: '2030-01-17' }])).toBeNull();
    expect(openCheckin('2030-01-24', ws, [{ when: 'weekly', week: '2030-01-17' }])).toBe('2030-01-24');
    expect(openCheckin('2030-01-19', ws, [{ when: 'morning' }])).toBe('2030-01-17');
  });
  it("lists Claude's summaries, newest first, skipping anything unreadable", () => {
    const s = (week: string) => ({ week, from: week, to: week, createdAt: `${week}T19:00:00Z`, checkin: 'none', headline: 'h', text: 't' });
    const files = { 'coach/weekly/2030-01-17.json': s('2030-01-17'), 'coach/weekly/2030-01-24.json': s('2030-01-24'), 'coach/weekly/bad.json': { week: 1 }, 'coach/notes/x.json': s('2030-02-01') };
    expect(summaries(files).map((x) => x.week)).toEqual(['2030-01-24', '2030-01-17']);
  });
});

describe('progress charts', () => {
  const all = [workout('2030-01-01', ex('squat', 200)), workout('2030-01-08', ex('squat', 210), ex('press', 150)), workout('2030-01-15', ex('squat', 220))];
  it('counts sets per muscle in each week', () => {
    const ws = muscleWeeks(all, library, '2030-01-15', 3);
    expect(ws.map((w) => [w.to, w.sets.quads, w.sets.glutes, w.sets.chest])).toEqual([['2030-01-15', 3, 1.5, 0], ['2030-01-08', 3, 1.5, 3], ['2030-01-01', 3, 1.5, 0]]);
    expect(trainedMuscles(ws)).toEqual(['chest', 'quads', 'glutes']);
  });
  it('follows the estimated max of each lift, most-done lift first', () => {
    expect(lifts(all, library).map((l) => [l.key, l.name, l.count])).toEqual([['squat', 'Back squat', 3], ['press', 'Bench press', 1]]);
    const s = liftSeries(all, library, 'squat');
    expect(s.map((p) => p.date)).toEqual(['2030-01-01', '2030-01-08', '2030-01-15']);
    expect(s[2].value).toBeGreaterThan(s[0].value);
  });
  it('keeps the latest weigh-in each day and averages the last 7 days', () => {
    const { readings, average } = weightSeries([weighin('2030-01-01', 180), weighin('2030-01-02', 179), weighin('2030-01-02', 178, 9), weighin('2030-01-20', 176)], '2030-01-20', 30);
    expect(readings).toEqual([{ date: '2030-01-01', value: 180 }, { date: '2030-01-02', value: 178 }, { date: '2030-01-20', value: 176 }]);
    expect(average.map((p) => p.value)).toEqual([180, 179, 176]);
    expect(weightSeries([weighin('2030-01-01', 180)], '2030-01-20', 7).readings).toEqual([]);
  });
});

describe('what the sync owes the weekly check-in', () => {
  const ws = [workout('2030-01-03')];
  it('asks for questions before the check-in opens, and keeps them once written', () => {
    // The first full week ends on the 16th, so the first check-in opens on the 17th.
    const ws = [workout('2030-01-08')];
    expect(weeklyDue('2030-01-14', ws, [], [])).toMatchObject({ checkinWeek: '2030-01-17', checkinOpen: false, writeQuestions: '2030-01-17', summaries: [] });
    expect(weeklyDue('2030-01-14', ws, [], [], '2030-01-17').writeQuestions).toBeNull();
    expect(weeklyDue('2030-01-14', [], [], []).writeQuestions).toBeNull();
  });
  it('writes a summary once the check-in is answered or skipped, or the week is over', () => {
    expect(weeklyDue('2030-01-18', ws, [], []).summaries).toEqual([{ week: '2030-01-10', from: '2030-01-03', to: '2030-01-09', checkin: 'none' }]);
    expect(weeklyDue('2030-01-18', ws, [], ['2030-01-10']).summaries).toEqual([]);
    const answered = { id: 'c1', when: 'weekly', week: '2030-01-17' };
    expect(weeklyDue('2030-01-18', ws, [answered], ['2030-01-10'])).toMatchObject({ checkinWeek: '2030-01-24', summaries: [{ week: '2030-01-17', from: '2030-01-10', to: '2030-01-16', checkin: 'answered', checkinId: 'c1' }] });
    expect(weeklyDue('2030-01-18', ws, [{ ...answered, skipped: true }], ['2030-01-10', '2030-01-17']).summaries).toEqual([]);
    expect(weeklyDue('2030-01-24', ws, [{ ...answered, skipped: true }], ['2030-01-10']).summaries).toEqual([{ week: '2030-01-17', from: '2030-01-10', to: '2030-01-16', checkin: 'skipped', checkinId: 'c1' }]);
  });
});

describe('plateaus', () => {
  // Four weeks before 2030-03-01 is 2030-02-01, so later workouts are "recent".
  const today = '2030-03-01';
  const squats = (...lbs: number[]) => lbs.map((lb, i) => workout(`2030-02-${String(8 + i * 7).padStart(2, '0')}`, ex('squat', lb), ex('press', 150 + i * 5)));
  const before = workout('2030-01-20', ex('squat', 200), ex('press', 150));

  it('flags a lift with no new best in 4 weeks as stalled, or holding in a cut', () => {
    const all = [before, ...squats(200, 200, 200)];
    const [squat, press] = liftChecks(all, library, today, 'maintaining');
    expect(squat).toMatchObject({ key: 'squat', name: 'Back squat', state: 'stalled', changePercent: 0, workouts: 3 });
    expect(press).toMatchObject({ key: 'press', state: 'progressing' });
    expect(liftChecks(all, library, today, 'cutting')[0].state).toBe('holding');
    expect(liftChecks(all, library, today, null)[0].state).toBe('stalled');
  });
  it('flags a drop of 5% or more in any phase, first in the list', () => {
    const checks = liftChecks([before, ...squats(185, 185, 185)], library, today, 'cutting');
    expect(checks[0]).toMatchObject({ key: 'squat', state: 'dropping' });
    expect(checks[0].changePercent).toBeLessThanOrEqual(-5);
  });
  it('needs 3 recent workouts and an earlier one to compare', () => {
    expect(liftChecks([before, ...squats(200, 200)], library, today, 'bulking')).toEqual([]);
    expect(liftChecks(squats(200, 200, 200), library, today, 'bulking')).toEqual([]);
  });
  it("ignores days rated low, and lighter weeks", () => {
    const low = { ...workout('2030-02-26', ex('squat', 240)), id: 'low', strengthRating: 1 };
    const deload = { ...workout('2030-02-27', ex('squat', 240)), id: 'deload', plannedSessionId: 'deload-legs-2030-02-27' };
    const all = [before, ...squats(200, 200, 200), low, deload];
    expect(liftChecks(all, library, today, 'bulking')[0].state).toBe('stalled');
  });
});

describe('weight against the phase', () => {
  const today = '2030-03-01';
  // A weigh-in every 2 days for 6 weeks, losing `perDay` lb a day (gaining if negative) and ending at 200 lb.
  const series = (perDay: number, from = -40) => Array.from({ length: (-from) / 2 + 1 }, (_, i) => {
    const d = from + i * 2;
    return weighin(new Date(Date.parse(today) + d * 864e5).toISOString().slice(0, 10), Math.round((200 - d * perDay) * 10) / 10);
  });

  it('is on track when a cut loses 0.5–1% a week', () => {
    const c = weightCheck(series(0.2), today, 'cutting')!; // down 1.4 lb a week
    expect(c).toMatchObject({ phase: 'cutting', verdict: 'on-track', perWeekLb: -1.4 });
    expect(c.expectedLb).toEqual({ min: -2, max: -1 });
    expect(c.text).toMatch(/^Losing 1.4 lb a week/);
  });
  it('says when the trend is too slow, too fast or the wrong way', () => {
    expect(weightCheck(series(0.05), today, 'cutting')!.verdict).toBe('slow');
    expect(weightCheck(series(0.4), today, 'cutting')!.verdict).toBe('fast');
    expect(weightCheck(series(-0.1), today, 'cutting')!.verdict).toBe('wrong-way');
    expect(weightCheck(series(0.2), today, 'bulking')!.verdict).toBe('wrong-way');
    expect(weightCheck(series(-0.1), today, 'bulking')!.verdict).toBe('on-track'); // up 0.7 lb a week
    expect(weightCheck(series(-0.2), today, 'bulking')!.verdict).toBe('fast');
  });
  it('lets maintaining drift up to 0.25% a week either way', () => {
    expect(weightCheck(series(0), today, 'maintaining')).toMatchObject({ verdict: 'on-track', text: 'Holding steady, right where maintaining should be.', expectedLb: { min: -0.5, max: 0.5 } });
    expect(weightCheck(series(0.05), today, 'maintaining')!.verdict).toBe('on-track');
    expect(weightCheck(series(0.2), today, 'maintaining')!.verdict).toBe('drifting-down');
    expect(weightCheck(series(-0.2), today, 'maintaining')!.verdict).toBe('drifting-up');
  });
  it('waits for 2 weeks of the phase, and enough weigh-ins, and needs a phase', () => {
    expect(weightCheck(series(0.2), today, 'cutting', '2030-02-20')).toMatchObject({ verdict: 'waiting' });
    expect(weightCheck(series(0.2), today, 'cutting', '2030-02-01')).toMatchObject({ verdict: 'on-track' });
    expect(weightCheck(series(0.2, -6), today, 'cutting')).toMatchObject({ verdict: 'waiting' });
    expect(weightCheck(series(0.2), today, null)).toBeNull();
  });
  it('only counts weigh-ins since the phase started', () => {
    // Gaining until 3 weeks ago, then losing.
    const before = series(-0.3).filter((w) => w.date < '2030-02-08').map((w) => ({ ...w, weightLb: w.weightLb + 30 }));
    const since = series(0.2).filter((w) => w.date >= '2030-02-08');
    expect(weightCheck([...before, ...since], today, 'cutting', '2030-02-08')!.verdict).toBe('on-track');
  });
});

describe('cardio trends', () => {
  const day = (date: string, extra: Partial<GarminDay> = {}): GarminDay => ({ schemaVersion: 1, date, pulledAt: `${date}T08:00:00Z`, ...extra }) as GarminDay;
  const act = (type: string, minutes: number, distanceMi?: number) => ({ id: `${type}-${minutes}`, type, startedAt: '2030-01-01T07:00:00Z', minutes, ...(distanceMi ? { distanceMi } : {}) });
  const days = [
    day('2030-01-10', { vo2max: 44.1, activities: [act('running', 30, 3.1)] }),
    day('2030-01-14', { activities: [act('cycling', 45, 12)] }),
    day('2030-01-20', { vo2max: 44.6, activities: [act('trail_running', 40, 3.9), act('strength_training', 50)] }),
    day('2030-01-21'),
  ];
  it('lists VO2 max estimates, oldest first', () => {
    expect(vo2Series([...days].reverse(), '2030-01-21')).toEqual([{ date: '2030-01-10', value: 44.1 }, { date: '2030-01-20', value: 44.6 }]);
  });
  it('adds up run miles and cardio minutes each week, from the first week with Garmin days', () => {
    expect(cardioWeeks(days, '2030-01-21', 6)).toEqual([
      { to: '2030-01-14', runMiles: 3.1, cardioMinutes: 75 },
      { to: '2030-01-21', runMiles: 3.9, cardioMinutes: 40 },
    ]);
    expect(cardioWeeks([], '2030-01-21', 6)).toEqual([]);
  });
});
