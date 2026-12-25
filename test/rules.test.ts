/**
 * **リポジトリの中の規則票（`rules/`）と、それを使う見本**（`src/basis.ts`）。
 *
 * ここだけは**手元の時計の今日**で見る。見本の一覧に、期限切れの規則票を使った見本が 1 枚でもあれば落ちる
 * —— リポジトリの中の見本が、古い規則のまま公開されるのを止めるため。
 * 落ちたら、票の一次資料と照らし直して `checked` と `review_by` を進める（テストを日付で黙らせない）。
 *
 * **日の変わり目は、手元の時計で決まる。** CI は UTC で動くので、日本の手元とは 9 時間ずれる ——
 * 期限の翌日の 0 時〜9 時（日本時間）は、手元では落ち、CI ではまだ通る。`pnpm gallery:check` の帯も同じ。
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse } from 'yaml';

import { basisOf, defaultRuleBook, localToday, resolveBasis } from '../src/basis.ts';
import { layout } from '../src/layout.ts';
import { render } from '../src/render.ts';
import { validate } from '../src/validate.ts';
// @ts-expect-error 写しを書く道具は .mjs（型を持たない）
import { bundleText } from '../scripts/rules.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** 手で書いた日付の形（ISO・和暦・西暦の年・様式の版）。 */
const DATES = [
  // 数字の前後の境を見る（電話番号 03-1234-5678 の中の 1234-56 を拾わない）
  /(?<![\d-])\d{4}-\d{2}(-\d{2})?(?![\d-])/,
  /(?<![\d/])\d{4}\/\d{1,2}\/\d{1,2}(?![\d/])/,
  /(令和|平成|昭和)\s*[0-9０-９元一二三四五六七八九十]+\s*年/,
  /(?<![0-9０-９])[0-9０-９]{4}\s*年/,
  /Rev\.\s*\S/,
];
/**
 * **様式に刷られた字**（原本の版の表示など）は日付が残ってよい。行末にこの印を付ける。
 * 外すだけではなく、**選んだ票の版と合っているか**を別に照らす（下の「様式に刷られた版の字」）。
 */
const PRINTED = /# 様式に刷られた字\s*$/;
/**
 * **要素の版（`in_versions` と `per_version` の鍵）は、手で書いた日付として数えない。** 票の版の名前で、検査が票と照らす
 * （票に無い版は `in-versions-unknown` ・ `per-version-unknown`。見本で 0 なのは下の「離婚届の 2 つの版」が見る）。
 */
const IN_VERSIONS = /^\s*(in_versions:\s*\[[\d\s,-]+\]|\d{4}-\d{2}(-\d{2})?:\s*\{.*\})\s*$/;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * 票の版（`2024-03`）を、様式に刷られる版の書き方に（`March 2024` ・ `3-2024` ・ `03/2004`）。
 * **年だけを刷る毎年の様式**（W-4 の `2027`）は、票の `edition` が年だけのときに限って、その年を許す。
 */
function editionsOf(version: string, edition: string | null): string[] {
  const [y, m] = version.split('-').map(Number) as [number, number];
  // 毎年の様式は、IRS が出した日（前の年の 12 月）を版の日にするので、刷られた年は票の版の年と違ってよい
  const yearly = edition !== null && /^\d{4}$/.test(edition) ? [edition] : [];
  // カリフォルニア州 EDD の様式の「Rev. 56 (1-26)」（通し番号と、月-年の下 2 桁）は、票の edition の字そのものとだけ照らす（ほかの票には許さない）
  const numbered = edition !== null && /^Rev\. \d+ \(\d{1,2}-\d{2}\)$/.test(edition) ? [edition] : [];
  return [`${MONTHS[m - 1]} ${y}`, `${m}-${y}`, `${String(m).padStart(2, '0')}/${y}`, ...yearly, ...numbered];
}

/** 刷られた版の字（`Rev. March 2024` ・ `Rev. 12-2026` ・ `Rev. 04/2004` ・ `Rev. 56 (1-26)` ・ 年だけの `"2027"` ・ `(2027)`）。 */
const PRINTED_EDITION = /(Rev\. \d+ \(\d{1,2}-\d{2}\))|Rev\.\s*([A-Za-z]+ \d{4}|\d{1,2}-\d{4}|\d{2}\/\d{4})|"(\d{4})"|\((\d{4})\)/;
const GALLERY = join(ROOT, 'examples', 'gallery');

