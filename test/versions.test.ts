/**
 * **規則票の版ごとに、描く要素を切り替える**（要素の `in_versions`。`src/versions.ts`）。
 *
 * 2026-12-24。離婚届の旧様式と新様式のように、**同じ文書の版で欄が違う**図のため。
 * `basis.as_of` で選んだ版に、要素が書いた `in_versions` が入っていなければ、その要素を描かない。
 * `in_versions` の無い要素は、どの版でも描く。ここで確かめるのは ——
 *
 * 1. 選んだ版の要素だけが SVG に出る（節・線・辺。辺は端の節が描かれなければ描かない）
 * 2. 鍵を書いていない図は、字 1 つ変わらない
 * 3. 隠した要素への人の手直し（`pins`）は正本に残り、版を戻すと効く
 * 4. 検査：無い版・書き方の違い・`basis` の無い図・隠れた要素を指す `basis.shows`
 *
 * **今日の日付はすべて渡す。**
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ruleBookOf } from '../src/basis.ts';
import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { toMermaid } from '../src/mermaid.ts';
import { validate } from '../src/validate.ts';
import { selectVersion } from '../src/versions.ts';
import { expandParts } from '../src/parts.ts';
import { parse as parseYaml } from 'yaml';

const TODAY = '2026-12-23';

const table = (version: string, supersedes = '') => `id: jp/test/todoke
version: ${version}
${supersedes === '' ? '' : `supersedes: ${supersedes}\n`}title: テストの届書
checked: 2026-12-23
review_by: 2027-03-01
sources:
  - { name: テストの省令, url: https://example.go.jp/a, retrieved: 2026-12-23, role: 様式 }
`;

const rules = () =>
  ruleBookOf({
    'jp/test/todoke/2025-05-26.yaml': table('2025-05-26'),
    'jp/test/todoke/2026-04-01.yaml': table('2026-04-01', '2025-05-26'),
  });

const BODY = `nodes:
  - id: common
    label: どの版にもある欄
    at: { x: 0, y: 0 }
    size: { w: 200, h: 40 }
  - id: old-only
    label: 前の版だけの欄
    in_versions: [2025-05-26]
    at: { x: 0, y: 60 }
    size: { w: 200, h: 40 }
  - id: new-only
    label: 新しい版だけの欄
    in_versions: [2026-04-01]
    at: { x: 0, y: 120 }
    size: { w: 200, h: 40 }
edges:
  - { from: common, to: new-only, label: 新しい版の線 }
paths:
  - id: old-rule
    points: [ [ 0, 200 ], [ 200, 200 ] ]
    in_versions: [ 2025-05-26 ]
`;

const doc = (asOf: string, extra = ''): string =>
  `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: ${asOf}\n${BODY}${extra}`;

const svgOf = async (text: string): Promise<string> =>
  render(await layout(text, new Map(), { rules: rules(), today: TODAY }), 'light', 'safe', true);

const run = (text: string) => validate(text, { rules: rules(), today: TODAY });
const codes = (text: string) => run(text).map((f) => f.code);

describe('版で描く要素を選ぶ（selectVersion）', () => {
  it('**as_of が前の版の日なら、前の版の要素とどの版にもある要素だけを残す**', () => {
    const out = selectVersion(doc('2026-03-01'), { rules: rules(), today: TODAY });
    assert.match(out, /id: common/);
    assert.match(out, /id: old-only/);
    assert.match(out, /id: old-rule/);
    assert.doesNotMatch(out, /id: new-only/);
    // 端の節を描かない辺は、辺も描かない
    assert.doesNotMatch(out, /新しい版の線/);
  });

  it('**残した要素からは in_versions を外す**（描く側は鍵を知らなくてよい）', () => {
    assert.doesNotMatch(selectVersion(doc('2026-05-01'), { rules: rules(), today: TODAY }), /in_versions/);
  });

  it('**鍵を書いていない図は、字 1 つ変えない**', () => {
    const plain = 'version: 1\nkind: placement\nnodes:\n  - id: a\n    at: { x: 0, y: 0 }\n';
    assert.equal(selectVersion(plain, { rules: rules(), today: TODAY }), plain);
  });

  it('**basis の無い図では、鍵を書いた要素も描く**（検査が知らせる。黙って消さない）', () => {
    const text = `version: 1\nkind: placement\n${BODY}`;
    const out = selectVersion(text, { rules: rules(), today: TODAY });
    assert.match(out, /id: old-only/);
    assert.match(out, /id: new-only/);
  });
});

describe('書き出した SVG が版で変わる', () => {
  it('**2026-03-01 は前の版の欄と線、2026-05-01 は新しい版の欄と辺を描く**', async () => {
    const before = await svgOf(doc('2026-03-01'));
    const after = await svgOf(doc('2026-05-01'));
    assert.match(before, />前の版だけの欄</);
    assert.doesNotMatch(before, />新しい版だけの欄</);
    assert.doesNotMatch(before, /新しい版の線/);
    assert.match(after, />新しい版だけの欄</);
    assert.doesNotMatch(after, />前の版だけの欄</);
    assert.match(after, /新しい版の線/);
    // どの版にもある欄は、どちらにも
    assert.match(before, />どの版にもある欄</);
    assert.match(after, />どの版にもある欄</);
    // 前の版だけの線（paths）は、前の版にだけ
    assert.match(before, /data-edge="old-rule"/);
    assert.doesNotMatch(after, /data-edge="old-rule"/);
  });

  it('**隠れた要素への人の手直しは正本に残り、版を戻すと効く**（迷子にもしない）', async () => {
    const pins = 'pins:\n  old-only:\n    label: 人が直した前の版の欄\n';
    const after = doc('2026-05-01', pins);
    assert.doesNotMatch(await svgOf(after), /人が直した前の版の欄/);
    assert.ok(!codes(after).some((c) => c.startsWith('pin')), JSON.stringify(run(after)));
    assert.match(await svgOf(doc('2026-03-01', pins)), />人が直した前の版の欄</);
  });
});

describe('版ごとに値だけを変える（per_version）', () => {
  const MOVE = `nodes:
  - id: kid
    label: 子の欄
    at: { x: 0, y: 0 }
    size: { w: 200, h: 40 }
    per_version:
      2025-05-26: { at: { x: 0, y: 300 }, label: 前の版の子の欄 }
`;
  const moved = (asOf: string, extra = '') => `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: ${asOf}\n${MOVE}${extra}`;

  it('**選んだ版の値で上書きして描く。ほかの版では元の値**（per_version は写しから外す）', async () => {
    const before = selectVersion(moved('2026-03-01'), { rules: rules(), today: TODAY });
    assert.match(before, /y: 300/);
    assert.match(before, /前の版の子の欄/);
    assert.doesNotMatch(before, /per_version/);
    const after = selectVersion(moved('2026-05-01'), { rules: rules(), today: TODAY });
    assert.doesNotMatch(after, /y: 300/);
    assert.doesNotMatch(after, /per_version/);
    assert.match(await svgOf(moved('2026-03-01')), />前の版の子の欄</);
    assert.match(await svgOf(moved('2026-05-01')), />子の欄</);
  });

  it('**1 つの要素なので、人の手直しは版をまたいで残る**（人が直した字が、どちらの版でも勝つ）', async () => {
    const pins = 'pins:\n  kid:\n    label: 人が直した子の欄\n';
    assert.match(await svgOf(moved('2026-03-01', pins)), />人が直した子の欄</);
    assert.match(await svgOf(moved('2026-05-01', pins)), />人が直した子の欄</);
    assert.ok(!codes(moved('2026-03-01', pins)).some((c) => c.startsWith('pin')));
  });

  it('**票に無い版は per-version-unknown、読めない形は per-version-invalid（どちらも error）**', () => {
    assert.ok(codes(moved('2026-05-01').replace('2025-05-26: {', '2025-05-27: {')).includes('per-version-unknown'));
    for (const bad of ['per_version: 3', 'per_version:\n      2025-05-26: 3', 'per_version:\n      2025-05-26: { id: other }', 'per_version:\n      前の版: { at: { x: 0, y: 1 } }']) {
      const text = moved('2026-05-01').replace(/per_version:\n      2025-05-26: \{ at: \{ x: 0, y: 300 \}, label: 前の版の子の欄 \}/, bad);
      assert.ok(codes(text).includes('per-version-invalid'), `${bad}: ${JSON.stringify(run(text))}`);
    }
    assert.deepEqual(codes(moved('2026-05-01')).filter((c) => c.startsWith('per-version') || c.startsWith('in-versions')), []);
  });

  it('**basis の無い図に書くと in-versions-without-basis（warning）**', () => {
    assert.ok(codes(`version: 1\nkind: placement\n${MOVE}`).includes('in-versions-without-basis'));
  });

  it('**ほかの要素を指す鍵（from ・ to ・ group）は上書きできない**（per-version-invalid。描くときに壊れないように）', async () => {
    const edge = `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: 2026-03-01
nodes:
  - { id: a, at: { x: 0, y: 0 } }
  - { id: b, at: { x: 200, y: 0 } }
  - { id: c, in_versions: [ 2026-04-01 ], at: { x: 400, y: 0 } }
groups:
  - { id: box, in_versions: [ 2026-04-01 ] }
edges:
  - from: a
    to: b
    per_version:
      2025-05-26: { to: c }
`;
    assert.ok(codes(edge).includes('per-version-invalid'), JSON.stringify(run(edge)));
    // 上書きは効かないので、描いても例外にならない
    await svgOf(edge);
    const grouped = edge.replace('per_version:\n      2025-05-26: { to: c }', 'label: x').replace("  - { id: b, at: { x: 200, y: 0 } }", "  - id: b\n    at: { x: 200, y: 0 }\n    per_version:\n      2025-05-26: { group: box }");
    assert.ok(codes(grouped).includes('per-version-invalid'), JSON.stringify(run(grouped)));
    assert.match(await svgOf(grouped), /data-node="b"/);
  });

  it('**per-version-invalid の文は、理由ごとに分ける**（指す鍵・名前の鍵・ぶつかる版・形）', () => {
    const say = (text: string) => run(text).find((f) => f.code === 'per-version-invalid')?.message ?? '';
    const base = moved('2026-05-01');
    const one = (over: string) => base.replace('{ at: { x: 0, y: 300 }, label: 前の版の子の欄 }', over);
    assert.match(say(one('{ group: box }')), /ほかの要素を指す鍵/);
    assert.match(say(one('{ group: box }')), /"group"/);
    assert.match(say(one('{ id: other }')), /id ・ in_versions ・ per_version は版で替えられません/);
    assert.doesNotMatch(say(one('{ id: other }')), /ほかの要素を指す鍵/);
    assert.match(say(base.replace('    per_version:\n      2025-05-26: { at: { x: 0, y: 300 }, label: 前の版の子の欄 }', '    per_version:\n      2025-05-26: { at: { x: 0, y: 300 } }\n      "2025-05-26 ": { at: { x: 0, y: 400 } }')), /空白を削ると同じ版 "2025-05-26"/);
    assert.match(say(base.replace('    per_version:\n      2025-05-26: { at: { x: 0, y: 300 }, label: 前の版の子の欄 }', '    per_version: 3')), /の写像で書いてください/);
  });

  it('**部品（parts）の中の per_version でも、検査が再帰せずに終わり、写しも検査する**', async () => {
    const text = `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: 2026-05-01
parts:
  p:
    nodes:
      - id: body
        label: A
        at: { x: 0, y: 0 }
        per_version:
          2025-05-26: { label: B, at: bad }
place:
  - { part: p, as: L1, at: { x: 100, y: 100 } }
nodes:
  - { id: room, label: 部屋, at: { x: 0, y: 0 }, size: { w: 400, h: 300 } }
`;
    const found = run(text);
    assert.ok(found.some((f) => f.code === 'node-at-invalid' && /版 2025-05-26 の写し/.test(f.message)), JSON.stringify(found));
    assert.match(await svgOf(text.replace('as_of: 2026-05-01', 'as_of: 2026-03-01').replace(', at: bad', '')), />B</);
  });

  it('**空白を削ると同じ版になる鍵が 2 つあれば per-version-invalid**', () => {
    const text = moved('2026-05-01').replace('    per_version:\n      2025-05-26: { at: { x: 0, y: 300 }, label: 前の版の子の欄 }', '    per_version:\n      2025-05-26: { at: { x: 0, y: 300 } }\n      "2025-05-26 ": { at: { x: 0, y: 400 } }');
    assert.ok(codes(text).includes('per-version-invalid'), JSON.stringify(run(text)));
  });

  it('**選ばれていない版の写しも検査する**（上書きした at の形・appearance を、版を添えて言う）', () => {
    const bad = moved('2026-05-01').replace('{ at: { x: 0, y: 300 }, label: 前の版の子の欄 }', '{ at: bad, label: 前の版の子の欄 }');
    const f = run(bad).find((x) => x.code === 'node-at-invalid');
    assert.ok(f !== undefined, JSON.stringify(run(bad)));
    assert.match(f.message, /版 2025-05-26 の写し/);
    const look = moved('2026-05-01').replace('label: 前の版の子の欄 }', 'label: 前の版の子の欄, appearance: primary }');
    assert.ok(run(look).filter((x) => x.code === 'appearance-in-nodes').some((x) => /版 2025-05-26/.test(x.message)), JSON.stringify(run(look)));
  });

  it('**2 つの版の写しで同じ指摘が出たら、どちらの版にも言う**', () => {
    const text = moved('2026-05-01').replace('2025-05-26: { at: { x: 0, y: 300 }, label: 前の版の子の欄 }', '2025-05-26: { at: bad }\n      2026-04-01: { at: bad }');
    const f = run(text).filter((x) => x.code === 'node-at-invalid').map((x) => x.message);
    assert.ok(f.some((x) => /版 2025-05-26/.test(x)) && f.some((x) => /版 2026-04-01/.test(x)), JSON.stringify(f));
  });

  it('**要素に無い鍵の上書きは per-version-key-unknown（綴り違い）**', () => {
    const text = moved('2026-05-01').replace('label: 前の版の子の欄 }', 'lable: 前の版の子の欄 }');
    assert.ok(codes(text).includes('per-version-key-unknown'), JSON.stringify(run(text)));
  });

  it('**in_versions の外の版の上書きは per-version-outside-in-versions（効かない）**', () => {
    const text = moved('2026-05-01').replace('    size: { w: 200, h: 40 }\n    per_version', '    size: { w: 200, h: 40 }\n    in_versions: [ 2026-04-01 ]\n    per_version');
    assert.ok(codes(text).includes('per-version-outside-in-versions'), JSON.stringify(run(text)));
  });

  it('**人が直した大きさ・字・体裁が per_version に勝つときも per-version-pinned で、何が勝つかを言う**', () => {
    const text = `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: 2026-03-01
nodes:
  - { id: mv, label: 新, at: { x: 10, y: 50 }, size: { w: 60, h: 20 }, per_version: { 2025-05-26: { label: 旧, size: { w: 100, h: 40 } } } }
pins:
  mv: { label: 人が直した, size: { w: 80, h: 30 } }
`;
    const f = run(text).filter((x) => x.code === 'per-version-pinned');
    assert.equal(f.length, 2, JSON.stringify(run(text)));
    assert.ok(f.some((x) => /大きさ/.test(x.message)));
    assert.ok(f.some((x) => /字/.test(x.message)));
  });

  it('**人が位置を直した要素の位置を上書きすると per-version-pinned**（人の位置がどの版でも勝つ）', () => {
    const pins = 'pins:\n  kid:\n    position: { x: 10, y: 10 }\n';
    assert.ok(codes(moved('2026-05-01', pins)).includes('per-version-pinned'));
    // 上書きしていないもの（体裁）の手直しでは言わない
    assert.ok(!codes(moved('2026-05-01', 'pins:\n  kid:\n    appearance: primary\n')).includes('per-version-pinned'));
  });
});

describe('部品（parts）の中の per_version', () => {
  const PARTS = (asOf: string, extra = '') => `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: ${asOf}
parts:
  p:
    nodes:
      - { id: body, label: A, at: { x: 0, y: 0 }, size: { w: 40, h: 20 }, per_version: { 2025-05-26: { at: { x: 10, y: 10 } } } }
    paths:
      - { id: ln, points: [ [ 0, 0 ], [ 40, 0 ] ], per_version: { 2025-05-26: { points: [ [ 0, 30 ], [ 40, 30 ] ] } } }
place:
  - { part: p, as: L1, at: { x: 100, y: 100 } }
  - { part: p, as: L2, at: { x: 200, y: 100 }, rotate: 90${extra} }
nodes:
  - { id: room, label: 部屋, at: { x: 0, y: 0 }, size: { w: 400, h: 300 } }
`;
  const picked = (asOf: string, extra = '') => {
    const doc = parseYaml(selectVersion(expandParts(PARTS(asOf, extra)), { rules: rules(), today: TODAY })) as {
      nodes: { id: string; at: { x: number; y: number }; size: { w: number; h: number }; label?: string }[];
      paths: { id: string; points: number[][] }[];
    };
    return { node: (id: string) => doc.nodes.find((n) => n.id === id)!, path: (id: string) => doc.paths.find((q) => q.id === id)! };
  };

  it('**上書きした at ・ points も、置いた所へ動かす**（L1 は原点 (100, 100)）', () => {
    const r = picked('2026-03-01');
    assert.deepEqual(r.node('L1.body').at, { x: 110, y: 110 });
    assert.deepEqual(r.path('L1.ln').points, [ [ 100, 130 ], [ 140, 130 ] ]);
  });

  it('**上書きした at ・ points も、本体と同じく回す**（L2 は 90 度。大きさも入れ替わる）', () => {
    const r = picked('2026-03-01');
    assert.deepEqual(r.node('L2.body').at, { x: 170, y: 110 });
    assert.deepEqual(r.node('L2.body').size, { w: 20, h: 40 });
    assert.deepEqual(r.path('L2.ln').points, [ [ 170, 100 ], [ 170, 140 ] ]);
  });

  it('**上書きの無い版では、本体を置いた所に描く**', () => {
    const r = picked('2026-05-01');
    assert.deepEqual(r.node('L1.body').at, { x: 100, y: 100 });
    assert.deepEqual(r.path('L2.ln').points, [ [ 200, 100 ], [ 200, 140 ] ]);
  });

  it('**大きさだけを上書きしたとき、回さなければ at を足さない**（位置の手直しに誤って warning を出さない）', () => {
    const text = PARTS('2026-03-01').replace('per_version: { 2025-05-26: { at: { x: 10, y: 10 } } }', 'per_version: { 2025-05-26: { size: { w: 80, h: 10 } } }');
    const doc = parseYaml(expandParts(text)) as { nodes: { id: string; per_version?: Record<string, Record<string, unknown>> }[] };
    assert.deepEqual(Object.keys(doc.nodes.find((n) => n.id === 'L1.body')!.per_version!['2025-05-26']!), ['size']);
    // 90 度回すと、大きさで左上の角が変わるので at も足す
    assert.deepEqual(Object.keys(doc.nodes.find((n) => n.id === 'L2.body')!.per_version!['2025-05-26']!).sort(), ['at', 'size']);
    const pinned = codes(`${text}pins:\n  L1.body: { position: { x: 111, y: 111 } }\n`);
    assert.ok(!pinned.includes('per-version-pinned'), JSON.stringify(pinned));
  });

  it('**set の per_version に null を書くと、その上書きを消す**（ふつうの set と同じ）', () => {
    const extra = ', set: { body: { per_version: { 2025-05-26: { at: null } } } }';
    const doc = parseYaml(expandParts(PARTS('2026-03-01', extra))) as { nodes: { id: string; per_version?: Record<string, Record<string, unknown>> }[] };
    assert.equal(doc.nodes.find((n) => n.id === 'L2.body')!.per_version, undefined);
    assert.ok(!codes(PARTS('2026-03-01', extra)).some((c) => c.startsWith('per-version') || c === 'place-set-key-fixed'), JSON.stringify(run(PARTS('2026-03-01', extra))));
    assert.deepEqual(picked('2026-03-01', extra).node('L2.body').at, { x: 180, y: 100 });
  });

  it('**set の per_version で形の鍵を変えられない**（place-set-key-fixed。形でない鍵は、その版だけ効く）', () => {
    const extra = ', set: { body: { per_version: { 2025-05-26: { at: { x: 900, y: 0 }, size: { w: 90, h: 90 }, label: B } } } }';
    const f = run(PARTS('2026-03-01', extra)).filter((x) => x.code === 'place-set-key-fixed');
    assert.equal(f.length, 2, JSON.stringify(run(PARTS('2026-03-01', extra))));
    assert.ok(f.some((x) => /per_version\.2025-05-26\.at/.test(x.message)));
    const r = picked('2026-03-01', extra);
    assert.deepEqual(r.node('L2.body').at, { x: 170, y: 110 });
    assert.deepEqual(r.node('L2.body').size, { w: 20, h: 40 });
    assert.equal(r.node('L2.body').label, 'B');
    assert.equal(picked('2026-05-01', extra).node('L2.body').label, 'A');
  });
});

describe('Mermaid の書き出し', () => {
  it('**Mermaid にも、選んだ版の要素だけを出す**（リポジトリの離婚届の票で）', () => {
    const text = (asOf: string) =>
      `version: 1\nbasis:\n  rule: jp/koseki/rikon\n  as_of: ${asOf}\nnodes:\n  - id: both\n  - id: oldkid\n    in_versions: [2025-05-26]\n`;
    assert.match(toMermaid(text('2026-03-01')), /oldkid/);
    assert.doesNotMatch(toMermaid(text('2026-05-01')), /oldkid/);
    assert.match(toMermaid(text('2026-05-01')), /both/);
  });

  it('**渡した票と今日の日付で版を選ぶ**（既定の票を使わない）', () => {
    const text = (asOf: string) => `version: 1\nbasis:\n  rule: jp/test/todoke\n  as_of: ${asOf}\nnodes:\n  - id: both\n  - id: oldkid\n    in_versions: [ 2025-05-26 ]\n`;
    assert.match(toMermaid(text('2026-03-01'), { rules: rules(), today: TODAY }), /oldkid/);
    assert.doesNotMatch(toMermaid(text('2026-05-01'), { rules: rules(), today: TODAY }), /oldkid/);
  });
});

describe('検査（validate）', () => {
  it('**正しく書けば何も言わない**', () => {
    assert.deepEqual(
      run(doc('2026-05-01')).filter((f) => f.code.startsWith('in-versions')),
      [],
    );
  });

  it('**票に無い版を書くと in-versions-unknown（error）で、ある版を並べる**', () => {
    const text = doc('2026-05-01').replace('in_versions: [2026-04-01]', 'in_versions: [2026-04-10]');
    const f = run(text).find((x) => x.code === 'in-versions-unknown');
    assert.ok(f !== undefined, JSON.stringify(run(text)));
    assert.equal(f.severity, 'error');
    assert.match(f.message, /2026-04-10/);
    assert.match(f.message, /2025-05-26/);
    assert.match(f.message, /2026-04-01/);
    assert.match(f.message, /new-only/);
    assert.equal(typeof f.line, 'number');
  });

  it('**一覧でない・空・日付でない値は in-versions-invalid（error）**', () => {
    for (const bad of ['in_versions: 2026-04-01', 'in_versions: []', 'in_versions: [新しい版]']) {
      const text = doc('2026-05-01').replace('in_versions: [2026-04-01]', bad);
      assert.ok(codes(text).includes('in-versions-invalid'), `${bad}: ${JSON.stringify(run(text))}`);
    }
  });

  it('**basis の無い図に書くと in-versions-without-basis（warning）**', () => {
    const f = run(`version: 1\nkind: placement\n${BODY}`).filter((x) => x.code === 'in-versions-without-basis');
    assert.equal(f.length, 3, JSON.stringify(f));
    assert.ok(f.every((x) => x.severity === 'warning'));
  });

  it('**群に入れた節の版が、群の版の外にあれば in-versions-outside-group（warning）**（群を描かない版では、節も描かない）', () => {
    const grouped = (nodeVersions: string) => `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: 2026-05-01
groups:
  - id: box
    in_versions: [ 2026-04-01 ]
nodes:
  - id: inside
    group: box
${nodeVersions}    at: { x: 0, y: 0 }
`;
    const f = run(grouped('    in_versions: [ 2025-05-26, 2026-04-01 ]\n')).filter((x) => x.code === 'in-versions-outside-group');
    assert.equal(f.length, 1, JSON.stringify(run(grouped('    in_versions: [ 2025-05-26, 2026-04-01 ]\n'))));
    assert.equal(f[0]!.severity, 'warning');
    assert.match(f[0]!.message, /inside/);
    assert.match(f[0]!.message, /2025-05-26/);
    assert.ok(!codes(grouped('    in_versions: [ 2026-04-01 ]\n')).includes('in-versions-outside-group'));
    assert.ok(!codes(grouped('')).includes('in-versions-outside-group'));
  });

  it('**寸法に書いても dim-key-ignored にしない**', () => {
    const dims = 'dims:\n  - { id: d1, from: [ 0, 0 ], to: [ 100, 0 ], in_versions: [ 2025-05-26 ] }\n';
    const c = codes(doc('2026-05-01', dims));
    assert.ok(!c.includes('dim-key-ignored'), JSON.stringify(c));
  });

  it('**basis.shows が、選んだ版で描かない要素を指すと、描いていないものとして知らせる**', () => {
    const NEED = `id: jp/test/need
version: 2025-05-26
title: テストの図面
checked: 2026-12-23
review_by: 2027-03-01
sources:
  - { name: テストの省令, url: https://example.go.jp/a, retrieved: 2026-12-23, role: 法令 }
requires:
  - { key: kid, label: 子の欄 }
`;
    const NEW = NEED.replace('version: 2025-05-26', 'version: 2026-04-01\nsupersedes: 2025-05-26');
    const book = ruleBookOf({ 'jp/test/need/2025-05-26.yaml': NEED, 'jp/test/need/2026-04-01.yaml': NEW });
    const text = (asOf: string) =>
      `version: 1\nkind: placement\nbasis:\n  rule: jp/test/need\n  as_of: ${asOf}\n  shows: { kid: new-only }\n${BODY}`;
    const req = (asOf: string) => validate(text(asOf), { rules: book, today: TODAY }).filter((f) => f.code === 'basis-requires-missing');
    assert.equal(req('2026-05-01').length, 0);
    assert.equal(req('2026-03-01').length, 1);
    assert.match(req('2026-03-01')[0]!.message, /new-only/);
  });
});
