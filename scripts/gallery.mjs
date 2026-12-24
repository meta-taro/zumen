/**
 * **見本の SVG と、紹介ページの見本一覧を組み立て直す**
 * （`examples/gallery/` と `site/index.html`）。
 *
 * 正本（`*.zumen.yaml`）を直したのに SVG を描き直し忘れると、
 * 紹介のページ（`site/`）には**古い図**が出る。ビルドもテストも通ったまま壊れる
 * ——「参照だけ足してアップロードを忘れる」のと同じ壊れ方。
 *
 * `--check` を付けると、書かずに**食い違いだけを出す**（CI 用）。
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { withoutExportDate } from '../src/basis.ts';
import { CATEGORIES } from './gallery-categories.mjs';
import { CAPTIONS_EN, GROUPS_EN, ORDER_EN, englishFirst } from './gallery-en.mjs';
import { kindOf } from '../src/kind.ts';
import { crossings, layout } from '../src/layout.ts';
import { loadImages } from '../src/image-files.ts';
import { render } from '../src/render.ts';
import { svgPixels } from '../src/paper.ts';

const DIR = 'examples/gallery';
/**
 * **同じ一覧を、2 つの言語のページへ組み立てる**（2026-09-16）。
 *
 * 並びと分類は 1 つ（`gallery-categories.mjs`）。**英語はそこへ混ぜず**、
 * 名前で引く辞書（`gallery-en.mjs`）に分けてある —— 混ぜると、
 * どちらの言語を直しているのか読みながら分からなくなる。
 */
const PAGES = [
  { path: 'site/index.html', locale: 'ja', prefix: 'gallery/', all: 'すべて' },
  { path: 'site/en/index.html', locale: 'en', prefix: '../gallery/', all: 'All' },
];
/**
 * **トップに出すのは代表の 12 枚だけ**（2026-12-23）。
 *
 * 456 枚を全部トップに並べていたら、HTML が 373 KB（英語 469 KB）になり、
 * 見本の説明が本文の大半を占めて「何の道具か」が薄まった。携帯では「使ってみる」まで延々と下がる。
 * 全部は「すべて」（`all/`）と分野ごとのページ（`c/<分野>/`）にある。ここは入口として分野を散らして選ぶ。
 */
const PICKS = [
  '81-東京の地下鉄13路線',
  '455-駅の立体構内図-等角図と経路案内',
  '369-ドームライブの照明仕込図',
  '72-歯周チャート',
  '359-販売図面の作風-グレースケール',
  '212-割物花火の断面',
  '383-アメリカンフットボールのフィールド-NFLとNCAAのハッシュ',
  '355-2011年3月11日の津波の到達と予想',
  '358-東京スカイツリーの高さと心柱',
  '405-単線図から複線図へ',
  '148-Egress-plan',
  '74-EC商品ページのUI構造',
];
/** **横長の図は 2 列ぶち抜き。** 縦横比がこれ以上なら幅を倍もらう。 */
const WIDE = 1.9;
const check = process.argv.includes('--check');

const stale = [];
/**
 * **ページに書く数は、ここで数える**（2026-09-18）。
 *
 * 「4 枚とも、手で位置を直していません」と書いたまま見本が 178 枚になり、
 * **そのうち 152 枚は座標を正本に書いている**——という嘘が半年ぶんたまっていた。
 * 手で書いた数は、見本が増えた日にずれる（`english` / `total` と同じ扱いにする）。
 */
const tally = { auto: 0, placed: 0, crossing: 0 };
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.zumen.yaml')).sort()) {
  const text = readFileSync(join(DIR, file), 'utf8');
  const placed = await layout(text, loadImages(text, DIR));
  const plan = kindOf(text) === 'placement';
  if (plan) tally.placed += 1;
  else tally.auto += 1;
  if (crossings(placed) > 0) tally.crossing += 1;
  for (const theme of ['light', 'dark']) {
    const out = join(DIR, `${file.replace('.zumen.yaml', '')}${theme === 'dark' ? '-dark' : ''}.svg`);
    const svg = render(placed, theme, 'safe', plan);
    /**
     * **書き出した日（`basis` のある図の下端の 1 行）は伏せて比べる**（2026-12-23。`src/basis.ts` の `withoutExportDate`）。
     *
     * 図は手元の時計の日で書き出す（書き出した日を偽らない）。日付のほかが同じなら置いてある SVG を書き換えない ——
     * 置いてある SVG には、それを実際に書き出した日が残る。伏せずに比べると、`basis` の見本が毎日「古い」になる。
     */
    const same = (was) => was !== null && withoutExportDate(was) === withoutExportDate(svg);
    if (!check) {
      // **中身が同じなら書かない**（2026-09-27）。書くと日時だけ新しくなり、
      // `pnpm og:samples` が「SVG のほうが新しい」と見て 356 枚を全部描き直していた（22 分）。
      if (!same(existsSync(out) ? readFileSync(out, 'utf8') : null)) writeFileSync(out, svg);
      continue;
    }
    let was = null;
    try {
      was = readFileSync(out, 'utf8');
    } catch {
      // 無いものは「古い」に数える（下で名前を出す）。
    }
    if (!same(was)) stale.push(out);
  }
}

