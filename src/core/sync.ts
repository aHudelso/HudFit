import type { Db, LogEntry } from './db.ts';
import { GitHubError, type GitHub, type TreeEntry } from './github.ts';
import { ulid } from './ids.ts';

/** Log types the app can save, and the folder each one goes in. */
const FOLDERS = { inbox: 'inbox', update: 'updates', weighin: 'weighins', workout: 'workouts', meal: 'meals', favorite: 'favorites', checkin: 'checkins' } as const;
export type LogType = keyof typeof FOLDERS;

export const logFolder = (type: LogType) => `logs/${FOLDERS[type]}/`;
export const logPath = (type: LogType, e: { id: string; date: string }) => `${logFolder(type)}${e.date.slice(0, 7)}/${e.id}.json`;

/** A photo to save with a log. */
export interface Photo { path: string; base64: string }
export const photoPath = (date: string, id = ulid()) => `logs/media/${date.slice(0, 7)}/${id}.jpg`;

/** Saves a log on the phone and queues it for upload, along with its photos, so nothing can be lost. */
export async function saveLog(db: Db, type: LogType, entry: LogEntry, photos: Photo[] = []): Promise<void> {
  const tx = db.transaction(['logs', 'outbox', 'media'], 'readwrite');
  await Promise.all([
    tx.objectStore('logs').put(entry),
    tx.objectStore('outbox').put({ path: logPath(type, entry), text: JSON.stringify(entry, null, 2) + '\n', rev: ulid() }),
    ...photos.map((p) => tx.objectStore('outbox').put({ path: p.path, text: p.base64, base64: true, rev: ulid() })),
    // A copy stays on the phone after it uploads.
    ...photos.map((p) => tx.objectStore('media').put({ path: p.path, base64: p.base64 })),
    tx.done,
  ]);
}

/** Saves one of the phone's own files, such as goals.json, and queues it for upload. */
export async function saveFile(db: Db, path: string, text: string): Promise<void> {
  const tx = db.transaction(['files', 'outbox'], 'readwrite');
  // An empty sha means "changed here", so the file is compared again after it uploads.
  await Promise.all([tx.objectStore('files').put({ path, sha: '', text }), tx.objectStore('outbox').put({ path, text, rev: ulid() }), tx.done]);
}

/** Uploads everything in the outbox as one commit. Returns the new commit, if any. */
export async function push(db: Db, gh: GitHub): Promise<string | null> {
  const items = await db.getAll('outbox');
  if (!items.length) return null;
  const count = items.filter((i) => !i.base64).length;
  const commit = await gh.commit(items, `phone: ${count} ${count === 1 ? 'entry' : 'entries'}`);
  const tx = db.transaction('outbox', 'readwrite');
  for (const item of items) {
    // Keep anything that was saved again while this upload was running.
    if ((await tx.store.get(item.path))?.rev === item.rev) await tx.store.delete(item.path);
  }
  await tx.done;
  return commit;
}

/** Raise this when `wanted` changes, so phones fetch files they skipped before. */
const WANTED_VERSION = 7;

/** Files the app needs on the phone. Other logs, photos and Claude's own files stay in the repo. */
export function wanted(path: string): boolean {
  if (path === '.hudfit/kit.json') return true;
  if (path.startsWith('.') || path.includes('/.') || !/\.(json|md)$/.test(path)) return false;
  if (path.startsWith('logs/')) return /^logs\/(inbox|updates|workouts|weighins|meals|favorites|checkins)\//.test(path);
  if (path.startsWith('processed/')) return path.startsWith('processed/meals/');
  return path !== 'README.md' && path !== 'CLAUDE.md';
}

const isFetchable = (path: string) => (path.startsWith('logs/media/') && /\.jpe?g$/i.test(path)) || /^external\/garmin-files\/[^/]+\.fit$/.test(path);

