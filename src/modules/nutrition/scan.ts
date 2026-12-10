// Reads a photo of a nutrition label. Everything happens on the phone: the photo isn't sent anywhere to be read.
import { readLabel, type LabelFacts } from '../../core/label.ts';

/** Big enough for Claude to read, and small enough to upload with a weak signal. */
const SAVED = 1568;
/** Sizes to read it at. The second try, for when the first misses something, smooths out grainy photos. */
const READING = [2000, 1400];

function draw(img: HTMLImageElement, max: number): HTMLCanvasElement {
  const by = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * by));
  c.height = Math.max(1, Math.round(img.naturalHeight * by));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function openPhoto(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

/** A smaller copy to save. Redrawing it also drops hidden details, such as where it was taken. */
export function savedCopy(img: HTMLImageElement): string {
  const data = draw(img, SAVED).toDataURL('image/jpeg', 0.8);
  if (!data.startsWith('data:image/jpeg')) throw new Error("This photo couldn't be saved.");
  return data.slice(data.indexOf(',') + 1);
}

/** Finds the numbers on a label. The first time, it downloads what it needs, about 7 MB. */
export async function readPhoto(img: HTMLImageElement, signal: AbortSignal): Promise<LabelFacts> {
  const { default: tesseract } = await import('tesseract.js/dist/tesseract.esm.min.js');
  if (signal.aborted) throw new Error('Stopped');
  const at = new URL(import.meta.env.BASE_URL + __OCR_FOLDER__, location.href).href;
  let done = false;
  let worker: Awaited<ReturnType<typeof tesseract.createWorker>> | undefined;
  let fail: (e: unknown) => void = () => {};
  const stopped = new Promise<never>((_, reject) => (fail = reject));
  stopped.catch(() => {});
  const timer = setTimeout(() => fail(new Error('This is taking too long.')), 90_000);
  signal.addEventListener('abort', () => fail(new Error('Stopped')));
  const starting = tesseract.createWorker('eng', 1, {
    workerPath: `${at}worker.js`, corePath: `${at}core.js`, langPath: at.replace(/\/$/, ''),
    // Run from this site only, as the app's security policy requires. The app keeps its own copy of the files.
    workerBlobURL: false, cacheMethod: 'none', errorHandler: (e: unknown) => fail(e),
  });
  // If it's given up on before it has finished starting, still shut it down.
  starting.then((w) => void (done && w.terminate()), () => {});
  try {
    worker = await Promise.race([starting, stopped]);
    // Read it as one block of lines.
    await worker.setParameters({ tessedit_pageseg_mode: '6' as never });
    let found: LabelFacts = { macros: {} };
    const began = Date.now();
    for (const size of READING) {
      const { data } = await Promise.race([worker.recognize(draw(img, size), { rotateAuto: true }), stopped]);
      const { macros, ...more } = readLabel(data.text);
      found = { ...more, ...found, macros: { ...macros, ...found.macros } };
      if (Object.keys(found.macros).length === 4 || Date.now() - began > 15_000) break;
    }
    return found;
  } finally {
    done = true;
    clearTimeout(timer);
    void worker?.terminate();
  }
}
