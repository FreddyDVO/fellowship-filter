import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is served at research.frederickcoleman.com/fellowships through a
// rewrite in the Praxium project, so every asset URL must start with
// /fellowships/. Building into dist/fellowships keeps the same paths on this
// project's own Vercel domain.
export default defineConfig({
  base: '/fellowships/',
  plugins: [react()],
  build: { outDir: 'dist/fellowships', emptyOutDir: true },
});
