import { defineConfig } from "vite";

// Serve the same single-page build for all editor, account and project links.
export default defineConfig({
  preview: {
    port: 3000,
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
    proxy: {
      '^/cloud/(api|ws)/': {
        target: 'http://127.0.0.1:3001', ws: true, changeOrigin: true,
        rewrite: path => path.replace(/^\/cloud/, ''),
      },
      '/api': { target:'http://127.0.0.1:5000', changeOrigin:true },
    },
  }
});
