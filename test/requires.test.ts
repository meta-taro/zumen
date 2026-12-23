/**
 * **明示すべき事項**（規則票の `requires` と、図の `basis.shows` ／ `basis.not_applicable`。`src/basis.ts`）。
 *
 * 2026-12-23。建築確認の配置図・各階平面図のように、**図に載っていなければならない事項の一覧**が法令で決まっている図面のため。
 * ここで確かめるのは 4 つ ——
 *
 * 1. 事項が図に無いと、検査が事項の名前（法令の言葉）を挙げて知らせる
 * 2. `shows` が指した要素が図に無ければ、それも知らせる
 * 3. 条件つきの事項だけを、理由を書いて外せる
 * 4. 自治体の上書きの票が、国の票に事項を足し、その事項が無いと知らせる
 *
 * **今日の日付はすべて渡す。**
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parse as yaml } from 'yaml';

import { basisDrawing, mergeRequires, resolveBasis, ruleBookOf, ruleOf, withoutExportDate } from '../src/basis.ts';
import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { validate } from '../src/validate.ts';

const TODAY = '2026-12-23';

const NATIONAL = `id: jp/test/haichi
version: 2024-04-01
title: テストの配置図
checked: 2026-12-23
review_by: 2027-03-01
sources:
  - { name: テストの省令, url: https://example.go.jp/a, retrieved: 2026-12-23, role: 法令 }
requires:
  - { key: scale_north, label: 縮尺及び方位 }
  - { key: boundary, label: 敷地境界線 }
  - { key: zochiku, label: 増築等に係る部分, applies: 増築等をしようとする場合 }
`;

const LOCAL = `id: jp/test-city/haichi
version: 2026-05-01
extends: jp/test/haichi
title: テスト市の配置図
checked: 2026-12-23
review_by: 2027-03-01
sources:
  - { name: テスト市の細則, url: https://example.lg.jp/b, retrieved: 2026-12-23, role: 運用 }
requires:
  - { key: roji, label: 敷地の路地状部分の長さ及び幅員, applies: 路地状部分のみで道路に接する敷地 }
  - { key: boundary, label: 敷地境界線（市の言い方） }
`;

const rules = () => ruleBookOf({ 'jp/test/haichi/2024-04-01.yaml': NATIONAL, 'jp/test-city/haichi/2026-05-01.yaml': LOCAL });

const NODES = `nodes:
  - id: lot
    label: 敷地
    at: { x: 0, y: 0 }
    size: { w: 400, h: 300 }
  - id: house
    label: 建物
    at: { x: 100, y: 100 }
    size: { w: 100, h: 80 }
`;

const doc = (basis: string): string => `version: 1\nkind: placement\nnorth: up\nscale: { mm: 50 }\n${basis}${NODES}`;
const run = (basis: string) => validate(doc(basis), { rules: rules(), today: TODAY });
const codes = (basis: string) => run(basis).map((f) => f.code);

describe('規則票の requires を読む', () => {
  it('**鍵・言葉・条件を読む**（条件の無い事項は applies が null）', () => {
    const r = ruleOf(yaml(NATIONAL));
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.table!.requires, [
      { key: 'scale_north', label: '縮尺及び方位', applies: null },
      { key: 'boundary', label: '敷地境界線', applies: null },
      { key: 'zochiku', label: '増築等に係る部分', applies: '増築等をしようとする場合' },
    ]);
  });

  it('**欠けた言葉・同じ鍵の 2 度書き・知らない鍵・形の違う鍵を、鍵の名前で返す**', () => {
    const bad = `${NATIONAL}  - { key: boundary, label: 2 度目 }\n  - { key: Bad Key, label: x }\n  - { key: x1 }\n  - { key: x2, label: y, when: z }\n`;
    assert.deepEqual(
      ruleOf(yaml(bad)).problems.map((p) => `${p.key}:${p.kind}`).sort(),
      ['requires[4].key:format', 'requires[5].key:format', 'requires[6].label:missing', 'requires[7].when:format'],
    );
  });

  it('**自分に重ねる票は形の誤り**（重ねる先が決まらない）', () => {
    assert.deepEqual(ruleOf(yaml(`${NATIONAL}extends: jp/test/haichi\n`)).problems, [{ key: 'extends', kind: 'format' }]);
  });
});

describe('明示すべき事項の検査（validate）', () => {
  const ALL = 'basis:\n  rule: jp/test/haichi\n  as_of: 2026-12-01\n  shows:\n    scale_north: [ $north, $scale ]\n    boundary: lot\n  not_applicable:\n    zochiku: 新築のため\n';

  it('**すべて載っていれば、何も言わない**', () => {
    assert.deepEqual(run(ALL), []);
  });

  it('**事項が無いと、法令の言葉で名前を挙げて error**', () => {
    const f = run('basis:\n  rule: jp/test/haichi\n  as_of: 2026-12-01\n  shows:\n    scale_north: $north\n');
    assert.deepEqual(f.map((x) => `${x.severity}:${x.code}`), ['error:basis-requires-missing', 'error:basis-requires-missing']);
    assert.match(f[0]!.message, /「敷地境界線」（boundary）が図にありません/);
    // 条件つきの事項は、条件も添えて言う
    assert.match(f[1]!.message, /「増築等に係る部分（増築等をしようとする場合）」/);
  });

  it('**shows が指した要素が図に無ければ error**（綴り違いの id・書いていない図の鍵）', () => {
    const f = run(ALL.replace('boundary: lot', 'boundary: lott').replace('[ $north, $scale ]', '[ $north, $grid ]'));
    assert.deepEqual(f.map((x) => x.code), ['basis-requires-missing', 'basis-requires-missing']);
    assert.match(f[0]!.message, /"\$grid" が、図にありません/);
    assert.match(f[1]!.message, /"lott" が、図にありません/);
  });

  it('**$ を付けた図の鍵は、$north・$scale・$grid だけ**（$title のように事項を描かない鍵は通さない）', () => {
    // 図に title を書いてあっても、$title は通さない
    const f = validate(doc(ALL.replace('[ $north, $scale ]', '[ $north, $title ]')).replace('kind: placement\n', 'kind: placement\ntitle: 配置図\n'), { rules: rules(), today: TODAY });
    assert.deepEqual(f.map((x) => x.code), ['basis-requires-missing']);
    assert.match(f[0]!.message, /"\$title" が、図にありません/);
  });

  it('**条件の無い事項は、not_applicable で外せない**', () => {
    const f = run(ALL.replace('    boundary: lot\n', '').replace('zochiku: 新築のため', 'zochiku: 新築のため\n    boundary: 描かないので'));
    assert.deepEqual(f.map((x) => x.code), ['basis-not-applicable-unconditional']);
    assert.match(f[0]!.message, /「敷地境界線」（boundary）は、条件の無い/);
  });

  it('**理由の無い not_applicable と、読めない shows は error**（黙って捨てない）', () => {
    assert.deepEqual(codes(ALL.replace('zochiku: 新築のため', 'zochiku: ""')), ['basis-not-applicable-invalid', 'basis-requires-missing']);
    assert.deepEqual(codes(ALL.replace('boundary: lot', 'boundary: { id: lot }')), ['basis-shows-invalid', 'basis-requires-missing']);
  });

  it('**規則票に無い鍵は warning（綴り違い）、両方書いた鍵も warning**', () => {
    const f = run(ALL.replace('boundary: lot', 'boundary: lot\n    bundary: lot').replace('zochiku: 新築のため', 'zochiku: 新築のため\n    boundary: x'));
    assert.deepEqual(f.map((x) => `${x.severity}:${x.code}`).sort(), ['warning:basis-shows-conflict', 'warning:basis-shows-key-unknown']);
  });

  it('**requires の無い票を指す図は、これまでどおり何も言わない**', () => {
    const book = ruleBookOf({ 'jp/test/haichi/2024-04-01.yaml': NATIONAL.replace(/requires:[\s\S]*$/, '') });
    assert.deepEqual(validate(doc('basis:\n  rule: jp/test/haichi\n  as_of: 2026-12-01\n'), { rules: book, today: TODAY }), []);
  });

  it('**描くのは止めない**（事項が欠けた下書きも描ける。basis が解けない図だけを止める）', () => {
    const raw = yaml(doc('basis:\n  rule: jp/test/haichi\n  as_of: 2026-12-01\n')) as Record<string, unknown>;
    assert.ok(basisDrawing(raw, { rules: rules(), today: TODAY }).basis !== null);
  });
});

describe('上書きの票（自治体の運用を国の票に重ねる）', () => {
  it('**同じ鍵は上書きの票が勝ち、無い鍵は後ろに足す**（国の票の並びは変えない）', () => {
    const merged = mergeRequires(ruleOf(yaml(NATIONAL)).table!.requires, ruleOf(yaml(LOCAL)).table!.requires);
    assert.deepEqual(merged.map((r) => `${r.key}:${r.label}`), [
      'scale_north:縮尺及び方位',
      'boundary:敷地境界線（市の言い方）',
      'zochiku:増築等に係る部分',
      'roji:敷地の路地状部分の長さ及び幅員',
    ]);
  });

  it('**上書きの票を指した図は、国の事項と市の事項の両方で照らす**', () => {
    const LOCAL_BASIS = 'basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n  shows:\n    scale_north: [ $north, $scale ]\n    boundary: lot\n  not_applicable:\n    zochiku: 新築のため\n';
    const f = run(LOCAL_BASIS);
    assert.deepEqual(f.map((x) => x.code), ['basis-requires-missing']);
    assert.match(f[0]!.message, /「敷地の路地状部分の長さ及び幅員（路地状部分のみで道路に接する敷地）」（roji）/);
    assert.match(f[0]!.message, /規則票 "jp\/test-city\/haichi"/);
    assert.deepEqual(run(LOCAL_BASIS.replace('boundary: lot', 'boundary: lot\n    roji: house')), []);
  });

  it('**国の票から来た事項が無いときは、国の票を名指しする**（市の票の id で言わない）', () => {
    const f = run('basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n  shows:\n    boundary: lot\n    roji: house\n  not_applicable:\n    zochiku: 新築のため\n');
    assert.deepEqual(f.map((x) => x.code), ['basis-requires-missing']);
    assert.match(f[0]!.message, /「縮尺及び方位」（scale_north）.*規則票 "jp\/test\/haichi"/);
  });

  it('**下端の 1 行に、重ねる先の票の id と版も出す**', async () => {
    const svg = render(await layout(doc('basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n'), new Map(), { rules: rules(), today: TODAY }), 'light', 'safe', true);
    assert.match(svg, /規則 jp\/test-city\/haichi・2026-05-01 の版（2026-12-23 照合）を、jp\/test\/haichi・2024-04-01 の版に重ねて描画／書き出し 2026-12-23</);
    // 書き出した日を伏せる比べ方（pnpm gallery:check）も、重ねた 1 行で効く
    assert.match(withoutExportDate(svg), /書き出し YYYY-MM-DD</);
  });

  it('**英語の票では、下端の 1 行が「stacked on」で重ねる先を言う**', async () => {
    const en = (t: string) => t.replace('title: テストの配置図', 'title: Test site plan').replace('title: テスト市の配置図', 'title: Test city site plan');
    const book = ruleBookOf({ 'jp/test/haichi/2024-04-01.yaml': en(NATIONAL), 'jp/test-city/haichi/2026-05-01.yaml': en(LOCAL) });
    const svg = render(await layout(doc('basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n'), new Map(), { rules: book, today: TODAY }), 'light', 'safe', true);
    assert.match(svg, />Drawn under rule jp\/test-city\/haichi, version 2026-05-01 \(checked 2026-12-23\), stacked on jp\/test\/haichi, version 2024-04-01; exported 2026-12-23</);
    assert.match(withoutExportDate(svg), /exported YYYY-MM-DD</);
  });

  it('**上書きの票に但し書きが無ければ、国の票の但し書きを透かしの 1 行に使う**', () => {
    const book = ruleBookOf({
      'jp/test/haichi/2024-04-01.yaml': `${NATIONAL}watermark: 見本 SAMPLE\ndisclaimer: 国の但し書き\n`,
      'jp/test-city/haichi/2026-05-01.yaml': LOCAL,
    });
    const raw = yaml(doc('basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n')) as Record<string, unknown>;
    assert.match(basisDrawing(raw, { rules: book, today: TODAY }).watermark!.note!, /国の但し書き$/);
  });

  it('**国の票の版は、同じ as_of で選ぶ**（as_of の日に国の票が施行されていなければ、描かずに止める）', () => {
    const book = ruleBookOf({ 'jp/test/haichi/2027-01-01.yaml': NATIONAL.replace('2024-04-01', '2027-01-01'), 'jp/test-city/haichi/2026-05-01.yaml': LOCAL });
    const r = resolveBasis({ rule: 'jp/test-city/haichi', asOf: '2026-12-01' }, book, TODAY);
    assert.equal(r.ok, false);
    assert.ok(!r.ok && r.code === 'basis-not-in-force' && r.rule === 'jp/test/haichi');
  });

  it('**重ねる先が無い票は、無い票として止める**', () => {
    const r = resolveBasis({ rule: 'jp/test-city/haichi', asOf: '2026-12-01' }, ruleBookOf({ 'jp/test-city/haichi/2026-05-01.yaml': LOCAL }), TODAY);
    assert.ok(!r.ok && r.code === 'basis-rule-unknown' && r.rule === 'jp/test/haichi');
  });

  it('**国の票が古くなれば、国の票の名前で帯の理由が出る**', () => {
    const book = ruleBookOf({ 'jp/test/haichi/2024-04-01.yaml': NATIONAL.replace('review_by: 2027-03-01', 'review_by: 2026-12-01'), 'jp/test-city/haichi/2026-05-01.yaml': LOCAL });
    const r = resolveBasis({ rule: 'jp/test-city/haichi', asOf: '2026-12-01' }, book, TODAY);
    assert.ok(r.ok);
    assert.deepEqual(r.expired, [{ code: 'basis-stale', date: '2026-12-01', rule: 'jp/test/haichi' }]);
  });

  it('**出典は国の票から順に、市の票まで描く**', () => {
    const raw = yaml(doc('basis:\n  rule: jp/test-city/haichi\n  as_of: 2026-12-01\n')) as Record<string, unknown>;
    assert.deepEqual(basisDrawing(raw, { rules: rules(), today: TODAY }).sources.map((s) => s.name), ['テストの省令', 'テスト市の細則']);
  });
});
