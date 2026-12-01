/**
 * **データベースの表と外部キーから、ER 図の正本を起こす**（`pnpm er`。2026-11-30）。
 *
 * 受けるのは、表の一覧（列・主キー）と外部キーの一覧の JSON。外部キーは `relationships` の配列
 * （`from_table`・`from_columns`・`to_table`・`to_columns`）、表は 1 つずつ `table`・`primary_key`・`columns`
 * （`name`・`declared_type`・`nullable`・`primary_key`・`ordinal`）。データベースを読む MCP がよく返す形。
 * 図は構成図（座標を書かない）なので、並べ方は自動に任せ、人が直した位置は `pins:` に残る。
 *
 * 線の端（鳥の足記法）は、スキーマから言えることだけを言う。
 *
 * - 参照される側（1）：外部キーの列が NOT NULL なら棒 2 本（必ずちょうど 1）、NULL 可なら丸＋棒（0 か 1）。
 *   列が分からなければ棒 1 本（「1」とだけ言う）
 * - 外部キーを持つ側（多）：丸＋鳥の足（0 以上）。「必ず 1 行以上ある」はスキーマからは分からない
 */
import { Document, isMap, isSeq } from 'yaml';

import { TO_STRING_OPTIONS } from './format.ts';
import type { End } from './ends.ts';

export interface DbTableRef {
  readonly schema: string | null;
  readonly name: string;
}

export interface DbColumn {
  readonly name: string;
  readonly declared_type?: string | null;
  readonly nullable?: boolean | null;
  readonly primary_key?: boolean | null;
  readonly ordinal?: number | null;
}

export interface DbTable {
  readonly table: DbTableRef;
  readonly primary_key?: readonly string[] | null;
  readonly columns: readonly DbColumn[];
}

export interface DbRelationship {
  readonly from_table: DbTableRef;
  readonly from_columns: readonly string[];
  readonly to_table: DbTableRef;
  readonly to_columns: readonly string[];
  readonly constraint_name?: string | null;
}

export interface ErInput {
  readonly title: string;
  readonly tables: readonly DbTable[];
  readonly relationships: readonly DbRelationship[];
}

const key = (ref: DbTableRef): string => (ref.schema === null ? ref.name : `${ref.schema}.${ref.name}`);

/** 正本の id に使える形（英数字とハイフン）。日本語の表名でも、重ならない id を作る。 */
function idsFor(keys: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const k of keys) {
    const base = k.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 't';
    let id = /^[A-Za-z]/.test(base) ? base : `t-${base}`;
    for (let i = 2; used.has(id); i += 1) id = `${base}-${i}`;
    used.add(id);
    out.set(k, id);
  }
  return out;
}

/** 列の 1 行：主キーは PK、外部キーは FK、NULL を許さない列は NOT NULL。 */
function columnLine(c: DbColumn, pk: boolean, fk: boolean): string {
  const marks = [pk ? 'PK' : '', fk ? 'FK' : ''].filter(Boolean);
  const type = c.declared_type ? ` ${c.declared_type}` : '';
  const notNull = c.nullable === false && !pk ? ' NOT NULL' : '';
  return `${marks.length > 0 ? `${marks.join(' ')} ` : ''}${c.name}${type}${notNull}`;
}

/** 参照される側（1）の端。外部キーの列の NULL 可で決める。分からなければ棒 1 本。 */
function oneEnd(rel: DbRelationship, byKey: ReadonlyMap<string, DbTable>): End {
  const owner = byKey.get(key(rel.from_table));
  if (owner === undefined) return 'bar';
  const cols = rel.from_columns.map((name) => owner.columns.find((c) => c.name === name));
  if (cols.some((c) => c === undefined || c.nullable === null || c.nullable === undefined)) return 'bar';
  return cols.some((c) => c!.nullable === true) ? 'dot-bar' : 'bar-bar';
}

