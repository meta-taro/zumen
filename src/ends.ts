/**
 * **辺の端の記号**（`edges[].ends`）。
 *
 * ## なぜ要るか
 *
 * **その業界専用の表示**を実現する、という指示の続き。
 *
 * ER 図（見本 21）で多重度を **「1 対 多」と文字で**書いていた。
 * **実物は記号で書く** —— 鳥の足（crow's foot）。
 * データベースをやる人は、**文字ではなく端の形で読む。**
 *
 * | 記法 | 読み |
 * |---|---|
 * | 棒 1 本 | 1 |
 * | 鳥の足 | 多 |
 * | 丸 ＋ 棒 | 0 または 1 |
 * | 丸 ＋ 鳥の足 | 0 以上 |
 *
 * 文字で書くと、**辺が増えるほど読めなくなる**（置き場が無くなり、
 * `hiddenLabels` に落ちる）。記号は辺の端に必ず置ける。
 *
 * ## 値は形の名前だけ
 *
 * `marker` と `hatch` と同じ約束。**`ends: one-to-many` のような
 * 意味の語は足さない。** 7 つで閉じる。
 *
 * | 値 | 絵 | 何に使うか |
 * |---|---|---|
 * | `none`（既定） | 何も描かない | ふつうの線 |
 * | `arrow` | 矢印 | 流れ・依存 |
 * | `bar` | 棒 1 本 | ER の「1」・端子 |
 * | `crow` | 鳥の足 | ER の「多」 |
 * | `dot` | 丸 | ER の「0 または」・接続点 |
 * | `dot-bar` | 丸 ＋ 棒 | ER の「0 または 1」 |
 * | `dot-crow` | 丸 ＋ 鳥の足 | ER の「0 以上」 |
 * | `triangle` | 中抜きの三角 | UML の汎化（継承）・実現 |
 * | `diamond` | 中抜きの菱形 | UML の集約 |
 * | `solid-diamond` | 塗った菱形 | UML のコンポジション |
 * | `tick` | 斜めの短い線 | 寸法線の端（建築の図面。通り芯の寸法と同じ形） |
 *
 * **端の記号を書いた辺には、既定の矢印を付けない。** 記号が矢印の代わりになる
 * （両方出すと、向きが二重に言われて読めなくなる）。
 */

export const ENDS = [
  'none',
  'arrow',
  'bar',
  'bar-bar',
  'crow',
  'dot',
  'dot-bar',
  'dot-crow',
  'triangle',
  'diamond',
  'solid-diamond',
  'tick',
] as const;
export type End = (typeof ENDS)[number];

export interface Ends {
  /** 始点の記号。 */
  from: End;
  /** 終点の記号。 */
  to: End;
}

export const NO_ENDS: Ends = { from: 'none', to: 'none' };

/**
 * 端の記号を読む。**書いていなければ `null`。**
 *
 * `{ from: none, to: none }` と「書いていない」を区別する。
 * **書いてあれば、既定の矢印を出さない** —— UML の関連線は無向で、
 * `ends: { to: none }` と書いたのに矢印が出ると、
 * 「向きがある」という別の意味になる（2026-09-12 に実際にそうなった）。
 */
export function endsOf(raw: unknown): Ends | null {
  if (raw === null || raw === undefined || typeof raw !== 'object') return null;
  const { from, to } = raw as Record<string, unknown>;
  return { from: oneOf(from), to: oneOf(to) };
}

function oneOf(raw: unknown): End {
  return ENDS.includes(raw as End) ? (raw as End) : 'none';
}

/** 端の記号を書いたか。**書いてあれば、既定の矢印は出さない。** */
export function hasEnds(ends: Ends | null): boolean {
  return ends !== null;
}

/**
 * **その記号が線から食う長さ**（px。端から内側へ）。
 *
 * `drawEnd` が実際に置いている座標と同じ数（丸は中心 5・半径 4 で 9、
 * 鳥の足は 12、丸つきはその 11 の先へ続く）。
 * **線がこれより短いと、描かれるのは記号だけ**になる。
 */
