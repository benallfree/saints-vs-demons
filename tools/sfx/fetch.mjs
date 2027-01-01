// Downloads the recordings listed in library.mjs into build/sfx/ (38 MB, not in git). Files already there are kept.
import { existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { locate, recordings } from './library.mjs';

export const folder = fileURLToPath(new URL('../../build/sfx/', import.meta.url));

const queue = recordings.map(locate).filter(r => !existsSync(folder + r.file)), total = queue.length;
console.log(`${recordings.length - total} of ${recordings.length} recordings are here already`);

async function worker() {
  for (let job; (job = queue.shift());) {
    const to = folder + job.file, res = await fetch(job.url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${res.status} for ${job.url}`);
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to + '.part', Buffer.from(await res.arrayBuffer()));
    await rename(to + '.part', to);
    console.log(`${total - queue.length}/${total} ${job.file}`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
