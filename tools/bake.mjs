// Sculpts the fighters and saves them in build/. A fighter is only redone when its files have changed.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { join, pack } from './sculpt/engine.mjs';

const WORKERS = Math.max(2, Math.min(8, availableParallelism() - 2)), IDS = ['tolliver', 'skarn', 'teresa', 'joan', 'michael', 'pio', 'patrick', 'francis', 'wolf'];
const out = new URL('../build/', import.meta.url);
const load = id => import(`./sculpt/${id}.mjs`);

function stamp(id) {
  const h = createHash('sha256');
  const own = readFileSync(new URL(`sculpt/${id}.mjs`, import.meta.url), 'utf8');
  h.update(own);
  for (const f of ['bake.mjs', 'sculpt/engine.mjs', 'sculpt/rest.mjs', ...['parts', 'head'].filter(f => own.includes(`'./${f}.mjs'`)).map(f => `sculpt/${f}.mjs`)]) h.update(readFileSync(new URL(f, import.meta.url)));
  return h.digest('hex');
}
const upToDate = id => {
  try {
    return readFileSync(new URL(id + '.stamp', out), 'utf8') === stamp(id);
  } catch {
    return false;
  }
};

/** Sculpts the fighters that changed, or only those in the list. */
export async function bake(only = IDS) {
  const ids = only.filter(id => !upToDate(id));
  if (!ids.length) return;
  console.log(`Sculpting ${ids.join(' and ')}. This only happens after a change to the models.`);
  mkdirSync(out, { recursive: true });
  const start = Date.now(), jobs = [], made = {};
  for (const id of ids) {
    made[id] = {};
    for (const [part, list] of Object.entries((await load(id)).pieces)) {
      made[id][part] = [];
      list.forEach((_, i) => jobs.push({ id, part, i }));
    }
  }
  // The bodies and heads take longest, so they go first.
  jobs.sort((a, b) => (b.part === 'body') - (a.part === 'body') || a.i - b.i);
  await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url));
    const next = () => (jobs.length ? w.postMessage(jobs.shift()) : w.terminate().then(done));
    w.on('error', fail).on('message', ({ id, part, i, mesh }) => {
      made[id][part][i] = mesh;
      next();
    });
    next();
  })));
  for (const id of ids) {
    const parts = Object.fromEntries(Object.entries(made[id]).map(([name, list]) => [name, join(list)]));
    const data = pack(parts, (await load(id)).rest);
    writeFileSync(new URL(id + '.bin', out), data);
    writeFileSync(new URL(id + '.stamp', out), stamp(id));
    const triangles = Object.values(parts).reduce((n, p) => n + p.index.length / 3, 0);
    console.log(`  ${id}: ${Math.round(triangles / 1000)}k triangles, ${(data.length / 1e6).toFixed(1)} MB`);
  }
  console.log(`Done in ${((Date.now() - start) / 1000).toFixed(1)} s`);
}

if (!isMainThread) {
  parentPort.on('message', async job => parentPort.postMessage({ ...job, mesh: (await load(job.id)).pieces[job.part][job.i]() }));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) await bake(process.argv.length > 2 ? process.argv.slice(2) : IDS);
