// Run `npm run mock-github` and `npm run dev:mock`, then connect to you/hudfit-data with the token "test-token".
import { createServer } from 'node:http';
import { MockGitHub } from '../tests/mock-github.ts';

const gh = new MockGitHub();
createServer(async (req, res) => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, Authorization', 'Access-Control-Allow-Methods': '*', 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return void res.writeHead(204, headers).end();
  let body = '';
  for await (const chunk of req) body += chunk;
  if (req.url === '/mock/claude') {
    // A path starting with "base64:" is a binary file, such as a photo or an activity file.
    gh.write(Object.fromEntries(Object.entries(JSON.parse(body) as Record<string, string | null>).map(([p, t]) => (p.startsWith('base64:') && t !== null ? [p.slice(7), Buffer.from(t, 'base64')] : [p, t]))));
    return void res.writeHead(200, headers).end('{}');
  }
  if (req.url === '/mock/files') return void res.writeHead(200, headers).end(JSON.stringify(gh.files()));
  const r = await gh.fetch(`http://localhost${req.url}`, { method: req.method, headers: { authorization: req.headers.authorization ?? '' }, body: body || undefined });
  res.writeHead(r.status, headers).end(await r.text());
}).listen(8787, '127.0.0.1', () => console.log('Pretend GitHub is running on http://127.0.0.1:8787'));
