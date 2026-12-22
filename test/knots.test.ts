/**
 * **結び目の上下**（見本 440 本結びと縦結び）。
 *
 * 帯（`ribbon`）は後に書いたものが上を通る。結び目は交点の間で切った切れ端を並べて描くので、
 * **どの交点でどちらが上かは、正本の並び順だけで決まっている** —— 並べ違えても、どの検査も鳴らない。
 *
 * 最初の版は実際に並べ違えていた（2026-12-13、見直しで分かった）。
 * 2 つの交点で囲まれた二角形の両端で、**同じ色が 2 回続けて上**だった ——
 * それは重ねただけで、引けば外れる。本結びでも縦結びでもなかった。
 *
 * ここで確かめること（交点の名前は見本の説明と同じ）。
 *
 * - ①青の元×赤の折り返し ②青の端末×赤の折り返し ③赤の元×青の折り返し ④赤の端末×青の折り返し
 *   ⑤中央上 ⑥中央下（脚どうし）
 * - **二角形（①-⑤・⑤-③・④-⑥・⑥-②）の両端で、上が入れ替わる**
 * - 本結び：各ロープの 2 本が、相手の折り返しの同じ側を通る（①=②、③=④）
 * - 縦結び：分かれる（①≠②、③≠④）
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { parse } from 'yaml';

type Point = [number, number];
interface Piece {
  id: string;
  points: Point[];
  order: number;
}

const FILE = 'examples/gallery/440-本結びと縦結び.zumen.yaml';

function piecesOf(prefix: string): { a: Piece[]; b: Piece[] } {
  const doc = parse(readFileSync(FILE, 'utf8')) as { paths: { id: string; points: Point[]; ribbon?: number }[] };
  const ribbons = doc.paths.map((path, order) => ({ ...path, order })).filter((path) => path.ribbon !== undefined);
  return {
    a: ribbons.filter((path) => path.id.startsWith(`${prefix}-a`)),
    b: ribbons.filter((path) => path.id.startsWith(`${prefix}-b`)),
  };
}

/** 2 つの切れ端の芯が交わる点。 */
function hits(p: Piece, q: Piece): Point[] {
  const out: Point[] = [];
  for (let i = 0; i + 1 < p.points.length; i += 1) {
    for (let j = 0; j + 1 < q.points.length; j += 1) {
      const [a, b] = [p.points[i]!, p.points[i + 1]!];
      const [c, d] = [q.points[j]!, q.points[j + 1]!];
      const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(den) < 1e-9) continue;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
      const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

/**
 * 交点ごとに、上が青（A）か。**切れ端は 1 点ずつ重ねてあるので、同じ交点が 2 回出る** —— 2px 以内はまとめる。
 * 名前は結び目の中心からの位置で付ける（左上 ①・左下 ②・右上 ③・右下 ④・中央上 ⑤・中央下 ⑥）。
 */
function crossings(prefix: string): Record<string, boolean> {
  const { a, b } = piecesOf(prefix);
  const found: { at: Point; blueOver: boolean }[] = [];
  for (const p of a) {
    for (const q of b) {
      for (const at of hits(p, q)) {
        if (found.some((f) => Math.hypot(f.at[0] - at[0], f.at[1] - at[1]) < 2)) continue;
        found.push({ at, blueOver: p.order > q.order });
      }
    }
  }
  assert.equal(found.length, 6, `${prefix} の交点は 6 つのはず: ${found.length}`);
  const cx = found.reduce((sum, f) => sum + f.at[0], 0) / found.length;
  const cy = found.reduce((sum, f) => sum + f.at[1], 0) / found.length;
  const named: Record<string, boolean> = {};
  for (const f of found) {
    const dx = f.at[0] - cx;
    const top = f.at[1] < cy;
    const name = Math.abs(dx) < 20 ? (top ? '⑤' : '⑥') : dx < 0 ? (top ? '①' : '②') : top ? '③' : '④';
    named[name] = f.blueOver;
  }
  return named;
}

describe('結び目の上下（見本 440）', () => {
  for (const prefix of ['reef', 'granny']) {
    it(`**${prefix}：二角形の両端で、上が入れ替わる**（入れ替わらなければ、重ねただけで外れる）`, () => {
      const x = crossings(prefix);
      for (const [p, q] of [['①', '⑤'], ['⑤', '③'], ['④', '⑥'], ['⑥', '②']] as const) {
        assert.notEqual(x[p], x[q], `${p} と ${q} で同じ色が上: ${JSON.stringify(x)}`);
      }
    });
  }

  it('**本結び：各ロープの 2 本が、相手の折り返しの同じ側を通る**（①=② かつ ③=④）', () => {
    const x = crossings('reef');
    assert.equal(x['①'], x['②'], JSON.stringify(x));
    assert.equal(x['③'], x['④'], JSON.stringify(x));
  });

  it('**縦結び：2 本が相手の折り返しの両側に分かれる**（①≠② かつ ③≠④）', () => {
    const x = crossings('granny');
    assert.notEqual(x['①'], x['②'], JSON.stringify(x));
    assert.notEqual(x['③'], x['④'], JSON.stringify(x));
  });
});
