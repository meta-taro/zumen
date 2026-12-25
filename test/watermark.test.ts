/**
 * **透かし**（`src/watermark.ts`）。
 *
 * 2026-11-11。公的な様式を写した見本は、罫線が原本と重ねてぴったり合う。刷ればそのまま出せてしまうので、
 * 「見本 SAMPLE」と、いつ時点の写しかを図そのものに入れる。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { validate } from '../src/validate.ts';
import { watermarkOf } from '../src/watermark.ts';

const doc = (mark: string, paper = ''): string =>
  `version: 1\nkind: placement\n${paper}${mark}nodes:\n  - id: a\n    label: 部屋\n    at: { x: 0, y: 0 }\n    size: { w: 300, h: 200 }\n`;

const NOTE = '2026-11-10 時点の様式を写したもの。公式の様式ではありません';

describe('透かし（watermark）', () => {
  it('**字だけでも、{ text, note } でも読める。** 読めなければ null', () => {
    assert.deepEqual(watermarkOf('見本 SAMPLE'), { text: '見本 SAMPLE', note: null });
    assert.deepEqual(watermarkOf({ text: '見本', note: NOTE }), { text: '見本', note: NOTE });
    assert.equal(watermarkOf({ note: NOTE }), null);
    assert.equal(watermarkOf(['見本']), null);
    assert.equal(watermarkOf(''), null);
  });

  it('**図の上に、斜めに重ねて描く**（下に敷くと箱の塗りで消える）。時点の 1 行も添える', async () => {
    const svg = render(await layout(doc(`watermark: { text: 見本 SAMPLE, note: "${NOTE}" }\n`)), 'light', 'safe', true);
    const at = svg.indexOf('data-name="watermark"');
    assert.ok(at > 0);
    assert.ok(at > svg.indexOf('>部屋<'), '透かしは箱より後（上）に描く');
    assert.match(svg, /<g data-name="watermark"[^>]*transform="rotate\(-[\d.]+ /);
    assert.match(svg, />見本 SAMPLE<\/text>/);
    assert.ok(svg.includes(`>${NOTE}</text>`));
  });

  it('**紙を決めた図は、紙の真ん中を対角に沿って横切る**', async () => {
    const svg = render(await layout(doc('watermark: 見本 SAMPLE\n', 'paper: { size: A4, orient: landscape, margin: 0 }\n')), 'light', 'safe', true);
    const view = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg)!.slice(1).map(Number);
    const [, angle, cx, cy] = /data-name="watermark"[^>]*rotate\(([-\d.]+) ([\d.]+) ([\d.]+)\)/.exec(svg)!.map(Number);
    assert.ok(Math.abs(cx! - (view[0]! + view[2]! / 2)) < 1);
    assert.ok(Math.abs(cy! - (view[1]! + view[3]! / 2)) < 1);
    // A4 横の対角（210 / 297）
    assert.ok(Math.abs(angle! + Math.atan2(210, 297) * 180 / Math.PI) < 0.2);
  });

  it('**書かなければ出力は 1 字も変わらない**', async () => {
    const svg = render(await layout(doc('')), 'light', 'safe', true);
    assert.ok(!svg.includes('watermark'));
  });

  it('**読めなければ、また時点の 1 行が無ければ知らせる**', () => {
    const codes = (mark: string): string[] => validate(doc(mark)).map((f) => f.code).filter((c) => c.startsWith('watermark'));
    assert.deepEqual(codes('watermark: [見本]\n'), ['watermark-invalid']);
    assert.deepEqual(codes('watermark: 見本 SAMPLE\n'), ['watermark-note-missing']);
    assert.deepEqual(codes(`watermark: { text: 見本 SAMPLE, note: "${NOTE}" }\n`), []);
  });

  it('**公的な様式を写した見本には、「見本 SAMPLE」と時点の 1 行がある**（時点の 1 行は規則票から作る。`src/basis.ts`）', async () => {
    for (const name of ['418-履歴書', '421-婚姻届', '422-出生届', '425-米国IRSのW-9']) {
      const mark = (await layout(sampleText(name), new Map(), { today: '2026-12-23' })).watermark ?? null;
      assert.ok(mark !== null, `${name} に透かしが無い`);
      assert.equal(mark.text, '見本 SAMPLE', name);
      assert.match(mark.note ?? '', /\d{4}-\d{2}-\d{2} 時点/, `${name} の note に時点が無い`);
      assert.match(mark.note ?? '', /公式の様式ではありません/, name);
    }
  });
});

/** 見本の正本。 */
function sampleText(name: string): string {
  return readFileSync(new URL(`../examples/gallery/${name}.zumen.yaml`, import.meta.url), 'utf8');
}

