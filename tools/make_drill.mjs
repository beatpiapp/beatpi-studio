// Empaqueta el mundo de Endless Drill (generador, luz, física) para el lienzo de la web.
//   npm i esbuild (en cualquier carpeta) y:  NODE_PATH=<carpeta>/node_modules node tools/make_drill.mjs
// Lee el código del juego de ../endlessdrill/src y escribe endlessdrill/drill.js y endlessdrill/mundo.js.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const { build } = createRequire(import.meta.url)('esbuild');
const here = dirname(fileURLToPath(import.meta.url)), web = resolve(here, '..');
const game = resolve(process.env.JUEGO || resolve(web, '../endlessdrill'), 'src');

const plugin = {
  name: 'juego',
  setup(b) {
    const ts = (p) => (existsSync(p + '.ts') ? p + '.ts' : p);
    b.onResolve({ filter: /^@juego\// }, (a) => ({ path: ts(resolve(game, a.path.slice(7))) }));
    // el mundo y su hilo usan el generador comprimido
    b.onResolve({ filter: /^\.\/generator$/ }, (a) => (/(world|genWorker)\.ts$/.test(a.importer) ? { path: resolve(here, 'drill/gen.ts') } : null));
    b.onLoad({ filter: /world\/world\.ts$/ }, (a) => ({
      contents: readFileSync(a.path, 'utf8').replace(/new Worker\(new URL\([^)]*\), \{ type: 'module' \}\)/, 'new Worker(MUNDO)'), loader: 'ts',
    }));
  },
};
const make = async (entry, extra = {}) => (await build({
  entryPoints: [entry], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', charset: 'utf8', legalComments: 'none', plugins: [plugin], ...extra,
})).outputFiles[0].text;

if (process.argv[2] === '--prueba') writeFileSync(process.argv[3], await make(resolve(here, 'drill/engine.ts'), { format: 'cjs', minify: false, define: { MUNDO: '""' } }));
else {
  const mundo = await make(resolve(game, 'world/genWorker.ts'));
  const v = createHash('md5').update(mundo).digest('hex').slice(0, 8);
  const drill = await make(resolve(here, 'drill/main.ts'), { define: { MUNDO: JSON.stringify('/endlessdrill/mundo.js?v=' + v) } });
  const note = '// Lo genera tools/make_drill.mjs con el motor de Endless Drill. No editar a mano.\n';
  writeFileSync(resolve(web, 'endlessdrill/mundo.js'), note + mundo);
  writeFileSync(resolve(web, 'endlessdrill/drill.js'), note + drill);
  console.log(`drill.js ${drill.length >> 10} kB, mundo.js ${mundo.length >> 10} kB`);
}
