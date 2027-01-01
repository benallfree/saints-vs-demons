// Serves the game on this computer only. Usage: npm start, or PORT=9000 npm start
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bake } from './tools/bake.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT ?? 5180);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg' };
const allowed = ['index.html', 'sounds.html', 'style.css', 'src' + sep, 'assets' + sep, 'build' + sep, join('node_modules', 'three', 'build') + sep];

await bake();
const server = createServer((req, res) => {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)).replace(/^[/\\]+/, '') || 'index.html';
  } catch {
    path = '';
  }
  const file = join(root, path);
  const ok = allowed.some(a => path === a || (a.endsWith(sep) && path.startsWith(a)));
  if (!ok || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-cache' });
  createReadStream(file).pipe(res);
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Try: PORT=${port + 1} npm start` : e.message);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => console.log(`Saints versus Demons: http://localhost:${port}`));
