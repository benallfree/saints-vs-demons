import assert from 'node:assert/strict';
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
const text = f => readFileSync(join(out, f), 'utf8');

test('everything the pages and modules load is in the build', () => {
  const three = JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(text('index.html'))[1]).imports.three;
  for (const f of files.filter(f => /\.(js|html)$/.test(f))) {
    const wanted = f.endsWith('.html')
      ? [...text(f).matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]).filter(a => !a.startsWith('data:'))
      : [...text(f).matchAll(/^(?:import|export)\b[^;]*?from\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]|import\([^)]*?'(\.[^']+)'(?: : '(\.[^']+)')?\)/gm)].flatMap(m => m.slice(1).filter(Boolean));
    for (const a of wanted) {
      assert.ok(a === 'three' || /^[.\w]/.test(a) && !a.includes(':'), `${f} loads ${a}, which only works at the top of a site`);
      const to = a === 'three' ? join(out, three) : join(out, dirname(f), a);
      assert.ok(!relative(out, to).startsWith('..') && existsSync(to), `${f} loads ${a}, which isn't in the build`);
    }
  }
  for (const id of IDS) assert.ok(files.includes(join('models', id + '.bin')));
});

test('the build has the licenses, and nothing that is only for development', () => {
  for (const f of ['assets/sfx/CREDITS.md', 'assets/sfx/LICENSE-CC-BY-4.0.txt', 'assets/music/LICENSE-VSCO2.txt', 'lib/three-LICENSE.txt']) assert.ok(files.includes(f), f);
  assert.ok(!files.some(f => /reload|version\.txt|\.stamp$|\.test\.|\.mjs$/.test(f)));
  assert.ok(!readdirSync(temp).some(f => f !== 'dist'), 'no unfinished folders are left');
});

test('no file is over the 25 MB that some static hosts allow', () => {
  for (const f of files) assert.ok(statSync(join(out, f)).size < 25 * 1024 * 1024, f);
});
