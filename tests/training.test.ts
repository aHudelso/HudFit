import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { describe, expect, it } from 'vitest';
import { nextSets, suggest } from '../src/core/progression.ts';
import { fatigueSigns, muscleSets, trainingReport, trainingStatus, trend, weeks } from '../src/core/training.ts';
import type { ExerciseLog, LibraryExercise, Past, PlanExercise, Progression, SetLog, Workout } from '../src/core/workout.ts';

const rule: Progression = { rule: 'double-progression', repMin: 8, repMax: 12, incrementLb: 5 };
const sets = (weightLb: number, ...reps: number[]): SetLog[] => reps.map((r) => ({ reps: r, weightLb }));
const log = (s: SetLog[], rpe?: number): ExerciseLog => ({ name: 'Press', exerciseId: 'press', sets: s, ...(rpe ? { rpe } : {}) });

const TODAY = '2030-03-01';
const back = (days: number) => new Date(Date.parse(TODAY) - days * 86_400_000).toISOString().slice(0, 10);
const workout = (days: number, exercises: ExerciseLog[], strengthRating?: number): Workout =>
  ({ schemaVersion: 1, id: `w${days}`, type: 'workout', loggedAt: '', date: back(days), startedAt: `${back(days)}T17:00:00Z`, endedAt: `${back(days)}T18:00:00Z`, exercises, strengthRating });
const past = (w: Workout): Past => ({ workout: w, exercise: w.exercises[0] });

describe('choosing the next weight', () => {
  it('goes up after every set reaches the top of the range', () => {
    expect(suggest(rule, log(sets(100, 12, 12, 13), 8))).toMatchObject({ weightLb: 105, reps: [8, 8, 8], up: true });
    expect(suggest(rule, log(sets(100, 12, 12)))).toMatchObject({ weightLb: 105 }); // no RPE given
  });
  it('stays the same otherwise', () => {
    expect(suggest(rule, log(sets(100, 12, 12, 11), 8))).toMatchObject({ weightLb: 100, reps: [12, 12, 12], up: false });
    expect(suggest(rule, log(sets(100, 12, 12, 12), 9))).toMatchObject({ weightLb: 100, up: false }); // too hard
    expect(suggest(rule, log(sets(100, 12)), 8, 3)).toMatchObject({ weightLb: 100, up: false }); // sets skipped
    expect(suggest({ ...rule, rule: 'hold' }, log(sets(100, 12, 12)))).toMatchObject({ weightLb: 100, up: false });
    expect(suggest(rule, log(sets(0, 12, 12)))).toMatchObject({ weightLb: 0, up: false }); // bodyweight
  });
  it('keeps reps in range, and ignores warm-ups', () => {
    expect(suggest(rule, log(sets(100, 5, 9), 8))!.reps).toEqual([8, 10]);
    expect(suggest(rule, log(sets(100, 10, 9), 10))!.reps).toEqual([10, 9]);
    expect(suggest(rule, log([{ reps: 5, weightLb: 200, warmup: true }, ...sets(100, 12)]))).toMatchObject({ weightLb: 105 });
    expect(suggest(rule, log([{ reps: 5, weightLb: 50, warmup: true }]))).toBeNull();
  });
});

describe('planned sets', () => {
  const x: PlanExercise = { exerciseId: 'press', name: 'Press', targetRpe: 8, progression: rule, sets: [{ reps: 5, weightLb: 50, warmup: true }, { reps: 10, weightLb: 90 }, { reps: 8, weightLb: 100 }] };
  const plan = { createdAt: `${back(5)}T00:00:00Z` };
  const good = log(sets(100, 12, 12), 8);

  it('uses the plan until the exercise is done again', () => {
    expect(nextSets(x, [past(workout(6, [good]))], plan)).toEqual({ sets: x.sets });
  });
  it('then follows the latest workout, keeping the shape of the plan', () => {
    const { sets: s, why } = nextSets(x, [past(workout(1, [good]))], plan);
    expect(s).toEqual([x.sets[0], { reps: 8, weightLb: 95 }, { reps: 8, weightLb: 105 }]);
    expect(why).toContain('Up 5 lb');
  });
  it('ignores low-rated days', () => {
    const low = past(workout(1, [log(sets(60, 5, 5), 10)], 2));
    expect(nextSets(x, [low], plan)).toEqual({ sets: x.sets });
    expect(nextSets(x, [low, past(workout(2, [good]))], plan).sets[2].weightLb).toBe(105);
  });
  it("doesn't treat a lighter week's weights as the new normal", () => {
    const light = { ...workout(1, [log(sets(60, 12, 12), 5)]), plannedSessionId: 'deload-push-2030-02-28' };
    expect(nextSets({ ...x, sets: [{ reps: 10, weightLb: null }] }, [past(light), past(workout(9, [good]))], plan).sets[0].weightLb).toBe(100);
    expect(trainingReport([light, workout(9, [good])], library, { sessions: [] }, TODAY).exercises[0].next?.weightLb).toBe(105);
  });
  it('leaves lighter weeks and held exercises alone', () => {
    const recent = [past(workout(1, [good]))];
    expect(nextSets(x, recent, { ...plan, deload: true })).toEqual({ sets: x.sets });
    expect(nextSets({ ...x, progression: { ...rule, rule: 'hold' } }, recent, plan)).toEqual({ sets: x.sets });
  });
  it('fills in missing weights', () => {
    const open = { ...x, sets: [{ reps: 10, weightLb: null }] };
    expect(nextSets(open, [], plan).sets[0].weightLb).toBeNull();
    expect(nextSets(open, [past(workout(9, [good]))], plan).sets[0].weightLb).toBe(100);
    expect(nextSets(open, [past(workout(1, [good]))], plan).sets[0].weightLb).toBe(105);
  });
});

