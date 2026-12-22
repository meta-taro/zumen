/**
 * **版を出す前に、README と紹介ページ（LP）が新しい版に追いついているかを確かめる。**
 *
 *     pnpm release:check            # package.json の版で確かめる
 *     pnpm release:check 0.9.0      # 版を指定する
 *
 * ## なぜ道具にするか
 *
 * 0.8.0 で mac の配布物が 1 本（Apple シリコンと Intel の両方）になった。
 * 紹介ページは「v0.8.0 から」に直したのに、README は「次の版から」のまま残った。
 * **覚えていたら見る、では漏れる。** 版を上げる手順（`pnpm version:set`）と、
 * タグを打ったときの CI（`.github/workflows/release.yml` の `check`）の両方で走らせる。
 *
 * ## 何を見るか
 *
 * 機械で確かめられるもの —— 外れていたら 1 で終わる（CI ではリリースを止める）。
 *
 * 1. 版数：package.json の版が、指定した版と同じ
 * 2. 記録：CHANGELOG.md にその版の見出し（`## x.y.z — 日付`）がある
 * 3. 先の話：README・紹介ページ・入れ方の文書に「次の版から」の類が残っていない
 *    （出した時点で、その「次の版」は今の版か過去の版になっている）
 * 4. 行き先：ダウンロードの行き先が、特定の古い版のタグを指していない（latest か、その版）
 * 5. 先の版数：README・紹介ページが、出す版より新しい版数を書いていない
 *
 * 機械で確かめられないもの —— 人が見る一覧として出す（止めない）。
 *
 * 6. 画面の写真：紹介ページと README が載せている画面の写真のうち、
 *    写真より後に画面の実装（`src/` の GUI・`src-tauri/`）が変わったもの
 * 7. 機能の説明：CHANGELOG のその版の「できることが増えます」が、紹介ページにも出ているか
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => readFileSync(join(ROOT, name), 'utf8');

const pkgVersion = JSON.parse(read('package.json')).version;
const version = process.argv[2] ?? pkgVersion;
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('使い方: pnpm release:check [x.y.z]');
  process.exit(2);
}

/** 人が読む README・紹介ページ・入れ方の文書。 */
const DOCS = ['README.md', 'README.ja.md', 'site/index.html', 'site/en/index.html', 'docs/install.md'].filter((name) =>
  existsSync(join(ROOT, name)),
);

const failures = [];
const fail = (msg) => failures.push(msg);

// 1. 版数
if (pkgVersion !== version) fail(`package.json の版は ${pkgVersion}（出す版は ${version}）。pnpm version:set ${version} を先に。`);

// 2. 記録
if (!new RegExp(`^## ${version.replace(/\./g, '\\.')} — `, 'm').test(read('CHANGELOG.md'))) {
  fail(`CHANGELOG.md に「## ${version} — 日付」の見出しがありません。`);
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const cmp = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

for (const name of DOCS) {
  const text = read(name);
  // 3. 先の話
  for (const m of text.matchAll(/次の版から|次の版で|次の版では|from the next release|in the next release|next release will/gi)) {
    fail(`${name}:${lineOf(text, m.index)} に「${m[0]}」が残っています。出す版で本当になったなら「v${version} から」に、まだなら消してください。`);
  }
  // 4. 行き先
  for (const m of text.matchAll(/releases\/(?:download|tag)\/v(\d+\.\d+\.\d+)/g)) {
    if (m[1] !== version) fail(`${name}:${lineOf(text, m.index)} のダウンロードの行き先が v${m[1]} を指しています（latest か v${version} に）。`);
  }
  // 5. 先の版数
  for (const m of text.matchAll(/\bv(\d+\.\d+\.\d+)\b/g)) {
    if (cmp(m[1], version) > 0) fail(`${name}:${lineOf(text, m.index)} に出す版より新しい v${m[1]} が書いてあります。`);
  }
}

// ---- 人が見る一覧（止めない） ----------------------------------------------
const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};
const lastTime = (path) => Number(git('log', '-1', '--format=%ct', '--', path) || 0);

// 6. 画面の写真：紹介ページと README が載せている readme/*.png
const shots = new Set();
for (const name of DOCS) {
  for (const m of read(name).matchAll(/readme\/([\w.-]+\.(?:png|jpg|webp))/g)) shots.add(m[1]);
}
const uiTime = Math.max(lastTime('src-tauri'), lastTime('src/gui'), lastTime('src/app'));
const staleShots = [...shots].filter((file) => {
  const path = existsSync(join(ROOT, 'docs/readme', file)) ? `docs/readme/${file}` : `site/readme/${file}`;
  const t = lastTime(path);
  return t > 0 && uiTime > t;
});

// 7. 機能の説明：その版の「できることが増えます」の見出しを抜き出す
const changelog = read('CHANGELOG.md');
const head = changelog.search(new RegExp(`^## ${version.replace(/\./g, '\\.')} — `, 'm'));
const features = [];
if (head >= 0) {
  const rest = changelog.slice(head + 1);
  const end = rest.search(/^## /m);
  const section = end === -1 ? rest : rest.slice(0, end);
  const grow = section.search(/^### できることが増えます/m);
  if (grow >= 0) {
    const sub = section.slice(grow + 1);
    const stop = sub.search(/^### /m);
    for (const m of (stop === -1 ? sub : sub.slice(0, stop)).matchAll(/^- \*\*(.+?)\*\*/gm)) features.push(m[1]);
  }
}

console.log(`\nzumen v${version} の README・紹介ページの確かめ`);
console.log(`  見た文書: ${DOCS.join(' / ')}`);
if (failures.length === 0) console.log('  機械で見られるもの（版数・記録・先の話・行き先・先の版数）: 合っています');
else {
  console.log(`  **外れています（${failures.length} 件）。直すまで出さないでください。**`);
  for (const f of failures) console.log(`  - ${f}`);
}
console.log('\n人が見るもの（止めません。出す前に目で確かめてください）');
console.log(
  staleShots.length === 0
    ? '  - 画面の写真: 写真より後に画面の実装は変わっていません'
    : `  - 画面の写真: 写真より後に画面の実装が変わっています —— ${staleShots.join('、')}（撮り直すか、変わっていないことを確かめる）`,
);
if (features.length === 0) console.log('  - 機能の説明: この版の「できることが増えます」はありません');
else {
  console.log('  - 機能の説明: この版で増えたことが、紹介ページの説明に出ているか');
  for (const f of features) console.log(`      ・${f}`);
}
console.log('  - 入れ方: 紹介ページと docs/install.md の手順が、この版の配布物の名前と合っているか');

process.exit(failures.length === 0 ? 0 : 1);
