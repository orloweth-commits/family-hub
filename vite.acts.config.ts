import { defineConfig } from 'vite';
import { smaller } from './vite.config';

/** The Christmas and New Year animations (src/acts/) as a file of their own, dist/family-hub-acts.js, with its .gz beside it.
 *  It is built after the panel's own file (npm run build), into the same folder, and imports nothing: the drawings it shares with the
 *  panel are copied in. The panel fetches it only from 24 December to 1 January (party.ts, loadActs). */
export default defineConfig({
  plugins: [smaller()],
  build: {
    lib: { entry: 'src/acts/all.ts', formats: ['es'], fileName: () => 'family-hub-acts.js' },
    outDir: 'dist',
    emptyOutDir: false,
    assetsInlineLimit: 1_000_000,
    target: 'es2021',
    minify: 'esbuild'
  }
});
