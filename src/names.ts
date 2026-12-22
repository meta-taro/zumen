/**
 * **配置図の文字を、どこへ置くか。**
 *
 * ## なぜ選ぶ必要があるか
 *
 * 配置図は**箱の大きさを人と AI が書く**ので、入らない箱が出る。
 * 構成図では起きない（箱の大きさを文字から決めるので必ず入る）。
 *
 * 落とすのは行き過ぎで（路線図で駅名が全部消えた）、
 * 何でも外へ出すと**他の部屋の上に落ちる**（映画館の横通路で出た）。
 *
 * ## 5 段で選ぶ
 *
 * | | 置き方 | そうする図 |
 * |---|---|---|
 * | `inside` | そのまま中へ | ふつうの部屋 |
 * | `joined` | 名前と副題を**1 行に繋いで**中へ | 通路・農道（背が低い） |
 * | `aside` | 名前は中へ、**副題を横に回して**添える | 駐車場の区画（`W1`／`車椅子 3,500`） |
 * | `along` | 帯に沿って**縦へ**（寝かせる） | 用水路・廊下（横に入らない） |
 * | `stack` | **字を 1 つずつ積む**（`write: down`） | 路線の駅名一覧 |
 * | `outside` | 箱の外へ | それ以外 |
 *
 * ## 外へ出すときは、当たりを見る
 *
 * 上下左右の 4 方向を順に試し、**他の箱にも、先に置いた文字にも、線にも当たらない**
 * 場所を選ぶ。どこも空いていなければ、**いちばん当たりの少ない所へ置いて、
 * 混んでいることを記録する**（`crowded`）。
 *
 * **線を避けるのは、路線図で要る。** 中央駅のように上下へ路線が抜ける駅は
 * 真上も真下も空いていない —— 実物の路線図は、こういう駅名を横へ逃がしてある。
 *
 * **消さない。** 部屋の名前が消えるのは、重なるより悪い。
 * 辺のラベル（`src/edge-labels.ts`）は消してよいが、あれは
 * 「どこへ繋がるか」が線で分かるから消せる。**名前は線では分からない。**
 */
import { ALIGN_INSET } from './align.ts';
import type { Align } from './align.ts';
import type { Box } from './layout.ts';
import { labelWidth } from './layout.ts';
import { swingHits, swingsOf } from './openings.ts';

/** 文字の大きさ（`src/render.ts` と揃える）。 */
export const NAME_FONT = 12;
/** 囲みの名前の字の大きさ（`src/render.ts` と揃える）。 */
const GROUP_FONT = 13;
/** 囲みの名前が占める帯の高さ（`src/layout.ts` の `fitGroups` の `TITLE` と揃える）。 */
const GROUP_TITLE = 26;
export const SUB_FONT = 10;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Plan =
  | { kind: 'inside' }
  | { kind: 'joined'; text: string }
  | { kind: 'aside' }
  | { kind: 'along' }
  | { kind: 'stack' }
  | { kind: 'outside'; x: number; y: number; above: boolean; crowded: boolean };

/** 横に入るか。 */
/**
 * 副題を、描くとおりの 1 行にする。**描く側は副題の改行を描かず 1 行に並べる**ので、
 * 測る側も 1 行で測る（行ごとに測ると「入る」と言って、描くとはみ出す。見本 39、2026-12-15）。
 */
export function subLine(technology: string): string {
  return technology.replace(/\n/g, ' ');
}

function wide(box: Box, text: string, font: number): boolean {
  return labelWidth(text, font) + 6 <= box.w;
}

/**
 * **縦に入るか**（2 行以上の名前。2026-09-18）。
 *
 * 名前を積めるのは、**積んだ分の高さが箱にあるとき**だけ。
 * 足りないまま積むと、行が枠を突き抜ける ——
 * **そのときは、これまでどおり外へ出す**（重ねて潰すより読める）。
 */
function tall(box: Box): boolean {
  const rows = box.label.split('\n').length;
  if (rows === 1) return true;
  const sub = box.technology === null ? 0 : SUB_FONT + 2;
  return rows * (NAME_FONT + 2) + sub + 4 <= box.h;
}

