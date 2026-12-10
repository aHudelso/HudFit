// The week: free time, conflicts and calendar changes. All data here is made up.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { describe, expect, it } from 'vitest';
import { calendarChanges, itemsOn, partOn, scheduleReport, subtract, tripOn, type Block, type CalendarEvent, type Schedule, type ScheduleFacts } from '../src/core/schedule.ts';
import type { PlanSession } from '../src/core/workout.ts';

const NY = 'America/New_York';
const TODAY = '2030-01-16'; // a Wednesday
const event = (title: string, start: string, end: string, more: Partial<CalendarEvent> = {}): CalendarEvent => ({ title, start, end, allDay: start.length === 10, ...more });
const block = (more: Partial<Block> = {}): Block => ({ date: TODAY, start: '18:00', end: '19:00', title: 'Push day', kind: 'workout', status: 'proposed', ...more });
const lift = (id: string, date: string): PlanSession => ({ id, date, kind: 'lift', title: id, minutes: 60 });

interface Week { blocks?: Block[]; events?: CalendarEvent[]; facts?: ScheduleFacts; sessions?: PlanSession[]; done?: string[]; schedule?: Partial<Schedule>; pulledAt?: string; now?: string }
const report = ({ blocks = [], events = [], facts = {}, sessions = [], done = [], schedule = {}, pulledAt, now }: Week) =>
  scheduleReport({ schedule: { blocks, ...schedule }, calendar: { events, pulledAt }, facts, sessions, isDone: (s) => done.includes(s.id) }, TODAY, NY, now);

describe('calendar events', () => {
  it('fall on the right day, wherever the computer is', () => {
    const late = event('Late class', '2030-01-17T02:30:00Z', '2030-01-17T03:30:00Z'); // 9:30 pm the day before, in New York
    expect(partOn(late, TODAY, NY)).toEqual({ start: 21 * 60 + 30, end: 22 * 60 + 30 });
    expect(partOn(late, '2030-01-17', NY)).toBeNull();
  });
  it('can cross midnight', () => {
    const shift = event('Shift', '2030-01-16T22:00:00-05:00', '2030-01-17T06:00:00-05:00');
    expect(partOn(shift, '2030-01-16', NY)).toEqual({ start: 1320, end: 1440 });
    expect(partOn(shift, '2030-01-17', NY)).toEqual({ start: 0, end: 360 });
    expect(partOn(event('Until midnight', '2030-01-16T22:00:00-05:00', '2030-01-17T00:00:00-05:00'), '2030-01-17', NY)).toBeNull();
  });
  it('can last all day, ending the day before their end date', () => {
    const trip = event('Trip', '2030-01-16', '2030-01-18');
    expect([TODAY, '2030-01-17', '2030-01-18'].map((d) => !!partOn(trip, d, NY))).toEqual([true, true, false]);
    expect(partOn(event('One day', TODAY, TODAY), TODAY, NY)).toEqual({ start: 0, end: 1440 });
  });
  it('can be unreadable', () => {
    expect(partOn(event('?', 'soon', 'later', { allDay: false }), TODAY, NY)).toBeNull();
  });
  it('mean travel when marked that way, or when the schedule says so', () => {
    const calendar = { events: [event('Flight', '2030-01-18', '2030-01-19', { kind: 'travel' })] };
    const schedule: Schedule = { blocks: [], trips: [{ from: '2030-01-20', to: '2030-01-21', note: 'Beach' }] };
    expect(['17', '18', '19', '20', '21', '22'].map((d) => tripOn(`2030-01-${d}`, schedule, calendar, NY)?.note)).toEqual([undefined, 'Flight', undefined, 'Beach', 'Beach', undefined]);
  });
});

