/**
 * **README に書いた数が、実物と合っているか。**
 *
 * 2026-09-14 の一晩で、見本の枚数を **3 回**手で直した（93 → 94 → 95 → 96 → 97）。
 * 検査の件数は **1 件ずれたまま**だった（57 と書いてあって、実際は 58）。
 *
 * **古い文書は、無い文書より悪い**。
 * 手で数える限り、また必ずずれるので、**数だけは機械に数えさせる。**
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';

/** 検査の種類。**`validate` と、置いたあとに出すもの（`cli`）の両方。** */
function checkCodes(): Set<string> {
  const found = new Set<string>();
  for (const file of ['src/validate.ts', 'src/cli.ts', 'src/basis.ts']) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    // **改行をまたいでも数える。** 引数を折り返した呼び出しを数え落として、
    // 検査を 1 つ足した日に「実物は 83」と言われた（2026-09-20）。
    for (const m of text.matchAll(/add\(\s*'(?:warning|error)',\s*'([a-z-]+)'/g)) found.add(m[1]!);
    for (const m of text.matchAll(/code: '([a-z-]+)'/g)) found.add(m[1]!);
  }
  return found;
}

function samples(): string[] {
  const dir = new URL('../examples/gallery/', import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith('.zumen.yaml'));
}

/**
 * **数を書いてある場所は、README だけではなかった**（2026-09-19）。
 *
 * 見本の枚数は 13 か所に書いてあるのに、**守られていたのは README.md の 2 行だけ**だった。
 * 残り 11 か所は手で直していて、実際に古くなっていた ——
 * README.ja.md の「開いている口は 14 個」は、口が 15 個になってからしばらくそのままだった。
 *
 * **手で直す場所は、いつか必ずずれる。** 書いてある場所を全部、機械に数えさせる。
 */
// @ts-expect-error 組み立て用のスクリプトは型を持たない
import { QUOTES } from '../scripts/quoted-numbers.mjs';

const QUOTED = QUOTES as [string, RegExp, string][];

describe('数を書いてある場所は、どこも実物と合っている', () => {
  it('**13 か所以上ある。README だけ見ていると、残りが古くなる**', async () => {
    const { DOORS } = await import('../src/about.ts');
    const truth: Record<string, number> = {
      samples: samples().length,
      checks: checkCodes().size,
      doors: DOORS.length,
    };
    const wrong: string[] = [];
    for (const [file, re, what] of QUOTED) {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
      const said = re.exec(text);
      if (said === null) {
        wrong.push(`${file}: 「${what}」を書いた場所が見つからない（${re}）`);
        continue;
      }
      if (Number(said[1]) !== truth[what]) {
        wrong.push(`${file}: ${what} が ${said[1]}、実物は ${truth[what]}`);
      }
    }
    // **落ちたときに、直し方まで言う。** 数は機械が書くものなので、手で直させない。
    assert.deepEqual(wrong, [], '`pnpm gallery` を走らせると、書いてある数を実物に合わせます');
  });
});

describe('README の数', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  it('**見本の枚数が合っている**', () => {
    const said = readme.match(/(\d+) example drawings/);
    assert.ok(said !== null, 'README に見本の枚数が書かれていない');
    assert.equal(Number(said[1]), samples().length);
  });

  it('**検査の件数が合っている**', () => {
    const said = readme.match(/A validator \((\d+) checks\)/);
    assert.ok(said !== null, 'README に検査の件数が書かれていない');
    assert.equal(Number(said[1]), checkCodes().size);
  });
});

/**
 * **仕様に書いていない検査は、別の実装から見えない。**
 *
 * 仕様（`spec/zumen-format-v1.md`）は
 * **別の実装が同じファイルを読み書きできる**ように書いてある文書。
 * 検査の一覧に抜けがあると、その実装は同じ指摘を出せない。
 *
 * 2026-09-14 に測ったら、**58 件のうち 22 件が仕様に載っていなかった。**
 */
describe('仕様に、検査がぜんぶ載っている', () => {
  it('**検査の印が、仕様の表に書いてある**', () => {
    const spec = readFileSync(new URL('../spec/zumen-format-v1.md', import.meta.url), 'utf8');
    const missing = [...checkCodes()].filter((code) => !spec.includes(`\`${code}\``)).sort();
    assert.deepEqual(missing, []);
  });
});

/**
 * **日本語版の README の数も、実物と合っているか。**
 *
 * 英語版だけ直して日本語版を忘れる、が実際に起きた ——
 * 2026-09-15 に測ったら、日本語版は**まだ「23 枚」**と書いてあった（実際は 107 枚）。
 */
describe('README.ja の数', () => {
  it('**見本の枚数が合っている**', () => {
    const readme = readFileSync(new URL('../README.ja.md', import.meta.url), 'utf8');
    const said = readme.match(/\*\*(\d+) 枚を \[`examples\/gallery\/`\]/);
    assert.ok(said !== null, 'README.ja に見本の枚数が書かれていない');
    assert.equal(Number(said[1]), samples().length);
  });
});

