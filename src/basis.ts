/**
 * **規則票**（`rules/<国>/<分野>/<文書>/<版>.yaml`）と、図の正本から票を指す鍵 **`basis`**。
 *
 * 2026-12-23。公的な様式を写した見本は、いつ時点の様式かを透かしの 1 行に**文として**書いていた。
 * 機械が読めないので、様式が改まっても誰も気づけない。**決まりの中身（出典・施行日・見直しの期限）を
 * 図の正本から外し、版ごとの票に書く。** 図は票を指すだけにして、透かしの 1 行と出典は選んだ版から作る。
 *
 * ```yaml
 * basis:
 *   rule: jp/koseki/kon-in
 *   as_of: 2026-11-10    # どの日の時点の決まりで描くか。省けば今日
 * ```
 *
 * - `as_of` の日に施行されている版を選ぶ（施行日がいちばん新しいもの）。**版を切り替える仕組みはこれだけ**
 * - その日に施行されている版が無ければ、**描かずに止める**（近い版で代わりに描かない）
 * - 選んだ版が古くなっていれば（見直しの期限切れ・新しい版の施行・経過措置の終わり）、図の上端に帯を出す
 *
 * **今日の日付は渡せる**（`today`）。渡さなければ手元の時計の日付。テストは日付を渡して、時計に左右されない。
 */
import { parse } from 'yaml';

import { messages } from './messages.ts';
import { RULE_FILES } from './rules-bundle.ts';
import { sourcesOf, type Source } from './sources.ts';
import { watermarkOf, type Watermark } from './watermark.ts';

/** 規則票の出典 1 件。`role` は 様式 ／ 法令 ／ 運用 ／ 解説。 */
export interface RuleSource {
  name: string;
  url: string | null;
  retrieved: string | null;
  role: string | null;
}

/** 規則票 1 枚（1 つの文書の、1 つの版）。 */
export interface RuleTable {
  id: string;
  /** この版の施行日（`YYYY-MM-DD`）。月までしか分からない版は `YYYY-MM`。 */
  version: string;
  supersedes: string | null;
  /** 前の版を使える期限（経過措置）。決まっていなければ null。 */
  transitionUntil: string | null;
  jurisdiction: string | null;
  /** 票の名前（透かしの 1 行・帯に出す）。 */
  title: string;
  /** 版の呼び名（「Rev. March 2024」）。 */
  edition: string | null;
  sources: RuleSource[];
  /** 最後に一次資料と照らした日。 */
  checked: string;
  /** この日までに照らし直す。過ぎたら期限切れ。 */
  reviewBy: string;
  /** 透かしの字。公的な様式を写す票だけが持つ。**図の正本から外せない。** */
  watermark: string | null;
  disclaimer: string | null;
}

/** 票の読めない値・欠けた値。`key` は票の鍵の名前。 */
export interface RuleProblem {
  key: string;
  kind: 'missing' | 'format';
}

/** 票の並び。`problems` が空でない票は、選ばれても描かない。 */
export interface RuleEntry {
  /** 置き場所（`jp/koseki/kon-in/2026-04-01.yaml`）。 */
  path: string;
  table: RuleTable | null;
  problems: RuleProblem[];
}

export type RuleBook = readonly RuleEntry[];

/** 描く・検査するときに渡せるもの。**渡さなければ `rules/` の票と、手元の時計の今日。** */
export interface BasisOptions {
  rules?: RuleBook;
  /** 今日（`YYYY-MM-DD`）。期限切れはこの日で判断する。 */
  today?: string;
}

/** 期限切れの 3 つ。どれに当たっても帯を出す。 */
export type Expiry =
  | { code: 'basis-stale'; date: string }
  | { code: 'basis-superseded'; date: string }
  | { code: 'basis-transition-ended'; date: string };

/** `basis` を解いた結果。 */
export type Resolution =
  | { ok: true; table: RuleTable; asOf: string; expired: Expiry[] }
  | { ok: false; code: 'basis-rule-unknown'; rule: string; known: string[] }
  | { ok: false; code: 'basis-not-in-force'; rule: string; asOf: string; versions: string[] }
  | { ok: false; code: 'rule-invalid'; rule: string; path: string; problems: RuleProblem[] };

export interface Basis {
  rule: string;
  /** 省けば null（今日）。 */
  asOf: string | null;
}

/** 書き方の誤り（`basis` そのもの）。 */
export type BasisProblem =
  | { code: 'basis-invalid' }
  | { code: 'basis-key-unknown'; key: string }
  | { code: 'basis-rule-missing' }
  | { code: 'basis-as-of-format' };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

/** 日付の字（`Date` で読まれても字に戻す）。 */
function dateText(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string') return v.trim() === '' ? null : v.trim();
  // **数や真偽値は、書いてあるが読めない値として字にして返す**（`20261110` を黙って「無い」＝今日にしない）
  return String(v);
}

