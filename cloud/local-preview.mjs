// Dependency-free preview for the downloaded build. Only expose files in dist.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
};
const index = resolve(root, 'index.html');
await stat(index).catch(() => {
  throw new Error('Missing dist/index.html. Extract the full archive or run npm run build.');
});
const server = createServer(async (req, res) => {
  try {
    if (!['127.0.0.1:4173', 'localhost:4173'].includes(req.headers.host)) return res.writeHead(403).end();
    const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1:4173').pathname);
    if (/^\/(cloud\/)?(api|ws)\//.test(path)) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          error:
            'This local preview includes the editor and compiler. To sign in, start the full workspace with npm run dev:all.',
        }),
      );
    }
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const target = resolve(root, '.' + path);
    if (!target.startsWith(root) && target + sep !== root) return res.writeHead(404).end();
    const file = extname(target) ? target : index;
    const body = await readFile(file);
    res.writeHead(200, {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(4173, '127.0.0.1', () =>
  console.log('ResurrectCI local preview at http://127.0.0.1:4173/\nPress Ctrl+C to stop.'),
);
