/**
 * **描いてあるのに、画用紙の外にあるもの。**
 *
 * 2026-09-15。テーピングの図で足の輪郭を閉じた曲線で描こうとして、
 * **画用紙がその輪郭を無視して小さいまま**になっているのに気づいた。
 * そこから見本ぜんぶを数えたら、**同じ形の落ち方が 5 種類**出てきた。
 *
 * | 何が | どこで見つかったか |
 * |---|---|
 * | 辺の通り道 | 見本 07（稟議の流れ）—— 差し戻しの線が **52px 手前で切れて**いた |
 * | 範囲の円 | 見本 30 —— 紹介文が「クレーンの作業半径つき」なのに**円が切れて**いた |
 * | レベルの名前 | 見本 42・43 —— 断面図の「GL±0」が**矢印の先だけ**残っていた |
 * | 通り芯の符号 | 見本 27・28・31 —— **上の X1〜X6 が 1 つも描かれていなかった** |
 * | 通り芯の位置 | 見本 71 —— 右端の時刻「9:00」が紙の **43px 外**にあった |
 * | 囲みの名前 | 見本 39 —— 経絡の名前が紙の **110px 外**まで伸びていた |
 *
 * **数の検査はどれも 0 のままだった。** 交差も、重なりも、隠れたラベルも鳴らない。
 * **「紙の外にある」を誰も見ていなかった。**
 *
 * だからここで見る。**個別に直すだけでは、次に別の形で戻ってくる。**
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { PAPER_MARGIN, overlappingInk } from '../src/render.ts';

const DIR = 'examples/gallery';

/**
 * `src/layout.ts` の `labelWidth` と同じ物差し。
 *
 * **SVG の中の字は逃がしてある**（`&quot;` `&amp;`）。
 * 逃がしたままの姿で数えると、`"` 1 文字が 6 文字ぶんになり、
 * **実際より広い矩形**ができる —— 2026-09-16、フィート表記の
 * `13'-0" x 11'-0"` が、隣の字と重なっていると誤って言われた。
 */
function widthOf(text: string, font: number): number {
  const plain = text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
  let units = 0;
  for (const ch of plain) units += /[ -~｡-ﾟ]/.test(ch) ? 1 : 2;
  return units * font * 0.55;
}

interface Sheet {
  name: string;
  body: string;
  w: number;
  h: number;
  /** 紙の左上（紙を決めた図は余白のぶん負）。 */
  x0: number;
  y0: number;
}

function sheets(): Sheet[] {
  const out: Sheet[] = [];
  for (const name of readdirSync(DIR).filter((f) => f.endsWith('.svg'))) {
    const body = readFileSync(`${DIR}/${name}`, 'utf8');
    // **図そのものの viewBox を読む**（`<defs>` の矢印の印の viewBox を拾わない）。
    // 紙を決めた図（`paper:`）は、viewBox が余白のぶん負から始まる —— 紙の右下まで見る。
    const head = /<svg\b[^>]*>/.exec(body)?.[0] ?? '';
    const found = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(head);
    if (found === null) continue;
    const [x, y, w, h] = found.slice(1).map(Number) as [number, number, number, number];
    /**
     * **紙の余白の内側で測る**（2026-12-16）。
     *
     * 紙を決めていない図は、中身を `data-margin` だけ内へずらして紙を四方へ広げる（`PAPER_MARGIN`）。
     * 中身の座標はずらす前のままなので、**余白を引いた広さ**の中に収まっていれば、
     * 縁まで少なくとも余白ぶん空いている。広げた紙で測ると、余白へはみ出しても通ってしまう。
     */
    const margin = Number(/<g data-margin="([\d.]+)"/.exec(body)?.[1] ?? 0);
    out.push({ name, body, w: x + w - 2 * margin, h: y + h - 2 * margin, x0: Math.min(0, x), y0: Math.min(0, y) });
  }
  return out;
}

