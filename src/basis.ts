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
import { watchOf, type WatchSource } from './watch.ts';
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
  /** **国と法域**（連邦・州・国・都道府県・市区町村）。書いていない票は null。 */
  jurisdiction: Jurisdiction | null;
  /** 票の名前（透かしの 1 行・帯に出す）。 */
  title: string;
  /** 版の呼び名（「Rev. March 2024」）。 */
  edition: string | null;
  sources: RuleSource[];
  /** **改正を知るために見るもの**（`src/watch.ts`）。機械で見られるものは、照らした時点の値（`seen`）を持つ。 */
  watch: WatchSource[];
  /** 最後に一次資料と照らした日。 */
  checked: string;
  /** この日までに照らし直す。過ぎたら期限切れ。 */
  reviewBy: string;
  /** 透かしの字。公的な様式を写す票だけが持つ。**図の正本から外せない。** */
  watermark: string | null;
  disclaimer: string | null;
  /** **重ねる先の票の id**（上書きの票だけ）。自治体・所轄の運用を、国の票の上に重ねる。 */
  extends: string | null;
  /** **図に載っていなければならない事項**（段 3）。上書きの票では、足す・置き換える事項だけを書く。 */
  requires: Requirement[];
}

/**
 * **法域の段。** 国の決まり（`national`）と連邦の決まり（`federal`）を分けるのは、連邦制の国では
 * 同じ国の中に州の決まり（`state`）が重なるから。日本の都道府県・市区町村は `prefecture` ・ `municipal`。
 */
export const JURISDICTION_LEVELS = ['national', 'federal', 'state', 'prefecture', 'municipal'] as const;
export type JurisdictionLevel = (typeof JURISDICTION_LEVELS)[number];

/** 法域の段のうち、国の下の区分（ISO 3166-2 の `region` が要る段）。 */
const SUBNATIONAL: ReadonlySet<string> = new Set(['state', 'prefecture', 'municipal']);

/**
 * **票の国と法域。** `country` は ISO 3166-1 の 2 文字（票の id の先頭と同じ。`us/…` なら `US`）。
 * `region` は国の下の区分の ISO 3166-2（`US-CA` ・ `JP-14`）、`locality` は市区町村の名前。
 * 古い書き方（`jurisdiction: JP` の字だけ）は国だけを持ち、`level` は null。
 */
export interface Jurisdiction {
  country: string;
  level: JurisdictionLevel | null;
  region: string | null;
  locality: string | null;
}

/** 明示すべき事項 1 つ。`label` は法令の言葉のまま。`applies` はその事項が要る場合（条件つきの事項だけ）。 */
export interface Requirement {
  key: string;
  label: string;
  applies: string | null;
  /** **その事項が来た票の id**（`resolveBasis` が付ける）。上書きの票で重ねたとき、検査が元の票を名指しするため。 */
  rule?: string;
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

/** 期限切れの 3 つ。どれに当たっても帯を出す。`rule` は、重ねる先の票（国の票）が古くなったときだけ付く。 */
export type Expiry =
  | { code: 'basis-stale'; date: string; rule?: string }
  | { code: 'basis-superseded'; date: string; rule?: string }
  | { code: 'basis-transition-ended'; date: string; rule?: string };

/** `basis` を解いた結果。 */
export type Resolution =
  | {
      ok: true;
      table: RuleTable;
      asOf: string;
      expired: Expiry[];
      /** 重ねた票を含めた、明示すべき事項（重ねる先の事項に、上書きの票の事項を重ねたもの）。 */
      requires: Requirement[];
      /** 重ねる先の票（国の票から順に）。上書きの票でなければ空。 */
      bases: RuleTable[];
    }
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
  'checked', 'review_by', 'requires', 'extends', 'watermark', 'disclaimer',
]);

const COUNTRY = /^[A-Z]{2}$/;

/**
 * **連邦制の国**（国の決まりを `federal` と呼ぶ国）。ここに無い国の国の決まりは `national`。
 * 米国・カナダ・オーストラリア・ドイツ・オーストリア・スイス・ブラジル・メキシコ・インド。票を足すときに国を足す。
 */
