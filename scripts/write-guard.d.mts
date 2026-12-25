export interface Problem {
  rule: string;
  line: number;
  where?: string;
  want?: number;
  got?: number;
}
export interface Block {
  file: string;
  line: number;
}
export function parseWords(regexText: string, fixedText: string): RegExp[];
export function loadWords(repoRoot: string): RegExp[];
export function commentLines(path: string, text: string): { line: number; text: string }[];
export function writeProblems(args: { path: string; oldText: string; newText: string; words: RegExp[] }): Problem[];
export function addedCommentBlocks(diff: string): Block[];
export function messageProblems(message: string, opts: { words: RegExp[]; blocks: Block[] }): Problem[];
