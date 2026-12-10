// The week: calendar events and HudFit's own blocks, by day. The phone uses this to show them,
// and Claude uses it through .hudfit/schedule.mjs to find free time and spot conflicts.
import type { PlanSession } from './workout.ts';

/** An event from the user's calendar. For all-day events, `end` is the day after the last day, as in Google Calendar. */
export interface CalendarEvent { id?: string; title: string; start: string; end: string; allDay: boolean; kind?: string }
export interface Calendar { pulledAt?: string; events: CalendarEvent[] }

/**
 * Something HudFit planned. `proposed` means the user hasn't agreed to it (with a calendarEventId, to a change),
 * `confirmed` means it's on their calendar, and `cancelled` means it still has to come off.
 */
export interface Block { date: string; start?: string; end?: string; title: string; kind: string; status: 'proposed' | 'confirmed' | 'cancelled'; sessionId?: string; calendarEventId?: string }
export interface Trip { from: string; to: string; note?: string }
export interface Schedule { updatedAt?: string; blocks: Block[]; trips?: Trip[] }

interface TimeRange { days: string[]; start: string; end: string; note?: string }
export interface ScheduleFacts { workoutWindows?: TimeRange[]; busy?: TimeRange[]; restDays?: string[]; wakeTime?: string; bedTime?: string }

const DAY = 86_400_000;
const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
const weekday = (date: string) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(Date.parse(date)).getUTCDay()];
const two = (n: number) => String(n).padStart(2, '0');

/** "18:30" as minutes after midnight. */
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (n: number) => `${two(Math.floor(n / 60))}:${two(n % 60)}`;

