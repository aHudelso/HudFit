// Fails if personal data folders or secrets are about to be published.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const dataPath = /^(hudfit-data|logs|profile|coach|plans|processed|external|sessions|libraries)\//;
const dataFile = /^(goals|settings|sync-state)\.json$|(^|\/)(garmin_tokens\.json|\.env)$/;
const secret = /github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const problems = [];
for (const f of files) {
  if (dataPath.test(f) || dataFile.test(f)) {
    problems.push(`${f}: personal data doesn't belong in this repo`);
  } else if (!/\.(png|jpe?g|ico|docx)$/.test(f)) {
    let text = '';
    try { text = readFileSync(f, 'utf8'); } catch { continue; }
    if (secret.test(text)) problems.push(`${f}: contains something that looks like a secret`);
  }
}
for (const p of problems) console.error(p);
console.log(problems.length ? 'Stopped: fix the problems above.' : `OK: ${files.length} files are safe to publish.`);
process.exit(problems.length ? 1 : 0);
