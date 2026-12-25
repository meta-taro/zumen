/**
 * **紹介ページの文字が、背景の上で読めるか**（`site/style.css`）。
 *
 * 2026-12-18。アクセシビリティを見直したとき、いちばん薄い文字の色（`--fg-3`）が
 * 明るい配色で 2.75:1、暗い配色で 3.63:1 だった。WCAG 2.2 の 1.4.3（AA）は、
 * 通常の大きさの文字に 4.5:1 以上を求める。**どの検査も色を見ていなかった。**
 *
 * だからここで、明暗どちらの配色でも、文字に使う色と、その文字が載る背景の
 * 組み合わせを全部測る。あわせて、キーボードで動く人のための
 * フォーカスの印と、動きを減らす設定が残っているかも見る。
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');

/** `:root { … }` の中の `--名前: #rrggbb` を拾う。1 つ目が明るい配色、2 つ目が暗い配色。 */
function palettes(text: string): Array<Record<string, string>> {
  const blocks = [...text.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  return blocks.map((block) =>
    Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]])),
  );
}

/** WCAG 2.2 の相対輝度。 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT = ['fg', 'fg-2', 'fg-3', 'accent'];
const BACK = ['bg', 'bg-subtle', 'accent-bg'];

describe('紹介ページの読みやすさ（site/style.css）', () => {
  const [light, dark] = palettes(css);

  it('明るい配色と暗い配色の 2 つが読める', () => {
    assert.ok(light && dark, ':root が 2 つ（明・暗）見つからない');
    for (const p of [light!, dark!]) {
      for (const name of [...TEXT, ...BACK]) assert.ok(p[name], `--${name} が無い`);
    }
  });

  for (const [scheme, p] of [['明るい配色', light], ['暗い配色', dark]] as const) {
    it(`**${scheme}：文字の色はどの背景の上でも 4.5:1 以上**（WCAG 2.2 1.4.3）`, () => {
      const short: string[] = [];
      for (const fg of TEXT) {
        for (const bg of BACK) {
          const ratio = contrast(p![fg]!, p![bg]!);
          if (ratio < 4.5) short.push(`--${fg} on --${bg}: ${ratio.toFixed(2)}:1`);
        }
      }
      assert.deepEqual(short, []);
    });
  }

  it('**キーボードで動いたとき、どこにいるかが見える**（:focus-visible の印）', () => {
    assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px/);
  });

  it('**動きを減らす設定で、動きを止める**', () => {
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('**図の拡大は、キーボードでも開ける**（Tab で止まり、Enter か Space で開く）', () => {
    const js = readFileSync(new URL('../site/page.js', import.meta.url), 'utf8');
    assert.match(js, /img\.tabIndex = 0/);
    assert.match(js, /setAttribute\('role', 'button'\)/);
    assert.match(js, /setAttribute\('aria-label'/);
    assert.match(js, /event\.key !== 'Enter' && event\.key !== ' '/);
  });
});

/**
 * **ブラウザ無しで HTML の字面から見られるもの**（2026-12-25）。
 * コントラストや折り返しは実物でしか測れないので、axe を実ブラウザで回した記録（`docs/a11y/`）に任せる。
 */
function htmlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(path));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

/** 字面から、注釈・構造化データ・スクリプトを除く（その中の `<h1>` や `<img>` を数えない）。 */
function visible(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<template[\s\S]*?<\/template>/g, '');
}

const PAGES = htmlFiles('site').map((path) => ({ path, html: visible(readFileSync(path, 'utf8')) }));

