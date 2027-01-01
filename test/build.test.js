import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, test } from 'node:test';
import { build } from '../tools/build.mjs';
import { IDS } from '../tools/bake.mjs';

const temp = mkdtempSync(join(tmpdir(), 'saints-')), out = join(temp, 'dist');
await (await build(out)).finish();
after(() => rmSync(temp, { recursive: true }));
const files = readdirSync(out, { recursive: true }).filter(f => statSync(join(out, f)).isFile());
const importMap = page => JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(text(page))[1]).imports;
const text = f => readFileSync(join(out, f), 'utf8');

test('everything the pages and modules load is in the build', () => {
  const { three } = importMap('index.html');
  for (const f of files.filter(f => /\.(js|html)$/.test(f))) {
    const wanted = f.endsWith('.html')
      ? [...text(f).matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]).filter(a => !a.startsWith('data:'))
      : [...text(f).matchAll(/^(?:import|export)\b[^;]*?from\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]|import\([^)]*?'(\.[^']+)'(?: : '(\.[^']+)')?\)/gm)].flatMap(m => m.slice(1).filter(Boolean));
    for (const a of wanted) {
      assert.ok(a === 'three' || /^[.\w]/.test(a) && !a.includes(':'), `${f} loads ${a}, which only works at the top of a site`);
      const to = (a === 'three' ? join(out, three) : join(out, dirname(f), a)).replace(/\?v=\w+$/, '');
      assert.ok(!relative(out, to).startsWith('..') && existsSync(to), `${f} loads ${a}, which isn't in the build`);
    }
  }
  for (const id of IDS) assert.ok(files.includes(join('models', id + '.bin')));
});

test('the address of every file changes with its contents, so a browser never mixes an old file with new ones', () => {
  const address = f => `${f}?v=${createHash('sha256').update(readFileSync(join(out, f))).digest('hex').slice(0, 10)}`;
  const versioned = files.filter(f => /\.(js|css|bin|mp3)$/.test(f));
  for (const page of ['index.html', 'sounds.html']) {
    const map = importMap(page);
    for (const f of versioned) assert.equal(map['./' + f], './' + address(f));
    // The map only works if it comes before the first module.
    assert.ok(text(page).indexOf('importmap') < text(page).indexOf('type="module"'));
    for (const [, path] of text(page).matchAll(/(?:src|href)="([^":]+)"/g)) assert.equal(path, address(path.split('?')[0]));
  }
  // These ways to find a file don't use the map.
  for (const f of files.filter(f => /^src\/.*\.js$/.test(f))) assert.doesNotMatch(text(f), /new URL\([^)]*import\.meta\.url|fetch\(['"`]/, f);
});

test('the build has the licenses, and nothing that is only for development', () => {
  for (const f of ['assets/sfx/CREDITS.md', 'assets/sfx/LICENSE-CC-BY-4.0.txt', 'assets/music/LICENSE-VSCO2.txt', 'lib/three-LICENSE.txt']) assert.ok(files.includes(f), f);
  assert.ok(!files.some(f => /reload|version\.txt|\.stamp$|\.test\.|\.mjs$/.test(f)));
  assert.ok(!readdirSync(temp).some(f => f !== 'dist'), 'no unfinished folders are left');
});

test('no file is over the 25 MB that some static hosts allow', () => {
  for (const f of files) assert.ok(statSync(join(out, f)).size < 25 * 1024 * 1024, f);
});
