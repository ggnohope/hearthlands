import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds into dist/; the server's Maven build copies it into the jar.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } },
  },
});
