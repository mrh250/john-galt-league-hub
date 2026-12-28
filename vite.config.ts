import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base path so the site works on any GitHub Pages repo URL
  base: './',
  plugins: [react()],
});
