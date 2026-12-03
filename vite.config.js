import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
const target = process.env.VITE_TARGET || 'web'; // web = GitHub Pages · app = bundled into Android / desktop

/**
 * version.json (update checks of the apps) + sw.js (offline cache for the web version: the app shell, fonts and
 * the whole dictionary are precached, so the browser version also works without a network after the first visit).
 */
const releasePlugin = () => ({
  name: 'release-files',
  generateBundle(_opts, bundle) {
    const cl = JSON.parse(readFileSync(new URL('./public/data/changelog.json', import.meta.url)));
    this.emitFile({
      type: 'asset', fileName: 'version.json',
      source: JSON.stringify({ version: pkg.version, shell: process.env.SHELL_VERSION || pkg.version, notes: cl[0]?.items || [], built: new Date().toISOString() }),
    });
    if (target !== 'web') return;
    const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
    const pub = ['dict/he-3.txt', 'dict/he-4.txt', 'dict/he-5.txt', 'dict/en-3.txt', 'dict/en-4.txt', 'dict/en-5.txt',
      'data/levels.json', 'data/daily.json', 'data/changelog.json', 'favicon.svg', 'icon-192.png', 'manifest.webmanifest'];
    const list = ['./', ...files, ...pub].map((f) => (f === './' ? f : './' + f));
    const sw = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8')
      .replace('__VERSION__', `${pkg.version}-${Date.now()}`)
      .replace('__FILES__', JSON.stringify(list));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
  },
});

export default defineConfig({
  plugins: [releasePlugin()],
  base: process.env.VITE_BASE ?? '/sulam-milim/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __TARGET__: JSON.stringify(target),
  },
  build: {
    target: 'es2020', assetsInlineLimit: 0,
    // the download page only exists on the website
    rollupOptions: { input: target === 'web' ? { main: resolve(import.meta.dirname, 'index.html'), download: resolve(import.meta.dirname, 'download/index.html') } : undefined },
  },
  server: { port: 5173, hmr: process.env.VITE_NO_HMR ? false : undefined },
  optimizeDeps: { include: ['@supabase/supabase-js', '@capacitor/core', '@capacitor/app', '@capacitor/haptics', '@capacitor/share'] },
});
