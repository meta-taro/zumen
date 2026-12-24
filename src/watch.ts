/**
 * **改正の見張り**（規則票の `watch`）。2026-12-24。
 *
 * 規則票は、改正を知るために見るもの（`watch`）を持つ。ここまでは記録だけで、機械は見に行かなかった。
 * **機械で見られる情報源**について、票を照らした日（`checked`）に見えていた値（`seen`）を票に書いておき、
 * いま見える値と食い違えば「変わった」と言う。前回の結果を別のファイルに持たない —— 票そのものが、照らした時点の値を持つ。
 *
 * | `kind` | 見るもの | `seen` に書く値 |
 * |---|---|---|
 * | `ecfr` | eCFR の版の一覧（`/api/versioner/v1/versions/title-<n>.json`）| その部・節のいちばん新しい改正日（`YYYY-MM-DD`）|
 * | `irs-form` | IRS の様式の一覧（`irs.gov/forms-instructions-and-publications?find=…`）| 現行の版（`Mar 2024` ・ `2027`）|
 * | `irs-draft` | IRS の下書きの一覧（`irs.gov/draft-tax-forms?find=…`）| 下書きの版。下書きが無かったら書かない（null）|
 * | `egov-law` | e-Gov 法令 API v2 の改正の一覧（`/api/2/law_revisions/<法令 ID>`）| いちばん新しい改正の `law_revision_id`（施行前のものも含む）|
 * | `pdf-title` | 様式の PDF そのもの（`url`）の題。版の字を持つ題を、trailer の `/Info` が指す obj の `/Title` → XMP の `dc:title` の順に探す | 題の中の版の字（`Rev. 56 (1-26)`）|
 * | `page` | ページ（人が見る）| 書かない。機械では見ない |
 *
 * **ここは網に出ない。** 取ってきた字を渡すと、読んで比べるだけ（テストは手元の写しで回す）。取りに行くのは
 * `scripts/watch-rules.mjs`（`pnpm watch:rules`）。**見に行けなかったものを「変わっていない」と扱わない。**
 */

/** 見張りの情報源 1 つ。 */
export type WatchSource =
  | { kind: 'ecfr'; title: number; part: string; section: string | null; seen: string | null }
  | { kind: 'irs-form'; find: string; pdf: string; seen: string | null }
  | { kind: 'irs-draft'; find: string; pdf: string; seen: string | null }
  | { kind: 'egov-law'; lawId: string; seen: string | null }
  | { kind: 'pdf-title'; url: string; seen: string | null }
  | { kind: 'page'; url: string };

/** 読めない値・欠けた値（票の読み方と同じ形。`src/basis.ts` の `RuleProblem`）。 */
export interface WatchProblem {
  key: string;
  kind: 'missing' | 'format';
}