describe("a day's items", () => {
  it('are in order, with HudFit events shown once', () => {
    const schedule: Schedule = { blocks: [block({ calendarEventId: 'e1', status: 'confirmed' }), block({ title: 'Walk', kind: 'recovery', start: undefined, end: undefined }), block({ title: 'Old', status: 'cancelled', calendarEventId: 'e2' })] };
    const calendar = { events: [
      event('Push day', '2030-01-16T18:00:00-05:00', '2030-01-16T19:00:00-05:00', { id: 'e1', kind: 'hudfit' }),
      event('Old', '2030-01-16T06:00:00-05:00', '2030-01-16T07:00:00-05:00', { id: 'e2', kind: 'hudfit' }),
      event('Class', '2030-01-16T09:00:00-05:00', '2030-01-16T10:00:00-05:00'),
      event('Holiday', TODAY, '2030-01-17'),
    ] };
    expect(itemsOn(TODAY, schedule, calendar, NY).map((x) => `${x.start ?? '-'} ${x.title}`)).toEqual(['- Holiday', '- Walk', '09:00 Class', '18:00 Push day']);
  });
});

describe('calendar changes', () => {
  const changes = (blocks: Block[], now?: string) => Object.fromEntries(Object.entries(calendarChanges({ blocks }, TODAY, now)).map(([k, v]) => [k, v.map((b) => b.title)]));
  it('wait for the user', () => {
    expect(changes([
      block({ title: 'new' }), block({ title: 'on it', status: 'confirmed', calendarEventId: 'a' }), block({ title: 'moved', calendarEventId: 'b' }),
      block({ title: 'off', status: 'cancelled', calendarEventId: 'c' }), block({ title: 'no time', start: undefined, end: undefined }), block({ title: 'past', date: '2030-01-15' }), block({ title: 'lunch', kind: 'meal' }),
    ])).toEqual({ add: ['new'], move: ['moved'], remove: ['off'] });
  });
  it('leave out anything already over', () => {
    expect(changes([block(), block({ title: 'tomorrow', date: '2030-01-17' })], '19:30')).toEqual({ add: ['tomorrow'], move: [], remove: [] });
  });
});

describe('free time', () => {
  const free = (week: Week, i = 0) => report(week).days[i].freeToWorkOut;
  const evenings = { workoutWindows: [{ days: ['wed'], start: '17:00', end: '20:00' }] };
  it('is the workout window minus events', () => {
    const at = (a: string, b: string) => event('x', `2030-01-16T${a}:00-05:00`, `2030-01-16T${b}:00-05:00`);
    expect(free({ facts: evenings })).toEqual(['17:00–20:00']);
    expect(free({ facts: evenings, events: [at('17:30', '18:30')] })).toEqual(['17:00–17:30', '18:30–20:00']);
    expect(free({ facts: evenings, events: [at('12:00', '23:00')] })).toEqual([]);
    expect(free({ facts: evenings }, 1)).toEqual([]); // no window on Thursdays
    expect(free({ facts: evenings, events: [{ ...at('17:30', '18:30'), kind: 'hudfit' }] })).toEqual(['17:00–20:00']);
  });
  it('is the waking day when there are no windows', () => {
    expect(free({ facts: { wakeTime: '07:00', bedTime: '23:00', busy: [{ days: ['wed'], start: '08:00', end: '17:00' }] } })).toEqual(['07:00–08:00', '17:00–22:00']);
    expect(free({ facts: { wakeTime: '07:00', bedTime: '00:30' } })).toEqual(['07:00–23:00']);
  });
  it('handles night shifts, and time already gone today', () => {
    const nights = { wakeTime: '05:00', bedTime: '23:00', busy: [{ days: ['tue', 'wed'], start: '21:00', end: '07:00' }] };
    expect(free({ facts: nights })).toEqual(['07:00–21:00']);
    expect(free({ facts: nights }, 1)).toEqual(['07:00–22:00']);
    expect(free({ facts: evenings, now: '18:15' })).toEqual(['18:15–20:00']);
  });
  it('drops scraps', () => {
    expect(subtract([{ start: 0, end: 60 }], [{ start: 10, end: 35 }])).toEqual([{ start: 35, end: 60 }]);
  });
});

