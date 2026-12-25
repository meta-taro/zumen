/**
 * **改正の見張りを、実際に見に行く**（`pnpm watch:rules`）。2026-12-24。
 *
 * 規則票（`rules/`）の `watch` のうち、機械で見られるもの（eCFR・IRS の様式と下書きの一覧・e-Gov 法令 API・様式の PDF の題）を取りに行き、
 * 票を照らした時点の値（`seen`）と比べる。読んで比べる所は `src/watch.ts`（テストは手元の写しで回す。ここだけが網に出る）。
 * **票は `rules/` の YAML から直接読む**（写しの `src/rules-bundle.ts` ではなく）。`--apply` で票を書き換えたら、写しも書き直す。
 *
 * ```
 * pnpm watch:rules                         # 一覧を出すだけ
 * pnpm watch:rules --apply                 # 変わった票（と、題が同じでも PDF の見出しが動いた票）の review_by を今日の前の日にし、写しを書き直す（その日から帯が出る）
 * pnpm watch:rules --json <書き出し先>      # 結果を JSON で（定時のジョブが artifact に残し、次の回へ渡す）
 * pnpm watch:rules --previous <JSON> ...   # 前の回の結果（新しい順に 2 つ）。3 回続けて見に行けなかった票を挙げる
 * pnpm watch:rules --stuck <書き出し先>     # 3 回続けて見に行けなかった票の置き場所を JSON の配列で（定時のジョブが読む）
 * ```
 *
 * 終わり方（`src/watch.ts` の `exitCodeOf`）：変わった 1、見に行けなかっただけ 2、両方 3、どちらも無し 0。
 * **この道具そのものが例外で落ちたら 4**（見張りの結果ではない。定時のジョブはそう言って落ちる）。
 * 3 回続けて見に行けなかった票は一覧の最後に名前で出す。**review_by を早めるのは `--apply` のときだけ**で、
 * 定時のジョブは票を書き換えない —— 手元で、前の 2 回の run の artifact を取り（`gh run download <id> -n watch-result`）、
 * `pnpm watch:rules --apply --previous <新しい回>/watch-result.json <その前>/watch-result.json` で早める（仕様 §3.0.32「改正の見張り」）。
 * **見に行けなかったものを「変わっていない」と扱わない。**
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { localToday, ruleBookOf } from '../src/basis.ts';
import { bumpReviewBy, exitCodeOf, failedThreeTimes, flagMovedHeaders, watchBook } from '../src/watch.ts';
import { bundleText, ruleFiles } from './rules.mjs';

/** 名乗りは道具の名前だけ（使う人の名前・連絡先を外へ出さない）。eCFR は圧縮を求める。 */
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; zumen-rule-watch)',
  accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
  'accept-encoding': 'gzip, deflate',
};

/**
 * 取りに行く。**1 回落ちただけで「見に行けなかった」にしない**（3 回まで。最後の回のあとは待たない）。
 * 返りの `Last-Modified` ・ `ETag` も控える（PDF の題の見張りが、補助として結果に残す）。
 * **PDF は latin1（1 字 ＝ 1 バイト）で読む** —— UTF-16（FE FF）で書いた Info の題を、UTF-8 として読むと戻せなくなるため。
 */
export async function fetchText(url, tries = 3, wait = 1500) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const pdf = /application\/pdf/i.test(res.headers.get('content-type') ?? '') || /\.pdf$/i.test(new URL(url).pathname);
      const body = pdf ? Buffer.from(await res.arrayBuffer()).toString('latin1') : await res.text();
      return { body, lastModified: res.headers.get('last-modified'), etag: res.headers.get('etag') };
    } catch (e) {
      last = e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, wait * (i + 1)));
    }
  }
  throw last;
}

/**
 * 見張りを 1 回回す。`root` はリポジトリの置き場所（テストは一時の置き場所を渡す）。
 * 返すのは結果・終わり方・書き換えた票・知らせ（書き換えられなかった票など）。
 */
