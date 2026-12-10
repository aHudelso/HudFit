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
    gh.write(JSON.parse(body));
    return void res.writeHead(200, headers).end('{}');
  }
  if (req.url === '/mock/files') return void res.writeHead(200, headers).end(JSON.stringify(gh.files()));
  const r = await gh.fetch(`http://localhost${req.url}`, { method: req.method, headers: { authorization: req.headers.authorization ?? '' }, body: body || undefined });
  res.writeHead(r.status, headers).end(await r.text());
}).listen(8787, '127.0.0.1', () => console.log('Pretend GitHub is running on http://127.0.0.1:8787'));
