import 'fake-indexeddb/auto';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { beforeEach, describe, expect, it } from 'vitest';
import { ago, daysUntil, localDate, localIso } from '../src/core/dates.ts';
import { openDb, type Db, type LogEntry } from '../src/core/db.ts';
import { GitHub, parseRepo } from '../src/core/github.ts';
import { ulid } from '../src/core/ids.ts';
import { logPath, pull, push, saveLog, setUpRepo, wanted } from '../src/core/sync.ts';
import { MockGitHub } from './mock-github.ts';

let server: MockGitHub, gh: GitHub, db: Db;
let n = 0;
const entry = (text = 'hi'): LogEntry => ({ schemaVersion: 1, id: ulid(), type: 'inbox', loggedAt: '2030-01-15T18:30:00-05:00', date: '2030-01-15', text });
const client = (token = 'test-token') => new GitHub({ owner: 'someone', repo: 'hudfit-data', token }, server.fetch);

beforeEach(async () => {
  server = new MockGitHub();
  gh = client();
  db = await openDb(`test-${n++}`);
});

describe('IDs and dates', () => {
  it('makes unique IDs that sort by time', () => {
    expect(ulid()).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
    expect(ulid(1000) < ulid(2000)).toBe(true);
    expect(new Set(Array.from({ length: 1000 }, () => ulid())).size).toBe(1000);
  });
  it('uses local time, not UTC', () => {
    expect(localDate(new Date(2030, 0, 5, 23, 59))).toBe('2030-01-05');
    const d = new Date('2030-01-15T23:30:00Z');
    expect(localIso(d, -300)).toBe('2030-01-15T18:30:00-05:00');
    expect(localIso(d, 330)).toBe('2030-01-16T05:00:00+05:30');
  });
  it('describes times and counts days', () => {
    const now = Date.parse('2030-01-15T12:00:00Z');
    expect(ago('2030-01-15T11:59:45Z', now)).toBe('just now');
    expect(ago('2030-01-15T11:10:00Z', now)).toBe('50 min ago');
    expect(ago('2030-01-14T11:00:00Z', now)).toBe('yesterday');
    expect(daysUntil('2030-03-01', '2030-02-27')).toBe(2);
    expect(daysUntil('2030-01-01', '2030-01-02')).toBe(-1);
  });
});

describe('repo names', () => {
  it('accepts names and links', () => {
    const want = { owner: 'some-one', repo: 'hudfit-data' };
    for (const s of ['some-one/hudfit-data', ' some-one/hudfit-data ', 'https://github.com/some-one/hudfit-data', 'github.com/some-one/hudfit-data.git', 'https://github.com/some-one/hudfit-data/tree/main?x=1']) expect(parseRepo(s)).toEqual(want);
    for (const s of ['', 'hudfit-data', 'a/b c', '/x']) expect(parseRepo(s)).toBeNull();
  });
});

describe('first-time setup', () => {
  it('sets up a completely empty repo and reads it back', async () => {
    const steps: string[] = [];
    await setUpRepo(db, gh, kit, template, (s) => steps.push(s));
    expect(steps).toEqual(['token', 'private', 'write', 'read']);
    const files = server.files();
    for (const path of ['goals.json', 'logs/inbox/.gitkeep', 'CLAUDE.md', '.claude/commands/sync.md', '.hudfit/validate.mjs', '.hudfit/kit.json']) expect(files).toHaveProperty([path]);
    expect(await db.get('files', 'goals.json')).toBeTruthy();
  });
  it('never replaces existing data, but does update sync files', async () => {
    server.write({ 'goals.json': 'MINE', 'README.md': 'MINE', 'CLAUDE.md': 'old', '.hudfit/kit.json': 'old' });
    await setUpRepo(db, gh, kit, template);
    expect(server.files()).toMatchObject({ 'goals.json': 'MINE', 'README.md': 'MINE', 'CLAUDE.md': kit['CLAUDE.md'] });
  });
  it('refuses a public repo without writing anything', async () => {
    server.isPrivate = false;
    await expect(setUpRepo(db, gh, kit, template)).rejects.toThrow(/public/);
    expect(server.head).toBeNull();
  });
  it('explains a bad token', async () => {
    await expect(setUpRepo(db, client('wrong'), kit, template)).rejects.toMatchObject({ kind: 'token' });
  });
});

