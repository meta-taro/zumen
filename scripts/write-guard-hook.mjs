#!/usr/bin/env node
/**
 * Claude Code の PreToolUse フック（Edit / Write / MultiEdit）。
 * 書く前に write-guard.mjs の決まりで照らし、当たれば exit 2 で止める。
 *
 * 見ないもの：リポの外と、.gitignore 済みの置き場所。手元の記録は公開されず、人の名前を書いてよいため。
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadWords, writeProblems } from './write-guard.mjs';

function nearestDir(path) {
  let d = dirname(path);
  while (!existsSync(d) && d !== dirname(d)) d = dirname(d);
  return d;
}

function repoRootOf(path) {
  const cwd = nearestDir(path);
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  if (top.status !== 0) return null;
  const root = top.stdout.trim();
  const ignored = spawnSync('git', ['check-ignore', '-q', path], { cwd: root }).status === 0;
  return ignored ? null : root;
}

function pieces(tool, input) {
  if (tool === 'Write') {
    const old = existsSync(input.file_path) ? readFileSync(input.file_path, 'utf8') : '';
    return [{ oldText: old, newText: input.content ?? '' }];
  }
  if (tool === 'Edit') return [{ oldText: input.old_string ?? '', newText: input.new_string ?? '' }];
  if (tool === 'MultiEdit') return (input.edits ?? []).map((e) => ({ oldText: e.old_string ?? '', newText: e.new_string ?? '' }));
  return [];
}

const raw = readFileSync(0, 'utf8');
const { tool_name: tool, tool_input: input = {} } = JSON.parse(raw || '{}');
const path = input.file_path;
const root = path ? repoRootOf(path) : null;
if (!root) process.exit(0);

const words = loadWords(root);
const problems = pieces(tool, input).flatMap((p) => writeProblems({ path, ...p, words }));
if (problems.length === 0) process.exit(0);

console.error(`止めました（${path}）。語は伏せます:`);
for (const p of problems.slice(0, 20)) console.error(`  ${p.line} 行目: ${p.rule}`);
console.error('人の名前・社内の呼び名・「誰が言ったか」・日付だけの括弧は書かない。コメントには「なぜこうしてあるか」だけを書く。');
process.exit(2);
