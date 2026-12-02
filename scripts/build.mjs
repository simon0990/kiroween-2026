import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const assetTypes = {
  'index.html': 'text/html; charset=utf-8',
  'styles.css': 'text/css; charset=utf-8',
  'app.mjs': 'text/javascript; charset=utf-8',
  'pager.mjs': 'text/javascript; charset=utf-8',
};
const dist = new URL('../dist/', import.meta.url);
const entries = await Promise.all(Object.entries(assetTypes).map(async ([filename, type]) => [
  `/${filename}`, { type, body: await readFile(new URL(filename, dist), 'utf8') },
]));

await build({
  entryPoints: ['server/index.mjs'],
  outfile: 'dist/server/index.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  define: { SITE_ASSETS: JSON.stringify(Object.fromEntries(entries)) },
});
