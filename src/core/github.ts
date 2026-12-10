export type ProblemKind = 'offline' | 'token' | 'permission' | 'not-found' | 'rate-limit' | 'empty' | 'conflict' | 'other';

export class GitHubError extends Error {
  kind: ProblemKind;
  status: number;
  constructor(kind: ProblemKind, status: number, message: string) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export interface RepoRef { owner: string; repo: string; token: string }
export interface TreeEntry { path: string; type: string; sha: string }
/** `text` is base64 for files that aren't text, such as photos. */
export interface NewFile { path: string; text: string; base64?: boolean }

// The pretend GitHub is only ever used by the dev server, never by a real build.
const API: string = (import.meta.env?.DEV && import.meta.env.VITE_GITHUB_API) || 'https://api.github.com';

function toBase64(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}
export const fromBase64 = (b64: string) => Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0));

/** Accepts "owner/repo" or a pasted github.com link. */
export function parseRepo(input: string): { owner: string; repo: string } | null {
  const s = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/[?#].*$/, '');
  const m = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(\.git)?(\/.*)?$/.exec(s);
  return m ? { owner: m[1], repo: m[2] } : null;
}

export class GitHub {
  private ref: RepoRef;
  private fetch: typeof fetch;
  private branch: string | null = null;

  constructor(ref: RepoRef, fetchImpl: typeof fetch = (...a) => globalThis.fetch(...a)) {
    this.ref = ref;
    this.fetch = fetchImpl;
  }

  private async call<T>(method: string, path: string, body?: unknown, timeout = 30_000): Promise<T> {
    let res: Response;
    try {
      res = await this.fetch(`${API}/repos/${this.ref.owner}/${this.ref.repo}${path}`, {
        method,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeout),
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.ref.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.ok) return (await res.json()) as T;
    } catch {
      throw new GitHubError('offline', 0, "Couldn't reach GitHub");
    }
    const message = await res.json().then((j) => String(j.message ?? ''), () => '');
    const limited = res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after') || /rate limit/i.test(message);
    const kind: ProblemKind =
      res.status === 401 ? 'token'
      : res.status === 429 || (res.status === 403 && limited) ? 'rate-limit'
      : res.status === 403 ? 'permission'
      : res.status === 404 ? 'not-found'
      : res.status === 409 && /empty/i.test(message) ? 'empty'
      : res.status === 409 || res.status === 422 ? 'conflict'
      : 'other';
    throw new GitHubError(kind, res.status, message || `GitHub error ${res.status}`);
  }

  /** Looks up the repo, which also checks that the token can see it. */
  async info(): Promise<{ private: boolean }> {
    const r = await this.call<{ private: boolean; default_branch: string }>('GET', '');
    this.branch = r.default_branch;
    return { private: r.private };
  }

  async headCommit(): Promise<string> {
    if (!this.branch) await this.info();
    return (await this.call<{ object: { sha: string } }>('GET', `/git/ref/heads/${this.branch}`)).object.sha;
  }

  private async treeOf(commit: string): Promise<string> {
    return (await this.call<{ tree: { sha: string } }>('GET', `/git/commits/${commit}`)).tree.sha;
  }

  /** Every file at a commit. */
  async list(commit: string): Promise<TreeEntry[]> {
    const t = await this.call<{ tree: TreeEntry[]; truncated: boolean }>('GET', `/git/trees/${await this.treeOf(commit)}?recursive=1`);
    if (t.truncated) throw new GitHubError('other', 0, 'The data repo has too many files to list');
    return t.tree.filter((e) => e.type === 'blob');
  }

  async read(sha: string): Promise<string> {
    return new TextDecoder().decode(await this.readBytes(sha));
  }

  /** For files that may not be text, such as photos. */
  async readBytes(sha: string): Promise<Uint8Array> {
    return fromBase64((await this.call<{ content: string }>('GET', `/git/blobs/${sha}`)).content);
  }

  /** A brand-new repo has no commits, and needs a first file before anything else works. */
  async createFirstFile(file: NewFile): Promise<void> {
    await this.call('PUT', `/contents/${file.path}`, { message: 'Set up HudFit', content: toBase64(file.text) });
  }

  /**
   * Saves files in one commit on top of whatever is there. Never overwrites other
   * changes: if Claude pushed at the same moment, it tries again on the new version.
   */
  async commit(files: NewFile[], message: string): Promise<string> {
    // Photos upload on their own first, because a tree can only hold text.
    const photos = new Map<string, string>();
    for (const f of files) {
      if (f.base64) photos.set(f.path, (await this.call<{ sha: string }>('POST', '/git/blobs', { content: f.text, encoding: 'base64' }, 120_000)).sha);
    }
    for (let attempt = 1; ; attempt++) {
      const head = await this.headCommit();
      const base = await this.treeOf(head);
      const tree = await this.call<{ sha: string }>('POST', '/git/trees', {
        base_tree: base,
        tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', ...(f.base64 ? { sha: photos.get(f.path) } : { content: f.text }) })),
      });
      if (tree.sha === base) return head; // already uploaded by an earlier try
      const commit = await this.call<{ sha: string }>('POST', '/git/commits', { message, tree: tree.sha, parents: [head] });
      try {
        await this.call('PATCH', `/git/refs/heads/${this.branch}`, { sha: commit.sha, force: false });
        return commit.sha;
      } catch (e) {
        if (!(e instanceof GitHubError && e.kind === 'conflict') || attempt >= 4) throw e;
        await new Promise((r) => setTimeout(r, attempt * 300 + Math.random() * 300));
      }
    }
  }
}