/** 名前と副題を繋いだもの。 */
export function joinedText(box: Box): string {
  return box.technology === null ? box.label : `${box.label}　${subLine(box.technology)}`;
}

/** その箱の文字が外へ出るか（外へ出るものだけ、置き場所を探す）。 */
export function goesOutside(box: Box): boolean {
  const plan = shape(box);
  return plan === 'outside';
}

/** 5 段のどれになるかを、当たり判定なしで決める。 */
function shape(box: Box): 'inside' | 'joined' | 'aside' | 'along' | 'stack' | 'outside' {
  // **縦組みは正本が書いたとおりにする**（`src/write.ts`）。
  // 5 段の判断より先 —— 書いてあるものを機械が選び直さない。
  if (box.write === 'down') return 'stack';
  // **図記号の文字は外へ出す**（`src/symbol.ts`）。
  // 実物の回路図も、部品名（R1）と値（10kΩ）は記号の脇に書いてある。
  if (box.symbol !== null) return 'outside';
  // **印を付けたものの文字。**
  //
  // 丸は小さいので、たいてい中に名前が入らない
  // —— 実物の路線図も駅名は丸の外に書く。
  //
  // **ただし丸に入る短い文字は、中に書く。**
  // 盛付指示書の丸数字（①②③）や駅番号がそれで、
  // **中に書くことがその印の意味**（外へ出すと、何の番号か分からなくなる）。
  if (box.marker === 'circle' || box.marker === 'double') {
    /**
     * **印の中に置けるのは 1 つだけ。**
     *
     * 符号（`tag`）があるなら、中はそれのもの ——
     * 路線図の丸に入るのは**駅番号**で、駅名は外（実物もそう）。
     * 符号が無いときだけ、短い名前が中に入る（盛付指示書の丸数字がそれ）。
     *
     * 一度、符号があるのに短い名前まで中へ入れた（2026-09-13）。
     * **駅名が駅番号に重なった。**
     */
    const bore = Math.min(box.w, box.h) * (box.marker === 'double' ? 0.5 : 1);
    const alone = box.technology === null && box.tag === null;
    return alone && labelWidth(box.label, NAME_FONT) + 6 <= bore ? 'inside' : 'outside';
  }
  // **楕円と菱形は、中に文字が入る。** UML のユースケース名と判断の条件は
  // 中に書くのが決まり（外へ出すと、どの図形の話か分からなくなる）。
  // 矩形と同じ段で見る。
  //
  // **帯（`bar`）は塗った面**なので、中に書くと読めない。外へ出す。
  if (box.marker === 'bar') return 'outside';
  // 枠なし（`none`）は「枠を描かない注記」。**文字は箱の場所に置く** ——
  // 枠が無いのに「枠の外」へ出しても意味が無い（座席図の列名 A〜F がこれ）。
  // 以降の段（入るか／繋ぐか／回すか）は矩形と同じに見る。
  if (box.technology === null && wide(box, box.label, NAME_FONT) && tall(box)) return 'inside';
  if (
    box.technology !== null &&
    box.h >= 34 &&
    tall(box) &&
    wide(box, box.label, NAME_FONT) &&
    wide(box, subLine(box.technology), SUB_FONT)
  ) {
    return 'inside';
  }
  if (box.technology !== null && box.h < 34 && wide(box, joinedText(box), NAME_FONT)) {
    return 'joined';
  }
  if (
    box.technology !== null &&
    // **左に副題の帯を取ったうえで、名前が入るか。**
    // 全幅で測っていたので、細い箱では回した副題が名前を横切っていた（見本 26）。
    labelWidth(box.label, NAME_FONT) + 6 <= box.w - (SUB_FONT + 4) &&
    labelWidth(subLine(box.technology), SUB_FONT) + 8 <= box.h &&
    box.w >= 30
  ) {
    return 'aside';
  }
  if (
    !wide(box, box.label, NAME_FONT) &&
    box.h > box.w &&
    labelWidth(box.label, NAME_FONT) + 8 <= box.h
  ) {
    return 'along';
  }
  return 'outside';
}

