/**
 * **規則票の版ごとに、描く要素を切り替える**（要素の `in_versions`。仕様 §3.0.32「版ごとの要素」）。
 *
 * 2026-12-24 に足した。離婚届の旧様式と新様式のように、**同じ文書の版で欄が違う**図のため。
 *
 * ```yaml
 * basis: { rule: jp/koseki/rikon, as_of: 2026-03-01 }
 * nodes:
 *   - id: ko-otto
 *     label: 夫が親権を行なう子
 *     in_versions: [ 2025-05-26 ]   # この版を選んだときだけ描く
 * ```
 *
 * - `basis` が選んだ版（`as_of` の日に施行されている版）が `in_versions` に無い要素は、**描かない**
 * - `in_versions` の無い要素は、どの版でも描く
 * - **正本からは消さない。** 描く側へ渡す写しから外すだけ。隠れた要素への人の手直し（`pins`）は正本に残り、版を戻すと効く
 * - 辺は、端の節か群が描かれなければ描かない。群を描かなければ、中の節も描かない。寸法は、指した節が描かれなければ描かない
 * - **位置や字だけが版で違う要素**は、2 つに分けずに `per_version: { <版>: { at: …, points: … } }` で、その版の値だけを上書きする。
 *   要素が 1 つのままなので、人の手直し（`pins`）は版をまたいで効く
 *
 * 置いた部品（`src/parts.ts`）と同じく、**描く・書き出す側が読む文字列を返す**。鍵が無ければ同じ文字列をそのまま返す。
 */
import { isMap, isSeq, parseDocument } from 'yaml';
import type { Document, YAMLMap } from 'yaml';

import { basisOf, defaultRuleBook, localToday, resolveBasis, type BasisOptions, type RuleBook } from './basis.ts';
import { TO_STRING_OPTIONS } from './format.ts';

/** 要素を書く並び。**この 5 つの要素に `in_versions` を書ける。** */
export const VERSIONED_PARTS = ['groups', 'nodes', 'edges', 'paths', 'dims'] as const;

/** 版の字（票の `version` と同じ形。`YYYY-MM-DD` か `YYYY-MM`）。 */
const VERSION = /^\d{4}-\d{2}(-\d{2})?$/;

/** 版の字（`Date` で読まれても字に戻す）。 */
function versionText(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' && VERSION.test(v.trim())) return v.trim();
  return null;
}

/** `in_versions` を読む。**無ければ null、読めなければ `'invalid'`**（一覧でない・空・版の形でない値）。 */
export function inVersionsOf(raw: unknown): string[] | null | 'invalid' {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.length === 0) return 'invalid';
  const out: string[] = [];
  for (const v of raw) {
    const text = versionText(v);
    if (text === null) return 'invalid';
    out.push(text);
  }
  return out;
}

/**
 * `per_version` の中に書けない鍵 —— 要素の名前、版を選ぶ鍵そのもの、**ほかの要素を指す鍵**（辺・寸法の `from` ・ `to`、節の `group`）。
 * 指す先を版で替えると、描かない要素を決めたあとで指す先が変わり（描かない群へ入る・無い節へ引く）、
 * 辺の手直しの鍵（`<from>><to>`）もその版で効かなくなる。指す先が違うなら、`in_versions` で要素を分ける。
 */
export const PER_VERSION_FIXED: readonly string[] = ['id', 'in_versions', 'per_version', 'from', 'to', 'group'];

/** ほかの要素を指す鍵（`PER_VERSION_FIXED` のうち、検査の文を分けるもの）。 */
export const PER_VERSION_REFERENCES: readonly string[] = ['from', 'to', 'group'];

/** `per_version` が読めない理由。検査が、理由ごとに文を分ける。 */
export type PerVersionProblem =
  | { kind: 'shape' }
  | { kind: 'reference'; version: string; key: string }
  | { kind: 'fixed'; version: string; key: string }
  | { kind: 'duplicate'; version: string };

/** `per_version` が読めない理由（読めれば null）。`perVersionOf` が `'invalid'` を返すのと同じ所で止まる。 */
export function perVersionProblemOf(raw: unknown): PerVersionProblem | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw) || raw instanceof Date || Object.keys(raw).length === 0) return { kind: 'shape' };
  const seen = new Set<string>();
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const version = versionText(key);
    if (version === null || value === null || typeof value !== 'object' || Array.isArray(value)) return { kind: 'shape' };
    const bad = Object.keys(value).find((k) => PER_VERSION_FIXED.includes(k));
    if (bad !== undefined) return { kind: PER_VERSION_REFERENCES.includes(bad) ? 'reference' : 'fixed', version, key: bad };
    if (seen.has(version)) return { kind: 'duplicate', version };
    seen.add(version);
  }
  return null;
}

/**
 * `per_version` を読む。**無ければ null、読めなければ `'invalid'`**
 * （写像でない・鍵が版の形でない・値が写像でない・`id` などの書けない鍵を書いた）。
 */
export function perVersionOf(raw: unknown): Map<string, Record<string, unknown>> | null | 'invalid' {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw) || raw instanceof Date) return 'invalid';
  const out = new Map<string, Record<string, unknown>>();
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const version = versionText(key);
    if (version === null || value === null || typeof value !== 'object' || Array.isArray(value)) return 'invalid';
    if (Object.keys(value).some((k) => PER_VERSION_FIXED.includes(k))) return 'invalid';
    // 前後の空白を削ると同じ版になる鍵（`2025-05-26` と `"2025-05-26 "`）は、どちらが勝つか決まらない
    if (out.has(version)) return 'invalid';
    out.set(version, value as Record<string, unknown>);
  }
  return out.size === 0 ? 'invalid' : out;
}

