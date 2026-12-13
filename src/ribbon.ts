/**
 * **帯**（`paths[].ribbon`）—— 幅のある線。テーピングの指示図・結索図。
 *
 * ## 描き方
 *
 * 帯は**縁の 2 本と、地の色の面**で描く。縁は線として、面は縁の間を閉じた形として。
 *
 * 最初は二重線と同じやり方（太い色の線の上に、地の色の細い線を重ねる）にしたが、
 * **継ぎ目に髪の毛ほどの線が出た**（見本 440 の結び目。2026-12-13）。
 * 結び目は交点ごとに帯を切って、上を通る切れ端を後に書く —— 切れ端の端で、
 * 色の線と地の色の線が同じ所で終わるので、ぼかしの重なりが色の筋として残る。
 * **面と縁を分ければ、継ぎ目は地の色どうしが接するだけ**で、筋は出ない。
 *
 * ## 端は開いたまま
 *
 * 縁の 2 本だけを引き、端には横の線を引かない。切れ端をつないで 1 本の帯にするので、
 * 端に線を引くと継ぎ目ごとに仕切りが出る。
 */
import type { Point } from './curve.ts';

/**
 * 点の並びを、左右へ `half` だけずらした 2 本。**角は二等分線の向きへ、角が鋭いほど長く**
 * （ただし `half` の 4 倍まで。折り返しのような鋭い角で、縁が遠くへ飛ばないように）。
 * 左は進む向きの左（紙の y は下向きなので、画面では反時計回り側）。
 */
export function ribbonSides(points: readonly Point[], half: number): { left: Point[]; right: Point[] } {
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const normal = normalAt(points, i);
    if (normal === null) continue;
    left.push({ x: points[i]!.x + normal.x * half, y: points[i]!.y + normal.y * half });
    right.push({ x: points[i]!.x - normal.x * half, y: points[i]!.y - normal.y * half });
  }
  return { left, right };
}

/** その点での法線（左向き）。前後の辺の法線を平均し、角の開きで伸ばす。 */
function normalAt(points: readonly Point[], i: number): Point | null {
  const before = i > 0 ? unitNormal(points[i - 1]!, points[i]!) : null;
  const after = i + 1 < points.length ? unitNormal(points[i]!, points[i + 1]!) : null;
  if (before === null) return after;
  if (after === null) return before;
  const sum = { x: before.x + after.x, y: before.y + after.y };
  const length = Math.hypot(sum.x, sum.y);
  if (length < 1e-9) return before;
  // 二等分線の向きで、縁が帯の幅を保つ長さ（1 / cos(角の半分)）。上限は 4 倍
  const cos = length / 2;
  const scale = Math.min(4, 1 / Math.max(cos, 0.25));
  return { x: (sum.x / length) * scale, y: (sum.y / length) * scale };
}

function unitNormal(from: Point, to: Point): Point | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) return null;
  return { x: dy / length, y: -dx / length };
}