describe('uploading and downloading', () => {
  beforeEach(() => server.write({ 'README.md': 'x' }));

  it('uploads several logs as one commit and empties the outbox', async () => {
    const a = entry('one'), b = entry('two');
    await saveLog(db, 'inbox', a);
    await saveLog(db, 'inbox', b);
    const before = server.commits.size;
    await push(db, gh);
    expect(server.commits.size).toBe(before + 1);
    expect(JSON.parse(server.files()[logPath('inbox', a)])).toEqual(a);
    expect(await db.count('outbox')).toBe(0);
    expect(await db.count('logs')).toBe(2);
  });
  it('keeps logs when offline and uploads them later', async () => {
    await saveLog(db, 'inbox', entry());
    server.offline = true;
    await expect(push(db, gh)).rejects.toMatchObject({ kind: 'offline' });
    expect(await db.count('outbox')).toBe(1);
    server.offline = false;
    await push(db, gh);
    expect(await db.count('outbox')).toBe(0);
  });
  it("doesn't lose Claude's changes when both save at once", async () => {
    const e = entry();
    await saveLog(db, 'inbox', e);
    server.beforeRefUpdate = () => server.write({ 'coach/streaks.json': 'from Claude' });
    await push(db, gh);
    expect(server.files()).toHaveProperty(['coach/streaks.json'], 'from Claude');
    expect(server.files()).toHaveProperty([logPath('inbox', e)]);
  });
  it("doesn't save twice if an upload is repeated", async () => {
    const e = entry();
    await saveLog(db, 'inbox', e);
    await push(db, gh);
    const count = server.commits.size;
    await saveLog(db, 'inbox', e);
    await push(db, gh);
    expect(server.commits.size).toBe(count);
    expect(await db.count('outbox')).toBe(0);
  });
  it('keeps something saved while an upload is running', async () => {
    await saveLog(db, 'inbox', entry('first'));
    let saving: Promise<void> | undefined;
    server.beforeRefUpdate = () => { saving = saveLog(db, 'inbox', entry('second')); };
    await push(db, gh);
    await saving;
    expect(await db.count('outbox')).toBe(1);
  });
  it('downloads changes and deletions, with accents and emoji intact', async () => {
    server.write({ 'plans/schedule.json': 'café 💪', 'goals.json': 'a', 'logs/weighins/2030-01/x.json': 'skip' });
    expect(await pull(db, gh)).toBe(true);
    expect((await db.get('files', 'plans/schedule.json'))?.text).toBe('café 💪');
    expect(await db.get('files', 'logs/weighins/2030-01/x.json')).toBeUndefined();
    expect(await pull(db, gh)).toBe(false);
    server.write({ 'plans/schedule.json': null, 'goals.json': 'b' });
    await pull(db, gh);
    expect(await db.get('files', 'plans/schedule.json')).toBeUndefined();
    expect((await db.get('files', 'goals.json'))?.text).toBe('b');
  });
  it('keeps old data if a download fails partway', async () => {
    server.write({ 'goals.json': 'old' });
    await pull(db, gh);
    server.write({ 'goals.json': 'new' });
    const failing = new GitHub({ owner: 'o', repo: 'hudfit-data', token: 'test-token' }, async (u, i) => {
      if (String(u).includes('/blobs/')) throw new TypeError('Load failed');
      return server.fetch(u, i);
    });
    await expect(pull(db, failing)).rejects.toMatchObject({ kind: 'offline' });
    expect((await db.get('files', 'goals.json'))?.text).toBe('old');
    await pull(db, gh);
    expect((await db.get('files', 'goals.json'))?.text).toBe('new');
  });
  it('only downloads what the app needs', () => {
    for (const p of ['goals.json', 'coach/notes/2030-01/a.json', 'profile/about-me.md', 'logs/inbox/2030-01/a.json', 'logs/meals/2030-01/a.json', 'processed/meals/a.json', '.hudfit/kit.json']) expect(wanted(p)).toBe(true);
    for (const p of ['logs/weighins/2030-01/a.json', '.hudfit/validate.mjs', '.claude/commands/sync.md', 'CLAUDE.md', 'README.md', 'logs/media/a.jpg', 'processed/workouts/a.json', 'coach/notes/.gitkeep']) expect(wanted(p)).toBe(false);
  });
});
