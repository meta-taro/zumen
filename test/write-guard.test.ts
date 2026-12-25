/**
 * 人の名前・社内の呼び名・「誰が言ったか」を、書く前と commit の前に止める仕組みのテスト。
 *
 * 語の一覧はリポの外にしか置けないので、ここでは作り物の語で確かめる。
 * 「〜の指示」の形も、この行を検査に引っかけないよう組み立てて作る。
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  addedCommentBlocks,
  commentLines,
  messageProblems,
  parseWords,
  writeProblems,
} from '../scripts/write-guard.mjs';

const GUARD = new URL('../scripts/write-guard.mjs', import.meta.url).pathname;
const HOOK = new URL('../scripts/write-guard-hook.mjs', import.meta.url).pathname;

const WORD = 'zzq' + 'secret';
const SOURCE = 'お客様' + 'の' + '指示';
const words = parseWords(`${WORD}\n# 注\n\n`, '');

const dirs: string[] = [];
after(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'zumen-guard-'));
  dirs.push(dir);
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '--quiet', '--initial-branch', 'develop');
  git('config', 'user.email', 'x@users.noreply.github.com');
  git('config', 'user.name', 'x');
  writeFileSync(join(dir, '.gitignore'), 'notes/\n');
  git('add', '-A');
  git('commit', '--quiet', '-m', 'init', '-m', '最初の形を置くため');
  return dir;
}

function listFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'zumen-words-'));
  dirs.push(dir);
  const file = join(dir, 'deny-words.txt');
  writeFileSync(file, content);
  return file;
}

describe('書く中身の検査', () => {
  it('一覧の語が入った行を止める', () => {
    const got = writeProblems({ path: 'a.md', oldText: '', newText: `本文 ${WORD}\n`, words });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['deny-word#1']);
  });

  it('前からある行は咎めない（足した行だけを見る）', () => {
    const old = `前から ${WORD}\n`;
    assert.deepEqual(writeProblems({ path: 'a.md', oldText: old, newText: `${old}新しい行\n`, words }), []);
  });

  it('「〜の指示」の形のコメントを止める', () => {
    const got = writeProblems({ path: 'a.ts', oldText: '', newText: `// ${SOURCE}で足した\nconst a = 1;\n`, words });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['comment-source']);
  });

  it('同じ語でもコメントでなければ止めない', () => {
    assert.deepEqual(writeProblems({ path: 'a.ts', oldText: '', newText: `const s = '${SOURCE}';\n`, words }), []);
  });

  it('分野の言葉（指示図）と、検査の「指摘」は止めない', () => {
    const text = ['# テーピング' + 'の' + '指示図は足の向きで読む', '// 検査' + 'の' + '指摘が 0 になること'].join('\n');
    assert.deepEqual(writeProblems({ path: 'a.ts', oldText: '', newText: text.replace('# ', '// '), words }), []);
  });

  it('見本と規則票の YAML のコメントは、出どころの形を見ない（一次資料の書き写しのため）', () => {
    const text = `# 立会${SOURCE}説明\n`;
    assert.deepEqual(writeProblems({ path: 'examples/gallery/1-x.zumen.yaml', oldText: '', newText: text, words }), []);
    assert.equal(writeProblems({ path: 'examples/gallery/1-x.zumen.yaml', oldText: '', newText: `# ${WORD}\n`, words }).length, 1);
  });

  it('日付だけの括弧のコメントを止める', () => {
    const got = writeProblems({ path: 'a.sh', oldText: '', newText: '# 置き場所を分ける（2026-12-25）\n', words });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['comment-date']);
  });

  it('理由のあるコメントは通す', () => {
    const text = '// 0 除算になるので、幅が 0 の箱は先に外す\n';
    assert.deepEqual(writeProblems({ path: 'a.ts', oldText: '', newText: text, words }), []);
  });
});

describe('コメントの行の見分け', () => {
  it('言語ごとの印で見分け、shebang は数えない', () => {
    assert.deepEqual(commentLines('a.sh', '#!/bin/bash\n# なぜ\necho 1 # 後ろ\n').map((c) => c.line), [2, 3]);
    assert.deepEqual(commentLines('a.ts', 'const u = "https://x";\n/** a\n * b\n */\n').map((c) => c.line), [2, 3, 4]);
    assert.deepEqual(commentLines('a.md', '# 見出し\n'), []);
  });

  it('続いたコメントの行は 1 つに数える', () => {
    const diff = [
      'diff --git a/a.ts b/a.ts',
      '+++ b/a.ts',
      '@@ -0,0 +1,4 @@',
      '+// 1 つ目の',
      '+// 続き',
      '+const a = 1;',
      '+// 2 つ目',
      '',
    ].join('\n');
    assert.deepEqual(addedCommentBlocks(diff), [
      { file: 'a.ts', line: 1 },
      { file: 'a.ts', line: 4 },
    ]);
  });
});