/** `basis` が指す票の、すべての版（検査が「無い版」を言うため）。 */
export function versionsOfRule(rule: string, book: RuleBook): string[] {
  return book
    .filter((e) => e.table?.id === rule)
    .map((e) => e.table!.version)
    .sort();
}

/**
 * **選んだ版**。`basis` が無い・解けないときは null（解けない理由は `src/basis.ts` が言い、描かずに止める）。
 */
export function chosenVersion(rawBasis: unknown, options: BasisOptions = {}): string | null {
  const basis = basisOf(rawBasis);
  if (basis === null || 'code' in basis) return null;
  const r = resolveBasis(basis, options.rules ?? defaultRuleBook(), options.today ?? localToday());
  return r.ok ? r.table.version : null;
}

const items = (doc: Document, key: string): YAMLMap[] => {
  const node = doc.get(key, true);
  return isSeq(node) ? node.items.filter((item): item is YAMLMap => isMap(item)) : [];
};

/** 辺・寸法の端が指す節か群の id（点で指した端は null）。 */
function endId(end: unknown): string | null {
  if (typeof end === 'string') return end;
  if (end !== null && typeof end === 'object' && 'node' in end) return String((end as { node: unknown }).node);
  return null;
}

/** 選んだ版で描かない要素（`in_versions` に選んだ版が無いものと、それに連なるもの）。 */
interface Hidden {
  /** 群・節・線・寸法の id と、辺の `<from>><to>`。 */
  ids: Set<string>;
  /** 外す要素そのもの（id の無い線も外すため）。 */
  items: Set<YAMLMap>;
}

function hiddenOf(doc: Document, version: string): Hidden {
  const hidden: Hidden = { ids: new Set(), items: new Set() };
  const out = (item: YAMLMap): boolean => {
    const v = inVersionsOf(item.toJSON().in_versions);
    return Array.isArray(v) && !v.includes(version);
  };
  const hide = (item: YAMLMap, id: string | null): void => {
    hidden.items.add(item);
    if (id !== null) hidden.ids.add(id);
  };
  const idText = (v: unknown): string | null => (v === undefined || v === null ? null : String(v));
  for (const g of items(doc, 'groups')) if (out(g)) hide(g, idText(g.get('id')));
  for (const n of items(doc, 'nodes')) {
    if (out(n) || hidden.ids.has(String(n.get('group') ?? ''))) hide(n, idText(n.get('id')));
  }
  const ended = (json: { from?: unknown; to?: unknown }): boolean =>
    [endId(json.from), endId(json.to)].some((e) => e !== null && hidden.ids.has(e));
  for (const p of items(doc, 'paths')) if (out(p)) hide(p, idText(p.get('id')));
  for (const d of items(doc, 'dims')) if (out(d) || ended(d.toJSON())) hide(d, idText(d.get('id')));
  for (const e of items(doc, 'edges')) {
    const json = e.toJSON() as { from?: unknown; to?: unknown };
    if (out(e) || ended(json)) hide(e, `${endId(json.from)}>${endId(json.to)}`);
  }
  return hidden;
}

/**
 * **選んだ版で描かない要素の id**（群・節・線・寸法。辺は `<from>><to>`）。
 * 検査が、`basis.shows` が隠れた要素を指していないかを見るのに使う。
 */
export function hiddenIds(doc: Document, version: string): Set<string> {
  return hiddenOf(doc, version).ids;
}

/**
 * **描く・書き出す側が読む文字列を返す。** 選んだ版で描かない要素を外し、残した要素から `in_versions` を外す。
 * `in_versions` を 1 つも書いていない・`basis` が無い・解けない図は、**同じ文字列をそのまま返す**
 * （`basis` の無い図に書いた鍵は検査が `in-versions-without-basis` で知らせる。黙って消さない）。
 */
export function selectVersion(text: string, options: BasisOptions = {}): string {
  if (!text.includes('in_versions') && !text.includes('per_version')) return text;
  const doc = parseDocument(text);
  if (doc.errors.length > 0 || !isMap(doc.contents)) return text;
  const version = chosenVersion(doc.toJS().basis, options);
  if (version === null) return text;
  return selectedCopy(doc, version);
}

/**
 * **決めた版の写し**（`as_of` で選ばずに版を渡す）。検査が、選ばれていない版の写しも確かめるのに使う
 * （`per_version` の中の値は、その版の写しで初めて節・線の値になる）。
 */
export function selectAs(text: string, version: string): string {
  const doc = parseDocument(text);
  if (doc.errors.length > 0 || !isMap(doc.contents)) return text;
  return selectedCopy(doc, version);
}

/** 文書をその版の写しに書き換えて、字にする（渡した文書は書き換わる）。 */
function selectedCopy(doc: Document, version: string): string {
  const hidden = hiddenOf(doc, version).items;
  for (const key of VERSIONED_PARTS) {
    const seq = doc.get(key, true);
    if (!isSeq(seq)) continue;
    seq.items = seq.items.filter((item) => !isMap(item) || !hidden.has(item));
    for (const item of seq.items) if (isMap(item)) applyVersion(doc, item, version);
  }
  return doc.toString(TO_STRING_OPTIONS);
}

/** 残した要素に、選んだ版の値（`per_version`）を当て、版を選ぶ 2 つの鍵を外す。 */
function applyVersion(doc: Document, item: YAMLMap, version: string): void {
  const over = perVersionOf(item.toJSON().per_version);
  item.delete('in_versions');
  item.delete('per_version');
  if (over === null || over === 'invalid') return;
  for (const [key, value] of Object.entries(over.get(version) ?? {})) item.set(key, doc.createNode(value));
}
