/** Turns the project into Vercel's Build Output format: static files for the CDN and one function for the rest. */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const out = '.vercel/output';
const fn = `${out}/functions/index.func`;
await rm(out, { recursive: true, force: true });
await mkdir(fn, { recursive: true });

await cp('dist/client', `${out}/static`, { recursive: true });
await rm(`${out}/static/index.html`); // the function serves the page, with its content and metadata filled in

await build({
  entryPoints: ['server/vercel.ts'],
  outfile: `${fn}/index.js`,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['sharp'],
  define: { __TEMPLATE__: JSON.stringify(await readFile('dist/client/index.html', 'utf8')) },
  footer: { js: 'module.exports = module.exports.default;' },
  logLevel: 'error',
});

// sharp has compiled parts that can't be bundled, so it is copied with everything it needs.
const done = new Set<string>();
async function copyPackage(name: string) {
  const from = path.join('node_modules', name);
  if (done.has(name) || !existsSync(from)) return;
  done.add(name);
  await cp(from, path.join(fn, 'node_modules', name), { recursive: true });
  const pkg = JSON.parse(await readFile(path.join(from, 'package.json'), 'utf8'));
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) await copyPackage(dep);
}
await copyPackage('sharp');

const json = (file: string, value: unknown) => writeFile(file, JSON.stringify(value, null, 2));
await json(`${fn}/package.json`, { type: 'commonjs' });
await json(`${fn}/.vc-config.json`, {
  runtime: `nodejs${process.versions.node.split('.')[0]}.x`,
  handler: 'index.js',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: 60,
  regions: ['bom1'], // Mumbai. Keep the database in the same place.
});
await json(`${out}/config.json`, {
  version: 3,
  routes: [
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/placeholders/(.*)', headers: { 'Cache-Control': 'public, max-age=86400' }, continue: true },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: '/index' },
  ],
});
console.log(`Vercel output ready (packages copied: ${[...done].join(', ')})`);
