// Local stand-in for Cloudflare Pages Functions + D1. Run: node scripts/dev-api.mjs [--seed] [--fresh]
// Uses node:sqlite (Node >= 22.5). Data lives in .data/ (git-ignored by convention).
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { appendFileSync, mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../src/server/visits/router.ts';
import { nodeSqliteDb } from '../src/server/visits/db.ts';
import { createNotifier } from '../src/server/visits/notifier.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '.data'), dbFile = join(dataDir, 'visits.db'), logFile = join(dataDir, 'notifier.log');
mkdirSync(dataDir, { recursive: true });
if (process.argv.includes('--fresh') && existsSync(dbFile)) rmSync(dbFile);

const sqlite = new DatabaseSync(dbFile);
sqlite.exec(readFileSync(join(root, 'db/schema.sql'), 'utf8'));
if (process.argv.includes('--seed') && !sqlite.prepare('SELECT 1 FROM visits').get()) sqlite.exec(readFileSync(join(root, 'db/seed.sql'), 'utf8'));

const env = {
  db: nodeSqliteDb(sqlite),
  notifier: createNotifier({ ...process.env, appendLog: (line) => { appendFileSync(logFile, line + '\n'); console.log('[notifier]', line); } }),
  deskPasscode: process.env.DESK_PASSCODE || 'dev-passcode',
  deskApiToken: process.env.DESK_API_TOKEN,
};

createServer(async (req, res) => {
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const r = await handle(request, env);
  const out = {};
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
  const cookies = r.headers.getSetCookie?.() ?? [];
  if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(r.status, out).end(await r.text());
}).listen(8788, '127.0.0.1', () => console.log('visits dev API on http://127.0.0.1:8788  (desk passcode: ' + (process.env.DESK_PASSCODE ? 'from env' : 'dev-passcode') + ')'));