const KEYS: Readonly<Record<WatchSource['kind'], readonly string[]>> = {
  ecfr: ['kind', 'title', 'part', 'section', 'seen'],
  'irs-form': ['kind', 'find', 'pdf', 'seen'],
  'irs-draft': ['kind', 'find', 'pdf', 'seen'],
  'egov-law': ['kind', 'law_id', 'seen'],
  'pdf-title': ['kind', 'url', 'seen'],
  page: ['kind', 'url'],
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PART = /^\d+[A-Z]?$/;
const PDF = /^[a-z0-9]+$/;
const LAW_ID = /^[0-9A-Z]+$/;
const URL_RE = /^https?:\/\//;
/** PDF の題に刷られた版の字（カリフォルニア州 EDD の「Rev. 56 (1-26)」の形：通し番号と、月-年の下 2 桁）。 */
const PDF_REV = /Rev\.\s*(\d+)\s*\((\d{1,2})-(\d{2})\)/;

/** 字の値（数で書いた `part: 1904` も字として読む。YAML は日付を `Date` にするので字に戻す）。 */
function text(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
}

/** 1 つの情報源を読む。読めなければ null と問題。 */
function sourceOf(raw: unknown, at: string, problems: WatchProblem[]): WatchSource | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    problems.push({ key: at, kind: 'format' });
    return null;
  }
  const r = raw as Record<string, unknown>;
  const kind = text(r.kind);
  if (kind === null) {
    problems.push({ key: `${at}.kind`, kind: 'missing' });
    return null;
  }
  if (!(kind in KEYS)) {
    problems.push({ key: `${at}.kind`, kind: 'format' });
    return null;
  }
  const k = kind as WatchSource['kind'];
  const before = problems.length;
  for (const key of Object.keys(r).filter((key) => !KEYS[k].includes(key))) problems.push({ key: `${at}.${key}`, kind: 'format' });
  const need = (key: string, ok: (t: string) => boolean): string => {
    const value = text(r[key]);
    if (value === null) problems.push({ key: `${at}.${key}`, kind: 'missing' });
    else if (!ok(value)) problems.push({ key: `${at}.${key}`, kind: 'format' });
    return value ?? '';
  };
  const optional = (key: string, ok: (t: string) => boolean): string | null => {
    const value = text(r[key]);
    if (value !== null && !ok(value)) problems.push({ key: `${at}.${key}`, kind: 'format' });
    return value;
  };
  const any = (): boolean => true;
  let source: WatchSource;
  switch (k) {
    case 'ecfr': {
      const title = need('title', (t) => /^\d{1,2}$/.test(t));
      const part = need('part', (t) => PART.test(t));
      // 節は部の中のもの（1904.29 は 1904 の節）
      const section = optional('section', (t) => t.startsWith(`${part}.`) && /^\d+[A-Z]?\.\d+[a-z]?$/.test(t));
      source = { kind: 'ecfr', title: Number(title), part, section, seen: optional('seen', (t) => DAY.test(t)) };
      break;
    }
    case 'irs-form':
    case 'irs-draft':
      source = { kind: k, find: need('find', any), pdf: need('pdf', (t) => PDF.test(t)), seen: optional('seen', any) };
      break;
    case 'egov-law':
      source = { kind: 'egov-law', lawId: need('law_id', (t) => LAW_ID.test(t)), seen: optional('seen', (t) => /^[0-9A-Z]+_\d{8}_[0-9A-Z]+$/.test(t)) };
      break;
    case 'pdf-title':
      source = { kind: 'pdf-title', url: need('url', (t) => URL_RE.test(t) && /\.pdf$/i.test(t)), seen: optional('seen', (t) => PDF_REV.test(t)) };
      break;
    case 'page':
      source = { kind: 'page', url: need('url', (t) => URL_RE.test(t)) };
      break;
  }
  return problems.length > before ? null : source;
}

/** 票の `watch` を読む。**読めない情報源を黙って捨てない**（捨てると、見張っていないのに見張っている顔をする）。 */
export function watchOf(raw: unknown, problems: WatchProblem[]): WatchSource[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    problems.push({ key: 'watch', kind: 'format' });
    return [];
  }
  return raw.flatMap((item, i) => {
    const s = sourceOf(item, `watch[${i + 1}]`, problems);
    return s === null ? [] : [s];
  });
}

/** 機械で見られる情報源か（`page` は人が見る）。 */
export function machineWatched(s: WatchSource): boolean {
  return s.kind !== 'page';
}

/** 取りに行く URL。`page` は機械では見ないので null。 */
export function watchUrl(s: WatchSource): string | null {
  switch (s.kind) {
    case 'ecfr': {
      const q = s.section === null ? `part=${s.part}` : `part=${s.part}&section=${s.section}`;
      return `https://www.ecfr.gov/api/versioner/v1/versions/title-${s.title}.json?${q}`;
    }
    case 'irs-form':
      return `https://www.irs.gov/forms-instructions-and-publications?find=${encodeURIComponent(s.find)}&items_per_page=200`;
    case 'irs-draft':
      return `https://www.irs.gov/draft-tax-forms?find=${encodeURIComponent(s.find)}&items_per_page=200`;
    case 'egov-law':
      return `https://laws.e-gov.go.jp/api/2/law_revisions/${s.lawId}`;
    case 'pdf-title':
      return s.url;
    case 'page':
      return null;
  }
}