const library: LibraryExercise[] = [{ id: 'press', name: 'Press', primary: ['chest'], secondary: ['triceps'], region: 'upper' }, { id: 'squat', name: 'Squat', primary: ['quads'], region: 'lower' }];

describe('training numbers', () => {
  it('counts hard sets per muscle', () => {
    const s = muscleSets([workout(0, [
      log([{ reps: 5, weightLb: 50, warmup: true }, ...sets(100, 10, 10, 10)], 8),
      log(sets(100, 10), 6.5),
      { name: 'Mystery machine', sets: sets(10, 10) },
    ])], library);
    expect(s.sets).toMatchObject({ chest: 3, triceps: 1.5, quads: 0 });
    expect(s.unmatched).toEqual(['Mystery machine']);
  });
  it('groups by week', () => {
    const w = weeks([workout(0, [log(sets(100, 10), 8)]), workout(6, [log(sets(100, 10), 9)]), workout(7, [log(sets(50, 10))])], TODAY, 3);
    expect(w.map((x) => [x.workouts, x.volumeLb, x.avgRpe])).toEqual([[2, 2000, 8.5], [1, 500, null], [0, 0, null]]);
    expect(w[0]).toMatchObject({ from: back(6), to: TODAY });
  });
  it('spots trends once there are three workouts to compare', () => {
    const at = (...lbs: number[]) => lbs.map((lb, i) => workout(i * 4, [log(sets(lb, 10))]));
    expect(trend(at(110, 100), library, 'press', TODAY)).toBeNull();
    expect(trend(at(110, 105, 100), library, 'press', TODAY)).toBe(10);
    expect(trend(at(90, 90, 100), library, 'press', TODAY)).toBe(-10);
  });
});

/** Trains every 3 days, newest first. `lb` gets the number of days ago. */
const training = (days: number, lb: (d: number) => number, rpe: (d: number) => number = () => 8, rating?: (d: number) => number) =>
  Array.from({ length: Math.ceil(days / 3) }, (_, i) => i * 3).map((d) => workout(d, [log(sets(lb(d), 10, 10), rpe(d)), { ...log(sets(lb(d), 10, 10), rpe(d)), name: 'Squat', exerciseId: 'squat' }], rating?.(d)));

describe('training status', () => {
  const status = (all: Workout[], deloading = false) => trainingStatus(all, library, TODAY, deloading);
  it('needs two weeks of workouts', () => {
    expect(status([])).toBe('not-enough-data');
    expect(status(training(12, () => 100))).toBe('not-enough-data');
  });
  it('recognizes each status', () => {
    expect(status(training(30, (d) => 130 - d))).toBe('productive');
    expect(status(training(30, () => 100))).toBe('maintaining');
    expect(status(training(30, () => 100), true)).toBe('recovering');
    expect(status(training(60, () => 100).filter((w) => w.date <= back(20)))).toBe('detraining');
    expect(status(training(30, (d) => 100 + d, (d) => (d < 14 ? 9.5 : 8)))).toBe('overreaching');
  });
  it('explains signs of fatigue', () => {
    expect(fatigueSigns(training(40, () => 100), library, TODAY)).toEqual([]);
    expect(fatigueSigns(training(40, () => 100, () => 8, () => 2), library, TODAY)).toEqual([expect.stringContaining('rated low')]);
    expect(fatigueSigns(training(80, () => 100), library, TODAY)).toEqual([expect.stringContaining('weeks of steady training')]);
    // A lighter week resets the clock.
    expect(fatigueSigns(training(80, () => 100).filter((w) => w.date > back(21) || w.date <= back(28)), library, TODAY)).toEqual([]);
  });
});

describe('report for Claude', () => {
  it('handles no data at all', () => {
    expect(trainingReport([], [], { sessions: [] }, TODAY)).toMatchObject({ suggestedStatus: 'not-enough-data', exercises: [], currentPlan: null });
  });
  it('suggests the next weight, using the size of the muscle when there is no plan', () => {
    const r = trainingReport([workout(1, [log(sets(100, 12, 12), 8), { name: 'Squat', exerciseId: 'squat', sets: sets(200, 12), note: 'Knee hurt' }])], library, { sessions: [] }, TODAY);
    expect(r.exercises.map((x) => [x.id, x.next?.weightLb])).toEqual([['press', 105], ['squat', 210]]);
    expect(r.notes).toEqual([{ date: back(1), about: 'Squat', note: 'Knee hurt' }]);
  });
  it('runs in a data repo', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    const put = (path: string, text: string) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    };
    try {
      for (const [p, t] of Object.entries({ ...template, ...kit })) put(p, t);
      const run = () => JSON.parse(execFileSync(process.execPath, ['.hudfit/training.mjs'], { cwd: dir, encoding: 'utf8' }));
      expect(run()).toMatchObject({ suggestedStatus: 'not-enough-data', currentPlan: null });
      const now = new Date().toISOString();
      // Today in the data repo's time zone, as the script works it out. The UTC date can be a day ahead.
      const zone = JSON.parse(template['settings.json']).timezone;
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      put('logs/workouts/2030-01/a.json', JSON.stringify({ ...workout(0, [log(sets(100, 10))]), date, startedAt: now }));
      put('logs/workouts/2030-01/b.json', '{broken');
      expect(run().exercises).toHaveLength(1);
      expect(run().exercisesNotInLibrary).toEqual(['Press']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
