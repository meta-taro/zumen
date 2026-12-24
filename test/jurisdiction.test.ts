/**
 * **規則票の国と法域**（`jurisdiction`。`src/basis.ts`）。2026-12-24。
 *
 * 米国では、同じ国の中に連邦の決まり（IRS の様式・OSHA の規則）と州の決まりが重なる。
 * 票が「どの国の、どの段の決まりか」を持てないと、州の運用を重ねる票を書いたときに、どちらの決まりで描いたかが図から分からない。
 *
 * 確かめるのは 3 つ ——
 *
 * 1. 国は票の id の先頭と同じでなければならない（`us/…` の票に `JP` と書かない）
 * 2. 段が国の下（州・都道府県・市区町村）なら区分（ISO 3166-2）が要り、国・連邦の段には書けない
 * 3. 連邦・州・市区町村の票は、下端の 1 行の規則の名前に法域を添える（国の段の票には添えない）
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parse as yaml } from 'yaml';

import { defaultRuleBook, resolveBasis, ruleBookOf, ruleOf } from '../src/basis.ts';
import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';

const table = (id: string, jurisdiction: string, extra = ''): string =>
  [
    `id: ${id}`,
    'version: 2026-01',
    'title: Form T',
    'checked: 2026-12-20',
    'review_by: 2027-06-01',
    `jurisdiction: ${jurisdiction}`,
    'sources:',
    '  - { name: Test source, url: https://example.gov/t.pdf, retrieved: 2026-12-20, role: 様式 }',
    extra,
  ].join('\n');

const problemsOf = (id: string, jurisdiction: string): string[] =>
  ruleOf(yaml(table(id, jurisdiction))).problems.map((p) => `${p.key}:${p.kind}`).sort();

describe('国と法域を読む', () => {
  it('**国と段を読む**（連邦・州・市区町村）', () => {
    assert.deepEqual(ruleOf(yaml(table('us/irs/t', '{ country: US, level: federal }'))).table?.jurisdiction, { country: 'US', level: 'federal', region: null, locality: null });
    assert.deepEqual(ruleOf(yaml(table('us/ca/t', '{ country: US, level: state, region: US-CA }'))).table?.jurisdiction, { country: 'US', level: 'state', region: 'US-CA', locality: null });
    assert.deepEqual(ruleOf(yaml(table('jp/yokohama/t', '{ country: JP, level: municipal, region: JP-14, locality: 横浜市 }'))).table?.jurisdiction, {
      country: 'JP', level: 'municipal', region: 'JP-14', locality: '横浜市',
    });
  });

  it('**古い書き方（国の字だけ）も読み、段は分からないものとして null**', () => {
    assert.deepEqual(ruleOf(yaml(table('jp/test/t', 'JP'))).table?.jurisdiction, { country: 'JP', level: null, region: null, locality: null });
  });

  it('**国が票の id の先頭と食い違えば形の誤り**（`us/…` の票に JP と書かない）', () => {
    assert.deepEqual(problemsOf('us/irs/t', '{ country: JP, level: national }'), ['jurisdiction.country:format']);
    assert.deepEqual(problemsOf('us/irs/t', 'JP'), ['jurisdiction:format']);
    assert.deepEqual(problemsOf('us/irs/t', '{ country: usa, level: federal }'), ['jurisdiction.country:format']);
  });

  it('**段が無い・知らない段・知らない鍵を、鍵の名前で返す**', () => {
    assert.deepEqual(problemsOf('us/irs/t', '{ country: US }'), ['jurisdiction.level:missing']);
    assert.deepEqual(problemsOf('us/irs/t', '{ country: US, level: county }'), ['jurisdiction.level:format']);
    assert.deepEqual(problemsOf('us/irs/t', '{ country: US, level: federal, agency: IRS }'), ['jurisdiction.agency:format']);
    assert.deepEqual(problemsOf('us/irs/t', '{ level: federal }'), ['jurisdiction.country:missing']);
  });

  it('**州の段には区分（ISO 3166-2）が要り、その国の区分でなければならない**', () => {
    assert.deepEqual(problemsOf('us/ca/t', '{ country: US, level: state }'), ['jurisdiction.region:missing']);
    assert.deepEqual(problemsOf('us/ca/t', '{ country: US, level: state, region: JP-14 }'), ['jurisdiction.region:format']);
    assert.deepEqual(problemsOf('us/ca/t', '{ country: US, level: state, region: California }'), ['jurisdiction.region:format']);
  });

  it('**国・連邦の段に区分を書いたら形の誤り**（どちらの法域か決まらない）。市区町村の名前は市区町村の段だけ', () => {
    assert.deepEqual(problemsOf('us/irs/t', '{ country: US, level: federal, region: US-CA }'), ['jurisdiction.region:format']);
    assert.deepEqual(problemsOf('jp/yokohama/t', '{ country: JP, level: municipal, region: JP-14 }'), ['jurisdiction.locality:missing']);
    assert.deepEqual(problemsOf('us/ca/t', '{ country: US, level: state, region: US-CA, locality: Oakland }'), ['jurisdiction.locality:format']);
  });

  it('**リポジトリの票は、どれも国と段を書いている**（古い書き方を残さない）', () => {
    for (const entry of defaultRuleBook()) {
      const j = entry.table?.jurisdiction;
      assert.ok(j !== null && j !== undefined && j.level !== null, `${entry.path} に国と段が無い`);
    }
    const us = defaultRuleBook().filter((e) => e.table?.id.startsWith('us/'));
    assert.ok(us.length >= 1 && us.every((e) => e.table?.jurisdiction?.country === 'US'));
  });
});

describe('段と国の組み合わせ', () => {
  it('**連邦の段は連邦制の国だけ、国の段は連邦制でない国だけ、都道府県は日本だけ**', () => {
    assert.deepEqual(problemsOf('jp/test/t', '{ country: JP, level: federal }'), ['jurisdiction.level:format']);
    assert.deepEqual(problemsOf('us/irs/t', '{ country: US, level: national }'), ['jurisdiction.level:format']);
    assert.deepEqual(problemsOf('us/ca/t', '{ country: US, level: prefecture, region: US-CA }'), ['jurisdiction.level:format']);
    assert.deepEqual(problemsOf('jp/test/t', '{ country: JP, level: state, region: JP-14 }'), ['jurisdiction.level:format']);
    assert.deepEqual(problemsOf('jp/test/t', '{ country: JP, level: prefecture, region: JP-14 }'), []);
    assert.deepEqual(problemsOf('us/ny/t', '{ country: US, level: municipal, region: US-NY, locality: New York City }'), []);
  });
});

describe('国をまたいで重ねない', () => {
  it('**重ねる先の票と国が違えば、描かずに止める**', () => {
    const files = {
      'us/irs/t/2026-01.yaml': table('us/irs/t', '{ country: US, level: federal }'),
      'jp/yokohama/t/2026-01.yaml': table('jp/yokohama/t', '{ country: JP, level: municipal, region: JP-14, locality: 横浜市 }', 'extends: us/irs/t'),
      'us/ca/t/2026-01.yaml': table('us/ca/t', '{ country: US, level: state, region: US-CA }', 'extends: us/irs/t'),
    };
    const book = ruleBookOf(files);
    const crossed = resolveBasis({ rule: 'jp/yokohama/t', asOf: '2026-12-01' }, book, '2026-12-20');
    assert.ok(!crossed.ok && crossed.code === 'rule-invalid');
    assert.deepEqual(!crossed.ok && crossed.code === 'rule-invalid' ? crossed.problems : [], [{ key: 'jurisdiction.country', kind: 'format' }]);
    const state = resolveBasis({ rule: 'us/ca/t', asOf: '2026-12-01' }, book, '2026-12-20');
    assert.ok(state.ok);
  });

  it('**片方が国を書いていなくても、id の先頭で国を補って止める**', () => {
    const bare = (id: string, extra = ''): string => table(id, 'null', extra).replace('jurisdiction: null\n', '');
    const files = {
      'us/irs/t/2026-01.yaml': bare('us/irs/t'),
      'jp/yokohama/t/2026-01.yaml': table('jp/yokohama/t', '{ country: JP, level: municipal, region: JP-14, locality: 横浜市 }', 'extends: us/irs/t'),
      'jp/city/t/2026-01.yaml': bare('jp/city/t', 'extends: us/irs/t'),
    };
    for (const rule of ['jp/yokohama/t', 'jp/city/t']) {
      const r = resolveBasis({ rule, asOf: '2026-12-01' }, ruleBookOf(files), '2026-12-20');
      assert.ok(!r.ok && r.code === 'rule-invalid', rule);
    }
  });
});

describe('下端の 1 行に法域を添える', () => {
  const doc = (rule: string): string =>
    `version: 1\nkind: placement\nbasis:\n  rule: ${rule}\n  as_of: 2026-12-01\nnodes:\n  - id: a\n    label: Form\n    at: { x: 0, y: 0 }\n    size: { w: 400, h: 300 }\n`;
  const stampOf = async (rule: string, files: Record<string, string>): Promise<string> => {
    const svg = render(await layout(doc(rule), new Map(), { rules: ruleBookOf(files), today: '2026-12-20' }), 'light', 'safe', true);
    return /<text data-exported="[^"]*"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1] ?? '';
  };

  it('**連邦の票は「US federal」を添える**', async () => {
    const stamp = await stampOf('us/irs/t', { 'us/irs/t/2026-01.yaml': table('us/irs/t', '{ country: US, level: federal }') });
    assert.equal(stamp, 'Drawn under rule us/irs/t (US federal), version 2026-01 (checked 2026-12-20); exported 2026-12-20');
  });

  it('**州の票は州の区分を、重ねる先の連邦の票にも法域を添える**', async () => {
    const stamp = await stampOf('us/ca/t', {
      'us/osha/t/2026-01.yaml': table('us/osha/t', '{ country: US, level: federal }'),
      'us/ca/t/2026-01.yaml': table('us/ca/t', '{ country: US, level: state, region: US-CA }', 'extends: us/osha/t'),
    });
    assert.equal(stamp, 'Drawn under rule us/ca/t (US-CA state), version 2026-01 (checked 2026-12-20), stacked on us/osha/t (US federal), version 2026-01; exported 2026-12-20');
  });

  it('**国の段の票と、段の分からない票には添えない**（日本の国の票は id だけで足りる）', async () => {
    const national = await stampOf('jp/test/t', { 'jp/test/t/2026-01.yaml': table('jp/test/t', '{ country: JP, level: national }').replace('Form T', 'テストの届書') });
    assert.equal(national, '規則 jp/test/t・2026-01 の版（2026-12-20 照合）で描画／書き出し 2026-12-20');
    const old = await stampOf('jp/test/t', { 'jp/test/t/2026-01.yaml': table('jp/test/t', 'JP').replace('Form T', 'テストの届書') });
    assert.equal(old, national);
  });

  it('**市区町村の票は、区分と名前を添える**', async () => {
    const stamp = await stampOf('jp/yokohama/t', {
      'jp/yokohama/t/2026-01.yaml': table('jp/yokohama/t', '{ country: JP, level: municipal, region: JP-14, locality: 横浜市 }').replace('Form T', 'テストの細則'),
    });
    assert.equal(stamp, '規則 jp/yokohama/t（JP-14 横浜市・市区町村）・2026-01 の版（2026-12-20 照合）で描画／書き出し 2026-12-20');
  });
});
