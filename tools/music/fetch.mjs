// Downloads the recordings listed in library.mjs into build/vsco2/ (150 MB, not in git). Files already there are kept.
import { existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMIT, files, REPOSITORY } from './library.mjs';

export const recordings = new URL('../../build/vsco2/', import.meta.url);

const queue = files.map(f => [f, fileURLToPath(new URL(encodeURIComponent(f).replaceAll('%2F', '/'), recordings))]).filter(([, to]) => !existsSync(to));
const total = queue.length;
console.log(`${files.length - total} of ${files.length} recordings are here already`);

async function worker() {
  for (let job; (job = queue.shift());) {
    const [file, to] = job;
    const url = `https://raw.githubusercontent.com/${REPOSITORY}/${COMMIT}/${file.split('/').map(encodeURIComponent).join('/')}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to + '.part', Buffer.from(await res.arrayBuffer()));
    await rename(to + '.part', to);
    console.log(`${total - queue.length}/${total} ${file}`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
console.log('Done');
