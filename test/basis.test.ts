/**
 * **規則票と `basis`**（`src/basis.ts`）。
 *
 * 2026-12-23。公的な様式を写した見本の「いつ時点の様式か」を、透かしの文から規則票へ移した。
 * ここで確かめるのは 4 つ ——
 *
 * 1. 票の欠けた値・読めない値を、鍵の名前で知らせる
 * 2. `as_of` の日に施行されている版を選び、無ければ描かずに止める
 * 3. 古くなった版（見直しの期限切れ・新しい版・経過措置の終わり）で、検査が警告し、SVG に帯が出る
 * 4. 透かしの 1 行と出典は、選んだ版から作る
 *
 * **今日の日付はすべて渡す。** 時計に左右されると、ある日いきなり落ちるテストになる。
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

import { parse as yaml } from 'yaml';

import { printSheet } from '../app/lib/print.ts';
import { BasisRefusal, basisOf, localToday, resolveBasis, ruleBookOf, ruleOf, withoutExportDate } from '../src/basis.ts';
import { toSvg } from '../src/embed.ts';
import { loadImages } from '../src/image-files.ts';
import { labelWidth, layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { validate } from '../src/validate.ts';

const table = (over: Record<string, string> = {}): string => {
  const keys: Record<string, string> = {
    id: 'jp/test/todoke',
    version: '2026-04-01',
    title: 'テストの届書',
    checked: '2026-11-20',
    review_by: '2027-03-01',
    watermark: '見本 SAMPLE',
    disclaimer: '公式の様式ではありません',
    ...over,
  };
  const body = Object.entries(keys)
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
  return `${body}\nsources:\n  - { name: テストの通達, url: https://example.go.jp/a.pdf, retrieved: 2026-11-10, role: 様式 }\n`;
};

const book = (files: Record<string, string>) => ruleBookOf(files);
const one = (over: Record<string, string> = {}) => book({ [`jp/test/todoke/${over.version ?? '2026-04-01'}.yaml`]: table(over) });

const doc = (basis: string, extra = ''): string =>
  `version: 1\nkind: placement\n${basis}${extra}nodes:\n  - id: a\n    label: 届書\n    at: { x: 0, y: 0 }\n    size: { w: 400, h: 300 }\n`;
const BASIS = 'basis:\n  rule: jp/test/todoke\n  as_of: 2026-11-10\n';

describe('規則票を読む', () => {
  it('**揃った票は読め、欠けた値・形の違う値は鍵の名前で返す**', () => {
    assert.deepEqual(ruleOf(yaml(table())).problems, []);
    const broken = ruleOf(yaml(table({ review_by: '', checked: '2026/11/20', version: '令和8年' })));
    assert.equal(broken.table, null);
    assert.deepEqual(
      broken.problems.map((p) => `${p.key}:${p.kind}`).sort(),
      ['checked:format', 'review_by:missing', 'version:format'],
    );
  });

  it('**数で書いた日付を「無い」にしない**（`version: 20260401` は形の誤り。黙って欠けた扱いにしない）', () => {
    assert.deepEqual(ruleOf(yaml(table({ version: '20260401' }))).problems, [{ key: 'version', kind: 'format' }]);
  });

  it('**知らない鍵（綴り違い）を知らせる**（`reveiw_by` を黙って捨てると、期限の無い票になる）', () => {
    const r = ruleOf(yaml(`${table({ review_by: '' })}reveiw_by: 2027-03-01\n`));
    assert.deepEqual(
      r.problems.map((p) => `${p.key}:${p.kind}`).sort(),
      ['reveiw_by:format', 'review_by:missing'],
    );
  });

  it('**暦に無い日を通さない**（2026-02-30）', () => {
    assert.deepEqual(ruleOf(yaml(table({ review_by: '2026-02-30' }))).problems, [{ key: 'review_by', kind: 'format' }]);
  });

  it('**月までの版（Rev. March 2024）は、その月の初日から施行しているとみなす**', () => {
    const rules = book({ 'us/test/form/2024-03.yaml': table({ id: 'us/test/form', version: '2024-03' }) });
    assert.equal(resolveBasis({ rule: 'us/test/form', asOf: '2024-02-29' }, rules, '2026-12-23').ok, false);
    assert.equal(resolveBasis({ rule: 'us/test/form', asOf: '2024-03-01' }, rules, '2026-12-23').ok, true);
  });

  it('**`basis` の書き方の誤りを分けて返す**', () => {
    assert.equal(basisOf(undefined), null);
    assert.deepEqual(basisOf('jp/test/todoke'), { code: 'basis-invalid' });
    assert.deepEqual(basisOf({ as_of: '2026-11-10' }), { code: 'basis-rule-missing' });
    assert.deepEqual(basisOf({ rule: 'x', as_of: '11/10' }), { code: 'basis-as-of-format' });
    assert.deepEqual(basisOf({ rule: 'x' }), { rule: 'x', asOf: null });
    // 数で書いた as_of を、黙って今日にしない
    assert.deepEqual(basisOf({ rule: 'x', as_of: 20261110 }), { code: 'basis-as-of-format' });
  });

  it('**手元の時計の日付は、その土地の日付で切る**（UTC で切らない）', () => {
    assert.equal(localToday(new Date(2026, 11, 23, 0, 30)), '2026-12-23');
  });
});

describe('版を選ぶ（as_of）', () => {
  const two = book({
    'jp/test/todoke/2020-04-01.yaml': table({ version: '2020-04-01', title: '旧様式' }),
    'jp/test/todoke/2026-04-01.yaml': table({ version: '2026-04-01', title: '新様式', supersedes: '2020-04-01' }),
  });

  it('**as_of の日に施行されている版を選ぶ**', () => {
    const pick = (asOf: string): string | undefined => {
      const r = resolveBasis({ rule: 'jp/test/todoke', asOf }, two, '2026-12-23');
      return r.ok ? r.table.title : undefined;
    };
    assert.equal(pick('2026-03-31'), '旧様式');
    assert.equal(pick('2026-04-01'), '新様式');
  });

  it('**as_of を省けば今日**', () => {
    const r = resolveBasis({ rule: 'jp/test/todoke', asOf: null }, two, '2026-12-23');
    assert.ok(r.ok && r.asOf === '2026-12-23' && r.table.title === '新様式');
  });

  it('**施行されている版が無ければ、描かずに何が無いかを返す**', () => {
    const r = resolveBasis({ rule: 'jp/test/todoke', asOf: '2019-01-01' }, two, '2026-12-23');
    assert.deepEqual(r, { ok: false, code: 'basis-not-in-force', rule: 'jp/test/todoke', asOf: '2019-01-01', versions: ['2020-04-01', '2026-04-01'] });
    const unknown = resolveBasis({ rule: 'jp/test/nai', asOf: null }, two, '2026-12-23');
    assert.ok(!unknown.ok && unknown.code === 'basis-rule-unknown');
  });
});

describe('古くなった版を知らせる（3 つ）', () => {
  it('**見直しの期限を過ぎた票は basis-stale**（期限の日のうちは切れていない）', () => {
    const rules = one({ review_by: '2026-12-01' });
    const on = (today: string) => resolveBasis({ rule: 'jp/test/todoke', asOf: '2026-11-10' }, rules, today);
    const a = on('2026-12-01');
    const b = on('2026-12-02');
    assert.ok(a.ok && a.expired.length === 0);
    assert.ok(b.ok);
    assert.deepEqual(b.expired, [{ code: 'basis-stale', date: '2026-12-01' }]);
  });

  it('**as_of より後に新しい版が施行されていれば basis-superseded、経過措置が終わっていれば basis-transition-ended**', () => {
    const rules = (until: string) =>
      book({
        'jp/test/todoke/2020-04-01.yaml': table({ version: '2020-04-01' }),
        'jp/test/todoke/2026-04-01.yaml': table({ version: '2026-04-01', transition_until: until }),
      });
    const old = (until: string) => resolveBasis({ rule: 'jp/test/todoke', asOf: '2025-01-01' }, rules(until), '2026-12-23');
    const during = old('2027-03-31');
    const after = old('2026-09-30');
    assert.ok(during.ok && after.ok);
    assert.deepEqual(during.expired, [{ code: 'basis-superseded', date: '2026-04-01' }]);
    assert.deepEqual(after.expired, [{ code: 'basis-transition-ended', date: '2026-09-30' }]);
    // まだ施行されていない新しい版は、古くしない
    const early = resolveBasis({ rule: 'jp/test/todoke', asOf: '2025-01-01' }, rules('null'), '2026-03-31');
    assert.ok(early.ok && early.expired.length === 0);
  });
});

describe('検査（validate）', () => {
  const codes = (text: string, rules = one(), today = '2026-12-23') => validate(text, { rules, today }).map((f) => `${f.severity}:${f.code}`);

  it('**期限内の票なら何も言わない**（透かしの note が無いことも言わない。note は票から作る）', () => {
    assert.deepEqual(codes(doc(BASIS)), []);
  });

  it('**期限切れの 3 つを警告で言う**', () => {
    assert.deepEqual(codes(doc(BASIS), one({ review_by: '2026-12-01' })), ['warning:basis-stale']);
    const msg = validate(doc(BASIS), { rules: one({ review_by: '2026-12-01' }), today: '2026-12-23' })[0]!.message;
    assert.match(msg, /見直しの期限（review_by: 2026-12-01）が過ぎています/);
  });

  it('**施行されている版が無い・票が無い・票が欠けている図は、読めない図として止める**', () => {
    assert.deepEqual(codes(doc('basis:\n  rule: jp/test/todoke\n  as_of: 2026-01-01\n')), ['error:basis-not-in-force']);
    assert.deepEqual(codes(doc('basis:\n  rule: jp/test/nai\n')), ['error:basis-rule-unknown']);
    assert.deepEqual(codes(doc(BASIS), one({ checked: '' })), ['error:rule-invalid']);
    const msg = validate(doc(BASIS), { rules: one({ checked: '' }), today: '2026-12-23' })[0]!.message;
    assert.match(msg, /checked が無い/);
    assert.deepEqual(codes(doc('basis: jp/test/todoke\n')), ['error:basis-invalid']);
    assert.deepEqual(codes(doc('basis:\n  as_of: 2026-11-10\n')), ['error:basis-rule-missing']);
    // 綴り違い（asof）を黙って捨てて、今日の版で描かない
    assert.deepEqual(codes(doc('basis:\n  rule: jp/test/todoke\n  asof: 2026-11-10\n')), ['error:basis-key-unknown']);
    assert.match(validate(doc('basis:\n  rule: jp/test/todoke\n  asof: 2026-11-10\n'), { rules: one(), today: '2026-12-23' })[0]!.message, /知らない鍵 "asof"/);
    assert.deepEqual(codes(doc('basis:\n  rule: jp/test/todoke\n  as_of: 令和8年\n')), ['error:basis-as-of-format']);
    assert.deepEqual(codes(doc('basis:\n  rule: jp/test/todoke\n  as_of: 20261110\n')), ['error:basis-as-of-format']);
  });

  it('**basis のある図に note を手で書いたら言う**（手で書いた日付は、票が改まっても古いまま残る）', () => {
    assert.deepEqual(codes(doc(BASIS, 'watermark:\n  text: 見本\n  note: 2026-11-10 時点の様式\n')), ['warning:basis-note-written']);
  });
});

describe('書き出し（SVG）', () => {
  const svgOf = async (rules = one(), today = '2026-12-23', extra = '') =>
    render(await layout(doc(BASIS, extra), new Map(), { rules, today }), 'light', 'safe', true);

  it('**透かしの 1 行と出典を、選んだ版の票から作る**', async () => {
    const svg = await svgOf();
    assert.match(svg, /data-name="watermark"[\s\S]*>見本 SAMPLE<[\s\S]*>2026-11-10 時点のテストの届書を写したもの。公式の様式ではありません</);
    assert.match(svg, /出典：テストの通達（2026-11-10 取得）/);
    assert.doesNotMatch(svg, /data-name="basis-expired"/);
  });

  it('**期限切れの票で描くと、図の上端に「期限切れ」の帯を、図の上に重ねて描く**', async () => {
    const svg = await svgOf(one({ review_by: '2026-12-01' }));
    const band = /<g data-name="basis-expired"[\s\S]*?<\/g>/.exec(svg)?.[0] ?? '';
    assert.match(band, /期限切れ —— この図は 2026-12-01 に見直しの期限が切れた規則（jp\/test\/todoke）で描かれています/);
    // 透かしより後（上）に描く —— 箱の塗りで消えない
    assert.ok(svg.indexOf('data-name="basis-expired"') > svg.indexOf('data-name="watermark"'));
  });

  it('**票の名前が欧文で始まるときは、「時点の」の後に空白を入れる**（「時点のForm W-9」にしない）', async () => {
    const w9 = book({ 'us/test/form/2024-03.yaml': table({ id: 'us/test/form', version: '2024-03', title: 'Form W-9' }) });
    const placed = await layout(doc('basis:\n  rule: us/test/form\n  as_of: 2026-11-11\n'), new Map(), { rules: w9, today: '2026-12-23' });
    assert.match(placed.watermark?.note ?? '', /^2026-11-11 時点の Form W-9を写したもの/);
  });

  it('**同じ図でも、今日が期限の前なら帯は出ない**（帯は書き出した日で決まる）', async () => {
    assert.doesNotMatch(await svgOf(one({ review_by: '2026-12-01' }), '2026-11-30'), /basis-expired/);
  });

  it('**細い紙では、帯の字を折り返して帯の中に収め、帯が紙より高ければ紙を伸ばす**（字を下限より小さくしない）', async () => {
    // 60×20 の箱 1 つに、警告 2 つ（見直しの期限切れと、新しい版の施行）
    const thin = `version: 1\nkind: placement\nbasis:\n  rule: jp/test/todoke\n  as_of: 2025-01-01\nnodes:\n  - id: a\n    label: 届\n    at: { x: 0, y: 0 }\n    size: { w: 60, h: 20 }\n`;
    // 出典は短く（長い出典の行は紙を横へ広げ、帯が折り返さなくなる）
    const short = (over: Record<string, string>) => table(over).replace(/sources:[\s\S]*/, 'sources:\n  - { name: 通達 }\n');
    const rules = book({
      'jp/test/todoke/2020-04-01.yaml': short({ version: '2020-04-01', review_by: '2026-12-01' }),
      'jp/test/todoke/2026-04-01.yaml': short({ version: '2026-04-01' }),
    });
    const svg = render(await layout(thin, new Map(), { rules, today: '2026-12-23' }), 'light', 'safe', true);
    const band = /<g data-name="basis-expired"[\s\S]*?<\/g>/.exec(svg)?.[0] ?? '';
    const rect = /<rect x="[-\d.]+" y="[-\d.]+" width="([\d.]+)" height="([\d.]+)"/.exec(band)!;
    const [width, h] = [Number(rect[1]), Number(rect[2])];
    const sheet = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)![1]);
    assert.ok(h <= sheet, `帯の高さ ${h} が紙の高さ ${sheet} を超える`);
    const rows = [...band.matchAll(/font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)];
    assert.ok(rows.length > 2, '折り返していない');
    for (const [, font, text] of rows) {
      assert.ok(Number(font) >= 8, `字が ${font}px`);
      assert.ok(labelWidth(text!, Number(font)) <= width, `「${text}」が帯の幅 ${width} からはみ出す`);
    }
  });

  it('**外から呼ぶ口（toSvg）にも、票と今日を渡せる**', async () => {
    const svg = await toSvg(doc(BASIS), { rules: one({ review_by: '2026-12-01' }), today: '2026-12-23' });
    assert.match(svg, /data-name="basis-expired"/);
    assert.doesNotMatch(await toSvg(doc(BASIS), { rules: one({ review_by: '2026-12-01' }), today: '2026-11-30' }), /basis-expired/);
  });

  it('**施行されている版が無ければ描かない**（近い版で代わりに描かない）', async () => {
    await assert.rejects(
      layout(doc('basis:\n  rule: jp/test/todoke\n  as_of: 2026-01-01\n'), new Map(), { rules: one(), today: '2026-12-23' }),
      (error: unknown) => error instanceof BasisRefusal && error.code === 'basis-not-in-force' && /2026-01-01 に施行されている版がありません/.test(error.message),
    );
  });
});