/**
 * 外へ出す先。**上下・左右・斜めの 8 方向。**
 *
 * 斜めは路線図で要る —— 上下左右へ路線が抜ける乗換駅は、
 * 4 方向がすべて線で塞がっている。**実物の路線図も、そこは斜めに書いてある。**
 */
type Side =
  | 'above'
  | 'below'
  | 'left'
  | 'right'
  | 'above-left'
  | 'above-right'
  | 'below-left'
  | 'below-right';

/**
 * 丸からは、もう少し離す。
 *
 * 丸は箱いっぱいに描かれるので、箱の縁から詰めると
 * **文字の端が丸の線に触れる**（2026-09-13。日本式の路線図で出た）。
 */
function clearOf(box: Box): number {
  return box.marker === 'circle' || box.marker === 'double' ? 5 : 0;
}

/** 外へ出す文字の幅。 */
function textWidth(box: Box): number {
  return Math.max(
    labelWidth(box.label, NAME_FONT),
    box.technology === null ? 0 : labelWidth(subLine(box.technology), SUB_FONT),
  );
}

/** 文字の中心を、どこへ置くか（横方向）。 */
function centerX(box: Box, side: Side): number {
  const mid = box.x + box.w / 2;
  const step = textWidth(box) / 2 + 6 + clearOf(box);
  if (side === 'left' || side === 'above-left' || side === 'below-left') return mid - step - box.w / 2;
  if (side === 'right' || side === 'above-right' || side === 'below-right') return mid + step + box.w / 2;
  return mid;
}

/** 上へ積むか（1 行目の基準線から上へ伸ばすか）。 */
function goesUp(side: Side): boolean {
  return side === 'above' || side === 'above-left' || side === 'above-right';
}

/** 横だけへ出すか（箱の高さの真ん中へ揃える）。 */
function sideways(side: Side): boolean {
  return side === 'left' || side === 'right';
}

/** 外へ出す文字が占める矩形。 */
function patch(box: Box, rows: number, side: Side): Rect {
  const w = textWidth(box);
  const h = rows * 12 + 4;
  const gap = clearOf(box);
  const x = centerX(box, side) - w / 2;
  if (sideways(side)) return { x, y: box.y + box.h / 2 - h / 2, w, h };
  if (goesUp(side)) return { x, y: box.y - 6 - gap - h, w, h };
  return { x, y: box.y + box.h + 4 + gap, w, h };
}

/**
 * **線を、当たり判定の障害物にする。**
 *
 * 斜めの線があるので、外接矩形では大きく取りすぎる。
 * **点列を細かく刻んで、小さな四角の列にする**（曲がりにも斜めにも効く）。
 */
export function edgeObstacles(edges: readonly EdgeShape[]): Rect[] {
  const out: Rect[] = [];
  const half = 4;
  for (const edge of edges) {
    for (let i = 1; i < edge.points.length; i += 1) {
      const a = edge.points[i - 1]!;
      const b = edge.points[i]!;
      const span = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(span / 8));
      for (let k = 0; k <= steps; k += 1) {
        const t = k / steps;
        out.push({
          x: a.x + (b.x - a.x) * t - half,
          y: a.y + (b.y - a.y) * t - half,
          w: half * 2,
          h: half * 2,
        });
      }
    }
  }
  return out;
}

/** 線の形（`src/layout.ts` の `PlacedEdge` の、ここで要る分だけ）。 */
export interface EdgeShape {
  points: readonly { x: number; y: number }[];
}

function hits(a: Rect, b: Rect): number {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x * y;
}

/**
 * 図の中の文字の置き方を、全部まとめて決める。
 *
 * **順番は大きい箱から。** 大きい部屋の名前を先に置く
 * （小さい箱の名前に押し出されると、広い部屋の名前が外へ行く）。
 */