/**
 * **透かしの 1 行は、紙の縁から 24px の内側に収まる**（2026-12-24）。
 * 1 行は対角から下へずらして置くので、長い 1 行は紙の角を越えていた（見本 465 は右の縁、466 は下の縁に触れていた）。
 * 置いてある見本の SVG を読み、1 行の外形の 4 隅を、回した向きで計算して確かめる。
 */
describe('透かしの 1 行と紙の縁', () => {
  it('**紙の縁から 24px より内側に収める**（収まるまで字を小さくする）', async () => {
    const { watermarkGeometry, WATERMARK_EDGE } = await import('../src/render.ts');
    const box = { x: 0, y: 0, w: 816, h: 1056 };
    const long = { text: '見本 SAMPLE', note: 'Copied from Form W-4 (2027) as of 2026-12-24. Not the official form: get it from irs.gov/FormW4 and a long tail to push it to the edge' };
    const g = watermarkGeometry(long, box);
    for (const [x, y] of g.noteCorners) {
      assert.ok(x >= WATERMARK_EDGE && x <= box.w - WATERMARK_EDGE && y >= WATERMARK_EDGE && y <= box.h - WATERMARK_EDGE, `${x},${y}`);
    }
  });

  it('**見本すべてで、透かしの 1 行が紙の縁から 24px より内側**', async () => {
    const { readdirSync } = await import('node:fs');
    const { labelWidth } = await import('../src/layout.ts');
    const dir = new URL('../examples/gallery/', import.meta.url);
    const out: string[] = [];
    let seen = 0;
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.svg') && !f.endsWith('-dark.svg'))) {
      const svg = readFileSync(new URL(name, dir), 'utf8');
      const g = /<g data-name="watermark"[^>]*transform="rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)">([\s\S]*?)<\/g>/.exec(svg);
      if (g === null) continue;
      const texts = [...g[4]!.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)];
      if (texts.length < 2) continue;
      const vb = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg)!;
      const [bx, by, bw, bh] = vb.slice(1).map(Number) as [number, number, number, number];
      const th = (Number(g[1]) * Math.PI) / 180;
      const [cx, cy] = [Number(g[2]), Number(g[3])];
      const t = texts[1]!;
      const [x, y, font] = [Number(t[1]), Number(t[2]), Number(t[3])];
      const body = t[4]!.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      const half = labelWidth(body, 100) / 100 * font / 2;
      seen += 1;
      for (const [du, dv] of [[-half, -font * 0.6], [half, -font * 0.6], [half, font * 0.6], [-half, font * 0.6]] as const) {
        const u = x - cx + du;
        const v = y - cy + dv;
        const px = cx + u * Math.cos(th) - v * Math.sin(th);
        const py = cy + u * Math.sin(th) + v * Math.cos(th);
        if (px < bx + 23.5 || px > bx + bw - 23.5 || py < by + 23.5 || py > by + bh - 23.5) out.push(`${name}: (${Math.round(px)}, ${Math.round(py)})`);
      }
    }
    assert.ok(seen >= 10, `透かしの 1 行がある見本は ${seen} 枚`);
    assert.deepEqual([...new Set(out.map((o) => o.split(':')[0]))], [], out.join('\n'));
  });
});

describe('透かしの 1 行が縁に入らないとき（検査）', () => {
  it('**下限の字まで小さくしても入らなければ、watermark-note-edge で知らせる。入れば言わない**', async () => {
    const { placedFindings } = await import('../src/cli.ts');
    const long = 'Copied from a very long form title that keeps going and going so that it cannot fit even at the smallest size, as of today. Not the official form';
    const tiny = `version: 1\nkind: placement\nwatermark: { text: 見本 SAMPLE, note: "${long}" }\nnodes:\n  - id: a\n    label: 部屋\n    at: { x: 0, y: 0 }\n    size: { w: 200, h: 120 }\n`;
    assert.ok((await placedFindings(tiny)).some((f) => f.code === 'watermark-note-edge'));
    const ok = tiny.replace(long, NOTE).replace('w: 200, h: 120', 'w: 900, h: 700');
    assert.ok(!(await placedFindings(ok)).some((f) => f.code === 'watermark-note-edge'));
  });
});
