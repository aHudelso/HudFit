// Made-up data for the preview, so every screen has something to show before setup.
// It describes no real person. Everything is dated relative to "now", so the preview always looks current.
import { localDate, localIso } from './dates.ts';
import { ulid } from './ids.ts';
import { addDays } from './nutrition.ts';
import { weekOf } from './progress.ts';

const DAY = 86_400_000;
const json = (o: unknown) => JSON.stringify(o, null, 2) + '\n';

type Macros = { kcal: number; proteinG: number; carbsG: number; fatG: number };
const m = (kcal: number, proteinG: number, carbsG: number, fatG: number): Macros => ({ kcal, proteinG, carbsG, fatG });

/** Foods the sample meals are made of. */
const FOOD: Record<string, [string, number, string, Macros]> = {
  oats: ['Oatmeal', 80, 'g', m(300, 10, 54, 6)],
  yogurt: ['Greek yogurt', 200, 'g', m(146, 20, 8, 4)],
  eggs: ['Eggs', 3, 'egg', m(215, 19, 1, 15)],
  toast: ['Whole wheat toast', 2, 'slice', m(160, 8, 28, 2)],
  chicken: ['Chicken breast', 170, 'g', m(280, 53, 0, 6)],
  rice: ['White rice, cooked', 200, 'g', m(260, 5, 57, 1)],
  salmon: ['Salmon', 150, 'g', m(310, 34, 0, 19)],
  potato: ['Potato, baked', 250, 'g', m(233, 6, 53, 0)],
  turkey: ['Turkey sandwich', 1, 'sandwich', m(420, 32, 45, 12)],
  apple: ['Apple', 1, 'apple', m(95, 0, 25, 0)],
  shake: ['Protein shake', 1, 'scoop', m(120, 24, 3, 1)],
  pasta: ['Pasta with meat sauce', 350, 'g', m(560, 32, 70, 16)],
};
const item = (key: string) => {
  const [name, quantity, unit, macros] = FOOD[key];
  const amount = unit === 'g' ? { quantity, unit } : { quantity, unit: 'portion', portionName: unit };
  return { name, amount, macros };
};

const MENUS = [
  [['Breakfast', 8, ['oats', 'yogurt']], ['Lunch', 12, ['chicken', 'rice']], ['Snack', 16, ['yogurt', 'shake']], ['Dinner', 19, ['salmon', 'potato']]],
  [['Breakfast', 7, ['eggs', 'toast', 'yogurt']], ['Lunch', 12, ['turkey', 'apple']], ['Dinner', 19, ['pasta', 'chicken']], ['Snack', 21, ['shake']]],
] as const;