/**
 * **紹介ページの見本一覧を組み立てる。**
 *
 * 手で書いていたときは、**見本を足してページに足し忘れる**のが毎回起きた。
 * 絵の大きさも手で書けないので `loading="lazy"` で場所が空かず、
 * 読み込むたびに下の図が飛んだ（2026-09-14。実機で出た）。
 *
 * **並びと分類は `scripts/gallery-categories.mjs` が正本。**
 * 大きさは SVG から読む。
 */
function pageParts(page) {
  const en = page.locale === 'en';
  const total = CATEGORIES.reduce((sum, group) => sum + group.items.length, 0);
  // **分野は、絞り込みの釦ではなく分野ごとのページへのリンク**（トップに全部は無いので）。
  const links = [`    <a href="all/">${page.all} <span class="n">${total}</span></a>`];
  const order = en
    ? ORDER_EN.map((key) => CATEGORIES.find((group) => group.key === key))
    : CATEGORIES;
  if (order.some((group) => group === undefined)) throw new Error('ORDER_EN に無い分類があります');
  for (const group of order) {
    links.push(
      `    <a href="c/${group.key}/">${en ? GROUPS_EN[group.key] : group.label} <span class="n">${group.items.length}</span></a>`,
    );
  }

  const byName = new Map(CATEGORIES.flatMap((group) => group.items.map((item) => [item.name, { item, group }])));
  const figures = [];
  // **英語のページは、英字の名前の見本（図の中も英語）から始める**（`englishFirst` と同じ考え）。
  const japanese = (name) => (/[\u3040-\u30ff\u4e00-\u9fff]/.test(name) ? 1 : 0);
  const picks = en ? [...PICKS].sort((a, b) => japanese(a) - japanese(b)) : PICKS;
  for (const name of picks) {
    const found = byName.get(name);
    if (found === undefined) throw new Error(`トップに出す ${name} が gallery-categories.mjs にありません`);
    const { item, group } = found;
    const svg = readFileSync(join(DIR, `${item.name}.svg`), 'utf8');
    const size = svgPixels(svg);
    if (size === null) throw new Error(`${item.name}.svg に大きさがありません`);
    const { w, h } = size;
    const wide = w / h >= WIDE ? ' data-wide' : '';
    // **英語のページには英語の説明。** 足し忘れは `test/gallery-en.test.ts` が落とす。
    const words = en ? CAPTIONS_EN[item.name] : null;
    if (en && words === undefined) throw new Error(`${item.name} の英語がありません`);
    figures.push(
      `    <figure${wide} data-cat="${group.key}"><picture>` +
        `<source srcset="${page.prefix}${item.name}-dark.svg" media="(prefers-color-scheme: dark)">` +
        `<img loading="lazy" decoding="async" width="${w}" height="${h}" src="${page.prefix}${item.name}.svg" alt="${
          en ? words : item.alt
        }">` +
        `</picture><figcaption>${en ? words : item.caption}</figcaption></figure>`,
    );
  }

  // **載せ忘れは、トップではなく分類の正本で見る**（全部は all/ と c/ に出る）。
  const listed = new Set(byName.keys());
  const missing = readdirSync(DIR)
    .filter((f) => f.endsWith('.zumen.yaml'))
    .map((f) => f.replace('.zumen.yaml', ''))
    .filter((name) => !listed.has(name));

  return { filters: links.join('\n'), gallery: figures.join('\n'), missing };
}

/** **英字の名前の見本＝図の中も英語で書いたもの**（`gallery-en.mjs` の `englishFirst` と同じ見方）。 */
const sources = readdirSync(DIR)
  .filter((f) => f.endsWith('.zumen.yaml'))
  .map((f) => f.replace('.zumen.yaml', ''));
const counted = {
  total: sources.length,
  english: sources.filter((name) => !/[\u3040-\u30ff\u4e00-\u9fff]/.test(name)).length,
  ...tally,
};

