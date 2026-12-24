/**
 * SVG を書く。
 *
 * S1 では見た目を競わない（判定基準 §0）。ここで要るのは 2 つだけ。
 *
 * 1. **人の指定が描画まで届いていることが、出力から確かめられる**こと。
 *    大きさ・ラベル・体裁・線の曲げ方を、目でも機械でも読める形で出す
 * 2. **どれが人の指定かが見える**こと（`data-pinned`）。
 *    見えないと、AI が戻したことに人が気づけない（GUI は差分を見せる場、という方針）
 *
 * ## 貼り先で崩れないための約束
 *
 * 図は単体で見るものではなく、**資料に貼るもの**。貼り先で崩れると人は手作業に戻る。
 * そこで、**使う SVG の機能を意図的に狭めている。**
 *
 * - `<style>` を使わない。CSS の解釈は貼り先ごとに違う
 * - `foreignObject` を使わない。対応していない貼り先が多い
 * - グラデーション・フィルタを使わない
 * - **`dominant-baseline` を使わない。** 文字の縦位置は座標で決める
 *   （この属性は貼り先によって効かず、効かないと**文字だけがずれる**）
 * - `orient="auto-start-reverse"` を使わない。**SVG 2 の値**で、
 *   ここでは `marker-end` しか使わないので SVG 1.1 の `auto` で足りる
 * - `width` / `height` と `viewBox` の両方を書く。片方だけだと寸法を決められない貼り先がある
 *
 * 実際に貼って確かめるのは人。
 */
import { drawDimensions, drawGrid, drawNorth } from './dimensions.ts';
import type { Frame, Ink } from './dimensions.ts';
import { CODE_R, MARGIN, hasGrid } from './grid.ts';
import { drawEnd, hasEnds } from './ends.ts';
import { ownerOf, pointRef } from './image.ts';
import { paintOrder } from './solid.ts';
import type { Solid } from './solid.ts';
import { drawHatch, drawHatchIn, drawTint, slug } from './hatch.ts';
import { contrastOn, PAPER, TINT } from './palette.ts';
import { MM_PER_PX, pageBox, type Paper } from './paper.ts';
import type { Hatch } from './hatch.ts';
import { pathOf } from './curve.ts';
import { ALIGN_INSET, anchorOf } from './align.ts';
import { laysDown, uprightGlyph } from './write.ts';
import { DOUBLE_GAP, dashOf, doubled } from './line.ts';
import { roundedOf, widthOf } from './weight.ts';
import { drawMarker } from './marker.ts';
import { drawSymbol } from './symbol.ts';
import { NAME_FONT, SUB_FONT, planNames, subLine, tagFits, tagSpot, textRectOf } from './names.ts';
import type { Plan, Rect } from './names.ts';
import { drawFacing, drawView, headingOf } from './facing.ts';
import { drawRange, ringOf } from './range.ts';
import type { Unit } from './units.ts';
import { wallFits, wallWidth } from './wall.ts';
import { drawOpenings } from './openings.ts';
import { drawShape, shapeOf, textShift } from './shapes.ts';
import { placeEdgeLabels } from './edge-labels.ts';
import type { EdgeLabel } from './edge-labels.ts';
import { TAG_INSET, labelWidth } from './layout.ts';
import { messages } from './messages.ts';
import { SOURCE_FONT, SOURCE_LINE, type Source } from './sources.ts';
import { WATERMARK_NOTE_OPACITY, WATERMARK_OPACITY, type Watermark } from './watermark.ts';
import type { BasisStamp, Jurisdiction } from './basis.ts';
import type { Box, Placed, PlacedEdge } from './layout.ts';
import { hasAxes } from './views.ts';
import type { View } from './views.ts';
import type { Stroke } from './construct.ts';
import type { Look } from './tokens.ts';
import { ribbonSides } from './ribbon.ts';
import { STROKE_WIDTH, lookOf, paletteOf } from './tokens.ts';
import type { Intent, Palette, Theme } from './tokens.ts';

/**
 * 文字の書体。**総称ファミリだけを書く。**
 *
 * 書かないと貼り先の既定に委ねることになり、**日本語のラベルが豆腐（□）になり得る。**
 * これは体裁の指定ではなく、**壊れないための最低限**。
 *
 * どの書体を使うかは人が決める領域なので、
 * 具体的な書体名はここに書かない。**`DESIGN.md` が決まったら差し替える。**
 */
const FONT = 'sans-serif';

/** 囲みの名前の字の大きさ。 */
const GROUP_FONT = 13;

/** 辺のラベルの字の大きさ。 */
const EDGE_FONT = 11;

/**
 * 座標と寸法を整数にする。
 *
 * 自動配置は `490.66666666666663` のような値を返す。そのまま書くと、
 *
 * - 貼り先へ渡す寸法が不安定になる
 * - **Markdown へ埋め込むときの data URI が無駄に膨らむ**（Markdown へ埋め込むのが着地点）
 * - 差分が読めない（1 px 動いただけで長い小数が並ぶ）
 *
 * 図の見え方は 1 px 未満しか変わらない。`src/drawio.ts` と同じ扱いに揃えてある。
 */
function n(value: number): number {
  return Math.round(value);
}

/** 全体の寸法は**切り上げる**。丸めて縮めると、端の要素が 1 px 欠ける。 */
function size(value: number): number {
  return Math.ceil(value);
}

/**
 * SVG にする。
 *
 * **テーマを渡さなければライト**（`DESIGN.md` §3）。
 * 貼り先が自分の地の色を知っているときだけ `dark` を渡す（md-business#240）。
 */
export function render(
  placed: Placed,
  theme: Theme = 'light',
  intent: Intent = 'safe',
  /**
   * **平面図として描く**（Issue #4）。
   *
   * 実物の間取り図と並べて、差が出ていたところを直す。
   *
   * - **角を四角に。** 角丸だと隣の部屋と壁を共有して見えない
   * - **文字を小さく、上へ寄せる。** 実物は `LDK 18.2帖` を隅に小さく置く
   * - **入らない文字は出さない。** 大きさを人が書くので、入らない箱が出る
   * - **大きいものから先に描く。** 後に描いたものが前に出る
   * - **建具を描く**（`src/openings.ts`）
   *
   * 通り芯・寸法線・柱・設備（浴槽・便器）は入れない。
   * **あれは「建物を記述する」道具**で、この製品とはデータの形が違う。
   */
  plan = false,
): string {
  const palette = paletteOf(theme, intent);
  // **壁の厚みは平面図だけの話。** 構成図の箱は壁ではない。
  const wall = plan ? wallWidth(placed.wall, placed.mm) : null;
  const outerWall = plan ? wallWidth(placed.wall, placed.mm, true) : null;
  /**
   * **外壁の箱**（2026-09-18）。
   *
   * `wall.outer` は書けたのに**囲み（`groups`）にしか効いていなかった。**
   * 平面図の外形は囲みではなく、**ふつうの箱**で描く（部屋を包む 1 つの箱）。
   * そこを間仕切と同じ太さで描いていたので、
   * **外壁と間仕切の区別が図から消えていた**（販売図面を実物と並べて気づいた）。
   *
   * 見るのは形だけ —— **他の箱を包んでいて、どれにも包まれていない箱。**
   * 見本 173 枚で数えると、`wall` を書いた 19 枚のうち当たるのは 3 枚で、
   * どれも「部屋を包む建物の外形」だった（別の意味で使っている図は無い）。
   */
  const outerIds = plan ? outermost(placed.boxes) : new Set<string>();
  // **配置図の文字の置き方は、図ぜんたいを見て決める**（`src/names.ts`）。
  // 1 つずつ決めると、外へ出した文字が他の箱に乗る。
  const names = plan
    ? planNames(
        placed.boxes,
        placed.boxes.length > 0 ? frameOf(placed) : null,
        placed.edges,
        placed.groups,
      )
    : new Map<string, Plan>();
  const paper = paperFor(placed, names);
  // **置けなかったラベルは、ここに入ってこない**（重ねて出さない。Issue #3 の 3）。
  const labels = new Map(
    placeEdgeLabels(placed.edges, placed.boxes, placed.groups).map((label) => [label.id, label]),
  );
  /**
   * **通り芯より下に描くもの。**
   *
   * ここを 1 つにまとめてあるのは、**描いた結果から文字の矩形を起こす**ため
   * （`wordRects`）。組み立て順そのものは前と同じ。
   */
  const under = [
    // **時間の目盛りは、帯の下に敷く**（`mark: tick`）。
    // 通り芯は基準線なので最前面だが、目盛りは目盛りで、
    // 上に載せると帯の中の文字を串刺しにする（2026-09-15。見本 64）。
    ...(plan && drawsDatum(placed) ? [gridLayer(placed, palette, 'tick', [])].filter(Boolean) : []),
    // **階の枠は機械が描く**（`src/floor.ts`）。
    // 人が手で枠を置くと、箱を足したときに枠が合わなくなる。
    ...(plan ? floorBands(placed, palette) : []),
    ...placed.groups.map((group) => renderGroup(group, palette, plan, outerWall)),
    // **向きの無い線は、図そのもの。箱の下に敷く**（`src/arrows.ts`）。
    //
    // 路線図の線を駅の上に描くと、駅の印を線が串刺しにして潰す。
    // 構成図の辺も同じで、箱が辺の端を隠すことで繋がって見える。
    ...(plan && placed.arrows
      ? []
      : placed.edges
          .filter((edge) => !overImage(edge))
          .map((edge) => renderEdge(edge, labels.get(edge.id) ?? null, palette, plan, placed.arrows))),
    // **撮る範囲の扇は、カメラを囲む枠の上・カメラと人の印の下**（`fanSlots`）。
    ...withFans(
      stack(placed.boxes, plan).map((box) =>
        renderNode(
          box,
          palette,
          plan,
          outerIds.has(box.id) ? (outerWall ?? wall) : wall,
          names.get(box.id) ?? null,
          underOf(box, placed, names),
        ),
      ),
      plan ? fanSlots(stack(placed.boxes, plan), (box) => renderFacing(box, placed.boxes, palette, 'fan')) : [],
    ),
    // **建具は、壁をすべて描いてから**（`renderNode` の `holes`）。
    ...(plan
      ? stack(placed.boxes, plan)
          .map((box) =>
            renderNode(
              box,
              palette,
              plan,
              outerIds.has(box.id) ? (outerWall ?? wall) : wall,
              null,
              'none',
              'holes',
            ),
          )
          .filter(Boolean)
      : []),
    // **向きのある矢印は、図の上に載せる注記。**
    //
    // 部屋の塗りは透けないので、下に置くと**隣どうしの矢印が完全に消える。**
    // 壁に厚みを付けたら、避難経路の矢印が丸ごと壁の下に入った（2026-09-12）。
    // 避難経路図は**矢印が主役**の図で、消えたら図の意味が無い。
    //
    // **矢印を出すかは正本が決める**（辺を書かなければ出ない。間取りがそれ）。
    ...(plan && placed.arrows
      ? placed.edges.map((edge) => renderEdge(edge, labels.get(edge.id) ?? null, palette, true, true))
      : []),
    // **画像を指す引き出し線は、画像の上に載せる**（`src/image.ts`）。下に敷くと画像が線を隠す。
    ...(plan && placed.arrows
      ? []
      : placed.edges
          .filter(overImage)
          .map((edge) => renderEdge(edge, labels.get(edge.id) ?? null, palette, plan, placed.arrows))),
    // **範囲の円は、箱の上・寸法の下**（`src/range.ts`）。
    //
    // 箱の下に敷くと、クレーンの作業半径が資材置場の塗りで切れる。
    // 寸法より上に出すと、破線の円が数値を横切る。
    ...(plan ? placed.boxes.map((box) => renderRange(box, placed.mm, palette, placed.feet, placed.unit)) : []),
    // **向きと撮る範囲**（`src/facing.ts`）。範囲の円と同じ層 —— 箱の上・文字の下。
    ...(plan ? placed.boxes.map((box) => renderFacing(box, placed.boxes, palette, 'nose')).filter(Boolean) : []),
    // **節の文字は、いちばん最後**（`renderNode` の `part`）。
    //
    // 辺も範囲の円も箱より上に描くので、文字を箱と同じ層に置くと
    // **線が名前を横切る。** 実物の図面では、文字がいちばん上にある。
    ...stack(placed.boxes, plan)
      .map((box) =>
        renderNode(
          box,
          palette,
          plan,
          wall,
          names.get(box.id) ?? null,
          underOf(box, placed, names),
          'text',
        ),
      )
      .filter(Boolean),
  ];
  /**
   * **寸法と図の名前を、先に組み立てておく。**
   *
   * 出す順は前と同じ（通り芯 → 寸法）。**先に作るのは、そこにある文字を数えるため**
   * —— 図の名前（`viewTitle`）は寸法の層に居るので、`under` を見るだけでは
   * 拾えず、通り芯が図の名前を横切っていた（2026-09-16。見本 138 で踏んだ）。
   */
  const marks = plan && drawsDatum(placed) ? dimensionLayer(placed, palette) : '';
  // **縮尺の物差し**（2026-09-25）。実寸で描いた図にだけ出る。
  // 出典の行があれば、物差しはその上へ
  const sourceCount = creditLines(placed, paper.w).rows;
  const sourceRoom = sourceCount > 0 && !sourcesInMargin(placed) ? sourceCount * SOURCE_LINE + 8 : 0;
  const bar = scaleBar(placed, frameOf(placed), paper.h - sourceRoom, inkOf(palette));
  const credits = sourceLayer(placed, paper, inkOf(palette));
  const avoid = plan && drawsDatum(placed) ? wordRects(under.join('') + marks) : [];
  /**
   * **読み上げに「1 枚の絵」として渡す**（`role="img"` と、題を指す `aria-labelledby`）。
   *
   * `<title>` を入れただけでは、読み上げは中の文字を 1 語ずつ拾いにいく ——
   * 平面図なら「LDK」「洋室」「6.0帖」が題より先に、順不同で読まれる。
   * 題の id は**題と地の色から決める。** 1 つのページに図を何枚も貼る（紹介ページ・Markdown の本文）ので、
   * 固定の `title` では id がぶつかり、別の図の題を読んでしまう。
   */
  const sheet = sheetOf(placed.paper ?? null, paper);
  const titleId = placed.title === null || placed.title === '' ? null : `zumen-title-${hashOf(`${placed.title}\u0000${theme}`)}`;
  const label = titleId === null ? '' : ` role="img" aria-labelledby="${titleId}"`;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" ${sheet.attrs}${label}>`,
    /**
     * **図の題は、絵の中には描かないが SVG の中には入れる。**
     *
     * SVG を 1 枚だけ人へ渡す使い方（チャットへ投げる）が実際にある。
     * `<title>` は表示されないので図の見た目は変わらないが、
     * **絵を見られない人と機械には、何の図かが届く**（読み上げ・貼り先の説明）。
     * いちばん最初の子に置く —— 読み上げの順がそこで決まる。
     */
    titleId === null ? '' : `<title id="${titleId}">${escapeText(placed.title!)}</title>`,
    // （物差しは下で、いちばん最後に出す）
    `<defs>${arrowMarkers(placed, plan, palette).join('')}</defs>`,
    /**
     * **地の色は、図そのものが持つ。**
     *
     * 2026-09-15 まで敷いていなかった。`-dark.svg` をそのまま開くと、
     * **箱の外に書いた注記が 1 行も見えなかった** ——
     * 文字は明るい灰で正しいのに、**白い紙の上では白い字**になる。
     * 紹介ページは暗い背景の上に置いているので気づかない。
     */
    `<rect data-paper="1" ${sheet.rect} fill="${palette.paper}"/>`,
    sheet.shift === 0 ? '' : `<g data-margin="${sheet.shift}" transform="translate(${sheet.shift} ${sheet.shift})">`,
    ...under,
    // **通り芯・寸法・方位は最前面。**
    //
    // 一度、通り芯を下敷きにした。**建物の中で消えた** —— 箱の塗りは透けないので、
    // スラブや部屋の下に入ると、外側の切れ端しか見えない。
    // 実物では一点鎖線が**建物を貫いて**見えている。基準線なので、
    // 隠れたら基準として使えない。
    ...(plan && drawsDatum(placed) ? [gridLayer(placed, palette, 'datum', avoid), marks].filter(Boolean) : []),
    // **作図の円と弧**（`src/construct.ts`）。
    //
    // 跡（`trace`）を先に敷いて、形を上に描く。
    // **作図図では跡を消さない** —— 消すと、どう作ったかが読めなくなる。
    ...(placed.strokes.length > 0 ? [strokeLayer(placed, palette)] : []),
    // **物差しはいちばん最後。** 図の上に置く（下に敷くと部屋の塗りで消える）。
    bar,
    // **透かしは図の上に重ねる**（下に敷くと、箱の塗りで消えて切り取れてしまう）。書いたときだけ
    ...(placed.watermark ? [watermarkLayer(placed.watermark, sheet.box, inkOf(palette), (placed.paper ?? null) !== null)] : []),
    // **期限切れの帯は、透かしよりさらに上**（`src/basis.ts`）。古い規則で描いた図だけ
    ...(placed.basis && placed.basis.expired.length > 0 ? [expiryBand(placed.basis, sheet.box, inkOf(palette))] : []),
    // 出典の層は、書いたときだけ（無い図の出力を 1 行も変えない）
    ...(credits === '' ? [] : [credits]),
    sheet.shift === 0 ? '' : '</g>',
    '</svg>',
  ];
  return parts.join('\n');
}

