/**
 * **建築確認の配置図（見本 463）と各階平面図（見本 464）の中身を、機械で照らす。**
 *
 * 検査（`basis-requires-missing`）が見るのは事項が載っているかまで。ここでは、決まりから計算できる所を見る ——
 *
 * 1. 延焼のおそれのある部分の線が、隣地境界線から 1 階 3m・2 階 5m の所にある（建築基準法 2 条 6 号）
 * 2. 464 の延焼の線が、463 の線を建物に写したものと一致する
 * 3. 床面積と建築面積の数が、図の大きさから出る値と合う。バルコニーの出が 1m 未満（建築基準法施行令 2 条 1 項 2 号）
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

import { parse } from 'yaml';

type Pt = [number, number];
interface Doc {
  scale: { mm: number };
  nodes: { id: string; label: string; technology?: string; at: { x: number; y: number }; size: { w: number; h: number } }[];
  paths: { id: string; points: Pt[] }[];
}

const DIR = new URL('../examples/gallery/', import.meta.url);
const load = (no: string): Doc => {
  const name = readdirSync(DIR).find((f) => f.startsWith(`${no}-`) && f.endsWith('.zumen.yaml'))!;
  return parse(readFileSync(new URL(name, DIR), 'utf8')) as Doc;
};
const site = load('463');
const plan = load('464');

const node = (d: Doc, id: string) => d.nodes.find((n) => n.id === id)!;
const path = (d: Doc, id: string) => d.paths.find((p) => p.id === id)!;
/** px を m に。 */
const m = (d: Doc, px: number): number => (px * d.scale.mm) / 1000;

/** 点から線分までの距離（px）。 */
function toSegment(p: Pt, a: Pt, b: Pt): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** 隣地境界線（敷地の外周から、道路境界線を除いたもの）。463 の敷地は、最後の辺（路地状部分の南の端）が道路境界線。 */
function neighbourSegments(): [Pt, Pt][] {
  const pts = path(site, 'lot').points;
  const segs: [Pt, Pt][] = pts.map((p, i) => [p, pts[(i + 1) % pts.length]!]);
  const roadY = Math.max(...pts.map((p) => p[1]));
  return segs.filter(([a, b]) => !(a[1] === roadY && b[1] === roadY));
}

/** 閉じた線の頂点と辺の中点。 */
function probes(points: Pt[]): Pt[] {
  return points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length]!;
    return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as Pt];
  });
}

describe('延焼のおそれのある部分の線（見本 463）', () => {
  for (const [id, metres] of [['en1', 3], ['en2', 5]] as const) {
    it(`**${id} は、どの点も最寄りの隣地境界線から ${metres}m**（建築基準法 2 条 6 号。${metres === 3 ? '1 階' : '2 階'}）`, () => {
      const segs = neighbourSegments();
      for (const p of probes(path(site, id).points)) {
        const nearest = Math.min(...segs.map(([a, b]) => toSegment(p, a, b)));
        assert.ok(Math.abs(m(site, nearest) - metres) < 0.01, `${id} の点 ${p.join(',')} は ${m(site, nearest).toFixed(3)}m`);
      }
    });
  }
});

describe('464 の延焼の線は、463 の線を建物に写したもの', () => {
  /** 建物の北西の角から測った m。463 は申請建物の箱、464 は 1 階・2 階の北西の室の箱から。 */
  const rel = (d: Doc, origin: { x: number; y: number }, pts: Pt[]) => pts.map((p) => [m(d, p[0] - origin.x), m(d, p[1] - origin.y)]);
  for (const [id, room] of [['en1', 'f1_bath'], ['en2', 'f2_bed1']] as const) {
    it(`**${id} が一致する**（3mm まで。464 は 1/8 px に丸めた座標）`, () => {
      const a = rel(site, node(site, 'house').at, path(site, id).points);
      const b = rel(plan, node(plan, room).at, path(plan, id).points);
      assert.equal(a.length, b.length);
      a.forEach((p, i) => {
        assert.ok(Math.abs(p[0]! - b[i]![0]!) < 0.003 && Math.abs(p[1]! - b[i]![1]!) < 0.003, `${id} の ${i} 番目：${p} と ${b[i]}`);
      });
    });
  }
});

