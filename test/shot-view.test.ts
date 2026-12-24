/**
 * **`pnpm shot` の撮る範囲と縦横比**（`scripts/shot-view.mjs`）。
 *
 * 紙を決めた図は viewBox が負の数から始まる。以前はそこで `--crop` と縦横比が黙って効かなかった。
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

// @ts-expect-error 撮る道具は .mjs（型を持たない）
import { framed } from '../scripts/shot-view.mjs';

const PAPER = '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="-37.8 -37.8 1587.4 1122.5"><defs><pattern viewBox="0 0 10 10"/></defs></svg>';
const PLAIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"></svg>';

describe('撮る範囲（framed）', () => {
  it('**紙の図（viewBox が負の数から始まる）でも、縦横比を外の viewBox から出す**', () => {
    assert.equal(framed(PAPER, null).ratio, 1122.5 / 1587.4);
    assert.equal(framed(PLAIN, null).ratio, 0.5);
  });

  it('**紙の図でも --crop が効き、中の模様の viewBox は変えない**', () => {
    const out = framed(PAPER, [30, 60, 500, 250]);
    assert.match(out.svg, /^<svg [^>]*viewBox="30 60 500 250"/);
    assert.match(out.svg, /<pattern viewBox="0 0 10 10"\/>/);
    assert.equal(out.ratio, 0.5);
  });

  it('読めない crop は図ぜんたいで撮る', () => {
    assert.equal(framed(PLAIN, [1, Number.NaN, 3, 4]).svg, PLAIN);
  });
});