/**
 * 作図を描く。**円と弧しか無い。**
 *
 * ## なぜ折れ線にしないか
 *
 * `via` で刻むと**点の数だけ正本が太る**（見本 122 は 2,516 点で 80 KB）。
 * SVG には円弧の命令（`A`）があるので、**弧のまま出す。**
 * 拡大しても折れない。
 */
function strokeLayer(placed: Placed, palette: Palette): string {
  const ink = palette.node.stroke;
  const trace: string[] = [];
  const body: string[] = [];
  for (const one of placed.strokes) {
    (one.trace ? trace : body).push(drawStroke(one, ink));
  }
  return (
    `<g data-trace="1" opacity="0.28">${trace.join('')}</g>` +
    `<g data-construction="1">${body.join('')}</g>`
  );
}

function drawStroke(one: Stroke, ink: string): string {
  const n = (value: number): number => Math.round(value * 1000) / 1000;
  const skin = `fill="none" stroke="${ink}" stroke-width="${n(one.weight)}"`;
  if (one.shape === 'segment') {
    return (
      `<line x1="${n(one.x0)}" y1="${n(one.y0)}" x2="${n(one.x1)}" y2="${n(one.y1)}" ` +
      `${skin} stroke-linecap="${one.cap}"/>`
    );
  }
  if (one.shape === 'circle') {
    return `<circle cx="${n(one.cx)}" cy="${n(one.cy)}" r="${n(one.r)}" ${skin}/>`;
  }
  const at = (deg: number): [number, number] => {
    const rad = (deg * Math.PI) / 180;
    return [one.cx + one.r * Math.cos(rad), one.cy + one.r * Math.sin(rad)];
  };
  const [x0, y0] = at(one.a0);
  const [x1, y1] = at(one.a1);
  const span = Math.abs(one.a1 - one.a0);
  // **360 度は弧で描けない**（始点と終点が同じ）。円で出す。
  if (span >= 360) return `<circle cx="${n(one.cx)}" cy="${n(one.cy)}" r="${n(one.r)}" ${skin}/>`;
  const large = span > 180 ? 1 : 0;
  const sweep = one.a1 > one.a0 ? 1 : 0;
  const path =
    `<path d="M${n(x0)} ${n(y0)}A${n(one.r)} ${n(one.r)} 0 ${large} ${sweep} ${n(x1)} ${n(y1)}" ` +
    `${skin} stroke-linecap="${one.cap}"/>`;
  if (one.terminal === null) return path;
  // **端の玉。** 実物のロゴがそうしている（丸い終端を、線より少し太らせる）。
  const ball = ([x, y]: [number, number]): string =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(one.terminal!)}" fill="${ink}"/>`;
  return path + ball([x0, y0]) + ball([x1, y1]);
}

/**
 * 描く順。**平面図では、大きいものから先に描く。**
 *
 * 箱の塗りは透けないので、後に描いたものが前に出る。
 * 伏図で、スラブ（152×276）が正本の後ろに来ていたため、
 * **大梁と柱の線をスラブが塗り潰した**。
 * 平面図でも、広い部屋が狭い部屋の壁を消す同じ壊れ方になる。
 *
 * 構成図では起きない（箱は重ならない）ので、並べ替えない。
 * **正本の順序は、読み手が意味を持たせている可能性がある。**
 */
/**
 * **撮る範囲の扇を、箱の並びのどこへ差し込むか**（`src/facing.ts`。2026-12-02）。
 *
 * 扇を箱の上に描くと、カメラの番号と撮られる人の名前を破線が串刺しにする（見本 429）。
 * かといって箱ぜんぶの下に敷くと、**カメラを囲む大きな枠の塗りが扇を丸ごと隠す**（見本 117）。
 * だから扇は、**カメラの中心を囲む箱のうち最後に描くものの直後**へ置く。
 * 箱は大きい順に描くので、囲む枠より上、カメラと人の印より下になる。
 */
function fanSlots(ordered: readonly Box[], draw: (box: Box) => string): { at: number; svg: string }[] {
  return ordered.flatMap((box) => {
    const svg = draw(box);
    if (svg === '') return [];
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    let at = 0;
    ordered.forEach((other, i) => {
      if (other.id === box.id) return;
      if (cx > other.x && cx < other.x + other.w && cy > other.y && cy < other.y + other.h && other.w * other.h > box.w * box.h) at = i + 1;
    });
    return [{ at, svg }];
  });
}

/** 箱の並びに、扇を差し込む（同じ位置なら書いた順）。 */
function withFans(bodies: readonly string[], fans: readonly { at: number; svg: string }[]): string[] {
  const out: string[] = [];
  bodies.forEach((body, i) => {
    out.push(...fans.filter((f) => f.at === i).map((f) => f.svg));
    out.push(body);
  });
  out.push(...fans.filter((f) => f.at >= bodies.length).map((f) => f.svg));
  return out;
}

/** 箱を描く順。画面（`app/lib/scene.ts`）も同じ順を使う。 */
export function stack(boxes: Box[], plan: boolean): Box[] {
  if (!plan) return boxes;
  // **立体は、平面の箱のあとに奥から手前へ**（`src/solid.ts`）。
  return paintOrder([...boxes].sort((a, b) => b.w * b.h - a.w * a.h));
}

/**
 * 通り芯（`src/grid.ts`）。**建物を貫いて描く。**
 *
 * 実物では一点鎖線が建物を貫いて外まで伸び、端に符号が丸で付く。
 * **下敷きにすると建物の中で消える**（箱の塗りは透けない）。
 * 基準線が隠れたら、基準として使えない。
 */
/**
 * 基準線か、図の名前を描く図か。
 *
 * **紙ぜんたいの `grid` が空でも描く。** `views` の中に芯があれば通り芯と寸法、
 * 芯が無くても**図の名前**は出る。
 *
 * **2026-09-15 の直し。** 芯があるかどうかだけで決めていたので、
 * コンパスの作図図（見本 127。目盛りを使わないことが中身）では
 * **図の名前が 1 つも描かれなかった。** 名前は寸法の付属品ではない。
 */
function drawsDatum(placed: Placed): boolean {
  // **方位は通り芯の連れではない。**
  //
  // 敷地の見取図・避難経路図・現場検証の図は、通り芯を引かずに方位だけ要る。
  // 方位記号は寸法と同じ層に乗っているので、**層ごと描かないと黙って消えていた**
  // （2026-09-16。見本 156 を描いていて当たった）。
  return hasGrid(placed.grid) || placed.views.length > 0 || placed.north !== null;
}

/**
 * **通り芯が切れる場所** —— 下に描いた文字が占めている矩形。
 *
 * ## なぜ正本ではなく、描いた結果を読むのか
 *
 * 文字を置いているのは `renderNode`・`renderGroup`・`drawRange`・`floorBands` で、
 * 位置の決め方はそれぞれ違う（符号は箱の隅、名前は真ん中、範囲の注記は円の脇）。
 * **同じ幾何を 2 か所に書かない** —— 起こし直すと必ずずれる。
 * `<text>` を数えれば、どこが置いたかに関わらず全部入る。
 *
 * 回した文字（`rotate`）は当たり判定が合わないので見ない。
 */
/**
 * **紙の上で重なっている文字の組**（描いた結果を数える）。
 *
 * `overlappingText`（`src/names.ts`）は**節の名前どうし**しか見ていない。
 * 符号（`tag`）・通り芯の符号・寸法の数値・範囲の注記・図の名前は、
 * どれも描く側が置いているので、**観測値からは丸ごと抜けている** ——
 * 廊下の名前 `HALL` に機械の符号 `AHU` が乗って「HAHLU」と出ても 0 のままだった
 * （2026-09-17。見本 163）。
 *
 * **同じ幾何を 2 か所に書かない。** 描いた `<text>` を数えれば、
 * どこが置いたかに関わらず全部入る。回した文字は当たり判定が合わないので見ない。
 *
 * 2px 触れているだけは数えない（下地の板が抜いてあるので読める）。
 */
/** 紙に出た文字ひとつ。**どの節のものか分かるときは id も持つ。** */
export interface Word {
  text: string;
  /** 節の名前・符号なら、その節の id（`<g data-name>`）。寸法や図の名前は null。 */
  id: string | null;
}

/** 重なっている量（px）。**どちらへ何 px 逃がせばよいか**を、描く側に渡す。 */
export interface Overlap {
  x: number;
  y: number;
}

export function overlappingInk(svg: string): [Word, Word, Overlap][] {
  const words = inkWords(svg);
  const found: [Word, Word, Overlap][] = [];
  const gap = 2;
  for (let i = 0; i < words.length; i += 1) {
    for (let j = i + 1; j < words.length; j += 1) {
      const a = words[i]!.rect;
      const b = words[j]!.rect;
      const apart =
        a.x + a.w <= b.x + gap ||
        b.x + b.w <= a.x + gap ||
        a.y + a.h <= b.y + gap ||
        b.y + b.h <= a.y + gap;
      if (apart) continue;
      // **どれだけずらせば離れるか。** 重なっている幅 ＋ 空ける分。
      const x = Math.ceil(Math.min(a.x + a.w - b.x, b.x + b.w - a.x)) + gap;
      const y = Math.ceil(Math.min(a.y + a.h - b.y, b.y + b.h - a.y)) + gap;
      found.push([words[i]!.word, words[j]!.word, { x, y }]);
    }
  }
  return found;
}

/** 紙に出た文字を、矩形つきで全部拾う。**回した文字は当たり判定が合わないので見ない。** */
export function inkWords(svg: string): { rect: Rect; word: Word }[] {
  // **透かしは数えない**（`src/watermark.ts`）。図に重ねるのが役目で、重なりは中身そのもの
  svg = svg.replace(/<g data-name="watermark"[^>]*>[\s\S]*?<\/g>/g, '');
  // **期限切れの帯も数えない**（`src/basis.ts`）。図の上に重ねて、切り取れなくするのが役目
  svg = svg.replace(/<g data-name="basis-expired"[^>]*>[\s\S]*?<\/g>/g, '');
  const words: { rect: Rect; word: Word }[] = [];
  const groups: (string | null)[] = [];
  const token = /<g\b([^>]*)>|<\/g>|<text x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>([^<]*)<\/text>/g;
  for (const found of svg.matchAll(token)) {
    if (found[0].startsWith('</g')) {
      groups.pop();
      continue;
    }
    if (found[0].startsWith('<g')) {
      groups.push(/data-name="([^"]*)"/.exec(found[1] ?? '')?.[1] ?? null);
      continue;
    }
    const style = found[4] ?? '';
    const text = unescapeText(found[5] ?? '');
    if (style.includes('rotate') || text.trim() === '') continue;
    const font = Number(/font-size="([\d.]+)"/.exec(style)?.[1] ?? NAME_FONT);
    const anchor = /text-anchor="(\w+)"/.exec(style)?.[1] ?? 'start';
    const w = labelWidth(text, font);
    const x = Number(found[2]);
    const y = Number(found[3]);
    const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const id = [...groups].reverse().find((name) => name !== null) ?? null;
    words.push({ rect: { x: left, y: y - font, w, h: font }, word: { text, id } });
  }
  return words;
}

