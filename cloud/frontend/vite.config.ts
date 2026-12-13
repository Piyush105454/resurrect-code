import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins:[react(),tailwindcss()],
  build:{outDir:'../../dist',emptyOutDir:true},
  server:{
    port:3000,
    headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},
    proxy:{
      '^/cloud/(api|ws)/':{target:'http://127.0.0.1:3001',changeOrigin:true,ws:true,rewrite:path=>path.replace(/^\/cloud/,'')},
      '/api':{target:'http://127.0.0.1:5000',changeOrigin:true}
    },
  },
});