describe('problems', () => {
  const problems = (week: Week) => report(week).problems;
  it('are found', () => {
    expect(problems({ blocks: [block()], events: [event('Dinner', '2030-01-16T18:30:00-05:00', '2030-01-16T20:00:00-05:00')] })[0]).toContain('overlaps "Dinner"');
    expect(problems({ blocks: [block(), block({ title: 'Run' })] })).toEqual(['"Push day" and "Run" overlap on 2030-01-16.']);
    expect(problems({ blocks: [block({ sessionId: 'gone' })] })[0]).toContain("isn't in the plan any more");
    expect(problems({ blocks: [block({ sessionId: 'a' })], sessions: [lift('a', '2030-01-17')] })[0]).toContain('the plan has it on 2030-01-17');
    expect(problems({ sessions: [lift('a', TODAY)] })[0]).toContain('no time in the schedule');
    expect(problems({ blocks: [block({ sessionId: 'a' })], sessions: [lift('a', TODAY)], schedule: { trips: [{ from: TODAY, to: TODAY }] } })[0]).toContain('traveling');
  });
  it("aren't invented", () => {
    expect(problems({ blocks: [block({ sessionId: 'a' })], sessions: [lift('a', TODAY), lift('done', TODAY), { ...lift('rest', TODAY), kind: 'rest' }], done: ['done'] })).toEqual([]);
    expect(problems({ blocks: [block(), block({ title: 'Off', status: 'cancelled' })], events: [event('Push day', '2030-01-16T18:00:00-05:00', '2030-01-16T19:00:00-05:00', { kind: 'hudfit' })] })).toEqual([]);
  });
});

describe("the user's own calendar changes", () => {
  const confirmed = block({ status: 'confirmed', calendarEventId: 'e1' });
  const at = (a: string, b: string, date = TODAY) => event('Push day', `${date}T${a}:00-05:00`, `${date}T${b}:00-05:00`, { id: 'e1', kind: 'hudfit' });
  const changed = (events: CalendarEvent[], pulledAt: string | undefined = '2030-01-16T13:00:00Z') => report({ blocks: [confirmed], events, pulledAt, schedule: { updatedAt: '2030-01-16T07:00:00-05:00' } }).changedByUser;
  it('are noticed', () => {
    expect(changed([at('18:00', '19:00')])).toEqual([]);
    expect(changed([at('07:00', '08:00', '2030-01-17')])).toEqual(['They moved "Push day" to 2030-01-17, 07:00–08:00.']);
    expect(changed([])).toEqual(['They deleted "Push day" (2030-01-16) from their calendar.']);
  });
  it("aren't guessed from a calendar read before the event was added", () => {
    expect(changed([], '2030-01-16T11:00:00Z')).toEqual([]);
    expect(report({ blocks: [confirmed] }).changedByUser).toEqual([]);
  });
});

describe('the script Claude runs', () => {
  it('works in a real data repo, and its data passes the checks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    try {
      const now = '2030-01-16T12:00:00Z';
      const files: Record<string, string> = {
        ...template, ...kit,
        'plans/schedule.json': JSON.stringify({ schemaVersion: 1, updatedAt: now, trips: [{ from: '2099-01-02', to: '2099-01-03', note: 'Beach' }], blocks: [block({ date: '2099-01-01' }), block({ date: '2099-01-01', status: 'cancelled', calendarEventId: 'e1' })] }),
        'external/calendar/next-14-days.json': JSON.stringify({ schemaVersion: 1, pulledAt: now, events: [event('Class', '2099-01-01T18:00:00-05:00', '2099-01-01T20:00:00-05:00', { kind: 'school' }), event('Push day', '2099-01-01T18:00:00-05:00', '2099-01-01T19:00:00-05:00', { kind: 'hudfit', id: 'e1' })] }),
      };
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
      }
      const run = (script: string) => execFileSync(process.execPath, [join(dir, '.hudfit', script)], { cwd: dir, encoding: 'utf8' });
      expect(run('validate.mjs')).toContain('OK');
      const out = JSON.parse(run('schedule.mjs'));
      expect(out.days).toHaveLength(14);
      expect(out.waitingForOk).toEqual({ add: ['2099-01-01 18:00–19:00 Push day'], move: [], remove: ['2099-01-01 18:00–19:00 Push day'] });
      for (const path of ['plans/schedule.json', 'external/calendar/next-14-days.json']) rmSync(join(dir, path));
      expect(JSON.parse(run('schedule.mjs')).waitingForOk).toEqual({ add: [], move: [], remove: [] });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