/** 見た結果。`value` は、いま見える値（下書きが無ければ null）。 */
export type Observation = { ok: true; value: string | null } | { ok: false; reason: string };

function json(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    // 形の違う返り（HTML のエラーページなど）。呼ぶ側が「読めなかった」として扱う
    return undefined;
  }
}

/** eCFR の版の一覧から、部（節を指していれば節）のいちばん新しい改正日。 */
function ecfrLatest(s: Extract<WatchSource, { kind: 'ecfr' }>, body: string): Observation {
  const d = json(body) as { content_versions?: unknown; meta?: { latest_amendment_date?: unknown } } | undefined;
  if (d === undefined || !Array.isArray(d.content_versions)) return { ok: false, reason: 'ecfr-shape' };
  const versions = d.content_versions as { identifier?: unknown; amendment_date?: unknown; part?: unknown }[];
  const mine = versions.filter((v) => (s.section === null ? String(v.part) === s.part : v.identifier === s.section));
  const dates = mine.map((v) => v.amendment_date).filter((t): t is string => typeof t === 'string' && DAY.test(t));
  if (dates.length === 0) return { ok: false, reason: 'ecfr-not-found' };
  return { ok: true, value: dates.sort().at(-1)! };
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', '#039': "'", nbsp: ' ' };
const plain = (html: string): string =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (_, e: string) => ENTITIES[e] ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * IRS の一覧の表から、その PDF の行の版（Revision Date の欄）を取る。
 * **表そのものが無いページ**（作りが変わった・エラーのページ）は、行が無いのと分けて「読めなかった」と言う。
 */
function irsRevision(s: Extract<WatchSource, { kind: 'irs-form' | 'irs-draft' }>, body: string): Observation {
  // **0 件の一覧は表を出さない**（「Your search did not return any results.」の空の欄だけ）。
  // 一覧の作りそのもの（view-id-pup_picklists）と空の欄があれば「行が無い」と読む。どちらも無いページは読めなかった
  const empty = /view-id-pup_picklists/.test(body) && /class="view-empty"[\s\S]*?id="noresults"/.test(body);
  if (empty) return s.kind === 'irs-form' ? { ok: false, reason: 'irs-not-found' } : { ok: true, value: null };
  if (!/picklist-revision-date/.test(body)) return { ok: false, reason: 'irs-shape' };
  const href = s.kind === 'irs-form' ? `/pub/irs-pdf/${s.pdf}.pdf` : `/pub/irs-dft/${s.pdf}--dft.pdf`;
  for (const row of body.match(/<tr[\s>][\s\S]*?<\/tr>/g) ?? []) {
    if (!row.includes(`href="${href}"`)) continue;
    const cell = /<td[^>]*picklist-revision-date[^>]*>([\s\S]*?)<\/td>/.exec(row);
    const value = cell === null ? '' : plain(cell[1]!);
    return value === '' ? { ok: false, reason: 'irs-shape' } : { ok: true, value };
  }
  // 現行の様式が一覧から消えたのは「読めなかった」。下書きが無いのは、ふつうのこと（値は null）
  return s.kind === 'irs-form' ? { ok: false, reason: 'irs-not-found' } : { ok: true, value: null };
}

/** e-Gov 法令 API v2 の改正の一覧から、いちばん新しい改正（施行前のものも含む）。 */
function egovLatest(body: string): Observation {
  const d = json(body) as { revisions?: { law_revision_id?: unknown; updated?: unknown }[] } | undefined;
  if (d === undefined || !Array.isArray(d.revisions) || d.revisions.length === 0) return { ok: false, reason: 'egov-shape' };
  const ids = d.revisions.map((r) => r.law_revision_id).filter((t): t is string => typeof t === 'string');
  if (ids.length === 0) return { ok: false, reason: 'egov-shape' };
  // 一覧は新しい順に並ぶ。並びに頼らず、施行日（id の真ん中）の大きいものを取る
  return { ok: true, value: ids.sort((a, b) => (a.split('_')[1] ?? '').localeCompare(b.split('_')[1] ?? '') || a.localeCompare(b)).at(-1)! };
}

/** 字の並び（1 字 ＝ 1 バイト）を、UTF-16BE（頭に FE FF）ならその字に、そうでなければそのまま（PDFDocEncoding の ASCII の所）。 */
function pdfText(bytes: string): string {
  if (!bytes.startsWith('\u00fe\u00ff')) return bytes;
  let out = '';
  for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes.charCodeAt(i) << 8) | bytes.charCodeAt(i + 1));
  return out;
}