describe('下端の 1 行（いつの規則で、いつ書き出したか）', () => {
  const svgOf = async (text: string, rules = one(), today = '2026-12-23') =>
    render(await layout(text, new Map(), { rules, today }), 'light', 'safe', true);
  const stampOf = (svg: string): string => /<text data-exported="[^"]*"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1] ?? '';

  it('**規則の id・版・照らした日と、書き出した日（渡した今日）を、出典の下に 1 行で出す**', async () => {
    const svg = await svgOf(doc(BASIS));
    assert.equal(stampOf(svg), '規則 jp/test/todoke・2026-04-01 の版（2026-11-20 照合）で描画／書き出し 2026-12-23');
    // 出典の層の中、出典の行より下（いちばん下の行）
    const layer = /<g data-name="sources">[\s\S]*?<\/g>/.exec(svg)?.[0] ?? '';
    const ys = [...layer.matchAll(/<text[^>]*\sy="([\d.]+)"/g)].map((m) => Number(m[1]));
    const stampY = Number(/<text data-exported="[^"]*"[^>]*\sy="([\d.]+)"/.exec(layer)?.[1]);
    assert.ok(ys.length >= 2 && stampY === Math.max(...ys), '書き出しの 1 行が出典より下に無い');
    assert.match(svg, /data-exported="2026-12-23"/);
  });

  it('**書き出した日は、渡した今日で変わる**（実際の書き出しは手元の時計の日）', async () => {
    assert.match(stampOf(await svgOf(doc(BASIS), one(), '2027-01-05')), /書き出し 2027-01-05$/);
  });

  it('**英語の票なら英語の 1 行**（票の名前と但し書きで言葉を決める。透かしの 1 行と同じ）', async () => {
    const w9 = book({ 'us/test/form/2024-03.yaml': table({ id: 'us/test/form', version: '2024-03', title: 'Form W-9', disclaimer: 'Not the official form' }) });
    const svg = await svgOf(doc('basis:\n  rule: us/test/form\n  as_of: 2026-11-11\n'), w9);
    assert.equal(stampOf(svg), 'Drawn under rule us/test/form, version 2024-03 (checked 2026-11-20); exported 2026-12-23');
  });

  it('**basis の無い図には出さない**（出典だけの図の出力を 1 字も変えない）', async () => {
    const plain = `${doc('')}sources:\n  - { name: テストの通達, retrieved: 2026-11-10 }\n`;
    const svg = await svgOf(plain);
    assert.doesNotMatch(svg, /data-exported|書き出し/);
    assert.match(svg, /出典：テストの通達/);
  });

  it('**書き出した日だけを伏せれば、別の日に書き出した図と同じになる**（見本の SVG を毎日書き換えないため）', async () => {
    const a = await svgOf(doc(BASIS), one(), '2026-12-23');
    const b = await svgOf(doc(BASIS), one(), '2027-01-05');
    assert.notEqual(a, b);
    assert.equal(withoutExportDate(a), withoutExportDate(b));
    // 照らした日と書き出した日が同じでも、伏せるのは書き出した日だけ
    const same = await svgOf(doc(BASIS), one(), '2026-11-20');
    assert.match(withoutExportDate(same), /2026-11-20 照合/);
    // basis の無い図は、伏せても変わらない
    const plain = await svgOf(doc(''));
    assert.equal(withoutExportDate(plain), plain);
  });

  it('**basis のある見本は、今日書き出しても、書き出した日のほかは置いてある SVG と同じ**（`pnpm gallery:check` が毎日落ちない）', async () => {
    const dir = new URL('../examples/gallery/', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.zumen.yaml') && /^basis:/m.test(readFileSync(new URL(f, dir), 'utf8')));
    assert.ok(files.length >= 4, `basis のある見本が ${files.length} 枚`);
    for (const file of files) {
      const text = readFileSync(new URL(file, dir), 'utf8');
      const svg = render(await layout(text, loadImages(text, 'examples/gallery'), { today: '2026-12-31' }), 'light', 'safe', true);
      const kept = readFileSync(new URL(file.replace('.zumen.yaml', '.svg'), dir), 'utf8');
      assert.match(svg, /data-exported="2026-12-31"/, file);
      assert.equal(withoutExportDate(svg), withoutExportDate(kept), file);
    }
  });
});