/**
 * **表は器（`groups`）、列は 1 つずつの箱、外部キーは列どうしの線。**
 *
 * 構成図の箱は文字を 1 行しか持てないので、列の一覧を 1 つの箱の副題に詰めると
 * 1 行につながって箱からはみ出した（2026-11-30 に合成の 3 表で描いて見た）。
 * 列を箱にすると、外部キーの線が「どの列からどの列へ」を言える —— データベースの設計図でよく使う描き方。
 */
export function erFromDb(input: ErInput): string {
  const byKey = new Map(input.tables.map((t) => [key(t.table), t]));
  const keys = [...new Set([
    ...input.tables.map((t) => key(t.table)),
    ...input.relationships.flatMap((r) => [key(r.to_table), key(r.from_table)]),
  ])];
  const ids = idsFor(keys);
  const foreign = new Map<string, Set<string>>();
  for (const r of input.relationships) {
    const set = foreign.get(key(r.from_table)) ?? new Set<string>();
    r.from_columns.forEach((c) => set.add(c));
    foreign.set(key(r.from_table), set);
  }
  // 表ごとの列（describe が無い表は、外部キーに出てくる列だけ）
  const columnsOf = new Map<string, { name: string; line: string }[]>();
  for (const k of keys) {
    const table = byKey.get(k);
    const fks = foreign.get(k) ?? new Set<string>();
    if (table !== undefined) {
      const pk = new Set(table.primary_key ?? table.columns.filter((c) => c.primary_key === true).map((c) => c.name));
      columnsOf.set(k, [...table.columns]
        .sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
        .map((c) => ({ name: c.name, line: columnLine(c, pk.has(c.name), fks.has(c.name)) })));
      continue;
    }
    const named = new Set<string>();
    for (const r of input.relationships) {
      if (key(r.to_table) === k) r.to_columns.forEach((c) => named.add(c));
      if (key(r.from_table) === k) r.from_columns.forEach((c) => named.add(c));
    }
    columnsOf.set(k, [...named].map((name) => ({ name, line: fks.has(name) ? `FK ${name}` : name })));
  }
  const columnIds = new Map<string, string>();
  const groups = keys.map((k) => {
    const ref = refOf(k, input);
    return { id: ids.get(k)!, label: ref.schema === null ? ref.name : `${ref.schema}.${ref.name}` };
  });
  const nodes = keys.flatMap((k) => {
    const cols = columnsOf.get(k) ?? [];
    const local = idsFor(cols.map((c) => `${ids.get(k)}-${c.name}`));
    return cols.map((c) => {
      const id = local.get(`${ids.get(k)}-${c.name}`)!;
      columnIds.set(`${k}\u0000${c.name}`, id);
      return { id, label: c.line, group: ids.get(k)! };
    });
  });
  const edges = input.relationships.flatMap((r) => {
    const ends = { from: oneEnd(r, byKey), to: 'dot-crow' as End };
    return r.from_columns.map((col, i) => ({
      from: columnIds.get(`${key(r.to_table)}\u0000${r.to_columns[i] ?? r.to_columns[0]}`)!,
      to: columnIds.get(`${key(r.from_table)}\u0000${col}`)!,
      ends,
    }));
  });
  const doc = new Document({ version: 1, title: input.title, groups, nodes, edges });
  for (const pair of isMap(doc.contents) ? doc.contents.items : []) {
    if (!isSeq(pair.value)) continue;
    for (const item of pair.value.items) {
      if (!isMap(item)) continue;
      for (const inner of item.items) if (isMap(inner.value)) inner.value.flow = true;
    }
  }
  return doc.toString(TO_STRING_OPTIONS);
}

function refOf(k: string, input: ErInput): DbTableRef {
  return input.tables.find((t) => key(t.table) === k)?.table ?? refFromRels(k, input.relationships);
}

function refFromRels(k: string, rels: readonly DbRelationship[]): DbTableRef {
  for (const r of rels) {
    if (key(r.to_table) === k) return r.to_table;
    if (key(r.from_table) === k) return r.from_table;
  }
  return { schema: null, name: k };
}
