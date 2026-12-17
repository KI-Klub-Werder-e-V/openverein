import { defineConfig } from 'vite';

// The pages inside the app: choosing the club, and the notice when its server does not answer. Built by `npm run app:sync`.
export default defineConfig({
  root: import.meta.dirname,
  build: { outDir: '../dist/mobile', emptyOutDir: true, rollupOptions: { input: ['index.html', 'fehler.html'].map((f) => `${import.meta.dirname}/${f}`) } },
});
