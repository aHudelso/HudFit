// The muscle recovery map. All data here is made up.
import { describe, expect, it } from 'vitest';
import { effort, HALF_LIFE, LEARN, learnRecovery, muscleRecovery, type SorenessReport } from '../src/core/recovery-map.ts';
import type { Workout } from '../src/core/workout.ts';

const NOW = Date.parse('2030-01-15T18:00:00Z');
const library = [
  { id: 'squat', name: 'Back squat', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'bench', name: 'Bench press', primary: ['chest'], secondary: ['triceps', 'shoulders'] },
];
const workout = (hoursAgo: number, sets: number, rpe?: number, id = 'squat'): Workout => ({
  schemaVersion: 1, id: `W${hoursAgo}`, type: 'workout', loggedAt: '', date: '2030-01-15',
  startedAt: new Date(NOW - (hoursAgo + 1) * 3_600_000).toISOString(), endedAt: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
  exercises: [{ name: 'x', exerciseId: id, rpe, sets: [{ reps: 5, weightLb: 135, warmup: true }, ...Array.from({ length: sets }, () => ({ reps: 8, weightLb: 225 }))] }],
});
const readyIn = (w: Workout[], m: 'quads' | 'chest' = 'quads') => {
  const r = muscleRecovery(w, library, NOW)[m];
  return r.readyAt === null ? 0 : Math.round((r.readyAt - NOW) / 3_600_000);
};

describe('muscle recovery', () => {
  it('turns red after hard work, and fades through the colors to ready', () => {
    const level = (hours: number) => muscleRecovery([workout(hours, 6)], library, NOW).quads.level;
    expect([0, 20, 40, 55, 70].map(level)).toEqual(['worked', 'sore', 'recovering', 'nearly', 'ready']);
    expect(muscleRecovery([workout(0, 6)], library, NOW).chest.level).toBe('ready');
  });
  it('takes longer after more work', () => {
    // Quads halve every 30 hours to start with.
    expect(readyIn([workout(0, 3)])).toBe(30);
    expect(readyIn([workout(0, 6)])).toBe(60);
    expect(readyIn([workout(0, 12)])).toBe(90);
    expect(readyIn([workout(0, 6, undefined, 'bench')], 'chest')).toBe(52);
    expect(readyIn([workout(0, 6, 9.5)])).toBeGreaterThan(readyIn([workout(0, 6, 7)]));
  });
  it('counts assisting muscles as half, and adds up sessions', () => {
    const r = muscleRecovery([workout(0, 6, undefined, 'bench')], library, NOW);
    expect([r.chest.fatigue, r.triceps.fatigue]).toEqual([6, 3]);
    expect(muscleRecovery([workout(0, 3), workout(24, 6)], library, NOW, { ...HALF_LIFE, quads: 24 }).quads.fatigue).toBe(6);
  });
  it('ignores old, future and unknown workouts', () => {
    expect(muscleRecovery([workout(24 * 8, 20), workout(-5, 20), workout(0, 6, undefined, 'mystery')], library, NOW).quads.fatigue).toBe(0);
  });
  it('starts each muscle with its own halving time, a little longer for legs and shorter for muscles used all day', () => {
    expect(HALF_LIFE.hamstrings).toBeGreaterThan(HALF_LIFE.chest);
    expect(HALF_LIFE.chest).toBeGreaterThan(HALF_LIFE.calves);
    expect(Object.values(HALF_LIFE).every((h) => h >= 20 && h <= 32)).toBe(true);
  });
  it('weighs sets by effort', () => {
    expect([undefined, 6, 7, 8, 9, 10].map(effort)).toEqual([1, 0.5, 0.85, 1, 1.15, 1.25]);
  });
});

describe('learning from soreness', () => {
  const at = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString();
  const said = (hoursAgo: number, soreness: 'sore' | 'fresh', muscle = 'quads'): SorenessReport => ({ loggedAt: at(hoursAgo), muscle, soreness });
  // Six hard sets of squats, 100 hours ago. The map called quads ready 40 hours ago.
  const squats = [workout(100, 6)];

  it('makes a muscle recover slower when it is still sore after the map says ready', () => {
    const learned = learnRecovery(squats, library, [said(30, 'sore')], NOW);
    expect(learned.hours.quads).toBe(33);
    expect(learned.used.quads).toBe(1);
    expect(learned.hours.chest).toBe(HALF_LIFE.chest);
  });
  it('makes it recover faster when it feels fresh while the map says it is still recovering', () => {
    expect(learnRecovery(squats, library, [said(90, 'fresh')], NOW).hours.quads).toBeCloseTo(27.3, 1);
  });
  it('changes nothing when the report agrees with the map, or the muscle was not worked', () => {
    expect(learnRecovery(squats, library, [said(95, 'sore'), said(10, 'fresh')], NOW).used.quads).toBe(0);
    expect(learnRecovery(squats, library, [said(10, 'sore', 'biceps')], NOW).used.biceps).toBe(0);
    expect(learnRecovery(squats, library, [said(10, 'sore', 'nonsense')], NOW).used.quads).toBe(0);
  });
  it('stays within limits, and forgets reports after 90 days', () => {
    // Still sore 6 days after every leg day, for 11 weeks.
    const sessions = Array.from({ length: 11 }, (_, i) => workout(150 + i * 24 * 8, 6));
    const reports = sessions.map((_, i) => said(10 + i * 24 * 8, 'sore'));
    expect(learnRecovery(sessions, library, reports, NOW).hours.quads).toBe(HALF_LIFE.quads * LEARN.max);
    const old = new Date(NOW - 91 * 24 * 3_600_000).toISOString();
    expect(learnRecovery(squats, library, [{ loggedAt: old, muscle: 'quads', soreness: 'sore' }], NOW).used.quads).toBe(0);
  });
  it('uses the learned times for the map', () => {
    const slow = { ...HALF_LIFE, quads: 45 };
    expect(muscleRecovery([workout(0, 6)], library, NOW, slow).quads.readyAt).toBe(NOW + 90 * 3_600_000);
  });
  it('shows what the user said until the muscle is worked again', () => {
    expect(muscleRecovery(squats, library, NOW, HALF_LIFE, [said(2, 'sore')]).quads).toMatchObject({ level: 'recovering', said: 'sore' });
    expect(muscleRecovery([workout(10, 6)], library, NOW, HALF_LIFE, [said(2, 'fresh')]).quads).toMatchObject({ level: 'ready', readyAt: null, said: 'fresh' });
    // Said before the workout, so the workout wins.
    expect(muscleRecovery([workout(10, 6)], library, NOW, HALF_LIFE, [said(20, 'fresh')]).quads.said).toBeUndefined();
    // A day later, the estimate takes over again.
    expect(muscleRecovery(squats, library, NOW, HALF_LIFE, [said(30, 'sore')]).quads.said).toBeUndefined();
  });
});
