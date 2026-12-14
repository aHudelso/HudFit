// A tiny in-memory stand-in for GitHub's API, for tests and for trying the app without a real account.
import { createHash } from 'node:crypto';

type Tree = Map<string, string>; // path -> blob sha
const sha = (s: string | Buffer) => createHash('sha1').update(s).digest('hex');

export class MockGitHub {
  isPrivate = true;
  token = 'test-token';
  offline = false;
  calls: string[] = [];
  beforeRefUpdate: (() => void) | null = null;
  blobs = new Map<string, Buffer>();
  trees = new Map<string, Tree>();
  commits = new Map<string, { tree: string; message: string }>();
  head: string | null = null;

  private addTree(t: Tree): string {
    const id = sha(JSON.stringify([...t].sort()));
    this.trees.set(id, t);
    return id;
  }
  private addCommit(tree: string, message: string, parent: string | null): string {
    const id = sha(`${tree}${message}${parent}`);
    this.commits.set(id, { tree, message });
    return id;
  }
  private blob(content: string | Buffer): string {
    const id = sha(content);
    this.blobs.set(id, Buffer.from(content));
    return id;
  }
  private headTree(): Tree {
    return this.head ? this.trees.get(this.commits.get(this.head)!.tree)! : new Map();
  }
  files(): Record<string, string> {
    return Object.fromEntries([...this.headTree()].map(([p, b]) => [p, this.blobs.get(b)!.toString()]));
  }
  /** Simulates Claude pushing to the repo. Null deletes a file. */
  write(files: Record<string, string | Uint8Array | null>, message = 'sync'): void {
    const t: Tree = new Map(this.headTree());
    for (const [p, text] of Object.entries(files)) {
      if (text === null) t.delete(p);
      else t.set(p, this.blob(typeof text === 'string' ? text : Buffer.from(text)));
    }
    this.head = this.addCommit(this.addTree(t), message, this.head);
  }

  fetch = async (url: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const { pathname } = new URL(String(url));
    const method = init.method ?? 'GET';
    this.calls.push(`${method} ${pathname}`);
    if (this.offline) throw new TypeError('Load failed');
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (new Headers(init.headers).get('authorization') !== `Bearer ${this.token}`) return reply(401, { message: 'Bad credentials' });
    const m = /^\/repos\/[^/]+\/([^/]+)(.*)$/.exec(pathname);
    if (!m || m[1] !== 'hudfit-data') return reply(404, { message: 'Not Found' });
    const path = m[2];
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (path === '') return reply(200, { private: this.isPrivate, default_branch: 'main' });
    if (method === 'PUT' && path.startsWith('/contents/')) {
      this.write({ [path.slice(10)]: Buffer.from(body.content, 'base64').toString() }, body.message);
      return reply(201, {});
    }
    if (!this.head) return reply(409, { message: 'Git Repository is empty.' });
    const [, kind, id] = /^\/git\/([a-z]+)\/?(.*)$/.exec(path) ?? [];
    switch (`${method} ${kind}`) {
      case 'GET ref': return reply(200, { object: { sha: this.head } });
      case 'GET commits': return reply(200, { tree: { sha: this.commits.get(id)!.tree } });
      case 'GET trees': return reply(200, { truncated: false, tree: [...this.trees.get(id)!].map(([p, b]) => ({ path: p, type: 'blob', sha: b })) });
      case 'GET blobs': return reply(200, { content: this.blobs.get(id)!.toString('base64').replace(/(.{60})/g, '$1\n') });
      case 'POST blobs': return reply(201, { sha: this.blob(Buffer.from(body.content, body.encoding === 'base64' ? 'base64' : 'utf8')) });
      case 'POST trees': {
        const t: Tree = new Map(this.trees.get(body.base_tree)!);
        for (const e of body.tree) t.set(e.path, e.sha ?? this.blob(e.content));
        return reply(201, { sha: this.addTree(t) });
      }
      case 'POST commits': return reply(201, { sha: this.addCommit(body.tree, body.message, body.parents[0]) });
      case 'PATCH refs': {
        const before = this.head;
        const hook = this.beforeRefUpdate;
        this.beforeRefUpdate = null;
        hook?.();
        if (this.head !== before) return reply(422, { message: 'Update is not a fast forward' });
        this.head = body.sha;
        return reply(200, {});
      }
    }
    return reply(404, { message: 'Not Found' });
  };
}