/** 字の文字列を読む長さの上限（64KB）。 */
export const PDF_LITERAL_MAX = 64 * 1024;
/** obj の中で `/Title` を探す長さの上限・XMP の `dc:title` の中身の長さの上限。 */
const PDF_OBJ_MAX = 64 * 1024;
const XMP_TITLE_MAX = 4096;

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };

/**
 * **PDF の字の文字列 `( … )` を 1 つ読む**（`at` は `(` の位置）。括弧を数える —— エスケープしない入れ子の括弧
 * （`(Form (DE 4) Rev. 56 (1-26))`）も、PDF では対になっていれば許される。`\ddd`（8 進）・`\n` などのエスケープと、行末の `\` を戻す。
 * 閉じていなければ null。
 */
export function pdfLiteral(body: string, at: number): string | null {
  let depth = 0;
  let out = '';
  // 読む長さは 64KB まで（細工した入力で伸びないように。題はふつう数百バイト）
  const end = Math.min(body.length, at + PDF_LITERAL_MAX);
  for (let i = at; i < end; i++) {
    const c = body[i]!;
    if (c === '\\') {
      const n = body[i + 1];
      if (n === undefined) return null;
      const oct = /^[0-7]{1,3}/.exec(body.slice(i + 1, i + 4));
      if (oct !== null) {
        out += String.fromCharCode(parseInt(oct[0], 8) & 0xff);
        i += oct[0].length;
      } else if (n === '\r' || n === '\n') {
        i += n === '\r' && body[i + 2] === '\n' ? 2 : 1; // 行の続き
      } else {
        out += ESCAPES[n] ?? n;
        i += 1;
      }
      continue;
    }
    if (c === '(') {
      depth += 1;
      if (depth === 1) continue;
    } else if (c === ')') {
      depth -= 1;
      if (depth === 0) return out;
    }
    out += c;
  }
  return null;
}

/** 1 つの `/Title` の値（字の文字列 `( … )` か、16 進の文字列 `< … >`）を、`at`（`(` か `<` の位置）から読む。 */
function titleValue(body: string, at: number): string | null {
  if (body[at] === '(') {
    const raw = pdfLiteral(body, at);
    return raw === null ? null : pdfText(raw);
  }
  const hex = /^<([0-9A-Fa-f\s]{0,4096})>/.exec(body.slice(at, at + 4100));
  if (hex === null) return null;
  const digits = hex[1]!.replace(/\s+/g, '');
  const padded = digits.length % 2 === 0 ? digits : `${digits}0`;
  return pdfText(padded.replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))));
}

/**
 * **Info 辞書の題**。trailer（または xref のストリームの辞書）の `/Info N G R` が指す obj の中の `/Title` だけを採る ——
 * しおり（outline）の項も `/Title` を持つので、ファイルの中の `/Title` を全部拾うと取り違える。
 * 追記で trailer が並んだら、いちばん後ろの `/Info`。その obj が字で見つからない（圧縮された入れ物の中にある）なら、無い（XMP へ下がる）。
 */