/**
 * **線が、枠の無い注記の字を端から端まで横切っている**（2026-09-21。課題 20）。
 *
 * 罹災証明の被害認定（見本 224）で、基礎の寸法線が
 * 「床は地面より 0.4m 高い（この図の前提）」を **264px ぶん串刺し**にしていた。
 * 箱の中の字なら枠が「これは中身だ」と言うが、**枠の無い注記には枠が無い** ——
 * 線は取り消し線にしか見えない。
 *
 * **短い交差は数えない。** 測ったら 4px 以上で数えると見本 319 枚中 54 枚、
 * 寸法の数字が自分の寸法線に乗っているだけのものまで入る（それは正しい置き方）。
 * **40px 以上**にすると 10 枚 12 本まで落ち、残ったのは全部直すべきものだった。
 */
export function linesOverText(
  svg: string,
  placed: Placed,
): { edge: string; box: string; text: string; px: number }[] {
  const notes = placed.boxes.filter((box) => box.marker === 'none');
  const words = inkWords(svg)
    .map((found) => {
      const cx = found.rect.x + found.rect.w / 2;
      const cy = found.rect.y + found.rect.h / 2;
      const box = notes.find((b) => cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h);
      return box === undefined ? null : { rect: found.rect, text: found.word.text, box: box.id };
    })
    .filter((found) => found !== null);

  const found: { edge: string; box: string; text: string; px: number }[] = [];
  for (const edge of placed.edges) {
    for (let i = 0; i + 1 < edge.points.length; i += 1) {
      for (const word of words) {
        // **自分が刺さっている注記は数えない。** 辺の端はそこに着くのが正しい。
        if (ownerOf(edge.from) === word.box || ownerOf(edge.to) === word.box) continue;
        const px = insideLength(edge.points[i]!, edge.points[i + 1]!, word.rect);
        if (px >= 40) {
          found.push({ edge: edge.id, box: word.box, text: word.text, px: Math.round(px) });
        }
      }
    }
  }
  return found;
}

/**
 * **通り芯の符号の丸が、箱に乗っている組**（描いた結果を数える）。
 *
 * 丸は図の外側へ置くので、**紙ぜんたいの通り芯**では箱に当たらない。
 * 当たるのは **図（`views`）の芯** —— 図の外は紙のほかの部分で、表や注記が置ける。
 * 見本 134（梁の配筋図）で、断面図の X1・X2 の丸が上の表に乗っていたのを、
 * 人が実物で見て見つけた（2026-12-16）。文字どうし（`overlappingInk`）は丸を見ず、
 * 箱どうし（`straddles`）は丸を知らないので、**どの検査も 0 のままだった。**
 *
 * 描いた `<circle>` を数える（丸の位置を 2 か所で計算しない）。
 * 2px 触れているだけは数えない。
 */
export function codesOverBoxes(svg: string, placed: Placed): { code: string; box: string }[] {
  const found: { code: string; box: string }[] = [];
  const gap = 2;
  /**
   * **枠の無い注記（`marker: none`）は、箱ではなく描いた文字で見る。**
   * 注記の箱は見えないので、丸が箱の空いた所にかかっても読める。
   */
  const words = inkWords(svg);
  const targets = placed.boxes.flatMap((box) =>
    box.marker === 'none'
      ? words.filter((w) => w.word.id === box.id).map((w) => ({ id: box.id, ...w.rect }))
      : [{ id: box.id, x: box.x, y: box.y, w: box.w, h: box.h }],
  );
  for (const layer of svg.matchAll(/<g data-grid="true">([\s\S]*?)<\/g>/g)) {
    const pattern = new RegExp(`<circle cx="([\\d.-]+)" cy="([\\d.-]+)" r="${CODE_R}"[^>]*/><text[^>]*>([^<]*)</text>`, 'g');
    for (const hit of layer[1]!.matchAll(pattern)) {
      const cx = Number(hit[1]);
      const cy = Number(hit[2]);
      const code = hit[3]!;
      for (const box of targets) {
        const apart =
          cx + CODE_R <= box.x + gap ||
          box.x + box.w <= cx - CODE_R + gap ||
          cy + CODE_R <= box.y + gap ||
          box.y + box.h <= cy - CODE_R + gap;
        if (!apart && !found.some((f) => f.code === code && f.box === box.id)) found.push({ code, box: box.id });
      }
    }
  }
  return found;
}

/** 線分が矩形の中を通る長さ（Liang–Barsky）。 */
function insideLength(a: { x: number; y: number }, b: { x: number; y: number }, rect: Rect): number {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - rect.x, rect.x + rect.w - a.x, a.y - rect.y, rect.y + rect.h - a.y];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i]! < 0) return 0;
      continue;
    }
    const t = q[i]! / p[i]!;
    if (p[i]! < 0) {
      if (t > t1) return 0;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return 0;
      if (t < t1) t1 = t;
    }
  }
  return Math.max(0, t1 - t0) * Math.hypot(dx, dy);
}

/** 書き出すときに逃がした記号を戻す（幅を測るため）。 */
function unescapeText(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function wordRects(svg: string): Rect[] {
  const out: Rect[] = [];
  for (const found of svg.matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>([^<]*)<\/text>/g)) {
    const style = found[3] ?? '';
    const text = found[4] ?? '';
    if (style.includes('rotate') || text.trim() === '') continue;
    const font = Number(/font-size="([\d.]+)"/.exec(style)?.[1] ?? NAME_FONT);
    const anchor = /text-anchor="(\w+)"/.exec(style)?.[1] ?? 'start';
    const w = labelWidth(text, font);
    const x = Number(found[1]);
    const y = Number(found[2]);
    out.push({
      x: anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x,
      y: y - font,
      w,
      h: font,
    });
  }
  return out;
}

function gridLayer(
  placed: Placed,
  palette: Palette,
  only: 'tick' | 'datum' | undefined,
  avoid: readonly Rect[],
): string {
  const frame = frameOf(placed);
  const ink = inkOf(palette);
  // **図が 2 つ以上あれば、芯はその図の中だけを走る**。
  // 紙ぜんたいを貫くと、隣の図を串刺しにする。
  const body =
    drawGrid(placed.grid, frame, ink, only, avoid) +
    placed.views.map((view) => drawGrid(view.grid, view, ink, only, avoid)).join('');
  // **空の層は出さない。** 出すと「通り芯は箱より後ろ」を測る側が、
  // 中身の無い層を先に見つけてしまう。
  if (body === '') return '';
  return `<g data-grid="${only === 'tick' ? 'tick' : 'true'}">${body}</g>`;
}

/** 寸法線と方位。**最前面**（数値が隠れると読めない）。 */
function dimensionLayer(placed: Placed, palette: Palette): string {
  const frame = frameOf(placed);
  const ink = inkOf(palette);
  const north = placed.north === null ? '' : drawNorth(placed.north, frame, ink);
  /**
   * **寸法は図ごとに測る**。
   *
   * 1 組しか持っていなかったので、1 枚に 2 つの図を置くと**通しで測っていた** ——
   * 見本 45（駅の構内図）で「**2 階を合わせた全長 82,000**」という
   * 意味のない数字が出た。図ごとに測れば、その図の中の寸法しか出ない。
   *
   * 縮尺も図ごと。**書いていない図は、紙ぜんたいの `scale` を使う。**
   */
  const perView = placed.views
    .map(
      (view) =>
        drawDimensions(
          view.grid,
          view,
          view.mm ?? placed.mm,
          ink,
          view.mm === null ? placed.feet : view.feet,
          view.mm === null ? placed.unit : view.unit,
        ) +
        viewTitle(view, ink),
    )
    .join('');
  return (
    '<g data-dimensions="true">' +
    drawDimensions(placed.grid, frame, placed.mm, ink, placed.feet, placed.unit) +
    perView +
    north +
    '</g>'
  );
}

/**
 * 図の名前（「上甲板」「1 階平面図」）。**書かなければ描かない。**
 *
 * 実物の各階平面図・一般配置図は、**どの図かを図ごとに書く。**
 * 書かないと、並んだ 2 枚のどちらが何階なのか読めない。
 *
 * 置くのは図の下、**寸法と符号より外側**（重ねると数値に乗る）。
 */
/** 図の名前の字の大きさ（`viewTitle` と、それを検査する側で同じ値を見る）。 */
export const VIEW_TITLE_FONT = 13;

/**
 * **図の名前が紙のどこを取るか**（2026-09-19）。
 *
 * 名前は図の**下辺のすぐ下**に置かれる。だから、その図の中身が下辺からはみ出すと
 * **名前が中身の上に乗る。** 描く側と検査する側（`src/cli.ts`）が
 * 同じ場所を見られるように、ここから返す。
 */
export function viewTitleBox(view: View): { x: number; y: number; w: number; h: number } | null {
  if (view.title === null || view.title === '') return null;
  const w = labelWidth(view.title, VIEW_TITLE_FONT);
  const y = view.y + view.h + (hasAxes(view) ? VIEW_TITLE_GAP : 22);
  return { x: view.x + view.w / 2 - w / 2, y: y - 11, w, h: 15 };
}

function viewTitle(view: View, ink: Ink): string {
  if (view.title === null || view.title === '') return '';
  const x = Math.round(view.x + view.w / 2);
  // **芯の無い図は、下に符号も寸法も出ない。** 同じだけ空けると離れすぎて、
  // どの図の名前か分からなくなる。
  const y = Math.round(view.y + view.h + (hasAxes(view) ? VIEW_TITLE_GAP : 22));
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${ink.font}" font-size="${VIEW_TITLE_FONT}" font-weight="600" fill="${ink.text}" data-view="${view.id}">${escapeText(view.title)}</text>`;
}

/**
 * 図の名前を、図の下どれだけ外に置くか。
 *
 * **芯の符号（丸）と、2 段の寸法より外。** 内側へ入れると、
 * 総寸法の数値と同じ場所を取る。
 */
const VIEW_TITLE_GAP = MARGIN.code + CODE_R + 26;

/** 図の中身が占める矩形。通り芯の長さと、寸法線を置く位置がここから決まる。 */
/**
 * **外へ出した名前の分だけ、紙を広げる。**
 *
 * 名前は箱の外へ出るので、箱の外周で紙を切ると**端の名前が切れる。**
 * 広げられるのは右と下だけ（左と上は座標が負になるので `src/names.ts` が避ける）。
 */
function paperFor(placed: Placed, plans: Map<string, Plan>): { w: number; h: number } {
  let w = placed.width;
  let h = placed.height;
  for (const box of placed.boxes) {
    const plan = plans.get(box.id);
    if (plan === undefined || plan.kind !== 'outside') continue;
    const half =
      Math.max(
        labelWidth(box.label, NAME_FONT),
        box.technology === null ? 0 : labelWidth(subLine(box.technology), SUB_FONT),
      ) / 2;
    const rows = box.technology === null ? 1 : 2;
    w = Math.max(w, plan.x + half + 12);
    h = Math.max(h, (plan.above ? plan.y : plan.y + (rows - 1) * 12) + 12);
  }
  // **囲みの名前も、囲みより長いことがある。**
  // 見本 39（経絡と経穴）で「手の陽明大腸経　LI　20 穴　流注は手から顔へ」が
  // 紙の 110px 外まで伸びていた（2026-09-15）。名前は囲みの左上から右へ書く。
  for (const group of placed.groups) {
    w = Math.max(w, group.x + 12 + labelWidth(group.label, GROUP_FONT) + 12);
  }
  // **縮尺の物差しのぶん、紙を下へ伸ばす**（2026-09-25）。
  // 伸ばさずに枠の中へ置いたら、**通り芯の丸と重なった**（見本 14 で踏んだ）。
  // 刷る紙を決めた図には物差しを足さない（scaleBar）。足すと、その分だけ図が縮んで刷られる
  if (placed.mm !== null && placed.mm > 0 && (placed.paper === null || placed.paper === undefined)) h += 42;
  // **出典の行のぶん、さらに下へ伸ばす**（`src/sources.ts`）。物差しより下、紙のいちばん下に置く
  const lines = sourceLines(placed.sources);
  // 刷る紙を決めた図では、出典は紙の下の余白に刷る（図の大きさに数えない。sourceLayer）
  if ((lines.length > 0 || placed.basis) && !sourcesInMargin(placed)) {
    for (const line of lines) w = Math.max(w, PAD_LEFT + labelWidth(line, SOURCE_FONT) + 12);
    // **「いつの規則で」の 1 行は、いまの幅で出典の最後の段に入るかを見てから**（入らなければ段を足し、幅はその 1 行のぶんだけ）
    const credits = creditLines(placed, w);
    h += credits.rows * SOURCE_LINE + 8;
    const stamp = credits.lines.find((l) => l.exported !== null);
    if (stamp !== undefined && !stamp.right) w = Math.max(w, PAD_LEFT + labelWidth(stamp.text, SOURCE_FONT) + 12);
  }
  // **期限切れの帯が紙より高くなるなら、紙を下へ伸ばす**（`src/basis.ts`。細い図で折り返した帯が下へはみ出していた）。
  // 刷る紙を決めた図は紙の大きさが決まっているので伸ばさない（決まった紙は帯より十分高い）
  if (placed.basis && placed.basis.expired.length > 0 && (placed.paper === null || placed.paper === undefined)) {
    const band = bandOf(placed.basis, w + 2 * PAPER_MARGIN);
    h = Math.max(h, band.height - 2 * PAPER_MARGIN);
  }
  return { w, h };
}

/**
 * **紙の大きさを SVG に書く**（`src/paper.ts`）。
 *
 * 紙を決めていない図は、これまでどおり px の幅と高さ（出力は 1 字も変えない）。
 * 決めた図は mm で書き、`viewBox` を紙ぜんたいへ広げて、図を余白の内側に収める。
 */
/**
 * **紙の余白**（紙を決めていない図。2026-12-16）。
 *
 * 中身の外周で紙を切っていたので、通り芯の丸や注記が**紙の縁に接していた**（見本 131・134 など）。
 * 人は縁ぎりぎりに描かれた図を正常と思わない —— 見切れているのでは、と余計な心配が生まれる
 * （実物を見た人の指摘）。**中身はそのままの座標で描き、紙だけを四方へこの分広げて、中身を内へずらす。**
 * 中身の座標を変えないので、文字・線・丸の当たり判定は前と同じ数で測れる。
 */
