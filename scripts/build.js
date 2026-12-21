// Builds the site into dist/: only the files a visitor needs (demo/ and src/), nothing else from the repository.
// Vercel serves dist/ (vercel.json: outputDirectory), and the end-to-end tests run against the same folder.
// Usage: npm run build
import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');
const FOLDERS = ['demo', 'src'];
// Files that exist only for the type checker.
const SKIP = new Set(['types.js']);

rmSync(dist, { recursive: true, force: true });
for (const folder of FOLDERS) {
  const from = join(root, folder);
  if (!existsSync(from)) throw new Error(`${folder}/ is missing.`);
  cpSync(from, join(dist, folder), {
    recursive: true,
    filter: (path) => !SKIP.has(path.split(/[\\/]/).pop() || ''),
  });
}

/** @param {string} dir @returns {number} */
const count = (dir) => readdirSync(dir).reduce((n, name) => {
  const path = join(dir, name);
  return n + (statSync(path).isDirectory() ? count(path) : 1);
}, 0);
console.log(`Built dist/ with ${count(dist)} files.`);
