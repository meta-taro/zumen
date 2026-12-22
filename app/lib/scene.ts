/**
 * **立体の図を、画面でも書き出しと同じ絵で描く**（`projection` ＋ `height`。`src/solid.ts`）。
 *
 * 画面は立体を外接矩形の四角でしか描いておらず、経路の線は四角の下に隠れ、
 * 色も太さも落ちていた。立体の図を見ながら手で書き込む、という使い方ができなかった。
 *
 * **描き方は書き出し（`src/render.ts`）のものをそのまま呼ぶ。** ここで描き直すと、
 * 画面と書き出しで別の絵になる。ここが決めるのは、どの図でそれを使うかだけ。
 *
 * 立体の無い図は、これまでどおり（`Canvas.svelte` が自分で描く）。
 */
import { placeEdgeLabels } from '../../src/edge-labels.ts';
import type { Box, Placed } from '../../src/layout.ts';
import { arrowMarkers, renderEdge, solidName, solidShape, stack } from '../../src/render.ts';
import { lookOf, paletteOf } from '../../src/tokens.ts';

/** 紙の中はライトに固定（`DESIGN.md` §2.6）。書き出しの既定と同じ色。 */
const PALETTE = paletteOf();

/** 立体のある図か。 */
export function isProjected(placed: Placed): boolean {
  return placed.boxes.some((box) => box.solid !== undefined);
}

/**
 * **箱を描く順。** 立体のある図は書き出しと同じ順（平面の箱が先、立体は奥から手前へ）。
 * 面の塗りで奥の線を隠すので、書いた順のままだと手前の立体が奥に消える。
 */
export function sceneBoxes(placed: Placed): Box[] {
  return isProjected(placed) ? stack(placed.boxes, true) : placed.boxes;
}

/**
 * **その点にある箱。** 画面でいちばん手前に描いたものを返す（描く順の後ろから探す）。無ければ null。
 *
 * 立体は輪郭（`solid.hull`）で当てる。外接矩形は立体より広く、隣の立体の上まで掛かるので、
 * 四角で当てると、見えている面とは別の立体を選ぶ。立体でない箱は、これまでどおり四角（縁の上も含む）。
 */
export function boxAt(placed: Placed | null, p: { x: number; y: number }): Box | null {
  if (placed === null) return null;
  const boxes = sceneBoxes(placed);
  for (let i = boxes.length - 1; i >= 0; i -= 1) {
    const box = boxes[i]!;
    const hit =
      box.solid !== undefined
        ? insideHull(box.solid.hull, p)
        : p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
    if (hit) return box;
  }
  return null;
}

/** 凸多角形の中か（縁の上も含む）。すべての辺に対して同じ側にあれば中。 */
function insideHull(hull: readonly { x: number; y: number }[], p: { x: number; y: number }): boolean {
  let side = 0;
  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross === 0) continue;
    if (side !== 0 && Math.sign(cross) !== side) return false;
    side = Math.sign(cross);
  }
  return hull.length >= 3;
}

/**
 * **立体の面と輪郭**（SVG の断片）。立体でなければ空。
 * `at` は箱（外接矩形）の左上で、掴んで動かしている間は仮の位置が入る。
 */
export function solidBody(box: Box, at: { x: number; y: number }): string {
  return shifted(solidShape(box, PALETTE), box, at);
}

/** **立体の名前**（上の面の真ん中）。立体でない・名前が無いなら空。 */
export function solidLabel(box: Box, at: { x: number; y: number }): string {
  return shifted(solidName(box, lookOf(box.appearance, PALETTE).text), box, at);
}

function shifted(body: string, box: Box, at: { x: number; y: number }): string {
  const dx = at.x - box.x;
  const dy = at.y - box.y;
  if (body === '' || (dx === 0 && dy === 0)) return body;
  return `<g transform="translate(${dx} ${dy})">${body}</g>`;
}

/**
 * **線を箱の上に載せるか。** 書き出しと同じ決まり —— 矢印を出す配置図では上
 * （下に敷くと、面の塗りが線を隠す）。立体の無い図は、これまでどおり下。
 */
export function edgesOnTop(placed: Placed, plan: boolean): boolean {
  return isProjected(placed) && plan && placed.arrows;
}

/**
 * **立体の図の線**（SVG の断片）。色・太さ・線種・縁取り・端の記号を、書き出しと同じに描く。
 * 立体の無い図では空（`Canvas.svelte` がこれまでどおりの線を描く）。
 */
export function edgeLayer(placed: Placed, plan: boolean): string {
  if (!isProjected(placed)) return '';
  const labels = new Map(placeEdgeLabels(placed.edges, placed.boxes, placed.groups).map((label) => [label.id, label]));
  return (
    `<defs>${arrowMarkers(placed, plan, PALETTE).join('')}</defs>` +
    placed.edges.map((edge) => renderEdge(edge, labels.get(edge.id) ?? null, PALETTE, plan, placed.arrows)).join('')
  );
}
