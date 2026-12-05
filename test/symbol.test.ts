/**
 * **電気・電子の図記号**（`nodes[].symbol`）。
 *
 * ## 前言を訂正して入れた
 *
 * 「電子回路図はいまの道具では作れない」と言い、理由を 2 つ挙げた。
 * それに対して、端子や記号は一度 SVG で作れば位置も大きさも自由に置けるはず、という指摘を受けた（2026-09-13）。
 *
 * **1 つ目（記号が描けない）は間違いだった。** 建具の弧・鳥の足・高さ記号と同じで、
 * 正規化した箱の中に線を引くだけ。
 *
 * **2 つ目（語彙が増える）も半分だけ正しかった。**
 * 業界ごとに `type` を増やさない理由は「同じものを違う語で書く人が増えて差分が読めなくなる」ことで、
 * それは**自分で語を決めるときにだけ**当てはまる。
 * `symbol` の語は IEC／JIS が決めており、`type` の 11 語は増えない。
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { SYMBOLS, drawSymbol, legsOf, symbolOf } from '../src/symbol.ts';
import { spec } from '../src/tools.ts';
import { validate } from '../src/validate.ts';

const BOX = { x: 100, y: 100, w: 80, h: 40 };
const PAINT = { stroke: '#111111', paper: '#ffffff' };

const CIRCUIT = `version: 1
kind: placement
arrows: false
nodes:
  - id: r1
    label: R1
    technology: 330Ω
    symbol: resistor
    at: { x: 100, y: 0 }
    size: { w: 80, h: 40 }
  - id: gnd
    label: GND
    symbol: ground
    at: { x: 100, y: 120 }
    size: { w: 40, h: 44 }
edges:
  - from: r1
    to: gnd
`;

describe('記号を読む', () => {
  /**
   * **際限なく増やさない。**
   *
   * 13 で止めていたところへ、2026-09-17 に `cell`（乾電池 1 個）を足して 14。
   * **足した理由は「描けないと図が嘘になる」から** —— `battery` を 2 つ並べると
   * 紙の上では電池 4 個に見え、直列と並列を教える図が成り立たない（見本 164）。
   * **「あると便利」では足さない。**
   *
   * 2026-12-03 に、自動火災報知設備の機器の記号（JIS C 0303）を 8 つ足して 22。
   * **足した理由は同じく「描けないと図が嘘になる」から** —— 感知器を丸や四角で描くと、
   * 差動式・定温式・煙の区別が付かず、設備図の記号として読めない（見本 431）。
   * 回路の部品ではなく機器の記号なので、足は無い（配線は四辺の真ん中へ）。
   */
  it('**22 で止めている**（際限なく増やさない）', () => {
    assert.equal(SYMBOLS.length, 22);
    assert.ok(SYMBOLS.includes('resistor'));
  });

  it('知らない語は null（矩形へ落ちる）', () => {
    assert.equal(symbolOf('transistor'), null, 'まだ描けない部品を受けてはいけない');
    assert.equal(symbolOf(undefined), null);
    assert.equal(symbolOf('resistor'), 'resistor');
  });
});

describe('足（端子）', () => {
  it('横長なら左右、縦長なら上下に出る', () => {
    assert.deepEqual(legsOf('resistor', BOX), [
      { x: 100, y: 120 },
      { x: 180, y: 120 },
    ]);
    assert.deepEqual(legsOf('resistor', { x: 0, y: 0, w: 40, h: 80 }), [
      { x: 20, y: 0 },
      { x: 20, y: 80 },
    ]);
  });

  it('**接地の足は 1 本だけ**（上）', () => {
    assert.deepEqual(legsOf('ground', BOX), [{ x: 140, y: 100 }]);
  });

  it('**配線は足へ繋がる。** 胴体の真横から線が出たら回路図に見えない', async () => {
    const placed = await layout(CIRCUIT);
    const edge = placed.edges[0]!;
    const r1 = placed.boxes.find((b) => b.id === 'r1')!;
    const legs = legsOf('resistor', r1);
    const start = edge.points[0]!;
    assert.ok(
      legs.some((leg) => Math.abs(leg.x - start.x) < 1 && Math.abs(leg.y - start.y) < 1),
      '線の端が足に無い',
    );
  });
});

