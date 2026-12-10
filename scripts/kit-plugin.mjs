// Builds the "kit": the files HudFit installs in a user's private data repo so
// Claude can sync there (instructions, commands, schemas, validator, and training, nutrition, Garmin and schedule numbers).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readText = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');

function readTree(dir) {
  const out = {};
  for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const full = join(e.parentPath, e.name);
    out[relative(dir, full).replaceAll('\\', '/')] = readText(full);
  }
  return out;
}

export function readTemplate() {
  return readTree(join(ROOT, 'templates/hudfit-data'));
}

export async function buildKit() {
  const schemas = readTree(join(ROOT, 'schemas'));
  const files = readTree(join(ROOT, 'kit'));
  for (const [name, text] of Object.entries(schemas)) files[`.hudfit/schemas/${name}`] = text;
  files['.hudfit/science.md'] = readText(join(ROOT, 'docs/science.md'));
  const bundle = async (entry) => (await build({
    entryPoints: [join(ROOT, 'scripts', entry)],
    bundle: true, write: false, minify: true, charset: 'ascii', platform: 'node', format: 'esm', target: 'node20',
    define: { __SCHEMAS__: JSON.stringify(schemas) },
    banner: { js: "// Built by HudFit. Don't edit: the app replaces this file." },
  })).outputFiles[0].text;
  files['.hudfit/validate.mjs'] = await bundle('validate-src.mjs');
  files['.hudfit/training.mjs'] = await bundle('training-src.ts');
  files['.hudfit/nutrition.mjs'] = await bundle('nutrition-src.ts');
  files['.hudfit/garmin.mjs'] = await bundle('garmin-src.ts');
  files['.hudfit/schedule.mjs'] = await bundle('schedule-src.ts');
  const version = createHash('sha256').update(JSON.stringify(Object.entries(files).sort())).digest('hex').slice(0, 12);
  files['.hudfit/kit.json'] = JSON.stringify({ version }, null, 2) + '\n';
  return { version, files };
}

export function kitPlugin() {
  let kit;
  const get = () => (kit ??= buildKit());
  const ids = ['virtual:kit', 'virtual:kit-version', 'virtual:data-template'];
  return {
    name: 'hudfit-kit',
    resolveId(id) { if (ids.includes(id)) return '\0' + id; },
    async load(id) {
      if (id === '\0virtual:kit') return `export default ${JSON.stringify((await get()).files)}`;
      if (id === '\0virtual:kit-version') return `export default ${JSON.stringify((await get()).version)}`;
      if (id === '\0virtual:data-template') return `export default ${JSON.stringify(readTemplate())}`;
    },
  };
}
