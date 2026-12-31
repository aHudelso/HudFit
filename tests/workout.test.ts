import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../src/core/db.ts';
import { logPath, wanted } from '../src/core/sync.ts';
import { carryOver } from '../src/core/garmin-files.ts';
import { current, lineage, workoutTitle, draftExercise, draftFromLog, draftFromPlan, draftToEdit, est1rm, muscleLabel, newPhotos, exerciseKey, findExercise, finish, history, isDone, newDraft, num, setText, totalVolume, upcoming, volume, workouts, type Draft, type PlanSession, type Workout } from '../src/core/workout.ts';
import { nextSets } from '../src/core/progression.ts';
import { builtIn, mergeLibrary, search } from '../src/modules/workout/library.ts';

const ajv = new Ajv({ strict: false });
addFormats(ajv);
const schema = (n: string) => JSON.parse(readFileSync(`schemas/${n}.schema.json`, 'utf8'));
ajv.addSchema(schema('common'));
const checkWorkout = ajv.compile(schema('log-workout'));
const valid = (data: unknown) => expect(checkWorkout(data), JSON.stringify(checkWorkout.errors)).toBe(true);
/** Adds the fields app.log() adds. */
const saved = (f: Record<string, unknown>) => ({ schemaVersion: 1, type: 'workout', loggedAt: '2030-01-15T19:00:00-05:00', ...f }) as unknown as Workout;

function draft(): Draft {
  return {
    ...newDraft(), startedAt: '2030-01-15T17:00:00-05:00', strengthRating: 4,
    exercises: [
      { ...draftExercise({ name: 'Leg press', exerciseId: 'leg-press' }), rpe: 8.5, sets: [
        { reps: 10, weightLb: 90, warmup: true, note: '', done: true },
        { reps: 12, weightLb: 180, warmup: false, note: ' pinch ', done: true },
        { reps: 8, weightLb: 200, warmup: false, note: '', done: false },
      ] },
      { ...draftExercise({ name: 'Hip machine' }), sets: [{ reps: 5, weightLb: 50, warmup: false, note: '', done: false }] },
    ],
  };
}

describe('finishing a workout', () => {
  it('keeps a swap to a new exercise, with its photo, through saving and correcting', () => {
    const d = draft();
    d.exercises[0] = { ...d.exercises[0], name: 'Plate-loaded leg press', exerciseId: undefined, swappedFrom: { name: 'Leg press', exerciseId: 'leg-press' }, photos: [{ path: 'logs/media/2030-01/a.jpg', base64: 'AAAA' }] };
    expect(newPhotos(d)).toEqual([{ path: 'logs/media/2030-01/a.jpg', base64: 'AAAA' }]);
    const w = saved(finish(d));
    valid(w);
    expect(w.exercises[0]).toMatchObject({ name: 'Plate-loaded leg press', swappedFrom: { name: 'Leg press', exerciseId: 'leg-press' }, photos: ['logs/media/2030-01/a.jpg'] });
    expect(w.exercises[0].exerciseId).toBeUndefined();
    const again = draftToEdit(w);
    expect(newPhotos(again)).toEqual([]);
    expect(saved(finish(again)).exercises[0]).toMatchObject({ swappedFrom: { name: 'Leg press' }, photos: ['logs/media/2030-01/a.jpg'] });
  });
  it('saves only confirmed sets, in a valid log', () => {
    const w = saved(finish(draft()));
    valid(w);
    expect(w.exercises).toEqual([{ name: 'Leg press', exerciseId: 'leg-press', rpe: 8.5, sets: [{ reps: 10, weightLb: 90, warmup: true }, { reps: 12, weightLb: 180, note: 'pinch' }] }]);
    expect(w.date).toBe('2030-01-15');
    expect(logPath('workout', w)).toBe(`logs/workouts/2030-01/${w.id}.json`);
  });
  it('ends at the last set if Finish was tapped much later', () => {
    const d = { ...draft(), lastSetAt: '2030-01-15T18:00:00-05:00' };
    expect(finish(d, new Date('2030-01-16T12:00:00Z')).endedAt).toBe(d.lastSetAt);
    const soon = finish(d, new Date('2030-01-15T23:10:00Z')).endedAt as string;
    expect(Date.parse(soon)).toBe(Date.parse('2030-01-15T23:10:00Z'));
  });
  it('corrects a saved workout without changing its times', () => {
    const w = saved(finish({ ...draft(), endedAt: '2030-01-15T18:00:00-05:00' }));
    const again = saved(finish(draftToEdit(w)));
    valid(again);
    expect(again).toEqual({ ...w, id: again.id, replaces: w.id });
    expect(again.id).not.toBe(w.id);
  });
  it('makes a valid deletion', () => valid(saved({ id: newDraft().id, date: '2030-01-15', replaces: newDraft().id, deleted: true })));
});

