import { cpSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('frontend/', import.meta.url));
function npm(...args) {
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd, stdio: 'inherit' });
}
if (!existsSync(new URL('frontend/node_modules/.bin/vite', import.meta.url))) npm('ci');
npm('run', 'build');
// Host Monaco and its workers on the same origin as the isolated workspace.
cpSync(new URL('frontend/node_modules/monaco-editor/min/vs/', import.meta.url),
  new URL('../public/cloud/vs/', import.meta.url), { recursive: true });
