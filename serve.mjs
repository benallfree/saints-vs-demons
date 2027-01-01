// Serves the built game on this computer only, as a static host would. Usage: npm start, or PORT=9000 npm start
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.txt': 'text/plain', '.md': 'text/plain' };
const isFile = f => statSync(f, { throwIfNoEntry: false })?.isFile();

/** Serves one of the folders in the repository. */
export function serve(folder, port = Number(process.env.PORT ?? 5180)) {
  const root = fileURLToPath(new URL(folder + '/', import.meta.url));
  if (!isFile(join(root, 'index.html'))) {
    console.error(`There is no build in ${folder}/. Run this first: npm run build`);
    process.exit(1);
  }
  const server = createServer((req, res) => {
    let path;
    try {
      path = normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)).replace(/^[/\\]+/, '') || 'index.html';
    } catch {
      path = '';
    }
    const file = join(root, path);
    if (path.startsWith('..') || path.includes('\0') || !isFile(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-cache' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  server.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Choose another with PORT=${port + 1}` : e.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => console.log(`Saints versus Demons: http://localhost:${port}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) serve('dist');