describe('workout history', () => {
  const e = (id: string, more = {}) => ({ schemaVersion: 1, id, type: 'workout', loggedAt: '', date: '2030-01-15', startedAt: '2030-01-15T17:00:00Z', exercises: [], ...more }) as LogEntry;
  it('follows corrections and deletions', () => {
    expect(current([e('a'), e('b', { replaces: 'a' }), e('c', { replaces: 'b' })]).map((x) => x.id)).toEqual(['c']);
    expect(current([e('a'), e('b', { replaces: 'a', deleted: true })])).toEqual([]);
  });
  it('sorts by when it happened, and skips broken logs', () => {
    const list = [e('new', { startedAt: '2030-01-10T17:00:00Z' }), e('old', { startedAt: '2030-01-12T17:00:00Z' }), e('bad', { exercises: 'x' }), e('bad2', { exercises: [null] })];
    expect(workouts(list).map((x) => x.id)).toEqual(['old', 'new']);
  });
  it('counts different names for the same exercise together', () => {
    const lib = [{ id: 'hip-abduction', name: 'Hip abduction', aliases: ['Hip machine'] }];
    const w = (id: string, x: object) => e(id, { exercises: [{ sets: [], ...x }] }) as Workout;
    const all = [w('1', { name: ' hip  MACHINE' }), w('2', { name: 'Hip abduction', exerciseId: 'hip-abduction' }), w('3', { name: 'Other' })];
    expect(history(all, lib, 'hip-abduction').map((p) => p.workout.id)).toEqual(['1', '2']);
    expect(exerciseKey(lib, { name: 'Other ' })).toBe('other');
  });
  it('downloads workouts to the phone', () => {
    expect(wanted('logs/workouts/2030-01/X.json')).toBe(true);
    expect(wanted('logs/weighins/2030-01/X.json')).toBe(true);
  });
});

describe('numbers', () => {
  it('adds up volume without warm-ups or unfinished sets', () => {
    expect(volume(draft().exercises[0].sets)).toBe(12 * 180);
    expect(totalVolume(draft().exercises)).toBe(12 * 180);
    expect(volume([{ reps: 10, weightLb: 0 }])).toBe(0);
  });
  it('estimates 1RM', () => {
    expect(est1rm([{ reps: 10, weightLb: 50 }])).toBeCloseTo(66.7, 1);
    expect(est1rm([{ reps: 1, weightLb: 100 }])).toBe(100);
    expect(est1rm([{ reps: 20, weightLb: 50 }, { reps: 5, weightLb: 90, warmup: true }, { reps: 5, weightLb: 0 }])).toBeNull();
  });
  it('reads typed numbers', () => {
    expect([num('12'), num(' 52,5 '), num('0')]).toEqual([12, 52.5, 0]);
    expect([num(''), num('abc'), num('-5'), num('1e999')]).toEqual([null, null, null, null]);
  });
  it('shows sets', () => {
    expect(setText({ reps: 10, weightLb: 52.5 })).toBe('10×52.5');
    expect(setText({ reps: 10, weightLb: 0 })).toBe('10×BW');
    expect(setText({ reps: 10, weightLb: null })).toBe('10×?');
  });
});