const FEDERAL: ReadonlySet<string> = new Set(['US', 'CA', 'AU', 'DE', 'AT', 'CH', 'BR', 'MX', 'IN']);

/** 段がその国にあるか。`prefecture`（都道府県）は日本だけ。`state` は連邦制の国だけ。 */
function levelFits(country: string, level: JurisdictionLevel): boolean {
  const federal = FEDERAL.has(country);
  if (level === 'federal' || level === 'state') return federal;
  if (level === 'national') return !federal;
  if (level === 'prefecture') return country === 'JP';
  return true;
}
const REGION = /^([A-Z]{2})-[A-Z0-9]{1,3}$/;
const JURISDICTION_KEYS: ReadonlySet<string> = new Set(['country', 'level', 'region', 'locality']);

/**
 * **国と法域を読む**（`jurisdiction`）。国は票の id の先頭と食い違ってはいけない（`us/…` の票に `JP` と書かない）。
 * 段が国の下（州・都道府県・市区町村）なら `region` が要り、市区町村なら `locality` も要る。
 * 国・連邦の段に `region` を書いたら形の誤り（どちらの法域か決まらない）。
 */
function jurisdictionOf(raw: unknown, id: string | null, problems: RuleProblem[]): Jurisdiction | null {
  if (raw === undefined || raw === null) return null;
  const head = id === null ? null : (id.split('/')[0] ?? '').toUpperCase();
  const bad = (key: string): null => {
    problems.push({ key, kind: 'format' });
    return null;
  };
  if (typeof raw === 'string') {
    const country = raw.trim();
    if (!COUNTRY.test(country) || (head !== null && head !== country)) return bad('jurisdiction');
    return { country, level: null, region: null, locality: null };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return bad('jurisdiction');
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(r).filter((k) => !JURISDICTION_KEYS.has(k))) problems.push({ key: `jurisdiction.${k}`, kind: 'format' });
  const country = textOf(r.country);
  const level = textOf(r.level);
  const region = textOf(r.region);
  const locality = textOf(r.locality);
  const before = problems.length;
  if (country === null) problems.push({ key: 'jurisdiction.country', kind: 'missing' });
  else if (!COUNTRY.test(country) || (head !== null && head !== country)) problems.push({ key: 'jurisdiction.country', kind: 'format' });
  if (level === null) problems.push({ key: 'jurisdiction.level', kind: 'missing' });
  else if (!(JURISDICTION_LEVELS as readonly string[]).includes(level)) problems.push({ key: 'jurisdiction.level', kind: 'format' });
  // **段と国の組み合わせ**：連邦の段は連邦制の国だけ、国の段は連邦制でない国だけ、都道府県の段は日本だけ
  if (country !== null && COUNTRY.test(country) && level !== null && (JURISDICTION_LEVELS as readonly string[]).includes(level) && !levelFits(country, level as JurisdictionLevel)) {
    problems.push({ key: 'jurisdiction.level', kind: 'format' });
  }
  const sub = level !== null && SUBNATIONAL.has(level);
  if (sub && region === null) problems.push({ key: 'jurisdiction.region', kind: 'missing' });
  if (region !== null && (!sub || REGION.exec(region)?.[1] !== country)) problems.push({ key: 'jurisdiction.region', kind: 'format' });
  if (level === 'municipal' && locality === null) problems.push({ key: 'jurisdiction.locality', kind: 'missing' });
  if (locality !== null && level !== 'municipal') problems.push({ key: 'jurisdiction.locality', kind: 'format' });
  if (problems.length > before || country === null || level === null) return null;
  return { country, level: level as JurisdictionLevel, region, locality };
}

/** 事項の鍵（`requires[].key`）の形。図の `basis.shows` の鍵になるので、英小文字・数字・`_`・`-` だけ。 */
const REQUIRE_KEY = /^[a-z0-9][a-z0-9_-]*$/;
const REQUIRE_ITEM_KEYS: ReadonlySet<string> = new Set(['key', 'label', 'applies']);