export const PAPER_MARGIN = 24;

function sheetOf(sheet: Paper | null, paper: { w: number; h: number }): { attrs: string; rect: string; box: Frame; shift: number } {
  if (sheet === null) {
    const m = PAPER_MARGIN;
    const w = paper.w + 2 * m;
    const h = paper.h + 2 * m;
    return {
      attrs: `width="${size(w)}" height="${size(h)}" viewBox="0 0 ${size(w)} ${size(h)}"`,
      rect: `x="0" y="0" width="${size(w)}" height="${size(h)}"`,
      // 中身の座標で見た紙（透かしの対角に使う）
      box: { x: -m, y: -m, w, h },
      shift: m,
    };
  }
  const box = pageBox(sheet, paper.w, paper.h);
  const d1 = (v: number): number => Math.round(v * 10) / 10;
  const view = `${d1(box.x)} ${d1(box.y)} ${d1(box.w)} ${d1(box.h)}`;
  return {
    attrs: `width="${d1(sheet.w)}mm" height="${d1(sheet.h)}mm" viewBox="${view}" data-paper-size="${sheet.size}" data-paper-orient="${sheet.orient}"`,
    rect: `x="${d1(box.x)}" y="${d1(box.y)}" width="${d1(box.w)}" height="${d1(box.h)}"`,
    box,
    // 刷る紙を決めた図は、紙の余白を paper.ts が持っている
    shift: 0,
  };
}

/**
 * **透かし**（`src/watermark.ts`）。紙（紙を決めていなければ図）の真ん中を、左下から右上への対角に沿って横切る。
 *
 * 字の大きさは対角の 6 割に収まるように決める。添える 1 行は透かしの下に、同じ傾きで、対角の 8 割まで。
 * **添える 1 行は、紙の縁から `WATERMARK_EDGE` px の内側に収める**（2026-12-24）。1 行は対角から下へずらして置くので、
 * 長い 1 行は紙の角を越えていた（見本 465 は右の縁、466 は下の縁に触れていた）。収まるまで字を小さくする（下限は対角の 0.7%）。
 * 下限まで小さくしても入らなければ、検査が `watermark-note-edge` で知らせる。
 */
export const WATERMARK_EDGE = 24;

/** 透かしの字の大きさと、添える 1 行の外形の 4 隅（紙の座標）。検査とテストが同じ計算を使う。 */
export function watermarkGeometry(mark: Watermark, box: Frame, onPaper = true): { big: number; small: number; noteCorners: [number, number][]; fits: boolean } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const diag = Math.hypot(box.w, box.h);
  const theta = -Math.atan2(box.h, box.w);
  const per = (t: string): number => labelWidth(t, 100) / 100;
  const big = Math.max(12, Math.min(diag * 0.6 / per(mark.text), box.h * 0.4));
  if (mark.note === null) return { big, small: 0, noteCorners: [], fits: true };
  const corners = (font: number): [number, number][] => {
    const half = per(mark.note!) * font / 2;
    const mid = big * 0.5 + font * 1.2;
    const local: [number, number][] = [[-half, mid - font * 0.6], [half, mid - font * 0.6], [half, mid + font * 0.6], [-half, mid + font * 0.6]];
    return local.map(([u, v]) => [cx + u * Math.cos(theta) - v * Math.sin(theta), cy + u * Math.sin(theta) + v * Math.cos(theta)]);
  };
  const inside = (pts: [number, number][]): boolean =>
    pts.every(([x, y]) => x >= box.x + WATERMARK_EDGE && x <= box.x + box.w - WATERMARK_EDGE && y >= box.y + WATERMARK_EDGE && y <= box.y + box.h - WATERMARK_EDGE);
  // 下限は紙の大きさに対する割合で決める（viewBox の単位の固定の px にしない）。対角の 0.7% ——
  // Letter の対角 352mm に刷れば 2.5mm（JIS Z 8313 の下限）。紙を決めていない図は、画面で読める 8px も下回らない
  const floor = onPaper ? diag * WATERMARK_NOTE_FLOOR : Math.max(8, diag * WATERMARK_NOTE_FLOOR);
  let small = Math.max(floor, Math.min(big * 0.16, diag * 0.8 / per(mark.note)));
  while (small > floor && !inside(corners(small))) small = Math.max(floor, small - diag * 0.0004);
  return { big, small, noteCorners: corners(small), fits: inside(corners(small)) };
}

/** 添える 1 行の字の下限（対角に対する割合）。 */
export const WATERMARK_NOTE_FLOOR = 0.007;

/**
 * **書き出した SVG の、透かしの 1 行が紙（図）の縁から `WATERMARK_EDGE` px の内側にあるか**（検査が使う）。
 * 下限の字まで小さくしても入らないときだけ外れる。透かしの無い図・1 行の無い透かしは真。
 */
export function watermarkNoteInside(svg: string): boolean {
  const g = /<g data-name="watermark"[^>]*transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)">([\s\S]*?)<\/g>/.exec(svg);
  if (g === null) return true;
  const texts = [...g[4]!.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)];
  const vb = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg);
  if (texts.length < 2 || vb === null) return true;
  const [bx, by, bw, bh] = vb.slice(1).map(Number) as [number, number, number, number];
  const th = (Number(g[1]) * Math.PI) / 180;
  const [cx, cy] = [Number(g[2]), Number(g[3])];
  const t = texts[1]!;
  const [x, y, font] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const body = t[4]!.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const half = (labelWidth(body, 100) / 100) * font / 2;
  const slack = WATERMARK_EDGE - 0.5;
  return ([[-half, -font * 0.6], [half, -font * 0.6], [half, font * 0.6], [-half, font * 0.6]] as const).every(([du, dv]) => {
    const u = x - cx + du;
    const v = y - cy + dv;
    const px = cx + u * Math.cos(th) - v * Math.sin(th);
    const py = cy + u * Math.sin(th) + v * Math.cos(th);
    return px >= bx + slack && px <= bx + bw - slack && py >= by + slack && py <= by + bh - slack;
  });
}

function watermarkLayer(mark: Watermark, box: Frame, ink: Ink, onPaper: boolean): string {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const angle = -Math.atan2(box.h, box.w) * 180 / Math.PI;
  const { big, small } = watermarkGeometry(mark, box, onPaper);
  const r = (v: number): string => String(Math.round(v * 10) / 10);
  const text = (y: number, font: number, body: string, opacity: number): string =>
    `<text x="${r(cx)}" y="${r(y)}" text-anchor="middle" dominant-baseline="central" font-family="${ink.font}" font-size="${r(font)}" font-weight="bold" fill="${ink.text}" fill-opacity="${opacity}">${escapeText(body)}</text>`;
  const rows = [text(cy, big, mark.text, WATERMARK_OPACITY)];
  if (mark.note !== null) rows.push(text(cy + big * 0.5 + small * 1.2, small, mark.note, WATERMARK_NOTE_OPACITY));
  return `<g data-name="watermark" pointer-events="none" transform="rotate(${r(angle)} ${r(cx)} ${r(cy)})">${rows.join('')}</g>`;
}

/**
 * **期限切れの帯**（`src/basis.ts`）。紙（紙を決めていなければ図）の上端いっぱいに、図の上に重ねて描く。
 *
 * 正本のコメントや画面の警告だけだと、SVG・PDF を 1 枚だけ貼る使い方で消える。だから図そのものに出す。
 * 色は足さない —— 地と字を入れ替える（濃い地に、紙の色の字）。どちらの地の色でも読める。
 */
function expiryBand(basis: BasisStamp, box: Frame, ink: Ink): string {
  const band = bandOf(basis, box.w);
  return bandLayer(band.lines, band.font, box, ink);
}

/** 帯の字・大きさ・高さ（紙の幅から決まる）。紙を伸ばす計算（`paperFor`）と描く側で同じものを使う。 */
function bandOf(basis: BasisStamp, width: number): { lines: string[]; font: number; height: number } {
  const m = messages(basis.japanese ? 'ja' : 'en').figure;
  const lines = basis.expired.map((e) =>
    e.code === 'basis-stale' ? m.basisStale(e.date, e.rule ?? basis.rule) : e.code === 'basis-superseded' ? m.basisSuperseded(e.date, e.rule ?? basis.rule) : m.basisTransitionEnded(e.date, e.rule ?? basis.rule),
  );
  const room = width * 0.94;
  const fit = Math.min(...lines.map((t) => room / (labelWidth(t, 100) / 100)));
  const font = Math.max(BAND_MIN_FONT, Math.min(Math.max(12, width * 0.016), fit));
  // **細い紙では折り返す**（字を下限より小さくしない。帯からはみ出させない）
  const rows = fit >= BAND_MIN_FONT ? lines : lines.flatMap((t) => wrapToWidth(t, room, font));
  return { lines: rows, font, height: rows.length * font * 1.6 + font * 0.4 };
}

/** 帯の字の下限（px）。これより細い紙では、小さくせずに折り返す。 */
const BAND_MIN_FONT = 8;

/** 1 字ずつ足して、幅に収まる所で切る（帯の文は空白の少ない日本語なので、語では切らない）。 */
function wrapToWidth(text: string, width: number, font: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const ch of text) {
    if (line !== '' && labelWidth(line + ch, font) > width) {
      out.push(line);
      line = '';
    }
    line += ch;
  }
  if (line !== '') out.push(line);
  return out;
}

/** 帯を描く（上端いっぱいの地と、1 行ずつの字）。 */
function bandLayer(lines: readonly string[], font: number, box: Frame, ink: Ink): string {
  const row = font * 1.6;
  // bandOf の height と同じ式
  const h = lines.length * row + font * 0.4;
  const r = (v: number): string => String(Math.round(v * 10) / 10);
  const rows = lines.map(
    (t, i) =>
      `<text x="${r(box.x + box.w / 2)}" y="${r(box.y + font * 0.2 + (i + 0.5) * row)}" text-anchor="middle" dominant-baseline="central" font-family="${ink.font}" font-size="${r(font)}" font-weight="bold" fill="${ink.paper}">${escapeText(t)}</text>`,
  );
  return `<g data-name="basis-expired" pointer-events="none"><rect x="${r(box.x)}" y="${r(box.y)}" width="${r(box.w)}" height="${r(h)}" fill="${ink.text}" fill-opacity="0.9"/>${rows.join('')}</g>`;
}

/** 出典の左端（物差しと揃える）。 */
const PAD_LEFT = 20;

/** 下端の 1 行と、同じ段の出典との間（字 2 つ半ほど）。 */
const STAMP_GAP = 24;

/** 下端に並べる 1 行。`right` は右寄せ（出典の最後の行と同じ段に置いた「いつの規則で」の 1 行）。 */
interface CreditLine {
  text: string;
  url: string | null;
  /** 書き出した日（「いつの規則で」の 1 行だけ）。`data-exported` に入れる。 */
  exported: string | null;
  row: number;
  right: boolean;
}

/**
 * **図の下端に並べる行**（2026-12-23）。出典を 1 件 1 行、`basis` のある図には「いつの規則で、いつ書き出したか」の 1 行を足す。
 *
 * その 1 行は、**出典の最後の行の右端に、同じ段で置く**（入らなければ出典の下にもう 1 段）。
 * 段を足すと、刷る紙を決めた図では出典が余白に入らなくなり、図がその分だけ縮んで刷られる（見本 418 で 4% 縮んだ）。
 * 書き出した日の行は `data-exported` を持つ（見本を比べるときに、その日付だけを伏せる。`src/basis.ts` の `withoutExportDate`）。
 *
 * `width` は行を並べられる幅（紙を決めていない図は図の幅、余白に刷る図は紙の幅）。
 */
function creditLines(placed: Placed, width: number): { lines: CreditLine[]; rows: number } {
  const lines: CreditLine[] = sourceLines(placed.sources).map((text, i) => ({ text, url: placed.sources[i]!.url, exported: null, row: i, right: false }));
  const b = placed.basis;
  if (b === null || b === undefined) return { lines, rows: lines.length };
  const m = messages(b.japanese ? 'ja' : 'en').figure;
  const named = (rule: string, j: Jurisdiction | null): string => {
    const where = jurisdictionLabel(j, m);
    return where === null ? rule : m.ruleInJurisdiction(rule, where);
  };
  const bases = b.bases.map((x) => ({ rule: named(x.rule, x.jurisdiction), version: x.version }));
  const text = m.basisStamp(named(b.rule, b.jurisdiction), b.version, b.checked, b.exported, bases);
  const last = lines[lines.length - 1];
  const shares = last !== undefined && PAD_LEFT + labelWidth(last.text, SOURCE_FONT) + STAMP_GAP + labelWidth(text, SOURCE_FONT) + PAD_LEFT <= width;
  const row = shares ? last.row : lines.length;
  return { lines: [...lines, { text, url: null, exported: b.exported, row, right: shares }], rows: row + 1 };
}

/**
 * **規則の名前に添える国と法域**（2026-12-24）。国の段（`national`）と、段の分からない古い書き方の票には添えない ——
 * 日本の国の票は id（`jp/…`）だけで足りる。米国では同じ国の中に連邦と州の決まりが重なるので、どちらかを言う。
 */
function jurisdictionLabel(j: Jurisdiction | null, m: ReturnType<typeof messages>['figure']): string | null {
  if (j === null || j.level === null || j.level === 'national') return null;
  if (j.level === 'federal') return m.jurisdictionFederal(j.country);
  if (j.level === 'state') return m.jurisdictionState(j.region ?? j.country);
  if (j.level === 'prefecture') return m.jurisdictionPrefecture(j.region ?? j.country);
  return m.jurisdictionMunicipal(j.region ?? j.country, j.locality ?? '');
}

/** 余白に刷るときに並べられる幅（紙の幅）。 */
function marginWidth(paper: Paper): number {
  return paper.w / MM_PER_PX;
}

/** 出典を 1 件 1 行の文に。 */
function sourceLines(sources: readonly Source[]): string[] {
  // **図の言葉に合わせる。** 出典の名前にかなも漢字も無ければ英語の図とみなす（英語の図で「出典：」と出ていた）
  const japanese = sources.some((s) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(s.name));
  const m = messages(japanese ? 'ja' : 'en').figure;
  return sources.map((s) =>
    m.source([s.name, s.retrieved === null ? '' : m.retrieved(s.retrieved), s.license === null ? '' : `　${s.license}`].join('')),
  );
}