const textOf = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** 暦にある日か（`2026-02-30` を通さない）。 */
export function isDay(text: string): boolean {
  if (!DAY.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

function isVersion(text: string): boolean {
  return isDay(text) || (MONTH.test(text) && isDay(`${text}-01`));
}

/** 版の施行の始まり。**月までの版は、その月の初日から**とみなす。 */
export function startOf(version: string): string {
  return MONTH.test(version) ? `${version}-01` : version;
}

/** 手元の時計の今日（その土地の日付。UTC で切ると日本の朝 9 時前に前の日になる）。 */
export function localToday(now: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** 日付の鍵を読み、欠けていれば・形が違えば `problems` に積む。 */
function dateKey(r: Record<string, unknown>, key: string, problems: RuleProblem[], ok: (t: string) => boolean, optional = false): string | null {
  const value = dateText(r[key]);
  if (value === null) {
    if (!optional) problems.push({ key, kind: 'missing' });
    return null;
  }
  if (!ok(value)) {
    problems.push({ key, kind: 'format' });
    return null;
  }
  return value;
}

function ruleSourcesOf(raw: unknown, problems: RuleProblem[]): RuleSource[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push({ key: 'sources', kind: raw === undefined || raw === null ? 'missing' : 'format' });
    return [];
  }
  return raw.map((item, i) => {
    const r = item !== null && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const name = textOf(r.name);
    if (name === null) problems.push({ key: `sources[${i + 1}].name`, kind: 'missing' });
    const url = textOf(r.url);
    const retrieved = dateText(r.retrieved);
    if (retrieved === null && url !== null) problems.push({ key: `sources[${i + 1}].retrieved`, kind: 'missing' });
    if (retrieved !== null && !isDay(retrieved)) problems.push({ key: `sources[${i + 1}].retrieved`, kind: 'format' });
    return { name: name ?? '', url, retrieved, role: textOf(r.role) };
  });
}

/** 規則票に書ける鍵（仕様の規則票の節）。`requires` は図に載せる事項の一覧で、段 3 で使う。 */
const RULE_KEYS: ReadonlySet<string> = new Set([
  'id', 'version', 'supersedes', 'transition_until', 'jurisdiction', 'title', 'edition', 'sources', 'watch',
  'checked', 'review_by', 'requires', 'watermark', 'disclaimer',
]);

/** 規則票を読む。**欠けた値・読めない値は、鍵の名前で返す**（黙って既定で埋めない）。知らない鍵（綴り違い）も返す。 */
export function ruleOf(raw: unknown): { table: RuleTable | null; problems: RuleProblem[] } {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { table: null, problems: [{ key: '(root)', kind: 'format' }] };
  const r = raw as Record<string, unknown>;
  const problems: RuleProblem[] = Object.keys(r)
    .filter((key) => !RULE_KEYS.has(key))
    .map((key) => ({ key, kind: 'format' as const }));
  const id = textOf(r.id);
  if (id === null) problems.push({ key: 'id', kind: 'missing' });
  const title = textOf(r.title);
  if (title === null) problems.push({ key: 'title', kind: 'missing' });
  const version = dateKey(r, 'version', problems, isVersion);
  const supersedes = dateKey(r, 'supersedes', problems, isVersion, true);
  const transitionUntil = dateKey(r, 'transition_until', problems, isDay, true);
  const checked = dateKey(r, 'checked', problems, isDay);
  const reviewBy = dateKey(r, 'review_by', problems, isDay);
  const sources = ruleSourcesOf(r.sources, problems);
  if (problems.length > 0 || id === null || title === null || version === null || checked === null || reviewBy === null) {
    return { table: null, problems };
  }
  return {
    table: {
      id, version, supersedes, transitionUntil, jurisdiction: textOf(r.jurisdiction), title, edition: textOf(r.edition),
      sources, checked, reviewBy, watermark: textOf(r.watermark), disclaimer: textOf(r.disclaimer),
    },
    problems,
  };
}

/** 票の字から並びを作る（`path` → YAML）。読めない YAML も、問題として並びに残す。 */
export function ruleBookOf(files: Readonly<Record<string, string>>): RuleBook {
  return Object.entries(files).map(([path, text]) => {
    let raw: unknown;
    try {
      raw = parse(text);
    } catch {
      // 読めない票は「欠けた票」として残す（黙って並びから落とすと、指した図が「無い票」と言われて原因が見えない）
      return { path, table: null, problems: [{ key: '(yaml)', kind: 'format' }] };
    }
    return { path, ...ruleOf(raw) };
  });
}

let bundled: RuleBook | null = null;

/** このリポジトリの `rules/` の票（`pnpm rules` が `src/rules-bundle.ts` へ写したもの）。 */
export function defaultRuleBook(): RuleBook {
  bundled ??= ruleBookOf(RULE_FILES);
  return bundled;
}

/** 置き場所から票の id を取る（中身が読めない票でも、どの文書の票かは分かる）。 */
function idOfPath(path: string): string {
  return path.replace(/\/[^/]+\.ya?ml$/, '');
}

/** `basis` を読む。無ければ null、書き方が違えば `{ code }`。 */
export function basisOf(raw: unknown): Basis | BasisProblem | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return { code: 'basis-invalid' };
  const r = raw as Record<string, unknown>;
  // **綴り違い（`asof:`）を黙って捨てない。** 捨てると as_of の無い図として、今日の版で描いてしまう
  const unknown = Object.keys(r).find((key) => key !== 'rule' && key !== 'as_of');
  if (unknown !== undefined) return { code: 'basis-key-unknown', key: unknown };
  const rule = textOf(r.rule);
  if (rule === null) return { code: 'basis-rule-missing' };
  const asOf = dateText(r.as_of);
  if (asOf !== null && !isDay(asOf)) return { code: 'basis-as-of-format' };
  return { rule, asOf };
}

/** その日に施行されている版（施行日がいちばん新しいもの）。 */
function inForce(entries: RuleEntry[], day: string): RuleEntry | undefined {
  return entries
    .filter((e) => e.table !== null && startOf(e.table.version) <= day)
    .sort((a, b) => startOf(b.table!.version).localeCompare(startOf(a.table!.version)))[0];
}

/** 選んだ版が古くなっているか。**今日の日付で判断する**（書き出した日に切れていれば帯が出る）。 */
export function expiryOf(table: RuleTable, entries: readonly RuleEntry[], today: string): Expiry[] {
  const found: Expiry[] = [];
  if (table.reviewBy < today) found.push({ code: 'basis-stale', date: table.reviewBy });
  const newer = entries
    .flatMap((e) => (e.table === null ? [] : [e.table]))
    .filter((t) => startOf(t.version) > startOf(table.version) && startOf(t.version) <= today)
    .sort((a, b) => startOf(a.version).localeCompare(startOf(b.version)))[0];
  if (newer === undefined) return found;
  if (newer.transitionUntil !== null && newer.transitionUntil < today) found.push({ code: 'basis-transition-ended', date: newer.transitionUntil });
  else found.push({ code: 'basis-superseded', date: newer.version });
  return found;
}

/** `basis` を解く。**施行されている版が無ければ、描かずに止めるための理由を返す。** */
export function resolveBasis(basis: Basis, book: RuleBook, today: string): Resolution {
  const entries = book.filter((e) => (e.table?.id ?? idOfPath(e.path)) === basis.rule);
  if (entries.length === 0) {
    const known = [...new Set(book.map((e) => e.table?.id ?? idOfPath(e.path)))].sort();
    return { ok: false, code: 'basis-rule-unknown', rule: basis.rule, known };
  }
  const broken = entries.find((e) => e.table === null);
  if (broken !== undefined) return { ok: false, code: 'rule-invalid', rule: basis.rule, path: broken.path, problems: broken.problems };
  const asOf = basis.asOf ?? today;
  const chosen = inForce(entries, asOf);
  if (chosen === undefined) {
    const versions = entries.map((e) => e.table!.version).sort();
    return { ok: false, code: 'basis-not-in-force', rule: basis.rule, asOf, versions };
  }
  return { ok: true, table: chosen.table!, asOf, expired: expiryOf(chosen.table!, entries, today) };
}

/** 票の出典を、図の出典（`src/sources.ts`）の形に。 */
export function drawnSources(table: RuleTable): Source[] {
  return table.sources.map((s) => ({ name: s.name, url: s.url, retrieved: s.retrieved, license: null }));
}

/** 図の言葉（票の名前と但し書きに、かなか漢字があれば日本語）。 */
export function japaneseRule(table: RuleTable): boolean {
  return /[\u3040-\u30ff\u4e00-\u9fff]/.test(`${table.title}${table.disclaimer ?? ''}`);
}

/** 図に載せる、どの規則のどの版で描いたかの印（`Placed.basis`）。帯はここから描く。 */
export interface BasisStamp {
  rule: string;
  version: string;
  asOf: string;
  /** 票の `checked`（最後に一次資料と照らした日）。下端の 1 行に出す。 */
  checked: string;
  /** **書き出した日**（渡した今日。渡さなければ手元の時計の日）。下端の 1 行に出す。 */
  exported: string;
  expired: Expiry[];
  japanese: boolean;
}

/**
 * **書き出した日だけを伏せる**（下端の 1 行の `書き出し <日付>` と `data-exported`）。
 *
 * 見本の SVG（`pnpm gallery`）は手元の時計の日で書き出す。書き出した日を図に出すと、
 * そのままでは毎日すべての `basis` の見本が「古い」になる。**比べるときだけ伏せ、日付のほかが同じなら
 * 置いてある SVG を書き換えない** —— 置いてある SVG の日付は、その SVG を実際に書き出した日のまま残る。
 * 照らした日（`checked`）など、ほかの日付は伏せない。
 */
export function withoutExportDate(svg: string): string {
  // **印の日付と字の日付が同じときだけ伏せる。** 食い違っていれば、伏せずにそのまま返す（比べる側で「違う」と出る）
  return svg.replace(
    /(<text data-exported=")(\d{4}-\d{2}-\d{2})("[^>]*>[^<]*)(\d{4}-\d{2}-\d{2})(<\/text>)/g,
    (whole, open: string, mark: string, body: string, shown: string, close: string) =>
      mark === shown ? `${open}YYYY-MM-DD${body}YYYY-MM-DD${close}` : whole,
  );
}

/**
 * **描かずに止めた**ことを表す例外。書き出しの口（CLI・MCP）は、この型だけを受けて理由の 1 行を返す。
 * ほかの例外は飲み込まない（不具合を「描けない図」に見せかけないため）。
 */
export class BasisRefusal extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'BasisRefusal';
    this.code = code;
  }
}