describe('床面積と建築面積', () => {
  /** 1/100㎡ 未満を切り捨てる（不動産登記規則 115 条と同じ数え方）。 */
  const trunc = (v: number): number => Math.floor(v * 100 + 1e-6) / 100;
  /** 箱の辺を cm に丸めてから掛ける（464 は 1/8 px に丸めた座標で、辺は最大 3mm ずれる。室の辺は 910mm の升なので cm で割り切れる）。 */
  const cm = (v: number): number => Math.round(v * 100) / 100;
  const area = (d: Doc, id: string): number => cm(m(d, node(d, id).size.w)) * cm(m(d, node(d, id).size.h));
  const floor = (fl: '1' | '2'): number =>
    plan.nodes.filter((n) => n.id.startsWith(`f${fl}_`) && n.id !== 'f2_bal').reduce((sum, n) => sum + area(plan, n.id), 0);

  it('**各階の室の和が、注記の床面積（1 階 66.24㎡・2 階 66.24㎡・延べ 132.48㎡）と合う**', () => {
    const note = node(plan, 'area_note').label;
    const [one, two, total] = [...note.matchAll(/([\d.]+)㎡/g)].map((x) => Number(x[1]));
    assert.equal(trunc(floor('1')), one);
    assert.equal(trunc(floor('2')), two);
    assert.equal(Math.round((trunc(floor('1')) + trunc(floor('2'))) * 100) / 100, total);
  });

  it('**室の中に書いた㎡が、どの室も箱の大きさ（壁芯）と合う**', () => {
    const rooms = plan.nodes.filter((n) => /^f[12]_/.test(n.id) && n.technology !== undefined);
    assert.ok(rooms.length >= 13, `㎡を書いた室が ${rooms.length}`);
    for (const n of rooms) assert.equal(Number(/([\d.]+)㎡/.exec(n.technology!)![1]), trunc(area(plan, n.id)), n.id);
  });

  it('**1 升幅の室の㎡（欄外の表）が、室の箱と合う**', () => {
    const table = node(plan, 'area_note2').label;
    const narrow = plan.nodes.filter((n) => /^f[12]_/.test(n.id) && n.technology === undefined && n.id !== 'f2_bal');
    const written = [...table.matchAll(/([\d.]+)㎡/g)].map((x) => Number(x[1])).sort();
    assert.deepEqual(narrow.map((n) => trunc(area(plan, n.id))).sort(), written);
  });

  it('**463 の建築面積・延べ面積が、建物の箱と 464 の床面積と合う**', () => {
    const note = node(site, 'house_note').label;
    const building = Number(/建築面積 ([\d.]+)㎡/.exec(note)![1]);
    const total = Number(/延べ面積 ([\d.]+)㎡/.exec(note)![1]);
    assert.equal(trunc(area(site, 'house')), building);
    assert.equal(Math.round((trunc(floor('1')) + trunc(floor('2'))) * 100) / 100, total);
  });

  it('**バルコニーの出は 1m 未満**（施行令 2 条 1 項 2 号。1m 以上なら、先端から 1m 下がった線までが建築面積に入る）', () => {
    assert.ok(m(plan, node(plan, 'f2_bal').size.h) < 1);
    const pts = path(site, 'balcony').points;
    const out = Math.max(...pts.map((p) => p[1])) - (node(site, 'house').at.y + node(site, 'house').size.h);
    assert.ok(Math.abs(m(site, out) - m(plan, node(plan, 'f2_bal').size.h)) < 0.003, '463 のバルコニーの出が 464 と違う');
  });
});

describe('排水の経路（見本 463）', () => {
  /** ますの中心（丸の節）。 */
  const chambers = site.nodes.filter((n) => /^[or]\d+b?$/.test(n.id)).map((n) => [n.at.x + n.size.w / 2, n.at.y + n.size.h / 2] as Pt);
  const onChamber = (p: Pt): boolean => chambers.some((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 1);
  const pipes = site.paths.filter((p) => /^g_[or]\d?$/.test(p.id));

  it('**曲がる所には、どこにもますがある**（下水道法施行令 8 条 8 号 ロ。端の点は壁と公共下水道）', () => {
    assert.ok(pipes.length >= 4, `管が ${pipes.length} 本`);
    for (const pipe of pipes) {
      for (const p of pipe.points.slice(1, -1)) assert.ok(onChamber(p), `${pipe.id} の ${p.join(',')} にますが無い`);
    }
  });

  it('**合流する所にも、ますがある**（枝の管の端が、ほかの管の途中に付く所）', () => {
    for (const pipe of pipes) {
      for (const end of [pipe.points[0]!, pipe.points[pipe.points.length - 1]!]) {
        const joins = pipes.some((other) => other !== pipe && other.points.slice(0, -1).some((q, i) => toSegment(end, q, other.points[i + 1]!) < 1));
        if (joins) assert.ok(onChamber(end), `${pipe.id} が ${end.join(',')} で合流するのに、ますが無い`);
      }
    }
  });
});
