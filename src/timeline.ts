/**
 * **表（TSV）から、時間の帯の図の正本を起こす**（`pnpm timeline`。2026-11-30）。
 *
 * 横を時間にして、1 行を「尺の幅の箱」として左から詰めて並べる。
 * MV のカット表・曲の構成・番組の進行表のように、**区間が切れ目なく続く表**を想定する。
 *
 * - 帯（track）は TSV 1 枚で 1 段。列は「名前・秒（尺）・種類」。見出しの行があれば、
 *   見出しの語で列を選ぶ（名前は 素材／内容／名前／label、尺は 秒／尺／duration、種類は 種類／kind／type）
 * - 種類があれば、種類ごとに面の色を変え、凡例を出す
 * - 値の線（level）は TSV 1 枚。列は「時刻（秒か m:ss）・値」。帯の下に折れ線で重ねる
 *
 * 出すのは配置図（座標を書く）。位置は人が直せて、直した分は `pins:` に残る。
 */
import { Document, isMap, isSeq } from 'yaml';

import { TO_STRING_OPTIONS } from './format.ts';

export interface Segment {
  readonly label: string;
  /** 名前が箱に入らないときに代わりに出す短い名（見出しのある表の、名前とは別の 1 列目。番号など）。 */
  readonly short: string | null;
  readonly seconds: number;
  readonly kind: string | null;
}

export interface Track {
  readonly name: string;
  readonly segments: readonly Segment[];
}

export interface Level {
  readonly name: string;
  readonly points: readonly { readonly t: number; readonly v: number }[];
}

export interface TimelineInput {
  readonly title: string;
  readonly tracks: readonly Track[];
  readonly level: Level | null;
  /** 断り書き（言葉は messages から渡す）。 */
  readonly words: { readonly scale: (px: number) => string };
}

/** 種類の色。2 つまでは見分けやすい青と橙、それより多ければ順に足す。 */
const COLORS = ['#3d9ae8', '#e8903d', '#5aa86a', '#d8b53c', '#9b6bd6', '#d65b7a'];

/** 見出しの語。日本語は符号位置で書く（`src/` の外に言葉を置く決まり。`test/messages.test.ts`）。 */
const word = (...points: number[]): string => String.fromCodePoint(...points);
// 素材・内容・名前
const LABEL_WORDS = [word(0x7d20, 0x6750), word(0x5185, 0x5bb9), word(0x540d, 0x524d), 'label', 'name'];
// 秒・尺・長さ
const SECOND_WORDS = [word(0x79d2), word(0x5c3a), word(0x9577, 0x3055), 'duration', 'seconds', 'sec'];
// 種類
const KIND_WORDS = [word(0x7a2e, 0x985e), 'kind', 'type'];