/** `basis` を解いて描けないときの理由。**検査（`src/validate.ts`）と書き出しで同じ文を出す。** */
export function refusalOf(raw: unknown, basis: BasisProblem | Resolution, m = messages().validate): string {
  if ('ok' in basis && basis.ok) return '';
  switch (basis.code) {
    case 'basis-invalid':
      return m.basisInvalid;
    case 'basis-key-unknown':
      return m.basisKeyUnknown(basis.key);
    case 'basis-rule-missing':
      return m.basisRuleMissing;
    case 'basis-as-of-format':
      return m.basisAsOfFormat(String((raw as { as_of?: unknown }).as_of));
    case 'basis-rule-unknown':
      return m.basisRuleUnknown(basis.rule, basis.known.join(m.basisListSeparator));
    case 'basis-not-in-force':
      return m.basisNotInForce(basis.rule, basis.asOf, basis.versions.join(m.basisListSeparator));
    case 'rule-invalid':
      return m.ruleInvalid(basis.path, basis.problems.map((p) => (p.kind === 'missing' ? m.ruleKeyMissing(p.key) : m.ruleKeyFormat(p.key))).join(m.basisListSeparator));
  }
}

/**
 * **描くときに、`basis` から透かしと出典を作る**（`src/layout.ts` が呼ぶ）。
 *
 * - 透かしの字は票の `watermark`（無ければ正本の `watermark` の字）。**時点の 1 行は票から作り、正本の `note` は使わない**
 * - 出典は票の出典を先に、正本の `sources` を後に（同じ名前は 1 つに）
 * - 解けなければ**描かずに止める**（例外。検査と同じ文で、何が無いかを言う）
 */