describe('下端の 1 行（続き）', () => {
  it('**印の日付と字の日付が食い違えば伏せない**（伏せると、壊れた 1 行が gallery:check を通る）', () => {
    const ok = '<text data-exported="2026-12-23" x="1">… 書き出し 2026-12-23</text>';
    const bad = '<text data-exported="2026-12-23" x="1">… 書き出し 2026-12-24</text>';
    assert.equal(withoutExportDate(ok), '<text data-exported="YYYY-MM-DD" x="1">… 書き出し YYYY-MM-DD</text>');
    assert.equal(withoutExportDate(bad), bad);
  });

  it('**アプリの印刷プレビューは、開いている間に正本が変われば描き直し、描けない理由は帯に出し、開く前に古い絵を消す**', () => {
    // 画面の部品は node では動かせないので、組み方を字で見る（test/app-a11y.test.ts と同じ見方）
    const app = readFileSync(new URL('../app/App.svelte', import.meta.url), 'utf8');
    assert.match(app, /\$effect\(\(\) => \{[^}]*if \(!previewOpen\) return;[^}]*session\.text;[^}]*redrawPreview\(\)/);
    assert.match(app, /<div class="preview-bar">[\s\S]*?\{#if previewTrouble !== null\}[\s\S]*?<\/div>/);
    assert.match(app, /function openPreview\(\): void \{[^}]*previewSvg = '';[^}]*previewOpen = true;/);
    assert.doesNotMatch(app, /trouble = error instanceof Error/);
  });

  it('**アプリの印刷は、刷る日に描き直す**（開いた日の「書き出し」を刷らない）', async () => {
    const text = doc(BASIS);
    const opened = await printSheet(text, true, { rules: one(), today: '2026-12-23' });
    const printed = await printSheet(text, true, { rules: one(), today: '2026-12-24' });
    assert.match(opened, /書き出し 2026-12-23</);
    assert.match(printed, /書き出し 2026-12-24</);
    // 期限切れの帯も、刷る日で決まる
    assert.doesNotMatch(await printSheet(text, true, { rules: one({ review_by: '2026-12-23' }), today: '2026-12-23' }), /basis-expired/);
    assert.match(await printSheet(text, true, { rules: one({ review_by: '2026-12-23' }), today: '2026-12-24' }), /basis-expired/);
  });
});

describe('MCP の検査（zumen_inspect）', () => {
  it('**施行されている版が無い図は、読めない図として、何が無いかを返す**（検査と同じ文）', async () => {
    const { inspect } = await import('../src/tools.ts');
    const r = await inspect(doc('basis:\n  rule: jp/koseki/kon-in\n  as_of: 2020-01-01\n'));
    assert.equal(r.readable, false);
    assert.deepEqual(r.findings.map((f) => f.code), ['basis-not-in-force']);
    assert.match(r.findings[0]!.message, /ある版：2026-04-01/);
  });
});
