import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

import type { Connect } from 'vite';
const cloudRoute: Connect.NextHandleFunction = (req, _res, next) => {
  const pathname = req.url?.split('?')[0] || '';
  if (/^\/cloud(?:\/|$)/.test(pathname) && !/^\/cloud\/(api|ws|assets)\//.test(pathname) && !pathname.includes('.')) {
    req.url = '/cloud/index.html';
  }
  next();
};

export default defineConfig(({ mode }) => ({
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/cloud/backend/**'] },
    host: "::",
    port: 3000,
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
    proxy: {
      '^/cloud/(api|ws)/': {
        target: 'http://127.0.0.1:3001',
        ws: true,
        rewrite: path => path.replace(/^\/cloud/, ''),
      },
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        rewrite: (path) => path,
      },
    },
  },
  plugins: [{
    name: "cloudone-spa",
    configureServer(server) { server.middlewares.use(cloudRoute) },
    configurePreviewServer(server) { server.middlewares.use(cloudRoute) },
  }, react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