function infoTitle(body: string): string | null {
  const refs = [...body.matchAll(/\/Info\s+(\d{1,10})\s+(\d{1,5})\s+R/g)];
  const ref = refs.at(-1);
  if (ref === undefined) return null;
  const head = new RegExp(`(?:^|[^0-9])${ref[1]}\\s+${ref[2]}\\s+obj\\b`, 'g');
  const objs = [...body.matchAll(head)];
  const obj = objs.at(-1);
  if (obj === undefined) return null;
  const start = obj.index! + obj[0].length;
  const stop = body.indexOf('endobj', start);
  const inside = body.slice(start, stop === -1 ? Math.min(body.length, start + PDF_OBJ_MAX) : Math.min(stop, start + PDF_OBJ_MAX));
  const t = /\/Title\s*([(<])/.exec(inside);
  return t === null ? null : titleValue(body, start + t.index + t[0].length - 1);
}

/** XMP の字の中の、数の文字参照（`&#160;` ・ `&#xA0;`）を戻す。名前の参照は `plain` が戻す。 */
const numericRefs = (t: string): string =>
  t.replace(/&#(x[0-9A-Fa-f]{1,6}|\d{1,7});/g, (m, n: string) => {
    const code = n.startsWith('x') ? parseInt(n.slice(1), 16) : parseInt(n, 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });

/** XMP の `dc:title` の値。`rdf:Alt` の中では `xml:lang="x-default"` の項を選ぶ（無ければ最初の項）。出てきた順。 */
function xmpTitles(body: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<dc:title>([\\s\\S]{0,${XMP_TITLE_MAX}}?)</dc:title>`, 'g');
  for (const m of body.matchAll(re)) {
    const items = [...m[1]!.matchAll(/<rdf:li([^>]*)>([^<]*)<\/rdf:li>/g)];
    const pick = items.find((li) => /xml:lang\s*=\s*["']x-default["']/.test(li[1]!)) ?? items[0];
    if (pick !== undefined) out.push(plain(numericRefs(pick[2]!)));
  }
  return out;
}

/**
 * **様式の PDF の題から版の字を取る**（依存を足さず、字で拾う）。
 * 版の字を持つ題を、**trailer の `/Info` が指す obj の `/Title` → XMP の `dc:title`** の順に探す（XMP は、追記で並んだら後ろから）。
 * Info の題が読めても版の字を持たなければ、XMP へ下がる。
 * Info 辞書が圧縮された入れ物（オブジェクトのストリーム）の中にある PDF では Info が取れない（EDD の DE 4 がそう。2026-12-25）。
 * PDF でない返り（先頭 1024 バイトに `%PDF-` が無い。HTML のエラーページなど）・題が取れない PDF・どの題にも版の字が無い PDF は、見に行けなかった扱い。
 * 字は 1 字 ＝ 1 バイトで渡す（`scripts/watch-rules.mjs` は PDF を latin1 で読む。UTF-16 の Info の題を戻すため）。
 */
function pdfTitleRevision(body: string): Observation {
  if (!body.slice(0, 1024).includes('%PDF-')) return { ok: false, reason: 'pdf-shape' };
  const info = infoTitle(body);
  const titles = [...(info === null ? [] : [info]), ...xmpTitles(body).reverse()];
  if (titles.length === 0) return { ok: false, reason: 'pdf-title-unreadable' };
  for (const title of titles) {
    const m = PDF_REV.exec(title);
    if (m !== null) return { ok: true, value: `Rev. ${m[1]} (${Number(m[2])}-${m[3]})` };
  }
  return { ok: false, reason: 'pdf-title-no-revision' };
}

/** 取ってきた字を読み、いま見える値を返す。 */
export function observe(s: WatchSource, body: string): Observation {
  switch (s.kind) {
    case 'ecfr':
      return ecfrLatest(s, body);
    case 'irs-form':
    case 'irs-draft':
      return irsRevision(s, body);
    case 'egov-law':
      return egovLatest(body);
    case 'pdf-title':
      return pdfTitleRevision(body);
    case 'page':
      return { ok: false, reason: 'page-not-machine' };
  }
}

/**
 * **eCFR の、その日の時点の条文**（変わったときに、新旧を照らす人へ渡す）。
 * 版の一覧は「いつ変わったか」しか言わないので、照らすのは日付を指定した全文で行う。
 */
export function ecfrPointInTime(s: Extract<WatchSource, { kind: 'ecfr' }>, date: string): string {
  const q = s.section === null ? `part=${s.part}` : `part=${s.part}&section=${s.section}`;
  return `https://www.ecfr.gov/api/versioner/v1/full/${date}/title-${s.title}.xml?${q}`;
}

/** 1 つの情報源を見た結果。 */
export interface WatchResult {
  /** 票の置き場所（`us/irs/w-9/2024-03.yaml`）。 */
  path: string;
  rule: string;
  source: WatchSource;
  url: string | null;
  /** `changed` ＝ 照らした時点の値と違う。`same` ＝ 同じ。`failed` ＝ 見に行けなかった・読めなかった。`manual` ＝ 人が見る（`page`）。 */
  status: 'changed' | 'same' | 'failed' | 'manual';
  seen: string | null;
  now: string | null;
  reason: string | null;
  /** 照らすための資料（eCFR なら新旧の日付の条文）。 */
  compare: string[];
  /** **返りの見出しの基準**（`pdf-title` だけ）。決め方は `flagMovedHeaders` の「基準の決まり」。 */
  headers?: Headers;
  /** その回にいま見た見出し（`pdf-title` だけ。どの状態の回でも、取れたら置く）。 */
  observedHeaders?: Headers;
  /** 票を照らした日（`checked`）。見出しの基準は、この日が同じ回どうしでだけ引き継ぐ。 */
  checked?: string;
}

/** 返りの見出し。 */
export interface Headers {
  lastModified: string | null;
  etag: string | null;
}

/** 取ってきたもの。字だけでもよい（見出しを控えない情報源・テストの写し）。 */
export type Fetched = string | { body: string; lastModified: string | null; etag: string | null };

/** 取りに行く関数（テストは手元の写しを返す）。失敗は例外で。 */
export type Fetcher = (url: string) => Promise<Fetched>;

/** 1 つの情報源を見る。 */
export async function watchOne(path: string, rule: string, s: WatchSource, fetcher: Fetcher, checked?: string): Promise<WatchResult> {
  const url = watchUrl(s);
  const base = { path, rule, source: s, url, compare: [] as string[], ...(checked === undefined ? {} : { checked }) };
  const seen = s.kind === 'page' ? null : s.seen;
  if (url === null) return { ...base, status: 'manual', seen, now: null, reason: null };
  let body: string;
  let observedHeaders: WatchResult['observedHeaders'];
  try {
    const got = await fetcher(url);
    body = typeof got === 'string' ? got : got.body;
    if (typeof got !== 'string' && s.kind === 'pdf-title') observedHeaders = { lastModified: got.lastModified, etag: got.etag };
  } catch (e) {
    // 見に行けなかったことを一覧に出す（「変わっていない」と扱わない）
    return { ...base, status: 'failed', seen, now: null, reason: e instanceof Error ? e.message : String(e) };
  }
  const o = observe(s, body);
  if (!o.ok) return { ...base, status: 'failed', seen, now: null, reason: o.reason, ...(observedHeaders === undefined ? {} : { observedHeaders }) };
  const changed = o.value !== seen;
  const compare = changed && s.kind === 'ecfr' && o.value !== null ? [...(seen === null ? [] : [ecfrPointInTime(s, seen)]), ecfrPointInTime(s, o.value)] : [];
  return { ...base, status: changed ? 'changed' : 'same', seen, now: o.value, reason: null, compare, ...(observedHeaders === undefined ? {} : { observedHeaders }) };
}

/** ETag を比べる形に（弱い印 `W/` は外す。`W/"a"` と `"a"` は同じもの）。 */
const etagOf = (e: string | null): string | null => (e === null ? null : e.replace(/^W\//, ''));

/** 見出しが基準から動いたか。比べるのは、基準の項と今の値の両方が null でない項だけ。 */
function headersMoved(base: Headers, now: Headers): boolean {
  const moved = (a: string | null, b: string | null): boolean => a !== null && b !== null && a !== b;
  return moved(base.lastModified, now.lastModified) || moved(etagOf(base.etag), etagOf(now.etag));
}

/** 基準の空（null）の項だけを、いま見た値で埋める。ある値は上書きしない。 */
const fillBase = (base: Headers, now: Headers | undefined): Headers =>
  now === undefined ? base : { lastModified: base.lastModified ?? now.lastModified, etag: base.etag ?? now.etag };

/** 前の回の結果のうち、比べに使う形。 */
export type PreviousResult = Pick<WatchResult, 'rule' | 'url' | 'headers'> & { checked?: string };

/**
 * **PDF の題が同じでも、返りの見出しが基準から動いたら、人が開く**（`manual`、reason `pdf-headers-moved`）。
 * 題の版の字だけを見ると、古い XMP の写しを残したまま中身を差し替えた PDF を、黙って「同じ」と言ってしまう。
 *
 * **基準の決まり**（`pdf-title` の `headers`。仕様 §3.0.32「PDF の見出しの基準」と同じ）
 * 1. 前の回の基準は、`--previous` の新しい回から、同じ情報源で基準を持つ結果を探して取る。
 *    **票の `checked` がその回と同じなら、どの状態の回（same・manual・changed・failed）でも、前の回の基準をそのまま持ち越す。** 中身は書き換えない
 * 2. 基準が無いとき、または `checked` が変わったときだけ、その回に見えた見出しから基準を作る（照らさずに基準にする）
 * 3. 基準の null の項は、次に null でない値が見えた回に埋める。埋めるのは空の項だけで、ある値は上書きしない
 * 4. 比べるのは、基準の項と今の値の両方が null でない項だけ（ETag の `W/` は外す）。動いていれば、same の回は manual にする。
 *    changed の回は changed のまま、failed の回は failed のまま
 * 5. いま見た値は、どの状態の回でも `observedHeaders` に置く
 *
 * **限界：** 持ち越せるのは、前の 2 回の結果（`--previous`）が届く範囲だけ。結果そのものが残らなかった回（道具の入れ込みで落ちたなど）が
 * 2 回続くと基準は途切れ、2 に当たる（次の回に見えた見出しが、照らさずに新しい基準になる）。
 */
export function flagMovedHeaders(current: readonly WatchResult[], previous: readonly (readonly PreviousResult[])[]): WatchResult[] {
  const carried = (r: WatchResult): Headers | undefined => {
    for (const run of previous) {
      const hit = run.find((p) => sourceKey(p) === sourceKey(r) && p.headers !== undefined);
      if (hit === undefined) continue;
      return hit.checked === r.checked ? hit.headers : undefined;
    }
    return undefined;
  };
  return current.map((r) => {
    if (r.source.kind !== 'pdf-title') return r;
    const now = r.observedHeaders;
    const prev = carried(r);
    const headers = prev === undefined ? now : fillBase(prev, now);
    const out: WatchResult = headers === undefined ? r : { ...r, headers };
    if (prev !== undefined && now !== undefined && r.status === 'same' && headersMoved(prev, now)) {
      return { ...out, status: 'manual', reason: 'pdf-headers-moved' };
    }
    return out;
  });
}

/** 票の並びのうち、見張る票（同じ id のいちばん新しい版だけ。古い版は新しい版が見張る）。 */
export function latestTables<T extends { path: string; table: { id: string; version: string } | null }>(entries: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const e of entries) {
    if (e.table === null) continue;
    const have = byId.get(e.table.id);
    if (have === undefined || have.table!.version.localeCompare(e.table.version) < 0) byId.set(e.table.id, e);
  }
  return [...byId.values()].sort((a, b) => a.path.localeCompare(b.path));
}

/** 票の並びを見て回る（同じ URL は 1 度だけ取りに行く）。 */
export async function watchBook(
  entries: readonly { path: string; table: { id: string; version: string; checked?: string; watch: readonly WatchSource[] } | null }[],
  fetcher: Fetcher,
): Promise<WatchResult[]> {
  const cache = new Map<string, Promise<Fetched>>();
  const once: Fetcher = (url) => {
    let p = cache.get(url);
    if (p === undefined) {
      p = fetcher(url);
      cache.set(url, p);
    }
    return p;
  };
  const out: WatchResult[] = [];
  for (const e of latestTables(entries)) {
    for (const s of e.table!.watch) out.push(await watchOne(e.path, e.table!.id, s, once, e.table!.checked));
  }
  return out;
}

/** その日の前の日（`YYYY-MM-DD`）。 */
export function dayBefore(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * **変わった票の `review_by` を、今日の前の日にする**（票の字を 1 行だけ書き換える。コメントは残す）。
 *
 * 期限切れは「`review_by` が今日より前」で決まる（`review_by` の日のうちは切れていない）。今日にすると、
 * 見張りが変化を見つけたその日の書き出しには帯が出ない。**前の日にして、その日から帯を出す**（照らし直すまで使わせない）。
 * すでにそれより前に切れている期限は動かさない。`review_by` の行が `YYYY-MM-DD` の形で無ければ（引用符つきなど）書き換えず、
 * `changed: false` で返す（呼ぶ側が知らせる）。
 */
export function bumpReviewBy(yamlText: string, today: string): { text: string; changed: boolean; already: boolean } {
  const until = dayBefore(today);
  const m = /^review_by:[ \t]*(\d{4}-\d{2}-\d{2})(?=[ \t]*(#|$))/m.exec(yamlText);
  if (m === null) return { text: yamlText, changed: false, already: false };
  if (m[1]! <= until) return { text: yamlText, changed: false, already: true };
  return { text: yamlText.replace(m[0], `review_by: ${until}`), changed: true, already: false };
}

/**
 * **見張りの終わり方**（`pnpm watch:rules` の exit）。変わったものがあれば 1、見に行けなかったものだけなら 2、
 * 両方なら 3、どちらも無ければ 0。定時のジョブは 0 でなければ落ちる。
 */
export function exitCodeOf(results: readonly WatchResult[]): 0 | 1 | 2 | 3 {
  const changed = results.some((r) => r.status === 'changed');
  const failed = results.some((r) => r.status === 'failed');
  return changed && failed ? 3 : changed ? 1 : failed ? 2 : 0;
}

/** 情報源の鍵（前の実行の結果と同じ情報源を突き合わせる）。 */
export function sourceKey(r: Pick<WatchResult, 'rule' | 'url'>): string {
  return `${r.rule} ${r.url ?? ''}`;
}

/**
 * **3 回続けて見に行けなかった情報源**（ロードマップ §4.3）。`previous` は前の実行の結果（新しい順）。
 * いまの実行と、前の 2 回のどれでも `failed` だった情報源の票を返す。前の結果が 2 回分そろわなければ数えない。
 */
export function failedThreeTimes(current: readonly WatchResult[], previous: readonly (readonly Pick<WatchResult, 'rule' | 'url' | 'status' | 'path'>[])[]): string[] {
  if (previous.length < 2) return [];
  const failedIn = (run: readonly Pick<WatchResult, 'rule' | 'url' | 'status'>[]): Set<string> => new Set(run.filter((r) => r.status === 'failed').map(sourceKey));
  const before = previous.slice(0, 2).map(failedIn);
  return [...new Set(current.filter((r) => r.status === 'failed' && before.every((set) => set.has(sourceKey(r)))).map((r) => r.path))].sort();
}