/** 明示すべき事項の一覧を読む。**同じ鍵を 2 度書いた票は、形の誤り**（どちらを図が指すか決まらない）。 */
function requiresOf(raw: unknown, problems: RuleProblem[]): Requirement[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    problems.push({ key: 'requires', kind: 'format' });
    return [];
  }
  const seen = new Set<string>();
  return raw.flatMap((item, i): Requirement[] => {
    const at = `requires[${i + 1}]`;
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      problems.push({ key: at, kind: 'format' });
      return [];
    }
    const r = item as Record<string, unknown>;
    for (const k of Object.keys(r).filter((k) => !REQUIRE_ITEM_KEYS.has(k))) problems.push({ key: `${at}.${k}`, kind: 'format' });
    const key = textOf(r.key);
    const label = textOf(r.label);
    const applies = r.applies === undefined || r.applies === null ? null : textOf(r.applies);
    if (key === null) problems.push({ key: `${at}.key`, kind: 'missing' });
    else if (!REQUIRE_KEY.test(key) || seen.has(key)) problems.push({ key: `${at}.key`, kind: 'format' });
    if (label === null) problems.push({ key: `${at}.label`, kind: 'missing' });
    if (r.applies !== undefined && r.applies !== null && applies === null) problems.push({ key: `${at}.applies`, kind: 'format' });
    if (key === null || label === null) return [];
    seen.add(key);
    return [{ key, label, applies }];
  });
}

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
  const requires = requiresOf(r.requires, problems);
  const jurisdiction = jurisdictionOf(r.jurisdiction, id, problems);
  const watch = watchOf(r.watch, problems);
  const extendsId = r.extends === undefined || r.extends === null ? null : textOf(r.extends);
  // 自分に重ねる票は、重ねる先が決まらない
  if ((r.extends !== undefined && r.extends !== null && extendsId === null) || (extendsId !== null && extendsId === id)) problems.push({ key: 'extends', kind: 'format' });
  if (problems.length > 0 || id === null || title === null || version === null || checked === null || reviewBy === null) {
    return { table: null, problems };
  }
  return {
    table: {
      id, version, supersedes, transitionUntil, jurisdiction, title, edition: textOf(r.edition),
      sources, watch, checked, reviewBy, watermark: textOf(r.watermark), disclaimer: textOf(r.disclaimer),
      extends: extendsId, requires,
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

/** `basis` に書ける鍵。`shows` と `not_applicable` は、明示すべき事項を図のどこに描いたか（段 3。`showsOf`）。 */
const BASIS_KEYS: ReadonlySet<string> = new Set(['rule', 'as_of', 'shows', 'not_applicable']);

/** `basis` を読む。無ければ null、書き方が違えば `{ code }`。 */
export function basisOf(raw: unknown): Basis | BasisProblem | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return { code: 'basis-invalid' };
  const r = raw as Record<string, unknown>;
  // **綴り違い（`asof:`）を黙って捨てない。** 捨てると as_of の無い図として、今日の版で描いてしまう
  const unknown = Object.keys(r).find((key) => !BASIS_KEYS.has(key));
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

/**
 * **事項を重ねる。** 重ねる先（国の票）の事項に、上書きの票の事項を重ねる。
 * 同じ鍵は上書きの票が勝ち（言葉・条件を置き換える）、無い鍵は後ろに足す。重ねる先の並びは変えない。
 */
export function mergeRequires(base: readonly Requirement[], over: readonly Requirement[]): Requirement[] {
  const byKey = new Map(over.map((r) => [r.key, r]));
  const kept = base.map((r) => byKey.get(r.key) ?? r);
  const known = new Set(base.map((r) => r.key));
  return [...kept, ...over.filter((r) => !known.has(r.key))];
}

/** 重ねる票の深さの上限。これより深いのは、輪になっているとみなす。 */
const MAX_EXTENDS = 4;

/** `basis` を解く。**施行されている版が無ければ、描かずに止めるための理由を返す。** */
export function resolveBasis(basis: Basis, book: RuleBook, today: string, depth = 0): Resolution {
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
  const table = chosen.table!;
  const expired = expiryOf(table, entries, today);
  const own = table.requires.map((q) => ({ ...q, rule: table.id }));
  if (table.extends === null) return { ok: true, table, asOf, expired, requires: own, bases: [] };
  // **上書きの票は、同じ日の時点の、重ねる先の版に重ねる**（重ねる先が描けなければ、上書きの票も描かない）
  if (depth >= MAX_EXTENDS) return { ok: false, code: 'rule-invalid', rule: basis.rule, path: chosen.path, problems: [{ key: 'extends', kind: 'format' }] };
  const base = resolveBasis({ rule: table.extends, asOf }, book, today, depth + 1);
  if (!base.ok) return base;
  // **国をまたいで重ねない**（横浜市の運用を米国連邦の票に重ねる、のような誤りを止める）
  // 国を書いていない票は、id の先頭（`us/…`）を国とみなす（片方が書いていないだけで、国をまたいで重なるのを通さない）
  const countryOf = (t: RuleTable): string => t.jurisdiction?.country ?? (t.id.split('/')[0] ?? '').toUpperCase();
  if (countryOf(table) !== countryOf(base.table)) {
    return { ok: false, code: 'rule-invalid', rule: basis.rule, path: chosen.path, problems: [{ key: 'jurisdiction.country', kind: 'format' }] };
  }
  return {
    ok: true,
    table,
    asOf,
    expired: [...expired, ...base.expired.map((e) => ({ ...e, rule: e.rule ?? base.table.id }))],
    requires: mergeRequires(base.requires, own),
    bases: [...base.bases, base.table],
  };
}

/**
 * **`shows` に書ける図の鍵**（`$north` のように `$` を付ける）。縮尺と方位を図が持っていることを言える鍵だけ ——
 * `$north` は方位記号、`$grid` は通り芯を描く。`$scale` は寸法の数値と、紙を決めていない図の物差しを出す
 * （紙を決めた図には物差しが出ないので、縮尺の比は注記の節で書き、その id も `shows` に並べる）。
 * 最上位の鍵なら何でも通すと、`$title` のように事項を描いていない鍵でも「載っている」になる。
 */
export const SHOWS_DOCUMENT_KEYS: readonly string[] = ['north', 'scale', 'grid'];

/** 図が `basis` に書いた、事項を描いた所（`shows`）と、要らない事項とその理由（`not_applicable`）。 */
export interface Shows {
  /** 事項の鍵 → 描いた要素の id（節・辺・線・寸法・群の id か、`$north` のように図の鍵）。 */
  shows: Map<string, string[]>;
  /** 事項の鍵 → 要らない理由。 */
  notApplicable: Map<string, string>;
  /** 読めなかった所（鍵の名前。読めない鍵全体なら null）。 */
  problems: { code: 'basis-shows-invalid' | 'basis-not-applicable-invalid'; key: string | null }[];
}

/** `basis.shows` と `basis.not_applicable` を読む。**読めない値を黙って捨てない**（捨てると、描いた事項が「無い」と言われて原因が見えない）。 */
export function showsOf(raw: unknown): Shows {
  const out: Shows = { shows: new Map(), notApplicable: new Map(), problems: [] };
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  const mapOf = (v: unknown): Record<string, unknown> | null =>
    v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  if (r.shows !== undefined && r.shows !== null) {
    const m = mapOf(r.shows);
    if (m === null) out.problems.push({ code: 'basis-shows-invalid', key: null });
    for (const [key, v] of Object.entries(m ?? {})) {
      const ids = (Array.isArray(v) ? v : [v]).map(textOf);
      if (ids.length === 0 || ids.some((id) => id === null)) out.problems.push({ code: 'basis-shows-invalid', key });
      else out.shows.set(key, ids as string[]);
    }
  }
  if (r.not_applicable !== undefined && r.not_applicable !== null) {
    const m = mapOf(r.not_applicable);
    if (m === null) out.problems.push({ code: 'basis-not-applicable-invalid', key: null });
    for (const [key, v] of Object.entries(m ?? {})) {
      const reason = textOf(v);
      if (reason === null) out.problems.push({ code: 'basis-not-applicable-invalid', key });
      else out.notApplicable.set(key, reason);
    }
  }
  return out;
}

/** 明示すべき事項の照らし合わせで見つかったもの。 */
export type RequiresFinding =
  /** 事項がどこにも描かれていない（`shows` に無く、`not_applicable` にも無い）。 */
  | { code: 'basis-requires-missing'; requirement: Requirement; id: null }
  /** `shows` が指した要素が図に無い。 */
  | { code: 'basis-requires-missing'; requirement: Requirement; id: string }
  /** 条件の無い事項（いつでも要る事項）を、要らないとした。 */
  | { code: 'basis-not-applicable-unconditional'; requirement: Requirement }
  /** 規則票に無い事項の鍵（綴り違い）。 */
  | { code: 'basis-shows-key-unknown'; key: string }
  /** 描いた所と、要らない理由の両方を書いた。 */
  | { code: 'basis-shows-conflict'; key: string };

/**
 * **明示すべき事項が、図に載っているか。** 図が `shows` で指した要素が図にあるかを見る。
 *
 * - `exists` は、図にある要素の id か、図の鍵（`$north`）なら真を返す
 * - **載っているかを見るのは、指した要素があるかまで。** その要素が事項を正しく描いているかは、見直し役が見る
 */
export function requiresFindings(requires: readonly Requirement[], s: Shows, exists: (id: string) => boolean): RequiresFinding[] {
  const found: RequiresFinding[] = [];
  const known = new Set(requires.map((r) => r.key));
  for (const req of requires) {
    const ids = s.shows.get(req.key);
    if (ids !== undefined) {
      for (const id of ids) if (!exists(id)) found.push({ code: 'basis-requires-missing', requirement: req, id });
      if (s.notApplicable.has(req.key)) found.push({ code: 'basis-shows-conflict', key: req.key });
      continue;
    }
    if (s.notApplicable.has(req.key)) {
      if (req.applies === null) found.push({ code: 'basis-not-applicable-unconditional', requirement: req });
      continue;
    }
    found.push({ code: 'basis-requires-missing', requirement: req, id: null });
  }
  for (const key of [...s.shows.keys(), ...s.notApplicable.keys()]) {
    if (!known.has(key) && !found.some((f) => f.code === 'basis-shows-key-unknown' && f.key === key)) found.push({ code: 'basis-shows-key-unknown', key });
  }
  return found;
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
  /** **重ねる先の票**（国の票から順に）。上書きの票で描いたときだけ。下端の 1 行に、上書きの票と並べて出す。 */
  bases: { rule: string; version: string; jurisdiction: Jurisdiction | null }[];
  /** 票の国と法域。下端の 1 行の規則の名前に添える（国・段が分からない票と、国の段の票は添えない）。 */
  jurisdiction: Jurisdiction | null;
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
  const text = t.watermark ?? [...r.bases].reverse().find((b) => b.watermark !== null)?.watermark ?? own.watermark?.text ?? null;
  // 上書きの票に但し書きが無ければ、重ねる先（国の票）の但し書きを使う
  const disclaimer = t.disclaimer ?? [...r.bases].reverse().find((b) => b.disclaimer !== null)?.disclaimer ?? null;
  const note = messages(japanese ? 'ja' : 'en').figure.basisNote(r.asOf, t.title, t.edition, disclaimer);
  // 出典は、重ねる先（国の票）から順に、上書きの票まで
  const fromRule = [...r.bases, t].flatMap(drawnSources).filter((s, i, all) => all.findIndex((o) => o.name === s.name) === i);
  const names = new Set(fromRule.map((s) => s.name));
  return {
    watermark: text === null ? null : { text, note },
    sources: [...fromRule, ...own.sources.filter((s) => !names.has(s.name))],
    basis: {
      rule: t.id, version: t.version, asOf: r.asOf, checked: t.checked, exported: today, expired: r.expired, japanese,
      bases: r.bases.map((b) => ({ rule: b.id, version: b.version, jurisdiction: b.jurisdiction })),
      jurisdiction: t.jurisdiction,
    },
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
