import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { collect, demo } from './snapshot.mjs';

const demoMode = process.argv.includes('--demo');
const routes = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8']
};
let cached;
let inflight;

async function snapshot() {
  if (demoMode) return demo();
  if (cached && Date.now() - Date.parse(cached.observedAt) < 60_000) return cached;
  inflight ??= collect().then(result => {
    cached = result;
    return result;
  }).finally(() => { inflight = undefined; });
  return inflight;
}

function respond(res, code, type, body) {
  res.writeHead(code, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"
  }).end(body);
}

createServer(async (req, res) => {
  const path = req.url?.split('?')[0];
  if (req.method !== 'GET') return respond(res, 405, 'text/plain', 'Method not allowed');
  if (path === '/api/snapshot') {
    try {
      return respond(res, 200, 'application/json', JSON.stringify(await snapshot()));
    } catch (error) {
      const message = error.publicMessage ?? 'The data source is unavailable. Try again in a moment.';
      return respond(res, 503, 'application/json', JSON.stringify({ error: message }));
    }
  }
  const route = Object.hasOwn(routes, path) ? routes[path] : undefined;
  if (!route) return respond(res, 404, 'text/plain', 'Not found');
  try {
    return respond(res, 200, route[1], await readFile(new URL('./public/' + route[0], import.meta.url)));
  } catch {
    return respond(res, 500, 'text/plain', 'Could not load application');
  }
}).listen(Number(process.env.PORT ?? 4180), process.env.HOST ?? '127.0.0.1', () => {
  console.log('Pool Evidence is listening on port ' + (process.env.PORT ?? 4180));
});
