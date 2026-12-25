#!/usr/bin/env node
/**
 * 公開リポに、人の名前・社内の呼び名・「誰が言ったか」を残さないための検査。
 * 書き込み前のフック（scripts/write-guard-hook.mjs）と git のフック（.githooks/）が同じ決まりを使う。
 *
 *   node scripts/write-guard.mjs staged          足した行に一覧の語が無いか（pre-commit）
 *   node scripts/write-guard.mjs commit-msg <file>  commit の文（commit-msg）
 *   node scripts/write-guard.mjs require-words   語の一覧が空なら失敗（pre-push）
 *
 * 一覧そのものが人の名前なのでリポに置けない。手元の 2 つから読む：
 *   ~/.claude/deny-words.txt（1 行 1 つの正規表現。ZUMEN_DENY_WORDS_FILE で差し替え）
 *   リポ直下の .private-deny-words（1 行 1 語、そのままの文字）
 * 見つけた語は出さない。出すのは場所と「何番目の語か」だけ（フックの出力も画面や記録に残るため）。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 「誰が言ったか」の形：人や役割を指す語に続く指示・依頼・要望・指摘。
// 語の前を絞るのは、分野の言葉（検証器の指摘・薬剤メーカーの指示）まで止めないため。
const WHO = ['人', '者', 'さん', '様', '氏', '主', '長', '側', '席', 'チーム', 'セッション', 'ユーザー', '客', '担当', '#\\d+'];
const SOURCE_RE = new RegExp(`(${WHO.join('|')})\\s?の(${['指示', '依頼', '要望', '指摘'].join('|')})(?!(図|書|線|標識|記号|説明))`);
const DATE_ONLY_RE = /[（(]\d{4}-\d{2}(-\d{2})?[）)]/;

const SLASH = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.rs', '.css', '.swift', '.kt']);
const HASH = new Set(['.sh', '.bash', '.yml', '.yaml', '.toml', '.py', '.rb']);
const MARKUP = new Set(['.html', '.svg', '.xml', '.vue']);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const usable = (text) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

/** 手元の一覧は grep -E の形、リポ直下の一覧はそのままの文字で書かれているので、読み方を分ける。 */
export function parseWords(regexText, fixedText) {
  return [...usable(regexText).map((l) => new RegExp(l)), ...usable(fixedText).map((l) => new RegExp(escapeRe(l)))];
}

export function loadWords(repoRoot) {
  const home = process.env.ZUMEN_DENY_WORDS_FILE ?? join(homedir(), '.claude', 'deny-words.txt');
  const fixed = repoRoot ? join(repoRoot, '.private-deny-words') : '';
  const read = (f) => (f && existsSync(f) ? readFileSync(f, 'utf8') : '');
  return parseWords(read(home), read(fixed));
}

// 見本と規則票のコメントは、一次資料の書き写しと分野の注で、開発の経緯ではないので数えない。
const CONTENT_RE = /(^|\/)(examples|rules)\//;

