/**
 * **規則票（`rules/`）を、描く側が読める形に写す**（`src/rules-bundle.ts`）。
 *
 * 描く道具は手元の Node だけでなく、画面（ブラウザ）と、取り込む側（`dist/`）でも動く。
 * どこでもファイルを読めるわけではないので、票の YAML を字のまま 1 つのモジュールに写す。
 * **正本は `rules/` の YAML。** 写しは手で直さない。
 *
 * 字は ASCII に逃がす（`\uXXXX`）。文言の置き場所の検査（日本語の字は文言表だけに置く）に、
 * 票の中身を文言として数えさせないため —— 票はデータであって、画面の文言ではない。
 *
 * `pnpm rules` で書き、`--check` で写しが古くないかだけを見る（`pnpm gallery` の頭で書く）。
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const RULES = join(root, 'rules');
const OUT = join(root, 'src', 'rules-bundle.ts');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return walk(path);
    return /\.ya?ml$/.test(e.name) ? [path] : [];
  });
}

const ascii = (s) => s.replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** 票の字を集める（置き場所 → YAML の字）。`pnpm watch:rules` も、写しではなくここから読む。 */
export function ruleFiles(rulesDir = RULES) {
  const names = walk(rulesDir)
    .map((path) => relative(rulesDir, path).split(sep).join('/'))
    .sort();
  return Object.fromEntries(names.map((name) => [name, readFileSync(join(rulesDir, name), 'utf8')]));
}

/** 写しの字。`rulesDir` を渡せば、その置き場所の票から作る（テスト用）。 */
export function bundleText(rulesDir = RULES) {
  const rows = Object.entries(ruleFiles(rulesDir)).map(([name, text]) => `  ${ascii(JSON.stringify(name))}: ${ascii(JSON.stringify(text))},`);
  return [
    '/**',
    ' * **規則票の写し。手で直さない。** 正本は `rules/` の YAML で、`pnpm rules` が書く（`scripts/rules.mjs`）。',
    ' */',
    'export const RULE_FILES: Readonly<Record<string, string>> = {',
    ...rows,
    '};',
    '',
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const want = bundleText();
  let have = '';
  try {
    have = readFileSync(OUT, 'utf8');
  } catch {
    // 写しがまだ無い（初めて書く）
  }
  if (process.argv.includes('--check')) {
    if (have !== want) {
      console.error('src/rules-bundle.ts が rules/ と合っていません。pnpm rules で写し直してください。');
      process.exitCode = 1;
    }
  } else if (have !== want) {
    writeFileSync(OUT, want);
    console.log(`規則票 ${want.split('\n').filter((l) => l.startsWith('  "')).length} 枚を src/rules-bundle.ts へ写しました。`);
  } else {
    console.log('規則票の写しは rules/ と合っています。');
  }
}
