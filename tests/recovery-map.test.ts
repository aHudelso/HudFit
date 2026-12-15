// The muscle recovery map. All data here is made up.
import { describe, expect, it } from 'vitest';
import { effort, muscleRecovery } from '../src/core/recovery-map.ts';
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
    expect([0, 12, 24, 36, 44, 60].map(level)).toEqual(['worked', 'sore', 'sore', 'recovering', 'nearly', 'ready']);
    expect(muscleRecovery([workout(0, 6)], library, NOW).chest.level).toBe('ready');
  });
  it('takes longer after more work', () => {
    expect(readyIn([workout(0, 3)])).toBe(24);
    expect(readyIn([workout(0, 6)])).toBe(48);
    expect(readyIn([workout(0, 12)])).toBe(72);
    expect(readyIn([workout(0, 6, 9.5)])).toBeGreaterThan(readyIn([workout(0, 6, 7)]));
  });
  it('counts assisting muscles as half, and adds up sessions', () => {
    const r = muscleRecovery([workout(0, 6, undefined, 'bench')], library, NOW);
    expect([r.chest.fatigue, r.triceps.fatigue]).toEqual([6, 3]);
    expect(muscleRecovery([workout(0, 3), workout(24, 6)], library, NOW).quads.fatigue).toBe(6);
  });
  it('ignores old, future and unknown workouts', () => {
    expect(muscleRecovery([workout(24 * 8, 20), workout(-5, 20), workout(0, 6, undefined, 'mystery')], library, NOW).quads.fatigue).toBe(0);
  });
  it('weighs sets by effort', () => {
    expect([undefined, 6, 7, 8, 9, 10].map(effort)).toEqual([1, 0.5, 0.85, 1, 1.15, 1.25]);
  });
});
