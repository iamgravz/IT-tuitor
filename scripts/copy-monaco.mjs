// Copies Monaco's AMD build into public/monaco so the editor loads from this site, not a CDN
// (the Content Security Policy only allows scripts from 'self'). Runs after npm install.
import { cpSync, existsSync, rmSync } from 'node:fs';

const from = 'node_modules/monaco-editor/min/vs';
const to = 'public/monaco/vs';
if (!existsSync(from)) {
  console.warn('[copy-monaco] monaco-editor is not installed; skipping.');
} else {
  rmSync('public/monaco', { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log('[copy-monaco] copied Monaco to public/monaco');
}