describe('starting a workout', () => {
  const session: PlanSession = { id: 'push-a', date: '2030-01-16', kind: 'lift', title: 'Push', exercises: [{ exerciseId: 'dip', name: 'Dip', sets: [{ reps: 5, weightLb: null, warmup: true }, { reps: 8, weightLb: null }, { reps: 8, weightLb: 40 }] }] };
  it("fills in the plan, with last time's weight where the plan has none", () => {
    const d = draftFromPlan(session, 'long', (x) => nextSets(x, [{ workout: { date: '2030-01-10' } as Workout, exercise: { name: 'Dip', sets: [{ reps: 8, weightLb: 25 }] } }], {}));
    expect(d.exercises[0].sets.map((s) => s.weightLb)).toEqual([null, 25, 40]);
    expect(d.exercises[0].sets.some((s) => s.done)).toBe(false);
    expect([d.plannedSessionId, d.rest]).toEqual(['push-a', 'long']);
  });
  it('repeats a workout without copying its notes or confirming its sets', () => {
    const d = draftFromLog(saved(finish(draft())), 'medium');
    expect(d.exercises[0].sets[1]).toEqual({ reps: 12, weightLb: 180, warmup: false, note: '', done: false });
    expect(d.replaces).toBeUndefined();
  });
  it('knows which planned sessions are done', () => {
    const log = (date: string) => [{ plannedSessionId: 'push-a', date } as Workout];
    expect(isDone(session, log('2030-01-17'))).toBe(true);
    expect(isDone(session, log('2030-01-09'))).toBe(false);
    expect(upcoming([session], [], '2030-01-18')).toHaveLength(1);
    expect(upcoming([session], log('2030-01-17'), '2030-01-18')).toHaveLength(0);
    expect(upcoming([session], [], '2030-01-30')).toHaveLength(0);
  });
});

