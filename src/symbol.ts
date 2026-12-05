/**
 * **電気・電子の図記号**（`nodes[].symbol`）。
 *
 * ## 指摘を受けて、前言を訂正する
 *
 * 電子回路図について「いまの道具では作れない」と言い、理由を 2 つ挙げた。
 * それに対して、端子や記号は一度 SVG で作れば位置も大きさも自由に置けるはず、という指摘を受けた（2026-09-13）。
 *
 * **そのとおりで、私の 1 つ目の理由は間違っていた。**
 * 記号を描くこと自体は、建具の弧（`src/openings.ts`）や鳥の足（`src/ends.ts`）や
 * 高さ記号（`src/dimensions.ts`）と同じ —— **正規化した箱の中に線を引くだけ。**
 * 位置も大きさも `at` と `size` に従う。
 *
 * ## 「語彙が増える」という反論も、半分だけ正しかった
 *
 * 業界ごとの語彙で断っているのは **`type` を業界ごとに増やすこと**で、理由は
 * 「語彙が増えるほど、同じものを違う語で書く人が増え、**差分が読めなくなる**」。
 *
 * **その心配は、自分で語を決めるときにだけ当てはまる。**
 *
 * | | `type` を増やす | `symbol` |
 * |---|---|---|
 * | 語を決めるのは | **こちら**（勝手に足せる） | **規格**（JIS C 0617 / IEC 60617） |
 * | 同じものを違う語で書けるか | 書ける（`server` と `host`） | **書けない**（規格の語しかない） |
 * | `type` の 11 語 | 増える | **増えない** |
 *
 * ISA のタグ（`TIC-101`）や WHO の経穴番号（`LU-1`）を `tag` に受け入れたのと
 * 同じ筋 —— **外の規格の名前は、こちらが決めた語彙ではない。**
 *
 * ## ただし、止める条件を置く
 *
 * 記号は**際限なく増やせる**（JIS C 0617 は 1,900 記号ある）。
 * 次のどれかに当たったら、**そこで止めて人へ返す。**
 *
 * 1. **1 つの図で 20 記号を超えて要求されたとき。**
 *    それは「回路図を描く道具」を作り始めている（専用ソフトの領域）
 * 2. **記号の中に文字を入れろと言われたとき**（IC のピン番号表など）。
 *    それは図ではなく表で、`rows` のような別の話になる
 * 3. **同じ記号を業界ごとに違う形で描けと言われたとき。**
 *    ANSI（ジグザグの抵抗）と IEC（長方形の抵抗）の混在がそれ。
 *    **どちらか一方に決める**（ここは IEC／JIS。長方形）
 *
 * ## 足（端子）
 *
 * 記号は**足の位置を自分で知っている。** 2 本足の部品（抵抗・コンデンサ・
 * ダイオード）は、**辺が近いほうの足へ自動で繋がる**ので、正本に何も書かなくてよい。
 *
 * **3 本以上の部品（トランジスタ・オペアンプ）は、足に名前が要る。**
 * それはまだ入れていない（`from: q1.b` のような書き方になる）。
 */
import type { Rect } from './openings.ts';

/**
 * 描ける記号。**IEC／JIS の形**（抵抗は長方形。ジグザグの ANSI 形は採らない）。
 *
 * **22 で止めている**（回路の部品 14 ＋ 自動火災報知設備の機器 8）。増やすときは、上の「止める条件」を読むこと。
 */
export const SYMBOLS = [
  'resistor',
  'variable-resistor',
  'capacitor',
  'polarized-capacitor',
  'inductor',
  'diode',
  'led',
  'battery',
  'source',
  'ground',
  'switch',
  'fuse',
  'lamp',
  /**
   * **乾電池 1 個**（小学校の理科の書き方）。長いほうが＋極。
   *
   * `battery` は長短の組を 2 つ描く（JIS の電池）。それを 2 つ並べると
   * **紙の上では電池 4 個**に見え、直列と並列を教える図が嘘になる。
   */
  'cell',
  ...([
    'rate-of-rise-detector',
    'fixed-temperature-detector',
    'waterproof-fixed-temperature-detector',
    'smoke-detector',
    'fire-alarm-panel',
    'manual-call-point',
    'alarm-bell',
    'indicator-lamp',
  ] as const),
] as const;
export type Symbol = (typeof SYMBOLS)[number];