/** 規則票を使っている見本（名前と、読んだ正本）。 */
function samplesWithBasis(): { name: string; text: string; raw: Record<string, unknown> }[] {
  return readdirSync(GALLERY)
    .filter((f) => f.endsWith('.zumen.yaml'))
    .map((f) => ({ name: f, text: readFileSync(join(GALLERY, f), 'utf8') }))
    .filter((s) => /^basis:/m.test(s.text))
    .map((s) => ({ ...s, raw: parse(s.text) as Record<string, unknown> }));
}

describe('規則票（rules/）', () => {
  it('**写し（src/rules-bundle.ts）が rules/ と合っている**（pnpm rules で写し直す）', () => {
    assert.equal(readFileSync(join(ROOT, 'src', 'rules-bundle.ts'), 'utf8'), bundleText());
  });

  it('**どの票も、欠けた値・読めない値が無く、置き場所が <id>/<版>.yaml になっている**', () => {
    const book = defaultRuleBook();
    assert.ok(book.length >= 4, `票は ${book.length} 枚`);
    for (const entry of book) {
      assert.deepEqual(entry.problems, [], entry.path);
      assert.equal(entry.path, `${entry.table!.id}/${entry.table!.version}.yaml`);
    }
  });
});

describe('規則票を使う見本', () => {
  it('**公的様式の見本 14 枚が basis を持つ**（段 1 の 4 枚と、戸籍届書の 5 枚と、米国の連邦様式の 4 枚と、州の様式の 1 枚）', () => {
    const names = samplesWithBasis().map((s) => s.name.replace(/-.*/, ''));
    for (const n of ['418', '421', '422', '425', '458', '459', '460', '461', '462', '465', '466', '467', '468', '469']) assert.ok(names.includes(n), `見本 ${n} に basis が無い`);
  });

  it('**basis を持つ見本に、手で書いた日付が残っていない**（as_of の 1 か所だけ。和暦・版の字も拾う。透かしの note も書かない）', () => {
    for (const s of samplesWithBasis()) {
      const dates = s.text
        .split('\n')
        .filter((line) => !PRINTED.test(line) && !IN_VERSIONS.test(line))
        .filter((line) => DATES.some((re) => re.test(line)));
      assert.deepEqual(dates.map((l) => l.trim()), [`as_of: ${String((s.raw.basis as { as_of: unknown }).as_of)}`], s.name);
      const mark = s.raw.watermark as { note?: unknown } | undefined;
      assert.equal(typeof mark === 'object' && mark !== null ? mark.note : undefined, undefined, s.name);
    }
  });

  it('**日付の拾い方が働いている**（拾えないと、手で書いた版の字が残っても緑になる）', () => {
    const hit = (line: string): boolean => !PRINTED.test(line) && DATES.some((re) => re.test(line));
    for (const line of ['as_of: 2026-11-10', 'title: 婚姻届（令和 8 年 4 月から）', 'label: Form W-9 (Rev. March 2024)', 'label: (Rev. 3-2024)', '# 2026 年 4 月']) {
      assert.ok(hit(line), line);
    }
    for (const line of ['# 2026/04/01 に取得', 'title: 婚姻届（令和八年四月から）']) assert.ok(hit(line), line);
    assert.ok(!hit('    label: "(Rev. March 2024)" # 様式に刷られた字'));
    assert.ok(!hit('    label: "令和　　年　　月　　日届出"'));
    assert.ok(!hit('    label: "電話 03-1234-5678"'));
  });

  it('**様式に刷られた版の字が、選んだ票の版と合っている**（印を付けた行を、外すだけにしない）', () => {
    let seen = 0;
    for (const s of samplesWithBasis()) {
      const basis = basisOf(s.raw.basis);
      assert.ok(basis !== null && !('code' in basis), s.name);
      const r = resolveBasis(basis, defaultRuleBook(), localToday());
      assert.ok(r.ok, s.name);
      const allowed = editionsOf(r.table.version, r.table.edition);
      for (const line of s.text.split('\n').filter((l) => PRINTED.test(l))) {
        const rev = PRINTED_EDITION.exec(line);
        assert.ok(rev !== null, `${s.name}: 版の字が読めない行に印がある: ${line.trim()}`);
        const printed = rev[1] ?? rev[2] ?? rev[3] ?? rev[4]!;
        assert.ok(allowed.includes(printed), `${s.name}: 刷られた版 ${printed} が票の版 ${r.table.version}（${allowed.join(' / ')}）と合わない`);
        seen += 1;
      }
    }
    assert.ok(seen >= 8, `照らした行が ${seen} 行`);
  });

  it(`**期限切れの規則票を使う見本が 1 枚も無い**（今日 = 手元の時計 ${localToday()}）`, () => {
    const today = localToday();
    const expired: string[] = [];
    for (const s of samplesWithBasis()) {
      const basis = basisOf(s.raw.basis);
      assert.ok(basis !== null && !('code' in basis), `${s.name} の basis が読めない`);
      const r = resolveBasis(basis, defaultRuleBook(), today);
      assert.ok(r.ok, `${s.name}: ${JSON.stringify(r)}`);
      for (const e of r.expired) expired.push(`${s.name}: ${e.code} ${e.date}（${r.table.id}）`);
    }
    assert.deepEqual(expired, [], `期限切れの規則票で描いた見本があります。票を一次資料と照らし直してください:\n${expired.join('\n')}`);
  });
});

