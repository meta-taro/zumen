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

describe('Mermaid の書き出し', () => {
  it('**Mermaid にも、選んだ版の要素だけを出す**（リポジトリの離婚届の票で）', () => {
    const text = (asOf: string) =>
      `version: 1\nbasis:\n  rule: jp/koseki/rikon\n  as_of: ${asOf}\nnodes:\n  - id: both\n  - id: oldkid\n    in_versions: [2025-05-26]\n`;
    assert.match(toMermaid(text('2026-03-01')), /oldkid/);
    assert.doesNotMatch(toMermaid(text('2026-05-01')), /oldkid/);
    assert.match(toMermaid(text('2026-05-01')), /both/);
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
