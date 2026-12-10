import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { beforeEach, describe, expect, it } from 'vitest';
import { localIso } from '../src/core/dates.ts';
import { openDb, type Db } from '../src/core/db.ts';
import { GitHub } from '../src/core/github.ts';
import { moveGoal, readGoals, saveGoal, setPhase, setStatus, type Goal, type GoalsFile } from '../src/core/goals.ts';
import { ulid } from '../src/core/ids.ts';
import { logPath, pull, push, saveFile } from '../src/core/sync.ts';
import { questionnaire, toUpdates } from '../src/modules/goals/questionnaire.ts';
import { MockGitHub } from './mock-github.ts';

const ajv = new Ajv({ strict: false });
addFormats(ajv);
const schema = (n: string) => JSON.parse(readFileSync(`schemas/${n}.schema.json`, 'utf8'));
ajv.addSchema(schema('common'));
const valid = (name: string, data: unknown) => {
  const v = ajv.getSchema(`https://hudfit.invalid/schemas/${name}.schema.json`) ?? ajv.compile(schema(name));
  expect(v(data), JSON.stringify(v.errors)).toBe(true);
};

const goal = (title: string): Goal => ({ id: ulid(), title, type: 'strength', status: 'active', createdAt: localIso() });
const titles = (f: GoalsFile) => f.goals.map((g) => g.title).join('');
const abc = () => ['A', 'B', 'C'].reduce((f, t) => saveGoal(f, goal(t)), readGoals(undefined));

describe('goals', () => {
  it('handles a missing or broken file', () => {
    for (const t of [undefined, '', '{oops', '[]', '{}']) expect(readGoals(t).goals).toEqual([]);
  });
  it('leaves out blank fields, so the file stays valid', () => {
    const f = saveGoal(abc(), { ...goal(' D '), target: '', targetDate: '', why: '  ' });
    expect(f.goals[3]).not.toHaveProperty('target');
    expect(f.goals[3].title).toBe('D');
    valid('goals', setPhase(f, 'cutting', '2030-01-01'));
  });
  it('edits in place', () => {
    const f = abc();
    expect(titles(saveGoal(f, { ...f.goals[1], title: 'X' }))).toBe('AXC');
  });
  it('reorders', () => {
    const f = abc(), [a, , c] = f.goals;
    expect(titles(moveGoal(f, a.id, 2))).toBe('BCA');
    expect(titles(moveGoal(f, c.id, 0))).toBe('CAB');
    expect(titles(moveGoal(f, a.id, 99))).toBe('BCA');
    expect(titles(moveGoal(f, 'nope', 0))).toBe('ABC');
  });
  it('keeps past goals out of the order, without losing them', () => {
    const f = setStatus(abc(), abc().goals[0].id, 'archived');
    expect(f.goals).toHaveLength(3);
    const g = abc();
    const archived = setStatus(g, g.goals[0].id, 'archived');
    expect(titles(moveGoal(archived, g.goals[2].id, 0))).toBe('CBA');
  });
  it('only resets the phase date when the phase changes', () => {
    const f = setPhase(abc(), 'bulking', '2030-01-01');
    expect(setPhase(f, 'bulking', '2030-02-02').phaseSince).toBe('2030-01-01');
    expect(setPhase(f, 'cutting', '2030-02-02').phaseSince).toBe('2030-02-02');
  });
});

describe('questionnaire', () => {
  it('makes one update per answered section', () => {
    const u = toUpdates({ gym: 'Big gym', experience: ' 2 years ', medications: '   ', sex: undefined });
    expect(u).toHaveLength(1);
    expect(u[0].topic).toBe('Training');
    expect(u[0].text).toContain('2 years\n');
    valid('log-update', { schemaVersion: 1, id: ulid(), type: 'update', loggedAt: localIso(), date: '2030-01-15', text: u[0].text, topic: u[0].topic, source: 'questionnaire' });
    valid('log-weighin', { schemaVersion: 1, id: ulid(), type: 'weighin', loggedAt: localIso(), date: '2030-01-15', weightLb: 150.5, note: 'From the questionnaire' });
  });
  it('gives every field its own ID', () => {
    const ids = questionnaire.flatMap((s) => s.fields.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('saves to the folders the schemas expect', () => {
    const e = { id: 'X', date: '2030-01-15' };
    expect(logPath('update', e)).toBe('logs/updates/2030-01/X.json');
    expect(logPath('weighin', e)).toBe('logs/weighins/2030-01/X.json');
  });
});

describe('saving goals.json', () => {
  let server: MockGitHub, gh: GitHub, db: Db;
  let n = 0;
  beforeEach(async () => {
    server = new MockGitHub();
    server.write({ 'goals.json': 'old', 'README.md': 'x' });
    gh = new GitHub({ owner: 'o', repo: 'hudfit-data', token: 'test-token' }, server.fetch);
    db = await openDb(`goals-${n++}`);
    await pull(db, gh);
  });
  const local = async () => (await db.get('files', 'goals.json'))?.text;

  it('uploads the latest version', async () => {
    await saveFile(db, 'goals.json', 'one');
    await saveFile(db, 'goals.json', 'two');
    expect(await db.count('outbox')).toBe(1);
    await pull(db, gh, await push(db, gh));
    expect(server.files()['goals.json']).toBe('two');
    expect(await local()).toBe('two');
  });
  it("isn't overwritten by an older download", async () => {
    await saveFile(db, 'goals.json', 'mine');
    server.write({ 'coach/streaks.json': '{}' });
    await pull(db, gh);
    expect(await local()).toBe('mine');
    server.write({ 'goals.json': null });
    await pull(db, gh);
    expect(await local()).toBe('mine');
  });
  it('keeps a change made during an upload', async () => {
    await saveFile(db, 'goals.json', 'first');
    let saving: Promise<void> | undefined;
    server.beforeRefUpdate = () => { saving = saveFile(db, 'goals.json', 'second'); };
    const commit = await push(db, gh);
    await saving;
    await pull(db, gh, commit);
    expect(await local()).toBe('second');
    await pull(db, gh, await push(db, gh));
    expect(server.files()['goals.json']).toBe('second');
    expect(await local()).toBe('second');
  });
});
