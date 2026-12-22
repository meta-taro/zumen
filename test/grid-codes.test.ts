/**
 * **通り芯の符号の丸が、箱や注記に乗っていない**（2026-12-16）。
 *
 * 見本 134（梁の配筋図）で、断面図の X1・X2 の丸が上の表に乗っていた。
 * **数の検査はどれも 0 のままで、人が実物を見て見つけた。**
 * 文字どうし（`overlappingInk`）は丸を見ず、箱どうし（`straddles`）は丸を知らない。
 * 同じ形が見本 131・189・190 にもあった（刺網の題の表、点字ブロックと面付けの右の表）。
 *
 * 丸は図の外側へ置くので、紙ぜんたいの通り芯では箱に当たらない。
 * 当たるのは**図（`views`）の芯**だけなので、`views` を持つ見本だけを描いて数える。
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { layout } from '../src/layout.ts';
import { codesOverBoxes, render } from '../src/render.ts';

const DIR = 'examples/gallery';

async function hits(source: string): Promise<{ code: string; box: string }[]> {
  const placed = await layout(source);
  return codesOverBoxes(render(placed, 'light', 'safe', true), placed);
}

const VIEW = `version: 1
kind: placement
views:
  - id: v
    title: 断面
    at: { x: 100, y: 140 }
    size: { w: 100, h: 100 }
    grid:
      x:
        - { id: X1, at: 100 }
        - { id: X2, at: 200 }
nodes:
  - id: body
    label: ""
    at: { x: 100, y: 140 }
    size: { w: 100, h: 100 }
`;

describe('通り芯の符号の丸が、箱や注記に乗っていない', () => {
  it('図の上に置いた表に丸が乗ると、見つける', async () => {
    const source = `${VIEW}  - id: table
    label: 表の行
    at: { x: 60, y: 80 }
    size: { w: 300, h: 24 }
`;
    const found = await hits(source);
    assert.ok(found.some((f) => f.box === 'table' && f.code === 'X1'), JSON.stringify(found));
  });

  it('表を丸より上へ離せば、見つけない', async () => {
    const source = `${VIEW}  - id: table
    label: 表の行
    at: { x: 60, y: 0 }
    size: { w: 300, h: 24 }
`;
    assert.deepEqual(await hits(source), []);
  });

  it('枠の無い注記は、箱ではなく描いた文字で見る（見えない箱の空きに丸がかかっても読める）', async () => {
    const source = `${VIEW}  - id: note
    label: 注
    marker: none
    align: right
    at: { x: 190, y: 80 }
    size: { w: 200, h: 24 }
`;
    // 箱は X2 の丸にかかるが、字（「注」1 字・右寄せ）は箱の右端にあって丸から離れている
    assert.deepEqual(await hits(source), []);
  });

  it('**見本のどれにも無い**（図を持つ見本だけを描いて数える）', async () => {
    const over: string[] = [];
    for (const name of readdirSync(DIR).filter((f) => f.endsWith('.zumen.yaml'))) {
      const source = readFileSync(`${DIR}/${name}`, 'utf8');
      if (!/^views:/m.test(source)) continue;
      for (const f of await hits(source)) over.push(`${name}: ${f.code} × ${f.box}`);
    }
    assert.deepEqual(over, []);
  });
});
