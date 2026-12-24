/**
 * **改正の見張りを、実際に見に行く**（`pnpm watch:rules`）。2026-12-24。
 *
 * 規則票（`rules/`）の `watch` のうち、機械で見られるもの（eCFR・IRS の様式と下書きの一覧・e-Gov 法令 API）を取りに行き、
 * 票を照らした時点の値（`seen`）と比べる。読んで比べる所は `src/watch.ts`（テストは手元の写しで回す。ここだけが網に出る）。
 *
 * ```
 * pnpm watch:rules            # 一覧を出すだけ
 * pnpm watch:rules --apply    # 変わった票の review_by を今日にする（照らし直すまで、その票で描いた図に帯が出る）
 * pnpm watch:rules --json     # 機械が読む形で
 * ```
 *
 * 終わり方：変わったものがあれば 1、見に行けなかったものだけなら 2、どちらも無ければ 0。
 * **見に行けなかったものを「変わっていない」と扱わない**（一覧に出し、終わり方でも分ける）。
 * 3 回続けて見に行けなかったら review_by を今日にする決まり（ロードマップ §4.3）は、前回の結果を持つ場所（定時のジョブ）がまだ無いので、ここではやらない。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defaultRuleBook, localToday } from '../src/basis.ts';
import { bumpReviewBy, watchBook } from '../src/watch.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const asJson = args.includes('--json');

/** 名乗りは道具の名前だけ（使う人の名前・連絡先を外へ出さない）。eCFR は圧縮を求める。 */
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; zumen-rule-watch)',
  accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
  'accept-encoding': 'gzip, deflate',
};

/** 取りに行く。**1 回落ちただけで「見に行けなかった」にしない**（3 回まで、間を空けて）。 */
async function fetchText(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw last;
}

const results = await watchBook(defaultRuleBook(), fetchText);
const today = localToday();

if (asJson) {
  console.log(JSON.stringify(results, null, 2));
} else {
  const mark = { changed: '変わった', same: '同じ', failed: '見に行けなかった', manual: '人が見る' };
  for (const r of results) {
    const what = r.source.kind === 'page' ? r.source.url : `${r.source.kind} ${r.url}`;
    const values = r.status === 'manual' ? '' : `（照合時 ${r.seen ?? 'なし'} → いま ${r.now ?? (r.status === 'failed' ? '?' : 'なし')}）`;
    console.log(`${mark[r.status]}\t${r.rule}\t${what}${values}${r.reason ? `\t${r.reason}` : ''}`);
    for (const c of r.compare) console.log(`\t照らす資料: ${c}`);
  }
}

const changed = [...new Set(results.filter((r) => r.status === 'changed').map((r) => r.path))];
const failed = results.filter((r) => r.status === 'failed');
if (apply) {
  for (const path of changed) {
    const file = join(ROOT, 'rules', path);
    const before = readFileSync(file, 'utf8');
    const after = bumpReviewBy(before, today);
    if (after !== before) {
      writeFileSync(file, after);
      console.error(`review_by を ${today} にしました: rules/${path}（照らし直して checked・review_by・seen を進めてください。写しは pnpm rules）`);
    }
  }
}
if (!asJson) console.error(`見た情報源 ${results.length}（変わった ${results.filter((r) => r.status === 'changed').length} ／ 見に行けなかった ${failed.length} ／ 人が見る ${results.filter((r) => r.status === 'manual').length}）`);
process.exitCode = changed.length > 0 ? 1 : failed.length > 0 ? 2 : 0;
