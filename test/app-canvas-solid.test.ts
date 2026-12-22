/**
 * **デスクトップの画面が、立体の図を書き出しと同じ絵で描くか**（`app/lib/scene.ts`）。
 *
 * 2026-12-22。`projection: isometric` の図（見本 455 駅の立体構内図）を画面で開くと、
 * 立体が外接矩形の四角でしか出ず、経路の線は四角の下に隠れ、色も太さも落ちていた。
 * 立体の図を見ながら手で矢印を書き込む、という使い方ができなかった。
 *
 * 描き方は書き出し（`src/render.ts`）のものをそのまま呼ぶ。ここでは、
 * 画面の側が同じ面・同じ順・同じ線の体裁を出していることを見る。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { boxAt, edgeLayer, edgesOnTop, isProjected, sceneBoxes, solidBody, solidLabel } from '../app/lib/scene.ts';

const SRC = `version: 1
kind: placement
arrows: true
projection: isometric
palette:
  経路: "#d9480f"
nodes:
  - id: front
    label: 手前
    at: { x: 0, y: 120 }
    size: { w: 60, h: 40 }
    height: 30
  - id: base
    label: 台
    at: { x: 0, y: 0 }
    size: { w: 100, h: 100 }
    height: 40
    fill: 経路
  - id: top
    label: 上
    at: { x: 20, y: 20, z: 40 }
    size: { w: 40, h: 40 }
    height: 20
  - id: p1
    label: ""
    marker: none
    at: { x: 10, y: 130, z: 31 }
    size: { w: 2, h: 2 }
  - id: p2
    label: ""
    marker: none
    at: { x: 50, y: 150, z: 31 }
    size: { w: 2, h: 2 }
edges:
  - from: p1
    to: p2
    color: 経路
    weight: thick
    line: dashed
    casing: paper
    ends: { from: none, to: none }
`;

const FLAT = `version: 1
kind: placement
nodes:
  - id: a
    label: A
    at: { x: 0, y: 0 }
    size: { w: 80, h: 60 }
  - id: b
    label: B
    at: { x: 120, y: 0 }
    size: { w: 80, h: 60 }
edges:
  - from: a
    to: b
`;

/** 書き出した SVG から、その要素（`data-node` / `data-edge`）の中の `<path>` を取り出す。 */
function pathsIn(svg: string, attr: string, id: string): string[] {
  const start = svg.indexOf(`<g ${attr}="${id}"`);
  assert.ok(start >= 0, `${attr}="${id}" が書き出しに無い`);
  const end = svg.indexOf('</g>', start);
  return svg.slice(start, end).match(/<path [^>]*>/g) ?? [];
}