/**
 * **出典を、紙の下の余白に刷れるか**（刷る紙を決めた図だけ。2026-11-10）。
 *
 * 余白に入るなら、図の大きさに数えない —— 図の下へ足すと、その分だけ図が縮んで刷られる。
 * 入らない（行が多い・長い）なら、これまでどおり図の下へ足す。出典は消さない。
 */
function sourcesInMargin(placed: Placed): boolean {
  if (placed.paper === null || placed.paper === undefined) return false;
  const width = marginWidth(placed.paper);
  const { lines, rows } = creditLines(placed, width);
  if (lines.length === 0) return false;
  const room = placed.paper.margin / MM_PER_PX;
  return rows * SOURCE_LINE + 4 <= room && lines.every((line) => line.right || PAD_LEFT + labelWidth(line.text, SOURCE_FONT) + 12 <= width);
}

/** 出典の行を描く。名前に URL があれば、そこへ繋ぐ。 */
function sourceLayer(placed: Placed, paper: { w: number; h: number }, ink: Ink): string {
  // **刷る紙を決めた図は、紙の下の余白に刷る。** 図の下へ足すと、その分だけ図が縮んで刷られる
  const page = placed.paper && sourcesInMargin(placed) ? pageBox(placed.paper, paper.w, paper.h) : null;
  const { lines, rows: count } = creditLines(placed, page === null || !placed.paper ? paper.w : marginWidth(placed.paper));
  if (lines.length === 0) return '';
  const bottom = page === null ? paper.h : page.y + page.h;
  const left = page === null ? PAD_LEFT : page.x + PAD_LEFT;
  const right = page === null ? paper.w - PAD_LEFT : page.x + page.w - PAD_LEFT;
  const top = bottom - count * SOURCE_LINE - 4;
  const rows = lines.map((line) => {
    const mark = line.exported === null ? '' : `data-exported="${line.exported}" `;
    const x = line.right ? `${n(right)}" text-anchor="end` : n(left);
    const t = `<text ${mark}x="${x}" y="${n(top + (line.row + 1) * SOURCE_LINE - 3)}" font-family="${ink.font}" font-size="${SOURCE_FONT}" fill="${ink.text}">${escapeText(line.text)}</text>`;
    return line.url === null ? t : `<a href="${escapeAttr(line.url)}">${t}</a>`;
  });
  return `<g data-name="sources">${rows.join('')}</g>`;
}

/**
 * **階の枠**（`floors` ／ `nodes[].floor`）。
 *
 * その階の箱をぜんぶ囲む矩形と、階名を描く。
 * **箱は 1 px も動かさない** —— 枠は「どこからどこまでが何階か」を言うだけ。
 * 人が書いた座標がそのまま出ることは、この製品の保証（判定基準 3.1）。
 *
 * 書いていない階（`floors` に無い名前）の枠は描かない。**知らせるのは検証器の仕事。**
 */
function floorBands(placed: Placed, palette: Palette): string[] {
  if (placed.floors.length === 0) return [];
  const pad = 14;
  const out: string[] = [];
  for (const name of placed.floors) {
    const boxes = placed.boxes.filter((box) => box.floor === name);
    if (boxes.length === 0) continue;
    const x = Math.min(...boxes.map((b) => b.x)) - pad;
    const y = Math.min(...boxes.map((b) => b.y)) - pad;
    const w = Math.max(...boxes.map((b) => b.x + b.w)) + pad - x;
    const h = Math.max(...boxes.map((b) => b.y + b.h)) + pad - y;
    out.push(
      `<g data-floor="${escapeAttr(name)}">` +
        `<rect data-floor-rect="1" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ` +
        `fill="none" stroke="${palette.group.stroke}"/>` +
        `<text x="${n(x)}" y="${n(y - 6)}" font-family="${FONT}" font-size="12" fill="${palette.text.group}">${escapeText(name)}</text>` +
        `</g>`,
    );
  }
  return out;
}

/**
 * **縮尺の物差し**（スケールバー。2026-09-25）。
 *
 * **`scale` を書いている見本が 122 枚あるのに、物差しは 0 枚だった。**
 *
 * `scale: { mm: 20 }` は正本にはあるが、**SVG を web へ貼った時点で縮尺は失われる**
 * （ブラウザが勝手に伸び縮みさせる。md-business に埋め込むときも同じ）。
 * **物差しだけは図と一緒に伸び縮みするので、そこだけ生き残る。**
 *
 * 実物の図面は必ず持っている（`0 — 1 — 2 — 5m` のあれ）。
 *
 * **長さは機械が選ぶ。** 紙の 1/6 前後に収まる**きりのよい実長**
 * （1・2・5 の系列）を取る。書く人に数を決めさせない。
 */
function scaleBar(placed: Placed, frame: Frame, paperH: number, ink: Ink): string {
  const mm = placed.mm;
  if (mm === null || mm <= 0) return '';
  /**
   * **刷る紙を決めた図には、物差しを出さない**（2026-11-10）。
   * 図の下へ足すと紙からはみ出して、物差しのせいで図が縮んで刷られる —— 縮んだ物差しは嘘になる。
   * 紙の図面では、縮尺は表題欄の「尺度」に書き、縮みは比較目盛（JIS Z 8311 の 9）で見る（見本 416）。
   */
  if (placed.paper !== null && placed.paper !== undefined) return '';
  // 紙の 1/6 に近い、1・2・5 系列の実長（mm）
  const want = (frame.w / 6) * mm;
  const pow = 10 ** Math.floor(Math.log10(want));
  const real = [1, 2, 5, 10].map((k) => k * pow).reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
  const px = real / mm;
  if (px < 40 || px > frame.w) return '';
  // **紙のいちばん下へ。** 図の枠内に置くと、通り芯の丸と重なった（見本 14 で踏んだ）。
  const x = frame.x;
  // 呼ぶ側（paperFor）が、この 42px ぶんを紙に足している。
  const y = paperH - 30;
  const h = 7;
  // **黒白の交互**にする。実物の物差しと同じで、これがあると目盛を数えられる。
  const parts = [0, 1, 2, 3].map((i) => {
    const w = px / 4;
    return `<rect x="${n(x + i * w)}" y="${n(y)}" width="${n(w)}" height="${h}" fill="${i % 2 === 0 ? ink.stroke : ink.paper}" stroke="${ink.stroke}" stroke-width="0.8"/>`;
  });
  /**
   * **単位は寸法と同じものを使う**（`scale.unit`。2026-11-02）。
   * 寸法が `14 m` と書いてある図の物差しが `mm` だと、同じ紙に単位が 2 つ並ぶ。
   * 書いていなければ、これまでどおり長さで選ぶ。
   */
  const unit = placed.unit === 'um' ? 'μm' : placed.unit ?? (real >= 1000 ? 'm' : 'mm');
  const per = unit === 'm' ? 1 / 1000 : unit === 'μm' ? 1000 : 1;
  const show = (v: number): string => {
    const n = v * per;
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
  };
  /**
   * 目盛の数字。**左端だけは左揃え**にする。
   *
   * 中央揃えにしたら、`0` の左半分が紙の外へ出た（`test/paper.test.ts` が捕まえた）。
   * 図の左端に物差しを置く以上、いちばん左の字は内側へ倒すしかない。
   */
  const tick = (i: number): string => {
    const at = x + (px * i) / 4;
    const align = i === 0 ? 'start' : i === 4 ? 'end' : 'middle';
    return `<text x="${n(at)}" y="${n(y + h + 9)}" text-anchor="${align}" font-family="${ink.font}" font-size="10" fill="${ink.text}">${show((real * i) / 4)}</text>`;
  };
  /**
   * **真ん中の数字は、両隣と 1 字ぶん離せるときだけ書く**（2026-11-24）。
   * 物差しが短いと「10」と「20」がくっついて「1020」と読めた（見本 28）。
   * 端の 2 つ（0 と全長）があれば長さは読めるので、落とすのは真ん中。
   */
  const width = (i: number): number => show((real * i) / 4).length * 6;
  const fits = px / 2 - width(2) / 2 - width(0) >= 6 && px - width(4) - (px / 2 + width(2) / 2) >= 6;
  return `<g data-name="scalebar">${parts.join('')}${(fits ? [0, 2, 4] : [0, 4]).map(tick).join('')}` +
    `<text x="${n(x + px + 8)}" y="${n(y + h)}" font-family="${ink.font}" font-size="10" fill="${ink.text}">${unit}</text></g>`;
}

function frameOf(placed: Placed): Frame {
  const all = [...placed.boxes, ...placed.groups];
  const x = Math.min(...all.map((b) => b.x));
  const y = Math.min(...all.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...all.map((b) => b.x + b.w)) - x,
    h: Math.max(...all.map((b) => b.y + b.h)) - y,
  };
}

function inkOf(palette: Palette): Ink {
  return { stroke: palette.node.stroke, text: palette.text.group, paper: palette.paper, font: FONT };
}

/** 範囲を示す円（`src/range.ts`）。書かなければ何も出さない。 */
function renderRange(box: Box, mm: number | null, palette: Palette, feet = false, unit: Unit | null = null): string {
  const ring = ringOf(box, mm, feet, unit);
  if (ring === null) return '';
  return `<g data-range="${escapeAttr(box.id)}">${drawRange(ring, palette.edge.stroke, palette.text.group, FONT)}</g>`;
}

/** 向きの矢じり（`nose`。箱の上）と、撮る範囲の扇（`fan`。箱の下）。`src/facing.ts`。 */
function renderFacing(box: Box, boxes: readonly Box[], palette: Palette, part: 'nose' | 'fan'): string {
  if (box.facing == null) return '';
  const deg = headingOf(box.facing, box, boxes);
  if (deg === null) return '';
  if (part === 'fan') {
    if (box.view == null) return '';
    const fan = drawView(box, deg, box.view, palette.edge.stroke);
    // **視野は壁を抜けない**（`view.within`）。切る箱が見つからなければ、切らずに描く（検査が知らせる）。
    const wall = box.view.within === undefined ? undefined : boxes.find((b) => b.id === box.view?.within);
    if (wall === undefined) return `<g data-view="${escapeAttr(box.id)}">${fan}</g>`;
    // 番号も付ける。日本語の id は slug で同じ形に潰れることがある
    const name = `view-${boxes.indexOf(box)}-${slug(box.id)}`;
    return `<g data-view="${escapeAttr(box.id)}"><clipPath id="${name}"><rect x="${n(wall.x)}" y="${n(wall.y)}" width="${n(wall.w)}" height="${n(wall.h)}"/></clipPath><g clip-path="url(#${name})">${fan}</g></g>`;
  }
  return `<g data-facing="${escapeAttr(box.id)}">${drawFacing(box, deg, palette.edge.stroke)}</g>`;
}

function renderGroup(group: Box, palette: Palette, plan = false, wall: number | null = null): string {
  // **平面図の囲みは「外周の壁」。** 破線の角丸だと、囲いであって壁に見えない。
  // 実物は、外周だけが内壁より太いひとつながりの線で描かれる。
  //
  // **厚みを書いていれば、その太さで描く**（`src/wall.ts`）。
  const rect = plan
    ? `<rect x="${n(group.x)}" y="${n(group.y)}" width="${n(group.w)}" height="${n(group.h)}" ` +
      `fill="${palette.group.fill}" stroke="${palette.node.stroke}" stroke-width="${wall ?? 3}"/>`
    : `<rect x="${n(group.x)}" y="${n(group.y)}" width="${n(group.w)}" height="${n(group.h)}" rx="8" fill="${palette.group.fill}" stroke="${palette.group.stroke}" stroke-dasharray="${palette.group.dash}"/>`;

  return [
    `<g data-group="${escapeAttr(group.id)}">`,
    rect,
    `<text x="${n(group.x + 12)}" y="${n(group.y + 22)}" font-family="${FONT}" font-size="${GROUP_FONT}" fill="${palette.group.text}">${escapeText(group.label)}</text>`,
    '</g>',
  ].join('');
}

/**
 * **その文字が、他の箱の模様の上に載っているか。**
 *
 * 仕様は「模様の上に文字を重ねると読めないので、**文字の下地を抜く**」と書いてある。
 * ところが抜いていたのは**自分の箱が持つ模様だけ**だった ——
 * **別の箱の上に載った文字は、そのまま模様に埋もれていた**（2026-09-15。実物を見て見つけた）。
 *
 * いちばんひどいのは塗り潰しの上 ——
 * Bottom Navigation の帯（`solid`）の上に、同じ濃さの文字が出ていた。
 *
 * 見るのは**その文字が丸ごと入っている箱**だけ。半分かかっている程度なら、
 * 下地を抜くほうが逆に汚くなる。
 */
/**
 * **文字の下に何があるか**（模様か、線か）。どちらかがあれば下地を抜く。
 *
 * **線が名前の上を通るときも抜く**（2026-09-28）。畳の目地・設備の輪郭（閉じた辺）が
 * 部屋の名前を横切っていた（見本 364）。模様は見ていたが、**辺は見ていなかった。**
 * 実物の図面では、線は文字を避けるか、文字のところで切れる。
 * その辺が自分に着いている（`from` / `to`）なら数えない —— 端がそこに着くのは正しい。
 */
function underOf(box: Box, placed: Placed, names: Map<string, Plan>): Hatch {
  const pattern = onPattern(box, placed.boxes, names);
  if (pattern !== 'none') return pattern;
  if (box.label === '') return 'none';
  const plan = names.get(box.id);
  if (plan === undefined) return 'none';
  const rect = textRectOf(box, plan);
  if (rect === null) return 'none';
  for (const edge of placed.edges) {
    if (ownerOf(edge.from) === box.id || ownerOf(edge.to) === box.id) continue;
    for (let i = 0; i + 1 < edge.points.length; i += 1) {
      if (insideLength(edge.points[i]!, edge.points[i + 1]!, rect) > 0) return 'lines';
    }
    // **閉じた輪は、最後の点から最初の点へも線がある。**
    if (edge.close && edge.points.length > 2) {
      if (insideLength(edge.points[edge.points.length - 1]!, edge.points[0]!, rect) > 0) return 'lines';
    }
  }
  return 'none';
}

