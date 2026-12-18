/**
 * **紹介ページの文字が、背景の上で読めるか**（`site/style.css`）。
 *
 * 2026-12-18。アクセシビリティを見直したとき、いちばん薄い文字の色（`--fg-3`）が
 * 明るい配色で 2.75:1、暗い配色で 3.63:1 だった。WCAG 2.2 の 1.4.3（AA）は、
 * 通常の大きさの文字に 4.5:1 以上を求める。**どの検査も色を見ていなかった。**
 *
 * だからここで、明暗どちらの配色でも、文字に使う色と、その文字が載る背景の
 * 組み合わせを全部測る。あわせて、キーボードで動く人のための
 * フォーカスの印と、動きを減らす設定が残っているかも見る。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');

/** `:root { … }` の中の `--名前: #rrggbb` を拾う。1 つ目が明るい配色、2 つ目が暗い配色。 */
function palettes(text: string): Array<Record<string, string>> {
  const blocks = [...text.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  return blocks.map((block) =>
    Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]])),
  );
}

/** WCAG 2.2 の相対輝度。 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT = ['fg', 'fg-2', 'fg-3', 'accent'];
const BACK = ['bg', 'bg-subtle', 'accent-bg'];

describe('紹介ページの読みやすさ（site/style.css）', () => {
  const [light, dark] = palettes(css);

  it('明るい配色と暗い配色の 2 つが読める', () => {
    assert.ok(light && dark, ':root が 2 つ（明・暗）見つからない');
    for (const p of [light!, dark!]) {
      for (const name of [...TEXT, ...BACK]) assert.ok(p[name], `--${name} が無い`);
    }
  });

  for (const [scheme, p] of [['明るい配色', light], ['暗い配色', dark]] as const) {
    it(`**${scheme}：文字の色はどの背景の上でも 4.5:1 以上**（WCAG 2.2 1.4.3）`, () => {
      const short: string[] = [];
      for (const fg of TEXT) {
        for (const bg of BACK) {
          const ratio = contrast(p![fg]!, p![bg]!);
          if (ratio < 4.5) short.push(`--${fg} on --${bg}: ${ratio.toFixed(2)}:1`);
        }
      }
      assert.deepEqual(short, []);
    });
  }

  it('**キーボードで動いたとき、どこにいるかが見える**（:focus-visible の印）', () => {
    assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px/);
  });

  it('**動きを減らす設定で、動きを止める**', () => {
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('**図の拡大は、キーボードでも開ける**（Tab で止まり、Enter か Space で開く）', () => {
    const js = readFileSync(new URL('../site/page.js', import.meta.url), 'utf8');
    assert.match(js, /img\.tabIndex = 0/);
    assert.match(js, /setAttribute\('role', 'button'\)/);
    assert.match(js, /setAttribute\('aria-label'/);
    assert.match(js, /event\.key !== 'Enter' && event\.key !== ' '/);
  });
});