export function planNames(
  boxes: readonly Box[],
  frame: Rect | null,
  edges: readonly EdgeShape[] = [],
  groups: readonly Box[] = [],
): Map<string, Plan> {
  const out = new Map<string, Plan>();
  const taken: Rect[] = [];
  /**
   * **囲みの見出しの帯も、避ける相手に入れる。**
   *
   * 2026-09-15、見本 49（アクティビティ図）で
   * レーンの名前「受付（レーン）」に開始の印の名前が乗り、
   * **どちらも読めなくなっていた。**
   * 箱と辺は避けていたが、**囲みの名前が占めている帯**は入っていなかった。
   */
  const titles: Rect[] = groups
    .filter((g) => g.label !== '')
    .map((g) => ({ x: g.x, y: g.y, w: labelWidth(g.label, GROUP_FONT) + 24, h: GROUP_TITLE }));
  const solid: Rect[] = [...boxes.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })), ...titles];
  const wires = edgeObstacles(edges);
  const order = [...boxes].sort((a, b) => b.w * b.h - a.w * a.h);

  for (const box of order) {
    const kind = shape(box);
    if (kind === 'joined') {
      out.set(box.id, { kind, text: joinedText(box) });
      continue;
    }
    if (kind !== 'outside') {
      out.set(box.id, { kind });
      continue;
    }

    const rows = box.technology === null ? 1 : 2;
    // **上下を先に試す**（読み慣れた置き方）。横は、上下が塞がっているときだけ。
    // 図の外へ出るほうは先に落とす（y が負になると消える）。
    /**
     * **左と上へは、はみ出せない。**
     *
     * 紙は右と下へなら広げられる（`src/render.ts` が文字の分だけ広げる）が、
     * 左と上へ出た文字は座標が負になり、**viewBox に入らず消える。**
     * 中身を全部ずらせば入るが、それは人が書いた座標を動かすことになる。
     */
    const roomAbove = frame === null || box.y - frame.y >= rows * 12 + 6;
    const roomLeft = frame === null || box.x - frame.x >= textWidth(box) + box.w / 2 + 6;
    // **読み慣れた順に試す。** 斜めは、上下左右が塞がっているときだけ。
    const sides: Side[] = [];
    if (roomAbove) sides.push('above');
    sides.push('below', 'right');
    if (roomLeft) sides.push('left');
    if (roomAbove) sides.push('above-right');
    sides.push('below-right');
    if (roomLeft) {
      if (roomAbove) sides.push('above-left');
      sides.push('below-left');
    }

    let best: { side: Side; cost: number } | null = null;
    for (const side of sides) {
      const spot = patch(box, rows, side);
      // 自分の箱は当たりに数えない（外へ出しているので触れていて当然）。
      const cost =
        solid.reduce((sum, r) => sum + (r === undefined ? 0 : hits(spot, r)), 0) -
        hits(spot, { x: box.x, y: box.y, w: box.w, h: box.h }) +
        taken.reduce((sum, r) => sum + hits(spot, r) * 2, 0) +
        wires.reduce((sum, r) => sum + hits(spot, r), 0);
      if (best === null || cost < best.cost) best = { side, cost };
      if (cost === 0) break;
    }

    const chosen = best!;
    const spot = patch(box, rows, chosen.side);
    taken.push(spot);
    /**
     * **紙の外へ出た名前も「混んでいる」に数える。**
     *
     * 紙は右と下へなら広げられるが、**左と上へは広げられない**
     * （人が書いた座標をそのまま出す保証があるので、図ぜんたいをずらせない）。
     * だから切れる。**切れている文字は、重なっている文字と同じく読めない** ——
     * 拾わないと、書いた人は出ていると思ったままになる
     * （2026-09-14。舞台照明仕込図の「シーリング」が左端で切れていた）。
     */
    // **紙の縁は 0**（`frame` は中身の外周であって紙ではない）。
    // 中身の外周より少し外へ出るのは、ふつうに起きるし切れない。
    const clipped = spot.x < 0 || spot.y < 0;
    out.set(box.id, {
      kind: 'outside',
      ...place(box, rows, chosen.side),
      crowded: chosen.cost > 0 || clipped,
    });
  }
  return out;
}

/**
 * 外へ出す文字の、1 行目の基準線と積む向き。
 *
 * **ここで余白まで決める**（`src/render.ts` は決まったとおりに描くだけ）。
 */