function onPattern(box: Box, boxes: readonly Box[], names: Map<string, Plan>): Hatch {
  if (box.label === '') return 'none';
  const plan = names.get(box.id);
  if (plan === undefined) return 'none';
  const rect = textRectOf(box, plan);
  if (rect === null) return 'none';
  let found: Box | null = null;
  for (const other of boxes) {
    if (other.id === box.id || other.hatch === 'none') continue;
    const covers =
      other.x <= rect.x &&
      other.y <= rect.y &&
      other.x + other.w >= rect.x + rect.w &&
      other.y + other.h >= rect.y + rect.h;
    // **いちばん内側の箱**を採る（区画の中の区画の上に文字が載ることがある）。
    if (covers && (found === null || other.w * other.h < found.w * found.h)) found = other;
  }
  return found === null ? 'none' : found.hatch;
}

/**
 * **節を描く。** `part` で「形」と「文字」を分けて出す。
 *
 * ## なぜ分けるのか（2026-09-16）
 *
 * `arrows: true` の辺は**箱より上**に描く（下に敷くと、部屋の塗りで矢印が消える）。
 * ところが文字も箱と同じ層に居たので、**辺が名前を横切っていた。**
 * 数えたら **137 枚で 42 か所** —— 厨房の動線で「急速冷却」を、
 * 画面遷移で「削除確認」を、乗換図で「御堂筋線」を、線がそのまま貫いていた。
 * `crossings` は辺どうし、`overlaps` は箱どうし、`overlappingText` は文字どうし
 * —— **どれも見ていない所だった。**
 *
 * **実物の図面では、文字がいちばん上にある。** 線は文字を避けるか、切れる。
 * だから文字だけを最後に描く。形の層は前と同じ順（`data-node` もそこに残る）。
 */
function renderNode(
  box: Box,
  palette: Palette,
  plan = false,
  wall: number | null = null,
  name: Plan | null = null,
  under: Hatch = 'none',
  part: 'body' | 'holes' | 'text' = 'body',
): string {
  const style = lookOf(box.appearance, palette);
  const attributes = [
    `data-node="${escapeAttr(box.id)}"`,
    `data-pinned="${box.pinned}"`,
    box.appearance === null ? '' : `data-appearance="${escapeAttr(box.appearance)}"`,
  ]
    .filter((part) => part !== '')
    .join(' ');

  // **`type` を形にする**（Issue #9）。以前はここが `<rect>` 固定で、
  // Mermaid だけが形を出していた（同じ正本から違う絵が出ていた）。
  //
  // **平面図では形を使わない。** 部屋は部屋で、円柱でも六角形でもない。
  const kind = plan ? 'rect' : shapeOf(box.type);
  const paint = {
    fill: style.fill,
    // **路線の色は枠にだけ載せる**（`src/palette.ts`）。
    // 文字まで染めると、地の上で読めなくなる。
    stroke: box.color ?? style.stroke,
    // **平面図で壁の厚みを書いていれば、その太さで描く**（`src/wall.ts`）。
    // 人が置いた印（太い枠）より壁のほうが優先 —— 壁の厚みは図の内容であって、
    // 誰が置いたかの印ではない。
    //
    // **ただし壁の厚みは「部屋」のもの。** 丸い印（`marker`）には効かせない ——
    // 座席図で、壁厚 150mm（6px）が 21px の座席の丸を塗り潰した（2026-09-12）。
    //
    // **小さすぎる箱にも効かせない**（`wallFits`）——
    // フードコートの凡例の見本（26×20）が、壁でほとんど枠になった（2026-09-13）。
    strokeWidth:
      (box.marker === 'box' && wallFits(wall, box) ? wall : null) ??
      (box.pinned ? STROKE_WIDTH.pinned : STROKE_WIDTH.auto),
    /**
     * **枠の線種は、正本が選ぶ**（2026-09-19）。
     *
     * 敷地境界線は一点鎖線、仕上がりの内側の安全領域は破線、
     * 点字の「出ていない点」は点線の丸 —— どれも実物の図面がそう描く。
     * 書いても効かず、**見本 194 で 57 個が黙って落ちていた。**
     * 書いていなければ、これまでどおり（人が置いた印の破線）。
     */
    dash: dashOf(box.line) ?? style.dash,
  };

  // **平面図は角を四角に。** 角丸だと、隣の部屋と壁を共有して見えない。
  // **印の描き方は正本が選ぶ**（`src/marker.ts`。丸・二重丸・枠なし）。
  //
  // **図記号があれば、枠を描かずに記号だけを描く**（`src/symbol.ts`）。
  // 抵抗やコンデンサに枠は無い —— 枠があると「箱の中に部品がある」ように見える。
  const shape =
    box.solid !== undefined
      ? solidShape(box, palette)
      : box.image !== undefined
      ? drawImage(box, box.image, paint.stroke)
      : box.symbol !== null
      ? drawSymbol(box.symbol, box, { stroke: style.stroke, paper: palette.paper, font: FONT })
      : plan
        ? drawMarker(box.marker, box, paint)
        : drawShape(kind, box, paint);

  // **材料と区域の模様**（`src/hatch.ts`）。枠の内側に、枠と同じ色で描く。
  // **建具より先。** 建具は穴なので、模様の上に開ける。
  // **塗りにも路線の色を乗せる**（`src/palette.ts`）。停車駅案内図の ● は、
  // ●そのものが種別の色をしている（枠だけ色を付けても読めない）。
  // **模様にも面の色が乗る。** `fill` ＋ `hatch: solid` は
  // 「**この面をその色で塗り潰す**」——モザイクの割り付け図のように、
  // 面が中身そのものである図で要る（薄く敷いたのでは色が読めない）。
  // **模様の色を書いていれば、模様だけその色**（`nodes[].hatch_color`）。枠の色は変えない。
  const face = paintFor(box.hatchColor, palette) ?? box.tint ?? box.color ?? style.stroke;
  // **立体には外接矩形の模様・面の色を敷かない**（上の面の色は `drawSolid` が乗せる）。
  const pattern = plan && box.solid === undefined ? drawHatch(box.hatch, box, face, box.marker, box.id) : '';

  // **面の色**（`nodes[].fill`。`src/palette.ts`）。**枠も文字も染めずに、面だけ。**
  // 地の上へ薄く敷くので、ライトでは淡く、ダークでは沈んで出る ——
  // どちらの地でも、上に載る文字がそのまま読める。
  //
  // **塗り潰しと重ねない。** 塗り潰しは既にその色で塗ってある。
  const tint = box.tint === null || box.hatch === 'solid' || box.solid !== undefined ? '' : drawTint(box, box.tint, TINT, box.marker);

  // **塗り潰した面の上では、文字を地の色にする。**
  // 黒く塗ったアスコンの上に黒い文字を書くと読めない
  // （`DESIGN.md` §8 と同じ考え —— 地から遠いインクを選ぶ）。
  // **反転してよいのは、塗った面の上に載る文字だけ。**
  // 外へ出した名前は白い紙の上なので、反転すると**白い紙に白い字**になる
  // （2026-09-14。配線略図の信号機で踏んだ）。
  // **見るのは「塗り潰しかどうか」ではなく、その塗りから遠いインクはどちらか。**
  // 色が入るまでは地の色で足りていた（塗り潰しは墨だったので）。
  // **色の面が来ると裏目に出る** —— 白いマスの上で、文字まで白くなる（2026-09-18）。
  const outside = name !== null && name.kind === 'outside';
  const ink =
    plan && box.hatch === 'solid' && !outside
      ? { ...style, text: contrastOn(style.text, face) < contrastOn(palette.paper, face) ? palette.paper : style.text }
      : style;

  /**
   * **模様の上の文字は、下地を抜く。**
   *
   * 点や斜線の上に文字を重ねると読めない。実物の図面も、
   * **文字のところで模様を切っている**（寸法線の数値と同じ扱い）。
   *
   * 塗り潰し（`solid`）は抜かない —— 文字を地の色にしてあるので、
   * 抜くと文字が消える。
   */
  //
  // **別の箱の模様の上に載った文字も抜く**（`under`。2026-09-15）。
  // 帯（`solid`）の上のタブ名が、同じ濃さで沈んでいた。
  // こちらは塗り潰しでも抜く —— 文字の色は変えられないので、下地を白く抜く。
  //
  // **文字を地の色にした箱では抜かない。** 抜くと白い板に白い字になる
  // （2026-09-15。区画の上に置いた塗り潰しの箱で踏んだ）。
  const inverted = ink.text === palette.paper;
  const halo =
    plan && !inverted && ((box.hatch !== 'none' && box.hatch !== 'solid') || under !== 'none')
      ? palette.paper
      : null;

  // **建具は壁に開く穴**（`src/openings.ts`）。壁を消してから記号を描く。
  const holes =
    plan && box.openings.length > 0
      ? drawOpenings(box, box.openings, style.stroke, style.fill, paint.strokeWidth)
      : '';

  // **建具は、すべての箱の壁を描いたあとで描く**（下の `holes` の層）。
  // 箱ごとに描くと、後から描く小さい箱（収納・浴室）の壁が、先に描いた部屋の扉や開口を
  // 塗り戻して消していた —— 2026-10-02、平面図 17 枚で 85 か所。扇の検査では見つからない。
  if (part === 'holes') {
    return holes === '' ? '' : `<g data-holes="${escapeAttr(box.id)}">${holes}</g>`;
  }
  // **リンクのある節は、形も名前も <a> で包む**（`src/link.ts`）。どちらを押しても飛ぶ。
  if (box.link !== undefined) {
    const inner = renderNode({ ...box, link: undefined }, palette, plan, wall, name, under, part);
    return inner === '' ? '' : `<a href="${escapeAttr(box.link)}">${inner}</a>`;
  }
  if (part === 'text' && box.solid !== undefined) {
    // **立体の名前は、上の面の真ん中に**（箱＝外接矩形の真ん中は、立体の外に出ることがある）。
    return solidName(box, ink.text);
  }
  if (part === 'text' && box.image !== undefined) {
    // **画像の上には名前を書かない**（キャプチャの中身を隠す）。名前は画像の上の縁の外へ。
    if (box.label === '') return '';
    return `<g data-name="${escapeAttr(box.id)}"><text x="${n(box.x)}" y="${n(box.y - IMAGE_CAPTION_GAP)}" font-family="${FONT}" font-size="${IMAGE_CAPTION_FONT}" fill="${ink.text}">${escapeText(box.label)}</text></g>`;
  }
  if (part === 'text') {
    // **符号も、塗り潰した面の上では地の色にする**（`ink`）。
    // 本文だけ反転させて符号を置き去りにすると、符号が塗りに沈む
    // （2026-09-14。UI 構造図の「fixed」で出た）。書いたのに読めないのは、
    // 書いていないのと同じ。
    const words = [
      ...nodeTag(box, palette, ink, halo, textShift(kind)),
      ...nodeText(box, palette, ink, textShift(kind), plan ? name : null, halo),
    ];
    // **空の層は出さない。** 名前も符号も無い箱のほうが多い（印・部材）。
    if (words.length === 0) return '';
    return [`<g data-name="${escapeAttr(box.id)}">`, ...words, '</g>'].join('');
  }
  return [`<g ${attributes} data-shape="${kind}">`, shape, tint, pattern, '</g>'].join('');
}

/**
 * **符号**（`tag`）。箱の左上へ小さく置く（業界の専門性は形ではなく符号で表す）。
 *
 * 中央のラベルと重ねない。図面では名前と符号が**別々に**書かれていて、
 * 読み手は符号だけを拾って断面リストと突き合わせる。
 * **中央に混ぜると、その拾い読みができなくなる。**
 */
function nodeTag(
  box: Box,
  palette: Palette,
  style: Look,
  halo: string | null = null,
  shift = 0,
): string[] {
  if (box.tag === null) return [];
  // **符号も、入らないなら出さない。** 伏図の小梁は幅 20px しかない。
  // **判断は `src/names.ts` に置いてある** —— `inspect` と `validate` が
  // 「出なかった符号」を知らせるので、ここと同じ物差しでないと嘘になる。
  if (!tagFits(box)) return [];
  /**
   * **印の中の符号は、印の真ん中。三角は底の側**（置き場は `src/names.ts` の `tagSpot`）。
   *
   * 左上へ寄せていたので、二重丸（乗換駅）の**内側の丸が駅番号を横切っていた**
   * （2026-09-13）。実物の路線図の駅番号は丸の中央にある。
   * 矩形はこれまでどおり左上（伏図の部材符号は隅にある）。
   *
   * **名前が無ければ、符号が中身そのもの**で、名前の大きさと色で描く ——
   * 舞台照明の器具番号、花火の筒場、ダンスの踊り手、定点の番号（2026-09-15）。
   */
  const spot = tagSpot(box);
  if (spot !== null) {
    const alone = box.label === '' && box.technology === null;
    const color = alone ? style.text : subtitleOn(style, palette);
    const { cx, baseline: cy, font } = spot;
    const cover =
      halo === null
        ? ''
        : `<rect x="${n(cx - labelWidth(box.tag, font) / 2 - 2)}" y="${n(cy - font + 1)}" width="${n(labelWidth(box.tag, font) + 4)}" height="${n(font + 2)}" fill="${halo}"/>`;
    return [
      cover +
        `<text x="${n(cx)}" y="${n(cy)}" text-anchor="middle" font-family="${FONT}" font-size="${font}" fill="${color}">${escapeText(box.tag)}</text>`,
    ];
  }
  const x = box.x + TAG_INSET;
  /**
   * **上面の楕円の分だけ下げる**（`src/shapes.ts` の `textShift`）。
   *
   * 名前には掛けてあったのに、**符号にだけ掛けていなかった** ——
   * 見本 21（テーブルの関係）で、表名が円柱の上面の楕円に
   * 串刺しにされていた（2026-09-15。見本 7 枚・15 個）。
   * `textShift` のコメントが言うとおり、**楕円に字がかかると読めない。**
   */
  const y = box.y + TAG_INSET + 9 + shift * 2;
  // **模様の上では下地を抜く**（`halo`）。符号は拾い読みするものなので、
  // 読めないと役に立たない。
  const patch =
    halo === null
      ? ''
      : `<rect x="${n(x - 2)}" y="${n(y - 9)}" width="${n(labelWidth(box.tag, 10) + 4)}" height="12" fill="${halo}"/>`;
  return [
    patch +
      `<text x="${n(x)}" y="${n(y)}" font-family="${FONT}" font-size="10" fill="${subtitleOn(style, palette)}">${escapeText(box.tag)}</text>`,
  ];
}