/**
 * **枚数は、書いてあるところ全部を書き換える**（2026-09-17）。
 *
 * カードの説明・構造化データ（JSON-LD）・`llms.txt` にも枚数が入っている。
 * **手で直す場所が増えるほど、どこかが古くなる** —— 見つけるのは人に見せたあと。
 */
// README は「210/210」のまま 389 枚まで古くなっていた（2026-10-13。記事の下書きで数を引いて気づいた）。
const STAMPED = ['site/index.html', 'site/en/index.html', 'site/llms.txt', 'scripts/og.mjs', 'README.md'];
for (const path of STAMPED) {
  const was = readFileSync(path, 'utf8');
  const now = was
    .replace(/見本 \d+ 枚/g, `見本 ${counted.total} 枚`)
    // 「下の 93 枚はすべて」が 355 枚になっても残っていた（2026-09-27）。書いた形のまま数を合わせる
    .replace(/((?:下|見本)の <b>)\d+( 枚はすべて)/g, `$1${counted.total}$2`)
    .replace(/(見本 )\d+( 枚をすべて見る)/g, `$1${counted.total}$2`)
    .replace(/(See all )\d+( example drawings)/g, `$1${counted.total}$2`)
    .replace(/\d+ example drawings/g, `${counted.total} example drawings`)
    .replace(/\d+ of the example drawings/g, `${counted.total} of the example drawings`)
    .replace(/(Example drawings: )\d+/g, `$1${counted.total}`)
    .replace(/\d+\/\d+ of the example drawings/g, `${counted.total}/${counted.total} of the example drawings`)
    .replace(/Among the \d+:/g, `Among the ${counted.total}:`);
  if (now === was) continue;
  if (!check) writeFileSync(path, now);
  else stale.push(path);
}

let parts;
for (const target of PAGES) {
  parts = pageParts(target);
  const page = readFileSync(target.path, 'utf8');
  const rebuilt = page
    .replace(/(<nav class="filters"[^>]*>\n)[\s\S]*?(\n  <\/nav>)/, `$1${parts.filters}$2`)
    .replace(/(<div class="gallery">\n)[\s\S]*?(\n  <\/div>)/, `$1${parts.gallery}$2`)
    // **「何枚が英語か」は数えて入れる。** 手で書いた数は、見本が増えた日にずれる。
    .replace(/(<span data-count="english">)\d*(<\/span>)/, `$1${counted.english}$2`)
    .replace(/(<span data-count="total">)\d*(<\/span>)/, `$1${counted.total}$2`)
    .replace(/(<span data-count="auto">)\d*(<\/span>)/, `$1${counted.auto}$2`)
    .replace(/(<span data-count="placed">)\d*(<\/span>)/, `$1${counted.placed}$2`)
    .replace(/(<span data-count="crossing">)\d*(<\/span>)/, `$1${counted.crossing}$2`);
  if (!check) writeFileSync(target.path, rebuilt);
  else if (rebuilt !== page) stale.push(target.path);
}

/**
 * **同梱の見本の目次**（`examples/gallery/index.json`）。
 *
 * MCP の `zumen_examples` がこれを読む —— **入れた人のエージェントに、
 * どんな図面があるかを渡すため**（リポジトリの中にしか無い決まりは外へ届かない。`src/examples.ts`）。
 * 正本は `gallery-categories.mjs` と `gallery-en.mjs` なので、ここで写すだけ。
 */
/**
 * **その見本が使っている道具**（`zumen_examples` の目次に載る）。
 *
 * 入れた人のエージェントがいちばん知りたいのは、しばしば題材ではなく
 * **「views を 2 つ使って縮尺を分けた見本はどれか」**のほう ——
 * 書き方は `zumen_spec` にあるが、**効いている実物**は見本の中にしかない。
 */
