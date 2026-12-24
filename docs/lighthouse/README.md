# Lighthouse の記録

紹介ページ（https://meta-taro.github.io/zumen/）を Lighthouse で測った結果。次に測ったときに比べられるよう、日付ごとのフォルダに HTML の報告を置く。

- 測り方：`pnpm dlx lighthouse@12 <URL> [--preset=desktop] --output=html --output-path=docs/lighthouse/<日付>/<名前>-<mobile|desktop>`
- 測る所：本番のトップと、見本のページ 1 枚。モバイルとデスクトップの両方。
- 本番は `main` から出るので、`develop` にだけ入った直しは、`main` に入ってから測り直す。

## 2026-12-24（今回が初めて）

| ページ | 端末 | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| トップ | モバイル | 100 | 97 | 100 | 100 |
| トップ | デスクトップ | 100 | 97 | 100 | 100 |
| 見本 457 | モバイル | 100 | 100 | 100 | 100 |
| 見本 457 | デスクトップ | 91 | 100 | 100 | 100 |

- トップの Accessibility で落ちたのは color-contrast の 1 項目：「ダウンロード」の主ボタンと検索欄のボタン（白い字と #7c7cf0 の地で 3.5:1。小さい字は 4.5:1 が要る）。ボタンの色は見た目の決めなので、ここでは変えていない。
- 見本のページ 463 は、まだ `main` に入っていないので 457 で測った。
