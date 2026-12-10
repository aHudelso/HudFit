import type { Db } from './db.ts';
import { fromBase64, GitHubError, type GitHub, type TreeEntry } from './github.ts';
import { logPath, type LogType } from './sync.ts';

/** Files that are the user's own data, not instructions for Claude. */
const isData = (path: string) => !path.split('/').some((part) => part.startsWith('.')) && path !== 'CLAUDE.md' && path !== 'README.md';

/**
 * Gathers all the user's data, including entries that haven't uploaded yet.
 * With no signal, it's only what's on this phone, and `complete` is false.
 */
export async function collectData(db: Db, gh: GitHub): Promise<{ files: Map<string, Uint8Array>; complete: boolean }> {
  const encode = (text: string) => new TextEncoder().encode(text);
  const local = await db.getAll('files');
  const found = new Map<string, Uint8Array>();
  let complete = true;
  try {
    const bySha = new Map(local.filter((f) => f.sha).map((f) => [f.sha, f.text]));
    const queue = (await gh.list(await gh.headCommit())).filter((e) => isData(e.path));
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let e: TreeEntry | undefined; (e = queue.shift()); ) {
          const text = bySha.get(e.sha);
          found.set(e.path, text === undefined ? await gh.readBytes(e.sha) : encode(text));
        }
      }),
    );
  } catch (e) {
    if (!(e instanceof GitHubError && e.kind === 'offline')) throw e;
    complete = false;
    for (const f of local) if (isData(f.path)) found.set(f.path, encode(f.text));
    for (const log of await db.getAll('logs')) found.set(logPath(log.type as LogType, log), encode(JSON.stringify(log, null, 2) + '\n'));
  }
  for (const item of await db.getAll('outbox')) found.set(item.path, item.base64 ? fromBase64(item.text) : encode(item.text));
  return { files: new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1))), complete };
}