const USES = [
  ['views', /^views:/m], ['scale', /^\s*scale: \{/m], ['grid', /^\s*grid:(?! \{ cols)/m],
  ['north', /^north:/m], ['wall', /^wall:/m], ['floors', /^floors:/m],
  ['palette', /^palette:/m], ['fill', /^\s+fill: /m], ['color', /^\s+color: /m],
  ['hatch', /^\s+hatch: /m], ['marker', /^\s+marker: (?!none)/m], ['symbol', /^\s+symbol: /m],
  ['tag', /^\s+tag: |[{,] tag: /m], ['technology', /^\s+technology: /m], ['openings', /^\s+openings:/m],
  ['radius', /^\s+radius: /m], ['via', /^\s+via:/m], ['close', /^\s+close: true/m],
  ['curve', /^\s+curve: smooth/m], ['line', /^\s+line: (?!solid)/m], ['chain', /^\s+line: chain/m],
  ['double', /^\s+line: double/m], ['weight', /^\s+weight: /m], ['ends', /^\s+ends:/m],
  ['align', /^\s+align: /m], ['wrap', /^wrap: true/m], ['groups', /^groups:/m],
  ['vertical', /^\s+vertical: /m], ['pins', /^pins:/m],
  // **節に属さない線**（仕様 §3.0.26）。見えない点を置かずに書いた実物を、ここから引けるように。
  ['paths', /^paths:/m], ['arc', /^\s+arc: \{/m],
  // **2 点を指して引く寸法**（仕様 §3.0.27）。数値を機械に出させた実物を、ここから引けるように。
  ['dims', /^dims:/m], ['scale-unit', /^scale: \{[^}]*unit: /m],
  // **部品を定義して使い回す**（仕様 §3.0.28）。同じ形を何度も置いた実物を、ここから引けるように。
  ['parts', /^parts:/m], ['place-grid', /^\s+.*grid: \{ cols:/m], ['rotate', /^\s+.*rotate: (90|180|270)\b/m],
];
const usesOf = (text) => USES.filter(([, re]) => re.test(text)).map(([name]) => name);
/** **配置図か構成図か。** まねる相手を選ぶとき、題材より先に効く。 */
const kindOfText = (text) => (/^kind:\s*placement\b/m.test(text) ? 'placement' : 'structure');
/**
 * **1 枚に、いくつ違う縮尺があるか。**
 *
 * `uses` に views と scale があるだけでは、**同じ縮尺の views**（各階平面図）と
 * **縮尺を分けた views**（詳細図と全体図）が区別できない。
 * 「1 枚に 2 つの縮尺」を目次から引けるようにするための数。
 */
const scalesOf = (text) =>
  new Set([...text.matchAll(/^\s*scale: \{[^}]*\}/gm)].map((m) => m[0].trim().replace(/\s+/g, ''))).size;

const index = {
  // **形の版。** 外（md-business の拡張など）からも読まれるので、形を変えたら上げる。
  format: 1,
  count: readdirSync(DIR).filter((f) => f.endsWith('.zumen.yaml')).length,
  categories: CATEGORIES.map((group) => ({
    key: group.key,
    label: group.label,
    labelEn: GROUPS_EN[group.key] ?? group.label,
    items: group.items.map((item) => ({
      name: item.name,
      caption: item.caption,
      captionEn: CAPTIONS_EN[item.name] ?? '',
      kind: kindOfText(readFileSync(join(DIR, `${item.name}.zumen.yaml`), 'utf8')),
      scales: scalesOf(readFileSync(join(DIR, `${item.name}.zumen.yaml`), 'utf8')),
      uses: usesOf(readFileSync(join(DIR, `${item.name}.zumen.yaml`), 'utf8')),
    })),
  })),
};
const indexPath = join(DIR, 'index.json');
const indexText = `${JSON.stringify(index, null, 2)}\n`;
if (!check) writeFileSync(indexPath, indexText);
else if (readFileSync(indexPath, 'utf8') !== indexText) stale.push(indexPath);

/**
 * **英語の説明の長さを、ここで言う**（2026-09-21）。
 *
 * 下限 40 字・上限 400 字は `test/gallery-en.test.ts` が見ているが、
 * **分かるのがフルテストの最後**なので、見本を足すたびに往復していた
 * （この晩だけで 3 回）。組み立てるときに言えば、その場で直せる。
 */
const badEnglish = Object.entries(CAPTIONS_EN)
  .map(([name, text]) => [name, String(text).length])
  .filter(([, length]) => length < 40 || length > 400);
if (badEnglish.length > 0) {
  console.log(`英語の説明の長さが外れているものが ${badEnglish.length} 件あります（40〜400 字）。`);
  for (const [name, length] of badEnglish) console.log(`  ${name}: ${length} 字`);
  process.exitCode = 1;
}

if (parts.missing.length > 0) {
  console.log(`紹介ページに出していない見本が ${parts.missing.length} 件あります（scripts/gallery-categories.mjs に足してください）。`);
  for (const name of parts.missing) console.log(`  ${name}`);
  process.exitCode = 1;
}

if (!check) {
  console.log(`${readdirSync(DIR).filter((f) => f.endsWith('.zumen.yaml')).length} 枚を描き直し、紹介ページを組み立て直しました。`);
} else if (stale.length > 0) {
  console.log(`正本と食い違うものが ${stale.length} 件あります（pnpm gallery で組み立て直してください）。`);
  for (const path of stale) console.log(`  ${path}`);
  process.exitCode = 1;
} else {
  console.log('SVG と紹介ページは正本と一致しています。');
}
