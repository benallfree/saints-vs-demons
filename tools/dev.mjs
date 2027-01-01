// Builds into dev/ again whenever a file changes, and serves that folder. Usage: npm run dev, or PORT=9000 npm run dev
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '../serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Each build is a new process, so that it reads the changed sculpting code. */
const build = () => new Promise(done => spawn(process.execPath, ['tools/build.mjs', '--dev'], { cwd: root, stdio: 'inherit' }).on('exit', done));

let running = false, again = false, timer;
async function changed() {
  if (running) return void (again = true);
  running = true;
  do {
    again = false;
    if (await build()) console.log('The build failed, so the last good one stays. It runs again after the next change.');
  } while (again);
  running = false;
}
watch(root, { recursive: true }, (_, file) => {
  if (!file || !/^(src|assets|tools|index\.html|sounds\.html|style\.css)([/\\]|$)/.test(file)) return;
  clearTimeout(timer);
  timer = setTimeout(changed, 200);
});
await changed();
serve('dev');
