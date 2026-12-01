/**
 * **表と外部キーから ER 図の正本を起こす**（`src/er.ts`）。
 *
 * 受ける形は、外部キーの一覧（`relationships`）と、表ごとの列（`table`・`columns`）の JSON。
 * ここの表はすべて合成（customers ← orders ← order_lines）。
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';

import { erFromDb, type DbRelationship, type DbTable } from '../src/er.ts';

const ref = (name: string, schema: string | null = null) => ({ schema, name });

const relationships: DbRelationship[] = [
  { from_table: ref('order_lines'), from_columns: ['order_id'], to_table: ref('orders'), to_columns: ['id'], constraint_name: null },
  { from_table: ref('orders'), from_columns: ['customer_id'], to_table: ref('customers'), to_columns: ['id'], constraint_name: null },
];

const tables: DbTable[] = [
  {
    table: ref('order_lines'),
    primary_key: ['order_id', 'line_no'],
    columns: [
      { name: 'order_id', declared_type: 'INTEGER', nullable: false, primary_key: true, ordinal: 1 },
      { name: 'line_no', declared_type: 'INTEGER', nullable: false, primary_key: true, ordinal: 2 },
      { name: 'sku', declared_type: 'TEXT', nullable: true, primary_key: false, ordinal: 3 },
      { name: 'qty', declared_type: 'INTEGER', nullable: true, primary_key: false, ordinal: 4 },
    ],
  },
  {
    table: ref('orders'),
    primary_key: ['id'],
    columns: [
      { name: 'id', declared_type: 'INTEGER', nullable: false, primary_key: true, ordinal: 1 },
      { name: 'customer_id', declared_type: 'INTEGER', nullable: true, primary_key: false, ordinal: 2 },
      { name: 'placed_at', declared_type: 'TEXT', nullable: false, primary_key: false, ordinal: 3 },
    ],
  },
];

type Out = {
  groups: { id: string; label: string }[];
  nodes: { id: string; label: string; group: string }[];
  edges: { from: string; to: string; ends: { from: string; to: string } }[];
};
const build = (t = tables, r = relationships): Out =>
  parseYaml(erFromDb({ title: 'shop', tables: t, relationships: r })) as Out;
const columns = (out: Out, table: string): string[] => {
  const group = out.groups.find((g) => g.label === table)!.id;
  return out.nodes.filter((n) => n.group === group).map((n) => n.label);
};

describe('表と外部キーから ER 図', () => {
  it('**表は器、列は 1 つずつの箱、外部キーは参照される列から持つ列への線**', () => {
    const out = build();
    assert.deepEqual(out.groups.map((g) => g.label).sort(), ['customers', 'order_lines', 'orders']);
    assert.deepEqual(
      out.edges.map((e) => `${e.from}>${e.to}`),
      ['orders-id>order-lines-order-id', 'customers-id>orders-customer-id'],
    );
  });

  it('**1 の側の端は、外部キーの列の NULL 可で決める**（NOT NULL は棒 2 本、NULL 可は丸＋棒）', () => {
    const [lines, orders] = build().edges;
    assert.deepEqual(lines!.ends, { from: 'bar-bar', to: 'dot-crow' });
    assert.deepEqual(orders!.ends, { from: 'dot-bar', to: 'dot-crow' });
  });

  it('列が分からない表は、外部キーに出てくる列だけを箱にし、1 の側は棒 1 本で言い切らない', () => {
    const out = build(tables.filter((t) => t.table.name !== 'orders'));
    assert.equal(out.edges[1]!.ends.from, 'bar');
    assert.deepEqual(columns(out, 'customers'), ['id']);
    assert.deepEqual(columns(out, 'orders').sort(), ['FK customer_id', 'id']);
  });

  it('**列は元の順に 1 行ずつ。主キーは PK、外部キーは FK、NULL を許さない列は NOT NULL**', () => {
    const out = build();
    assert.deepEqual(columns(out, 'order_lines'), ['PK FK order_id INTEGER', 'PK line_no INTEGER', 'sku TEXT', 'qty INTEGER']);
    assert.deepEqual(columns(out, 'orders'), ['PK id INTEGER', 'FK customer_id INTEGER', 'placed_at TEXT NOT NULL']);
  });

  it('**複合の外部キーは、列の組ごとに線を引く**', () => {
    const r: DbRelationship[] = [
      { from_table: ref('a'), from_columns: ['x1', 'x2'], to_table: ref('b'), to_columns: ['y1', 'y2'] },
    ];
    const out = build([], r);
    assert.deepEqual(out.edges.map((e) => `${e.from}>${e.to}`), ['b-y1>a-x1', 'b-y2>a-x2']);
  });

  it('**同じ名前の表が別の schema にあっても、別の器にする**（器の名前に schema を付ける）', () => {
    const r: DbRelationship[] = [
      { from_table: ref('users', 'audit'), from_columns: ['user_id'], to_table: ref('users', 'public'), to_columns: ['id'] },
    ];
    const out = build([], r);
    assert.deepEqual(out.groups.map((g) => g.label).sort(), ['audit.users', 'public.users']);
    assert.equal(new Set(out.groups.map((g) => g.id)).size, 2);
  });

  it('**出した正本は、そのまま読めて描ける**', async () => {
    const { placedFindings } = await import('../src/cli.ts');
    const text = erFromDb({ title: 'shop', tables, relationships });
    const found = await placedFindings(text);
    assert.deepEqual(found.filter((f) => f.severity === 'error'), [], found.map((f) => f.message).join('\n'));
  });
});
