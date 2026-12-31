// Runs inside a private data repo, as .hudfit/validate.mjs (bundled, no install needed).
//   node .hudfit/validate.mjs           check every data file
//   node .hudfit/validate.mjs --ulid    print a new ID
//   node .hudfit/validate.mjs --session-name Sync    print this session's name, such as "HudFit: 01/15/30 - Sync"
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

if (process.argv.includes('--ulid')) {
  const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let time = '';
  for (let i = 0, t = Date.now(); i < 10; i++, t = Math.floor(t / 32)) time = A[t % 32] + time;
  console.log(time + [...randomBytes(16)].map((b) => A[b % 32]).join(''));
  process.exit(0);
}

// The session's name, dated in the user's own timezone from settings.json, because the cloud runs on UTC.
const nameAt = process.argv.indexOf('--session-name');
if (nameAt >= 0) {
  const type = process.argv.slice(nameAt + 1).join(' ').trim() || 'Session';
  let timeZone;
  try {
    timeZone = JSON.parse(readFileSync(join(process.cwd(), 'settings.json'), 'utf8')).timezone;
  } catch {
    // No settings yet: use the machine's timezone.
  }
  const date = (tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, month: '2-digit', day: '2-digit', year: '2-digit' }).format(new Date());
  let day;
  try {
    day = date(timeZone);
  } catch {
    day = date(undefined); // an unknown timezone name
  }
  console.log(`HudFit: ${day} - ${type}`);
  process.exit(0);
}

const root = process.argv[2] ?? process.cwd();
const schemas = __SCHEMAS__; // filled in by kit-plugin.mjs
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
for (const [name, text] of Object.entries(schemas)) if (name.endsWith('.schema.json')) ajv.addSchema(JSON.parse(text));

const globToRegex = (glob) =>
  new RegExp('^' + glob.split(/(\*\*\/|\*)/).map((part) =>
    part === '**/' ? '(?:.+/)?' : part === '*' ? '[^/]*' : part.replace(/[.+^$()|{}[\]\\?]/g, '\\$&')).join('') + '$');
const catalog = JSON.parse(schemas['catalog.json']).files.map((c) => ({ ...c, re: globToRegex(c.path) }));

function* jsonFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* jsonFiles(full);
    else if (e.name.endsWith('.json')) yield full;
  }
}

const errors = [], warnings = [];
let count = 0;
for (const full of jsonFiles(root)) {
  const path = relative(root, full).replaceAll('\\', '/');
  const entry = catalog.find((c) => c.re.test(path));
  // Phone files aren't Claude's to fix, so problems there are only reported.
  const list = entry?.writer === 'phone' || path.startsWith('logs/') ? warnings : errors;
  count++;
  if (!entry) { list.push(`${path}: no schema covers this file (is the path right?)`); continue; }
  let data;
  try { data = JSON.parse(readFileSync(full, 'utf8')); } catch (e) { list.push(`${path}: not valid JSON (${e.message})`); continue; }
  const validate = ajv.getSchema(`https://hudfit.invalid/schemas/${entry.schema}`);
  if (!validate(data)) {
    for (const e of validate.errors) list.push(`${path}: ${e.instancePath || '(top level)'} ${e.message}${e.params.additionalProperty ? ` "${e.params.additionalProperty}"` : ''}`);
  }
}

// Claude must never change the phone's files.
if (existsSync(join(root, '.git'))) {
  const changed = new Set();
  const git = (...args) => {
    try { return execFileSync('git', ['-C', root, ...args, '--', 'logs', 'goals.json', 'settings.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean); } catch { return []; }
  };
  for (const line of git('status', '--porcelain')) changed.add(line.slice(3));
  for (const path of git('diff', '--name-only', 'origin/main...HEAD')) changed.add(path);
  for (const p of changed) errors.push(`${p}: belongs to the phone and must not be changed`);
}

for (const w of warnings) console.log(`WARNING ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);
console.log(errors.length ? `${errors.length} error(s). Fix them before committing.` : `OK: ${count} files checked.`);
process.exit(errors.length ? 1 : 0);
