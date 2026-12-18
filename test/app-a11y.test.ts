/**
 * **デスクトップの画面を、キーボードと読み上げで使えるか**（`app/`）。
 *
 * 2026-12-18。アクセシビリティを見直したとき、画面全体にフォーカスの印が無く、
 * 書き込みの道具・色・太さの「いま選んでいるもの」が、枠の色でしか伝わっていなかった
 * （読み上げには、どれを選んでいるかが届かない）。
 *
 * ここでは、印と指定が読み込まれていることと、選ぶボタンが選んだ状態を
 * `aria-pressed` で伝えていることを見る。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (path: string) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');

describe('デスクトップの画面のアクセシビリティ（app/）', () => {
  it('**フォーカスの印と、動きを減らす指定が読み込まれている**', () => {
    assert.match(read('main.ts'), /import '\.\/a11y\.css';/);
    const css = read('a11y.css');
    assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px/);
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('**選ぶボタンは、選んだ状態を aria-pressed で伝える**（色や枠だけに頼らない）', () => {
    const app = read('App.svelte');
    for (const pressed of [
      'aria-pressed={markupOpen}',
      'aria-pressed={session.markupTool === tool}',
      'aria-pressed={session.markupColor === key}',
      'aria-pressed={session.markupWidth === key}',
    ]) {
      assert.ok(app.includes(pressed), `${pressed} が無い`);
    }
  });

  it('**文字だけのボタンが無いボタン（色・太さ・拡大縮小）には、読み上げ用の名前がある**', () => {
    const app = read('App.svelte');
    assert.match(app, /class="swatch"[^>]*aria-label=\{colorName\[key\]\}/s);
    assert.match(app, /<span class="sr">\{widthName\[key\]\}<\/span>/);
    assert.match(app, /aria-label=\{m\.zoomOut\}/);
    assert.match(app, /aria-label=\{m\.zoomIn\}/);
  });
});

/**
 * **画面の文字の色が、どの地の上でも 4.5:1 以上か**（`app/tokens.css`）。
 *
 * 色は姉妹アプリ（md-business）から写す。2026-12-18、`--text-tertiary` が
 * 明 2.75:1・暗 3.63:1 だったのを、姉妹側が 4.5:1 以上の値に変え、それを写した。
 * 写し間違いや、姉妹側の値が戻ったときに気づけるよう、ここでも測る。
 */
describe('画面の文字の色の濃さ（app/tokens.css）', () => {
  const tokens = readFileSync(new URL('../app/tokens.css', import.meta.url), 'utf8');
  const pair = (name: string): [string, string] => {
    const m = tokens.match(new RegExp(`--${name}:\\s*light-dark\\((#[0-9a-fA-F]{6}),\\s*(#[0-9a-fA-F]{6})\\)`));
    assert.ok(m, `--${name} が light-dark(#…, #…) で見つからない`);
    return [m[1]!, m[2]!];
  };
  const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  };
  const contrast = (a: string, b: string): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  for (const [scheme, side] of [['明るい配色', 0], ['暗い配色', 1]] as const) {
    it(`**${scheme}：文字 3 色 × 地 5 色がすべて 4.5:1 以上**（WCAG 2.2 1.4.3）`, () => {
      const short: string[] = [];
      for (const fg of ['text-primary', 'text-secondary', 'text-tertiary']) {
        for (const bg of ['bg-app', 'bg-subtle', 'bg-sunken', 'bg-elevated', 'bg-hover']) {
          const ratio = contrast(pair(fg)[side], pair(bg)[side]);
          if (ratio < 4.5) short.push(`--${fg} on --${bg}: ${ratio.toFixed(2)}:1`);
        }
      }
      assert.deepEqual(short, []);
    });
  }
});