export async function runWatch({ root, fetcher, apply = false, today = localToday(), previous = [] }) {
  const rulesDir = join(root, 'rules');
  const files = ruleFiles(rulesDir);
  // PDF の題が同じでも、見出し（Last-Modified・ETag）が前の回から動いたものは、人が開く（manual）
  const results = flagMovedHeaders(await watchBook(ruleBookOf(files), fetcher), previous);
  const changed = [...new Set(results.filter((r) => r.status === 'changed').map((r) => r.path))];
  // 題が同じでも見出しが基準から動いた PDF（人が開く）。--apply では「変わった」と同じく review_by を前の日にする（照らして checked を進めるまで帯が出る）
  const moved = [...new Set(results.filter((r) => r.reason === 'pdf-headers-moved').map((r) => r.path))];
  const stuck = failedThreeTimes(results, previous);
  const bumped = [];
  const warnings = [];
  if (apply) {
    for (const path of [...new Set([...changed, ...moved, ...stuck])]) {
      const b = bumpReviewBy(files[path], today);
      if (b.changed) {
        writeFileSync(join(rulesDir, path), b.text);
        bumped.push(path);
      } else if (!b.already) {
        warnings.push(`rules/${path} の review_by を書き換えられませんでした（「review_by: YYYY-MM-DD」の形の行が無い）。手で前の日にしてください`);
      }
    }
    if (bumped.length > 0) writeFileSync(join(root, 'src', 'rules-bundle.ts'), bundleText(rulesDir));
  }
  return { results, exitCode: exitCodeOf(results), changed, moved, stuck, bumped, warnings };
}

async function main() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const args = process.argv.slice(2);
  /** その印の後ろの値（次の `--` の印まで）。 */
  const after = (flag) => {
    const i = args.indexOf(flag);
    if (i === -1) return [];
    const rest = args.slice(i + 1);
    const end = rest.findIndex((a) => a.startsWith('--'));
    return end === -1 ? rest : rest.slice(0, end);
  };
  const previous = after('--previous').map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const jsonOut = after('--json')[0];
  const out = await runWatch({ root, fetcher: (u) => fetchText(u), apply: args.includes('--apply'), previous });
  const mark = { changed: '変わった', same: '同じ', failed: '見に行けなかった', manual: '人が見る' };
  for (const r of out.results) {
    const what = r.source.kind === 'page' ? r.source.url : `${r.source.kind} ${r.url}`;
    const values = r.status === 'manual' ? '' : `（照合時 ${r.seen ?? 'なし'} → いま ${r.now ?? (r.status === 'failed' ? '?' : 'なし')}）`;
    const h = (x) => `Last-Modified ${x.lastModified ?? 'なし'} ／ ETag ${x.etag ?? 'なし'}`;
    // 基準（headers）と、その回に見た値（observedHeaders）を取り違えないように、どちらも名前を付けて出す
    const extra =
      r.reason === 'pdf-headers-moved'
        ? `\t（見出しが基準から動いた：基準 ${h(r.headers)} → いま ${h(r.observedHeaders)}。PDF を開いて照らし、票の checked を進めると基準を取り直す）`
        : r.headers || r.observedHeaders
          ? `\t（${[r.headers ? `基準 ${h(r.headers)}` : null, r.observedHeaders ? `いま ${h(r.observedHeaders)}` : null].filter(Boolean).join(' ／ ')}）`
          : '';
    console.log(`${mark[r.status]}\t${r.rule}\t${what}${values}${r.reason ? `\t${r.reason}` : ''}${extra}`);
    for (const c of r.compare) console.log(`\t照らす資料: ${c}`);
  }
  for (const p of out.moved) console.log(`見出しが動いた（題は同じ）\trules/${p}（PDF を開いて版の字を照らす。--apply で review_by を前の日にする）`);
  for (const p of out.stuck) console.log(`3 回続けて見に行けなかった\trules/${p}（ロードマップ §4.3。review_by を前の日にして照らし直す）`);
  for (const p of out.bumped) console.error(`review_by を前の日にしました: rules/${p}（照らし直して checked・review_by・seen を進めてください）。写し src/rules-bundle.ts も書き直しました`);
  for (const w of out.warnings) console.error(`警告: ${w}`);
  if (jsonOut !== undefined) writeFileSync(jsonOut, JSON.stringify(out.results, null, 2));
  const stuckOut = after('--stuck')[0];
  if (stuckOut !== undefined) writeFileSync(stuckOut, JSON.stringify(out.stuck));
  const n = (s) => out.results.filter((r) => r.status === s).length;
  console.error(`見た情報源 ${out.results.length}（変わった ${n('changed')} ／ 見に行けなかった ${n('failed')} ／ 人が見る ${n('manual')}）`);
  process.exitCode = out.exitCode;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // **道具そのものの失敗は 4**（変わった・見に行けなかった、と取り違えさせない）
  main().catch((e) => {
    console.error(`watch-rules が落ちました（見張りの結果ではありません）: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
    process.exitCode = 4;
  });
}