/**
 * **機器の記号**（JIS C 0303 構内電気設備の配線用図記号のうち、自動火災報知設備。2026-12-03）。
 *
 * 回路の部品と違って**足が無い。** 配線は記号の縁に直接つながる（感知器の送り配線）。
 * だから引き出し線を描かず、配線は**四辺の真ん中のうち近いところ**へつなぐ。
 *
 * | 語 | 形 |
 * |---|---|
 * | `rate-of-rise-detector` | 差動式スポット型感知器。上が平らで下が半円の器に、**横線 2 本** |
 * | `fixed-temperature-detector` | 定温式スポット型感知器。同じ器に、**横線 1 本**（上の縁だけ） |
 * | `waterproof-fixed-temperature-detector` | 定温式スポット型感知器（防水型）。定温式の器に、**真ん中の縦線 1 本**（湯気の多い給湯室・厨房に置く） |
 * | `smoke-detector` | 煙感知器。**四角に S。上辺は二重** |
 * | `fire-alarm-panel` | 受信機。**横長の四角に、対角線 2 本と縦横の中線**（ユニオンジャックの形） |
 * | `manual-call-point` | 発信機。**丸に P** |
 * | `alarm-bell` | 地区音響装置（ベル）。**丸に B** |
 * | `indicator-lamp` | 表示灯。**丸を左の弦で切った弓形の塗り** |
 *
 * 形は能美防災「警報設備早見表」（2025-04-01 現在）の図記号を拡大して照らした。
 * **1 回目は 3 つ読み違えた**（受信機の縦の中線・煙の二重の上辺・表示灯の弦）。別の目の見直しで直した（2026-12-03）。
 * **S・P・B の 1 字は記号の形の一部**で、「記号の中に文字を入れる」（表になる話）とは違う。
 * 感知器の種別（1 種・2 種）は記号の右下の小さな数字で書く決まりだが、ここでは描かず、名前（`label`）に書く。
 */
export const DEVICES: ReadonlySet<Symbol> = new Set<Symbol>([
  'rate-of-rise-detector',
  'fixed-temperature-detector',
  'waterproof-fixed-temperature-detector',
  'smoke-detector',
  'fire-alarm-panel',
  'manual-call-point',
  'alarm-bell',
  'indicator-lamp',
]);

export function symbolOf(raw: unknown): Symbol | null {
  return SYMBOLS.includes(raw as Symbol) ? (raw as Symbol) : null;
}

export interface Paint {
  stroke: string;
  paper: string;
  /** 機器の記号の 1 字（S・P・B）の書体。 */
  font?: string;
}

function n(value: number): number {
  return Math.round(value);
}

/**
 * 足（端子）の位置。
 *
 * 横長の箱なら左右、縦長なら上下に出る。**接地だけは 1 本**（上）。
 * 辺はここへ繋がる（`src/layout.ts` の `clip`）。
 */
export function legsOf(symbol: Symbol, box: Rect): { x: number; y: number }[] {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  if (symbol === 'ground') return [{ x: cx, y: box.y }];
  // 機器の記号は四辺の真ん中（配線は近いほうへ）。
  if (DEVICES.has(symbol)) {
    return [
      { x: cx, y: box.y },
      { x: box.x + box.w, y: cy },
      { x: cx, y: box.y + box.h },
      { x: box.x, y: cy },
    ];
  }
  if (box.w >= box.h) {
    return [
      { x: box.x, y: cy },
      { x: box.x + box.w, y: cy },
    ];
  }
  return [
    { x: cx, y: box.y },
    { x: cx, y: box.y + box.h },
  ];
}