/** The date and minute of the day it is, somewhere. Without a time zone, wherever this device is. */
function local(iso: string, timeZone?: string): { date: string; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minute: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** The part of an event that falls on a day, or null if none of it does. */
export function partOn(e: CalendarEvent, date: string, timeZone?: string): { start: number; end: number } | null {
  if (e.allDay) {
    const [from, to] = [e.start.slice(0, 10), e.end.slice(0, 10)];
    return from <= date && (date < to || date === from) ? { start: 0, end: 1440 } : null;
  }
  if (Number.isNaN(Date.parse(e.start)) || Number.isNaN(Date.parse(e.end))) return null;
  const [from, to] = [local(e.start, timeZone), local(e.end, timeZone)];
  if (from.date > date || to.date < date) return null;
  const part = { start: from.date < date ? 0 : from.minute, end: to.date > date ? 1440 : to.minute };
  return part.end > part.start || from.date === to.date ? part : null;
}

/** The trip the user is on that day, if any. */
export function tripOn(date: string, schedule: Schedule, calendar: Calendar, timeZone?: string): Trip | null {
  const trip = (schedule.trips ?? []).find((t) => t.from <= date && date <= t.to);
  if (trip) return trip;
  const event = calendar.events.find((e) => e.kind === 'travel' && partOn(e, date, timeZone));
  return event ? { from: date, to: date, note: event.title } : null;
}

export interface Item { title: string; kind: string; start?: string; end?: string; allDay?: boolean; block?: Block }

/** Everything on a day, in order: all-day events, then blocks with no set time, then the rest by time. */
export function itemsOn(date: string, schedule: Schedule, calendar: Calendar, timeZone?: string): Item[] {
  const blocks = schedule.blocks.filter((b) => b.date === date && b.status !== 'cancelled');
  const ours = new Set(schedule.blocks.map((b) => b.calendarEventId));
  const events = calendar.events.filter((e) => !(e.id && ours.has(e.id))).flatMap((e): Item[] => {
    const part = partOn(e, date, timeZone);
    if (!part) return [];
    const kind = e.kind ?? 'other';
    return [e.allDay || (part.start === 0 && part.end === 1440) ? { title: e.title, kind, allDay: true } : { title: e.title, kind, start: toTime(part.start), end: toTime(part.end) }];
  });
  const rank = (x: Item) => (x.allDay ? -2 : x.start ? toMinutes(x.start) : -1);
  return [...events, ...blocks.map((b): Item => ({ title: b.title, kind: b.kind, start: b.start, end: b.end, block: b }))].sort((a, b) => rank(a) - rank(b));
}

/** What still has to change on the HudFit calendar, once the user says OK. `now` is a time, such as "18:30". */
export function calendarChanges(schedule: Schedule, today: string, now = '00:00') {
  const ahead = schedule.blocks.filter((b) => b.date >= today);
  // Anything with no set time, or already over, can't go on a calendar.
  const proposed = ahead.filter((b) => b.status === 'proposed' && b.start && b.end && (b.date > today || b.end > now));
  return {
    add: proposed.filter((b) => !b.calendarEventId && b.kind !== 'meal'),
    move: proposed.filter((b) => b.calendarEventId),
    remove: ahead.filter((b) => b.status === 'cancelled' && b.calendarEventId),
  };
}

type Range = { start: number; end: number };
/** What's left of some times after taking others away. Scraps too short to use are dropped. */
export function subtract(ranges: Range[], taken: Range[]): Range[] {
  let left = ranges;
  for (const t of taken) left = left.flatMap((r) => (t.end <= r.start || t.start >= r.end ? [r] : [{ start: r.start, end: t.start }, { start: t.end, end: r.end }]));
  return left.filter((r) => r.end - r.start >= 20);
}

const overlap = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
const rangeText = (r: Range) => `${toTime(r.start)}–${r.end === 1440 ? '24:00' : toTime(r.end)}`;

/** Everything Claude needs to fit the week around the calendar. */
export function scheduleReport(
  { schedule, calendar, facts, sessions, isDone }: { schedule: Schedule; calendar: Calendar; facts: ScheduleFacts; sessions: PlanSession[]; isDone: (s: PlanSession) => boolean },
  today: string, timeZone?: string, now = '00:00',
) {
  // A time like 22:00 to 06:00 runs into the next morning.
  const on = (list: TimeRange[] | undefined, date: string): Range[] => (list ?? []).flatMap((r) => {
    const [start, end] = [toMinutes(r.start), toMinutes(r.end)];
    const tonight = r.days.includes(weekday(date)) ? [{ start, end: end > start ? end : 1440 }] : [];
    return end <= start && r.days.includes(weekday(addDays(date, -1))) ? [...tonight, { start: 0, end }] : tonight;
  });
  const wake = toMinutes(facts.wakeTime ?? '06:00');
  const bed = toMinutes(facts.bedTime ?? '22:00');
  const awake = { start: wake, end: (bed > wake ? bed : 1440) - 60 };
  // Their own HudFit events don't get in the way of planning.
  const others = calendar.events.filter((e) => e.kind !== 'hudfit');
  const timed = (date: string) => others.filter((e) => !e.allDay).flatMap((e) => {
    const part = partOn(e, date, timeZone);
    return part ? [{ title: e.title, kind: e.kind ?? 'other', part }] : [];
  });

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i);
    const trip = tripOn(date, schedule, calendar, timeZone);
    const busy = timed(date);
    const windows = facts.workoutWindows?.length ? on(facts.workoutWindows, date) : [awake];
    const free = subtract(windows, [...busy.map((b) => b.part), ...on(facts.busy, date), ...(i ? [] : [{ start: 0, end: toMinutes(now) }])]);
    const allDay = others.filter((e) => e.allDay && partOn(e, date, timeZone)).map((e) => `${e.title}${e.kind ? ` (${e.kind})` : ''}`);
    return {
      date, weekday: weekday(date),
      ...(trip ? { travel: trip.note ?? true } : {}),
      ...(facts.restDays?.includes(weekday(date)) ? { restDay: true } : {}),
      ...(allDay.length ? { allDay } : {}),
      ...(busy.length ? { events: busy.map((b) => `${rangeText(b.part)} ${b.title} (${b.kind})`) } : {}),
      freeToWorkOut: free.map(rangeText),
    };
  });

  const problems: string[] = [];
  const live = schedule.blocks.filter((b) => b.date >= today && b.status !== 'cancelled');
  for (const b of live) {
    const s = b.sessionId ? sessions.find((x) => x.id === b.sessionId) : undefined;
    if (b.sessionId && !s) problems.push(`"${b.title}" on ${b.date} is in the schedule, but its workout isn't in the plan any more.`);
    if (s && s.date !== b.date) problems.push(`"${b.title}" is scheduled for ${b.date}, but the plan has it on ${s.date}.`);
    if (b.sessionId && s?.kind === 'lift' && tripOn(b.date, schedule, calendar, timeZone)) problems.push(`"${b.title}" on ${b.date} is a gym workout, but the user is traveling.`);
    if (!b.start || !b.end) continue;
    const range = { start: toMinutes(b.start), end: toMinutes(b.end) };
    if (range.end <= range.start) problems.push(`"${b.title}" on ${b.date} ends before it starts.`);
    for (const e of timed(b.date)) if (overlap(range, e.part)) problems.push(`"${b.title}" on ${b.date} (${rangeText(range)}) overlaps "${e.title}" (${rangeText(e.part)}).`);
    for (const o of live) if (o !== b && live.indexOf(o) > live.indexOf(b) && o.date === b.date && o.start && o.end && overlap(range, { start: toMinutes(o.start), end: toMinutes(o.end) })) problems.push(`"${b.title}" and "${o.title}" overlap on ${b.date}.`);
  }
  for (const s of sessions) {
    if ((s.kind !== 'lift' && s.kind !== 'run') || s.date < today || isDone(s)) continue;
    if (!live.some((b) => b.sessionId === s.id)) problems.push(`"${s.title}" on ${s.date} has no time in the schedule (session ${s.id}).`);
  }

  // The user's own changes in Google Calendar win, so point them out.
  const ours = new Map(calendar.events.filter((e) => e.kind === 'hudfit' && e.id).map((e) => [e.id, e]));
  const last = addDays(today, 13);
  const changedByUser = !(Date.parse(calendar.pulledAt ?? '') >= Date.parse(schedule.updatedAt ?? '')) ? [] : schedule.blocks.filter((b) => b.status === 'confirmed' && b.calendarEventId && b.date >= today && b.date <= last).flatMap((b) => {
    const e = ours.get(b.calendarEventId);
    if (!e) return [`They deleted "${b.title}" (${b.date}) from their calendar.`];
    if (e.allDay) return [];
    const [from, to] = [local(e.start, timeZone), local(e.end, timeZone)];
    const same = from.date === b.date && (!b.start || toTime(from.minute) === b.start) && (!b.end || toTime(to.minute) === b.end);
    return same ? [] : [`They moved "${b.title}" to ${from.date}, ${toTime(from.minute)}–${toTime(to.minute)}.`];
  });

  const short = (b: Block) => `${b.date} ${b.start ?? ''}${b.end ? `–${b.end}` : ''} ${b.title}`;
  const changes = calendarChanges(schedule, today, now);
  return {
    today, now, calendarFrom: calendar.pulledAt ?? null, days,
    sessions: sessions.filter((s) => s.date >= today && !isDone(s)).map((s) => ({ id: s.id, date: s.date, title: s.title, minutes: s.minutes ?? s.run?.minutes })),
    problems, changedByUser,
    waitingForOk: { add: changes.add.map(short), move: changes.move.map(short), remove: changes.remove.map(short) },
  };
}
