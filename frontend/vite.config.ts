/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// Em desenvolvimento, /api vai para o backend FastAPI (uvicorn na porta 8000).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    proxy: {
      '/api': { target: process.env.API_URL || 'http://localhost:8000', changeOrigin: false },
    },
  },
  build: {
    chunkSizeWarningLimit: 2500,
  },
});
