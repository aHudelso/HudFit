// Turns inbox messages and Claude's replies into conversations.
import type { LogEntry } from './db.ts';
import { current } from './workout.ts';

export interface InboxMessage extends LogEntry {
  text: string; tag?: string;
  /** The first message of the conversation this one belongs to. */
  replyTo?: string;
  replaces?: string;
  /** Who it's for. Older messages have none. */
  to?: 'coach' | 'app';
  /** For the coach: the screen it was written on. */
  from?: string;
  sessionId?: string;
  /** Paths of attached photos, in logs/media/. */
  photos?: string[];
}
/** Claude's answer to one message, from coach/inbox-status.json. */
export interface InboxStatus {
  inboxId: string; status: string; reply?: string; updatedAt?: string;
  /** Set by /inbox when something waits for the next full sync. */
  nextSync?: string;
  /** The reply asks the user something. */
  needsInput?: boolean;
}
export interface ThreadMessage {
  message: InboxMessage;
  reply?: string;
  /** Claude has answered this, or something after it, so it can't be changed. */
  locked: boolean;
}
export interface Thread {
  id: string; tag?: string; status?: string; messages: ThreadMessage[];
  /** From the first message: for the coach, or app feedback. Older conversations have none. */
  to?: 'coach' | 'app'; from?: string;
  /** Claude answered, and will do the rest at the next full sync. */
  followUp?: boolean;
  /** Claude's latest reply asks the user something, and they haven't answered yet. */
  needsInput?: boolean;
}

/** Whether a thread has a message Claude hasn't answered yet. */
export const waiting = (t: Thread) => t.messages.some((m, i) => !m.reply && !m.locked && (i > 0 || !t.status));

const time = (iso: string | undefined) => Date.parse(iso ?? '') || 0;

/** Every conversation, the one with the newest message first. `entries` includes corrected and deleted ones. */
export function inboxThreads(entries: LogEntry[], statuses: InboxStatus[]): Thread[] {
  const byId = new Map(entries.map((e) => [e.id, e as InboxMessage]));
  const live = (current(entries) as InboxMessage[]).filter((m) => typeof m.text === 'string');
  const status = new Map((Array.isArray(statuses) ? statuses : []).map((s) => [s?.inboxId, s]));

  // An edited message has a new ID, so remember the old ones too.
  const versions = new Map<string, string[]>();
  const newest = new Map<string, string>();
  for (const m of live) {
    const ids: string[] = [];
    for (let id: string | undefined = m.id; id && !ids.includes(id); id = byId.get(id)?.replaces) ids.push(id);
    versions.set(m.id, ids);
    for (const id of ids) newest.set(id, m.id);
  }
  const rootOf = (m: InboxMessage): string => {
    const seen = new Set<string>();
    for (let at = m; ; ) {
      seen.add(at.id);
      const up = at.replyTo && newest.get(at.replyTo);
      if (!up || seen.has(up)) return at.id;
      at = byId.get(up)!;
    }
  };

  const groups = new Map<string, InboxMessage[]>();
  for (const m of live) groups.set(rootOf(m), [...(groups.get(rootOf(m)) ?? []), m]);

  return [...groups].map(([id, messages]): Thread => {
    messages.sort((a, b) => (a.id === id ? -1 : b.id === id ? 1 : time(a.loggedAt) - time(b.loggedAt) || (a.id < b.id ? -1 : 1)));
    const found = messages.map((m) => versions.get(m.id)!.map((v) => status.get(v)).find((s) => s));
    const lastReply = found.findLastIndex((s) => s?.reply);
    const latest = found.filter((s) => s !== undefined).sort((a, b) => time(b.updatedAt) - time(a.updatedAt))[0];
    const followUp = found.some((s) => s?.nextSync);
    const needsInput = lastReply >= 0 && lastReply === messages.length - 1 && found[lastReply]?.needsInput === true;
    return {
      id, tag: byId.get(id)!.tag, status: latest?.status, ...(byId.get(id)!.to ? { to: byId.get(id)!.to } : {}), ...(byId.get(id)!.from ? { from: byId.get(id)!.from } : {}), ...(followUp ? { followUp } : {}), ...(needsInput ? { needsInput } : {}),
      messages: messages.map((message, i) => ({ message, reply: found[i]?.reply, locked: i <= lastReply })),
    };
  }).sort((a, b) => time(b.messages.at(-1)!.message.loggedAt) - time(a.messages.at(-1)!.message.loggedAt) || (a.id < b.id ? 1 : -1));
}

/** Coach conversations, and the rest: app feedback, plus older messages that weren't marked either way. */
export const forCoach = (t: Thread) => t.to === 'coach';