function commentKind(path) {
  if (CONTENT_RE.test(path)) return null;
  const ext = extname(path).toLowerCase();
  if (SLASH.has(ext)) return 'slash';
  if (HASH.has(ext) || (!ext && /(^|\/)\.githooks\//.test(path))) return 'hash';
  if (MARKUP.has(ext)) return 'markup';
  return null;
}

function isComment(kind, line) {
  const t = line.trim();
  if (kind === 'slash') return /^(\/\/|\/\*|\*)/.test(t) || /\s\/\/\s/.test(line);
  if (kind === 'hash') return (t.startsWith('#') && !t.startsWith('#!')) || /\s#\s/.test(line);
  if (kind === 'markup') return t.includes('<!--');
  return false;
}

export function commentLines(path, text) {
  const kind = commentKind(path);
  if (!kind) return [];
  return text
    .split('\n')
    .map((t, i) => ({ line: i + 1, text: t }))
    .filter((c) => isComment(kind, c.text));
}

function hitWord(text, words) {
  const i = words.findIndex((re) => re.test(text));
  return i < 0 ? null : `deny-word#${i + 1}`;
}

/** 前からある行まで止めると、古い行を直すまで同じファイルに何も書けなくなるので、新しい行だけを照らす。 */
export function writeProblems({ path, oldText, newText, words }) {
  const before = new Set(oldText.split('\n'));
  const fresh = (t) => !before.has(t);
  const problems = [];
  newText.split('\n').forEach((t, i) => {
    if (!fresh(t)) return;
    const rule = hitWord(t, words);
    if (rule) problems.push({ rule, line: i + 1 });
  });
  for (const c of commentLines(path, newText).filter((c) => fresh(c.text))) {
    if (SOURCE_RE.test(c.text)) problems.push({ rule: 'comment-source', line: c.line });
    if (DATE_ONLY_RE.test(c.text)) problems.push({ rule: 'comment-date', line: c.line });
  }
  return problems;
}

/** 続いたコメントの行は 1 つに数える。commit の文には、この 1 つごとに意図を 1 行書くため。 */
export function addedCommentBlocks(diff) {
  const blocks = [];
  let file = '';
  let next = 0;
  let last = -2;
  for (const row of diff.split('\n')) {
    if (row.startsWith('+++ ')) {
      file = row.replace(/^\+\+\+ (b\/)?/, '');
      last = -2;
      continue;
    }
    const hunk = /^@@ -\S+ \+(\d+)/.exec(row);
    if (hunk) {
      next = Number(hunk[1]);
      continue;
    }
    if (!row.startsWith('+') || file === '/dev/null') continue;
    const kind = commentKind(file);
    if (kind && isComment(kind, row.slice(1))) {
      if (next !== last + 1) blocks.push({ file, line: next });
      last = next;
    }
    next += 1;
  }
  return blocks;
}

const TRAILER_RE = /^[A-Za-z-]+: \S/;
const INTENT_RE = /^コメントの意図[:：]\s*$/;

export function messageProblems(message, { words, blocks }) {
  const lines = message.split('\n').filter((l) => !l.startsWith('#'));
  const subject = lines[0] ?? '';
  if (/^(Merge|Revert) /.test(subject)) return [];
  const problems = [];
  lines.forEach((t, i) => {
    const rule = hitWord(t, words);
    if (rule) problems.push({ rule, line: i + 1 });
    if (SOURCE_RE.test(t)) problems.push({ rule: 'message-source', line: i + 1 });
  });
  const at = lines.findIndex((l) => INTENT_RE.test(l.trim()));
  const intents = [];
  if (at >= 0) {
    for (const l of lines.slice(at + 1)) {
      if (!l.startsWith('- ')) break;
      intents.push(l);
    }
  }
  const body = lines
    .slice(1, at >= 0 ? at : undefined)
    .filter((l) => l.trim() && !TRAILER_RE.test(l.trim()));
  if (body.length === 0) problems.push({ rule: 'no-body', line: 1 });
  const explained = intents.filter((l) => l.includes('→')).length;
  if (explained !== blocks.length) problems.push({ rule: 'comment-intent', line: at + 1, want: blocks.length, got: explained });
  return problems;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function report(title, problems, hint) {
  if (problems.length === 0) return 0;
  console.error(`NG ${title}（語は伏せる）:`);
  for (const p of problems.slice(0, 20)) {
    const extra = p.want === undefined ? '' : ` 意図 ${p.got} 行 / コメント ${p.want} 個`;
    console.error(`  ${p.where ?? ''}${p.line ? `:${p.line}` : ''} ${p.rule}${extra}`);
  }
  console.error(hint);
  return 1;
}

const HINT_INTENT =
  '「誰が言ったか」ではなく「なぜ要るか」を書く。コメントを足したら、文に「コメントの意図:」の節を置き、1 つごとに「- ファイル:行 → なぜ要るか」を 1 行書く。';

function staged() {
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const words = loadWords(root);
  const problems = [];
  let file = '';
  let next = 0;
  for (const row of git(['diff', '--cached', '-U0', '--no-color']).split('\n')) {
    if (row.startsWith('+++ ')) file = row.replace(/^\+\+\+ (b\/)?/, '');
    const hunk = /^@@ -\S+ \+(\d+)/.exec(row);
    if (hunk) next = Number(hunk[1]);
    else if (row.startsWith('+') && !row.startsWith('+++ ')) {
      const rule = hitWord(row.slice(1), words);
      if (rule) problems.push({ rule, where: file, line: next });
      next += 1;
    }
  }
  return report('足した行に一覧の語', problems, '人の名前・社内の呼び名は書かない。');
}

function commitMsg(file) {
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const blocks = addedCommentBlocks(git(['diff', '--cached', '-U0', '--no-color']));
  const problems = messageProblems(readFileSync(file, 'utf8'), { words: loadWords(root), blocks });
  return report('commit の文', problems, HINT_INTENT);
}

function requireWords() {
  if (process.env.GITHUB_ACTIONS) return 0;
  let root = '';
  try {
    root = git(['rev-parse', '--show-toplevel']).trim();
  } catch {
    root = '';
  }
  if (loadWords(root).length > 0) return 0;
  console.error('NG 語の一覧が空です。~/.claude/deny-words.txt を置いてから push する（空のまま通すと、検査が黙って飛ぶ）。');
  return 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, arg] = process.argv.slice(2);
  const run = { staged, 'commit-msg': () => commitMsg(arg), 'require-words': requireWords }[cmd];
  if (!run) {
    console.error('使い方: write-guard.mjs staged | commit-msg <file> | require-words');
    process.exit(64);
  }
  process.exit(run());
}