/**
 * 記号を描く。
 *
 * **足まで線を引く。** 記号の本体は箱の中ほどにあり、
 * 両端の足へ向かって引き出し線が出る（実物の回路図と同じ）。
 */
export function drawSymbol(symbol: Symbol, box: Rect, paint: Paint): string {
  if (DEVICES.has(symbol)) return drawDevice(symbol, box, paint);
  // **接地は必ず縦向き**（足が上、横棒が下）。
  // 横向きの接地記号は無い —— 箱が横長でも向きを変えない。
  const flat = symbol === 'ground' ? false : box.w >= box.h;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  // 本体の長さ（足の向きに沿う）と、太さ（直交する向き）。
  const span = (flat ? box.w : box.h) * 0.44;
  const half = (flat ? box.h : box.w) / 2;
  // **足の先まで**（足の向きの半分）。2026-12-03 まで、引き出し線に直交する向きの `half` を使っていて、
  // 横長の箱では線が本体の内側に入り、回路が切れて見え、抵抗がヒューズに見えていた（見本 50・164）。
  const reach = (flat ? box.w : box.h) / 2;
  const ink = `stroke="${paint.stroke}" stroke-width="1.4" fill="none"`;

  /** 足の向きに `a`、直交する向きに `b` 進んだ点。 */
  const at = (a: number, b: number): { x: number; y: number } =>
    flat ? { x: cx + a, y: cy + b } : { x: cx + b, y: cy + a };
  const line = (a1: number, b1: number, a2: number, b2: number, extra = ''): string => {
    const p = at(a1, b1);
    const q = at(a2, b2);
    return `<line x1="${n(p.x)}" y1="${n(p.y)}" x2="${n(q.x)}" y2="${n(q.y)}" stroke="${paint.stroke}" stroke-width="1.4"${extra}/>`;
  };

  const parts: string[] = [];

  if (symbol === 'ground') {
    // 接地。**3 本の横線が短くなる**（JIS）。足は上に 1 本だけ。
    parts.push(line(-reach, 0, 0, 0));
    for (const [i, w] of [9, 6, 3].entries()) {
      const y = i * 4;
      const p = at(y, -w);
      const q = at(y, w);
      parts.push(
        `<line x1="${n(p.x)}" y1="${n(p.y)}" x2="${n(q.x)}" y2="${n(q.y)}" stroke="${paint.stroke}" stroke-width="1.4"/>`,
      );
    }
    return parts.join('');
  }

  // 引き出し線（両端の足へ）。
  // 本体の端（記号ごとに大きさが違う）。引き出し線はそこまで届かせる。
  const inner =
    symbol === 'cell'
      ? 3
      : symbol === 'battery'
        ? 6
        : symbol === 'diode' || symbol === 'led'
          ? span * 0.5
          : symbol === 'source' || symbol === 'lamp'
            ? Math.min(span, half)
            : span;
  parts.push(line(-reach, 0, -inner, 0), line(inner, 0, reach, 0));

  if (symbol === 'resistor' || symbol === 'variable-resistor') {
    // 抵抗。**長方形**（IEC／JIS）。ジグザグの ANSI 形は採らない。
    const p = at(-span, -6);
    parts.push(
      flat
        ? `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(span * 2)}" height="12" ${ink}/>`
        : `<rect x="${n(at(-span, -6).x)}" y="${n(at(-span, -6).y)}" width="12" height="${n(span * 2)}" ${ink}/>`,
    );
    if (symbol === 'variable-resistor') {
      // 可変。**斜めの矢印が本体を横切る。**
      const a = at(-span - 4, 10);
      const b = at(span + 4, -10);
      parts.push(
        `<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${paint.stroke}" stroke-width="1.4" marker-end="url(#arrow)"/>`,
      );
    }
    return parts.join('');
  }

  if (symbol === 'capacitor' || symbol === 'polarized-capacitor') {
    // コンデンサ。**2 本の平行線。** 足の間を空ける。
    parts.length = 0;
    parts.push(line(-reach, 0, -3, 0), line(3, 0, reach, 0));
    parts.push(line(-3, -9, -3, 9));
    if (symbol === 'capacitor') {
      parts.push(line(3, -9, 3, 9));
      return parts.join('');
    }
    // 有極。**片側が弧**（電解コンデンサ）。
    const a = at(3, -9);
    const b = at(3, 9);
    parts.push(
      `<path d="M ${n(a.x)} ${n(a.y)} Q ${n(at(9, 0).x)} ${n(at(9, 0).y)} ${n(b.x)} ${n(b.y)}" ${ink}/>`,
    );
    return parts.join('');
  }

  if (symbol === 'inductor') {
    // コイル。**半円を 4 つ並べる。**
    const r = span / 2;
    let d = `M ${n(at(-span, 0).x)} ${n(at(-span, 0).y)}`;
    for (let i = 0; i < 4; i += 1) {
      const to = at(-span + (i + 1) * (r), 0);
      d += ` A ${n(r / 2)} ${n(r / 2)} 0 0 1 ${n(to.x)} ${n(to.y)}`;
    }
    parts.push(`<path d="${d}" ${ink}/>`);
    return parts.join('');
  }

  if (symbol === 'diode' || symbol === 'led') {
    // ダイオード。**三角と、それに接する線**（陰極側）。
    const tip = at(span * 0.5, 0);
    const b1 = at(-span * 0.5, -8);
    const b2 = at(-span * 0.5, 8);
    parts.push(
      `<path d="M ${n(b1.x)} ${n(b1.y)} L ${n(b2.x)} ${n(b2.y)} L ${n(tip.x)} ${n(tip.y)} Z" fill="${paint.stroke}" stroke="${paint.stroke}"/>`,
      line(span * 0.5, -8, span * 0.5, 8),
    );
    if (symbol === 'led') {
      // 発光。**外向きの矢印 2 本。**
      for (const off of [-3, 3]) {
        const a = at(off, -10);
        const b = at(off + 4, -17);
        parts.push(
          `<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${paint.stroke}" stroke-width="1.2" marker-end="url(#arrow)"/>`,
        );
      }
    }
    return parts.join('');
  }

  if (symbol === 'cell') {
    // 乾電池 1 個。**長い線が＋、短くて太い線が−。** 長さそのものが情報。
    parts.push(line(-3, -10, -3, 10), line(3, -5, 3, 5));
    return parts.join('');
  }

  if (symbol === 'battery') {
    // 電池。**長い線と短い線の組を 2 つ。**
    parts.push(line(-6, -10, -6, 10), line(-2, -5, -2, 5), line(2, -10, 2, 10), line(6, -5, 6, 5));
    return parts.join('');
  }

  if (symbol === 'source') {
    // 電源。**丸**（中に何を書くかは `label` と `technology` に任せる）。
    parts.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.min(span, half))}" ${ink}/>`);
    return parts.join('');
  }

  if (symbol === 'switch') {
    // スイッチ。**片方の足から斜めに離れた線**（開いた状態）。
    parts.push(line(-span, 0, span * 0.6, -9));
    parts.push(`<circle cx="${n(at(-span, 0).x)}" cy="${n(at(-span, 0).y)}" r="2" fill="${paint.stroke}"/>`);
    parts.push(`<circle cx="${n(at(span, 0).x)}" cy="${n(at(span, 0).y)}" r="2" fill="${paint.stroke}"/>`);
    return parts.join('');
  }

  if (symbol === 'fuse') {
    // ヒューズ。**長方形の中を線が貫く**（JIS）。
    const p = at(-span, -6);
    parts.push(
      `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(flat ? span * 2 : 12)}" height="${n(flat ? 12 : span * 2)}" ${ink}/>`,
      line(-span, 0, span, 0),
    );
    return parts.join('');
  }

  // ランプ。**丸の中に斜め十字。**
  const r = Math.min(span, half);
  parts.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" ${ink}/>`);
  const d = r * 0.7;
  parts.push(line(-d, -d, d, d), line(-d, d, d, -d));
  return parts.join('');
}