/**
 * **離婚届は 2 つの版を持つ**（戸籍法施行規則 附録第 13 号の令和 7 年 5 月 26 日の版と、令和 8 年 4 月 1 日の標準様式 別紙 3）。
 * `basis.as_of` の日付だけで版が切り替わることを、リポジトリの票と見本 458 で確かめる。
 *
 * **切り替わるのは、票から作るもの（透かしの 1 行・出典・下端の 1 行・期限切れの帯）だけ。** 欄の絵は変わらない ——
 * 版ごとに欄を描き分ける鍵は、この形式にまだ無い。見本 458 は新しい版の欄を描いている。
 */
describe('離婚届の 2 つの版（as_of で切り替わる）', () => {
  const TODAY = '2026-12-23';
  const pick = (asOf: string) => {
    const r = resolveBasis({ rule: 'jp/koseki/rikon', asOf }, defaultRuleBook(), TODAY);
    assert.ok(r.ok, JSON.stringify(r));
    return r;
  };
  const sample = readFileSync(join(GALLERY, '458-離婚届.zumen.yaml'), 'utf8');
  const svgAsOf = async (asOf: string): Promise<string> =>
    render(await layout(sample.replace(/^  as_of: .*$/m, `  as_of: ${asOf}`), new Map(), { today: TODAY }), 'light', 'safe', true);

  it('**2026-03-01 なら前の版（附録第 13 号）、2026-05-01 なら新しい版（別紙 3）を選ぶ**', () => {
    const before = pick('2026-03-01');
    const after = pick('2026-05-01');
    assert.equal(before.table.version, '2025-05-26');
    assert.match(before.table.title, /附録第 13 号/);
    assert.equal(after.table.version, '2026-04-01');
    assert.equal(after.table.supersedes, '2025-05-26');
    assert.match(after.table.title, /別紙 3/);
  });

  it('**経過措置は「当分の間」で期限が無いので、前の版で描くと basis-superseded（transition-ended ではない）**', () => {
    assert.equal(pick('2026-05-01').table.transitionUntil, null);
    assert.deepEqual(pick('2026-03-01').expired, [{ code: 'basis-superseded', date: '2026-04-01' }]);
    assert.deepEqual(pick('2026-05-01').expired, []);
  });

  it('**見本 458 の as_of を変えると、透かしの 1 行・出典・下端の 1 行・帯が、選んだ版の票から出る**', async () => {
    const before = await svgAsOf('2026-03-01');
    const after = await svgAsOf('2026-05-01');
    assert.notEqual(before, after);
    assert.match(before, /2026-03-01 時点の戸籍法施行規則 附録第 13 号様式「離婚届」（令和 7 年 5 月 26 日施行）を写したもの/);
    assert.match(after, /2026-05-01 時点の戸籍届書の標準様式 別紙 3「離婚届」（令和 8 年 4 月 1 日施行）を写したもの/);
    assert.match(before, /令和 7 年法務省令第 9 号による改正後の版/);
    assert.doesNotMatch(after, /令和 7 年法務省令第 9 号/);
    assert.match(before, /規則 jp\/koseki\/rikon・2025-05-26 の版/);
    assert.match(after, /規則 jp\/koseki\/rikon・2026-04-01 の版/);
    assert.match(before, /data-name="basis-expired"/);
    assert.doesNotMatch(after, /data-name="basis-expired"/);
  });

  /** 透かし・帯・出典を除いた、欄の字（版の字は出典にも出るので、欄だけを見る）。 */
  const fieldText = (svg: string): string =>
    [...svg.replace(/<g data-name="(watermark|basis-expired|sources)"[\s\S]*?<\/g>/g, '').matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]!).join('\n');

  it('**欄も版で切り替わる**（附録第 13 号の新旧の図で違う 3 か所。要素の in_versions）', async () => {
    const before = fieldText(await svgAsOf('2026-03-01'));
    const after = fieldText(await svgAsOf('2026-05-01'));
    // (5) 未成年の子の氏名 —— 前の版は「夫が／妻が親権を行なう子」の 2 つ、新しい版は 4 つ
    for (const kid of ['父母双方が親権を行う子', '父（夫）が親権を行う子', '母（妻）が親権を行う子', '親権者の指定を求める家事審判又は家事調停の申立てがされている子']) {
      assert.ok(after.includes(kid), kid);
      assert.ok(!before.includes(kid), kid);
    }
    assert.match(before, /夫が親権を\n?行なう子/);
    assert.match(before, /妻が親権を\n?行なう子/);
    assert.doesNotMatch(after, /行なう子/);
    // 共同・単独の親権の意味を理解して合意したかのしるし —— 新しい版だけ
    assert.match(after, /真意/);
    assert.doesNotMatch(before, /真意/);
    // しるしの語 —— 新しい版は子育ての分担・親子交流・養育費、前の版（標準様式の原寸）は面会交流・養育費
    for (const mark of ['離婚後の子育ての分担について', '親子交流について']) {
      assert.ok(after.includes(mark), mark);
      assert.ok(!before.includes(mark), mark);
    }
    assert.ok(before.includes('□面会交流について取決めをしている。'));
    assert.ok(before.includes('取決め方法：（□公正証書　□それ以外）'));
    assert.ok(!after.includes('面会交流'));
    assert.ok(before.includes('子どもの養育に関する合意書作成の手引きとＱ＆Ａ'));
    // どちらの版にもある欄は、どちらにも
    for (const both of ['同　居　の　期　間', '届出人署名', '婚姻前の氏に']) {
      assert.ok(before.includes(both) && after.includes(both), both);
    }
  });

  it('**前の版では、子の欄の 4 行を区切る線と、右下のしるしの枠を描かず、左の枠を 1 段の高さに縮める**', async () => {
    const lines = (svg: string) => (svg.match(/<g data-edge="ln/g) ?? []).length;
    const before = await svgAsOf('2026-03-01');
    const after = await svgAsOf('2026-05-01');
    // 新しい版だけの線 13 本（子の欄 3・合意の欄 1・しるしの枠 8・左の下の枠 1）
    assert.equal(lines(after) - lines(before), 13);
    assert.match(after, /data-edge="ln49"/);
    assert.doesNotMatch(before, /data-edge="ln49"/);
    // 前の版では、子の欄は 1 段（y 889.7）で終わり、その線は同居の期間の段の上の線（ln2 を細くして動かしたもの）1 本だけ（per_version）
    const d = (svg: string, id: string) => new RegExp(`data-edge="${id}"[^>]*><path d="([^"]+)"`).exec(svg)?.[1] ?? '';
    assert.doesNotMatch(before, /data-edge="ln50"/);
    assert.match(d(after, 'ln50'), /1103\.7/);
    assert.match(d(before, 'ln2'), /M 37\.1 889\.7/);
    const width = (svg: string, id: string) => Number(new RegExp(`data-edge="${id}"[^>]*><path [^>]*stroke-width="([\\d.]+)"`).exec(svg)?.[1]);
    assert.ok(width(before, 'ln2') < width(after, 'ln2'), `${width(before, 'ln2')} / ${width(after, 'ln2')}`);
    assert.match(d(before, 'ln76'), /842\.5 L 497\.7 889\.7/);
    assert.match(d(after, 'ln76'), /1031\.7 L 497\.7 1103\.6/);
    // 前の版の注（どこから取ったか）
    assert.match(fieldText(before), /離婚届書様式イメージ原寸/);
    assert.match(fieldText(before), /前の版の用紙そのものではない/);
    assert.doesNotMatch(fieldText(after), /離婚届書様式イメージ原寸/);
  });

  it('**前の版の配置は標準様式の原寸のとおり**（同居の期間〜届出人署名が 1 列目の (5) の下、記入の注意と証人が 2 列目の上）', async () => {
    const at = (svg: string, label: string): { x: number; y: number } => {
      const m = new RegExp(`<text x="([\\d.]+)" y="([\\d.]+)"[^>]*>${label}<`).exec(svg);
      assert.ok(m !== null, label);
      return { x: Number(m[1]), y: Number(m[2]) };
    };
    const before = await svgAsOf('2026-03-01');
    const after = await svgAsOf('2026-05-01');
    // 新しい版：同居の期間は 2 列目の上、記入の注意は 1 列目の下
    assert.ok(at(after, '同　居　の　期　間').x > 840 && at(after, '同　居　の　期　間').y < 100);
    assert.ok(at(after, '記　入　の　注　意').x < 840 && at(after, '記　入　の　注　意').y > 1100);
    // 前の版：同居の期間は 1 列目の (5) の下、記入の注意と証人は 2 列目の上
    assert.ok(at(before, '同　居　の　期　間').x < 840 && at(before, '同　居　の　期　間').y > 889);
    assert.ok(at(before, '記　入　の　注　意').x > 840 && at(before, '記　入　の　注　意').y < 100);
    assert.ok(at(before, '証　　　　人').y < at(after, '証　　　　人').y);
  });

  it('**前の版の出典に、罫線を写した別紙 3 と、旧の標準様式のしるしの根拠（法務省の集計）が出る**', async () => {
    const before = await svgAsOf('2026-03-01');
    assert.match(before, /法務省民一第 394 号 別紙 3/);
    assert.match(before, /離婚届のチェック欄の集計結果/);
    assert.doesNotMatch(await svgAsOf('2026-05-01'), /離婚届のチェック欄の集計結果/);
  });

  it('**見本 458 そのもの（as_of を変えない）は新しい版を描き、検査の in_versions の指摘が 0**', async () => {
    assert.match(sample, /^  as_of: 2026-/m);
    const own = fieldText(render(await layout(sample, new Map(), { today: TODAY }), 'light', 'safe', true));
    assert.ok(own.includes('父母双方が親権を行う子'));
    assert.deepEqual(validate(sample, { today: TODAY }).filter((f) => f.code.startsWith('in-versions') || f.code.startsWith('per-version')), []);
  });
});

describe('明示すべき事項を持つ見本（建築確認の配置図・各階平面図）', () => {
  const TODAY = '2026-12-23';
  const sample = (no: string) => samplesWithBasis().find((s) => s.name.startsWith(`${no}-`))!;

  it('**見本 463・464 は、選んだ版の明示すべき事項をすべて図に載せている**（検査の error が 0）', () => {
    for (const no of ['463', '464']) {
      const s = sample(no);
      assert.ok(s !== undefined, `見本 ${no} が無い`);
      const errors = validate(s.text, { today: TODAY }).filter((f) => f.severity === 'error' || f.code.startsWith('basis-'));
      assert.deepEqual(errors, [], s.name);
    }
  });

  it('**見本 463 は横浜市の上書きの票を指し、国の 10 事項（表一の 8、表二（十八）（四十）の 1 ずつ）と市の 4 事項で照らされる**', () => {
    const basis = basisOf(sample('463').raw.basis);
    assert.ok(basis !== null && !('code' in basis));
    const r = resolveBasis(basis, defaultRuleBook(), TODAY);
    assert.ok(r.ok);
    assert.deepEqual(r.bases.map((t) => t.id), ['jp/mlit/kenchiku-kakunin/haichizu']);
    assert.equal(r.requires.length, 14);
    assert.ok(r.requires.some((q) => q.key === 'setsudou_43' && q.rule === 'jp/mlit/kenchiku-kakunin/haichizu'));
    assert.ok(r.requires.some((q) => q.key === 'roji' && q.label === '敷地の路地状部分の長さ及び幅員'));
  });

  it('**見本 463 から路地状部分の事項を消すと、市の事項の名前で落ちる**（上書きの票が効いている）', () => {
    const text = sample('463').text.replace(/^    roji: .*\n/m, '');
    const found = validate(text, { today: TODAY }).filter((f) => f.code === 'basis-requires-missing');
    assert.equal(found.length, 1);
    assert.match(found[0]!.message, /敷地の路地状部分の長さ及び幅員/);
  });

  it('**各階平面図の票は、2025-11-01 より前の日なら前の版（既存不適格の措置の行）で照らす**', () => {
    const before = resolveBasis({ rule: 'jp/mlit/kenchiku-kakunin/heimenzu', asOf: '2025-10-31' }, defaultRuleBook(), TODAY);
    const after = resolveBasis({ rule: 'jp/mlit/kenchiku-kakunin/heimenzu', asOf: '2025-11-01' }, defaultRuleBook(), TODAY);
    assert.ok(before.ok && after.ok);
    assert.ok(before.requires.some((q) => q.key === 'kizon_sochi') && !before.requires.some((q) => q.key === 'zochiku'));
    assert.ok(after.requires.some((q) => q.key === 'zochiku') && !after.requires.some((q) => q.key === 'kizon_sochi'));
  });
});

/**
 * **米国の連邦様式の 5 枚**（段 4。W-9・W-4・1099-NEC・OSHA 300A・301）。
 * 英語の票（題と但し書きが英語）なので、透かしの 1 行と下端の 1 行は英語で出て、下端の規則の名前に「US federal」が添う。
 */
describe('米国の連邦様式（英語の規則票の見本 5 枚）', () => {
  const TODAY = '2026-12-24';
  const US = ['425', '465', '466', '467', '468'];
  const sample = (no: string) => samplesWithBasis().find((s) => s.name.startsWith(`${no}-`))!;

  it('**5 枚とも連邦の票を指し、検査の error と basis- の指摘が 0**', () => {
    for (const no of US) {
      const s = sample(no);
      assert.ok(s !== undefined, `見本 ${no} が無い`);
      const basis = basisOf(s.raw.basis);
      assert.ok(basis !== null && !('code' in basis));
      const r = resolveBasis(basis, defaultRuleBook(), TODAY);
      assert.ok(r.ok, s.name);
      assert.deepEqual(r.table.jurisdiction, { country: 'US', level: 'federal', region: null, locality: null }, s.name);
      const errors = validate(s.text, { today: TODAY }).filter((f) => f.severity === 'error' || f.code.startsWith('basis-'));
      assert.deepEqual(errors, [], s.name);
    }
  });

  it('**新しい 4 枚は英語の票で、透かしの 1 行と下端の 1 行が英語、規則の名前に US federal が添う**', async () => {
    for (const no of ['465', '466', '467', '468']) {
      const s = sample(no);
      const svg = render(await layout(s.text, new Map(), { today: TODAY }), 'light', 'safe', true);
      const stamp = /<text data-exported="[^"]*"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1] ?? '';
      assert.match(stamp, /^Drawn under rule us\/(irs|osha)\/[a-z0-9-]+ \(US federal\), version /, s.name);
      assert.match(svg, /Copied from (Form|OSHA Form) [^<]* as of \d{4}-\d{2}-\d{2}\. Not the official form/, s.name);
      assert.match(svg, /見本 SAMPLE/, s.name);
    }
  });

  it('**OSHA 300A は、29 CFR 1904.32 が年間のまとめに求める 11 事項を図に載せ、1 つ消すと事項の名前で落ちる**', () => {
    const s = sample('467');
    const basis = basisOf(s.raw.basis);
    assert.ok(basis !== null && !('code' in basis));
    const r = resolveBasis(basis, defaultRuleBook(), TODAY);
    assert.ok(r.ok);
    assert.equal(r.requires.length, 11);
    const text = s.text.replace(/^    posting_period: .*\n/m, '');
    const found = validate(text, { today: TODAY }).filter((f) => f.code === 'basis-requires-missing');
    assert.equal(found.length, 1);
    assert.match(found[0]!.message, /posting from February 1 until April 30/);
  });

  it('**会社の名前（1904.32(b)(2)(ii)）は、様式に欄が無いことを書いた図の注を指す**', () => {
    const s = sample('467');
    assert.match(s.text, /^    company_name: company-note$/m);
    assert.match(s.text, /29 CFR 1904\.32\(b\)\(2\)\(ii\) also lists the\\ncompany’s name/);
  });

  it('**W-4 は毎年の様式で、版の日は IRS が出した日、刷られた年は edition**（as_of は写した日）', () => {
    const s = sample('465');
    assert.match(s.text, /^  as_of: 2026-12-24$/m);
    const basis = basisOf(s.raw.basis);
    assert.ok(basis !== null && !('code' in basis));
    const r = resolveBasis(basis, defaultRuleBook(), TODAY);
    assert.ok(r.ok);
    assert.equal(r.table.version, '2026-12-18');
    assert.equal(r.table.edition, '2027');
    assert.deepEqual(r.expired, []);
  });
});

