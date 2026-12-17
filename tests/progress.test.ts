// The Progress page and the weekly check-in. All made up.
import { describe, expect, it } from 'vitest';
import { liftSeries, lifts, muscleWeeks, openCheckin, summaries, trainedMuscles, weekOf, weeklyDue, weightSeries } from '../src/core/progress.ts';
import type { Weighin } from '../src/core/nutrition.ts';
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
