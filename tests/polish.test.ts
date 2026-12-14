// Streaks, the data export, and tap-to-explain. All data here is made up.
import 'fake-indexeddb/auto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDb } from '../src/core/db.ts';
import { collectData } from '../src/core/export.ts';
import { GitHub } from '../src/core/github.ts';
import { jargonTerms, readGlossary, splitJargon } from '../src/core/glossary.ts';
import type { MealView } from '../src/core/nutrition.ts';
import { countStreak, monday, streaks, type StreakData } from '../src/core/streaks.ts';
import { pull, saveLog } from '../src/core/sync.ts';
import { zip } from '../src/core/zip.ts';
import { MockGitHub } from './mock-github.ts';

const TODAY = '2030-01-16'; // a Wednesday
const run = (d: Partial<StreakData>, today = TODAY) => streaks({ training: new Set(), perWeek: 2, meals: [], proteinTarget: 150, sleep: new Map(), ...d }, today);

describe('streaks', () => {
  it('count what came in a row', () => {
    expect(countStreak([])).toEqual({ current: 0, best: 0 });
    expect(countStreak(['hit', 'hit', 'hit', 'miss', 'hit'])).toEqual({ current: 1, best: 3 });
    expect(countStreak(['hit', 'hit', 'miss'])).toEqual({ current: 0, best: 2 });
    expect(countStreak(['hit', 'skip', 'skip', 'hit'])).toEqual({ current: 2, best: 2 });
    expect(countStreak(['hit', 'skip', 'skip', 'skip', 'hit'])).toEqual({ current: 1, best: 1 });
  });
  it('are nothing until there is something to count', () => {
    expect(run({})).toEqual({ workouts: null, protein: null, sleep: null });
  });

  it('of workouts go by the week, starting on Monday', () => {
    expect(['2030-01-14', TODAY, '2030-01-20'].map(monday)).toEqual(['2030-01-14', '2030-01-14', '2030-01-14']);
    const past = ['2029-12-31', '2030-01-02', '2030-01-07', '2030-01-13'];
    const training = (...more: string[]) => run({ training: new Set([...past, ...more]) }).workouts;
    expect(training()).toEqual({ current: 2, best: 2, thisWeek: 0, perWeek: 2 }); // this week isn't over
    expect(training('2030-01-14')).toMatchObject({ current: 2, thisWeek: 1 });
    expect(training('2030-01-14', TODAY)).toMatchObject({ current: 3, best: 3, thisWeek: 2 });
    expect(run({ training: new Set(past) }, '2030-01-21').workouts).toMatchObject({ current: 0, best: 2 }); // a whole week missed
  });

  const meal = (date: string, proteinG: number | null, status = 'eaten') => ({ meal: { date, status }, items: [], macros: proteinG === null ? null : { kcal: 500, proteinG, carbsG: 0, fatG: 0 }, from: proteinG === null ? 'pending' : 'known' }) as unknown as MealView;
  it('of protein go by the day, and wait for meals that are not counted yet', () => {
    const protein = (...meals: MealView[]) => run({ meals }).protein;
    expect(protein(meal('2030-01-14', 140), meal('2030-01-15', 80), meal('2030-01-15', 80))).toEqual({ current: 2, best: 2 });
    expect(protein(meal('2030-01-14', 140), meal('2030-01-15', 80))).toEqual({ current: 0, best: 1 });
    expect(protein(meal('2030-01-13', 140), meal('2030-01-15', 140))).toEqual({ current: 1, best: 1 }); // a day with nothing logged
    expect(protein(meal('2030-01-14', 140), meal('2030-01-15', null), meal(TODAY, 140))).toEqual({ current: 2, best: 2 });
    expect(protein(meal('2030-01-15', 140), meal(TODAY, 140, 'planned'))).toEqual({ current: 1, best: 1 });
    expect(run({ meals: [meal(TODAY, 140)], proteinTarget: null }).protein).toBeNull();
  });
  it('of sleep go by the night, and forgive a night with no data', () => {
    const sleep = (...nights: [string, number, number?][]) => run({ sleep: new Map(nights.map(([d, score, minutes]) => [d, { score, minutes }])) }).sleep;
    expect(sleep(['2030-01-14', 80], ['2030-01-15', 92])).toEqual({ current: 2, best: 2 });
    expect(sleep(['2030-01-13', 85], ['2030-01-15', 85])).toEqual({ current: 2, best: 2 });
    expect(sleep(['2030-01-14', 85], ['2030-01-15', 79, 470])).toEqual({ current: 0, best: 1 });
    expect(sleep(['2030-01-01', 85])).toEqual({ current: 0, best: 1 });
  });

  it('of sleep count a long night with a low score, and check-in hours', () => {
    const night = (n: { score?: number; minutes?: number }) => run({ sleep: new Map([['2030-01-15', n]]) }).sleep;
    expect(night({ score: 60, minutes: 481 })).toEqual({ current: 1, best: 1 });
    expect(night({ score: 60, minutes: 480 })).toEqual({ current: 0, best: 0 });
    expect(night({ minutes: 510 })).toEqual({ current: 1, best: 1 });
    expect(night({ minutes: 450 })).toEqual({ current: 0, best: 0 });
  });
});