function place(box: Box, rows: number, side: Side): { x: number; y: number; above: boolean } {
  const gap = clearOf(box);
  const x = centerX(box, side);
  // 横は、箱の高さの真ん中へ揃えて下へ積む。
  if (sideways(side)) return { x, y: box.y + box.h / 2 - (rows - 1) * 6 + 4, above: false };
  if (goesUp(side)) return { x, y: box.y - 6 - gap, above: true };
  return { x, y: box.y + box.h + 13 + gap, above: false };
}

/**
 * **混んでいる名前** —— **置き場所が無くて、きれいに置けなかったもの。**
 *
 * 2 通りある。どちらも「読めない」という同じ結果になる。
 *
 * - 他の箱や文字に**重なって**置いた
 * - 紙の**外へはみ出して**切れている（左と上へは紙を広げられない）
 */
export function crowdedNames(plans: Map<string, Plan>): string[] {
  return [...plans]
    .filter(([, plan]) => plan.kind === 'outside' && plan.crowded)
    .map(([id]) => id)
    .sort();
}

/**
 * **その箱の文字が占める矩形。** 文字が無ければ null。
 *
 * 外へ出したものは置き場所が決まっている（`place`）ので、そこから起こす。
 * 中に収まったものは箱の真ん中 —— ただし**幅は箱を超えない**（超えていれば
 * `shape` が外へ出している）。
 */
export function textRectOf(box: Box, plan: Plan): Rect | null {
  if (box.label === '') return null;
  const rows = box.technology === null ? 1 : 2;
  if (plan.kind === 'outside') {
    const w = textWidth(box);
    const h = rows * NAME_FONT;
    return { x: plan.x - w / 2, y: plan.above ? plan.y - h : plan.y - NAME_FONT, w, h };
  }
  const text = plan.kind === 'joined' ? plan.text : box.label;
  const w = Math.min(labelWidth(text, NAME_FONT), box.w);
  const h = (plan.kind === 'joined' ? 1 : rows) * NAME_FONT;
  // **寄せた文字は、寄せた先に居る**（`src/align.ts`）。
  // ここを中央のままにすると、左寄せの注記どうしの重なりを見落とす。
  const inset = box.marker === 'none' ? 0 : ALIGN_INSET;
  const left =
    plan.kind === 'stack' || plan.kind === 'along'
      ? box.x + box.w / 2 - w / 2
      : anchorLeft(box.align, box, inset, w);
  return { x: left, y: box.y + box.h / 2 - h / 2, w, h };
}

/**
 * **文字どうしが重なっている組**（配置図だけ）。合否ではなく観測値。
 *
 * 2026-09-14。見本 86 で、注記の箱を動かし忘れて**枠の上に文が乗ったまま**
 * 出ていた。`crowdedNames`・`hiddenLabels`・`crossings` はどれも 0 のまま
 * —— **どれも見ていない所だった。**
 *
 * **箱の重なりは意図のことがある**（枠の中に節を入れる、盤の上に石を置く）。
 * だから `overlaps` は配置図では鳴りっぱなしで、誰も見なくなる。
 * **文字の重なりは、ほぼ必ず間違い**なので、そこだけを数える。
 *
 * **縦組み（`stack`）は数えない。** 字を 1 つずつ積むので、
 * 横幅の見積もりがそのまま当てはまらない。
 */
export function overlappingText(boxes: readonly Box[], plans: Map<string, Plan>): [string, string][] {
  const rects: [string, Rect][] = [];
  for (const box of boxes) {
    const plan = plans.get(box.id);
    if (plan === undefined || plan.kind === 'stack') continue;
    const rect = textRectOf(box, plan);
    if (rect !== null) rects.push([box.id, rect]);
  }

  const found: [string, string][] = [];
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const [aid, a] = rects[i]!;
      const [bid, b] = rects[j]!;
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      if (!apart) found.push([aid, bid]);
    }
  }
  return found;
}

/**
 * **開き戸の扇に乗っているもの**（配置図だけ）。`[扉のある箱, 乗っている箱]` の組。
 *
 * 2026-09-30。扉の置き方がおかしい見本が多いという指摘。
 * 部屋の名前が戸と弧の上に白抜きで乗り、**戸が名前の下に隠れていた**。
 * 洗面台・下足入れ・冷蔵庫が扇の中にあり、**開けると当たる扉**になっていた。
 * どの検査も扉の扇を見ていなかった。
 *
 * 見るのは **文字（自分の部屋の名前を含む）と、小さな箱（設備・家具）**。
 * 部屋どうし（大きな箱）は、扉がその部屋へ開くのが当たり前なので数えない。
 */