describe('記号を描く', () => {
  it('13 種すべてが何かを描く', () => {
    for (const kind of SYMBOLS) {
      assert.ok(drawSymbol(kind, BOX, PAINT).length > 0, `${kind} が描かれていない`);
    }
  });

  it('**抵抗は長方形**（IEC／JIS）。ジグザグの ANSI 形は採らない', () => {
    const out = drawSymbol('resistor', BOX, PAINT);
    assert.match(out, /<rect /);
    // ジグザグなら線が 6 本以上になる。引き出し線 2 本だけのはず。
    assert.equal(out.match(/<line /g)!.length, 2);
  });

  it('コンデンサは 2 本の平行線、有極は片側が弧', () => {
    assert.ok(!drawSymbol('capacitor', BOX, PAINT).includes('<path'));
    assert.match(drawSymbol('polarized-capacitor', BOX, PAINT), /<path d="M [^"]*Q /);
  });

  it('ダイオードは塗った三角と線', () => {
    const out = drawSymbol('diode', BOX, PAINT);
    assert.match(out, /<path [^>]*fill="#111111"/);
  });

  it('**接地は箱が横長でも縦向き。** 横向きの接地記号は無い', () => {
    const flat = drawSymbol('ground', { x: 0, y: 0, w: 80, h: 40 }, PAINT);
    const lines = [...flat.matchAll(/y1="(-?\d+)" x2="(-?\d+)" y2="(-?\d+)"/g)];
    // 横棒が 3 本（y1 === y2 のもの）。
    const bars = lines.filter((m) => m[1] === m[3]);
    assert.equal(bars.length, 3, '接地の横棒が 3 本になっていない');
  });
});

describe('図に載せる', () => {
  it('**枠を描かず、記号だけを描く**（抵抗に枠は無い）', async () => {
    const out = render(await layout(CIRCUIT), 'light', 'safe', true);
    const part = out.slice(out.indexOf('data-node="r1"'));
    const body = part.slice(0, part.indexOf('</g>'));
    assert.ok(!/<rect [^>]*stroke-width="1"/.test(body), '記号の外に枠が出ている');
    assert.match(body, /<rect /, '抵抗の長方形が無い');
  });

  it('**部品名と値は記号の脇へ出る**（実物の回路図もそう）', async () => {
    const placed = await layout(CIRCUIT);
    const box = placed.boxes.find((b) => b.id === 'r1')!;
    const out = render(placed, 'light', 'safe', true);
    const y = Number(out.match(/<text x="\d+" y="(\d+)"[^>]*>R1</)![1]);
    assert.ok(y < box.y || y > box.y + box.h, '部品名が記号に重なっている');
  });

  it('**配線は直角に曲がる。** 斜めの線は配線に見えない', async () => {
    const placed = await layout(CIRCUIT);
    const points = placed.edges[0]!.points;
    for (let i = 0; i + 1 < points.length; i += 1) {
      const a = points[i]!;
      const b = points[i + 1]!;
      assert.ok(
        Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1,
        `(${a.x},${a.y})→(${b.x},${b.y}) が斜め`,
      );
    }
  });

  it('知らない記号を警告する', () => {
    const found = validate(CIRCUIT.replace('symbol: resistor', 'symbol: transistor'));
    assert.ok(found.some((f) => f.code === 'symbol-unknown'));
    assert.ok(found.every((f) => f.severity === 'warning'));
  });

  /**
   * **乾電池 1 個**（`cell`。2026-09-17）。
   *
   * `battery` は長短の組を 2 つ描く（JIS の電池）。
   * **小学校の理科では、乾電池 1 個を長短 1 組で描き、2 個つなぐと 2 組になる** ——
   * `battery` を 2 つ並べると、紙の上では 4 組に見えて**電池 4 個の回路**になる。
   * 直列と並列を見せる図でそれをやると、図が教えている当のものが嘘になる。
   *
   * 長いほうが＋極。**線の長さそのものが情報**なので、等間隔にはしない。
   */
  it('**乾電池 1 個は、長短 1 組**（`battery` は 2 組）', () => {
    // **縦線だけを数える**（横線は端子へ伸ばす足で、記号の中身ではない）。
    const bars = (drawn: string): number[] =>
      [...drawn.matchAll(/<line x1="(-?[\d.]+)" y1="(-?[\d.]+)" x2="(-?[\d.]+)" y2="(-?[\d.]+)"/g)]
        .filter(([, x1, , x2]) => x1 === x2)
        .map(([, , y1, , y2]) => Math.abs(Number(y2) - Number(y1)));
    assert.equal(bars(drawSymbol('cell', BOX, PAINT)).length, 2, '1 組になっていない');
    assert.equal(bars(drawSymbol('battery', BOX, PAINT)).length, 4);
  });

  it('**長いほうが＋極**（線の長さが情報）', () => {
    const drawn = drawSymbol('cell', BOX, PAINT);
    const bars = [...drawn.matchAll(/<line x1="(-?[\d.]+)" y1="(-?[\d.]+)" x2="(-?[\d.]+)" y2="(-?[\d.]+)"/g)]
      .filter(([, x1, , x2]) => x1 === x2)
      .map(([, , y1, , y2]) => Math.abs(Number(y2) - Number(y1)));
    assert.equal(bars.length, 2);
    assert.ok(bars[0]! > bars[1]!, `長短が付いていない: ${bars.join(' / ')}`);
  });

  it('spec が記号の語を返す', () => {
    assert.deepEqual(spec().symbols, [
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
      'cell',
      'rate-of-rise-detector',
      'fixed-temperature-detector',
      'waterproof-fixed-temperature-detector',
      'smoke-detector',
      'fire-alarm-panel',
      'manual-call-point',
      'alarm-bell',
      'indicator-lamp',
    ]);
    assert.match(spec().shape, /symbol:/);
  });
});