export function endRoom(kind: End): number {
  if (kind === 'none') return 0;
  if (kind === 'bar') return 2;
  if (kind === 'bar-bar') return 6;
  if (kind === 'dot') return 9;
  if (kind === 'dot-bar') return 13;
  if (kind === 'dot-crow') return 23;
  if (kind === 'crow') return 12;
  if (kind === 'arrow') return 10;
  if (kind === 'triangle') return 12;
  if (kind === 'tick') return 4;
  return 14; // diamond / solid-diamond
}

export interface Point {
  x: number;
  y: number;
}

function n(value: number): number {
  return Math.round(value);
}

/** 半径のように 1px 未満が効く数は、小数 1 桁まで残す。 */
function n2(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * 端の記号を 1 つ描く。
 *
 * `tip` は線の端、`back` はその 1 つ手前の点。
 * **向きは線から決める** —— 正本に角度を書かせない。
 */
export function drawEnd(
  kind: End,
  tip: Point,
  back: Point,
  stroke: string,
  /** 地の色。**中抜きの記号を塗るのに使う**（線が透けると意味が変わる）。 */
  paper = '#ffffff',
  /**
   * **この記号に使ってよい長さ**（px。既定は制限なし）。
   *
   * 短い辺では、記号のほうが線より長くなる（2026-09-21）。
   * そのまま描くと**隣の箱の中まで食い込む**ので、収まるように縮める。
   * 縮めても線は見えない —— それは `ends-too-long` が別に知らせる。
   */
  room = Infinity,
): string {
  /**
   * **`arrow` もここで描く**（2026-09-15）。
   *
   * もとは SVG の `marker-end` に任せていたが、**`ends` を書くと
   * その `marker-end` が外れる**（`src/render.ts`。「端の記号を書いたら
   * 既定の矢印は出さない」）ので、**`ends: { to: arrow }` と書くと
   * 矢印が 1 つも出なかった。** 書いたのに出ない、いちばん悪い形。
   *
   * そもそも `marker-end` は**終わりにしか付かない**ので、
   * `from: arrow`（型紙の地の目線のように両端へ付ける）は表せない。
   */
  if (kind === 'none') return '';

  const dx = tip.x - back.x;
  const dy = tip.y - back.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';
  // 線に沿う向き（内側へ向かう）と、それに直交する向き。
  const ux = -dx / len;
  const uy = -dy / len;
  const px = -uy;
  const py = ux;

  const parts: string[] = [];
  const dotted = kind === 'dot' || kind === 'dot-bar' || kind === 'dot-crow';
  // **収まらなければ縮める。** 形は変えず、長さと幅を同じ割合で詰める。
  const k = Math.min(1, room / endRoom(kind));
  // 丸は端から少し内側。棒と鳥の足はその内側へ続く。
  const gap = dotted ? 11 * k : 0;

  if (dotted) {
    parts.push(
      // **中を地の色で塗る**（2026-10-04）。中抜き（fill="none"）だと、線が丸の中を通って ⊕ に見えた
      // （階段の昇り表示の起点。JIS A 0150 は白丸）。ER の「0」も白抜きの丸なので、同じ形でよい。
      `<circle cx="${n(tip.x + ux * 5 * k)}" cy="${n(tip.y + uy * 5 * k)}" r="${n2(4 * k)}" fill="${paper}" stroke="${stroke}" stroke-width="1.2"/>`,
    );
  }

  if (kind === 'bar' || kind === 'dot-bar') {
    // 棒 1 本。**線に直交**して引く。
    const at = { x: tip.x + ux * (gap + 2 * k), y: tip.y + uy * (gap + 2 * k) };
    parts.push(
      `<line x1="${n(at.x + px * 5 * k)}" y1="${n(at.y + py * 5 * k)}" x2="${n(at.x - px * 5 * k)}" y2="${n(at.y - py * 5 * k)}" stroke="${stroke}" stroke-width="1.2"/>`,
    );
  }

  if (kind === 'bar-bar') {
    /**
     * **棒 2 本**（2026-11-30）。鳥の足記法の「必ずちょうど 1」（one and only one）。
     * 棒 1 本（`bar`）は「1」と読む流儀もあり、外部キーが NOT NULL の参照先を言い切れなかった。
     * 端から 2px と 6px に、線に直交して置く。
     */
    for (const d of [2, 6]) {
      const at = { x: tip.x + ux * d * k, y: tip.y + uy * d * k };
      parts.push(
        `<line x1="${n(at.x + px * 5 * k)}" y1="${n(at.y + py * 5 * k)}" x2="${n(at.x - px * 5 * k)}" y2="${n(at.y - py * 5 * k)}" stroke="${stroke}" stroke-width="1.2"/>`,
      );
    }
  }

  if (kind === 'crow' || kind === 'dot-crow') {
    /**
     * 鳥の足。**多側の実体へ向かって開く。**
     *
     * 一度、逆に描いた（端で束ね、線のほうへ広げた）。
     * それでは矢印に見えてしまい、**向きを言っているように読まれる。**
     * 実物は、束ねた側が線、広がった側が実体（2026-09-12 に直した）。
     */
    const apex = { x: tip.x + ux * (gap + 12 * k), y: tip.y + uy * (gap + 12 * k) };
    for (const side of [-1, 0, 1]) {
      parts.push(
        `<line x1="${n(apex.x)}" y1="${n(apex.y)}" x2="${n(tip.x + px * side * 5 * k)}" y2="${n(tip.y + py * side * 5 * k)}" stroke="${stroke}" stroke-width="1.2"/>`,
      );
    }
  }

  if (kind === 'arrow') {
    // **塗った三角。** 既定の矢印（`marker-end`）と同じ見え方に揃える。
    const back2 = { x: tip.x + ux * 10 * k, y: tip.y + uy * 10 * k };
    parts.push(
      `<path d="M ${n(tip.x)} ${n(tip.y)} L ${n(back2.x + px * 4 * k)} ${n(back2.y + py * 4 * k)} ` +
        `L ${n(back2.x - px * 4 * k)} ${n(back2.y - py * 4 * k)} Z" fill="${stroke}" stroke="none"/>`,
    );
  }

  if (kind === 'triangle') {
    // **中抜きの三角**（UML の汎化・実現）。**地の色で塗る** ——
    // 線が三角の中を通って見えると、汎化ではなく「単なる矢印」に見える。
    const back2 = { x: tip.x + ux * 12 * k, y: tip.y + uy * 12 * k };
    parts.push(
      `<path d="M ${n(tip.x)} ${n(tip.y)} L ${n(back2.x + px * 6 * k)} ${n(back2.y + py * 6 * k)} ` +
        `L ${n(back2.x - px * 6 * k)} ${n(back2.y - py * 6 * k)} Z" fill="${paper}" stroke="${stroke}" stroke-width="1.2"/>`,
    );
  }

  if (kind === 'tick') {
    /**
     * **斜線**（`dims` の `ends: tick`。2026-11-02）。端の点を通り、線から 45 度。
     * 通り芯の寸法（`src/dimensions.ts`）と同じ大きさと傾き（横の線なら ／、縦の線なら ＼）。
     * 内向きと直交の向きを足すので、始点と終点で同じ向きに傾く（内向きも直交も、端で揃って裏返る）。
     */
    const sx = -ux * 4 + px * 4;
    const sy = -uy * 4 + py * 4;
    parts.push(
      `<line x1="${n(tip.x + sx)}" y1="${n(tip.y + sy)}" x2="${n(tip.x - sx)}" y2="${n(tip.y - sy)}" stroke="${stroke}" stroke-width="1"/>`,
    );
  }

  if (kind === 'diamond' || kind === 'solid-diamond') {
    // 菱形（UML の集約・コンポジション）。**塗りの有無で意味が変わる。**
    const mid = { x: tip.x + ux * 7 * k, y: tip.y + uy * 7 * k };
    const far = { x: tip.x + ux * 14 * k, y: tip.y + uy * 14 * k };
    const fill = kind === 'solid-diamond' ? stroke : paper;
    parts.push(
      `<path d="M ${n(tip.x)} ${n(tip.y)} L ${n(mid.x + px * 5 * k)} ${n(mid.y + py * 5 * k)} ` +
        `L ${n(far.x)} ${n(far.y)} L ${n(mid.x - px * 5 * k)} ${n(mid.y - py * 5 * k)} Z" ` +
        `fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>`,
    );
  }

  return parts.join('');
}