describe('the export', () => {
  it('is a ZIP file other programs can open', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    try {
      const files = new Map([['goals.json', new TextEncoder().encode('{"a":"héllo"}')], ['logs/a/empty.json', new Uint8Array()], ['logs/photo.jpg', Uint8Array.from({ length: 5000 }, (_, i) => i % 256)]]);
      writeFileSync(join(dir, 'x.zip'), zip(files));
      // Windows and Linux both come with tar, but only some versions read ZIP files. Python always does.
      const script = 'import sys,zipfile,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad":z.testzip(),"files":{n:[len(z.read(n)),z.read(n)[:13].decode("latin-1")] for n in z.namelist()}}))';
      let out: string;
      try {
        out = execFileSync('python', ['-I', '-c', script, join(dir, 'x.zip')], { encoding: 'utf8' });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return; // no Python on this computer
        throw e;
      }
      const result = JSON.parse(out);
      expect(result.bad).toBeNull();
      expect(Object.fromEntries(Object.entries(result.files).map(([k, v]) => [k, (v as [number])[0]]))).toEqual({ 'goals.json': 14, 'logs/a/empty.json': 0, 'logs/photo.jpg': 5000 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('stores names and contents where the format says', () => {
    const bytes = zip(new Map([['a.txt', new TextEncoder().encode('hello')]]));
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(14, true)).toBe(0x3610a686); // the known CRC-32 of "hello"
    expect(new TextDecoder().decode(bytes.slice(30, 40))).toBe('a.txthello');
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint32(bytes.length - 6, true)).toBe(40); // where the list of files starts
  });

  const start = async (name: string) => {
    const mock = new MockGitHub();
    mock.write({ 'goals.json': '{}', 'CLAUDE.md': 'x', 'README.md': 'x', '.hudfit/kit.json': '{}', '.claude/commands/sync.md': 'x', 'logs/meals/.gitkeep': '', 'logs/weighins/2030-01/A.json': '{"lb":1}', 'plans/schedule.json': '{"old":true}' });
    const db = await openDb(name);
    const gh = new GitHub({ owner: 'you', repo: 'hudfit-data', token: 'test-token' }, mock.fetch as typeof fetch);
    await pull(db, gh);
    return { mock, db, gh };
  };
  const entry = (id: string) => ({ schemaVersion: 1 as const, id, type: 'weighin', loggedAt: '2030-01-16T08:00:00Z', date: TODAY, weightLb: 2 });
  it("has all the user's data, including what hasn't uploaded, but not Claude's instructions", async () => {
    const { db, gh } = await start('export-1');
    await saveLog(db, 'weighin', entry('B'));
    const { files, complete } = await collectData(db, gh);
    expect(complete).toBe(true);
    expect([...files.keys()]).toEqual(['goals.json', 'logs/weighins/2030-01/A.json', 'logs/weighins/2030-01/B.json', 'plans/schedule.json']);
    expect(new TextDecoder().decode(files.get('logs/weighins/2030-01/A.json'))).toBe('{"lb":1}');
  });
  it('still works offline, with what is on the phone', async () => {
    const { mock, db, gh } = await start('export-2');
    await saveLog(db, 'weighin', entry('B'));
    mock.offline = true;
    const { files, complete } = await collectData(db, gh);
    expect(complete).toBe(false);
    expect([...files.keys()]).toEqual(['goals.json', 'logs/weighins/2030-01/A.json', 'logs/weighins/2030-01/B.json', 'plans/schedule.json']);
  });
  it('never includes the token', async () => {
    const { db, gh } = await start('export-3');
    await db.put('kv', { owner: 'you', repo: 'hudfit-data', token: 'test-token', tokenExpires: null }, 'connection');
    const { files } = await collectData(db, gh);
    expect([...files.values()].map((b) => new TextDecoder().decode(b)).join()).not.toContain('test-token');
  });
});

describe('setup guide', () => {
  const guide = readFileSync('docs/setup-guide.md', 'utf8');
  it('links to a private repo and a token that can only change files', () => {
    const links = [...guide.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => new URL(m[1]));
    const repo = links.find((l) => l.pathname === '/new')!;
    expect(Object.fromEntries(repo.searchParams)).toEqual({ name: 'hudfit-data', visibility: 'private' });
    const token = links.find((l) => l.pathname.endsWith('/personal-access-tokens/new'))!;
    expect(Object.fromEntries(token.searchParams)).toEqual({ name: 'HudFit phone', expires_in: '365', contents: 'write' });
  });
  it('links to parts of the full instructions that exist', () => {
    const headings = [...readFileSync('setup_instructions.md', 'utf8').matchAll(/^#+ (.+?)\r?$/gm)].map((m) => m[1].toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s/g, '-'));
    const anchors = [...guide.matchAll(/\(\.\.\/setup_instructions\.md#([^)]+)\)/g)].map((m) => m[1]);
    expect(anchors).toHaveLength(2);
    for (const a of anchors) expect(headings).toContain(a);
  });
  it('names sync files that the app really installs', () => {
    for (const f of ['CLAUDE.md', '.claude/commands/sync.md']) {
      expect(guide).toContain(f);
      expect(existsSync(join('kit', f)), f).toBe(true);
    }
  });
});

describe('tap-to-explain', () => {
  const glossary = readGlossary(readFileSync('docs/help.md', 'utf8'));
  it('gets its meanings from Help', () => {
    expect(glossary.get('rpe')?.text).toMatch(/^Rate of Perceived Exertion/);
    expect(glossary.get('db')).toEqual({ term: 'DB / BB', text: 'Dumbbell / barbell.' });
    for (const { text } of glossary.values()) expect(text).not.toMatch(/[*`|]/);
  });
  it('explains every term the app uses', () => {
    const svelte = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.svelte')).map((f) => readFileSync(join('src', f), 'utf8')).join('\n');
    const used = [...svelte.matchAll(/<Term term="([^"]+)"/g), ...svelte.matchAll(/\bterm: (?:[^',]*\? )?'([^']+)'/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(10);
    for (const term of [...used, ...jargonTerms]) expect(glossary.has(term.toLowerCase()), term).toBe(true);
  });
  it("finds jargon in Claude's messages, once each", () => {
    const parts = splitJargon('Your HRV is low. Keep RPE under 7, because HRV and RPE matter.');
    expect(parts.filter((p) => p.term).map((p) => p.term)).toEqual(['hrv', 'rpe']);
    expect(parts.map((p) => p.text).join('')).toBe('Your HRV is low. Keep RPE under 7, because HRV and RPE matter.');
    expect(splitJargon('Time to deload.')[1]).toEqual({ text: 'deload', term: 'deload' });
    expect(splitJargon('The harpers')).toEqual([{ text: 'The harpers' }]);
    expect(splitJargon('')).toEqual([]);
  });
});