describe('自動火災報知設備の機器の記号（JIS C 0303）', () => {
  const BOX24 = { x: 0, y: 0, w: 24, h: 24 };
  const PAINT24 = { stroke: '#000', paper: '#fff', font: 'sans-serif' };

  it('**引き出し線を描かない**（配線は記号の縁に直接つながる）', () => {
    for (const s of ['rate-of-rise-detector', 'smoke-detector', 'manual-call-point'] as const) {
      const drawn = drawSymbol(s, { x: 0, y: 0, w: 80, h: 24 }, PAINT24);
      assert.doesNotMatch(drawn, /<line x1="0" y1="12"/, s);
    }
  });

  it('差動式は横線 2 本、定温式は器の縁だけ', () => {
    const lines = (s: 'rate-of-rise-detector' | 'fixed-temperature-detector') =>
      [...drawSymbol(s, BOX24, PAINT24).matchAll(/<line /g)].length;
    assert.equal(lines('rate-of-rise-detector'), 1);
    assert.equal(lines('fixed-temperature-detector'), 0);
    assert.match(drawSymbol('fixed-temperature-detector', BOX24, PAINT24), /<path d="M 0 0 L 24 0 L 24 12 A 12 12 0 0 1 0 12 Z"/);
  });

  it('煙は上辺が二重の四角に S、発信機は P、ベルは B、受信機は対角線と縦横の中線、表示灯は弦で切った弓形', () => {
    assert.match(drawSymbol('smoke-detector', BOX24, PAINT24), /<rect [^>]*\/><line x1="0" y1="3" x2="24" y2="3"[^>]*\/><text [^>]*>S<\/text>/);
    assert.match(drawSymbol('manual-call-point', BOX24, PAINT24), /<circle [^>]*\/><text [^>]*>P<\/text>/);
    assert.match(drawSymbol('alarm-bell', BOX24, PAINT24), />B<\/text>/);
    assert.equal([...drawSymbol('fire-alarm-panel', BOX24, PAINT24).matchAll(/<line /g)].length, 4);
    assert.match(drawSymbol('indicator-lamp', BOX24, PAINT24), /<path d="M 7 1 A 12 12 0 0 0 7 23 Z" fill="#000"/);
    assert.equal([...drawSymbol('waterproof-fixed-temperature-detector', BOX24, PAINT24).matchAll(/<line /g)].length, 1);
  });

  it('**配線は四辺の真ん中のうち近いところへ**', () => {
    const legs = legsOf('smoke-detector', { x: 0, y: 0, w: 24, h: 24 });
    assert.deepEqual(legs, [
      { x: 12, y: 0 },
      { x: 24, y: 12 },
      { x: 12, y: 24 },
      { x: 0, y: 12 },
    ]);
  });
});

describe('引き出し線（足の先まで）', () => {
  it('**横長の箱でも、引き出し線は箱の端から本体の端まで**（本体の内側に入らない）', () => {
    const drawn = drawSymbol('resistor', { x: 0, y: 0, w: 80, h: 40 }, { stroke: '#000', paper: '#fff' });
    assert.match(drawn, /<line x1="0" y1="20" x2="5" y2="20"/, '左の足（0）から本体の左端（40−35.2）まで');
    assert.match(drawn, /<line x1="75" y1="20" x2="80" y2="20"/, '本体の右端から右の足（80）まで');
  });

  it('縦長の電池も、上下の足まで届く', () => {
    const drawn = drawSymbol('cell', { x: 0, y: 0, w: 30, h: 80 }, { stroke: '#000', paper: '#fff' });
    assert.match(drawn, /<line x1="15" y1="0" /);
    assert.match(drawn, / y2="80"/);
  });
});
