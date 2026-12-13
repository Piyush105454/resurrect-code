import { cpSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(new URL('frontend/', import.meta.url));
function npm(...args) {
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd, stdio: 'inherit' });
}
if (!existsSync(cwd + 'node_modules/.bin/vite')) npm('ci');
cpSync(cwd + 'node_modules/monaco-editor/min/vs/', cwd + 'public/vs/', { recursive: true });
if (!process.argv.includes('--assets')) npm('run', 'build');