describe('紹介ページのユーザー補助 —— ページの字面（2026-12-25。WCAG 2.2 AA の見直し。axe の結果は docs/a11y/）', () => {
  it('ページが揃っている（数え漏れで素通りしない）', () => {
    assert.ok(PAGES.length > 900, `ページが ${PAGES.length} 枚しか無い`);
  });

  it('**どのページにも、本文へ飛ぶ口がある**（WCAG 2.4.1）', () => {
    const bad = PAGES.filter(
      ({ html }) => !/<a class="skip" href="#main"/.test(html) || !/<main id="main"/.test(html),
    ).map((p) => p.path);
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 枚に本文へ飛ぶ口が無い`);
  });

  it('**本文へ飛ぶ口は、Tab で止まったときだけ見える**', () => {
    assert.match(css, /\.skip\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.skip:focus\s*\{/);
  });

  it('**大見出しは 1 ページに 1 つ**', () => {
    const bad = PAGES.filter(({ html }) => (html.match(/<h1[\s>]/g) ?? []).length !== 1).map((p) => p.path);
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 枚で h1 が 1 つでない`);
  });

  it('**見出しの段を飛ばさない**（h1 の次に h3 を置かない。WCAG 1.3.1）', () => {
    const bad: string[] = [];
    for (const { path, html } of PAGES) {
      const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
      for (let i = 1; i < levels.length; i++) {
        const [before, now] = [levels[i - 1] ?? 0, levels[i] ?? 0];
        if (now > before + 1) {
          bad.push(`${path}: h${before} → h${now}`);
          break;
        }
      }
    }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 枚で見出しの段が飛ぶ`);
  });

  it('**絵には必ず alt がある**（飾りなら空の alt。WCAG 1.1.1）', () => {
    const bad: string[] = [];
    for (const { path, html } of PAGES) {
      for (const tag of html.match(/<img\b[^>]*>/g) ?? []) if (!/\salt="/.test(tag)) bad.push(`${path}: ${tag.slice(0, 80)}`);
    }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 個の絵に alt が無い`);
  });

  it('**拡大の窓には名前がある**（読み上げで何の窓か分かる）', () => {
    for (const path of ['site/index.html', 'site/en/index.html']) {
      const html = readFileSync(path, 'utf8');
      assert.match(html, /<dialog id="zoom" aria-label="[^"]+"/, `${path} の拡大の窓に名前が無い`);
    }
  });

  it('**拡大の窓に「閉じる」の釦がある**（Esc と窓を押す以外の、目に見える閉じ方）', () => {
    for (const [path, name] of [['site/index.html', '閉じる'], ['site/en/index.html', 'Close']] as const) {
      const dialog = /<dialog id="zoom"[\s\S]*?<\/dialog>/.exec(readFileSync(path, 'utf8'))?.[0] ?? '';
      assert.match(dialog, new RegExp(`<button type="button" class="close"[^>]*>${name}</button>`), `${path} に閉じる釦が無い`);
    }
    const js = readFileSync('site/page.js', 'utf8');
    assert.match(js, /zoom\.close\(\)/, '窓を閉じる動きが無い');
    assert.match(css, /dialog#zoom[^{]*:focus-visible[^{]*\{[^}]*outline-color:\s*#fff/, '暗い幕の上の焦点の輪郭が白でない');
  });

  it('**タイムラプスに「止める／動かす」の釦がある**（WCAG 2.2.2。初めは動いているので aria-pressed="false"）', () => {
    for (const [path, name] of [['site/index.html', '止める'], ['site/en/index.html', 'Pause']] as const) {
      const html = readFileSync(path, 'utf8');
      assert.match(
        html,
        new RegExp(`<button type="button" class="motion-toggle" aria-pressed="false"[^>]*>${name}</button>`),
        `${path} に止める釦が無い`,
      );
    }
    const js = readFileSync('site/page.js', 'utf8');
    assert.match(js, /setAttribute\('aria-pressed'/, '押しても aria-pressed が変わらない');
    assert.match(js, /still/, '止めたときに止め絵へ差し替えていない');
  });

  it('**動きを減らす設定の人には、止める釦を出さない**（もう止め絵が出ている）', () => {
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.motion-toggle\s*\{\s*display:\s*none\s*!important;?\s*\}/,
    );
  });

  it('**ほかの言葉へのリンクは、その言葉で読ませる**（WCAG 3.1.2）', () => {
    const bad: string[] = [];
    for (const { path, html } of PAGES) {
      const lang = /<html lang="(\w+)"/.exec(html)?.[1];
      for (const m of html.matchAll(/<a\b([^>]*)>(日本語|English)<\/a>/g)) {
        const want = m[2] === '日本語' ? 'ja' : 'en';
        if (want !== lang && !new RegExp(`lang="${want}"`).test(m[1] ?? '')) bad.push(`${path}: ${m[0]}`);
      }
    }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 個のリンクに lang が無い`);
  });

  it('**動く SVG も、動きを減らす設定を見る**（WCAG 2.2.2・2.3.3）', () => {
    const moving = ['site/timelapse-ja.svg', 'site/timelapse-en.svg', 'site/readme/hero-ja.svg', 'site/readme/hero-en.svg'];
    for (const path of moving) {
      const svg = readFileSync(path, 'utf8');
      assert.match(svg, /@keyframes/, `${path} が動いていない（見る対象が変わった）`);
      assert.match(svg, /prefers-reduced-motion:reduce/, `${path} が動きを減らす設定を見ていない`);
    }
  });

  it('**動く絵を置いたページは、動きを減らす人に止め絵を渡す**（SVG の中の問い合わせが効かない閲覧環境があるため）', () => {
    for (const [path, lang] of [['site/index.html', 'ja'], ['site/en/index.html', 'en']] as const) {
      const html = readFileSync(path, 'utf8');
      assert.match(
        html,
        new RegExp(`<source srcset="(\\.\\./)?timelapse-${lang}-still\\.svg" media="\\(prefers-reduced-motion: reduce\\)">`),
        `${path} に止め絵が無い`,
      );
      const still = readFileSync(`site/timelapse-${lang}-still.svg`, 'utf8');
      assert.ok(!/@keyframes|animation/.test(still), `timelapse-${lang}-still.svg が動いている`);
    }
  });

  it('**見本の絵は動かない**（動くのはタイムラプスだけ）', () => {
    // site/gallery/ は配る前に examples/gallery/ から写すもので、リポジトリには無い（CI では読めない）。正本の側を見る
    const dir = 'examples/gallery';
    const moving = readdirSync(dir).filter((f) => f.endsWith('.svg') && /@keyframes|<animate/.test(readFileSync(join(dir, f), 'utf8')));
    assert.deepEqual(moving, []);
  });

  it('**「件数」の決まり（.hit）を、流れの図の欄に漏らさない**（折り返さなくなり、拡大で横へはみ出した）', () => {
    assert.ok(!/(^|\n)\s*\.hit\s*\{/.test(css), '.hit を素のまま書くと .flow .hit にも効く');
  });
});
