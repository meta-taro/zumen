/**
 * **README と紹介ページが、いまの版に追いついていること。**
 *
 * 0.8.0 で mac の配布物が 1 本になったのに、README だけ「次の版から」のまま残った。
 * 版を出すときは `pnpm release:check`（`pnpm version:set` の最後と、タグの CI）が止めるが、
 * **出したあとの develop でも同じ形を保つ**ために、ふだんのテストでも見る。
 * 「次の版から」と書きたくなったら、それは CHANGELOG の「未リリース」に書く。
 */
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SCRIPT = join(ROOT, 'scripts/release-check.mjs');
const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version as string;

describe('README と紹介ページの確かめ（release:check）', () => {
  it('**いまの版で、機械で見られるものが全部合っている**', () => {
    const r = spawnSync('node', [SCRIPT, version], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  it('**「次の版から」が残っていたら 1 で止める**', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zumen-release-'));
    try {
      for (const name of ['package.json', 'CHANGELOG.md', 'README.md', 'README.ja.md', 'scripts/release-check.mjs']) {
        cpSync(join(ROOT, name), join(dir, name), { recursive: true });
      }
      writeFileSync(join(dir, 'README.md'), `${readFileSync(join(dir, 'README.md'), 'utf8')}\nfrom the next release, it will be signed.\n`);
      const r = spawnSync('node', [join(dir, 'scripts/release-check.mjs'), version], { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stdout, /from the next release/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('**出す版より新しい版数を書いていたら 1 で止める**', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zumen-release-'));
    try {
      for (const name of ['package.json', 'CHANGELOG.md', 'README.md', 'README.ja.md', 'scripts/release-check.mjs']) {
        cpSync(join(ROOT, name), join(dir, name), { recursive: true });
      }
      writeFileSync(join(dir, 'README.ja.md'), `${readFileSync(join(dir, 'README.ja.md'), 'utf8')}\nv99.0.0 から署名します。\n`);
      const r = spawnSync('node', [join(dir, 'scripts/release-check.mjs'), version], { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stdout, /v99\.0\.0/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
