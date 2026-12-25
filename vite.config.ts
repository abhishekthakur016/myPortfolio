import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run build:demo` makes a static copy of the public site with sample content and no server.
export default defineConfig(({ mode }) => ({
  root: 'client',
  base: mode === 'demo' ? './' : '/',
  plugins: [react()],
  build: { outDir: '../dist/client', emptyOutDir: true, target: 'es2022' },
  server: {
    port: 5173,
    proxy: Object.fromEntries(['/api', '/uploads', '/resume'].map((p) => [p, { target: 'http://localhost:3000', changeOrigin: false }])),
  },
}));
