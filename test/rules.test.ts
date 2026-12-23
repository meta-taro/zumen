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

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 票の版（`2024-03`）を、様式に刷られる版の書き方に（`March 2024` ・ `3-2024`）。 */
function editionsOf(version: string): string[] {
  const [y, m] = version.split('-').map(Number) as [number, number];
  return [`${MONTHS[m - 1]} ${y}`, `${m}-${y}`];
}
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
  it('**公的様式の見本 4 枚が basis を持つ**', () => {
    const names = samplesWithBasis().map((s) => s.name.replace(/-.*/, ''));
    for (const n of ['418', '421', '422', '425']) assert.ok(names.includes(n), `見本 ${n} に basis が無い`);
  });

  it('**basis を持つ見本に、手で書いた日付が残っていない**（as_of の 1 か所だけ。和暦・版の字も拾う。透かしの note も書かない）', () => {
    for (const s of samplesWithBasis()) {
      const dates = s.text
        .split('\n')
        .filter((line) => !PRINTED.test(line))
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
      const allowed = editionsOf(r.table.version);
      for (const line of s.text.split('\n').filter((l) => PRINTED.test(l))) {
        const rev = /Rev\.\s*([A-Za-z]+ \d{4}|\d{1,2}-\d{4})/.exec(line);
        assert.ok(rev !== null, `${s.name}: 版の字が読めない行に印がある: ${line.trim()}`);
        assert.ok(allowed.includes(rev[1]!), `${s.name}: 刷られた版 ${rev[1]} が票の版 ${r.table.version}（${allowed.join(' / ')}）と合わない`);
        seen += 1;
      }
    }
    assert.ok(seen >= 2, `照らした行が ${seen} 行`);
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