export function doorSwings(
  boxes: readonly Box[],
  plans: Map<string, Plan>,
  /** **線で描いた設備**（閉じた折れ線 —— 浴槽・流し台・収納の棚）。箱だけ見ていると、ここを素通りする。 */
  loops: readonly { id: string; points: readonly { x: number; y: number }[] }[] = [],
): [string, string][] {
  const found: [string, string][] = [];
  for (const box of boxes) {
    const swings = swingsOf(box, box.openings);
    for (const loop of loops) {
      if (swings.length === 0 || loop.points.length < 3) continue;
      const xs = loop.points.map((p) => p.x);
      const ys = loop.points.map((p) => p.y);
      const rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      if (swings.some((s) => rect.w * rect.h < s.r * s.r * 6 && swingHits(s, rect))) found.push([box.id, loop.id]);
    }
  }
  for (const box of boxes) {
    const swings = swingsOf(box, box.openings);
    if (swings.length === 0) continue;
    for (const other of boxes) {
      const plan = plans.get(other.id);
      const text = plan === undefined || plan.kind === 'stack' ? null : textRectOf(other, plan);
      const leaf = Math.max(...swings.map((s) => s.r));
      const small = other !== box && other.w * other.h < leaf * leaf * 6 && (other.w > 3 || other.h > 3);
      const hit = swings.some((s) => {
        if (text !== null && swingHits(s, text)) return true;
        if (!small) return false;
        // **扉が開いて入っていく先の部屋は数えない**（外開きの玄関がアルコーブへ開くのは正しい）。
        const px = s.cx + s.u.x * 3 + s.v.x * s.r * 0.5;
        const py = s.cy + s.u.y * 3 + s.v.y * s.r * 0.5;
        const into = px > other.x && px < other.x + other.w && py > other.y && py < other.y + other.h;
        return !into && swingHits(s, other);
      });
      if (hit) found.push([box.id, other.id]);
    }
  }
  return found;
}

/** 符号の文字の大きさ（`src/render.ts` と揃える）。 */
export const TAG_FONT = 10;
/** 符号を箱の角から離す分（`src/layout.ts` の `TAG_INSET` と揃える）。 */
const TAG_GAP = 8;

/**
 * **その箱に符号が入るか。**
 *
 * 入らない符号は描かない（伏図の小梁は幅 20px しかなく、`0×60` と切れて隣へはみ出した）。
 * **丸の中の符号は真ん中**なので角の余白が要らず、矩形より少しだけ広く使える。
 */
export function tagFits(box: Box): boolean {
  if (box.tag === null) return true;
  const spot = tagSpot(box);
  if (spot !== null) return labelWidth(box.tag, spot.font) <= spot.room;
  return labelWidth(box.tag, TAG_FONT) <= box.w - TAG_GAP;
}

/**
 * **印の中の符号を、どこへ置くか**（`src/render.ts` と `tagFits` が同じ物差しを使う）。
 *
 * 丸・菱形は真ん中。左上へ寄せると、二重丸の内側の丸や菱形の斜めの辺が字を横切る。
 * **三角は、幅のある底の側へ**（2026-10-28）。真ん中に置くと、上ほど細い三角の辺が
 * 字の上を通る —— Copilot に描かせた照明仕込図で、LED パー（三角）の器具番号が串刺しになっていた。
 * `room` は字の上端と下端のうち狭いほうでの、三角の中の幅。
 *
 * 印の中に置かない箱（四角で名前のあるもの）は null —— 符号は左上の隅へ置く。
 */
