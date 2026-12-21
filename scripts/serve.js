// Serves the built site the way Vercel does: the redirects and headers in vercel.json are applied here too,
// so the Content Security Policy is the same on a laptop, in the end-to-end tests and on the live site.
// Usage: npm run demo                     http://localhost:5173/
//        node scripts/serve.js [folder]   serve another folder (default: dist)
// PORT sets the port; 0 picks a free one. The first line printed is "Listening on <url>".
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = resolve(fileURLToPath(new URL('..', import.meta.url)));
const root = resolve(project, process.argv[2] || 'dist');
const port = process.env.PORT === undefined ? 5173 : Number(process.env.PORT);

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/**
 * @typedef {object} VercelConfig
 * @property {{ source: string, destination: string, permanent?: boolean }[]} [redirects]
 * @property {{ source: string, headers: { key: string, value: string }[] }[]} [headers]
 */
/** @type {VercelConfig} */
const config = JSON.parse(readFileSync(join(project, 'vercel.json'), 'utf8'));

/**
 * Vercel source patterns, as far as this project uses them: exact paths and "(.*)" wildcards.
 * @param {string} source
 */
const pattern = (source) => new RegExp(`^${source.split('(.*)').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);

const redirects = (config.redirects || []).map((r) => ({ ...r, re: pattern(r.source) }));
const headerRules = (config.headers || []).map((h) => ({ ...h, re: pattern(h.source) }));

/** @param {string} path */
function headersFor(path) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const rule of headerRules) {
    if (rule.re.test(path)) for (const { key, value } of rule.headers) out[key] = value;
  }
  return out;
}

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
  const extra = headersFor(path);

  const redirect = redirects.find((r) => r.re.test(path));
  if (redirect) {
    res.writeHead(redirect.permanent ? 308 : 307, { ...extra, Location: redirect.destination });
    res.end();
    return;
  }

  const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403, extra);
    res.end('Forbidden');
    return;
  }

  try {
    const body = await readFile(file);
    res.writeHead(200, { ...extra, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { ...extra, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  const actual = address && typeof address === 'object' ? address.port : port;
  console.log(`Listening on http://localhost:${actual}/`);
});
