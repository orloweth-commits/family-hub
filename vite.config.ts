import { gzipSync } from 'node:zlib';
import { defineConfig, transformWithEsbuild, type Plugin } from 'vite';

/** Two savings on what a screen fetches, neither of which changes what runs:
 *  - Vite leaves the white space in an ES library's code (for a bundler that would shake it; this file goes straight to a browser), so it is
 *    taken out here. White space inside strings and templates is not touched.
 *  - Home Assistant sends /local files as they are, but sends `<file>.gz` in its place when that is beside it and the browser takes it:
 *    the same file at under a third of the size. */
export const smaller = (): Plugin => ({
  name: 'family-hub-smaller', enforce: 'post',
  async generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) if (f.type === 'chunk') {
      f.code = (await transformWithEsbuild(f.code, f.fileName, { minify: false, minifyWhitespace: true, target: 'es2021', format: 'esm', charset: 'utf8', legalComments: 'eof', sourcemap: false })).code;
      this.emitFile({ type: 'asset', fileName: `${f.fileName}.gz`, source: gzipSync(f.code, { level: 9 }) });
    }
  }
});

export default defineConfig({
  plugins: [smaller()],
  build: {
    lib: { entry: 'src/family-hub.ts', formats: ['es'], fileName: () => 'family-hub.js' },
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 1_000_000,
    target: 'es2021',
    minify: 'esbuild'
  }
});
