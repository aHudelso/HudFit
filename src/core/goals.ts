export const PHASES = { cutting: 'Cutting', maintaining: 'Maintaining', bulking: 'Bulking' } as const;
export type Phase = keyof typeof PHASES;

export const GOAL_TYPES = { strength: 'Strength', physique: 'Physique', endurance: 'Endurance', weight: 'Weight', nutrition: 'Nutrition', habit: 'Habit' } as const;
export type GoalType = keyof typeof GOAL_TYPES;
export type GoalStatus = 'active' | 'achieved' | 'archived';

export interface Goal { id: string; title: string; type: GoalType; status: GoalStatus; createdAt: string; target?: string; targetDate?: string; why?: string }
/** Goals are in priority order, most important first. */
export interface GoalsFile { schemaVersion: 1; phase: Phase | null; phaseSince?: string; goals: Goal[] }

export function readGoals(text: string | undefined): GoalsFile {
  try {
    const g = JSON.parse(text!) as GoalsFile;
    if (Array.isArray(g.goals)) return g;
  } catch {
    // Missing or unreadable: start fresh.
  }
  return { schemaVersion: 1, phase: null, goals: [] };
}

export function setPhase(f: GoalsFile, phase: Phase, today: string): GoalsFile {
  return f.phase === phase ? f : { ...f, phase, phaseSince: today };
}

/** Adds a goal, or replaces the one with the same ID. Blank optional fields are left out. */
export function saveGoal(f: GoalsFile, goal: Goal): GoalsFile {
  const clean = Object.fromEntries(
    Object.entries(goal).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v),
  ) as unknown as Goal;
  const exists = f.goals.some((g) => g.id === goal.id);
  return { ...f, goals: exists ? f.goals.map((g) => (g.id === goal.id ? clean : g)) : [...f.goals, clean] };
}

export function setStatus(f: GoalsFile, id: string, status: GoalStatus): GoalsFile {
  return { ...f, goals: f.goals.map((g) => (g.id === id ? { ...g, status } : g)) };
}

/** Moves an active goal to a new position among the active goals. */
export function moveGoal(f: GoalsFile, id: string, to: number): GoalsFile {
  const active = f.goals.filter((g) => g.status === 'active');
  const from = active.findIndex((g) => g.id === id);
  if (from < 0) return f;
  const [goal] = active.splice(from, 1);
  active.splice(Math.max(0, Math.min(to, active.length)), 0, goal);
  return { ...f, goals: [...active, ...f.goals.filter((g) => g.status !== 'active')] };
}
