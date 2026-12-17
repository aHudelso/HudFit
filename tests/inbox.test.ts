// Conversations in the Claude inbox. All made up.
import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../src/core/db.ts';
import { forCoach, inboxThreads, type InboxStatus } from '../src/core/inbox.ts';

const at = (n: number) => `2030-01-15T${String(n).padStart(2, '0')}:00:00-05:00`;
const msg = (id: string, hour: number, more: Record<string, unknown> = {}): LogEntry => ({ schemaVersion: 1, id, type: 'inbox', loggedAt: at(hour), date: '2030-01-15', text: `text ${id}`, ...more });
const said = (inboxId: string, hour: number, status = 'summarized', reply: string | undefined = `reply to ${inboxId}`): InboxStatus => ({ inboxId, status, reply, updatedAt: at(hour) });
/** Each thread, as "id" for what can still be changed and "id!" for what can't. */
const shape = (entries: LogEntry[], statuses: InboxStatus[] = []) => inboxThreads(entries, statuses).map((t) => t.messages.map((m) => m.message.id + (m.locked ? '!' : '') + (m.reply ? `>${m.reply}` : '')).join(' '));

describe('the inbox', () => {
  it('knows which inbox a conversation went to, from its first message', () => {
    const all = [msg('A', 1, { to: 'coach', from: 'workout', sessionId: 'lower-2030-01-17' }), msg('B', 2, { to: 'app', tag: 'idea' }), msg('C', 3), msg('D', 4, { replyTo: 'A', to: 'app' })];
    const threads = inboxThreads(all, []);
    expect(threads.map((t) => [t.id, t.to, t.from])).toEqual([['A', 'coach', 'workout'], ['C', undefined, undefined], ['B', 'app', undefined]]);
    // Older messages with no `to` stay in the app inbox, where they always were.
    expect(threads.filter(forCoach).map((t) => t.id)).toEqual(['A']);
  });
  it('lists messages, newest first, and locks the ones Claude answered', () => {
    expect(shape([msg('A', 1), msg('B', 2)], [said('A', 3)])).toEqual(['B', 'A!>reply to A']);
    expect(shape([])).toEqual([]);
  });
  it('needs input until the user answers a reply that asks something', () => {
    const ask = { ...said('A', 3), needsInput: true };
    expect(inboxThreads([msg('A', 1)], [ask])[0].needsInput).toBe(true);
    expect(inboxThreads([msg('A', 1)], [said('A', 3)])[0].needsInput).toBeUndefined();
    expect(inboxThreads([msg('A', 1), msg('B', 4, { replyTo: 'A' })], [ask])[0].needsInput).toBeUndefined();
    expect(inboxThreads([msg('A', 1), msg('B', 4, { replyTo: 'A' })], [ask, { ...said('B', 5), needsInput: true }])[0].needsInput).toBe(true);
  });
  it('can still change a message Claude has only given a status', () => {
    const [t] = inboxThreads([msg('A', 1)], [{ inboxId: 'A', status: 'new' }]);
    expect(t).toMatchObject({ status: 'new', messages: [{ locked: false }] });
  });
  it('shows the edited version in its old place, and hides deleted ones', () => {
    const edited = [msg('A', 1), msg('B', 2), msg('C', 1, { replaces: 'A', text: 'new' })];
    expect(shape(edited)).toEqual(['B', 'C']);
    expect(shape([...edited, msg('D', 5, { replaces: 'C', deleted: true, text: undefined })])).toEqual(['B']);
  });
  it('shows an answer that was written just before an edit', () => {
    expect(shape([msg('A', 1), msg('B', 1, { replaces: 'A' })], [said('A', 3)])).toEqual(['B!>reply to A']);
  });
  it('keeps replies together, in order', () => {
    const all = [msg('A', 1), msg('B', 4, { replyTo: 'A' }), msg('C', 6, { replyTo: 'A' }), msg('X', 5)];
    expect(shape(all, [said('A', 2)])).toEqual(['A!>reply to A B C', 'X']);
    // Claude answers the latest message, which covers the ones before it.
    expect(shape(all, [said('A', 2), said('C', 7)])).toEqual(['A!>reply to A B! C!>reply to C', 'X']);
  });
  it('keeps an edited reply, and a reply to an edited message, in their thread', () => {
    const all = [msg('A', 1), msg('B', 1, { replaces: 'A' }), msg('C', 4, { replyTo: 'A' }), msg('D', 4, { replaces: 'C', replyTo: 'A' })];
    expect(shape(all, [said('A', 2)])).toEqual(['B!>reply to A D']);
  });
  it("uses the thread's newest status", () => {
    const all = [msg('A', 1), msg('B', 4, { replyTo: 'A' })];
    expect(inboxThreads(all, [said('A', 2), said('B', 5, 'planned')])[0].status).toBe('planned');
    expect(inboxThreads(all, [said('A', 8, 'done'), said('B', 5, 'planned')])[0].status).toBe('done');
  });
  it('survives odd data', () => {
    expect(shape([msg('A', 1, { replyTo: 'A' }), msg('B', 2, { replyTo: 'C' }), msg('C', 3, { replyTo: 'B' }), msg('D', 4, { replyTo: 'gone' })]).length).toBeGreaterThan(1);
    expect(shape([msg('A', 1)], null as unknown as InboxStatus[])).toEqual(['A']);
  });
});
