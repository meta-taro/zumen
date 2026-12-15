# Contributing to zumen

> **English readers.** The rest of this document is in Japanese, because this project is
> developed in Japanese and its records (decisions, roadmap, review sheets) are written
> there. **Issues and pull requests in English are welcome** — we will reply in English.
>
> The short version:
>
> ```bash
> pnpm install
> pnpm test          # 944 tests, no network access
> pnpm typecheck
> pnpm coverage      # gate: 95 / 88 / 92 on src/**
> pnpm gallery:check # every example SVG must match its YAML source
> ```
>
> Four things are worth knowing before you send a change.
>
> 1. **`pins:` belongs to the human.** Nothing generated may write into it. That rule is
>    the product, not a detail — see [`spec/zumen-format-v1.md`](spec/zumen-format-v1.md) §3.4
> 2. **Tests come first, and failing tests are never deleted to make a build pass**
> 3. **New vocabulary is resisted.** A value set is added only when a standard decides the
>    words (IEC 60617, JIS Z 8210, JIS E 3012) — not because one drawing would look nicer
> 4. **Commits are made by the AI; pushing is done by a human.** That is deliberate: no
>    path exists that sends code outward without a person looking at it
>
> The format specification is written so another implementation could read and write the
> same files. If you want to build one, that is an entirely welcome use of this repository.

> **まだ土台を作っている段階です。** GUI は動きますが、
> 形式もインタフェースも変わり得ます。

---

## この製品が守っていること（先に読んでください）

zumen が勝負しているのは 1 枚目の図ではなく、**2 枚目以降**です。

```text
文章で頼む → 図が出る → 人が 1 か所だけ直す → もう一度文章で頼む → 直した分が壊れない
```

**最後の「壊れない」が唯一の勝負どころ**で、機能を足す提案はここに効くかで判断します。

- **`pins` に書いてよいのは人だけ。** AI は書かない（[`spec/zumen-format-v1.md`](spec/zumen-format-v1.md) §3.4）
- **AI の出力は提案であって正本ではない。** 書き換わるのは人の正本のほう（提案として人の正本へマージする）
- **黙って上書きしない。** ぶつかったら競合として人へ返す
- **人が触っていない行に差分を出さない。** 差分は「人が何を直したか」の記録

---

## 開発環境

必要なもの:

- Node.js 22 以上
- pnpm（`corepack enable` で有効化）
- Git

```bash
git clone https://github.com/meta-taro/zumen.git
cd zumen
corepack enable
pnpm install
```

デスクトップアプリ（`pnpm app`）を動かす場合は、加えて
[Tauri 2 の前提条件](https://v2.tauri.app/start/prerequisites/)（Rust ツールチェーンと
プラットフォームの WebView）が要ります。
**殻が無くても `pnpm dev` でブラウザで動きます。**

**npm / yarn は使いません。** pnpm だけです
（install script の許可リストと、公開直後のパッケージの隔離を効かせるため。
設定は [`pnpm-workspace.yaml`](pnpm-workspace.yaml)）。

---

## 品質ゲート

変更を入れる前に、次が通ることを確認します。

```bash
pnpm typecheck   # tsc --noEmit
pnpm test        # node --test（外部サービスへ繋がない）
pnpm gui:check   # 画面の 8 操作を実際に動かす（Chrome が要る）
```

**この 3 つは、AI が無人で緑にできます。**「動くか」しか見ていないためです。
**人が画面を見たかどうか**は別に残します（git-qa の証跡）。

```bash
pnpm qa:verify   # git-qa の証跡を読み返す。証跡がまだ無ければ終了コード 2
```

`pnpm test` には入れていません。**人が走らせるまで落ち続ける関門**なので、
常時緑であるべき検査と混ぜると、どちらかを黙らせることになります。

公開リポジトリなので、**個人名・個人メールが混じっていないか**も見ます。
CI と同じものが手元で走ります。

```bash
bash .github/scripts/oss-privacy-check.sh
```

**同じものが CI でも走ります**（`.github/workflows/checks.yml`）。
手元で通らないものを CI で通そうとしないでください。逆も同じで、
**CI を無効化して進むのは禁止です。**

殻（Rust）を触ったときは、加えて次も見ます。

```bash
cd src-tauri && cargo check && cargo clippy -- -D warnings && cargo fmt --check
```

---

## 変更を出すときの約束

### テストを後回しにしない

**落ちるテストを消して通ったことにしない。** 直したなら、
同じ壊れ方を止めるテストを足してください。

数を満たすためのテストは書かなくてよいです。**意味のないテストは負債**です。

### 文言は 1 か所に集める

利用者に見える文字列は [`src/messages.ts`](src/messages.ts) にだけ置きます。
`src/` の他の場所に日本語の文字列リテラルがあると、テストが落ちます。

**日本語を直すのは歓迎します。** テストは文面を見ていないので、
`ja` を書き換えても落ちません。

### 図の色を直書きしない

色は [`src/tokens.ts`](src/tokens.ts) の 1 か所から取ります
（以前は 3 か所に複製されていて、ズレる寸前でした）。

### 決まっていることを、実装だけで覆さない

仕様や設計の決まりごとを変えるなら、
**実装ではなく提案を出してください。**
なぜ変えるべきかを先に書いてもらえると、判断が早くなります。

### 機能を足す提案について

**編集機能をそろえることは目的ではありません。**
GUI の操作は 8 つに限ってあり、すべて「AI の書き換えを人が承認できる」ことに
紐づいています。

足したい操作があるときは、**`pnpm measure` の数字が改善するか**で判断します。
改善しない機能は、この製品の機能ではありません。

---

## 公開リポジトリでの書き方

- **役割で書きます**（メンテナ / 利用者 / 貢献者）。役職名や個人名を書きません
- 個人メールアドレスを commit に残しません。clone した直後に 1 回、

```bash
git config user.email "<GitHub の noreply メール>"
git config user.name  "<GitHub アカウント名>"
```

**これを飛ばすと、1 個目の commit から個人メールが history に焼き付きます。**
history に入ったものは、書き換えても完全には消えません。

---

## 何から手をつけるか

やることは [Issues](https://github.com/meta-taro/zumen/issues) にあります。

---

## 版を出すとき

1. `pnpm version:set <x.y.z>` —— 版を全部の置き場所で上げ、CHANGELOG の「未リリース」をその版の欄へ移す。
   最後に `pnpm release:check` が走り、README と紹介ページが新しい版に追いついていなければ 1 で止まる
2. `pnpm release:check` が出す「人が見るもの」（画面の写真・機能の説明・入れ方）を目で確かめる
3. タグ `v<x.y.z>` を打つ。リリースの CI（`.github/workflows/release.yml` の `check`）が同じ確かめを走らせ、
   外れていたら Release へ貼らない

README と紹介ページに「次の版から」と書かないでください。まだ出していないことは CHANGELOG の「未リリース」に書きます。