/** `m:ss`・`h:mm:ss`・秒の数を、秒に直す。読めなければ NaN。 */
export function secondsOf(text: string): number {
  const t = text.trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const parts = t.split(':');
  if (parts.length < 2 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return Number.NaN;
  return parts.reduce((sum, p) => sum * 60 + Number(p), 0);
}

const rowsOf = (tsv: string): string[][] =>
  tsv.split(/\r?\n/).filter((l) => l.trim() !== '' && !l.startsWith('#')).map((l) => l.split('\t').map((c) => c.trim()));

function columnOf(header: readonly string[], words: readonly string[]): number {
  return header.findIndex((h) => words.some((w) => h.toLowerCase().includes(w.toLowerCase())));
}

/** 帯の TSV を読む。見出しがあれば語で列を選び、無ければ 1 列目＝名前・2 列目＝秒・3 列目＝種類。 */
export function readTrack(name: string, tsv: string): Track {
  const rows = rowsOf(tsv);
  const headed = rows.length > 0 && rows[0]!.every((c) => Number.isNaN(secondsOf(c)));
  let label = 0;
  let seconds = 1;
  let kind = 2;
  if (headed) {
    const header = rows[0]!;
    const s = columnOf(header, SECOND_WORDS);
    const l = columnOf(header, LABEL_WORDS);
    const k = columnOf(header, KIND_WORDS);
    seconds = s >= 0 ? s : 1;
    label = l >= 0 ? l : 0;
    kind = k;
  }
  const segments = (headed ? rows.slice(1) : rows)
    .map((r) => ({
      label: r[label] ?? '',
      short: label !== 0 && seconds !== 0 && kind !== 0 ? (r[0] || null) : null,
      seconds: secondsOf(r[seconds] ?? ''),
      kind: kind >= 0 ? (r[kind] || null) : null,
    }))
    .filter((s) => Number.isFinite(s.seconds) && s.seconds > 0);
  return { name, segments };
}

/** 値の線の TSV を読む。1 列目＝時刻（秒か m:ss）、2 列目＝値。見出しの行は飛ばす。 */
export function readLevel(name: string, tsv: string): Level {
  const rows = rowsOf(tsv);
  // 見出しの 2 列目（単位など）は、段の名前に添える
  const unit = rows.length > 0 && Number.isNaN(Number(rows[0]![1])) && Number.isNaN(secondsOf(rows[0]![0] ?? '')) ? rows[0]![1] : undefined;
  const points = rows
    .map((r) => ({ t: secondsOf(r[0] ?? ''), v: Number(r[1]) }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));
  return { name: unit ? `${name} ${unit}` : name, points };
}

const fmt = (t: number): string => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
/** 文字の幅の見積もり（全角 14px・半角 7.5px ＋ 余白）。 */
const widthOf = (s: string): number => Math.ceil([...s].reduce((a, c) => a + (c.charCodeAt(0) < 0x80 ? 7.5 : 14), 0) + 16);
/** 目盛の間隔（秒）。だいたい 10 本前後に収まるもの。 */
function stepFor(total: number): number {
  for (const s of [1, 2, 5, 10, 15, 30, 60, 120, 300, 600]) if (total / s <= 14) return s;
  return 1200;
}
/**
 * 箱に出す名前。**入らなければ短い名（番号）、それも入らなければ空**（箱の外へ押し出された名前は、
 * 隣の段に重なって誰の名前か分からなくなる）。縦に立てれば入る短い名前は、描く側が立てる。
 */
function fitting(s: Segment, w: number): string {
  if (widthOf(s.label) - 8 <= w || (w >= 22 && [...s.label].length <= 3)) return s.label;
  if (s.short !== null && widthOf(s.short) <= w) return s.short;
  return '';
}

export function timelineFrom(input: TimelineInput): string {
  const total = Math.max(1, ...input.tracks.map((t) => t.segments.reduce((a, s) => a + s.seconds, 0)), ...(input.level?.points.map((p) => p.t) ?? []));
  const px = Math.max(2, Math.min(24, Math.floor(960 / total)));
  const left = Math.max(110, ...input.tracks.map((t) => widthOf(t.name) + 24), input.level ? widthOf(input.level.name) + 24 : 0);
  const x = (t: number): number => left + Math.round(t * px * 10) / 10;
  const nodes: Record<string, unknown>[] = [];
  const paths: Record<string, unknown>[] = [];
  const note = (id: string, label: string, at: { x: number; y: number }, w = widthOf(label)) =>
    nodes.push({ id, label, marker: 'none', align: 'left', at, size: { w, h: 20 } });

  const step = stepFor(total);
  for (let t = 0; t <= total + 1e-9; t += step) note(`t${t}`, fmt(t), { x: x(t) - 18, y: 20 }, 40);

  const kinds = [...new Set(input.tracks.flatMap((t) => t.segments.map((s) => s.kind).filter((k): k is string => k !== null)))];
  const palette = Object.fromEntries(kinds.map((k, i) => [k, COLORS[i % COLORS.length]!]));
  let y = 50;
  input.tracks.forEach((track, ti) => {
    note(`row${ti}`, track.name, { x: 10, y: y + 18 });
    let t = 0;
    track.segments.forEach((s, si) => {
      const w = Math.round(s.seconds * px * 10) / 10;
      nodes.push({
        id: `s${ti}-${si + 1}`,
        label: fitting(s, w),
        ...(s.kind !== null ? { fill: s.kind } : {}),
        at: { x: x(t), y },
        size: { w, h: 56 },
      });
      t += s.seconds;
    });
    y += 76;
  });

  if (input.level !== null && input.level.points.length >= 2) {
    const vs = input.level.points.map((p) => p.v);
    const lo = Math.floor(Math.min(...vs));
    const hi = Math.ceil(Math.max(...vs));
    const span = Math.max(1, hi - lo);
    const H = 160;
    const top = y + 10;
    const yOf = (v: number): number => Math.round((top + ((hi - v) / span) * H) * 10) / 10;
    note('level', input.level.name, { x: 10, y: top + H / 2 - 10 });
    nodes.push({ id: 'level-panel', label: '', at: { x: x(0), y: top }, size: { w: Math.round(total * px * 10) / 10, h: H } });
    for (const v of [hi, lo]) {
      note(`v${v < 0 ? `m${-v}` : v}`, String(v).replace('-', '−'), { x: x(0) - 50, y: yOf(v) - 10 }, 44);
    }
    paths.push({
      id: 'level-line',
      points: input.level.points.map((p) => [x(p.t), yOf(p.v)]),
      weight: 'thick',
      ends: { from: 'none', to: 'none' },
    });
    y = top + H + 20;
  }

  kinds.forEach((k, i) => {
    const kx = x(0) + i * 120;
    nodes.push({ id: `key${i}`, label: '', fill: k, at: { x: kx, y: y + 10 }, size: { w: 26, h: 18 } });
    note(`key${i}-name`, k, { x: kx + 32, y: y + 9 });
  });
  note('scale', input.words.scale(px), { x: x(0) + Math.max(1, kinds.length) * 120, y: y + 9 });

  const doc = new Document({
    version: 1,
    kind: 'placement',
    title: input.title,
    ...(kinds.length > 0 ? { palette } : {}),
    nodes,
    ...(paths.length > 0 ? { paths } : {}),
  });
  const flow = (node: unknown): void => {
    if (isMap(node)) {
      for (const pair of node.items) {
        const k = (pair.key as { value?: unknown } | null)?.value;
        if ((k === 'at' || k === 'size' || k === 'ends') && isMap(pair.value)) pair.value.flow = true;
        else if (k === 'points' && isSeq(pair.value)) pair.value.items.forEach((p) => { if (isSeq(p)) p.flow = true; });
        else flow(pair.value);
      }
    } else if (isSeq(node)) node.items.forEach(flow);
  };
  flow(doc.contents);
  return doc.toString(TO_STRING_OPTIONS);
}
