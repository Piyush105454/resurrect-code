import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/cloud/',
  build: { outDir: '../../public/cloud', emptyOutDir: true },
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      // WebSocket proxy — routes /ws/* to the backend
      // ws:true tells Vite to handle the HTTP→WebSocket upgrade
      // rewriteWsOrigin fixes the Origin header so the backend accepts it
      '/ws': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
        rewriteWsOrigin: true,
      },
    },
  },
});
