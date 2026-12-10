// Serves the files that read nutrition labels on the phone (Tesseract, about 7 MB) from this site.
// They're only downloaded the first time someone scans a label.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = (name) => dirname(require.resolve(`${name}/package.json`));

export function ocrPlugin() {
  const core = dirname(createRequire(join(root('tesseract.js'), 'package.json')).resolve('tesseract.js-core/package.json'));
  const files = {
    'worker.js': join(root('tesseract.js'), 'dist/worker.min.js'),
    'core.js': join(core, 'tesseract-core-simd-lstm.wasm.js'),
    'eng.traineddata.gz': join(root('@tesseract.js-data/eng'), '4.0.0_best_int/eng.traineddata.gz'),
    'LICENSE.txt': join(core, 'LICENSE'),
  };
  const bytes = Object.fromEntries(Object.entries(files).map(([name, path]) => [name, readFileSync(path)]));
  // The folder's name changes with its contents, so phones can keep the files for good.
  const hash = createHash('sha256');
  for (const b of Object.values(bytes)) hash.update(b);
  const folder = `ocr/${hash.digest('hex').slice(0, 8)}/`;
  return {
    name: 'hudfit-ocr',
    config: () => ({ define: { __OCR_FOLDER__: JSON.stringify(folder) } }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0].split(`/${folder}`)[1];
        if (!name || !(name in bytes)) return next();
        res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        res.end(bytes[name]);
      });
    },
    generateBundle() {
      for (const [name, source] of Object.entries(bytes)) this.emitFile({ type: 'asset', fileName: folder + name, source });
    },
  };
}
