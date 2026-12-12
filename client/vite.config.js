import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The proxy keeps API calls same-origin in development so the auth cookie just works.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
  },
});