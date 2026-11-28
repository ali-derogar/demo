import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
await build({
  entryPoints: [fileURLToPath(new URL('scripts/pizza-scene.js', root))],
  outfile: fileURLToPath(new URL('public/demos/pizza/assets/pizza-scene.js', root)),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
});
await copyFile(
  new URL('node_modules/three/LICENSE', root),
  new URL('public/demos/pizza/assets/Three-LICENSE.txt', root),
);
