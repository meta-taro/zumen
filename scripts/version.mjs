/**
 * **版を 4 か所いっぺんに上げる。**
 *
 *     pnpm version:set 0.2.0
 *
 * ## なぜ道具にするか
 *
 * 版は 4 か所に書いてある。0.0.0 → 0.1.0 のとき、**3 か所しか直さなかった。**
 * `Cargo.lock` の中の自分自身の版が残り、CI が `--locked` で落ちた。
 *
 * 手元の `pnpm test` は通っていた（Rust を見ていないため）。
 * **気づくのは CI で、しかも「型と借用を見る」という名前の段**なので、
 * 版の話だと分かりにくい。
 *
 * `test/version.test.ts` が**結果の一致**を見張るので、
 * 手で直しても構わない。この道具は手間を減らすだけ。
 *
 * ## 記録も一緒に動かす
 *
 * `CHANGELOG.md` の「未リリース」を、その版の欄へ移す。
 * **記録の無い版を配らない**ため（`zumen_about` が返すのはこの記録）。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const next = process.argv[2];
if (next === undefined || !/^\d+\.\d+\.\d+$/.test(next)) {
  console.error('使い方: pnpm version:set <x.y.z>');
  console.error('  例) pnpm version:set 0.2.0');
  process.exit(2);
}

function edit(name, change) {
  const path = join(ROOT, name);
  const before = readFileSync(path, 'utf8');
  const after = change(before);
  if (after === before) {
    // **もうその版になっているなら、飛ばす**（2026-10-07）。途中まで手で上げた版の続きを
    // このコマンドで揃えられないと、package.json だけ 0.5.0・殻は 0.4.0 のまま残った。
    if (alreadyAt(name, before)) {
      console.log(`  ${name}（もう ${next}）`);
      return;
    }
    console.error(`${name} を書き換えられませんでした。手で直してください。`);
    process.exit(1);
  }
  writeFileSync(path, after);
  console.log(`  ${name}`);
}

/** その版がもう書いてあるか（CHANGELOG はその版の見出しがあるか）。 */
function alreadyAt(name, text) {
  if (name === 'CHANGELOG.md') return new RegExp(`^## ${next.replace(/\./g, '\\.')} — `, 'm').test(text);
  if (name === 'src-tauri/Cargo.toml') return text.includes(`version = "${next}"`);
  return new RegExp(`^\\s*"version":\\s*"${next.replace(/\./g, '\\.')}"`, 'm').test(text);
}

console.log(`版を ${next} にします。`);

// 1. package.json — 先頭の "version" だけ。依存の版を触らない。
edit('package.json', (text) => text.replace(/^(\s*"version":\s*")[^"]+(")/m, `$1${next}$2`));

// 1b. packages/zumen-mcp/package.json — MCP だけの包み。本体と同じ版で出す。
edit('packages/zumen-mcp/package.json', (text) => text.replace(/^(\s*"version":\s*")[^"]+(")/m, `$1${next}$2`));

// 1c. packages/zumen-mcp/server.json — MCP Registry に出す名乗り。本体の版と、包みの版の 2 か所。
edit('packages/zumen-mcp/server.json', (text) =>
  text.replace(/"version": "[^"]+"/g, `"version": "${next}"`),
);

// 2. src-tauri/tauri.conf.json
edit('src-tauri/tauri.conf.json', (text) =>
  text.replace(/^(\s*"version":\s*")[^"]+(")/m, `$1${next}$2`),
);

// 3. src-tauri/Cargo.toml — [package] の version。依存の版を触らない。
edit('src-tauri/Cargo.toml', (text) => text.replace(/^version = "[^"]+"/m, `version = "${next}"`));

// 4. src-tauri/Cargo.lock — cargo に書かせる。**手で書くと形が崩れる。**
console.log('  src-tauri/Cargo.lock');
execFileSync('cargo', ['update', '-p', 'zumen', '--offline'], {
  cwd: join(ROOT, 'src-tauri'),
  stdio: 'inherit',
});

// 5. CHANGELOG.md — 「未リリース」をこの版へ移し、空の「未リリース」を上に置く。
// **その機械の日付**で書く。`toISOString()` は UTC なので、
// 日本時間の朝に叩くと前日になる（実際になった）。
const today = new Intl.DateTimeFormat('sv-SE').format(new Date());
edit('CHANGELOG.md', (text) => {
  /**
   * **中身のある「未リリース」を選ぶ**（2026-09-24。ここで 2 回続けて崩した）。
   *
   * 前は最初に見つけた `## 未リリース` に入れていた。ところが版を上げた直後の
   * CHANGELOG には**空の「未リリース」が先頭に残っている**ので、
   * そこへ新しい版の見出しが入り、**中身を書いたほうが下に取り残される** ——
   * `## 未リリース` / `## 0.3.2` / `## 未リリース`（中身）という並びになった。
   *
   * **次の `## ` までに中身がある「未リリース」**を選ぶ。どれも空なら最初のものでよい。
   */
  const found = [...text.matchAll(/^## 未リリース$/gm)];
  if (found.length === 0) return text;
  const withBody = found.find((one) => {
    const rest = text.slice(one.index + one[0].length);
    const body = rest.slice(0, rest.search(/^## /m) === -1 ? rest.length : rest.search(/^## /m));
    return body.trim().length > 0;
  });
  const at = (withBody ?? found[0]).index;
  const moved = `${text.slice(0, at)}## 未リリース\n\n## ${next} — ${today}${text.slice(at + '## 未リリース'.length)}`;
  // **空の「未リリース」が 2 つ並ばないようにする。**
  // 前の版を上げたときの空きが残っていると、その下にもう 1 つ増える。
  return moved.replace(/## 未リリース\n\n(?=## 未リリース\n)/g, '');
});

console.log(`\n版を ${next} にしました。**CHANGELOG.md の中身を確かめてください** —`);
console.log('「未リリース」に何も無かった場合、空の欄ができています。');
console.log('確かめ方: pnpm test（4 か所の一致と、記録に載っているかを見ます）');

// **README と紹介ページが新しい版に追いついているか**も、ここで見る（2026-12-15）。
// 0.8.0 で README だけ「次の版から」のまま残った。外れていたら、ここで 1 で終わる。
console.log('');
try {
  execFileSync('node', [join(ROOT, 'scripts/release-check.mjs'), next], { stdio: 'inherit' });
} catch {
  console.error(`\nREADME か紹介ページが v${next} に追いついていません。直してから、もう一度 pnpm release:check ${next}`);
  process.exit(1);
}