describe('commit の文の検査', () => {
  const trailer = '\n\nCo-Authored-By: x <noreply@anthropic.com>\n';

  it('題だけの文を止める', () => {
    assert.deepEqual(messageProblems(`fix: 直す${trailer}`, { words, blocks: [] }).map((p: { rule: string }) => p.rule), ['no-body']);
  });

  it('一覧の語を止める', () => {
    const got = messageProblems(`fix: 直す\n\n${WORD} が困るため${trailer}`, { words, blocks: [] });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['deny-word#1']);
  });

  it('「〜の指示」を止める', () => {
    const got = messageProblems(`fix: 直す\n\n${SOURCE}のため${trailer}`, { words, blocks: [] });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['message-source']);
  });

  it('コメントを足したのに意図の節が無ければ止める', () => {
    const got = messageProblems(`fix: 直す\n\n重なりを避けるため${trailer}`, { words, blocks: [{ file: 'a.ts', line: 1 }] });
    assert.deepEqual(got.map((p: { rule: string }) => p.rule), ['comment-intent']);
  });

  it('意図の数が合えば通す', () => {
    const msg = `fix: 直す\n\n重なりを避けるため\n\nコメントの意図:\n- a.ts:1 → 幅 0 を外す理由はコードから読めない${trailer}`;
    assert.deepEqual(messageProblems(msg, { words, blocks: [{ file: 'a.ts', line: 1 }] }), []);
  });

  it('意図の数が合わなければ止める', () => {
    const msg = `fix: 直す\n\n重なりを避けるため\n\nコメントの意図:\n- a.ts:1 → 理由${trailer}`;
    const blocks = [{ file: 'a.ts', line: 1 }, { file: 'a.ts', line: 9 }];
    assert.deepEqual(messageProblems(msg, { words, blocks }).map((p: { rule: string }) => p.rule), ['comment-intent']);
  });

  it('merge の文は本文を求めない', () => {
    assert.deepEqual(messageProblems('Merge branch develop\n', { words, blocks: [] }), []);
  });
});

describe('フックとして走らせる', () => {
  function runHook(input: object, list: string): number | null {
    return spawnSync('node', [HOOK], {
      input: JSON.stringify(input),
      encoding: 'utf8',
      env: { ...process.env, ZUMEN_DENY_WORDS_FILE: list },
    }).status;
  }

  it('Write・Edit・MultiEdit で語が入れば 2、無ければ 0', () => {
    const dir = tempRepo();
    const list = listFile(`${WORD}\n`);
    const file = join(dir, 'a.md');
    assert.equal(runHook({ tool_name: 'Write', tool_input: { file_path: file, content: WORD } }, list), 2);
    assert.equal(runHook({ tool_name: 'Write', tool_input: { file_path: file, content: 'ふつう' } }, list), 0);
    assert.equal(runHook({ tool_name: 'Edit', tool_input: { file_path: file, old_string: 'a', new_string: WORD } }, list), 2);
    const edits = [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: WORD }];
    assert.equal(runHook({ tool_name: 'MultiEdit', tool_input: { file_path: file, edits } }, list), 2);
  });

  it('公開しない置き場所（.gitignore 済み）とリポの外は見ない', () => {
    const dir = tempRepo();
    const list = listFile(`${WORD}\n`);
    assert.equal(runHook({ tool_name: 'Write', tool_input: { file_path: join(dir, 'notes', 'x.md'), content: WORD } }, list), 0);
    assert.equal(runHook({ tool_name: 'Write', tool_input: { file_path: join(tmpdir(), 'zumen-outside.md'), content: WORD } }, list), 0);
  });
});

describe('push の前', () => {
  function requireWords(list: string): number | null {
    const env: Record<string, string | undefined> = { ...process.env, ZUMEN_DENY_WORDS_FILE: list };
    delete env.GITHUB_ACTIONS;
    return spawnSync('node', [GUARD, 'require-words'], { cwd: tmpdir(), encoding: 'utf8', env }).status;
  }

  it('語の一覧が空なら失敗にする（黙って飛ばさない）', () => {
    assert.equal(requireWords(listFile('# 注だけ\n')), 1);
    assert.equal(requireWords(join(tmpdir(), 'zumen-no-such-list.txt')), 1);
    assert.equal(requireWords(listFile(`${WORD}\n`)), 0);
  });
});