export function basisDrawing(
  raw: { basis?: unknown; watermark?: unknown; sources?: unknown },
  options: BasisOptions = {},
): { watermark: Watermark | null; sources: Source[]; basis: BasisStamp | null } {
  const own = { watermark: watermarkOf(raw.watermark), sources: sourcesOf(raw.sources) };
  const basis = basisOf(raw.basis);
  if (basis === null) return { ...own, basis: null };
  const today = options.today ?? localToday();
  const r = 'code' in basis ? basis : resolveBasis(basis, options.rules ?? defaultRuleBook(), today);
  if (!('ok' in r) || !r.ok) throw new BasisRefusal(r.code, refusalOf(raw.basis, r));
  const t = r.table;
  const japanese = japaneseRule(t);
  const text = t.watermark ?? own.watermark?.text ?? null;
  const note = messages(japanese ? 'ja' : 'en').figure.basisNote(r.asOf, t.title, t.edition, t.disclaimer);
  const fromRule = drawnSources(t);
  const names = new Set(fromRule.map((s) => s.name));
  return {
    watermark: text === null ? null : { text, note },
    sources: [...fromRule, ...own.sources.filter((s) => !names.has(s.name))],
    basis: { rule: t.id, version: t.version, asOf: r.asOf, checked: t.checked, exported: today, expired: r.expired, japanese },
  };
}

/**
 * **図を並べない書き出し（Mermaid）でも、同じ所で止める。** 正本の字から `basis` だけを読んで解く。
 * YAML として読めない正本は、ここでは止めない（書き出しの側が自分の言葉で断る）。
 */
export function ensureBasis(text: string, options: BasisOptions = {}): void {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch {
    // 読めない正本の理由は、書き出しの側が出す（ここで二重に言わない）
    return;
  }
  if (raw === null || typeof raw !== 'object') return;
  basisDrawing(raw as Record<string, unknown>, options);
}