export function tagSpot(box: Box): { cx: number; baseline: number; font: number; room: number } | null {
  const round =
    box.marker === 'circle' ||
    box.marker === 'double' ||
    box.marker === 'ellipse' ||
    box.marker === 'diamond' ||
    box.marker === 'triangle' ||
    box.marker === 'triangle-down';
  // **名前が無ければ、符号は名前の大きさで描く**（符号が中身そのもの）。
  const alone = box.label === '' && box.technology === null;
  if (!round && !alone) return null;

  const font = alone ? NAME_FONT : TAG_FONT;
  const cx = box.x + box.w / 2;
  const cap = font * 0.85;
  if (box.marker === 'triangle') {
    const baseline = box.y + box.h - 3;
    return { cx, baseline, font, room: (box.w * (baseline - cap - box.y)) / box.h - 4 };
  }
  if (box.marker === 'triangle-down') {
    const baseline = box.y + 3 + cap;
    return { cx, baseline, font, room: box.w * (1 - (baseline - box.y) / box.h) - 4 };
  }
  return { cx, baseline: box.y + box.h / 2 + (alone ? font / 3 : 4), font, room: box.w - 4 };
}

/**
 * **書いたのに絵に出ない符号**（配置図だけ）。
 *
 * `hiddenLabels`（辺のラベル）と同じ扱い。**黙って落とすのが問題**で、
 * 落とすこと自体は正しい。書いた側が気づけば、印を大きくするか符号を短くできる。
 *
 * 見本 92（防虫モニタリングの定点配置図）で、22px の印に `tag: LT-1` を書いたのに
 * **番号が 1 つも出ていなかった。** 図としては「番号の無い丸が 14 個」で、
 * 定点配置図として成立していない（2026-09-14）。
 */
export function hiddenTags(boxes: readonly Box[]): string[] {
  return boxes.filter((box) => box.tag !== null && !tagFits(box)).map((box) => box.id);
}

/**
 * **広い箱から出ていった名前**（`adriftNames`）。
 *
 * 名前が箱に入らなければ外へ出す。**小さい印ではそれが正しい**
 * —— 駅の丸、回路の記号、伏図の小梁。外に書くのが実物の作法。
 *
 * **広い箱では話が違う。** 表の欄が 330px あって名前が入らないなら、
 * その文字は欄の外へ飛び、**行が空に見える**（2026-09-15。実物を見て見つけた）。
 * `crowdedNames` は当たらなければ何も言わない —— 当たっていないのが問題ではなく、
 * **欄と値が離れてしまったこと**が問題。
 *
 * 見るのは**広い箱だけ**。図記号（`symbol`）は名前を外へ出すのが決まりなので外す。
 *
 * ## 枠の無い注記も見る（2026-09-15 に広げた）
 *
 * はじめは `marker: box`（枠のある箱）だけを見ていた。
 * **`marker: none` の注記で同じことが起きる** —— 舞台転換図（見本 137）で、
 * 500px の欄へ 548px の文が入らず、**文字が 500px 右へ飛んで紙が 550px 広がった。**
 * 検証器は「直すところはありませんでした」と言った。
 *
 * 枠が無いぶん**こちらのほうが悪い。** 枠があれば空の欄が見えるが、
 * 枠が無ければ**どこにあるはずだったのかも分からない。**
 * 見本 11 枚が同じ形で埋まっていた（どれも偶然、無害な所へ落ちていた）。
 *
 * ## 枠が無ければ、もっと細くても見る（2026-09-16 に下げた）
 *
 * **枠の無い箱は、箱そのものが文字の置き場所。** 脇に置く印が無いので、
 * 「小さい印だから名前は外へ出す」という言い分が立たない。
 *
 * 200px のままで**2 回続けて取り逃がした** ——
 * 外壁の軸組（見本 140）の 152px の欄と、分電盤の回路表（見本 142）の見出し。
 * どちらも文字が箱の外へ飛んでいた。
 *
 * **下限は 40px。** これより細い `marker: none` は
 * 「その場所を指すための点」で（測点の印は 8px）、名前が外へ出るのが正しい。
 */
/**
 * ## 120px まで下げてみて、戻した（2026-09-18）
 *
 * ビリヤードの図（見本 168）で、**150px の見出し欄から名前が飛んだ**のに黙っていた。
 * 下限を 120px にすると確かに拾えたが、**見本 30 のクレーンも鳴った** ——
 * あれは 120px の印の上に名前が出ているだけで、**読めていて、正しい置き方**。
 *
 * **鳴りっぱなしの指摘は読まれなくなる**（`tooSmallToProject` と同じ轍）。
 * 表の欄と小さい印を幅だけで見分けられない以上、ここは 200px のままにする。
 * 150px の欄は、**紙の上の文字の重なり**（`overlappingInk`）で拾えることがある。
 */