/** The plan's lifting days, and what was done on them. */
const LIFTS = {
  upper: { title: 'Upper body', exercises: [['Incline dumbbell press', 50, 10], ['Seated cable row', 120, 10], ['Lateral raise', 20, 12]] },
  lower: { title: 'Lower body', exercises: [['Back squat', 185, 6], ['Romanian deadlift', 155, 8], ['Standing calf raise', 90, 12]] },
} as const;
const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Every file of a sample data repo, by path. */
export function sampleData(now: Date, timezone: string, kitVersion: string): Record<string, string> {
  const t = now.getTime();
  const noon = new Date(now);
  noon.setHours(12, 0, 0, 0);
  const date = (n: number) => localDate(new Date(noon.getTime() + n * DAY));
  /** A local time on day n. */
  const on = (n: number, hour: number, min = 0) => {
    const d = new Date(noon.getTime() + n * DAY);
    d.setHours(hour, min, 0, 0);
    return d;
  };
  /** The same, but never later than now, for things that have already happened. */
  const at = (n: number, hour: number, min = 0) => new Date(Math.min(on(n, hour, min).getTime(), t - 5 * 60_000));
  const files: Record<string, string> = {};
  const put = (path: string, o: unknown) => (files[path] = json(o));
  const log = (folder: string, type: string, when: Date, fields: Record<string, unknown>) => {
    const id = ulid(when.getTime());
    const d = localDate(when);
    put(`logs/${folder}/${d.slice(0, 7)}/${id}.json`, { schemaVersion: 1, id, type, loggedAt: localIso(when), date: d, ...fields });
    return id;
  };

  put('.hudfit/kit.json', { version: kitVersion });
  put('settings.json', { schemaVersion: 1, timezone, weightUnit: 'lb', foodUnit: 'g', theme: 'dark', defaultRest: 'medium' });
  const goalId = ulid(t - 40 * DAY);
  put('goals.json', {
    schemaVersion: 1, phase: 'maintaining', phaseSince: date(-40),
    goals: [
      { id: goalId, title: 'Squat 225 lb for 5 reps', type: 'strength', status: 'active', createdAt: localIso(at(-40, 9)), targetDate: date(90), why: 'Stronger legs for hiking' },
      { id: ulid(t - 39 * DAY), title: 'Run a 5K without stopping', type: 'endurance', status: 'active', createdAt: localIso(at(-39, 9)), why: 'A charity run in the spring' },
    ],
  });
  files['profile/about-me.md'] = '# About me\n\nThis is sample data for the preview. It describes no real person.\n\n- Lifts three days a week after work, and runs once or twice.\n- Eats most meals at home. Doesn\'t like mushrooms.\n';
  put('profile/facts.json', { schemaVersion: 1, updatedAt: at(-1, 21).toISOString(), diet: { excluded: ['mushrooms'] }, training: { daysPerWeek: { min: 3, max: 4 } } });
  put('profile/questions.json', { schemaVersion: 1, questions: [{ id: ulid(t - DAY), text: 'Do you have access to a squat rack on weekends?', why: 'So weekend sessions can include squats.', askedAt: at(-1, 21).toISOString(), status: 'open' }] });

  // Five weeks of Garmin numbers, a little better lately.
  for (let n = -34; n <= 0; n++) {
    const recent = n > -7;
    const wobble = (((n * 7) % 5) + 5) % 5 - 2;
    const run = n === -1 || n === -5 || n === -12 || n === -19;
    put(`external/garmin/${date(n)}.json`, {
      schemaVersion: 1, date: date(n), pulledAt: (n === 0 ? now : at(n + 1, 7)).toISOString(),
      sleep: { score: (recent ? 81 : 75) + wobble, minutes: (recent ? 450 : 420) + wobble * 8 },
      hrv: { status: 'balanced', lastNightMs: (recent ? 58 : 53) + wobble, weeklyAvgMs: recent ? 57 : 53, normalLowMs: 48, normalHighMs: 64 },
      bodyBattery: { high: (recent ? 88 : 80) + wobble, low: 22 + wobble, atWake: (recent ? 84 : 76) + wobble },
      restingHr: (recent ? 55 : 58) + Math.round(wobble / 2),
      ...(n < 0 || now.getHours() >= 12 ? { stressAvg: 30 + wobble, steps: (recent ? 9200 : 8100) + wobble * 600 - (n === 0 ? 4000 : 0), intensityMinutes: run ? 48 : 20 + wobble * 3 } : {}),
      ...(run || n % 4 === 0 ? { vo2max: Math.round((44 + (n + 34) * 0.04) * 10) / 10 } : {}),
      ...(run ? { activities: [{ id: `sample-${n}`, type: 'running', startedAt: at(n, 7).toISOString(), minutes: 30, distanceMi: 3.1, avgHr: 148, load: 85 }] } : {}),
      ...(n % 7 === -1 && !run ? { activities: [{ id: `sample-${n}`, type: 'cycling', startedAt: at(n, 9).toISOString(), minutes: 45, distanceMi: 11.5, avgHr: 132, load: 70 }] } : {}),
    });
  }

  // Lifting: upper and lower days, a little heavier each week.
  const plan = [
    { n: -6, kind: 'upper' }, { n: -4, kind: 'lower' }, { n: -1, kind: 'upper' }, { n: 0, kind: 'lower' }, { n: 2, kind: 'upper' }, { n: 4, kind: 'lower' },
  ] as const;
  // Four earlier weeks too, a little lighter each week back, so Progress has history to show.
  const earlier = [1, 2, 3, 4].flatMap((k) => [{ n: -6 - 7 * k, kind: 'upper', less: 5 * k }, { n: -4 - 7 * k, kind: 'lower', less: 5 * k }] as const);
  let retitled = '';
  for (const { n, kind, less } of [...plan.filter((p) => p.n < 0).map((p) => ({ ...p, less: 0 })), ...earlier]) {
    const start = at(n, 17, 30);
    const id = log('workouts', 'workout', new Date(start.getTime() + 55 * 60_000), {
      startedAt: localIso(start), endedAt: localIso(new Date(start.getTime() + 55 * 60_000)), strengthRating: 4, rest: 'medium',
      ...(n >= -2 ? { plannedSessionId: `${kind}-${date(n)}` } : {}), plannedTitle: LIFTS[kind].title,
      exercises: LIFTS[kind].exercises.map(([name, lb, reps]) => {
        // Lateral raises stay the same weight, so the preview shows a plateau.
        const w = name === 'Lateral raise' ? lb : lb - less;
        return {
          name, exerciseId: slugOf(name), rpe: 8,
          sets: [{ reps, weightLb: w }, { reps, weightLb: w }, { reps: reps - 1, weightLb: w, ...(name === 'Back squat' && !less ? { note: 'Last rep was slow' } : {}) }],
        };
      }),
    });
    if (n === -13) retitled = id;
  }
  // One workout Claude renamed, so the preview shows how that looks.
  put('coach/workout-titles.json', { schemaVersion: 1, titles: [{ workoutId: retitled, title: 'Upper body & arms', why: 'This is sample text. Curls were added after the planned exercises.', createdAt: at(-12, 21).toISOString() }] });
  const sessions = [
    ...plan.filter((p) => p.n >= -2).map(({ n, kind }) => ({
      id: `${kind}-${date(n)}`, date: date(n), kind: 'lift', title: LIFTS[kind].title,
      exercises: LIFTS[kind].exercises.map(([name, lb, reps]) => ({
        exerciseId: slugOf(name), name, sets: [0, 1, 2].map(() => ({ reps, weightLb: n >= 0 ? lb + 5 : lb })), targetRpe: 8,
        progression: { rule: 'double-progression', repMin: reps, repMax: reps + 2, incrementLb: 5 },
        ...(name === 'Back squat' ? { note: 'Brace before each rep, and keep the last rep as smooth as the first.' } : {}),
      })),
    })),
    { id: `run-${date(-1)}`, date: date(-1), kind: 'run', title: 'Easy run', run: { minutes: 30, style: 'easy' } },
    { id: `run-${date(3)}`, date: date(3), kind: 'run', title: 'Easy run', run: { minutes: 30, style: 'easy' } },
  ].sort((a, b) => a.date.localeCompare(b.date));
  put('plans/workout-plan.json', { schemaVersion: 1, createdAt: at(-3, 21).toISOString(), startDate: date(-2), endDate: date(4), whyThisFits: 'Three lifting days after work, with a rest day before each, and short easy runs to build toward the 5K.', sessions });
  put('coach/training-status.json', { schemaVersion: 1, status: 'productive', updatedAt: at(-1, 21).toISOString(), reason: 'Your weights went up on most lifts this week, and sleep has been steady.' });
  put('coach/goal-progress.json', { schemaVersion: 1, goals: [{ goalId, summary: 'Squat is up 10 lb in four weeks.', trend: 'on-track' }] });
  put('plans/schedule.json', {
    schemaVersion: 1,
    blocks: sessions.filter((s) => s.date >= date(0)).map((s) => ({ date: s.date, start: s.kind === 'run' ? '07:00' : '17:30', end: s.kind === 'run' ? '07:30' : '18:30', title: s.title, kind: s.kind === 'run' ? 'run' : 'workout', status: 'confirmed', sessionId: s.id })),
  });
  put('external/calendar/next-14-days.json', {
    schemaVersion: 1,
    events: [
      { title: 'Team meeting', start: localIso(on(1, 10)), end: localIso(on(1, 11)), allDay: false, kind: 'work' },
      { title: 'Dinner with friends', start: localIso(on(5, 19)), end: localIso(on(5, 21)), allDay: false, kind: 'personal' },
    ],
  });

  // Meals: a week of them counted, plus one waiting for Claude.
  put('plans/nutrition-targets.json', {
    schemaVersion: 1, updatedAt: at(-6, 21).toISOString(),
    trainingDay: m(2500, 170, 280, 75), restDay: m(2200, 170, 210, 75),
    whyThisFits: 'Enough to keep building strength while your weight holds steady.',
  });
  for (let n = -6; n <= 0; n++) {
    for (const [name, hour, keys] of MENUS[(n + 6) % 2]) {
      if (n === 0 && hour > Math.max(8, now.getHours())) continue;
      const items = keys.map(item);
      log('meals', 'meal', at(n, hour, 10), { status: 'eaten', description: `${name}: ${items.map((i) => i.name.toLowerCase()).join(' and ')}`, items });
    }
  }
  log('meals', 'meal', at(-1, 13), { status: 'eaten', description: 'Burrito bowl from the place by work', estimate: m(750, 40, 85, 25), eatingOut: true });
  put('plans/meal-ideas.json', {
    schemaVersion: 1, updatedAt: at(-1, 21).toISOString(),
    ideas: [
      { title: 'Chicken and rice bowl', description: 'Chicken breast, rice, peppers and salsa.', macros: m(620, 50, 75, 12) },
      { title: 'Greek yogurt with berries', description: 'An easy way to add protein in the evening.', macros: m(250, 22, 30, 4) },
    ],
  });
  put('coach/nutrition-overview.json', { schemaVersion: 1, updatedAt: at(-1, 21).toISOString(), text: 'This is sample text. Protein has been on target most days this week. Calories ran a little under on training days, so add a snack before lifting.' });
  for (let n = -48; n <= 0; n += 2) log('weighins', 'weighin', at(n, 7, 5), { weightLb: Math.round((172 + Math.sin(n / 3) * 0.8 - n * 0.02) * 10) / 10 });

  // How the day went, and talking with Claude.
  log('checkins', 'checkin', at(0, 7, 15), { when: 'morning', text: 'Slept well. Legs a little sore from Tuesday.' });
  const asked = log('inbox', 'inbox', at(-2, 18), { text: 'Can I swap my lower body day to the weekend next week? I have a late meeting.', to: 'coach', from: 'workout' });
  log('inbox', 'inbox', at(0, 7, 20), { text: 'Is a protein bar a good snack before lifting?', to: 'coach', from: 'nutrition' });
  log('inbox', 'inbox', at(-3, 20), { text: 'It would help to see rest timers on the lock screen.', to: 'app', tag: 'idea' });

  put('coach/observations.json', { schemaVersion: 1, updatedAt: at(-1, 21).toISOString(), items: [
    { area: 'training', text: 'This is sample text. Squat and rows are up about 10% in 4 weeks, but lateral raises have stayed at 20 lb, so they get a new rep range next week.' },
    { area: 'cardio', text: 'Runs went from 1 a week to 2, and VO2 max is up 1.3 in a month.' },
  ] });
  // The weekly check-in: last week's summary, and this week's questions.
  const week = weekOf(date(0));
  const last = addDays(week, -7);
  put(`coach/weekly/${last}.json`, {
    schemaVersion: 1, week: last, from: addDays(last, -7), to: addDays(last, -1), createdAt: at(-1, 21).toISOString(), checkin: 'answered',
    headline: 'Every workout done, and squats are moving up',
    text: 'This is sample text. You did all three lifting days and one easy run. Protein was on target five days out of seven. You said next week is busy, so Thursday is a shorter session.',
    highlights: ['Back squat estimated max up 5 lb', 'Sleep score above 80 four nights in a row'],
    nextWeek: ['5 lb more on squats', 'A 40-minute Thursday session'],
    numbers: { workouts: 3, planned: 3, hardSets: 27, volumeLb: 24150, avgKcal: 2280, avgProteinG: 148, weightChangeLb: -0.4 },
  });
  put('coach/weekly-questions.json', { schemaVersion: 1, week, createdAt: at(-1, 21).toISOString(), questions: [
    { id: 'row-swap', text: 'You often swap cable rows for dumbbell rows. Should dumbbell rows be the plan?', why: 'Sample question: the swap shows up in most upper days.' },
  ] });
  put('coach/inbox-status.json', { schemaVersion: 1, items: [{ inboxId: asked, status: 'planned', reply: 'Yes. I moved it to Saturday morning, with a rest day before it.', updatedAt: at(-1, 21).toISOString() }] });
  const note = (n: number, hour: number, kind: string, text: string, showUntil?: string) => {
    const when = at(n, hour);
    const id = ulid(when.getTime());
    put(`coach/notes/${localDate(when).slice(0, 7)}/${id}.json`, { schemaVersion: 1, id, createdAt: when.toISOString(), kind, text, ...(showUntil ? { showUntil } : {}) });
  };
  note(-1, 21, 'coach', 'Nice week. All three lifts are up, and your easy run felt easier than last time. Keep the same plan, with 5 lb more on squats.', date(3));
  note(0, 7, 'morning', 'Recovery looks good. Go ahead with lower body as planned.');
  put('sync-state.json', {
    schemaVersion: 1,
    runs: { sync: { lastRunAt: at(-1, 21).toISOString(), ok: true }, morning: { lastRunAt: at(0, 7, 30).toISOString(), ok: true } },
    handledLogs: { updates: [ulid(t - 30 * DAY)] },
    garmin: { lastOkDate: date(0) },
  });
  put('coach/streaks.json', { schemaVersion: 1, streaks: [] });
  put('libraries/foods.json', { schemaVersion: 1, foods: [] });
  put('libraries/exercises.json', { schemaVersion: 1, exercises: [
    { id: 'incline-dumbbell-press', name: 'Incline dumbbell press', equipment: 'dumbbell', primary: ['chest'], secondary: ['shoulders', 'triceps'], region: 'upper', garmin: 'bench_press' },
    { id: 'seated-cable-row', name: 'Seated cable row', equipment: 'cable', primary: ['back'], secondary: ['biceps', 'forearms'], region: 'upper', garmin: 'row' },
    { id: 'lateral-raise', name: 'Lateral raise', equipment: 'dumbbell', primary: ['shoulders'], region: 'upper', garmin: 'lateral_raise' },
    { id: 'back-squat', name: 'Back squat', equipment: 'barbell', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'core'], region: 'lower', garmin: 'squat' },
    { id: 'romanian-deadlift', name: 'Romanian deadlift', equipment: 'barbell', primary: ['hamstrings', 'glutes'], secondary: ['back', 'forearms'], region: 'lower', garmin: 'deadlift' },
    { id: 'standing-calf-raise', name: 'Standing calf raise', equipment: 'machine', primary: ['calves'], region: 'lower', garmin: 'calf_raise' },
  ] });
  return files;
}