describe('画面の立体（app/lib/scene.ts）', () => {
  it('**立体のある節は、見える面と輪郭を描く**（書き出しと同じ絵）', async () => {
    const placed = await layout(SRC);
    const base = placed.boxes.find((b) => b.id === 'base')!;
    assert.ok(base.solid, '下ごしらえ：base は立体');
    const body = solidBody(base, { x: base.x, y: base.y });
    const paths = body.match(/<path [^>]*>/g) ?? [];
    // 見える 3 面 ＋ 上の面の色 ＋ 輪郭。
    assert.equal(paths.length, base.solid.faces.length + 2);
    for (const drawn of pathsIn(render(placed, 'light', 'safe', true), 'data-node', 'base')) {
      assert.ok(body.includes(drawn), `書き出しにある線が画面に無い：${drawn}`);
    }
  });

  it('**立体の無い節には何も出さない**（これまでどおり四角で描く）', async () => {
    const placed = await layout(FLAT);
    const a = placed.boxes[0]!;
    assert.equal(solidBody(a, { x: a.x, y: a.y }), '');
    assert.equal(isProjected(placed), false);
    assert.deepEqual(sceneBoxes(placed).map((b) => b.id), placed.boxes.map((b) => b.id), '順も変えない');
  });

  it('**名前は上の面の真ん中に書く**（外接矩形の真ん中は、立体の外に出ることがある）', async () => {
    const placed = await layout(SRC);
    const base = placed.boxes.find((b) => b.id === 'base')!;
    const name = solidLabel(base, { x: base.x, y: base.y });
    assert.match(name, />台<\/text>/);
    assert.ok(render(placed, 'light', 'safe', true).includes(name), '書き出しと同じ位置・同じ字');
  });

  it('**掴んで動かしている間は、立体ごと仮の位置へずらす**', async () => {
    const placed = await layout(SRC);
    const base = placed.boxes.find((b) => b.id === 'base')!;
    const still = solidBody(base, { x: base.x, y: base.y });
    const moved = solidBody(base, { x: base.x + 30, y: base.y - 12 });
    assert.doesNotMatch(still, /translate/);
    assert.match(moved, /^<g transform="translate\(30 -12\)">/);
  });

  it('**奥から手前へ描く**（書き出しと同じ順。書いた順ではない）', async () => {
    const placed = await layout(SRC);
    assert.equal(isProjected(placed), true);
    const order = sceneBoxes(placed).map((b) => b.id);
    // 平面の箱（経路の点）が先、立体は奥から：台 → 上（台に載る）・手前。
    assert.deepEqual(order.slice(0, 2), ['p1', 'p2']);
    assert.ok(order.indexOf('base') < order.indexOf('top'));
    assert.ok(order.indexOf('base') < order.indexOf('front'), '書いた順では front が先');
    const svg = render(placed, 'light', 'safe', true);
    const exported = [...svg.matchAll(/<g data-node="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(order, exported.slice(0, order.length), '書き出しの順と同じ');
  });
});

describe('画面の線（立体の図）', () => {
  it('**線は、色・太さ・線種・縁取りのまま描く**（書き出しと同じ絵）', async () => {
    const placed = await layout(SRC);
    const layer = edgeLayer(placed, true);
    const exported = pathsIn(render(placed, 'light', 'safe', true), 'data-edge', 'p1&gt;p2');
    assert.ok(exported.length >= 2, '下ごしらえ：縁取りと線の 2 本');
    for (const drawn of exported) assert.ok(layer.includes(drawn), `書き出しにある線が画面に無い：${drawn}`);
    assert.match(layer, /stroke="#d9480f"/);
    assert.match(layer, /stroke-dasharray=/);
  });

  it('**矢印を出す配置図では、線は箱の上に載る**（下に敷くと立体の面が線を隠す）', async () => {
    assert.equal(edgesOnTop(await layout(SRC), true), true);
    assert.equal(edgesOnTop(await layout(SRC.replace('arrows: true', 'arrows: false')), true), false);
    assert.equal(edgesOnTop(await layout(FLAT), true), false, '立体の無い図は、これまでどおり箱の下');
  });

  it('**立体の無い図では、この層は空**（これまでどおりの線を描く）', async () => {
    assert.equal(edgeLayer(await layout(FLAT), true), '');
  });
});

describe('画面が、その描き方を呼んでいる（app/lib/Canvas.svelte）', () => {
  const canvas = readFileSync(new URL('../app/lib/Canvas.svelte', import.meta.url), 'utf8');

  it('**立体・順・線を scene.ts から取る**', () => {
    assert.match(canvas, /\{#each sceneBoxes\(placed\) as box \(box\.id\)\}/);
    assert.match(canvas, /\{@html solidBody\(box, pos\)\}/);
    assert.match(canvas, /\{@html edgeLayer\(placed, plan\)\}/);
    assert.match(canvas, /\{@html solidLabel\(box, at\(box\)\)\}/);
  });

  it('**立体の節に、外接矩形の四角を描かない**（面の無い所まで掴めてしまう）', () => {
    assert.match(canvas, /\{#if box\.solid !== undefined\}\s*(<!--[\s\S]*?-->\s*)?\{@html solidBody\(box, pos\)\}\s*\{:else\}\s*<rect/);
  });
});

/**
 * **赤入れが結ぶ箱は、見えている形で選ぶ**（`boxAt`）。
 *
 * 立体の外接矩形は立体より広く、隣の立体の上まで掛かる。外接矩形で選ぶと、
 * ホームの上に引いた線が、隣の線路の立体に結ばれていた（見本 455）。
 */
describe('押した点にある箱（赤入れの結び先）', () => {
  const read = (name: string) => readFileSync(new URL(`../examples/gallery/${name}`, import.meta.url), 'utf8');

  it('**立体は輪郭で当てる**：見本 455 のホームの上の面は platform', async () => {
    const placed = await layout(read('455-駅の立体構内図-等角図と経路案内.zumen.yaml'));
    const platform = placed.boxes.find((b) => b.id === 'platform')!;
    const track2 = placed.boxes.find((b) => b.id === 'track2')!;
    // ホームの上の面の、角へ寄った点（真ん中は階段やエレベーターが載っている）のうち、
    // 隣の線路（track2）の外接矩形に入るもの。前はここが track2 に結ばれていた。
    const face = platform.solid!.faces.find((f) => f.top)!.points;
    const mid = platform.solid!.label;
    const inRect = (q: { x: number; y: number }) => q.x >= track2.x && q.x <= track2.x + track2.w && q.y >= track2.y && q.y <= track2.y + track2.h;
    const points = face.map((v) => ({ x: mid.x + (v.x - mid.x) * 0.8, y: mid.y + (v.y - mid.y) * 0.8 })).filter(inRect);
    assert.ok(points.length > 0, '下ごしらえ：track2 の外接矩形に入る点がある');
    for (const p of points) assert.equal(boxAt(placed, p)?.id, 'platform');
  });

  it('**重なったら、画面でいちばん手前に描いたもの**', async () => {
    const placed = await layout(SRC);
    const top = placed.boxes.find((b) => b.id === 'top')!;
    assert.equal(boxAt(placed, top.solid!.label)?.id, 'top', '台の上に載った立体');
  });

  it('**立体の外接矩形の隅（面の無い所）は、どの箱でもない**', async () => {
    const placed = await layout(SRC.replace(/  - id: (front|top)[\s\S]*?height: \d+\n/g, ''));
    const base = placed.boxes.find((b) => b.id === 'base')!;
    assert.equal(boxAt(placed, { x: base.x + 1, y: base.y + 1 }), null);
  });

  it('**立体の無い図は、これまでどおり四角で当てる**（後に書いた箱が先）', async () => {
    const placed = await layout(FLAT);
    const [a, b] = placed.boxes;
    assert.equal(boxAt(placed, { x: a!.x + 1, y: a!.y + 1 })?.id, 'a');
    assert.equal(boxAt(placed, { x: b!.x + b!.w, y: b!.y + b!.h })?.id, 'b', '縁の上も含む');
    assert.equal(boxAt(placed, { x: a!.x + a!.w + 10, y: a!.y + 5 }), null);
    const flat = await layout(read('45-駅の構内図.zumen.yaml'));
    for (const box of flat.boxes) {
      const p = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      let want: string | null = null;
      for (const other of flat.boxes) if (p.x >= other.x && p.x <= other.x + other.w && p.y >= other.y && p.y <= other.y + other.h) want = other.id;
      assert.equal(boxAt(flat, p)?.id ?? null, want);
    }
  });

  it('**画面の状態は、この決め方を呼ぶ**（app/lib/state.svelte.ts）', () => {
    const state = readFileSync(new URL('../app/lib/state.svelte.ts', import.meta.url), 'utf8');
    assert.match(state, /boxAt\(this\.placed, p\)/);
  });
});