const WIDE_ENOUGH = 200;
/** 枠の無い注記で見る下限。**これより細いのは、場所を指す点。** */
const WIDE_ENOUGH_BARE = 40;

/**
 * **幅ではなく形で見分ける**（2026-09-18）。
 *
 * 上の 120px の試みが失敗したのは、**幅だけで表の欄と小さい印を分けようとした**から。
 * 見るべきは形で、**表の欄は横長で背が低い**（150×22）。
 * クレーンの印や駅の丸は、そうなっていない。
 *
 * 送電線路の縦断面図（見本 174）を描いていて、
 * **150px の欄から名前が 400px 先の図の上へ着地した**のに黙っていた。
 * この形で数え直すと、見本 173 枚で新たに鳴るのは 3 件だけで、
 * どれも**欄からはみ出した表の値**だった（積載計画図と積付図の注記）。
 */
function isStrip(box: Box): boolean {
  return box.w >= 3 * box.h && box.w >= 80;
}

/**
 * **行を積める高さがあるなら、細くても文字の箱**（2026-12-20）。
 *
 * `isStrip` と同じく、幅ではなく形で見分ける。横長の欄は `isStrip` が拾うが、
 * **背の高い欄**（194×120 の、数行を積む欄）は 200px を切ると誰も見ていなかった ——
 * 避難経路図（見本 148）の表で、2 行目が 4px 入らず、値がまるごと欄の外へ出て紙が広がった。
 *
 * **2 行以上の名前を、積める高さで受けている箱**は、文字を入れるために取った箱。
 * 高さは足りているので、外へ出た理由は幅しかない。
 * 1 行の名前は見ない —— 120px の印の上に出た名前（見本 30 のクレーン）と見分けられない。
 * 下限は枠の無い注記と同じ 40px（これより細いのは、場所を指す点）。
 */
function isStacked(box: Box): boolean {
  return box.label.includes('\n') && tall(box) && box.w >= WIDE_ENOUGH_BARE;
}

/**
 * **どれだけ足りないか**（`id` と、測った名前の幅と箱の幅）。
 *
 * 「箱を広げるか、文字を短くしてください」だけでは、**何 px 足りないのか分からない。**
 * 広げると隣にぶつかり、縮めるとまた飛び出す —— 同じ注記を 4 回直したことがある
 * （2026-09-16。見本 161）。**測った数字は道具の側が持っている。**
 */
export interface Adrift {
  id: string;
  /** 名前を描くのに要る幅（余白 6px を含む）。 */
  needs: number;
  /** 箱の幅。 */
  has: number;
}

export function adriftDetails(boxes: readonly Box[], plans: Map<string, Plan>): Adrift[] {
  return boxes
    .filter(
      (box) =>
        box.label !== '' &&
        (box.w >= (box.marker === 'none' ? WIDE_ENOUGH_BARE : WIDE_ENOUGH) || isStrip(box) || isStacked(box)) &&
        (box.marker === 'box' || box.marker === 'rounded' || box.marker === 'none') &&
        box.symbol === null &&
        plans.get(box.id)?.kind === 'outside',
    )
    .map((box) => ({
      id: box.id,
      needs: Math.ceil(labelWidth(box.label, NAME_FONT) + 6),
      has: Math.round(box.w),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function adriftNames(boxes: readonly Box[], plans: Map<string, Plan>): string[] {
  return adriftDetails(boxes, plans).map((found) => found.id);
}

/** 箱ぜんたいが占める矩形。**外へ出す先が図の外にならないか**を見るのに使う。 */
export function extentOf(boxes: readonly Box[]): Rect | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
}

/** 寄せたときの、文字の左端。 */
function anchorLeft(align: Align, box: { x: number; w: number }, inset: number, w: number): number {
  if (align === 'left') return box.x + inset;
  if (align === 'right') return box.x + box.w - inset - w;
  return box.x + box.w / 2 - w / 2;
}