/** Downloads whatever changed in the repo since last time. Returns true if anything did. */
export async function pull(db: Db, gh: GitHub, commit?: string | null): Promise<boolean> {
  const head = commit ?? (await gh.headCommit());
  const marker = `${head} v${WANTED_VERSION}`;
  if ((await db.get('kv', 'pulledCommit')) === marker) return false;
  const all = await gh.list(head);
  const remote = all.filter((e) => wanted(e.path));
  // Photos and Garmin activity files aren't downloaded, but where to find each one is kept, so it can be fetched when needed.
  const photos = Object.fromEntries(all.filter((e) => isFetchable(e.path)).map((e) => [e.path, e.sha]));
  const local = new Map((await db.getAll('files')).map((f) => [f.path, f.sha]));
  const changed = remote.filter((e) => local.get(e.path) !== e.sha);

  const texts = new Map<string, string>();
  const queue = [...changed];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let e: TreeEntry | undefined; (e = queue.shift()); ) texts.set(e.path, await gh.read(e.sha));
    }),
  );

  const keep = new Set(remote.map((e) => e.path));
  const tx = db.transaction(['files', 'kv', 'outbox'], 'readwrite');
  // Anything still waiting to upload is newer than the repo's copy, so leave it alone.
  const waiting = new Set(await tx.objectStore('outbox').getAllKeys());
  for (const e of changed) if (!waiting.has(e.path)) tx.objectStore('files').put({ path: e.path, sha: e.sha, text: texts.get(e.path)! });
  for (const path of local.keys()) if (!keep.has(path) && !waiting.has(path)) tx.objectStore('files').delete(path);
  tx.objectStore('kv').put(marker, 'pulledCommit');
  tx.objectStore('kv').put(photos, 'photoShas');
  await tx.done;
  return true;
}

/**
 * A photo from the data repo, as base64. Uses the phone's copy, or one waiting to upload,
 * or else downloads it and keeps a copy. Null if it can't be found or fetched right now.
 */
export async function loadPhoto(db: Db, path: string, gh: GitHub | null): Promise<string | null> {
  const kept = (await db.get('media', path)) ?? (await db.get('outbox', path).then((o) => o?.base64 ? { path, base64: o.text } : undefined));
  if (kept) return kept.base64;
  const sha = ((await db.get('kv', 'photoShas')) as Record<string, string> | undefined)?.[path];
  if (!gh || !sha) return null;
  const bytes = await gh.readBytes(sha);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const base64 = btoa(bin);
  await db.put('media', { path, base64 });
  return base64;
}

/** A file the phone doesn't keep, such as a Garmin activity file, downloaded now. Null if the repo doesn't have it. */
export async function fetchFile(db: Db, path: string, gh: GitHub): Promise<Uint8Array | null> {
  const sha = ((await db.get('kv', 'photoShas')) as Record<string, string> | undefined)?.[path];
  return sha ? gh.readBytes(sha) : null;
}

export type SetupStep = 'token' | 'private' | 'write' | 'read';

/**
 * Connects to a data repo for the first time, or refreshes Claude's files in it.
 * Adds missing starter files, but never replaces the user's data.
 */
export async function setUpRepo(
  db: Db, gh: GitHub, kit: Record<string, string>, template: Record<string, string>, done: (s: SetupStep) => void = () => {},
): Promise<void> {
  const { private: isPrivate } = await gh.info();
  done('token');
  if (!isPrivate) throw new Error('That repo is public. To protect your data, HudFit only connects to a private one.');
  done('private');

  let head: string;
  try {
    head = await gh.headCommit();
  } catch (e) {
    if (!(e instanceof GitHubError && (e.kind === 'empty' || e.kind === 'not-found'))) throw e;
    await gh.createFirstFile({ path: 'README.md', text: template['README.md'] });
    head = await gh.headCommit();
  }
  const existing = new Set((await gh.list(head)).map((e) => e.path));
  const files = [...Object.entries(template).filter(([path]) => !existing.has(path)), ...Object.entries(kit)].map(([path, text]) => ({ path, text }));
  const commit = await gh.commit(files, existing.has('.hudfit/kit.json') ? 'HudFit: update sync files' : 'HudFit: set up data folder');
  done('write');

  await db.delete('kv', 'pulledCommit');
  await pull(db, gh, commit);
  if ((await db.get('files', '.hudfit/kit.json'))?.text !== kit['.hudfit/kit.json']) {
    throw new Error("It saved to GitHub, but what came back didn't match. Please try again.");
  }
  done('read');
}
