// Puts the whole game in dist/ as static files, for any web host. Usage: npm run build
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bake, IDS } from './bake.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** What is copied, and its place in the build. Everything else in the repository stays out. */
const FILES = [
  ...['index.html', 'sounds.html', 'style.css', 'src', 'assets'].map(f => [f, f]),
  ...IDS.map(id => [`build/${id}.bin`, `models/${id}.bin`]),
  ...['three.module.js', 'three.core.js'].map(f => [`node_modules/three/build/${f}`, `lib/${f}`]),
  ['node_modules/three/LICENSE', 'lib/three-LICENSE.txt'],
];

/**
 * Web hosts let browsers keep files for a while, so after an update a browser could mix old files with new ones. To prevent
 * that, the address of every file ends in a code that changes with its contents. The pages get an import map with these
 * addresses, so the modules can go on using plain paths. A module finds any other file with import.meta.resolve, which
 * uses the map too.
 */
async function addVersions(folder) {
  const files = (await readdir(folder, { recursive: true })).map(f => f.replaceAll('\\', '/')).filter(f => /\.(js|css|bin|mp3)$/.test(f)).sort();
  const imports = {};
  for (const f of files) {
    const code = createHash('sha256').update(await readFile(join(folder, f))).digest('hex').slice(0, 10);
    imports['./' + f] = `./${f}?v=${code}`;
  }
  imports.three = imports['./lib/three.module.js'];
  const map = `<script type="importmap">${JSON.stringify({ imports })}</script>\n`;
  for (const page of ['index.html', 'sounds.html']) {
    const html = (await readFile(join(folder, page), 'utf8'))
      .replace(/<script type="importmap">.*?<\/script>\n/s, '')
      .replace('<script type="module"', () => map + '<script type="module"')
      .replace(/(src|href)="([^"]+)"/g, (all, name, path) => (imports['./' + path] ? `${name}="${imports['./' + path].slice(2)}"` : all));
    await writeFile(join(folder, page), html);
  }
}

/** Builds into a folder. The old build stays in place until the new one is complete. */
export async function build(out) {
  await bake();
  const fresh = out + '.new', old = out + '.old';
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  for (const [from, to] of FILES) {
    await cp(join(root, from), join(fresh, to), { recursive: true, mode: constants.COPYFILE_FICLONE, filter: f => basename(f) !== '.DS_Store' });
  }
  await addVersions(fresh);
  return {
    fresh,
    /** Puts the new build in place of the old one. */
    async finish() {
      await rm(old, { recursive: true, force: true });
      await rename(out, old).catch(e => { if (e.code !== 'ENOENT') throw e; });
      await rename(fresh, out);
      await rm(old, { recursive: true, force: true });
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dev = process.argv[2] === '--dev', out = join(root, dev ? 'dev' : 'dist');
  const { fresh, finish } = await build(out);
  if (dev) {
    // Only this copy reloads itself. tools/reload.js runs in the page and watches version.txt.
    await cp(join(root, 'tools/reload.js'), join(fresh, 'reload.js'));
    await writeFile(join(fresh, 'version.txt'), String(Date.now()));
    for (const page of ['index.html', 'sounds.html']) await writeFile(join(fresh, page), '<script type="module" src="reload.js"></script>\n', { flag: 'a' });
  }
  await finish();
  console.log(`The game is in ${out}`);
}
