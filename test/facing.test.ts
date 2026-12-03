/**
 * **節の向きと、カメラの画角**（`nodes[].facing` ／ `nodes[].view`）。
 *
 * 舞台を上から見た図で、人の向きとカメラの撮る範囲を描く。
 * 扇は `paths` の弧でも描けたが、座標で置くので**人がカメラを動かすと扇が残った。**
 * 節に持たせれば、**手で位置を直しても向きと扇が付いてくる** —— それを確かめる。
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { edgeDistance, facingOf, headingOf, noseOf, sectorOf, viewOf } from '../src/facing.ts';
import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { validate } from '../src/validate.ts';

const STAGE = `version: 1
kind: placement
nodes:
  - id: band
    label: 楽団
    at: { x: 100, y: 40 }
    size: { w: 200, h: 60 }
  - id: conductor
    label: 指揮
    marker: circle
    facing: band
    at: { x: 180, y: 140 }
    size: { w: 40, h: 40 }
  - id: cam1
    label: "1"
    marker: diamond
    facing: up
    view: { angle: 40, range: 120 }
    at: { x: 180, y: 300 }
    size: { w: 40, h: 40 }
`;

async function svg(text: string): Promise<string> {
  return render(await layout(text), 'light', 'safe', true);
}

const codes = (text: string) => validate(text).map((f) => f.code);

const box = (x: number, y: number, w: number, h: number, marker = 'box', id = 'a') => ({ id, x, y, w, h, marker });

describe('向きを読む', () => {
  it('角度・方角の語・節の id', () => {
    assert.deepEqual(facingOf(90), { deg: 90 });
    assert.deepEqual(facingOf(-90), { deg: 270 });
    assert.deepEqual(facingOf('up'), { deg: 270 });
    assert.deepEqual(facingOf('left'), { deg: 180 });
    assert.deepEqual(facingOf('band'), { toward: 'band' });
    assert.equal(facingOf(''), null);
    assert.equal(facingOf(Number.NaN), null);
  });

  it('扇は半径だけでも、画角つきでも書ける', () => {
    assert.deepEqual(viewOf(100), { angle: 60, range: 100 });
    assert.deepEqual(viewOf({ angle: 30, range: 80 }), { angle: 30, range: 80 });
    assert.deepEqual(viewOf({ angle: 30, range: 80, within: 'shop' }), { angle: 30, range: 80, within: 'shop' });
    assert.equal(viewOf({ angle: 30, range: 80, within: 3 }), null);
    assert.equal(viewOf({ angle: 30 }), null);
    assert.equal(viewOf({ angle: 400, range: 80 }), null);
    assert.equal(viewOf(-1), null);
  });

  it('相手の節の方を向く（相手の中心へ）', () => {
    const me = box(0, 0, 20, 20, 'circle', 'me');
    assert.equal(headingOf({ toward: 'r' }, me, [me, box(100, 0, 20, 20, 'box', 'r')]), 0);
    assert.equal(headingOf({ toward: 'd' }, me, [me, box(0, 100, 20, 20, 'box', 'd')]), 90);
    assert.equal(headingOf({ toward: 'nobody' }, me, [me]), null);
    assert.equal(headingOf({ toward: 'me' }, me, [me]), null);
  });

  it('矢じりは節の縁のすぐ外に出る（丸は半径、矩形は辺まで）', () => {
    assert.equal(edgeDistance(box(0, 0, 40, 40, 'circle'), 45), 20);
    assert.equal(edgeDistance(box(0, 0, 100, 40), 0), 50);
    assert.equal(edgeDistance(box(0, 0, 100, 40), 90), 20);
    const { tip } = noseOf(box(0, 0, 40, 40, 'circle'), 0);
    assert.deepEqual(tip, { x: 20 + 20 + 2 + 11, y: 20 });
  });

  it('扇は向きを真ん中にして、画角の半分ずつ開く', () => {
    const s = sectorOf(box(0, 0, 0, 0), 270, { angle: 90, range: 100 });
    // 上向き・90 度 → 左上と右上へ 45 度ずつ
    assert.ok(s.from.x < 0 && s.from.y < 0);
    assert.ok(s.to.x > 0 && s.to.y < 0);
    assert.equal(s.large, 0);
  });
});

describe('描く', () => {
  it('向きのある節に矢じり、view のある節に扇が出る', async () => {
    const out = await svg(STAGE);
    assert.match(out, /data-facing="conductor"><polygon/);
    assert.match(out, /data-view="cam1"><path d="M200,320 /);
  });

  it('指揮者は楽団の方（上）を向く', async () => {
    const out = await svg(STAGE);
    const g = out.match(/data-facing="conductor"><polygon points="([^"]+)"/);
    assert.ok(g);
    const tip = g[1]!.split(' ')[0]!.split(',').map(Number);
    // 指揮者の中心は (200,160)。楽団の中心は (200,70) なので、矢じりの先は真上
    assert.equal(tip[0], 200);
    assert.ok(tip[1]! < 160 - 20);
  });

  it('**人がカメラを動かすと、扇も付いてくる**（pins の位置）', async () => {
    const moved = `${STAGE}pins:\n  cam1:\n    position: { x: 300, y: 300 }\n`;
    const out = await svg(moved);
    assert.match(out, /data-view="cam1"><path d="M320,320 /);
  });

  it('**楽団を動かすと、指揮者が向き直る**', async () => {
    const moved = `${STAGE}pins:\n  band:\n    position: { x: 400, y: 140 }\n`;
    const out = await svg(moved);
    const g = out.match(/data-facing="conductor"><polygon points="([^"]+)"/);
    const tip = g![1]!.split(' ')[0]!.split(',').map(Number);
    // 楽団の中心は (500,170)。指揮者 (200,160) から見て右
    assert.ok(tip[0]! > 200 + 20);
  });

  it('**カメラを囲む枠の塗りで、扇が隠れない**（枠の上・カメラの下）', async () => {
    const framed = STAGE.replace(
      'nodes:\n',
      'nodes:\n  - id: floor\n    label: ""\n    at: { x: 20, y: 200 }\n    size: { w: 400, h: 200 }\n',
    );
    const out = await svg(framed);
    const fan = out.indexOf('data-view="cam1"');
    const floor = out.indexOf('data-node="floor"');
    const cam = out.indexOf('data-node="cam1"');
    assert.ok(floor >= 0 && cam >= 0 && fan >= 0);
    assert.ok(floor < fan, '枠のあとに扇');
    assert.ok(fan < cam, '扇のあとにカメラ');
  });

  it('**扇は within の枠で切る**（視野は壁を抜けない）', async () => {
    const framed = STAGE.replace(
      'nodes:\n',
      'nodes:\n  - id: room\n    label: ""\n    at: { x: 20, y: 200 }\n    size: { w: 400, h: 200 }\n',
    ).replace('{ angle: 40, range: 120 }', '{ angle: 40, range: 120, within: room }');
    const out = await svg(framed);
    assert.match(out, /data-view="cam1"><clipPath id="view-\d+-cam1"><rect x="20" y="200" width="400" height="200"\/>/);
    assert.ok(codes(framed).every((c) => c !== 'view-within-unknown'));
    assert.ok(codes(framed.replace('within: room', 'within: nowhere')).includes('view-within-unknown'));
  });

  it('構成図では描かない', async () => {
    const out = render(await layout(STAGE.replace('kind: placement\n', '')), 'light', 'safe', false);
    assert.doesNotMatch(out, /data-facing/);
  });
});

describe('検査', () => {
  it('見本どおりなら何も言わない', () => {
    assert.deepEqual(codes(STAGE).filter((c) => c.startsWith('facing') || c.startsWith('view')), []);
  });

  it('向く相手が居ない・扇だけで向きが無い・扇が読めない', () => {
    assert.ok(codes(STAGE.replace('facing: band', 'facing: nobody')).includes('facing-invalid'));
    assert.ok(codes(STAGE.replace('    facing: up\n', '')).includes('view-needs-facing'));
    assert.ok(codes(STAGE.replace('{ angle: 40, range: 120 }', '{ angle: 40 }')).includes('view-invalid'));
  });

  it('構成図に書いたら、描かれないと知らせる', () => {
    assert.ok(codes(STAGE.replace('kind: placement\n', '')).includes('facing-ignored'));
  });
});
