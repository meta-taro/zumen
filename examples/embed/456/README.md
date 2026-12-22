# 見本 456 を、ほかのページに埋めて道順を出すための書き出し

架空の複合施設の立体案内図（見本 456）から、**経路を描いていない土台の図**と、**図の上の道の網（JSON）**を書き出したものです。
地図の部品などが、`<img>` の上に同じ大きさの `<svg>` を重ね、選んだ入口からお店までの道順を自分で引くために使います。

| ファイル | 中身 |
|---|---|
| `*.svg` ／ `*-dark.svg` | 土台の図（明るい版・暗い版）。経路の線と番号の札は描いていない。どちらも同じ `viewBox` |
| `*.routes.json` | 道の網と、答え合わせ用の経路 |
| `*.zumen.yaml` | 土台の図の正本（zumen の形式） |

## JSON の形（`version: 1`）

- `viewBox`：SVG の `viewBox` と同じ 4 つの数。座標はすべてこの単位
- `weight`：`"euclidean"` ＝ 道の長さは、両端の点の直線距離
- `points[]`：`id`・`name`・`kind`（`shop` / `entrance` / `elevator` / `stairs` / `escalator` / `turn`）・`x`・`y`。入口には `lng`・`lat`（架空の施設なので空）。お手洗は `kind: "shop"` に `facility: "toilet"`
- `ways[]`：向きのある道。`from`・`to`・`kind`（`walk` / `stairs` / `escalator` / `elevator`）・手順の文 `say`。`say` の付いた道には、手順の番号を置く場所 `badge`（`x`・`y`）。同じ点から出る道でも、行き先ごとに場所が違う。エスカレーターは上りだけ
- `routes[]`：入口からカフェまでの主な経路と段差なしの経路を、zumen が先に選んだもの（点の並び）。網で選んだ道と食い違わないかの答え合わせに使う

段差なしの経路は、`stairs` と `escalator` を通らない道で探します。