/** 機器の記号（`DEVICES`）。**箱いっぱいに描き、引き出し線は描かない。** */
function drawDevice(symbol: Symbol, box: Rect, paint: Paint): string {
  const ink = `stroke="${paint.stroke}" stroke-width="1.4" fill="${paint.paper}"`;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const x0 = box.x;
  const x1 = box.x + box.w;
  const y0 = box.y;
  const y1 = box.y + box.h;
  const r = Math.min(box.w, box.h) / 2;
  const line = (ax: number, ay: number, bx: number, by: number): string =>
    `<line x1="${n(ax)}" y1="${n(ay)}" x2="${n(bx)}" y2="${n(by)}" stroke="${paint.stroke}" stroke-width="1.4"/>`;
  const letter = (ch: string): string =>
    `<text x="${n(cx)}" y="${n(cy)}" text-anchor="middle" dominant-baseline="central" font-family="${paint.font ?? 'sans-serif'}" font-size="${n(Math.min(box.w, box.h) * 0.62)}" fill="${paint.stroke}">${ch}</text>`;

  if (
    symbol === 'rate-of-rise-detector' ||
    symbol === 'fixed-temperature-detector' ||
    symbol === 'waterproof-fixed-temperature-detector'
  ) {
    // 器の形。**上が平ら、下が半円。** 半円の半径は幅の半分。
    const half = box.w / 2;
    const knee = Math.max(y0, y1 - half);
    const d = `M ${n(x0)} ${n(y0)} L ${n(x1)} ${n(y0)} L ${n(x1)} ${n(knee)} A ${n(half)} ${n(half)} 0 0 1 ${n(x0)} ${n(knee)} Z`;
    const parts = [`<path d="${d}" ${ink}/>`];
    // 差動式は、上の縁の少し下にもう 1 本。
    if (symbol === 'rate-of-rise-detector') parts.push(line(x0, y0 + box.h * 0.2, x1, y0 + box.h * 0.2));
    // 防水型は、真ん中に縦線。
    if (symbol === 'waterproof-fixed-temperature-detector') parts.push(line(cx, y0, cx, y1));
    return parts.join('');
  }
  if (symbol === 'smoke-detector') {
    // 上辺は二重（点検口付は四角ぜんたいが二重で、別の記号）。
    const top = y0 + Math.max(2, box.h * 0.12);
    return `<rect x="${n(x0)}" y="${n(y0)}" width="${n(box.w)}" height="${n(box.h)}" ${ink}/>${line(x0, top, x1, top)}${letter('S')}`;
  }
  if (symbol === 'fire-alarm-panel') {
    return [
      `<rect x="${n(x0)}" y="${n(y0)}" width="${n(box.w)}" height="${n(box.h)}" ${ink}/>`,
      line(x0, y0, x1, y1),
      line(x0, y1, x1, y0),
      line(x0, cy, x1, cy),
      line(cx, y0, cx, y1),
    ].join('');
  }
  if (symbol === 'manual-call-point' || symbol === 'alarm-bell') {
    return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" ${ink}/>${letter(symbol === 'manual-call-point' ? 'P' : 'B')}`;
  }
  // 表示灯。**丸を左の弦で切った弓形の塗り**（弦は中心から左へ半径の 0.45）。
  const chord = cx - r * 0.45;
  const half = Math.sqrt(r * r - (r * 0.45) ** 2);
  const segment = `M ${n(chord)} ${n(cy - half)} A ${n(r)} ${n(r)} 0 0 0 ${n(chord)} ${n(cy + half)} Z`;
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" ${ink}/><path d="${segment}" fill="${paint.stroke}" stroke="none"/>`;
}
