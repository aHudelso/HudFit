// Checks the schemas, the starter files, and the validator that Claude runs in a data repo.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import kit from 'virtual:kit';
import template from 'virtual:data-template';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sampleData } from '../src/core/sample.ts';

const ajv = new Ajv({ strict: false });
addFormats(ajv);
const schemas = readdirSync('schemas').filter((f) => f.endsWith('.schema.json')).map((f) => JSON.parse(readFileSync(`schemas/${f}`, 'utf8')));
ajv.addSchema(schemas);

describe('schemas', () => {
  for (const s of schemas.filter((s) => s.examples)) {
    it(`${s.title}: example is valid, and misspellings are caught`, () => {
      const validate = ajv.getSchema(s.$id)!;
      for (const example of s.examples) {
        expect(validate(example), JSON.stringify(validate.errors)).toBe(true);
        expect(validate({ ...example, mispelled: 1 })).toBe(false);
      }
    });
  }
});

describe('validator', () => {
  let dir: string;
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const run = (...args: string[]) => {
    try {
      return { code: 0, out: execFileSync(process.execPath, [join(dir, '.hudfit/validate.mjs'), ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) {
      const err = e as { status: number; stdout: string; stderr: string };
      return { code: err.status, out: err.stdout + err.stderr };
    }
  };
  const git = (...args: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'pipe' });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hudfit-'));
    for (const [p, t] of Object.entries({ ...template, ...kit })) put(p, t);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('passes a freshly set-up data repo', () => {
    expect(run()).toMatchObject({ code: 0, out: expect.stringContaining('OK') });
  });
  it('passes the preview\'s sample data, with no warnings', () => {
    for (const [p, t] of Object.entries(sampleData(new Date(), 'America/New_York', 'test'))) put(p, t);
    const { code, out } = run();
    expect(out).not.toMatch(/warn/i);
    expect(code, out).toBe(0);
  });
  it('prints usable IDs', () => {
    expect(run('--ulid').out.trim()).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  });
  it("prints the session's name, dated in the user's timezone", () => {
    const day = (timeZone?: string) => new Intl.DateTimeFormat('en-US', { timeZone, month: '2-digit', day: '2-digit', year: '2-digit' }).format(new Date());
    put('settings.json', JSON.stringify({ schemaVersion: 1, timezone: 'Pacific/Kiritimati' }));
    expect(run('--session-name', 'Food', 'sync').out.trim()).toBe(`HudFit: ${day('Pacific/Kiritimati')} - Food sync`);
    expect(day('Pacific/Kiritimati')).toMatch(/^\d\d\/\d\d\/\d\d$/);
    put('settings.json', JSON.stringify({ schemaVersion: 1, timezone: 'Not/AZone' }));
    expect(run('--session-name', 'Sync').out.trim()).toBe(`HudFit: ${day()} - Sync`);
  });
  it('catches bad files from Claude', () => {
    put('coach/streaks.json', '{"schemaVersion":1,"streaks":[],"oops":1}');
    put('coach/notes/2030-01/a.json', '{broken');
    put('coach/wrong-name.json', '{}');
    const { code, out } = run();
    expect(code).toBe(1);
    expect(out).toMatch(/streaks\.json.*oops/);
    expect(out).toMatch(/a\.json: not valid JSON/);
    expect(out).toMatch(/wrong-name\.json: no schema/);
  });
  it('accepts the nutrition overview and inbox replies between syncs', () => {
    put('coach/nutrition-overview.json', '{"schemaVersion":1,"updatedAt":"2030-01-15T20:00:00Z","text":"A good week."}');
    put('sync-state.json', '{"schemaVersion":1,"runs":{"inbox":{"lastRunAt":"2030-01-15T20:00:00Z","ok":true},"garmin":{"lastRunAt":"2030-01-15T13:00:00Z","ok":false,"message":"Garmin was unreachable"}},"handledLogs":{"inbox":["01J00000000000000000000001"]}}');
    expect(run()).toMatchObject({ code: 0 });
    put('coach/nutrition-overview.json', '{"schemaVersion":1,"updatedAt":"2030-01-15T20:00:00Z","text":""}');
    expect(run().code).toBe(1);
  });
  it("only warns about the phone's files", () => {
    put('logs/inbox/2030-01/x.json', '{}');
    expect(run()).toMatchObject({ code: 0, out: expect.stringContaining('WARNING') });
  });
  it("stops Claude from changing the phone's files", () => {
    put('.gitignore', '');
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'start');
    expect(run().code).toBe(0);
    put('goals.json', '{"schemaVersion":1,"phase":"cutting","goals":[]}');
    expect(run()).toMatchObject({ code: 1, out: expect.stringContaining('goals.json: belongs to the phone') });
  });
});