/**
 * **米国の州の様式**（段 4。カリフォルニア州 EDD の Form DE 4）。
 * 「規則票に国と法域（連邦・州）を持てる」を、州の段の実在の票と見本で確かめる。下端の 1 行に、州の法域（US-CA state）が添う。
 */
describe('米国の州の様式（州の段の規則票の見本）', () => {
  const TODAY = '2026-12-25';
  const sample = () => samplesWithBasis().find((s) => s.name.startsWith('469-'))!;

  it('**見本 469 は州の段の票（US-CA）を指し、検査の error と basis- の指摘が 0**', () => {
    const s = sample();
    assert.ok(s !== undefined, '見本 469 が無い');
    const basis = basisOf(s.raw.basis);
    assert.ok(basis !== null && !('code' in basis));
    const r = resolveBasis(basis, defaultRuleBook(), TODAY);
    assert.ok(r.ok, s.name);
    assert.equal(r.table.id, 'us/ca/edd/de-4');
    assert.deepEqual(r.table.jurisdiction, { country: 'US', level: 'state', region: 'US-CA', locality: null });
    assert.equal(r.table.version, '2026-01');
    assert.equal(r.table.edition, 'Rev. 56 (1-26)');
    const errors = validate(s.text, { today: TODAY }).filter((f) => f.severity === 'error' || f.code.startsWith('basis-'));
    assert.deepEqual(errors, []);
  });

  it('**下端の 1 行の規則の名前に「US-CA state」が添い、透かしと「公式ではない」の 1 行が出る**', async () => {
    const s = sample();
    const svg = render(await layout(s.text, new Map(), { today: TODAY }), 'light', 'safe', true);
    const stamp = /<text data-exported="[^"]*"[^>]*>([^<]*)<\/text>/.exec(svg)?.[1] ?? '';
    assert.match(stamp, /^Drawn under rule us\/ca\/edd\/de-4 \(US-CA state\), version 2026-01 /);
    assert.doesNotMatch(stamp, /federal/);
    assert.match(svg, /Copied from Form DE 4 \(Rev\. 56 \(1-26\)\) as of \d{4}-\d{2}-\d{2}\. Not the official form/);
    assert.match(svg, /見本 SAMPLE/);
  });

  it('**票は著作権と再利用の条件の出典（EDD の Conditions of Use）を持ち、PDF の題を機械で見張り、見直しの期限は 2027-01-15**', () => {
    const entry = defaultRuleBook().find((e) => e.table?.id === 'us/ca/edd/de-4')!;
    assert.ok(entry !== undefined && entry.table !== null);
    assert.ok(entry.table.sources.some((x) => (x.url ?? '').includes('edd.ca.gov') && /conditions_of_use/.test(x.url ?? '')));
    assert.deepEqual(entry.table.watch.map((w) => w.kind), ['pdf-title', 'page']);
    assert.equal(entry.table.checked, '2026-12-25');
    // 改訂の回数も月も決まっていない（Rev. 54 (12-24) → 55 (1-25) → 55 (5-25) → 56 (1-26)）。年の変わり目の改訂の後の 1 月の半ばに人が照らし、ほかは週 1 回の見張りが拾う
    assert.equal(entry.table.reviewBy, '2027-01-15');
  });
});
