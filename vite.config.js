import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const backend = process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    watch: {
      ignored: ['**/server/**', '**/scripts/**', '**/artifacts/**'],
    },
    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
      },
      '/socket.io': {
        target: backend,
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
