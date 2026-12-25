/**
 * **改正の見張り**（規則票の `watch`。`src/watch.ts`）。2026-12-24。
 *
 * **網に出ない。** 取ってきた字は `test/fixtures/watch/` の写し（2026-12-24 に eCFR・irs.gov・e-Gov から、2026-12-25 に EDD の DE 4 の PDF から取ったものを切り詰めた）。
 * 確かめるのは 4 つ ——
 *
 * 1. 票の `watch` を読み、読めない情報源を鍵の名前で返す
 * 2. 写しから、いま見える値（eCFR の改正日・IRS の版・e-Gov の改正）を読む
 * 3. 照らした時点の値（`seen`）と違えば「変わった」、見に行けなければ「見に行けなかった」（「変わっていない」と言わない）
 * 4. 変わった票の `review_by` を今日にする（すでに切れた期限は動かさない）
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as yaml } from 'yaml';

import { defaultRuleBook, resolveBasis, ruleBookOf, ruleOf } from '../src/basis.ts';
import { bumpReviewBy, dayBefore, ecfrPointInTime, exitCodeOf, failedThreeTimes, flagMovedHeaders, latestTables, observe, pdfLiteral, watchBook, watchOf, watchUrl, type WatchProblem, type WatchResult, type WatchSource } from '../src/watch.ts';

const FIX = fileURLToPath(new URL('./fixtures/watch/', import.meta.url));
const fixture = (name: string): string => readFileSync(`${FIX}${name}`, 'utf8');

const read = (text: string): { sources: WatchSource[]; problems: string[] } => {
  const problems: WatchProblem[] = [];
  const sources = watchOf(yaml(text), problems);
  return { sources, problems: problems.map((p) => `${p.key}:${p.kind}`) };
};

const ECFR: WatchSource = { kind: 'ecfr', title: 29, part: '1904', section: null, seen: '2024-04-01' };
const W9: WatchSource = { kind: 'irs-form', find: 'w-9', pdf: 'fw9', seen: 'Mar 2024' };

describe('票の watch を読む', () => {
  it('**6 つの種類を読む**（eCFR・IRS の様式・IRS の下書き・e-Gov・様式の PDF の題・ページ）', () => {
    const r = read(`
- { kind: ecfr, title: 29, part: 1904, section: 1904.32, seen: 2020-02-18 }
- { kind: irs-form, find: w-9, pdf: fw9, seen: Mar 2024 }
- { kind: irs-draft, find: w-9, pdf: fw9 }
- { kind: egov-law, law_id: 322AC0000000224, seen: 322AC0000000224_20281223_508AC0000000046 }
- { kind: pdf-title, url: https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de4.pdf, seen: "Rev. 56 (1-26)" }
- { kind: page, url: https://www.irs.gov/forms-pubs/about-form-w-9 }
`);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.sources, [
      { kind: 'ecfr', title: 29, part: '1904', section: '1904.32', seen: '2020-02-18' },
      { kind: 'irs-form', find: 'w-9', pdf: 'fw9', seen: 'Mar 2024' },
      { kind: 'irs-draft', find: 'w-9', pdf: 'fw9', seen: null },
      { kind: 'egov-law', lawId: '322AC0000000224', seen: '322AC0000000224_20281223_508AC0000000046' },
      { kind: 'pdf-title', url: 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de4.pdf', seen: 'Rev. 56 (1-26)' },
      { kind: 'page', url: 'https://www.irs.gov/forms-pubs/about-form-w-9' },
    ]);
  });

  it('**知らない種類・欠けた鍵・知らない鍵・形の違う値を、鍵の名前で返す**（黙って捨てない）', () => {
    assert.deepEqual(read('- { kind: rss, url: https://example.gov/feed }').problems, ['watch[1].kind:format']);
    assert.deepEqual(read('- { kind: ecfr, part: 1904 }').problems, ['watch[1].title:missing']);
    assert.deepEqual(read('- { kind: ecfr, title: 29, part: 1904, section: 1910.1 }').problems, ['watch[1].section:format']);
    assert.deepEqual(read('- { kind: ecfr, title: 29, part: 1904, seen: 2024/04/01 }').problems, ['watch[1].seen:format']);
    assert.deepEqual(read('- { kind: irs-form, find: w-9, pdf: fw9.pdf }').problems, ['watch[1].pdf:format']);
    assert.deepEqual(read('- { kind: page, url: https://a.gov, seen: x }').problems, ['watch[1].seen:format']);
    assert.deepEqual(read('- { url: https://a.gov }').problems, ['watch[1].kind:missing']);
    assert.deepEqual(read('- { kind: pdf-title, url: https://a.gov/form.html }').problems, ['watch[1].url:format']);
    assert.deepEqual(read('- { kind: pdf-title, url: https://a.gov/f.pdf, seen: "Rev. March 2024" }').problems, ['watch[1].seen:format']);
    assert.deepEqual(read('kind: page').problems, ['watch:format']);
  });

  it('**読めない watch を持つ票は、票の誤りになる**（見張っていないのに見張っている顔をさせない）', () => {
    const t = ruleOf(yaml(`id: us/irs/t\nversion: 2026-01\ntitle: T\nchecked: 2026-12-20\nreview_by: 2027-06-01\nsources: [ { name: S } ]\nwatch:\n  - { kind: ecfr, title: 29 }\n`));
    assert.equal(t.table, null);
    assert.deepEqual(t.problems, [{ key: 'watch[1].part', kind: 'missing' }]);
  });

  // 米国の票を 2 つに分けて全部を覆う：page 以外の情報源を持つ票（下の 1 つ目）と、持たない票（2 つ目）。段（連邦・州）の名前に頼らない
  it('**page 以外の情報源を持つ米国の票は、照らした時点の値（seen）を書いている**（下書きの一覧は、下書きが無ければ書かない）', () => {
    const us = defaultRuleBook().filter((e) => e.table?.id.startsWith('us/'));
    assert.ok(us.length >= 6, `米国の票は ${us.length} 枚`);
    const machine = us.filter((e) => e.table!.watch.some((s) => s.kind !== 'page'));
    assert.ok(machine.length >= 6, `page 以外の情報源を持つ米国の票は ${machine.length} 枚`);
    for (const e of machine) {
      for (const s of e.table!.watch) if (s.kind !== 'page' && s.kind !== 'irs-draft') assert.notEqual(s.seen, null, `${e.path} の ${s.kind} に seen が無い`);
    }
  });

  it('**page 以外の情報源を持たない米国の票は、人が見るページを持ち、見直しの期限が checked から 3 か月以内**', () => {
    const manual = defaultRuleBook().filter((e) => e.table?.id.startsWith('us/') && e.table.watch.every((s) => s.kind === 'page'));
    for (const e of manual) {
      const t = e.table!;
      assert.ok(t.watch.length >= 1, `${e.path} に人が見るページが無い`);
      const limit = new Date(`${t.checked}T00:00:00Z`);
      limit.setUTCMonth(limit.getUTCMonth() + 3);
      assert.ok(t.reviewBy <= limit.toISOString().slice(0, 10), `${e.path} の review_by ${t.reviewBy} が 3 か月より先`);
    }
  });
});

describe('写しから、いま見える値を読む', () => {
  it('**eCFR の版の一覧から、部のいちばん新しい改正日と、節の改正日を取る**', () => {
    const body = fixture('ecfr-title-29-part-1904.json');
    assert.deepEqual(observe(ECFR, body), { ok: true, value: '2024-04-01' });
    assert.deepEqual(observe({ ...ECFR, section: '1904.32' }, body), { ok: true, value: '2020-02-18' });
    assert.deepEqual(observe({ ...ECFR, section: '1904.29' }, body), { ok: true, value: '2017-05-03' });
    assert.deepEqual(observe({ ...ECFR, section: '1904.99' }, body), { ok: false, reason: 'ecfr-not-found' });
    assert.deepEqual(observe(ECFR, '<html>error</html>'), { ok: false, reason: 'ecfr-shape' });
  });

  it('**IRS の様式の一覧から、その PDF の行の版を取る**（同じ一覧にある説明書・別の言葉の版と取り違えない）', () => {
    assert.deepEqual(observe(W9, fixture('irs-forms-w-9.html')), { ok: true, value: 'Mar 2024' });
    const w4: WatchSource = { kind: 'irs-form', find: 'w-4', pdf: 'fw4', seen: '2027' };
    assert.deepEqual(observe(w4, fixture('irs-forms-w-4.html')), { ok: true, value: '2027' });
    assert.deepEqual(observe({ ...w4, pdf: 'fw4sp' }, fixture('irs-forms-w-4.html')), { ok: true, value: '2026' });
    assert.deepEqual(observe({ ...W9, pdf: 'fw99' }, fixture('irs-forms-w-9.html')), { ok: false, reason: 'irs-not-found' });
    assert.deepEqual(observe(W9, '<html><body>Page not found</body></html>'), { ok: false, reason: 'irs-shape' });
  });

  it('**IRS の下書きの一覧は、下書きが無ければ null**（無いのはふつう。表が無いページは読めなかった）', () => {
    const draft: WatchSource = { kind: 'irs-draft', find: 'w-9', pdf: 'fw9', seen: null };
    assert.deepEqual(observe(draft, fixture('irs-draft-w-9.html')), { ok: true, value: 'Jun 2026' });
    assert.deepEqual(observe({ ...draft, pdf: 'f1099nec' }, fixture('irs-draft-w-9.html')), { ok: true, value: null });
    assert.deepEqual(observe(draft, 'Service Unavailable'), { ok: false, reason: 'irs-shape' });
  });

  it('**0 件の一覧（表を出さず「Your search did not return any results.」だけ）は、下書きなら null、現行の様式なら見つからない**', () => {
    const none = fixture('irs-draft-none.html');
    assert.deepEqual(observe({ kind: 'irs-draft', find: 'w-4', pdf: 'fw4', seen: '2027' }, none), { ok: true, value: null });
    assert.deepEqual(observe(W9, none), { ok: false, reason: 'irs-not-found' });
  });

  it('**e-Gov 法令 API の改正の一覧から、施行前のものも含めていちばん新しい改正を取る**', () => {
    const law: WatchSource = { kind: 'egov-law', lawId: '322AC0000000224', seen: null };
    assert.deepEqual(observe(law, fixture('egov-law-revisions-322AC0000000224.json')), { ok: true, value: '322AC0000000224_20281223_508AC0000000046' });
    assert.deepEqual(observe(law, '{"revisions": []}'), { ok: false, reason: 'egov-shape' });
  });

  it('**取りに行く URL**（eCFR は部と節、IRS は一覧の検索、ページは機械では見ない）', () => {
    assert.equal(watchUrl({ ...ECFR, section: '1904.32' }), 'https://www.ecfr.gov/api/versioner/v1/versions/title-29.json?part=1904&section=1904.32');
    assert.equal(watchUrl(W9), 'https://www.irs.gov/forms-instructions-and-publications?find=w-9&items_per_page=200');
    assert.equal(watchUrl({ kind: 'irs-draft', find: '1099-nec', pdf: 'f1099nec', seen: null }), 'https://www.irs.gov/draft-tax-forms?find=1099-nec&items_per_page=200');
    assert.equal(watchUrl({ kind: 'page', url: 'https://a.gov' }), null);
    assert.equal(ecfrPointInTime(ECFR, '2024-04-01'), 'https://www.ecfr.gov/api/versioner/v1/full/2024-04-01/title-29.xml?part=1904');
  });
});


describe('様式の PDF の題から版の字を読む（pdf-title）', () => {
  const DE4: WatchSource = { kind: 'pdf-title', url: 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de4.pdf', seen: 'Rev. 56 (1-26)' };
  const pdf = (rest: string): string => `%PDF-1.7\n${rest}\n%%EOF\n`;
  /** obj を並べ、最後の trailer の /Info で `info` 番の obj を指す。 */
  const withInfo = (objs: string, info: number): string => pdf(`${objs}\ntrailer\n<</Size 20/Root 2 0 R/Info ${info} 0 R>>\nstartxref\n0`);

  it('**EDD の DE 4 の PDF の写し（XMP の包み）から「Rev. 56 (1-26)」を取る**（Info 辞書は圧縮されていて字では読めない）', () => {
    const body = fixture('edd-de4-pdf-xmp.txt');
    assert.ok(!/\/Title\s*\(/.test(body));
    assert.deepEqual(observe(DE4, body), { ok: true, value: 'Rev. 56 (1-26)' });
    assert.equal(watchUrl(DE4), DE4.url);
  });

  it('**trailer の /Info が指す obj の /Title を先に読む。追記で trailer が並んだら、いちばん後ろの /Info**', () => {
    const objs = '1 0 obj <</Title (Form \\(DE 4\\) Rev. 55 \\(1-25\\))>> endobj\n9 0 obj <</Title (Form \\(DE 4\\) Rev. 57 \\(1-27\\))>> endobj\n<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Rev. 56 (1-26)</rdf:li></rdf:Alt></dc:title>';
    assert.deepEqual(observe(DE4, withInfo(objs, 9)), { ok: true, value: 'Rev. 57 (1-27)' });
    assert.deepEqual(observe(DE4, `${withInfo(objs, 9)}\ntrailer\n<</Prev 0/Info 1 0 R>>\n%%EOF\n`), { ok: true, value: 'Rev. 55 (1-25)' });
  });

  it('**しおり（outline）の /Title は拾わない**（/Info が指す obj の中だけ）', () => {
    const objs = '1 0 obj <</Title (Employee Withholding Certificate)>> endobj\n5 0 obj <</Title (Old draft Rev. 50 \\(1-20\\))/Parent 4 0 R>> endobj\n<dc:title><rdf:Alt><rdf:li xml:lang="x-default">DE 4 Rev. 56 (1-26)</rdf:li></rdf:Alt></dc:title>';
    assert.deepEqual(observe(DE4, withInfo(objs, 1)), { ok: true, value: 'Rev. 56 (1-26)' });
    // /Info が無ければ、しおりの題は見ない（XMP が無ければ題が取れない）
    assert.deepEqual(observe(DE4, pdf('5 0 obj <</Title (Old draft Rev. 50 \\(1-20\\))/Parent 4 0 R>> endobj')), { ok: false, reason: 'pdf-title-unreadable' });
  });

  it('**/Info の obj が圧縮されていて見つからなければ、XMP へ下がる**', () => {
    const body = pdf('<</Type/XRef/Info 958 0 R/Root 960 0 R>>stream\nxx\nendstream\n<dc:title><rdf:Alt><rdf:li xml:lang="x-default">DE 4 Rev. 56 (1-26)</rdf:li></rdf:Alt></dc:title>');
    assert.deepEqual(observe(DE4, body), { ok: true, value: 'Rev. 56 (1-26)' });
  });

  it('**XMP が 2 つ並ぶ（追記で更新した）なら、いちばん後ろ**', () => {
    const li = (t: string) => `<dc:title>\n<rdf:Alt>\n<rdf:li xml:lang="x-default">${t}</rdf:li>\n</rdf:Alt>\n</dc:title>`;
    assert.deepEqual(observe(DE4, pdf(`${li('DE 4 Rev. 55 (1-25)')}\n${li('DE 4 Rev. 56 (1-26)')}`)), { ok: true, value: 'Rev. 56 (1-26)' });
  });

  it('**Info の題が読めても版の字を持たなければ、XMP へ下がる**（版の字を持つ題を Info → XMP の順に探す）', () => {
    const body = withInfo('1 0 obj <</Title (Employee\'s Withholding Allowance Certificate)>> endobj\n<dc:title><rdf:Alt><rdf:li xml:lang="x-default">DE 4 Rev. 56 (1-26)</rdf:li></rdf:Alt></dc:title>', 1);
    assert.deepEqual(observe(DE4, body), { ok: true, value: 'Rev. 56 (1-26)' });
  });

  it('**エスケープしない入れ子の括弧を、数えて読む**（最初の `)` で切らない）', () => {
    assert.deepEqual(observe(DE4, withInfo('1 0 obj <</Title (Form (DE 4) Rev. 56 (1-26))/Author (EDD)>> endobj', 1)), { ok: true, value: 'Rev. 56 (1-26)' });
    const text = '(a (b) \\) \\101\\\nc)';
    assert.equal(pdfLiteral(text, 0), 'a (b) ) Ac');
    assert.equal(pdfLiteral('(not closed', 0), null);
  });

  it('**UTF-16（FE FF）の Info の題も読む**（16 進の文字列と、8 進で書いた字の文字列）', () => {
    const utf16 = (t: string): string => `FEFF${[...t].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}`;
    assert.deepEqual(observe(DE4, withInfo(`1 0 obj <</Title <${utf16('DE 4 Rev. 57 (1-27)')}>>> endobj`, 1)), { ok: true, value: 'Rev. 57 (1-27)' });
    const octal = `\\376\\377${[...'Rev. 58 (6-28)'].map((c) => `\\000${c === '(' || c === ')' ? `\\${c}` : c}`).join('')}`;
    assert.deepEqual(observe(DE4, withInfo(`1 0 obj <</Title (${octal})>> endobj`, 1)), { ok: true, value: 'Rev. 58 (6-28)' });
  });

  it('**XMP の rdf:Alt は x-default の項を選び、数の文字参照を戻す**', () => {
    const body = pdf('<dc:title><rdf:Alt><rdf:li xml:lang="es">DE 4/S Rev. 40 (2-24)</rdf:li><rdf:li xml:lang="x-default">DE&#160;4 Rev.&#x20;56 (1-26)</rdf:li></rdf:Alt></dc:title>');
    assert.deepEqual(observe(DE4, body), { ok: true, value: 'Rev. 56 (1-26)' });
  });

  it('**%PDF- は先頭 1024 バイトの中にあればよい**（それより後ろなら PDF ではない）', () => {
    const xmp = '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">DE 4 Rev. 56 (1-26)</rdf:li></rdf:Alt></dc:title>';
    assert.deepEqual(observe(DE4, `${' '.repeat(1000)}%PDF-1.7\n${xmp}`), { ok: true, value: 'Rev. 56 (1-26)' });
    assert.deepEqual(observe(DE4, `${' '.repeat(1100)}%PDF-1.7\n${xmp}`), { ok: false, reason: 'pdf-shape' });
  });

  it('**PDF でない返り・題の無い PDF・題に版の字が無い PDF は、見に行けなかった扱い**（「変わっていない」と言わない）', () => {
    assert.deepEqual(observe(DE4, '<html>maintenance</html>'), { ok: false, reason: 'pdf-shape' });
    assert.deepEqual(observe(DE4, withInfo('1 0 obj <</Producer (x)>> endobj', 1)), { ok: false, reason: 'pdf-title-unreadable' });
    assert.deepEqual(observe(DE4, withInfo('1 0 obj <</Title (Employee Withholding)>> endobj', 1)), { ok: false, reason: 'pdf-title-no-revision' });
  });

  it('**細工した入力でも、読む時間は入力の長さに比例する**（閉じない括弧・閉じない dc:title・大量の /Info を 4 倍にしても、時間は 10 倍に届かない）', () => {
    // 時間の上限で測ると、CI の機械が遅い日に落ちる。比なら機械の速さが消え、2 乗で膨らむ読み方だけが 16 倍で落ちる
    const crafted = (k: number) => pdf(`${'/Info 1 0 R /Title ('.repeat(5_000 * k)}${'<dc:title>'.repeat(12_500 * k)}${'('.repeat(50_000 * k)}`);
    const time = (input: string) => {
      const t0 = performance.now();
      assert.equal(observe(DE4, input).ok, false);
      return performance.now() - t0;
    };
    time(crafted(1));
    const ratio = time(crafted(4)) / Math.max(time(crafted(1)), 1);
    assert.ok(ratio < 10, `4 倍の入力で ${ratio.toFixed(1)} 倍かかった`);
    assert.equal(pdfLiteral(`(${'('.repeat(1_000_000)}`, 0), null);
  });

  it('**版の字が変われば changed。見えた見出しは observedHeaders に残るが、changed の判定には使わない**（基準は flagMovedHeaders が作る）', async () => {
    const table = `id: us/ca/t\nversion: 2026-01\njurisdiction: { country: US, level: state, region: US-CA }\ntitle: T\nchecked: 2026-12-25\nreview_by: 2027-01-15\nsources: [ { name: S } ]\nwatch:\n  - { kind: pdf-title, url: "${DE4.url}", seen: "Rev. 56 (1-26)" }\n`;
    const book = ruleBookOf({ 'us/ca/t/2026-01.yaml': table });
    const same = await watchBook(book, async () => ({ body: fixture('edd-de4-pdf-xmp.txt'), lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"new"' }));
    assert.deepEqual(same.map((r) => [r.status, r.now, r.observedHeaders, r.checked]), [['same', 'Rev. 56 (1-26)', { lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"new"' }, '2026-12-25']]);
    // 基準が無い最初の回は、見えた見出しがそのまま基準になる
    assert.deepEqual(flagMovedHeaders(same, [])[0]!.headers, { lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"new"' });
    const changed = await watchBook(book, async () => pdf('<dc:title><rdf:Alt><rdf:li>Employee\'s Withholding Allowance Certificate (DE 4) Rev. 57 (1-27)</rdf:li></rdf:Alt></dc:title>'));
    assert.deepEqual(changed.map((r) => [r.status, r.seen, r.now, r.observedHeaders]), [['changed', 'Rev. 56 (1-26)', 'Rev. 57 (1-27)', undefined]]);
  });

  describe('題が同じでも、見出しが基準から動いたら人が開く（manual）', () => {
    const OLD = { lastModified: 'Wed, 31 Dec 2025 17:20:02 GMT', etag: '"a"' };
    const base = { path: 'us/ca/t/2026-01.yaml', rule: 'us/ca/t', source: DE4, url: DE4.url, seen: 'Rev. 56 (1-26)', now: 'Rev. 56 (1-26)', reason: null, compare: [], checked: '2026-12-25' };
    const now = (lastModified: string | null, etag: string | null, checked = '2026-12-25'): WatchResult => ({ ...base, status: 'same', observedHeaders: { lastModified, etag }, checked });
    const before = [{ rule: 'us/ca/t', url: DE4.url, headers: OLD, checked: '2026-12-25' }];
    const st = (rs: WatchResult[]) => rs.map((r) => [r.status, r.reason]);

    it('**Last-Modified か ETag が動いたら manual。同じなら same**', () => {
      assert.deepEqual(st(flagMovedHeaders([now(OLD.lastModified, OLD.etag)], [before])), [['same', null]]);
      assert.deepEqual(st(flagMovedHeaders([now('Fri, 01 Jan 2027 00:00:00 GMT', '"a"')], [before])), [['manual', 'pdf-headers-moved']]);
      assert.deepEqual(st(flagMovedHeaders([now(OLD.lastModified, '"b"')], [before])), [['manual', 'pdf-headers-moved']]);
    });

    it('**ETag の W/"a" と "a" は同じもの**', () => {
      assert.deepEqual(st(flagMovedHeaders([now(OLD.lastModified, 'W/"a"')], [before])), [['same', null]]);
    });

    it('**前の回が無い・基準が無いものは比べない。票の checked が違う回の基準は使わない**（人が照らしたら基準を取り直す）', () => {
      assert.deepEqual(st(flagMovedHeaders([now('x', 'y')], [])), [['same', null]]);
      assert.deepEqual(st(flagMovedHeaders([now('x', 'y')], [[{ rule: 'us/ca/t', url: DE4.url }]])), [['same', null]]);
      assert.deepEqual(st(flagMovedHeaders([now('x', 'y', '2027-01-10')], [before])), [['same', null]]);
    });

    it('**いちばん新しい回で見に行けなかったなら、その前の回の基準と比べる**', () => {
      const failed = [{ rule: 'us/ca/t', url: DE4.url, checked: '2026-12-25' }];
      assert.deepEqual(st(flagMovedHeaders([now(OLD.lastModified, '"b"')], [failed, before])), [['manual', 'pdf-headers-moved']]);
    });

    it('**前の回・動いた回・その次の回の 3 回を通して、manual が続く**（manual の回は前の基準を残し、基準を進めない）', () => {
      const moved = { lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"b"' };
      const run2 = flagMovedHeaders([now(moved.lastModified, moved.etag)], [before]);
      assert.deepEqual(st(run2), [['manual', 'pdf-headers-moved']]);
      assert.deepEqual(run2[0]!.headers, OLD);
      assert.deepEqual(run2[0]!.observedHeaders, moved);
      const run3 = flagMovedHeaders([now(moved.lastModified, moved.etag)], [run2, [...before]]);
      assert.deepEqual(st(run3), [['manual', 'pdf-headers-moved']]);
      assert.deepEqual(run3[0]!.headers, OLD);
      // 人が照らして checked を進めたら、基準を取り直す（same に戻る）
      assert.deepEqual(st(flagMovedHeaders([now(moved.lastModified, moved.etag, '2027-01-08')], [run3, run2])), [['same', null]]);
    });

    it('**見に行けなかった回が 2 回続いても、基準を持ち越して manual が続く**（--previous は前の 2 回だけ。基準は照らしていない見出しへ進まない）', () => {
      const moved = { lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"b"' };
      const failed = (): WatchResult => ({ ...base, status: 'failed', now: null, reason: 'HTTP 503' });
      const run1 = flagMovedHeaders([now(moved.lastModified, moved.etag)], [before]);
      assert.deepEqual(st(run1), [['manual', 'pdf-headers-moved']]);
      const run2 = flagMovedHeaders([failed()], [run1, before]);
      assert.deepEqual(run2.map((r) => [r.status, r.headers, r.checked]), [['failed', OLD, '2026-12-25']]);
      const run3 = flagMovedHeaders([failed()], [run2, run1]);
      assert.deepEqual(run3[0]!.headers, OLD);
      // 定時のジョブが渡すのは前の 2 回（run3・run2）だけ。どちらも失敗でも、基準は OLD のまま
      const run4 = flagMovedHeaders([now(moved.lastModified, moved.etag)], [run3, run2]);
      assert.deepEqual(st(run4), [['manual', 'pdf-headers-moved']]);
      assert.deepEqual(run4[0]!.headers, OLD);
      // 票の checked が違う回の失敗は、基準を持たない（照らしたあとは取り直す）
      assert.equal(flagMovedHeaders([{ ...failed(), checked: '2027-01-08' }], [run4])[0]!.headers, undefined);
    });

    it('**見出しが返らない回（null）は基準を書き換えず、次に返った回でまた manual になる**', () => {
      const r1 = flagMovedHeaders([now(OLD.lastModified, '"b"')], [before]);
      assert.deepEqual(st(r1), [['manual', 'pdf-headers-moved']]);
      const r2 = flagMovedHeaders([now(OLD.lastModified, null)], [r1, before]);
      assert.deepEqual(st(r2), [['same', null]]);
      assert.deepEqual(r2[0]!.headers, OLD);
      const r3 = flagMovedHeaders([now(OLD.lastModified, '"b"')], [r2, r1]);
      assert.deepEqual(st(r3), [['manual', 'pdf-headers-moved']]);
    });

    it('**基準の null の項は、次に見えた値で埋める。ある値は上書きしない**', () => {
      const first = flagMovedHeaders([now(OLD.lastModified, null)], []);
      assert.deepEqual(first[0]!.headers, { lastModified: OLD.lastModified, etag: null });
      const second = flagMovedHeaders([now(OLD.lastModified, '"a"')], [first]);
      assert.deepEqual([st(second), second[0]!.headers], [[['same', null]], OLD]);
      const third = flagMovedHeaders([now(OLD.lastModified, '"b"')], [second, first]);
      assert.deepEqual([st(third), third[0]!.headers], [[['manual', 'pdf-headers-moved']], OLD]);
    });

    it('**changed の回も基準を持ち越す**（changed のまま。基準は書き換えない）', () => {
      const changed: WatchResult = { ...base, status: 'changed', now: 'Rev. 57 (1-27)', observedHeaders: { lastModified: 'X', etag: '"x"' } };
      const out = flagMovedHeaders([changed], [before]);
      assert.deepEqual([out[0]!.status, out[0]!.headers, out[0]!.observedHeaders], ['changed', OLD, { lastModified: 'X', etag: '"x"' }]);
    });

    it('**総当たり：checked を変えない限り、manual が一度出たら、見出しが返る回は same に戻らない**（見出しが返らない回は、比べる項が無いので same になる。決まりどおり。結果が残らない回が 2 回続くのは、文書どおりの限界として外す）', () => {
      const MOVED = { lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"b"' };
      // 見出しはずっと MOVED（返らない回があるだけ）。S：題は同じ・見出しが返る / N：見出しが返らない / H：ETag だけ返らない / F：見に行けなかった / C：題が変わった / L：結果が残らなかった
      type Ev = 'S' | 'N' | 'H' | 'F' | 'C' | 'L';
      const make = (e: Ev): WatchResult | null => {
        switch (e) {
          case 'S': return { ...base, status: 'same', observedHeaders: MOVED };
          case 'N': return { ...base, status: 'same', observedHeaders: { lastModified: null, etag: null } };
          case 'H': return { ...base, status: 'same', observedHeaders: { lastModified: MOVED.lastModified, etag: null } };
          case 'F': return { ...base, status: 'failed', now: null, reason: 'HTTP 503' };
          case 'C': return { ...base, status: 'changed', now: 'Rev. 57 (1-27)', observedHeaders: MOVED };
          case 'L': return null;
        }
      };
      const evs: Ev[] = ['S', 'N', 'H', 'F', 'C', 'L'];
      const seqs: Ev[][] = [];
      const grow = (q: Ev[]): void => {
        if (q.length > 0) seqs.push(q);
        if (q.length < 5) for (const e of evs) grow([...q, e]);
      };
      grow([]);
      const broken: string[] = [];
      let checkedRuns = 0;
      for (const seq of seqs) {
        if (seq.join('').includes('LL')) continue; // 文書どおりの限界
        let history: (readonly WatchResult[] | null)[] = [[{ ...base, status: 'same', headers: OLD, observedHeaders: OLD }]];
        let flagged = false;
        for (const e of seq) {
          const prev = history.slice(0, 2).filter((r): r is readonly WatchResult[] => r !== null);
          const cur = make(e);
          if (cur === null) {
            history = [null, ...history];
            continue;
          }
          const out = flagMovedHeaders([cur], prev);
          const r = out[0]!;
          if (r.status === 'manual') flagged = true;
          if (flagged && e === 'S') {
            checkedRuns += 1;
            if (r.status !== 'manual') broken.push(seq.join(','));
          }
          if (e === 'F') assert.equal(r.status, 'failed');
          if (e === 'C') assert.equal(r.status, 'changed');
          assert.deepEqual(r.headers, OLD, `${seq.join(',')}: 基準が書き換わった`);
          history = [out, ...history];
        }
      }
      assert.ok(checkedRuns > 1000, `見た回が ${checkedRuns}`);
      assert.deepEqual([...new Set(broken)], []);
    });

    it('**pnpm watch:rules は --previous の基準と比べて manual にし、--apply で review_by を前の日にする**', async () => {
      const { mkdtempSync, mkdirSync, writeFileSync, readFileSync: read } = await import('node:fs');
      const { tmpdir } = await import('node:os');
      const { join } = await import('node:path');
      // @ts-expect-error 道具は .mjs（型を持たない）
      const { runWatch } = await import('../scripts/watch-rules.mjs');
      const root = mkdtempSync(join(tmpdir(), 'zumen-watch-pdf-'));
      mkdirSync(join(root, 'rules', 'us', 'ca', 't'), { recursive: true });
      mkdirSync(join(root, 'src'));
      const path = join(root, 'rules', 'us', 'ca', 't', '2026-01.yaml');
      writeFileSync(path, `id: us/ca/t\nversion: 2026-01\ntitle: T\nchecked: 2026-12-25\nreview_by: 2027-01-15\nsources: [ { name: S } ]\nwatch:\n  - { kind: pdf-title, url: "${DE4.url}", seen: "Rev. 56 (1-26)" }\n`);
      const fetcher = async () => ({ body: fixture('edd-de4-pdf-xmp.txt'), lastModified: 'Fri, 01 Jan 2027 00:00:00 GMT', etag: '"b"' });
      const previous = [[{ rule: 'us/ca/t', url: DE4.url, status: 'same', path: 'us/ca/t/2026-01.yaml', headers: OLD, checked: '2026-12-25' }]];
      const out = await runWatch({ root, fetcher, today: '2027-01-02', previous });
      assert.deepEqual(out.results.map((r: WatchResult) => [r.status, r.reason]), [['manual', 'pdf-headers-moved']]);
      assert.deepEqual(out.moved, ['us/ca/t/2026-01.yaml']);
      assert.equal(out.exitCode, 0);
      const applied = await runWatch({ root, fetcher, today: '2027-01-02', previous, apply: true });
      assert.deepEqual(applied.bumped, ['us/ca/t/2026-01.yaml']);
      assert.match(read(path, 'utf8'), /^review_by: 2027-01-01$/m);
    });
  });
});

describe('見て回る（変わった・同じ・見に行けなかった）', () => {
  const table = (id: string, watch: string, version = '2026-01'): string =>
    `id: ${id}\nversion: ${version}\ntitle: T\nchecked: 2026-12-20\nreview_by: 2027-06-01\nsources: [ { name: S } ]\nwatch:\n${watch}`;
  const files = {
    'us/osha/t/2004-04.yaml': table('us/osha/t', '  - { kind: ecfr, title: 29, part: 1904, seen: 2020-02-18 }\n  - { kind: page, url: https://www.osha.gov/recordkeeping/forms }\n', '2004-04'),
    'us/irs/w/2024-03.yaml': table('us/irs/w', '  - { kind: irs-form, find: w-9, pdf: fw9, seen: Mar 2024 }\n  - { kind: irs-draft, find: w-9, pdf: fw9, seen: Jun 2026 }\n', '2024-03'),
    'us/irs/w/2019-10.yaml': table('us/irs/w', '  - { kind: irs-form, find: w-9, pdf: fw9, seen: Oct 2018 }\n', '2019-10'),
    'us/irs/n/2026-12.yaml': table('us/irs/n', '  - { kind: irs-form, find: 1099-nec, pdf: f1099nec, seen: Dec 2026 }\n', '2026-12'),
  };
  const fake = async (url: string): Promise<string> => {
    if (url.includes('ecfr.gov')) return fixture('ecfr-title-29-part-1904.json');
    if (url.includes('draft-tax-forms')) return fixture('irs-draft-w-9.html');
    if (url.includes('find=w-9')) return fixture('irs-forms-w-9.html');
    throw new Error('503 Service Unavailable');
  };

  it('**同じ id の古い版は見ない**（新しい版が見張る）', () => {
    assert.deepEqual(latestTables(ruleBookOf(files)).map((e) => e.path), ['us/irs/n/2026-12.yaml', 'us/irs/w/2024-03.yaml', 'us/osha/t/2004-04.yaml']);
  });

  it('**照らした時点の値と違えば changed、同じなら same、見に行けなければ failed、ページは manual**', async () => {
    const results = await watchBook(ruleBookOf(files), fake);
    assert.deepEqual(
      results.map((r) => [r.rule, r.source.kind, r.status, r.seen, r.now]),
      [
        ['us/irs/n', 'irs-form', 'failed', 'Dec 2026', null],
        ['us/irs/w', 'irs-form', 'same', 'Mar 2024', 'Mar 2024'],
        ['us/irs/w', 'irs-draft', 'same', 'Jun 2026', 'Jun 2026'],
        ['us/osha/t', 'ecfr', 'changed', '2020-02-18', '2024-04-01'],
        ['us/osha/t', 'page', 'manual', null, null],
      ],
    );
    assert.equal(results[0]!.reason, '503 Service Unavailable');
  });

  it('**eCFR が変わったら、新旧の日付の条文を照らす資料として渡す**', async () => {
    const results = await watchBook(ruleBookOf(files), fake);
    assert.deepEqual(results.find((r) => r.status === 'changed')!.compare, [
      'https://www.ecfr.gov/api/versioner/v1/full/2020-02-18/title-29.xml?part=1904',
      'https://www.ecfr.gov/api/versioner/v1/full/2024-04-01/title-29.xml?part=1904',
    ]);
  });

  it('**同じ URL は 1 度だけ取りに行く**', async () => {
    const seen: string[] = [];
    const counting = async (url: string): Promise<string> => {
      seen.push(url);
      return fake(url);
    };
    const twice = { ...files, 'us/irs/x/2024-03.yaml': table('us/irs/x', '  - { kind: irs-form, find: w-9, pdf: fw9, seen: Mar 2024 }\n', '2024-03') };
    await watchBook(ruleBookOf(twice), counting);
    assert.equal(seen.filter((u) => u.includes('forms-instructions-and-publications?find=w-9')).length, 1);
  });

  it('**読めない返り（形の違う JSON）も failed**（「変わっていない」と言わない）', async () => {
    const results = await watchBook(ruleBookOf({ 'us/osha/t/2004-04.yaml': files['us/osha/t/2004-04.yaml'] }), async () => '<html>maintenance</html>');
    assert.deepEqual(results.map((r) => [r.status, r.reason]), [['failed', 'ecfr-shape'], ['manual', null]]);
  });
});

describe('変わった票の review_by を今日の前の日にする', () => {
  it('**review_by の行だけを、今日の前の日に書き換え、コメントは残す**（その日の書き出しから帯が出る）', () => {
    const text = 'id: a\nchecked: 2026-12-20\nreview_by: 2027-06-01  # checked から 6 か月\n';
    assert.deepEqual(bumpReviewBy(text, '2026-12-24'), { text: 'id: a\nchecked: 2026-12-20\nreview_by: 2026-12-23  # checked から 6 か月\n', changed: true, already: false });
    assert.equal(dayBefore('2027-01-01'), '2026-12-31');
    assert.equal(dayBefore('2028-03-01'), '2028-02-29');
  });

  it('**すでに切れた期限は動かさない**', () => {
    const text = 'review_by: 2026-11-01\n';
    assert.deepEqual(bumpReviewBy(text, '2026-12-24'), { text, changed: false, already: true });
  });

  it('**書き換えられない形（引用符つき）は changed: false で返す**（呼ぶ側が警告する）', () => {
    const text = 'review_by: "2027-06-01"\n';
    assert.deepEqual(bumpReviewBy(text, '2026-12-24'), { text, changed: false, already: false });
  });

  it('**書き換えた票で描くと、その日から期限切れになる**（review_by の日のうちは切れていない、の決まりのまま）', () => {
    const table = `id: us/irs/w\nversion: 2024-03\ntitle: T\nchecked: 2026-12-20\nreview_by: 2027-06-01\nsources: [ { name: S } ]\n`;
    const bumped = bumpReviewBy(table, '2026-12-24').text;
    const r = resolveBasis({ rule: 'us/irs/w', asOf: '2026-12-01' }, ruleBookOf({ 'us/irs/w/2024-03.yaml': bumped }), '2026-12-24');
    assert.ok(r.ok);
    assert.deepEqual(r.expired, [{ code: 'basis-stale', date: '2026-12-23' }]);
  });
});

describe('終わり方と、3 回続けて見に行けなかった票', () => {
  const res = (status: WatchResult['status'], url = 'https://a.gov/x', path = 'us/a/t/2026-01.yaml'): WatchResult =>
    ({ path, rule: 'us/a/t', source: { kind: 'page', url }, url, status, seen: null, now: null, reason: null, compare: [] });

  it('**変わった 1、見に行けなかっただけ 2、両方 3、どちらも無し 0**', () => {
    assert.equal(exitCodeOf([res('same'), res('manual')]), 0);
    assert.equal(exitCodeOf([res('changed')]), 1);
    assert.equal(exitCodeOf([res('failed')]), 2);
    assert.equal(exitCodeOf([res('changed'), res('failed')]), 3);
  });

  it('**いまと前の 2 回で続けて見に行けなかった情報源の票だけを挙げる**（前の結果が 2 回分無ければ数えない）', () => {
    const now = [res('failed'), res('failed', 'https://b.gov/y', 'us/b/t/2026-01.yaml')];
    assert.deepEqual(failedThreeTimes(now, [[res('failed')]]), []);
    assert.deepEqual(failedThreeTimes(now, [[res('failed'), res('same', 'https://b.gov/y')], [res('failed'), res('failed', 'https://b.gov/y')]]), ['us/a/t/2026-01.yaml']);
  });
});

describe('pnpm watch:rules（scripts/watch-rules.mjs）', () => {
  it('**rules/ の YAML から読み、--apply で票と写し（src/rules-bundle.ts）の両方を書き直す**', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, readFileSync: read } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    // @ts-expect-error 道具は .mjs（型を持たない）
    const { runWatch } = await import('../scripts/watch-rules.mjs');
    // @ts-expect-error 同じ
    const { bundleText } = await import('../scripts/rules.mjs');
    const root = mkdtempSync(join(tmpdir(), 'zumen-watch-'));
    mkdirSync(join(root, 'rules', 'us', 'osha', 't'), { recursive: true });
    mkdirSync(join(root, 'src'));
    const path = join(root, 'rules', 'us', 'osha', 't', '2004-04.yaml');
    writeFileSync(path, 'id: us/osha/t\nversion: 2004-04\ntitle: T\nchecked: 2026-12-20\nreview_by: 2027-03-01\nsources: [ { name: S } ]\nwatch:\n  - { kind: ecfr, title: 29, part: 1904, seen: 2020-02-18 }\n');
    const out = await runWatch({ root, fetcher: async () => fixture('ecfr-title-29-part-1904.json'), apply: true, today: '2026-12-24' });
    assert.equal(out.exitCode, 1);
    assert.deepEqual(out.bumped, ['us/osha/t/2004-04.yaml']);
    assert.match(read(path, 'utf8'), /^review_by: 2026-12-23$/m);
    assert.equal(read(join(root, 'src', 'rules-bundle.ts'), 'utf8'), bundleText(join(root, 'rules')));
    assert.match(read(join(root, 'src', 'rules-bundle.ts'), 'utf8'), /review_by: 2026-12-23/);
  });

  it('**書き換えられない票は警告し、写しは書かない**', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, existsSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    // @ts-expect-error 道具は .mjs（型を持たない）
    const { runWatch } = await import('../scripts/watch-rules.mjs');
    const root = mkdtempSync(join(tmpdir(), 'zumen-watch-'));
    mkdirSync(join(root, 'rules', 'us', 'osha', 't'), { recursive: true });
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'rules', 'us', 'osha', 't', '2004-04.yaml'), 'id: us/osha/t\nversion: 2004-04\ntitle: T\nchecked: 2026-12-20\nreview_by: "2027-03-01"\nsources: [ { name: S } ]\nwatch:\n  - { kind: ecfr, title: 29, part: 1904, seen: 2020-02-18 }\n');
    const out = await runWatch({ root, fetcher: async () => fixture('ecfr-title-29-part-1904.json'), apply: true, today: '2026-12-24' });
    assert.deepEqual(out.bumped, []);
    assert.equal(out.warnings.length, 1);
    assert.equal(existsSync(join(root, 'src', 'rules-bundle.ts')), false);
  });

  it('**道具そのものが例外で落ちたら、終わり方は 4**（変わった・見に行けなかったと取り違えさせない）', async () => {
    const { spawnSync } = await import('node:child_process');
    const script = fileURLToPath(new URL('../scripts/watch-rules.mjs', import.meta.url));
    const r = spawnSync(process.execPath, ['--experimental-strip-types', script, '--previous', '/nonexistent/watch-result.json'], { encoding: 'utf8' });
    assert.equal(r.status, 4);
    assert.match(r.stderr, /見張りの結果ではありません/);
  });

  it('**取りに行くのは 3 回まで。最後の回のあとは待たない**', async () => {
    // @ts-expect-error 道具は .mjs（型を持たない）
    const { fetchText } = await import('../scripts/watch-rules.mjs');
    const start = Date.now();
    await assert.rejects(fetchText('http://127.0.0.1:9/never', 1, 5000));
    assert.ok(Date.now() - start < 4000, '1 回だけの取りに行きで待った');
  });
});
