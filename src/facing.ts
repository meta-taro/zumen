/**
 * **節の向きと、カメラの画角**（`nodes[].facing` ／ `nodes[].view`。2026-12-02）。
 *
 * ## なぜ要るか
 *
 * 舞台・スタジオ・撮影現場を上から見た図（Camera Plot・立ち位置の図・ブロッキング）では、
 * **人がどちらを向いているか**と、**カメラがどこを撮っているか**が中身になる。
 * 歌手は客席を向き、指揮者は楽団を向く。向きが図に無いと、カットごとに
 * 「指揮者が楽団に背を向けている」絵が平気で出てくる。
 *
 * 扇形は `paths` の `arc` でも描けた。ただし**座標で置くので、人がカメラを動かすと扇が残る。**
 * 向きと画角を節に持たせれば、**手で位置を直しても、向きと扇が節と一緒に動く。**
 *
 * ## 形を増やす話ではない
 *
 * `radius`（範囲の円）と同じく、**物の形ではなく注記。** 人もカメラも丸や菱形のまま描き、
 * その外側に「向き」の矢じりと「撮る範囲」の扇を添える。
 *
 * ## 角の数え方
 *
 * `paths` の弧と同じ。**0 度が右、増えると時計回り**（紙の y は下向き）。
 * 言葉で `up` / `right` / `down` / `left` とも書ける。
 * **ほかの節の id を書けば、その節の方を向く**（指揮者 → 楽団。どちらを動かしても向き直る）。
 */

/** 向き。角度か、向く相手の節。 */
export type Facing = { readonly deg: number } | { readonly toward: string };

/**
 * 画角（度）と、扇の半径（px）。
 *
 * `within` は**扇を切る箱の id**（売場・部屋）。**視野は壁を抜けない** ——
 * 切らずに描くと、壁の向こうまで写るように読める（見本 97。2026-12-03）。
 */
export interface Fov {
  readonly angle: number;
  readonly range: number;
  readonly within?: string;
}

const WORDS: Readonly<Record<string, number>> = { right: 0, down: 90, left: 180, up: 270 };

/** 既定の画角。標準レンズの横の画角がおよそ 40〜60 度なので、その上の端。 */
export const DEFAULT_ANGLE = 60;

/** 向きを読む。数・方角の語・節の id。読めなければ null。 */
export function facingOf(raw: unknown): Facing | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? { deg: normal(raw) } : null;
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const word = WORDS[raw.trim()];
  return word === undefined ? { toward: raw.trim() } : { deg: word };
}

/** 画角を読む。数だけなら扇の半径（画角は既定）。`{ angle, range }` も書ける。 */
export function viewOf(raw: unknown): Fov | null {
  if (typeof raw === 'number') return raw > 0 && Number.isFinite(raw) ? { angle: DEFAULT_ANGLE, range: raw } : null;
  if (raw === null || typeof raw !== 'object') return null;
  const { angle, range, within } = raw as { angle?: unknown; range?: unknown; within?: unknown };
  if (typeof range !== 'number' || !(range > 0) || !Number.isFinite(range)) return null;
  const a = angle === undefined ? DEFAULT_ANGLE : angle;
  if (typeof a !== 'number' || !(a > 0) || !(a < 360)) return null;
  if (within === undefined) return { angle: a, range };
  if (typeof within !== 'string' || within.trim() === '') return null;
  return { angle: a, range, within: within.trim() };
}

const normal = (deg: number): number => ((deg % 360) + 360) % 360;

interface Rect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly marker: string;
}

const centerOf = (b: Rect): { x: number; y: number } => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** 向きを角度にする。向く相手が見つからない・自分自身なら null。 */
export function headingOf(facing: Facing, box: Rect, boxes: readonly Rect[]): number | null {
  if ('deg' in facing) return facing.deg;
  const other = boxes.find((b) => b.id === facing.toward);
  if (other === undefined || other.id === box.id) return null;
  const a = centerOf(box);
  const b = centerOf(other);
  if (a.x === b.x && a.y === b.y) return null;
  return normal((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
}

const ROUND = new Set(['circle', 'double', 'ellipse']);

/** 中心から、その向きで節の縁までの距離。丸い印は楕円、それ以外は矩形で測る。 */
export function edgeDistance(box: Rect, deg: number): number {
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const a = box.w / 2;
  const b = box.h / 2;
  if (ROUND.has(box.marker)) {
    const r = Math.min(a, b);
    return box.marker === 'ellipse' ? 1 / Math.sqrt((c / a) ** 2 + (s / b) ** 2) : r;
  }
  const along = [Math.abs(c) > 1e-9 ? a / Math.abs(c) : Infinity, Math.abs(s) > 1e-9 ? b / Math.abs(s) : Infinity];
  return Math.min(...along);
}

const r1 = (v: number): number => Math.round(v * 10) / 10;

/** 向きの矢じりの先（テストと描画で同じものを使う）。 */
export function noseOf(box: Rect, deg: number): { base: number; tip: { x: number; y: number } } {
  const c = centerOf(box);
  const base = edgeDistance(box, deg) + 2;
  const t = (deg * Math.PI) / 180;
  return { base, tip: { x: r1(c.x + Math.cos(t) * (base + 11)), y: r1(c.y + Math.sin(t) * (base + 11)) } };
}

/**
 * 向きの矢じり。**節の縁のすぐ外に、塗りつぶした三角**を置く
 * （ブロッキング図で人の丸に付ける「鼻」と同じ。線を引くと、動きの矢印と見分けられない）。
 */
export function drawFacing(box: Rect, deg: number, stroke: string): string {
  const c = centerOf(box);
  const { base, tip } = noseOf(box, deg);
  const t = (deg * Math.PI) / 180;
  const bx = c.x + Math.cos(t) * base;
  const by = c.y + Math.sin(t) * base;
  const px = -Math.sin(t) * 5;
  const py = Math.cos(t) * 5;
  const pts = [
    [tip.x, tip.y],
    [r1(bx + px), r1(by + py)],
    [r1(bx - px), r1(by - py)],
  ];
  return `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${stroke}" stroke="none"/>`;
}

/** 扇の角の 2 点と、大きい弧かどうか。 */
export function sectorOf(box: Rect, deg: number, view: Fov): { from: { x: number; y: number }; to: { x: number; y: number }; large: 0 | 1 } {
  const c = centerOf(box);
  const at = (d: number) => ({ x: r1(c.x + Math.cos((d * Math.PI) / 180) * view.range), y: r1(c.y + Math.sin((d * Math.PI) / 180) * view.range) });
  return { from: at(deg - view.angle / 2), to: at(deg + view.angle / 2), large: view.angle > 180 ? 1 : 0 };
}

/**
 * 撮る範囲の扇。**破線の細い線で、面は薄く**（範囲の円と同じく、物の輪郭と見分けるため）。
 * 中心は節の中心。扇の根元は節の下に隠れる。
 */
export function drawView(box: Rect, deg: number, view: Fov, stroke: string): string {
  const c = centerOf(box);
  const s = sectorOf(box, deg, view);
  const d = `M${r1(c.x)},${r1(c.y)} L${s.from.x},${s.from.y} A${view.range},${view.range} 0 ${s.large} 1 ${s.to.x},${s.to.y} Z`;
  return `<path d="${d}" fill="${stroke}" fill-opacity="0.06" stroke="${stroke}" stroke-width="1" stroke-dasharray="6 4"/>`;
}