describe('見本の中身が、画用紙の中に収まっている', () => {
  /**
   * **縁ぎりぎりに描かない**（2026-12-16）。
   *
   * 中身の外周で紙を切っていたので、通り芯の丸や注記が紙の縁に接していた。
   * 人は縁ぎりぎりの図を正常と思わない —— 見切れているのでは、と余計な心配が生まれる（実物を見た人の指摘）。
   * 紙を決めていない図は、すべて四方に `PAPER_MARGIN` の余白を持つ。
   */
  it('**紙を決めていない図は、四方に余白を持つ**', () => {
    const bare: string[] = [];
    for (const sheet of sheets()) {
      if (/data-paper-size=/.test(sheet.body)) continue;
      if (!new RegExp(`<g data-margin="${PAPER_MARGIN}"`).test(sheet.body)) bare.push(sheet.name);
    }
    assert.deepEqual(bare, []);
  });

  it('**文字が紙からはみ出していない**', () => {
    const over: string[] = [];
    for (const sheet of sheets()) {
      // 透かし（`src/watermark.ts`）は紙の対角に沿って回してあり、回す前の幅では測れない
      const body = sheet.body.replace(/<g data-name="watermark"[^>]*>[\s\S]*?<\/g>/g, '');
      for (const m of body.matchAll(
        /<text x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>([^<]*)<\/text>/g,
      )) {
        // 回した文字は、この当たり判定では測れない（`src/write.ts`）。
        if (m[3]!.includes('rotate')) continue;
        const x = Number(m[1]);
        const y = Number(m[2]);
        const font = Number(/font-size="([\d.]+)"/.exec(m[3]!)?.[1] ?? 12);
        const anchor = /text-anchor="(\w+)"/.exec(m[3]!)?.[1] ?? 'start';
        const w = widthOf(m[4]!, font);
        const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
        // 紙を決めた図は、viewBox が余白のぶん負から始まる（出典は下の余白に刷る）
        if (left < sheet.x0 - 1 || left + w > sheet.w + 1 || y > sheet.h + 1 || y - font < sheet.y0 - 1) {
          over.push(`${sheet.name}: ${JSON.stringify(m[4]).slice(0, 34)}`);
        }
      }
    }
    assert.deepEqual(over, [], '紙の外に文字がある');
  });

  it('**符号の丸が紙からはみ出していない**', () => {
    const over: string[] = [];
    for (const sheet of sheets()) {
      /**
       * **作図の跡（`data-trace`）だけは、紙から出てよい**（2026-09-15）。
       *
       * 分廻しを回した跡や、半径 1,794 の大円は**字や紋の何倍もある。**
       * 紙に入れると主役が豆粒になるので、実物の作図プレートも跡は紙から出ている。
       * **「描いたのに切れた」ではなく、「切れることを決めてある」もの。**
       */
      const body = sheet.body.replace(/<g data-trace="1"[\s\S]*?<\/g>/g, '');
      for (const m of body.matchAll(/<circle cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)"/g)) {
        const cx = Number(m[1]);
        const cy = Number(m[2]);
        const r = Number(m[3]);
        if (cx - r < -1 || cy - r < -1 || cx + r > sheet.w + 1 || cy + r > sheet.h + 1) {
          over.push(`${sheet.name}: 丸 ${cx},${cy} r=${r} / ${sheet.w}x${sheet.h}`);
        }
      }
    }
    assert.deepEqual(over, [], '紙の外に符号の丸がある');
  });

  /**
   * **紙の上で、文字どうしが重なっていない**（2026-09-15）。
   *
   * ## なぜ SVG を見るのか
   *
   * `overlappingText`（`src/names.ts`）は**節の文字どうし**しか見ていない。
   * 通り芯の符号・レベル名・寸法の数値・範囲の注記・図の名前は、
   * どれも描く側（`src/dimensions.ts` / `src/render.ts`）が置いているので、
   * **観測値からは丸ごと抜けている。**
   *
   * 課題 14 に「毎回手で避けるようになったら検査を足す」と書いてあり、
   * **2 周続けて手で避けた**ので足した（見本 129〜131 の組み直し）。
   *
   * **同じ幾何を 2 か所に書かない。** 描いた結果を数えれば、
   * どこが置いたかに関わらず全部入る —— 実装がずれようがない。
   *
   * ## 出てきたもの（131 枚で 4 組）
   *
   * | 見本 | 何が重なっていたか |
   * |---|---|
   * | 21 テーブルの関係 | **囲みと節が同じ id** で、囲みの名前が同じ場所に 2 回（`id-shared-with-group` を足した） |
   * | 31 座席図 | 囲みの名前が長く、**通り芯の符号 Y1** に届いていた |
   * | 39 経絡と経穴 | **囲みの名前 2 つ**が横に並んでぶつかっていた |
   * | 93 花火大会の保安距離図 | 中州の名前が、**範囲の円の注記 `R=120 m`** にぶつかっていた |
   *
   * **どれも数の検査は 0 のままだった。**
   *
   * ## 判定は `src/render.ts` へ移した（2026-09-17）
   *
   * ここにあった当たり判定は、**テストの中にしか無かった。**
   * 自分の図を描く人は `pnpm validate` しか持っていないので、
   * 符号と名前が重なって「HAHLU」と出ても、**誰も言ってくれなかった**（見本 163）。
   * `overlappingInk` を product 側に置き、検証とここで**同じ関数**を呼ぶ。
   */
  it('**文字どうしが重なっていない**（符号・寸法・図の名前も含めて）', () => {
    const over: string[] = [];
    for (const sheet of sheets()) {
      for (const [a, b] of overlappingInk(sheet.body)) {
        over.push(`${sheet.name}: ${JSON.stringify(a.text)} × ${JSON.stringify(b.text)}`);
      }
    }
    assert.deepEqual(over, []);
  });

  it('**通り芯が文字を横切っていない**', () => {
    const over: string[] = [];
    for (const sheet of sheets()) {
      const datum = [...sheet.body.matchAll(/<g data-grid="true">([\s\S]*?)<\/g>/g)]
        .map((m) => m[1]!)
        .join('');
      if (datum === '') continue;
      const chains = [
        ...datum.matchAll(
          /<line x1="(-?[\d.]+)" y1="(-?[\d.]+)" x2="(-?[\d.]+)" y2="(-?[\d.]+)"[^>]*stroke-dasharray="14 3 3 3"/g,
        ),
      ].map((m) => ({ x1: Number(m[1]), y1: Number(m[2]), x2: Number(m[3]), y2: Number(m[4]) }));
      // **下地を敷いてある文字は、線が切れている**（寸法の数値・符号の丸）。
      const plates = [
        ...sheet.body.matchAll(
          /<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="#[0-9a-fA-F]+"\/>/g,
        ),
      ].map((m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) }));
      const rings = [
        ...sheet.body.matchAll(/<circle cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)" fill="#[0-9a-fA-F]+" stroke=/g),
      ].map((m) => ({
        x: Number(m[1]) - Number(m[3]),
        y: Number(m[2]) - Number(m[3]),
        w: Number(m[3]) * 2,
        h: Number(m[3]) * 2,
      }));
      const covers = [...plates, ...rings];
      for (const m of sheet.body.matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>([^<]*)<\/text>/g)) {
        if (m[3]!.includes('rotate') || m[4]!.trim() === '') continue;
        const font = Number(/font-size="([\d.]+)"/.exec(m[3]!)?.[1] ?? 12);
        const anchor = /text-anchor="(\w+)"/.exec(m[3]!)?.[1] ?? 'start';
        const w = widthOf(m[4]!, font);
        const x = Number(m[1]);
        const y = Number(m[2]);
        const box = {
          x: anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x,
          y: y - font,
          w,
          h: font,
        };
        const covered = covers.some(
          (c) =>
            c.x <= box.x + 1 &&
            c.y <= box.y + 2 &&
            c.x + c.w >= box.x + box.w - 1 &&
            c.y + c.h >= box.y + box.h - 2,
        );
        if (covered) continue;
        for (const c of chains) {
          const vertical = Math.abs(c.x1 - c.x2) < 0.5;
          const hit = vertical
            ? c.x1 > box.x + 1 &&
              c.x1 < box.x + box.w - 1 &&
              Math.min(c.y1, c.y2) < box.y + box.h - 1 &&
              Math.max(c.y1, c.y2) > box.y + 1
            : Math.abs(c.y1 - c.y2) < 0.5 &&
              c.y1 > box.y + 1 &&
              c.y1 < box.y + box.h - 1 &&
              Math.min(c.x1, c.x2) < box.x + box.w - 1 &&
              Math.max(c.x1, c.x2) > box.x + 1;
          if (hit) {
            over.push(`${sheet.name}: ${JSON.stringify(m[4]).slice(0, 34)}`);
            break;
          }
        }
      }
    }
    assert.deepEqual(over, [], '通り芯が文字を横切っている');
  });

  it('**線が紙からはみ出していない**', () => {
    const over: string[] = [];
    for (const sheet of sheets()) {
      for (const m of sheet.body.matchAll(
        /<line x1="(-?[\d.]+)" y1="(-?[\d.]+)" x2="(-?[\d.]+)" y2="(-?[\d.]+)"/g,
      )) {
        const xs = [Number(m[1]), Number(m[3])];
        const ys = [Number(m[2]), Number(m[4])];
        if (Math.min(...xs) < -1 || Math.max(...xs) > sheet.w + 1) {
          over.push(`${sheet.name}: 線 x ${xs.join('→')} / ${sheet.w}`);
        }
        if (Math.min(...ys) < -1 || Math.max(...ys) > sheet.h + 1) {
          over.push(`${sheet.name}: 線 y ${ys.join('→')} / ${sheet.h}`);
        }
      }
    }
    assert.deepEqual(over, [], '紙の外に線がある');
  });
});