describe('exercise library', () => {
  it('has unique, valid IDs', () => {
    expect(new Set(builtIn.map((x) => x.id)).size).toBe(builtIn.length);
    for (const x of builtIn) expect(x.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it("prefers the user's version, and puts recent exercises first", () => {
    const lib = mergeLibrary([{ id: 'leg-press', name: 'Leg press', aliases: ['Machine 4'] }]);
    expect(lib.filter((x) => x.id === 'leg-press')).toHaveLength(1);
    expect(findExercise(lib, 'machine 4')?.id).toBe('leg-press');
    expect(search(lib, 'press', ['overhead-press'])[0].id).toBe('overhead-press');
    expect(search(lib, 'press dumb', []).map((x) => x.id)).toContain('incline-dumbbell-press');
  });
});

describe('muscle labels', () => {
  const lib = [
    { id: 'back-squat', name: 'Back squat', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'core'] },
    { id: 'bench', name: 'Bench press', primary: ['chest'], secondary: ['triceps', 'shoulders'], aliases: ['flat bench'] },
    { id: 'thruster', name: 'Thruster', primary: ['quads'], region: 'full' as const },
    { id: 'plank', name: 'Plank', primary: ['core'] },
    { id: 'mystery', name: 'Mystery' },
  ];
  it('show the region and main muscle, with the rest below', () => {
    expect(muscleLabel(lib, { name: 'x', exerciseId: 'back-squat' })).toEqual({ main: 'Lower - Quads', secondary: 'Glutes, Hamstrings, Core' });
    expect(muscleLabel(lib, { name: 'Flat bench' })).toEqual({ main: 'Upper - Chest', secondary: 'Triceps, Shoulders' });
    expect(muscleLabel(lib, { name: 'Thruster' })).toEqual({ main: 'Full body - Quads', secondary: '' });
    expect(muscleLabel(lib, { name: 'Plank' })).toEqual({ main: 'Core', secondary: '' });
    expect(muscleLabel(lib, { name: 'Mystery' })).toBeNull();
    expect(muscleLabel(lib, { name: 'Unknown' })).toBeNull();
  });
});

describe('workout titles', () => {
  const session: PlanSession = { id: 'push-2030-01-15', date: '2030-01-15', kind: 'lift', title: 'Push', exercises: [{ exerciseId: 'bench', name: 'Bench press', sets: [{ reps: 8, weightLb: 100 }] }] };
  const base = (f: Partial<Workout> = {}) => saved({ id: 'A', date: '2030-01-15', startedAt: '2030-01-15T17:00:00-05:00', endedAt: '2030-01-15T18:00:00-05:00', exercises: [{ name: 'Bench press', sets: [{ reps: 8, weightLb: 100 }] }], ...f });

  it('keeps the planned title, and the user\'s own name, in the log', () => {
    const d = draftFromPlan(session, 'medium', (x) => ({ sets: x.sets }));
    d.exercises[0].sets[0].done = true;
    const log = finish(d);
    expect(log).toMatchObject({ plannedSessionId: 'push-2030-01-15', plannedTitle: 'Push' });
    valid(saved(log));
    const edited = draftToEdit(saved({ ...log, title: 'Push and rows' }));
    expect(finish(edited)).toMatchObject({ plannedTitle: 'Push', title: 'Push and rows', replaces: log.id });
  });
  it("follows corrections back to earlier versions", () => {
    const entries = [base(), base({ id: 'B', replaces: 'A' }), base({ id: 'C', replaces: 'B' }), base({ id: 'X' })];
    expect(lineage(entries, 'C')).toEqual(['C', 'B', 'A']);
    expect(lineage(entries, 'X')).toEqual(['X']);
    expect(lineage([base({ id: 'L', replaces: 'L' })], 'L')).toEqual(['L']); // never loops
  });
  it("uses the user's name, then Claude's, then the plan's", () => {
    const claude = [{ workoutId: 'A', title: 'Push and pull', why: 'Rows were added.', createdAt: '2030-01-15T20:00:00Z' }];
    expect(workoutTitle(base({ id: 'B', title: 'My day' }), ['B', 'A'], claude)).toEqual({ text: 'My day', by: 'you' });
    expect(workoutTitle(base({ id: 'B' }), ['B', 'A'], claude)).toEqual({ text: 'Push and pull', by: 'claude', why: 'Rows were added.' });
    expect(workoutTitle(base({ plannedTitle: 'Push' }), ['A'], [])).toEqual({ text: 'Push', by: 'plan' });
    expect(workoutTitle(base({ plannedSessionId: 'push-2030-01-15' }), ['A'], [], [session])).toEqual({ text: 'Push', by: 'plan' });
    expect(workoutTitle(base(), ['A'], [])).toEqual({ text: 'Workout', by: 'none' });
  });
  it('keeps a Garmin file when a workout is only renamed', () => {
    const file = { workoutId: 'A', activityId: '1', date: '2030-01-15', path: 'external/garmin-files/a.fit', name: 'Push', createdAt: '2030-01-15T20:00:00Z', watchSets: 3, hudfitSets: 3, filled: 3 };
    const renamed = base({ id: 'B', replaces: 'A', title: 'Push and pull' });
    expect(carryOver({ schemaVersion: 1, files: [file] }, [renamed], [base(), renamed]).files[0].workoutId).toBe('B');
    const changed = base({ id: 'B', replaces: 'A', exercises: [{ name: 'Bench press', sets: [{ reps: 9, weightLb: 100 }] }] });
    expect(carryOver({ schemaVersion: 1, files: [file] }, [changed], [base(), changed]).files[0].workoutId).toBe('A');
  });
});