/**
 * 副題（`technology`）の色。
 *
 * **塗り潰した箱の上では、主題と同じ文字色を使う。**
 * 既定の薄い副題色をそのまま載せると、アクセントの上で読めなくなる
 * （`vivid` で実際にそうなった）。
 */
function subtitleOn(style: Look, palette: Palette): string {
  return style.text === palette.text.node ? palette.text.group : style.text;
}

/**
 * 箱の中の文字。
 *
 * 副題（`technology`）があれば 2 行にする。無ければ 1 行のまま中央へ。
 * **所属や版を書ける唯一の場所**なので、描かないとラベルへ畳むしかなくなる（Issue #3 の 4）。
 *
 * **配置図の置き方は `src/names.ts` が決める**（5 段 ＋ 外へ出すときの当たり判定）。
 * ここは決まったとおりに描くだけ。
 */
/**
 * 縦に積んだときの、見た目の高さ。
 * 寝かせたラテン文字は、横書きの幅がそのまま高さになる（字 1 つ分ではない。
 * 字 1 つ分で数えると、回した文字の中心が上端に寄り、半分が箱の上へ出る）。
 */
export function stackHeight(body: string, font: number): number {
  if (laysDown(body)) return labelWidth(body, font);
  return ([...body].length - 1) * font * 1.06 + font;
}

/** **立てた名札は左へ 90° 回す**（縦の寸法線の数値。右から読む）。 */
function turnOf(label: EdgeLabel): string {
  return label.upright === true ? ` transform="rotate(-90 ${n(label.x)} ${n(label.y)})"` : '';
}

function nodeText(
  box: Box,
  palette: Palette,
  style: Look,
  shift = 0,
  plan: Plan | null = null,
  halo: string | null = null,
): string[] {
  // **名前が空なら、何も書かない。** 停車駅案内図の ● のように、
  // 名前を持たない印がある（駅名は上の行にある）。
  if (box.label === '' && box.technology === null) return [];
  // **文字の寄せ**（`src/align.ts`）。注記を箇条書きに見せるために要る。
  // 効くのは**横組みで箱に収まった名前**だけ —— 縦組み・回した字・外へ出した名前では
  // 「左」の指すものが変わるので、既定の中央のままにする。
  const stays =
    plan === null || plan.kind === 'stack' || plan.kind === 'along' || plan.kind === 'outside';
  // 印の無い箱には枠が無い。**書き手が置いた x が、そのまま行頭**であってほしい。
  const spot = anchorOf(
    stays ? 'center' : box.align,
    box,
    box.marker === 'none' ? 0 : ALIGN_INSET,
  );
  const cx = n(spot.x);
  const anchor = spot.anchor;
  const size = plan === null ? 15 : NAME_FONT;
  const subSize = plan === null ? 11 : SUB_FONT;
  const sub = subtitleOn(style, palette);

  /**
   * **2 行以上の名前**（`label` の中の改行。2026-09-18）。
   *
   * SVG の `<text>` は改行で折れない。**行ごとに 1 本ずつ描く。**
   * 実物の高級版の図面が部屋の名前を積んでいるのは、
   * 横へ伸ばすと部屋からはみ出すため（`Shoes-in / Closet`）。
   *
   * **積めるのは、箱の中に収めた名前だけ。** 縦組み・回した字・繋いだ字では
   * 行の意味が変わるので、そこでは空白に潰す（`flat`）。
   */
  const flat = (body: string): string => body.replace(/\n/g, ' ');
  const text = (
    x: number,
    y: number,
    body: string,
    font: number,
    fill: string,
    turn = '',
    at: 'start' | 'middle' | 'end' = anchor,
  ): string => {
    const label = `<text x="${n(x)}" y="${n(y)}" text-anchor="${at}" font-family="${FONT}" font-size="${font}" fill="${fill}"${turn}>${escapeText(body)}</text>`;
    if (halo === null) return label;
    // 文字の下地を抜く（模様を切る）。回っている文字にも同じ変換をかける。
    const w = labelWidth(body, font) + 6;
    const h = font + 3;
    const left = at === 'start' ? x - 3 : at === 'end' ? x - w + 3 : x - w / 2;
    const patch = `<rect x="${n(left)}" y="${n(y - font + 1)}" width="${n(w)}" height="${n(h)}" fill="${halo}"${turn}/>`;
    return patch + label;
  };

  // 構成図は、箱の大きさを文字から決めてある。必ず入るので選ばない。
  if (plan === null) {
    const mid = box.y + box.h / 2 + shift;
    if (box.technology === null) return [text(cx, mid + 5, flat(box.label), size, style.text)];
    return [
      text(cx, mid - 2, flat(box.label), size, style.text),
      text(cx, mid + 16, box.technology, subSize, sub),
    ];
  }

  // **符号の分だけ、中の文字を下げる。** 背の低い箱では符号と名前が重なる
  // （車両編成図で「2 号車」と「モハ 100-1」が同じ行に出た）。
  const crown = box.tag === null ? 0 : 12;
  const cy = box.y + crown + (box.h - crown) / 2;
  const turnAt = (x: number): string => ` transform="rotate(-90 ${n(x)} ${n(cy)})"`;

  if (plan.kind === 'joined') return [text(cx, cy + 4, flat(plan.text), size, style.text)];

  if (plan.kind === 'aside') {
    /**
     * **左に副題の帯を取り、名前は残りの幅の中央へ。**
     *
     * 副題を「箱の左から 12px」に立てていたが、**名前は箱の中央**にあるので、
     * 幅 50px の箱では両方が同じ場所を取っていた ——
     * 見本 26（データセンターのラック）で、回した副題が
     * 「A 列」を**串刺しにしていた**（2026-09-15）。
     */
    const strip = subSize + 4;
    const subX = box.x + subSize / 2 + 2;
    const nameX = box.x + strip + (box.w - strip) / 2;
    return [
      text(nameX, cy + 4, flat(box.label), size, style.text),
      text(subX, cy, box.technology!, subSize, sub, turnAt(subX)),
    ];
  }

  /**
   * **縦組み**（`src/write.ts`）。字を 1 つずつ上から積む。
   *
   * 副題は**右へ、小さく**（ふりがなの定位置）。
   * **ラテン文字だけは寝かせる** —— 積むと読めない（JIS X 4051 の横倒し）。
   * 寝かせる向きは**時計回り**で、実物の路線図のローマ字と同じ。
   */
  if (plan.kind === 'stack') {
    const hasSub = box.technology !== null;
    const total = size + (hasSub ? subSize + 2 : 0);
    const left = box.x + box.w / 2 - total / 2;
    const column = (body: string, colX: number, font: number, fill: string): string[] => {
      if (laysDown(body)) {
        const midY = box.y + stackHeight(body, font) / 2;
        return [text(colX, midY, body, font, fill, ` transform="rotate(90 ${n(colX)} ${n(midY)})"`)];
      }
      return [...body].map((glyph, i) => {
        // **縦組みの約物と小書きの仮名**（`src/write.ts` の `uprightGlyph`）
        const look = uprightGlyph(glyph);
        const x = colX + look.dx * font;
        const y = box.y + font + i * font * 1.06 + look.dy * font;
        if (!look.turn) return text(x, y, glyph, font, fill);
        // 回す軸は字の真ん中（基準線から字の高さの 0.35 上）
        const midY = y - font * 0.35;
        return text(x, y, glyph, font, fill, ` transform="rotate(90 ${n(x)} ${n(midY)})"`);
      });
    };
    const lines = column(flat(box.label), left + size / 2, size, style.text);
    if (hasSub) lines.push(...column(box.technology!, left + size + 2 + subSize / 2, subSize, sub));
    return lines;
  }

  if (plan.kind === 'along') {
    const lines = [text(cx, cy, flat(box.label), size, style.text, turnAt(cx))];
    if (box.technology !== null && labelWidth(subLine(box.technology), subSize) + 8 <= box.h && box.w >= 26) {
      const sx = box.x + box.w / 2 + 11;
      lines.push(text(sx, cy, box.technology, subSize, sub, turnAt(sx)));
    }
    return lines;
  }

  if (plan.kind === 'outside') {
    // **どこへ、どれだけ離して置くかは `src/names.ts` が決めてある。**
    // ここは 1 行目の基準線から積むだけ。
    const step = (i: number): number => (plan.above ? plan.y - i * 12 : plan.y + i * 12);
    const first = plan.above && box.technology !== null ? 1 : 0;
    const lines = [text(plan.x, step(first), flat(box.label), size, style.text)];
    if (box.technology !== null) {
      lines.push(text(plan.x, step(plan.above ? 0 : 1), box.technology, subSize, sub));
    }
    return lines;
  }

  // **名前を行ごとに積む。** 1 行なら、これまでと同じ位置に同じものが出る。
  const lines = box.label.split('\n');
  const step = size + 2;
  const top = (base: number): number => base - ((lines.length - 1) * step) / 2;
  const stacked = (base: number): string[] =>
    lines.map((line, i) => text(cx, top(base) + i * step, line, size, style.text));

  if (box.technology === null) return stacked(cy + 4);
  // 名前の塊と副題で、上下の真ん中を分け合う（1 行なら、これまでと同じ位置）。
  const half = ((lines.length - 1) * step) / 2;
  return [
    ...stacked(cy - 4 - half),
    text(cx, cy + 11 + half, box.technology, subSize, sub),
  ];
}

/**
 * **他の箱を包んでいて、どれにも包まれていない箱**（＝建物の外形）。
 *
 * 平面図でだけ使う。**同じ大きさの箱は「包んでいる」と見ない**
 * （重ねて置いた 2 枚の板が、互いを外壁にし合う）。
 */
function outermost(boxes: readonly Box[]): Set<string> {
  const rooms = boxes.filter((box) => box.marker === 'box');
  const holds = (outer: Box, inner: Box): boolean =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h &&
    !(inner.x === outer.x && inner.y === outer.y && inner.w === outer.w && inner.h === outer.h);
  const out = new Set<string>();
  for (const box of rooms) {
    if (!rooms.some((other) => holds(box, other))) continue;
    if (rooms.some((other) => holds(other, box))) continue;
    out.add(box.id);
  }
  return out;
}

/**
 * **辺の線の太さ**（px）。
 *
 * `weight: normal` だけ図の種類で変わる —— 配置図と、人が留めた辺は 2px、
 * 構成図の機械が引いた辺は 1px。**矢じりの長さはこの 6 倍**になるので、
 * 検査（`ends-too-long`）と描く側で数え方を揃える。
 */
export function edgeStrokeWidth(edge: PlacedEdge, plan: boolean): number {
  if (edge.weight !== 'normal') return widthOf(edge.weight);
  return edge.pinned || plan ? STROKE_WIDTH.pinned : STROKE_WIDTH.auto;
}

/** この図が使う矢じりの `<marker>` を、重複なく並べる。 */
export function arrowMarkers(
  placed: { edges: PlacedEdge[]; arrows: boolean },
  plan: boolean,
  palette: Palette,
): string[] {
  const scales = new Set<number>([6]);
  if (placed.arrows) {
    for (const edge of placed.edges) {
      if (edge.close || hasEnds(edge.ends)) continue;
      scales.add(headScaleOf(edge, edgeStrokeWidth(edge, plan)));
    }
  }
  return [...scales].sort((a, b) => a - b).map((scale) => arrowMarker(scale, palette.edge.stroke));
}

/**
 * **矢じりを、線からはみ出させない**（2026-09-21）。
 *
 * 既定の矢印は `marker-end` で、`markerUnits` の既定が `strokeWidth` なので
 * **矢じりの長さは線の太さの 6 倍** —— `weight: thick` なら 30px ある。
 * 隣り合った部屋どうしを繋ぐ辺は 5〜10px しかなく、
 * **矢じりが隣の箱の中まで食い込んでいた**（見本 115・133 を拡大して見つけた）。
 *
 * 線より長いときは、**線の長さちょうどまで縮める。**
 * 縮めても線は見えない（`ends-too-long` が別に知らせる）が、
 * **少なくとも、隣の部屋を突き破らない。**
 *
 * 返すのは `markerWidth`（線の太さ何個ぶんか）。6 なら既定のまま。
 */
