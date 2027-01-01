// Puts the whole game in dist/ as static files, for any web host. Usage: npm run build
import { constants } from 'node:fs';
import { cp, mkdir, rename, rm, writeFile } from 'node:fs/promises';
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

/** Builds into a folder. The old build stays in place until the new one is complete. */
export async function build(out) {
  await bake();
  const fresh = out + '.new', old = out + '.old';
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  for (const [from, to] of FILES) {
    await cp(join(root, from), join(fresh, to), { recursive: true, mode: constants.COPYFILE_FICLONE, filter: f => basename(f) !== '.DS_Store' });
  }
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