export function headScaleOf(edge: PlacedEdge, stroke: number): number {
  let length = 0;
  for (let i = 1; i < edge.points.length; i += 1) {
    const a = edge.points[i - 1]!;
    const b = edge.points[i]!;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (stroke <= 0 || length === 0) return 6;
  return Math.min(6, Math.round((length / stroke) * 10) / 10);
}

/** 矢じりの `<marker>` を 1 つ。`scale` は線の太さ何個ぶんか。 */
function arrowMarker(scale: number, fill: string): string {
  return (
    `<marker id="${arrowId(scale)}" viewBox="0 0 10 10" refX="9" refY="5" ` +
    `markerWidth="${scale}" markerHeight="${scale}" orient="auto">` +
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="${fill}"/></marker>`
  );
}

/** 矢じりの id。**小数点は id に使えないので、10 倍した整数で書く。** */
function arrowId(scale: number): string {
  return scale === 6 ? 'arrow' : `arrow-${Math.round(scale * 10)}`;
}

export function renderEdge(
  edge: PlacedEdge,
  placedLabel: EdgeLabel | null,
  palette: Palette,
  plan = false,
  arrows = true,
): string {
  if (edge.points.length < 2) return '';
  // **通り道の丸め方は正本が決める**（`src/curve.ts`）。書かなければ折れ線。
  const path = pathOf(edge.points, edge.curve, edge.close);
  /**
   * **辺のラベルの下に、地の色の板を敷く。**
   *
   * ラベルは線の真ん中に置くので、**線と同じ場所を取る** ——
   * とくに斜めの辺で、ラベルがそのまま串刺しにされていた。
   * 見本ぜんぶで **53 件**あった（2026-09-15。見本 85 を開いて気づいた）。
   *
   * 箱の中の文字は模様の上で下地を抜いている（`halo`）。
   * **辺のラベルにだけ、それが無かった。**
   */
  const label =
    placedLabel === null
      ? ''
      : `<rect data-edge-label="1" x="${n(placedLabel.x - labelWidth(placedLabel.text, EDGE_FONT) / 2 - 3)}" y="${n(placedLabel.y - 11)}" width="${n(labelWidth(placedLabel.text, EDGE_FONT) + 6)}" height="14" fill="${palette.paper}"${turnOf(placedLabel)}/>` +
        `<text x="${n(placedLabel.x)}" y="${n(placedLabel.y)}" text-anchor="middle" font-family="${FONT}" font-size="${EDGE_FONT}" fill="${palette.text.edge}"${turnOf(placedLabel)}>${escapeText(placedLabel.text)}</text>`;
  return [
    `<g data-edge="${escapeAttr(edge.id)}" data-pinned="${edge.pinned}">`,
    // **配置図の動線は太く。** 壁を塗り潰したあと、細い線では動線が
    // 壁の黒に負けて読めない（避難経路図は矢印が主役）。
    //
    // **端の記号を書いた辺には、既定の矢印を付けない**（`src/ends.ts`）。
    // 記号が矢印の代わりで、両方出すと向きが二重に言われる。
    // **太さを書いていれば、それに従う**（`src/weight.ts`。路線図の路線）。
    // 書いていなければ、これまでどおり（配置図は太め、構成図は細め）。
    ...(() => {
      const width = edgeStrokeWidth(edge, plan);
      const round = roundedOf(edge.weight) ? ' stroke-linejoin="round" stroke-linecap="round"' : '';
      const dash = dashOf(edge.line) === null ? '' : ` stroke-dasharray="${dashOf(edge.line)}"`;
      // **閉じた輪に矢印は付けない**（`src/curve.ts` の `close`）。
      // 矢印は「こちらへ向かう」意味だが、輪は出発点へ戻る ——
      // 池の輪郭に矢印が付くと、水が一方向へ流れているように読める。
      const head =
        arrows && !edge.close && !hasEnds(edge.ends) && edge.callout === undefined && !overImage(edge) && edge.ribbon === undefined
          ? ` marker-end="url(#${arrowId(headScaleOf(edge, width))})"`
          : '';
      const stroke = edge.color ?? palette.edge.stroke;
      /**
       * **閉じた輪の中を塗る**（`edges[].hatch`）。
       *
       * 線より先に描く —— 後から描くと、模様が輪郭に乗る。
       */
      const face =
        edge.close && edge.hatch !== 'none' && edge.points.length > 2
          ? drawHatchIn(
              edge.hatch,
              path,
              boundsOf(edge.points),
              paintFor(edge.hatchColor, palette) ?? edge.color ?? palette.edge.stroke,
              edge.id,
            )
          : '';
      /**
       * **線の縁取り**（`edges[].casing`）。線の下に、左右 1.5px ずつ太い線を別の色で敷く。
       *
       * 路線図では、路線が重なる所で**上を通る線の縁が、下の線を白く切る**。
       * 辺は書いた順に描くので、**後に書いた辺の縁が、先に書いた辺の上に乗る。**
       * 縁は破線にしない・矢じりを付けない（線の模様ではなく、線の下敷き）。
       */
      const outer = doubled(edge.line) ? width + DOUBLE_GAP * 2 : width;
      const casing =
        edge.casing === null
          ? ''
          : `<path d="${path}" fill="none" stroke="${paintFor(edge.casing, palette)}" stroke-width="${n(outer + CASING * 2)}"${round}/>`;
      /**
       * **帯**（`paths[].ribbon`。`src/ribbon.ts`）。**地の色の面と、縁の 2 本**で描く。
       * 面が地の色なので、**後に書いた帯が先に書いた帯の上を通る**（下の帯は上の帯の幅だけ隠れる）。
       * 破線は縁にだけ掛ける（裏へ回った所。面まで破線にすると、帯が切れて見える）。
       */
      if (edge.ribbon !== undefined) {
        const band = (half: number) => {
          const { left, right } = ribbonSides(edge.points, half);
          return { left, right, face: `${pathOf(left, edge.curve)} ${pathOf([...right].reverse(), edge.curve).replace(/^M/, 'L')} Z` };
        };
        const body = band(edge.ribbon / 2);
        const ribbonCasing =
          edge.casing === null
            ? ''
            : `<path d="${band(edge.ribbon / 2 + width + CASING).face}" fill="${paintFor(edge.casing, palette)}" stroke="none"/>`;
        return [
          ribbonCasing,
          `<path d="${body.face}" fill="${palette.paper}" stroke="none"/>`,
          `<path d="${pathOf(body.left, edge.curve)}" fill="none" stroke="${stroke}" stroke-width="${width}"${round}${dash}/>`,
          `<path d="${pathOf(body.right, edge.curve)}" fill="none" stroke="${stroke}" stroke-width="${width}"${round}${dash}/>`,
        ];
      }
      // **二重線は、同じ道を 2 回描く**（`src/line.ts`）。
      // 太い線の上に地の色の細い線を重ねると、線が 2 本に見える。
      // 平行線を計算し直さないので、折れ線でも曲線でも同じやり方で効く。
      if (!doubled(edge.line)) {
        return [face, casing, `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="${width}"${round}${dash}${head}/>`];
      }
      return [
        face,
        casing,
        `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="${n(width + DOUBLE_GAP * 2)}"${round}${head}/>`,
        `<path d="${path}" fill="none" stroke="${palette.paper}" stroke-width="${n(width)}"${round}/>`,
      ];
    })(),
    /**
     * 端の記号（ER の多重度・端子・接続点）。**向きは線から決める。**
     *
     * **両端に記号を置くなら、線を半分ずつ分け合う**（2026-09-21）。
     * 寸法線のように短い辺では、10〜14px の記号が 2 つで線を食い尽くし、
     * **隣の箱の中まではみ出していた**（見本 262 の 12px の辺）。
     */
    edge.points.length < 2
      ? ''
      : drawEnd(
          edge.ends?.to ?? 'none',
          edge.points[edge.points.length - 1]!,
          edge.points[edge.points.length - 2]!,
          palette.edge.stroke,
          palette.paper,
          roomForEnds(edge),
        ),
    edge.points.length < 2
      ? ''
      : drawEnd(
          edge.ends?.from ?? 'none',
          edge.points[0]!,
          edge.points[1]!,
          palette.edge.stroke,
          palette.paper,
          roomForEnds(edge),
        ),
    calloutMarks(edge, palette),
    label,
    '</g>',
  ].join('');
}

/** 立体の名前の字の大きさ（px）。 */
const SOLID_FONT = 11;
/** 立体の内側の稜線と輪郭の太さ（px）。**細 : 太 = 1 : 2**（JIS B 0001:2019 6.2 の比）。 */
const SOLID_CREASE = 0.75;
const SOLID_OUTLINE = 1.5;

/**
 * **立体を描く**（`src/solid.ts`）：見える面を塗り（側面 → 上）、稜線を細く、輪郭を太く。
 * 面の塗りが、奥に描いた立体の線を隠す。上の面にだけ面の色（`fill`）を乗せる。
 *
 * 画面（`app/lib/scene.ts`）もここを呼ぶ。立体でなければ空。
 */
/**
 * **立体の名前**：上の面の真ん中に。立体でない・名前が無いなら空。
 * 画面（`app/lib/scene.ts`）もここを呼ぶ。
 */
export function solidName(box: Box, fill: string): string {
  if (box.solid === undefined || box.label === '') return '';
  const { x, y } = box.solid.label;
  const lines = box.label.split('\n');
  const top = y - ((lines.length - 1) * SOLID_FONT * 1.2) / 2 + SOLID_FONT * 0.35;
  return `<g data-name="${escapeAttr(box.id)}">${lines
    .map((line, i) => `<text x="${n(x)}" y="${n(top + i * SOLID_FONT * 1.2)}" text-anchor="middle" font-family="${FONT}" font-size="${SOLID_FONT}" fill="${fill}">${escapeText(line)}</text>`)
    .join('')}</g>`;
}

export function solidShape(box: Box, palette: Palette): string {
  if (box.solid === undefined) return '';
  // 線の色は平面の箱と同じ決め方（`color` があればそれ、無ければ見た目の枠の色）。
  return drawSolid(box.solid, box.color ?? lookOf(box.appearance, palette).stroke, box.tint, palette.paper);
}

function drawSolid(solid: Solid, stroke: string, tint: string | null, paper: string): string {
  const path = (points: { x: number; y: number }[]) =>
    `M ${points.map((p) => `${n(p.x)} ${n(p.y)}`).join(' L ')} Z`;
  const top = solid.faces.find((f) => f.top);
  return [
    ...solid.faces.map(
      (f) => `<path d="${path(f.points)}" fill="${paper}" stroke="${stroke}" stroke-width="${SOLID_CREASE}" stroke-linejoin="round"/>`,
    ),
    // 面の色は、平面の箱と同じく薄く敷く（`drawTint` と同じ濃さ）。
    tint === null || top === undefined ? '' : `<path d="${path(top.points)}" fill="${tint}" fill-opacity="${TINT}" stroke="none"/>`,
    `<path d="${path(solid.hull)}" fill="none" stroke="${stroke}" stroke-width="${SOLID_OUTLINE}" stroke-linejoin="round"/>`,
  ].join('');
}

/** 画像の名前の字の大きさと、画像の縁からの間（px）。 */
const IMAGE_CAPTION_FONT = 12;
const IMAGE_CAPTION_GAP = 6;
/** 引き出し線の先の点の半径と、番号の丸の最小の半径（px）。 */
const CALLOUT_DOT = 3;
const CALLOUT_RADIUS = 9;
const CALLOUT_FONT = 11;

/** 片方の端が画像の中の点の辺（引き出し線）。 */
function overImage(edge: PlacedEdge): boolean {
  return pointRef(edge.from) !== null || pointRef(edge.to) !== null || edge.callout !== undefined;
}

/**
 * **画像を敷く**（`nodes[].image`）。縁に細い枠を引く —— 白い画面のキャプチャは、
 * 枠が無いと白い紙との境が見えない。
 */
function drawImage(box: Box, image: { href: string }, stroke: string): string {
  return [
    `<image href="${escapeAttr(image.href)}" x="${n(box.x)}" y="${n(box.y)}" width="${n(box.w)}" height="${n(box.h)}" preserveAspectRatio="none"/>`,
    `<rect x="${n(box.x)}" y="${n(box.y)}" width="${n(box.w)}" height="${n(box.h)}" fill="none" stroke="${stroke}" stroke-width="1"/>`,
  ].join('');
}

/**
 * **引き出し線の印**：画像の中の点に黒い点、番号を書いていれば**両端に同じ番号の丸。**
 *
 * 画面仕様書では、画面の側の番号と注記の側の番号を突き合わせて読む。
 * 片方にしか番号が無いと、線を目で辿るしかない（線が交差したら辿れない）。
 */
function calloutMarks(edge: PlacedEdge, palette: Palette): string {
  if (edge.points.length < 2) return '';
  const first = edge.points[0]!;
  const last = edge.points[edge.points.length - 1]!;
  const spot = pointRef(edge.from) !== null ? first : last;
  const note = spot === first ? last : first;
  const ink = edge.color ?? palette.edge.stroke;
  const marks: string[] = [];
  if (overImage(edge) && (pointRef(edge.from) !== null || pointRef(edge.to) !== null)) {
    marks.push(`<circle cx="${n(spot.x)}" cy="${n(spot.y)}" r="${CALLOUT_DOT}" fill="${ink}"/>`);
  }
  if (edge.callout === undefined) return marks.join('');
  const r = Math.max(CALLOUT_RADIUS, labelWidth(edge.callout, CALLOUT_FONT) / 2 + 4);
  const badge = (at: { x: number; y: number }) =>
    `<circle data-callout="${escapeAttr(edge.callout!)}" cx="${n(at.x)}" cy="${n(at.y)}" r="${n(r)}" fill="${ink}" stroke="${palette.paper}" stroke-width="1.5"/>` +
    `<text x="${n(at.x)}" y="${n(at.y + CALLOUT_FONT * 0.36)}" text-anchor="middle" font-family="${FONT}" font-size="${CALLOUT_FONT}" font-weight="700" fill="${palette.paper}">${escapeText(edge.callout!)}</text>`;
  // **点の側の丸は、点から少し離して線の上に置く**（点そのものを丸で隠さない）。
  const toward = spot === first ? edge.points[1]! : edge.points[edge.points.length - 2]!;
  const span = Math.hypot(toward.x - spot.x, toward.y - spot.y);
  const lift = span > r * 3 ? r + CALLOUT_DOT + 4 : 0;
  const near = span === 0 ? spot : { x: spot.x + ((toward.x - spot.x) / span) * lift, y: spot.y + ((toward.y - spot.y) / span) * lift };
  marks.push(badge(near), badge(note));
  return marks.join('');
}

/**
 * **片方の端の記号が使ってよい長さ。**
 *
 * 両端に記号があれば線を半分ずつ、片方だけなら全部。
 * 記号がもともと収まるときは `endRoom` のほうが小さいので、何も変わらない。
 */
function roomForEnds(edge: PlacedEdge): number {
  let length = 0;
  for (let i = 1; i < edge.points.length; i += 1) {
    const a = edge.points[i - 1]!;
    const b = edge.points[i]!;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const both = (edge.ends?.from ?? 'none') !== 'none' && (edge.ends?.to ?? 'none') !== 'none';
  return both ? length / 2 : length;
}

/** 縁取りの片側の幅（px）。線の左右に 1 本ずつ。 */
const CASING = 1.5;

/** `paper`（地の色の語）をテーマの地の色に置き換える。書かなければ null。 */
function paintFor(paint: string | null, palette: Palette): string | null {
  if (paint === null) return null;
  return paint === PAPER ? palette.paper : paint;
}

/** 点列の外接矩形（閉じた輪の中を塗るのに使う）。 */
function boundsOf(points: { x: number; y: number }[]): { x: number; y: number; w: number; h: number } {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * 図の中の文字は人が書いたもので、そのまま記法へ入れない。
 * ここを通さないと、ラベルに `<` を書いただけで図が壊れる。
 */
function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value: string): string {
  return escapeText(value);
}

/** 短い札（FNV-1a 32bit の 16 進）。同じ入力なら同じ札 —— 書き出すたびに差分を出さない。 */
function hashOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
