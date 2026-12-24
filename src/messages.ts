/**
 * 利用者に見える文字列を、ここ 1 か所に集める。
 *
 * **なぜ 1 か所か。** 理由は 3 つあって、どれも「気をつける」では解けない。
 *
 * 1. **多言語化。** 後から入れると、文字列を探して回る作業になる。
 *    画面がまだ無いうちに入れておけば、足すときの手間はほぼ増えない
 * 2. **日本語の質。** 散らばっていると誰も全文を読まない。
 *    1 か所なら、人が数分で通読して直せる。**文言を直すのは人の仕事**であり、
 *    ここはそのための机である
 * 3. **言い方の揺れ。** 同じものを「正本」と呼んだり「元ファイル」と呼んだりしない
 *
 * **散らばったらテストが落ちる**（`test/messages.test.ts`）。
 * `src/` の中で、この階層より外に日本語の文字列リテラルを置くと red になる。
 *
 * 日本語の文面を直すときは `ja` を直接書き換えてよい。**テストは文面に依存していない。**
 * 利用者が次に何をすればよいかまで書く。
 */

/** 対応するロケール。増やすときは `catalogs` に足す。 */
export type Locale = 'ja' | 'en';

export const LOCALES: readonly Locale[] = ['ja', 'en'];

/**
 * 日本語。**これが正本**で、`en` はこれに追随する。
 *
 * この製品の読み手は日本語で設計書を書く人なので、迷ったら日本語を優先する。
 */
const ja = {
  /** 埋め込み（`src/embed.ts`） */
  embed: {
    /** 囲みを図にできなかったとき、囲みの上に出す理由。 */
    renderFailed: (reason: string) => `図を描けませんでした: ${reason}`,
    /** `title` の無い図の代替テキスト。読み上げと、画像が出ないときに出る。 */
    untitledDiagram: '構成図',
  },

  /** 図の中に描く文言（`src/render.ts`） */
  figure: {
    /** 出典の 1 行（`sources`）。 */
    source: (body: string) => `出典：${body}`,
    /** 取得日。 */
    retrieved: (date: string) => `（${date} 取得）`,
    /** 規則票（`basis`）から作る透かしの 1 行。手で日付を書かない。 */
    basisNote: (asOf: string, title: string, edition: string | null, disclaimer: string | null) =>
      `${asOf} 時点の${/^[A-Za-z0-9]/.test(title) ? ' ' : ''}${title}${edition === null ? '' : `（${edition}）`}を写したもの。${disclaimer ?? '公式の様式ではありません'}`,
    /** **下端の 1 行**（`basis` のある図だけ）。どの規則のどの版で描き、いつ書き出したか。 */
    basisStamp: (rule: string, version: string, checked: string, exported: string, bases: readonly { rule: string; version: string }[] = []) =>
      `規則 ${rule}・${version} の版（${checked} 照合）${bases.length === 0 ? 'で' : `を、${bases.map((b) => `${b.rule}・${b.version} の版`).join('、')}に重ねて`}描画／書き出し ${exported}`,
    /** **規則の名前に添える国と法域**（下端の 1 行。国の段の票には添えない）。 */
    ruleInJurisdiction: (rule: string, where: string) => `${rule}（${where}）`,
    jurisdictionFederal: (country: string) => `${country}・連邦`,
    jurisdictionState: (region: string) => `${region}・州`,
    jurisdictionPrefecture: (region: string) => `${region}・都道府県`,
    jurisdictionMunicipal: (region: string, locality: string) => `${region} ${locality}・市区町村`,
    /** 期限切れの帯（図の上端）。どの決まりで描いたかを添える。 */
    basisStale: (date: string, rule: string) => `期限切れ —— この図は ${date} に見直しの期限が切れた規則（${rule}）で描かれています。一次資料と照らし直してから使ってください`,
    basisSuperseded: (date: string, rule: string) => `期限切れ —— この図の規則（${rule}）には ${date} 施行の新しい版があります。新しい版で描き直してから使ってください`,
    basisTransitionEnded: (date: string, rule: string) => `期限切れ —— この図は、経過措置が ${date} に終わった旧版の規則（${rule}）で描かれています`,
  },
  /** 変更前と変更後を並べた絵（`src/compare.ts`）。 */
  compare: {
    title: '変更前と変更後',
    before: '変更前',
    after: '変更後',
    added: '新',
    removed: '消',
    human: '人',
  },

  /** 正本の読み書き（`src/format.ts`） */
  format: {
    /** 構文誤りに行番号を添える。行が分からないこともあるので、そのときは付けない。 */
    atLine: (line: number, reason: string) => `${line} 行目: ${reason}`,
  },


  /**
   * 画面（`app/`）。
   *
   * **画面の文言もここに置く。** 置かないと、多言語化が画面で効かない
   * （文字列を 1 か所に集める決まりの穴。2026-09-07 に塞いだ）。
   */
  app: {
    /** 人が「見た」と印を付ける（仕様 §3.5）。**この口は画面にしかない。** */
    review: '見た',
    reviewed: '見ました',
    reviewStale: 'もう一度見る',
    reviewHint: 'この図を見たという印を付けます。人にしか押せません。',
    reviewAgain: '見たあとに図の意味が変わりました。もう一度見てください。',
    open: '開く',
    save: '保存',
    readProposal: '提案を読む',
    openSample: '同梱の例を開く',
    /** 図が 1 つも開かれていないとき。**行き止まりにしない。** */
    emptyHint: '図を開いてください。ここへ落としても開きます。',
    unreadable: 'この図は読めません。',
    /** 指摘に添える行番号。 */
    atLine: (line: number) => `${line} 行目: `,
    resetView: '等倍に戻す（0）',
    zoomOut: '縮める（−）',
    zoomIn: '広げる（＋）',
    fit: '全体',
    fitHint: '図ぜんぶが見える大きさにする（F）',

    /** エージェントと繋がる線。**繋がっていないことを黙らない。** */
    liveOn: 'エージェントと繋がっています',
    liveOff: 'エージェントと繋がっていません',
    liveConnecting: 'エージェントを探しています…',
    liveOnHint: 'エージェントが出した提案が、この画面に出ます。入れるかどうかは人が決めます。',
    liveOffHint: 'MCP サーバ（pnpm mcp）が立っていません。立てると、話しながら図を直せます。',
    liveFrom: 'エージェントから',

    conflictsHeading: '競合',
    paperFrame: (size: string, orient: string, margin: number) => `${size} ${orient}・余白 ${margin} mm（点線の内側が刷れる所）`,
    portrait: '縦',
    landscape: '横',
    paperOverflow: (pct: number) => `はみ出しているので ${pct}% に縮めて刷ります`,
    printPreview: '印刷プレビュー',
    printPreviewHint: '刷られる 1 枚をそのまま見る（正本に paper があるときだけ）',
    print: '印刷',
    close: '閉じる',
    noConflicts: '食い違いはありません。',
    takeMine: '自分の指定を採る',
    takeProposal: '提案を採る',
    takeProposalAnyway: 'やはり提案を採る',
    conflictRemoved: '提案では消えています。人が指定した要素なので、消さずに残しました。',
    conflictSuppressed: (x: number, y: number) =>
      `提案は (${x}, ${y})。自分の指定を採ると決めてあるので、聞き直しません。`,
    conflictPosition: (humanX: number, humanY: number, aiX: number, aiY: number) =>
      `人の指定 (${humanX}, ${humanY}) / 提案 (${aiX}, ${aiY})`,
    conflictValue: (human: string, ai: string) => `人の指定 ${human} / 提案 ${ai}`,
    conflictValueSuppressed: (ai: string) => `提案は ${ai}。自分の指定を採ると決めてあるので、聞き直しません。`,
    conflictKind: (human: string, ai: string) =>
      `図の種類が違います（正本 ${human} / 提案 ${ai}）。種類が変わると座標と手直しの読み方ごと変わるので、入れていません。`,

    diffHeading: '入れる前に見る',
    noChange: '変わるところはありません。',
    notApplied: (count: number) =>
      `${count} 件は入れません。人の指定と食い違っているので、入れたあとに選んでもらいます。`,
    apply: '正本へ入れる',
    agentName: 'エージェント',
    agentNotFound: (target: string) => `「${target}」は画面に見つかりません。`,
    agentHumanOnly: (target: string) => `「${target}」は人が押すボタンです。エージェントは押しません。`,
    agentNotField: (target: string) => `「${target}」は文字を打てる欄ではありません。`,
    agentClose: '閉じる',
    discard: 'やめる',

    measureHeading: 'いま何割まで自動か',
    autonomy: '自力率',
    layoutAutonomy: '配置の自力率',
    measureNote: (placed: number, elements: number) =>
      `人が動かした要素 ${placed} / ${elements}。並べ直しているなら、それは作図ソフトに戻っている。`,

    warningsHeading: '気にしたほうがよいこと',

    /** **人どうしが重なった**。動かしていないので、人が選ぶ。 */
    collisionsHeading: '重なったまま',
    collision: (a: string, b: string) =>
      `"${a}" と "${b}" は、どちらも人が置いた位置で重なっています。動かしていません。`,

    canvasLabel: '図',
    /** 画面の下の帯。**人が決めた数と AI が置いた数を、枠の太さの凡例と一緒に出す**（DESIGN.md §2.3）。 */
    statusHuman: (count: number) => `人が決めた ${count}`,
    statusAuto: (count: number) => `AI が置いた ${count}`,
    statusSelected: (what: string) => `選択中 ${what}`,
    /** 提案を読んでいる間の帯。**図はまだ変わっていない**ことを、図の真上で言う。 */
    pendingBanner: '図はまだ変わっていません。右で差分を見てから「正本へ入れる」を押すと反映されます。',
    pendingConflicts: (count: number) => `競合 ${count} 件`,
    pendingConflictsNote: '入れても、人の指定は残ります。提案のほうを採るかは、入れたあとに選べます。',
    humanSide: '人の指定',
    proposalSide: '提案',
    reviewNone: 'まだ誰も見ていません',
    reviewNoneHint: '見たら右上の「見た」を押します。人にしか押せません。',
    reviewDoneHint: '見たあと、図の意味は変わっていません。',
    reviewStaleTitle: '見たあとに変わりました',
    autonomyMark: '縦の線が 9 割の目安です。',
    keysLabel: 'キー',
    keyReset: '等倍',
    keyZoom: '拡大・縮小',
    markup: '赤入れ',
    markupHint: 'ペンと付箋で、人へ伝えることを書き込む。図には効かない（書き出しにも出ない）。正本には残る',
    markupPen: 'ペン',
    markupNote: '付箋',
    markupErase: '消す',
    markupColor: '色',
    markupWidth: '太さ',
    markupRed: '赤',
    markupBlue: '青',
    markupGreen: '緑',
    markupBlack: '黒',
    markupOrange: '橙',
    markupThin: '細い',
    markupNormal: '普通',
    markupThick: '太い',
    markupShow: '赤入れを表示',
    markupNotePlaceholder: '伝えたいこと（Enter で貼る）',
    undo: '戻る',
    redo: '進む',
    /** 自動保存の状態。**黙って保存しない** — 保存したことが見えないと不安になる。 */
    saving: '保存しています…',
    saved: '保存しました',
    unsaved: '未保存',
    /** 保存先が決まっていないので、自動保存できない。 */
    autosaveOff: '保存先が決まっていないので、自動では保存しません',
    /** ファイル選択のダイアログに出る種別名。**利用者に見える。** */
    fileKind: 'zumen の図',
    /** 画面を差し込む先が無い。**組み立てが壊れているときにしか出ない。** */
    mountTargetMissing: '画面を差し込む先（#app）がありません。',
  },

  /** コマンドの口（`src/cli.ts`） */
  cli: {
    usage: '使い方: pnpm validate <図のファイル> ...',
    usageMergeDriver: '使い方: merge-driver <base> <ours> <theirs>',
    usageDrawio: '使い方: pnpm drawio <図のファイル> [書き出し先]',
    usageMeasure: '使い方: pnpm measure <図のファイル> ...',
    usageInspect: '使い方: pnpm inspect <図のファイル> ... [--tally]（--tally はまとめて数え上げる）',
    usageSvg: '使い方: pnpm svg <図のファイル> [書き出し先] [--dark] [--vivid] [--embed-font]',
    usagePdf: '使い方: pnpm pdf <図のファイル> [書き出し先] [--vivid]   # 刷れる PDF（正本に paper があればその紙の実寸）',
    usageTimelapse:
      '使い方: pnpm timelapse <段のファイル…> [--out 置き場] [--hold 1 段の秒数]（2 段以上）',
    timelapseWrote: (steps: number, seconds: number, path: string) =>
      `${steps} 段 ${seconds} 秒のタイムラプスを ${path} へ書きました（連番の SVG も同じ場所）。`,
    usageMermaid: '使い方: pnpm mermaid <図のファイル> [書き出し先]',
    usageEr: '使い方: pnpm er <外部キーの一覧.json> [表の列.json …] [--out 書き出し先]   # 外部キーの一覧と表の列の JSON から ER 図の正本を起こす',
    erWritten: (target: string, tables: number, lines: number) =>
      `${target} に ER 図の正本を書きました（表 ${tables} ／ 外部キー ${lines} 本）。並べ方は自動です。位置を直すと pins に残ります。`,
    erNotJson: (path: string, reason: string) => `${path} を JSON として読めません: ${reason}`,
    erTitle: (name: string) => `${name} のテーブル関係（ER・鳥の足記法）`,
    usageTimeline: '使い方: pnpm timeline <帯.tsv> … [--level 値.tsv] [--title 題] [--out 書き出し先]   # 尺の表（名前・秒・種類）から、横を時間にした帯の図の正本を起こす',
    timelineWritten: (target: string, tracks: number, segments: number) =>
      `${target} に帯の図の正本を書きました（帯 ${tracks} 段 ／ 区間 ${segments}）。位置を直すと pins に残ります。`,
    timelineEmpty: (path: string) => `${path} に、秒の読める行がありません（列は 名前・秒・種類。見出しの行があれば語で選びます）。`,
    timelineScale: (px: number) => `横は時間（1 秒 ＝ ${px}px）。箱の幅がそのまま尺`,
    usageCompare: '使い方: pnpm compare <変更前> <変更後> [書き出し先.svg] [--dark]',
    compared: (target: string, added: number, removed: number, kept: number) =>
      `${target} へ書き出しました（足された節 ${added}・消えた節 ${removed}・人の直しが残った節 ${kept}）。`,
    usageEmbed: '使い方: pnpm embed <Markdown のファイル> [書き出し先]',
    usageMerge: '使い方: pnpm merge <正本> <提案>',
    /** 囲みが 1 つも無い Markdown。**黙って何もしない、をしない。** */
    embedNoBlocks: (path: string) => `${path} に zumen の囲みがありません。`,
    /** 競合は適用していない。**決めるのは人。** */
    mergedConflicts: (count: number) => `${count} 件、人の指定と提案が食い違っています。適用していません。`,
    conflictLine: (elementId: string, detail: string) => `  ${elementId}: ${detail}`,
    conflictRemoved: '提案では消えていますが、人が指定した要素なので残しました。',
    conflictPosition: (human: string, ai: string) => `人の指定 ${human} / 提案 ${ai}`,
    conflictSuppressed: (ai: string) => `提案 ${ai}。人が自分の指定を採ると決めているので聞き直しません。`,
    conflictKind: (human: string, ai: string) => `図の種類が違います（正本 ${human} / 提案 ${ai}）。入れていません。`,
    mergedClean2: '食い違いはありません。',
    /** 「9 割」の測り方は `src/measure.ts`。 */
    inspected: (path: string) => `${path}`,
    /**
     * **どちらの図かを、最初に言う**（2026-09-20）。
     *
     * 配置図（自分で置く）と構成図（機械が並べる）では、直し方がまるで違う ——
     * またぎも交差も、配置図なら自分で動かして消すが、構成図では**書き手に動かす手段が無い。**
     * ところがこの口は、どちらなのかを言っていなかった（`kind:` を grep するしかなかった）。
     */
    inspectCounts: (nodes: number, edges: number, kind: string) => `  節 ${nodes} ／ 辺 ${edges} ／ ${kind}`,
    /**
     * **構成図には段の数も出す**（2026-09-21）。
     *
     * **紙の長さは、いちばん長い鎖の深さで決まる**（1 段およそ 145px）。
     * 警告が出てから初めて段数を知るのでは遅いので、観測値として最初から出す。
     */
    inspectRanks: (ranks: number) => `  段 ${ranks}（長辺の向きに並んだ段の数。1 段およそ 145px）`,
    inspectPlan: '配置図（置き場所は自分で書く）',
    inspectStructure: '構成図（機械が並べる）',
    /** **座標を持たない図**（`kind: construction`）。折り返しも段も無い。 */
    inspectConstruction: '作図図（手順から解く。座標は正本に無い）',
    inspectClean: '  交差 0 ／ またぎ 0 ／ 文字の重なり 0 ／ 隠れた辺 0 ／ 名前も符号も全部出ています',
    inspectCrossings: (count: number, groups: number, pairs: string) =>
      `  **交差 ${count}**（${groups} 組。同じ 2 本が何か所で交わっても 1 組）\n    ${pairs}`,
    /** **どれだけ重なっているか**（2026-09-20）。狭いほうを詰めれば解ける。 */
    straddleBy: (a: string, b: string, x: string, y: string) => `${a}↔${b}（横 ${x}px ／ 縦 ${y}px 重なる）`,
    /**
     * **観測値の口が、警告を見ていなかった**（2026-09-20）。
     *
     * 登録の前に `pnpm inspect` で 0 にする手順を作ったのに、
     * **`inspect` は検査の警告を 1 件も出していなかった** ——
     * 見本 268 を登録したあとで、`hatch: dots` が描かれていない節を
     * `pnpm validate` が見つけた。**手順が見ている口に、警告が出ていないと意味がない。**
     */
    inspectWarnings: (count: string, codes: string) =>
      `  **警告 ${count} 件**（${codes}。中身は \`pnpm validate\` で出ます）`,
    /**
     * **隠した分の数を言う**（2026-09-21）。
     *
     * 先頭だけ並べて「…」で切っていたが、**あと何組あるのかが分からない。**
     * 見本 48 枚にまたぎがあり、そのうち **27 枚が 6 組を超える** ——
     * 半分以上で「全部見たのかどうか」が判断できなかった。
     */
    andMore: (rest: string) => `ほか ${rest} 組`,
    /**
     * **重なりの大きさが全部同じなら、1 回だけ言う**（2026-09-21）。
     *
     * 見本 311（ピアノの鍵盤）で、黒鍵と白鍵の 20 組が
     * **どれも「横 12px ／ 縦 110px」**だった。
     * 同じ数を 20 回繰り返すと 1 行が 800 字を超え、**組の名前が読めなくなる。**
     */
    straddleAllSame: (x: string, y: string) => `どれも 横 ${x}px ／ 縦 ${y}px`,
    inspectStraddles: (count: number, pairs: string) => `  **またぎ ${count}**（${pairs}）`,
    inspectOverlaps: (count: number, pairs: string) => `  **文字の重なり ${count}**（${pairs}）`,
    roomAccessWhy: (why: 'toilet' | 'bath' | 'bedroom') =>
      ({ toilet: '便所の扉が、廊下にも洗面にも開いていない', bath: '浴室の扉が、洗面・脱衣にも廊下にも寝室にも開いていない', bedroom: '寝室・個室へ、廊下からも居間からも入れない' })[why] ?? why,
    inspectRoomAccess: (count: number, list: string) =>
      `  **通り道から入れない部屋 ${count}**（${list}）—— 建具（openings）の位置か、部屋の並びを見直す`,
    inspectUnderLabels: (count: number, pairs: string) =>
      `  **名札の下を通る線 ${count}**（${pairs}）—— 辺の名札が、別の辺の上に乗っている。名札がどちらの線のものか読み違える。経路（via）を回すか、名札を短くする`,
    inspectStacked: (count: number, pairs: string) =>
      `  **重なって走る色違いの線 ${count}**（${pairs}）—— 下の線の色が消え、どこで分かれたか追えない。並走なら offset で 5px 以上ずらす。中身がそうなら（上から重ねる印・共有する境界）そのままでよい`,
    inspectThroughBoxes: (count: number, pairs: string) =>
      `  **箱を突き抜けている線 ${count}**（${pairs}）—— 線が関係の無い箱の上を通っている。経路（via）を回すか、中身がそうならそのままでよい`,
    inspectDoorSwings: (count: number, pairs: string) =>
      `  **扉の扇に乗っているもの ${count}**（${pairs}）—— 開けると当たる、または戸が文字の下に隠れる。蝶番の側（hinge）・開く向き（swing）・位置（at）か、乗っている物を動かす`,
    inspectUnderBoxes: (count: number, pairs: string) => `  **箱に隠れた辺 ${count}**（${pairs}）`,
    /**
     * **どのラベルが消えたかを、文字で言う**（2026-09-20）。
     *
     * 辺の id だけでは、**どの言葉を短くすればよいか**が分からない
     * （`lot>kaisyu` と言われても、書いた文字を探しに戻ることになる）。
     */
    hiddenLabelText: (edge: string, text: string) => `${edge}「${text}」`,
    inspectHiddenLabels: (count: number, ids: string) => `  **絵に出ていない辺のラベル ${count}**（${ids}）`,
    inspectCrowded: (count: number, ids: string) => `  **外へ出す先も無い名前 ${count}**（${ids}）`,
    /**
     * **どれだけ足りないかまで言う**（2026-09-20）。
     *
     * id だけを出していたので、**箱をいくつ広げればよいかは当て推量**だった ——
     * 表の欄が離れるたびに 2〜3 往復していた（このセッションで 6 回）。
     */
    adriftWidth: (id: string, needs: string, has: string) => `${id}（要 ${needs}px ／ 今 ${has}px）`,
    inspectAdrift: (count: number, ids: string) => `  名前が箱から離れている ${count}（${ids}）`,
    inspectHiddenTags: (count: number, ids: string) => `  印に入らなかった符号 ${count}（${ids}）`,
    /**
     * **紙の縦横も出す**（2026-09-21）。
     *
     * 長辺しか出していなかったので、**どちらの向きが長いのか**が分からず、
     * どこを詰めるかを決めるのに毎回、別に測る道具を書いていた
     * （この夜だけで 6 回）。
     */
    inspectPaper: (width: number, height: number, smallest: number, longest: number, ratio: string) =>
      `  紙 ${width} × ${height}px ／ いちばん小さい字 ${smallest}px ／ 長辺 ${longest}px ／ 比 ${ratio}`,
    inspectPrint: '  **A3 に印刷しても字が読めません。**',
    inspectSheet: (paper: string, mm: number) => `  紙 ${paper} ／ いちばん小さい字は紙の上で ${mm} mm`,
    inspectSheetSmall: '  **紙の上の字が 2.5 mm（JIS Z 8313）を割っています。刷ると読みにくい。**',
    inspectPrintable: (w: number, h: number) => `  余白の内側 ${w} × ${h} px（96 dpi）`,
    inspectShrink: (pct: number) => `  **はみ出しているので ${pct}% に縮めて刷ります**`,
    /**
     * **良い知らせのときだけ出す**（2026-09-21）。
     *
     * 「投影には小さすぎます（印刷して読む図なら、これでよい）」は
     * **見本 309 枚のうち 228 枚（74%）で出ていて、しかも直しようがない** ——
     * 鳴りっぱなしの指摘は読まれなくなる（`src/projection.ts` に書いたとおり）。
     * **出るのが珍しいほう**（投影に耐える 26%）を知らせる形へ変えた。
     */
    inspectProject: '  **投影にも耐えます**（スライドに貼っても字が読めます）。',
    tallyHead: (files: number, quiet: number) =>
      `見本 ${files} 枚を数えました（何も出なかったのは ${quiet} 枚）。`,
    tallyRow: (code: string, times: number, files: number, said: string) =>
      `  ${code}　${times} 本 ／ ${files} 枚　${said}`,
    tallyGates: (crossed: number, straddled: number) =>
      `  交差のある見本 ${crossed} 枚 ／ またぎのある見本 ${straddled} 枚 —— **どちらも中身のことが多い**ので、わざとかどうかは \`test/names.test.ts\` の表と突き合わせてください。`,
    tallyNone: '  どの検査も鳴っていません。',
    inspectNote:
      'これは合否ではなく**観測値**です。交差もまたぎも、中身がそうなら正しい —— 止めません。',
    /**
     * **止めないが、放っておくと落ちる**（2026-09-20）。
     *
     * `pnpm inspect` は観測値なので 0 を返す。ところが**見本として登録すると**、
     * `test/names.test.ts` が交差とまたぎを 0 だと決めているので落ちる
     * （理由を書いて表へ入れれば通る）。
     * 洗濯機（見本 250）で、**inspect が 8 件出したのを読んだまま登録して落とした。**
     */
    inspectUnreadable: (count: number) =>
      `**${count} 件は読めませんでした。** 観測値は出していません —— 上の指摘を直してから、もう一度見てください。`,
    inspectGate:
      '見本として `examples/gallery/` へ置くなら、**交差とまたぎは 0 にするか、`test/names.test.ts` の表へ理由を書いて入れてください。** そのままだとテストが落ちます。',
    measured: (path: string, autonomy: string, layout: string) =>
      `${path} — 自力率 ${autonomy} / 配置の自力率 ${layout}`,
    measurePassed: (count: number, line: string) => `${count} 件すべてが合格ライン ${line} に届いています。`,
    /**
     * **誰も見ていない図があることを黙らない**。
     *
     * AI は commit もテスト通過も無人で出せる。**人が見ていないことは、
     * 言わない限り誰も気づかない。** 図は理解を共有するために描くので、
     * 誰も見ていない図は、この製品が無くても得られる。
     *
     * 手直しが 0 件の図は必ず自力率 100% になるので、
     * **数字だけ出すと「AI が上手い」と読まれる**（Issue #3 の指摘）。
     */
    measureUnseen: (count: number) =>
      `うち ${count} 件は**まだ誰も見ていません**（pnpm app で開いて「見た」を付けてください）。`,
    measureStale: (count: number) =>
      `うち ${count} 件は**人が見たあとに図の意味が変わりました**。もう一度見てください。`,
    /** **これが本物の 100%。**「人が見て、直すところが無かった」。 */
    measureApproved: (count: number) =>
      `うち ${count} 件は**人が見て、直すところがありませんでした**。この 100% は本物です。`,
    measureFailed: (count: number, line: string) =>
      `${count} 件が合格ライン ${line} に届いていません。**人が図形を並べ直している可能性があります。**`,
    /**
     * **配置図は、置き場所が正本に書いてある**（仕様 §3.1 の `at`）。
     *
     * 物差しの向きは構成図と同じ —— **人が触った要素が少ないほど良い。**
     * AI が `at` に置けるので、反転しない。
     */
    measurePlacement: (count: number) =>
      `うち ${count} 件は**配置図**です（置き場所は正本の at に書かれ、機械は並べ直しません）。`,
    wrote: (path: string) => `${path} へ書き出しました。`,
    unknownCommand: (name: string) => `${name} という命令はありません。`,
    /** ドライバが解いたとき。**何を解いたかを黙らない。** */
    mergedClean: (path: string) => `${path} を構造で解きました。衝突はありません。`,
    /** 解けなかったとき。**片方を黙って捨てない**ので、人が選ぶ。 */
    mergedWithConflicts: (path: string, count: number) =>
      `${path} に ${count} 件、両方が別々に変えた箇所があります。印を付けたので、人が選んでください。`,
    /**
     * 出し先が旗のように見えるとき。**その名前でファイルを作らない。**
     *
     * `pnpm svg 図.zumen.yaml -o 出力.svg` と書くと、以前は `-o` という名前の
     * ファイルが出来て、本当の出し先は黙って捨てられていた。
     */
    outputLooksLikeFlag: (value: string) =>
      `出し先が ${value} になっています。zumen に ${value} という旗はありません —— 出し先はファイル名で直接書いてください（例: \`pnpm svg 図.zumen.yaml 図.svg\`）。`,
    fileUnreadable: (path: string, reason: string) => `${path} を読めません: ${reason}`,
    /** 1 ファイルぶんの見出し。指摘が無いときは出さない。 */
    fileHeading: (path: string) => `${path}`,
    severityError: 'エラー',
    severityWarning: '警告',
    allClear: (count: number) => `${count} 件の図を見て、直すところはありませんでした。`,
    /** 警告だけなら止めない。**迷子は人が解くもので、失敗ではない。** */
    warningsOnly: (count: number) => `警告が ${count} 件あります。読める図なので、止めません。`,
    failed: (count: number) => `読めない図が ${count} 件あります。`,
  },

  /** draw.io への書き出し（`src/drawio.ts`） */
  drawio: {
    /**
     * 落ちるものの断り書き。**XML のコメントとして先頭に置く。**
     * draw.io で開いて保存し直すと消えることがあるので、それも書いておく。
     */
    lossHeading: 'zumen から書き出したもの。次は写せていない。',
    lossPinned:
      '人が置いた位置と、自動配置の区別。draw.io は全要素が座標を持つため、形式に区別が無い。',
    lossAppearance: '体裁の「意味の語」（primary / muted）。色に変換されるので語は残らない。',
    lossDouble: '二重線（line: double）。draw.io の辺に二重線の型が無いので、実線で出る —— **相続関係説明図の婚姻は、ここで親子と同じ線になる。**（破線・点線・一点鎖線は刻みとして出る）',
    lossComments: '正本のコメントと並び順。',
    lossLocked: '競合を解いたときの記録（locked）。',
    lossRoundTrip: '正本は .zumen.yaml の側。ここで編集しても zumen へは戻せない。',
    /** `zumenPinned` を持たせた要素があるときだけ添える。 */
    pinnedNote:
      '人が置いた要素には zumenPinned="1" を付けた（draw.io の「データを編集」で見える）。保存し直すと失われることがある。',
  },

  /**
   * MCP の口（`src/mcp.ts`）。
   *
   * **これはエージェントが読む文。** 曖昧に書くと、そのぶん当て推量で動かれる。
   * 「してはいけないこと」は、理由まで書く。
   */
  mcp: {
    aboutTitle: 'この道具について',
    aboutDesc:
      '**はじめに 1 回叩くこと。** 何をする道具か、何をしないか、**どの口が開いていないか**（試す前に分かる）、版ごとに何が変わったかを返す。ここを読めば、断られる往復が減る。',
    specTitle: '図の形式',
    specDesc:
      '図の形式・書ける type と appearance の語・守る規則を返す。図を書く前にこれを読むこと。読まずに書くと当て推量になる。',
    listTitle: '図を探す',
    listDesc: 'その下にある図（*.zumen.yaml）の道を返す。**まず既にある図を見ること** —— 同じ図が既にあるなら、新しく作らずにそれを直す（id を変えると人の手直しが外れる）。返るのは道だけなので、中身は zumen_read で読む。',
    listDir: '探し始める場所',
    examplesTitle: '同梱の見本を引く',
    examplesDesc:
      '**この道具に同梱されている見本の目次と、その正本**を返す。' +
      '**何を描くか迷ったら、まずここを見ること。** zumen_spec は「どう書くか」しか渡さない —— ' +
      'zumen の値打ちは書き方ではなく、**歯周チャート・木取り図・舞台の仕込図・中古車の査定図・' +
      '継手と仕口・点字ブロック**のような、その業界の人が実務で使う図が**どう組まれているか**のほうにある。' +
      '一行は題名ではなく**その図の決まりごと**（「販売図面（作るための図ではなく、決めるための図）」）。' +
      '引数なしなら分類と枚数だけ返す。query（「型紙」「歯」「ホーム」など和英どちらでも）で絞る。**図の中に描いてある字（ラベル・注記・出典）にも当たる** —— 「電流計」で理科の解答用紙が、「受検番号」でマークシートが出る。' +
      'name を渡すと**その見本の正本（YAML）そのもの**が返るので、**真似て書ける**。' +
      '**道具の名前でも引ける**（query に views / hatch / chain / openings など）—— ' +
      '書き方は zumen_spec にあるが、**効いている実物**は見本の中にしかない。' +
      '**汎用のネットワーク図・フローチャートを量産しないこと** —— 既存の作図ソフトが得意な所を足しても、表現力の証明にならない。',
    examplesQuery: '絞り込む語（名前・一行と、図の中の字に当たる。和英どちらでもよい）',
    examplesName: '正本を読みたい見本の名前（目次の name をそのまま）',
    examplesNone: '見本がこの配り方には同梱されていません（npm の files に examples/gallery/*.zumen.yaml が入っているかを見てください）。',
    examplesMissing: (name: string) =>
      `見本 "${name}" はありません。引数なしで呼ぶか、query で絞って、目次の name をそのまま渡してください。`,
    readTitle: '図を読む',
    readDesc: '正本（*.zumen.yaml）をそのまま返す。**直す前に必ず読むこと** —— 中身を知らずに書き換えると、人が手で入れた pins や、知らないキーを落とす。書き換えるときは zumen_propose へ渡す（直接ファイルを書く口は開いていない）。',
    readPath: '図の道',
    pinsTitle: '人が手で決めたこと',
    pinsDesc:
      '人が置いた位置・大きさ・ラベル・体裁を返す。読むだけで、書き換える口は無い。ここを避けて構造だけを直すこと。',
    inspectTitle: '図を検査する',
    inspectDesc:
      '読めるか・要素の数・線の交差・箱の重なり・囲みからのはみ出し・図の大きさ・「9 割」を返す。書いたら必ずこれを見ること。tooTangled は「交差の数が辺の数より多い」という意味で、**それ自体は欠陥ではない**（見本 333 枚で真になる 19 枚は、キーライン図・クモの円網・歯車の基準円・目盛りの格子など、**19 枚とも線が交わること自体が中身**だった）。真のときは、**その図が線の重なりで出来ているのか、ただ絡んでいるのかを自分で見分けること。**hiddenLabels に辺の id があれば、そのラベルは置き場が無くて絵に出ていない（短くするか、辺を減らす）。**kind を必ず見ること** — placement（配置図）では positionsInSource が真で、**置き場所は自分で書く**（nodes[].at に { x, y }）。機械は並べ直さない。**大きさも nodes[].size に書ける**（{ w, h }。構成図でも効く）—— 間取りのように大きさが意味を持つ図では、書かないと全部同じ箱になる。pins は人のものなので書かないこと。tooSmallToProject が真なら、投影すると字が読めない大きさ。**ただし tooSmallToPrint が偽なら、その図は「印刷して読む図」で、投影に向かないだけ**（路線図・査定図・仕込図・積付図はここに入る。見本 95 枚のうち 36 枚がこれ）。**両方が真のときだけ、本当に直すところがある。** 直すときは **文字を大きくしないこと**（図が伸びて比がさらに下がる）。**まず wrap: true を試すこと** —— 横一列に伸びているだけなら、折り返すと収まる（8 個の鎖で比 13.9 → 2.2）。それでも足りなければ、図を分けられないかを人へ聞くこと。crowdedNames に id があれば、その名前は箱に入りきらず、外へ出した先も空いていない（他の箱に重なって出ている）。箱を大きくするか、technology を短くすること。**消してはいない** —— 部屋の名前が消えるのは、重なるより悪いため。adriftNames に id があれば、**幅のある箱から名前が出ていっている**（表の欄なら、値が欄から離れて行が空に見える）。hiddenTags に id があれば、**書いた符号（tag）が印に入りきらず描かれていない** —— 印を大きくするか符号を短くすること（黙って落としている）。crossingEdges に組があれば、**その 2 本の線が交わっている**（crossings は交差の数、crossingEdges はどの辺どうしか）。straddles に組があれば、**その 2 つの箱がはみ出して重なっている**（どちらも相手を含んでいない）。物どうしが同じ場所を取っている状態で、入れ子（overlaps）とは別。ただし伏図の柱・断面の水抜管・盤の上の石のように、**わざと重ねる図もある**。overlappingText に組があれば、**その 2 つの文字が重なって描かれている**（配置図だけ）。箱の重なり（overlaps）は枠の中に節を入れる図では当たり前だが、**文字の重なりはほぼ必ず間違い**。器の名前を器の真ん中に書くと中身の名前に乗るので、**器の名前は端の欄へ出すこと**。doorSwings に組があれば、**開き戸の扇（開くときに通る範囲）に文字か設備が乗っている** —— 開けると当たるか、戸が名前の下に隠れる。hinge（蝶番の側 start / end）・swing（in / out。日本の玄関は外開き）・at を変えるか、乗っている物を動かすこと。roomAccess に部屋があれば、**その部屋へ通り道（廊下・ホール）から入れない**（便所へ居間を横切る、寝室へ浴室を通る）。部屋の種類は名前で読む。建具の位置か部屋の並びを見直すこと。edgesUnderLabels に組があれば、**辺の名札の下を別の辺が通っている**（名札がどちらの線のものか読み違える）。via で回すか、名札を短くすること。edgesThroughBoxes に組があれば、**その線が、両端でも囲みでもない箱の上を通っている**（矢印が別の工程や区画を突き抜けて見える）。via で回すか、中身がそうならそのままでよい。edgesUnderBoxes に組があれば、**その辺は箱の塗りに隠れて描かれない** —— arrows: false は線を箱より先に描くので、枠の中へ引いた線は消える。線を上に出すなら arrows: true にすること。reviewed が偽なら、まだ誰もこの図を見ていない。',
    inspectSource: '図の中身。path とどちらか',
    inspectPath: '図の道。source とどちらか',
    createTitle: '新しい図を作る',
    createDesc:
      '新しい図を作る。既にファイルがあれば失敗する（上書きの経路にしない）。形式に適合しないものは書かない。既存の図を変えるなら zumen_propose を使うこと。',
    createPath: '作る場所。.zumen.yaml で終わること',
    createSource: '図の中身',
    createNearby: (names: string) =>
      `この図に近い見本があります（${names}）。zumen_examples に name を渡して読み、その分野の決まり（記号・並び順・用語・表の組み方）がこの図で守れているかを照らしてから、zumen_propose で直してください。`,
    instructions:
      'zumen は、業界の人が実務で使う専門図面（仕込図・査定図・歯周チャート・配線図など）を YAML の正本から描く道具です。' +
      '図を描く前に、(1) zumen_spec で書き方を読み、(2) zumen_examples に分野の語（例：「照明 仕込図」）を渡して近い見本を探し、' +
      '(3) 近いものの正本を name で読んで、記号・並び順・用語・表の組み方を真似てください。見本はその分野の一次資料で確かめてあります。' +
      '描いたら zumen_inspect で検査し、zumen_export の png で絵を見てください。既にある図は zumen_propose で直します（人の手直しは壊れません）。',
    proposeTitle: '提案を正本へ入れる',
    proposeDesc:
      '既にある図へ提案を入れる。提案の pins は読まないので、人の手直しは壊れない。人の指定と食い違うところは適用せず、競合として返す。競合を決めるのは人であって、あなたではない。',
    proposePath: '変える図の道',
    proposeSource: '提案（図の全文）',
    timelapseTitle: '図が育つところを 1 本にする',
    timelapseDesc:
      '段（正本の並び）から、動く SVG 1 枚と、紙を揃えた連番の SVG を書き出す。画面録画が要らないので、リモートでも作れる。**符号化器は同梱しない** —— mp4 が要るときの作り方は返り値の recipe に入る。',
    timelapseSources: '段の正本そのもの（2 段以上）。paths とどちらか。',
    timelapsePaths: '段のファイルの道（2 段以上）。sources とどちらか。',
    timelapseOut: '書き出す場所（無ければ作る）。timelapse.svg と step-001.svg… が並ぶ。',
    timelapseHold: '1 段を映す秒数（既定 2）。',
    exportTitle: '書き出す',
    exportDesc:
      'svg（見せる）／**png（自分で見る）**／pdf（刷る。正本に paper を書けばその紙の実寸）／mermaid（翌日読める）／drawio（翌日編集できる）へ書き出す。落ちるものは、それぞれの書き出しが自分で断る。**png は絵そのものを返す** —— 描いたら必ず 1 枚は png で見ること（数の検査は「読めるか」しか見ていない）。Chrome が要る（無ければ、無いと言う）。',
    exportTheme:
      '貼り先の地の色（svg にだけ効く）。省略するとライト。暗い地へ貼るときだけ dark を渡すこと。',
    exportIntent:
      '主役をどれくらい強く出すか（svg にだけ効く）。省略すると safe（淡く添える）。遠くから見せる場では vivid（塗り潰す）。どちらでも白黒で読めることは保たれる。',
    exportEmbedFont:
      '書体（Noto Sans JP の、その図で使う字だけ）を SVG の中へ入れる（svg と png にだけ効く）。どの端末で開いても同じ字形になる。訓練用の束や、地図の吹き出しに画像として出す図に使う。1 枚あたり数十 KB 増える。省略すると入れない。',
    exportOut:
      'pdf を書く場所（pdf にだけ効く）。省くと、path の隣に同じ名前の .pdf を書く（source だけのときは要る）。',
    needSourceOrPath: 'source か path のどちらかが要ります',

    // --- 画面と繋ぐ。**承認の線は動かさない。** ---
    liveStatusTitle: '画面と繋がっているか',
    liveStatusDesc:
      'デスクトップアプリが線の向こうに居るか、いま何を映しているかを返す。**zumen_live_* を使う前にこれを見ること。**繋がっていなければ、提案はファイルへ入れる口（zumen_propose）を使う。screens が 0 なら、人はこの画面を見ていない。',
    liveReadTitle: '画面が映している図を読む',
    liveReadDesc:
      '**ディスクではなく画面を読む。**人がさっき動かして、まだ保存していない手直しがここに入っている。zumen_read はディスクを読むので、その手直しが見えない。直す前にこれを読むこと。',
    liveProposeTitle: '提案を画面へ出す',
    liveProposeDesc:
      '提案を**画面に出すだけ**。正本には入らない。人が「正本へ入れる」を押すまで何も起きない。**あなたに押す口は無い。**wait を渡すと、人が答えるまで待って結果を返す（applied＝人が入れた／discarded＝人がやめた／timeout＝まだ見ていない／gone＝画面が消えた）。**timeout は断られたという意味ではない。**形式に適合しない提案は画面に出さない。',
    liveProposeSource: '提案（図の全文）',
    liveProposePath: '画面が開いているはずの図の道。渡すと、その図を開いている画面にだけ出す',
    liveProposeNote: '人へ添える一言（「幅を揃えました」など）。画面に出る',
    liveProposeWait: '人の答えを待つ秒数（最大 300）。省略すると待たずに返る',
    livePointTitle: 'この要素のことだと指す',
    livePointDesc:
      '画面でその要素を選ぶ。**選ぶだけで、図は何も変わらない。**「どれの話か」を言葉で説明する代わりに使う。',
    livePointIds: '指す要素の id',
    livePointNote: '添える一言',
    screenTitle: 'エージェント専用カーソルで、画面の中を指す・押す・打つ・話す',
    screenDesc:
      'デスクトップアプリの画面の中に紫の矢印（名札「エージェント」）を出し、画面に見えている言葉で指した所へ動かす。**人のマウスとキーボードは使わない。** ' +
      'action：point（指す）・click（押す）・type（欄に打つ）・go（# で始まる画面の中の場所へ）・say（吹き出しで一言）・filter（zumen の画面には絞り込む欄が無いので断る）。' +
      '**「正本へ入れる」「見た」「保存」など人が押すボタンは、押そうとしても画面が断る**（承認の代わりはしない）。見つからなければ画面に「見つかりません」と出す。',
    screenAction: 'point / click / type / go / say / filter',
    screenTarget: '画面に見えている言葉（ボタンの文字・見出し・id）。座標は使わない。go は # で始まる場所',
    screenText: 'type で欄に打つ文字',
    screenMessage: '吹き出しの一言（500 文字まで）',
    screenSeconds: '吹き出しを出す秒数（1〜60）。省くと文の長さで決まる（5 秒＋1 文字 0.1 秒、上限 20 秒）',
    screenSent: '画面へ送りました。カーソルが動き、押せないもの・見つからないものは画面の吹き出しで言います。',
    screenFilterNone: 'zumen の画面には絞り込む欄がありません（filter は使えません）。指すなら point を使ってください。',
    agentRefused: (reason: string) =>
      ({
        'not-object': '指示は { action, target, … } の形で渡してください。',
        'action-unknown': 'action は point / click / type / go / say / filter のどれかです。',
        'target-missing': 'target（画面に見えている言葉）が要ります。座標では指せません。',
        'target-too-long': 'target が長すぎます（200 文字まで）。',
        'go-not-hash': 'go で移れるのは画面の中（# で始まる場所）だけです。外のページへは移りません。',
        'text-missing': 'type には text（打つ文字）が要ります。',
        'text-too-long': 'text が長すぎます（2000 文字まで）。',
        'message-missing': 'say には message（一言）が要ります。',
        'message-too-long': 'message が長すぎます（500 文字まで）。',
        'seconds-out-of-range': 'seconds は 1〜60 の数です。',
      })[reason] ?? reason,
    liveElsewhere:
      '画面との線は、この PC の別の席（別に立っている zumen の MCP）が持っています。この席からは画面を読めず、提案も出せません。その席に頼むか、その席を閉じてからもう一度呼んでください（閉じれば、次の呼びでこの席が線を開き直します）。',
    liveNoScreen:
      'デスクトップアプリが繋がっていません。アプリを立ち上げる（pnpm app）か、ファイルへ入れる口（zumen_propose）を使ってください。',
    liveNothingOpen: '画面は繋がっていますが、図を開いていません。',
    liveOtherDiagram: (asked: string, showing: string | null) =>
      showing === null
        ? `画面は ${asked} を開いていません。`
        : `画面が開いているのは ${showing} です（${asked} ではありません）。`,
    liveOffOn: '線を開けませんでした',
    liveWaitingHuman: '画面に出しました。**人が押すまで、正本は変わりません。**',
    liveApplied: '人が正本へ入れました。',
    liveDiscarded: '人はこの提案を採りませんでした。**別の案を出すか、何が違うのかを聞いてください。**',
    liveTimeout:
      'まだ人は答えていません。**断られたわけではありません。**提案は画面に残っています。',
    liveGone: '画面が消えました。人はこの提案を見ていません。',
  },

  /**
   * **この道具の説明**（`zumen_about`）。
   *
   * エージェントが最初に読むもの。**開いていない口を試して断られる往復**を減らす。
   * 版ごとに何が変わったかは `CHANGELOG.md` から読む（ここに書き写さない）。
   */
  /** 図の種類ごとの物差し（`src/kind.ts`。Issue #4）。 */
  kind: {
    structure: '自力率',
    structureWhy:
      '何がどこへ繋がるかが内容なので、置き場所は機械が決めてよい。人が並べ直しているなら、それは高機能な作図ソフトであってこの製品ではない。',
    placement: '正本に書かれた配置',
    placementWhy:
      'どこに在るかが内容なので、置き場所は正本（nodes[].at）に書く。機械は並べ直さない。AI が at へ書き、人が直すときは pins が勝つ。',
    construction: '定数の自力率',
    constructionWhy:
      '座標を持たない図。位置は作図の手順が決めるので、「置き場所を人が決めた割合」という問いが成立しない。数えるのは人が pin した定数の数で、向きは同じ（少ないほど AI が自力）。',
  },

  about: {
    oneLine:
      '業界の人が実務で使う専門図面（仕込図・査定図・配線図・構成図など）を YAML の正本から描き、人が 1 か所直した分が次の生成で壊れない作図ツール。',
    purpose: [
      '勝負するのは 1 枚目ではなく 2 枚目以降。「構成が変わったので図を直す」場面のための道具。',
      '**人が直す往復を残すことが目的**。全自動で出るだけの図は、誰も理解しないまま貼られる。',
      '正本はテキスト（`*.zumen.yaml`）。仕様は実装から分離してあるので、この製品が終わっても図は読める。',
      '人の手直しは `pins` にしか書かれない。**正本 1 つを見れば、人がどれだけ手を入れたかが分かる。**',
      '**画面と線で繋がる**（`zumen_live_status` で確かめる）。繋がっていれば、提案は画面に出て、人がその場で採るかどうかを決める —— 「そうじゃなくてこう」の往復ができる。ファイルへ先に書く `zumen_propose` は、繋がっていないときの口。',
    ],
    closed: [
      {
        what: '競合の決着',
        why: '開けた瞬間、AI が自分の提案を自分で承認できる。人が見ずに責任は負えない。',
      },
      {
        what: '`pins` の書き換え',
        why: '人が手で決めたことは人のもの。提案に `pins` を書いても採らない（実測で 10 回中 10 回書いてきた）。',
      },
      {
        what: '「見た」の印を書くこと',
        why: '画面からしか付けられない。開けると、誰も見ていない図を AI が「見た」ことにできる。',
      },
      {
        what: '既存ファイルの無条件な上書き',
        why: '`zumen_create` は既にあれば失敗する。直すなら `zumen_propose` を通すこと。',
      },
      {
        what: '画面へ出した提案を、自分で採ること',
        why: '線の向こうに「正本へ入れる」を押す口は無い。`zumen_live_propose` が返す applied は、人が押したときだけ。timeout は「まだ見ていない」であって、断られたではない。',
      },
    ],
    notDoing: [
      '図形の網羅を追わない。`type` は 11 語のまま。専門性は形ではなく符号（`tag`）で表し、規格が形を決めている図記号だけを `symbol` で呼ぶ。',
      '業界ごとに専用の描き手を作らない。同じ描画の仕組みと少しの部品で、どこまで違う図が描けるかを追う。',
      'リアルタイム共同編集をやらない。',
      'Web 版を先に作らない。デスクトップであることが最初の判断そのもの。',
      '他形式のインポートを最初に作らない。入口を広げると、出力品質が他所のデータ品質に引きずられる。',
    ],
  },

  /**
   * エージェントへ開く口（`src/tools.ts`）。
   *
   * **形式の説明もここに置く。** これが無いとエージェントは当て推量で書く。
   */
  tools: {
    shape: [
      'version: 1',
      'title: <図の題>',
      'kind: <structure（既定。構成図）| placement（配置図）| construction（作図。座標を書かない。仕様 §3.6）>',
      'direction: <right（既定。横へ流す）| down（縦へ流す）>',
      'wrap: <true なら長い鎖を折り返す。既定は折り返さない>',
      'groups:            # 囲み（VPC・サブネット・階・区域）。省いてよい',
      '  - id: <英数字とハイフン。文書内で一意>',
      '    label: <表示名>',
      'nodes:             # 必須',
      '  - id: <英数字とハイフン。文書内で一意>',
      '    type: <nodeTypes から。未知の値は generic として描かれる>',
      '    label: <表示名>',
      '    technology: <版・役割・広さ。箱の中に副題として出る>',
      '    tag: <符号。C1 / G1 / LBS-1。箱の左上に小さく出る>',
      '    group: <属する囲みの id。無所属なら書かない>',
      '    size: { w: <幅>, h: <高さ> }      # 構成図でも効く',
      '    radius: <px>                       # 範囲の円（作業半径・警戒区域）',
      '    facing: <度（0 が右・時計回り）| up | right | down | left | 向く相手の節の id>  # 向き。節の外に矢じり（人・カメラ）',
      '    view: { angle: <度。既定 60>, range: <px>, within: <節の id> }   # 撮る範囲の扇。facing の向きに開く。節と一緒に動く。within の枠で切る（視野は壁を抜けない）',
      '    marker: <box（既定）| rounded（角の丸い四角・座席）| circle | double | ellipse | diamond | triangle | triangle-down | bar | none>  # 配置図での印',
      '                                          # 丸は駅・経穴・計器。bar は帯（停車駅一覧）',
      '    hatch: <none（既定）| solid | dots | lines | cross | rows | columns | grid>  # 材料と区域の模様（rows/columns/grid は床の張り方）',
      '    style: <styles の名前>             # 見せ方の表から、面・線・模様をまとめて受け取る（直接書いた値が勝つ）',
      '    write: <across（既定）| down>       # 縦組み。駅名を縦に積む（ラテン文字は寝る。句読点は右上、ー〜…は縦）',
      '    align: <left | center（既定）| right> # 文字の寄せ。注記を並べるときは left',
      '    floor: <floors の名前>               # どの階にあるか。位置は変えない',
      '    symbol: <SYMBOLS から>              # 電気・電子の図記号（IEC／JIS）',
      '    at:   { x: <左>, y: <上> }        # kind: placement でだけ効く',
      '    openings:                          # kind: placement でだけ効く（建具）',
      '      - { kind: <openings から>, side: <sides から>, at: <0〜1>, width: <px> }',
      'scale: { mm: <1px が何 mm か>, unit: <mm | m | um> }   # 寸法の数値を出すのに要る。unit は図ぜんたいの単位（省けば縮尺が決める）',
      'north: <up / right / down / left>    # 方位記号',
      'paper: { size: <A3 | A4 | A5 | B4 | B5 | Letter | Legal | Tabloid | Hagaki（はがき 100×148）| Naga3（長形 3 号封筒 120×235）>, orient: <portrait（既定）| landscape>, margin: <mm。既定 10> }   # 刷る紙。SVG が mm の実寸で出る。1px＝96dpi なので余白の内側（B4 縦で 895×1300px）に収めて作る。はみ出すと縮めて刷る（解答用紙・掲示物）。paper: B4 だけでもよい',
      'wall: { mm: <間仕切の厚み>, outer: <外壁の厚み> }   # 平面図の壁を塗り潰す',
      'styles:                               # 見せ方の表。差し替えるだけで作風が変わる（販売図面の色分け・グレースケール）',
      '  <名前>: { fill: <palette の鍵>, color: <palette の鍵>, hatch: <模様> }   # 書けるのはこの 3 つだけ',
      'grid:                                 # 通り芯。kind: placement でだけ効く',
      '  x:',
      '    - { id: X1, at: <px> }',
      '    - { id: X2, at: <px> }',
      '  y:',
      '    - { id: Y1, at: <px> }',
      '    - { id: GL±0, at: <px>, mark: level }   # 断面図の高さ基準線',
      'edges:',
      '  - from: <ノードの id>',
      '    to: <ノードの id>',
      '    label: <省いてよい>',
      '    ends: { from: <ENDS から>, to: <ENDS から> }   # 端の記号（ER の多重度・UML の関係）',
      '    line: <solid（既定）| dashed | dotted | double | chain>  # 線種（UML の実現・依存、仮設、婚姻、**中心線**）',
      '    weight: <thin | normal（既定）| thick>        # 線の太さ（路線図の路線）',
      '    via: [{ x: <左>, y: <上> }, ...]              # 線の通り道。kind: placement でだけ効く',
      '    curve: <none（既定）| smooth>                 # 通り道を丸める（道路・河川・園路）',
      '    close: <true なら輪を閉じる>                  # 池・トラック・外形の輪郭',
      '    hatch: <none（既定）| solid | dots | lines | cross | rows | columns | grid>  # **閉じた輪の中を塗る**',
      '                                              # **from と to を同じ節にして via を並べると、',
      '                                              # 扇形（カメラの視野・照明の照射）も描ける**',
      '    vertical: <none（既定）| stair | escalator | elevator>      # 階をまたぐ動線（JIS Z 8210）',
      'paths:             # 節に属さない線と形。kind: placement でだけ効く（見えない点を置いて辺で結ばない）',
      '  - id: <英数字とハイフン。文書内で一意。節の id と被らない>',
      '    points: [ [ <x>, <y> ], [ <x>, <y> ], ... ]   # 括弧の内側に空白を入れる。{ x, y } でもよい',
      '    arc: { center: [ <x>, <y> ], r: <px>, from: <度>, to: <度> }   # points の代わりに弧。0 度が右、時計回り',
      '    close: <true | sector>                        # true は閉じる（弧は弦で）。sector は扇形（中心へ戻る）',
      '    # 線の語は辺と同じ: line / weight / color / ends / curve / hatch / hatch_color / casing / label',
      '    ribbon: <px>                                  # 帯の幅。線に幅を持たせる（テーピング・結索）。地の色の面と縁の 2 本で描き、後に書いた帯が上を通る。破線なら縁だけ破線（裏へ回った所）',
      'dims:              # 2 点を指して引く寸法。kind: placement でだけ効く（通り芯の無い図。建築は grid から）',
      '  - id: <英数字とハイフン。文書内で一意。節・paths の id と被らない>',
      '    from: [ <x>, <y> ]                            # 点か、箱の辺 { node: <節の id>, side: <left | right | top | bottom> }',
      '    to: { node: <節の id>, side: <left | right | top | bottom> }',
      '    along: <x | y>                                # 水平・垂直の成分だけ。省けば辺が決め、点だけなら from → to に沿う',
      '    offset: <px>                                  # 測る物の外側から寸法線まで。正は進む向きの右',
      '    text: "<文字。{} に機械の数値が入る>"          # 省けば数値だけ。{} を書かなければ人の文字だけ',
      '    exact: false                                  # 略図。人の数値と図のずれを知らせない',
      '    ends: <arrow（既定）| tick>',
      '    # 数値は寸法線の外側に置く。垂直の寸法線では左へ 90° 回して立てる（右から読む。JIS B 0001・JIS A 0150）',
      'parts:             # 部品を定義して使い回す。kind: placement でだけ効く。中の座標は部品の原点（左上）から',
      '  <部品の名前>:',
      '    nodes: [ … ]                                  # 節・paths・dims と同じ書き方。中の id に . と > は使わない（辺は持たない）',
      '    paths: [ … ]',
      '    dims: [ … ]                                   # { node, side } は中の節を指せる',
      'place:             # 部品を置く。展開した節は書いた順に並ぶ（nodes より前に書けば前に。描く順は大きいものから）',
      '  - part: <部品の名前>',
      '    as: <置いたものの名前>                        # 中は <as>.<id>（辺の from / to・pins の鍵）',
      '    at: { x: <左>, y: <上> }',
      '    set: { <中の id>: { label: <文字>, … } }      # この 1 つだけ変える所。形（at / size / points / arc / from / to）は変えられない',
      '    grid: { cols: <列>, rows: <行>, step: { x: <px>, y: <px> } }   # 格子に並べる。名前は <as>.<行>.<列>.<id>（0 から）',
      '    rotate: <90 | 180 | 270>                       # 原点を中心に時計回り。文字は回さない',
    ].join('\n'),
    /** **守らせたいこと。** 実測では毎回 pins を書いてきたので、明示する。 */
    rules: [
      'pins は書かない。人が手で決めたことを置く節で、書いても採られない。',
      '**同じ形を何度も置くなら parts で 1 回定義して place で置く**（器具・石・座席・マス目）。同じ節を置く数だけ書かない —— 形を直すとき、1 つ書き漏らすとその 1 つだけ違う形で出る。置いたものごとに違う所（Ch 番号など）だけを set に書く。格子に並ぶなら grid。**配置図でだけ効く。** 表（Hookup・凡例の表）は部品で組まない。',
      '**寸法は dims で書く**（通り芯の無い図。機械・競技場・断面・家具）。寸法線を paths で引いて数値を注記に手で書かない —— 図形を直しても数値が追ってこない。測る点は [ x, y ] か { node, side } で明示し、数値は縮尺から機械が出す（text の {} に入る）。建築の平面図は、これまでどおり grid（通り芯）から。',
      '**節に属さない線（寸法線・テープ・輪郭・扇形）は paths で書く。** 名前も枠も無い 2×2 の節を置いて辺で結ばない —— 点が節として数えられ、人の手直しが p17>p18 のような読めない鍵に付く。paths は id を鍵にし、points（[ x, y ] の並び）か arc（中心・半径・角度）で書く。線の語は辺と同じ。**配置図でだけ効く。**',
      'kind: placement（配置図）では、置き場所を自分で書く。機械は並べ直さない。間取り・伏図・売場・避難経路はこちら。nodes[].at と nodes[].size の両方を書くこと。大きさを書かないと、便所と 16 畳の LDK が同じ箱で出る。',
      '建築の図（間取り・伏図・平面詳細図）を描くなら、grid（通り芯）と scale を必ず書く。寸法の数値が出ない図は、現場では使えない。通り芯は壁や柱の芯に置き、符号は X1 / Y1 のように付ける。',
      '断面図・立面図も kind: placement で描く（測り方は同じ。y を高さとして読む）。横の基準線は mark: level にして、id に GL±0 や 2FL+3,200 と書く。方位は書かない。',
      '**何を描くかで迷ったら zumen_examples を見ること。** ここに書いてあるのは**書き方**だけで、**何を描くか**は見本の中にしかない —— 歯周チャート・木取り図・舞台の仕込図・中古車の査定図・継手と仕口・点字ブロックが、実務でどう組まれているか。name を渡せば**正本そのもの**が返るので、真似て書ける。道具の名前（views / hatch / chain / openings…）でも引けるので、**その書き方が効いている実物**を先に見られる。**汎用のネットワーク図・フローチャートを量産しないこと。**',
      '**1 枚に図を 2 つ以上置くなら views を書く**（各階平面図・船の一般配置図・三面図・展開図）。views が無いと grid と scale が図ぜんたいに 1 組しかないので、**通しで測って意味のない数字が出る**（2 階を合わせた全長 82,000）。通り芯も隣の図を串刺しにする。views には id・at・size を必ず書き、その図だけの grid と scale を持たせる。**縮尺は図ごとに変えられる** —— 全体図 1/200 の横に詳細図 1/20 を置ける。突起 12mm の詳細と、ホーム 1.5m の並びのように、**1 枚の紙に桁の違う寸法を載せたいときは、1 つの縮尺に寄せず views を分ける**。title を書くと図の名前が下に出る（どちらが何階か読めない図にしない）。**節は views に属さない** —— 座標で置く図なので、どの図の中かは座標が決めている。\n\n（図どうしで寸法が通っているかは、まだ機械が見ていない。三面図で正面図と側面図の高さを揃えるのは、いまは書き手の責任。）\n\n**要るのは「縮尺を持つ図が 2 つ以上あるとき」だけ。** 表・凡例・寸法を書き込まない模式図を並べるだけなら要らない ——測ったら、views を使っているのは 21 枚（2026-09-21 に数え直して変わらず）、①②③ の節で組んだ見本は 117 枚で、**後者のほとんどは節が表や凡例**だった。1 枚に縮尺の違う図を載せたいのに views を使いたくないなら、`scale` を書かずに**図ごとに縮尺を文字で書く**（見本 298・305 がそうしている）。',
      '**views を置いたら、図の下に 130 px 以上空ける。** 図の下には通り芯の符号（90 px）と図の名前（116 px）が出るので、そこへ次の図や注記を置くと重なる。**検証器は鳴る**（紙の上の文字として、図の名前も符号も寸法の数値も数えている）—— ただし `zumen_inspect` の overlappingText は節の文字どうししか見ていないので、**pnpm validate まで通すこと**。左右も同じで、符号は図の両側に出る（1 枚に 2 つ並べるなら 260 px は離す）。',
      '**辺にラベルを書くなら、まず direction: down を試す（構成図。ラベルのある **38 枚で測り直した・2026-09-21**）。1 つの節へ線が集まると、right では入らないラベルが出る —— **38 枚を両方で組むと、消えるラベルは right が 17 本、down は 0 本。** down がラベルを増やしたことは 0 回、**減らしたのが 9 枚**（患者の動線・特許の手続・三審制・日本酒の三段仕込み・立体構造を決めるまで・本が読者に届くまで・治験の三つの相・電気の引き込み・軽減税率の判定）。**25 枚で測った前回は 2 枚だったので、down の効きは増えている。** ただし紙は **28/38（74%）** で right のほうが小さいので、ラベルが全部出ているなら right でよい（**前回は 92% だったので、こちらの利点は薄まった**）。審級・組織・系統のように「上下」がある図は down、工程のように「前後」がある図は right** が読みやすい。',
      '**groups を付けると、紙が大きくなる**（構成図。囲みのある見本 21 枚・2026-09-21 に測り直した）。**21 枚すべてで、groups を外すと紙が小さくなった** —— 面積で **32〜94%、中央値 51%**（いちばん縮むのは 11 取材から公開まで、縮まないのは 287 日本酒の三段仕込み）。**交差は 21 枚とも、囲みがあっても 0 だった**ので「囲み＝交差」ではない。戻る線（差し戻し・再申請・分割）の有無と縮み方にも、はっきりした関係は見えない。囲みは**「同時に在るもの」（VPC・階・区域）を言うために付ける**もので、**付けるほど紙は伸びる** —— 投影に載せる図なら、囲みを外すか数を減らすこと。',
      '配置図では部屋や棚が接しているのが普通で、隙間を空けない。壁は隣どうしで共有する。',
      '**注記を何行も並べるなら align: left を書く。** 文字は既定で箱の中央へ置かれるので、行の長さが違うと行頭が揃わず、箇条書きが階段状になる（実物を見るまで気づかない。数の検査は「読めるか」しか見ていない）。**箱の幅を文字に合わせて揃えようとしない** —— 幅の見積もりは行ごとに ±20px ずれる。',
      '**表の欄は、値が入る幅にする。** 幅のある箱で名前が入りきらないと、文字が欄の外へ出て行が空に見える（zumen_inspect の adriftNames と validate の name-adrift が知らせる）。',
      '**中に箱を入れる器には、名前を真ん中に書かない。** 器の名前は中央へ置かれるので、中の箱の名前に乗る（Header の上に Global Navigation が重なる、区画の名前にトラップが乗る）。器は label を空にして、名前だけの節（marker: none）を端へ置くこと。zumen_inspect の overlappingText と validate の text-overlap が、置いてみないと分からないこの重なりを知らせる。',
      '**物どうしを、床の同じ場所に置かない。** 冷蔵ケースと弁当什器、クレーンと車輌通路、消防車と立入禁止区域 —— 入れ子（箱の中に箱）は意図だが、はみ出した重なりはたいてい間違い。zumen_inspect の straddles が知らせる。わざと重ねる図（伏図の柱とスラブ、断面の水抜管、盤の上の石）もあるので、合否ではなく観測値。',
      'type を増やさない。業界の専門性は形ではなく符号（tag）で表されている。柱は C1 であって円柱の絵ではない。',
      '横一列に伸びすぎたら wrap: true を書く。文字を大きくして直そうとしない（図が伸びて比がさらに下がる）。',
      '届く範囲は radius（範囲の円）で書く。クレーンの作業半径・消火器の警戒区域・影の離隔。物の形ではなく注記なので、type は増やさない。',
      '縦に長い箱へ日本語を入れるなら write: down（字を 1 つずつ積む。ラテン文字だけは寝る）。路線の駅名一覧のように、駅の間隔を詰めたまま名前を並べたいときに使う。回す（along）のとは別物で、実物の路線図は積んである。',
      '**枠の線種は nodes[].line で書く**（solid / dashed / dotted / chain）。敷地境界線は一点鎖線、仕上がりの内側の安全領域や想定線は破線、点字の「出ていない点」は点線の丸 —— 実物の図面は線種で意味を分けている。**枠の太さを変える語は無い** —— weight / curve / ends / via / close は辺（edges）のもので、節に書いても黙って落ちる（validate の node-edge-key-ignored が知らせる）。逆に at / size / marker / tag は節のもので、辺に書いても落ちる。',
      '配置図で丸い印を打つなら marker: circle（乗換駅などは double）。路線図の駅・経穴・計器はこれ。marker の値は形の名前だけで、消火器のような意味の語は無い（type も増やさない）。名前は印の外へ出るが、丸に入る短い文字（番号）は中に書く。',
      'UML のクラス図は ends と line で書く。汎化は実線＋triangle、実現は破線＋triangle、集約は diamond、コンポジションは solid-diamond、依存は破線＋arrow。端の記号が同じでも線種で意味が変わる（汎化と実現は線種でしか区別できない）。**属性と操作は描かない** —— コードに書いてあるものを図へ写すと、コードが変わった瞬間に図が嘘になる。',
      'ER 図の多重度は文字で書かず ends で書く（1 は bar、多は crow、0 以上は dot-crow）。データベースをやる人は端の形で読む。文字で書くと辺が増えるほど置き場が無くなって消える。ends の値は形の名前だけで、one-to-many のような意味の語は無い。',
      '電子回路図は symbol で描く（抵抗は resistor、コンデンサは capacitor）。記号は IEC／JIS の形で、抵抗は長方形。ジグザグの ANSI 形は描かない。**枠は描かず記号だけ**が出て、部品名と値は記号の脇に出る。配線は自動で直角に曲がり、部品の足へ繋がる。**トランジスタとオペアンプは足に名前が要るので、まだ描けない。** 自動火災報知設備の平面図は JIS C 0303 の機器の記号で描く（差動式 rate-of-rise-detector・定温式 fixed-temperature-detector・定温式の防水型 waterproof-fixed-temperature-detector・煙 smoke-detector・受信機 fire-alarm-panel・発信機 manual-call-point・ベル alarm-bell・表示灯 indicator-lamp）。機器の記号は足が無く、配線は四辺の真ん中のうち近いところへつながる。',
      '材料と区域は hatch で描き分ける。solid はアスコン・コンクリート、dots は砕石・砂、lines は地盤・既存部分、cross は撤去や立入禁止の区域。rows・columns はフローリング（横張り・縦張り）、grid は水まわりのタイル —— 床に 45 度の斜線を使うと地盤・撤去と読み違える。断面図と区域図は、模様が無いと専門の図に見えない（縮小すると文字は消えるが模様は残る）。値は模様の名前だけで、アスコンのような材料の語は無い。',
      '一度付けた id は、意味が変わらないのに書き換えない。人の手直しが id に紐づいている。',
      'nodes の並び順には意味がある。人が読む順序なので、理由なく並べ替えない。',
      '知らないキーは捨てずに保つ。',
      '桁を揃える空白を入れない。流れ形式の並び（[{ ... }, { ... }]）も書かない。読んで書き戻すと詰められ、人が触っていない行に差分が出る（validate が round-trip-changed で落とす）。',
      '色コードを書かない。体裁は appearances の語で書く。',
      '**その図面が実在するかを、描く前に調べること。** 「○○らしい絵」を記憶から描かない —— 歯科なら歯のイラストではなく歯式と歯周チャート、釣りなら魚の絵ではなく仕掛け図、舞台なら舞台の絵ではなく照明仕込図。実物が何を載せているか（誰が・何の作業に使い・何が節で・何が線で・座標と寸法に意味があるか・業界固有の記号があるか）まで調べてから描くこと。日本語だけでなく英語の専門語でも探すこと。**調べずに描いた図は、その業界の人が見た瞬間に分かる。**',
      '**描いたら、絵にして見ること。** 数の検査（zumen_inspect / validate）は「読めるか」しか見ていない —— 名前が扉の弧に乗る、線が設備を横切る、扇の半径が読めない、といったことは**実物を見るまで分からない**。svg を書き出して開くか、png（Chrome があれば画像で返る）で見ること。**1 枚も見ずに完成と言わないこと。**',
      '**色が記法そのものである図だけ、palette に色を書く**（路線の色・配管の識別色・工区の色分け）。線に乗せるなら nodes/edges の color、面に敷くなら nodes[].fill。**この 2 つは別物** —— color は枠の線に乗るので、淡い色を書くと壁まで消える。fill は面だけを薄く敷くので、ライトでもダークでも上の文字が読める。どちらも **鍵を図のどこかに文字として出す**こと（凡例に 1 回でよい。色を落とすと読めない図にしない）。',
      '**構成図で「戻る辺」を書くと、並びの順が崩れる。** 機械は上から下へ並べるので、行って戻る閉路があると、あとの節が先に来る（見本 293 では検証が精密化の上に、見本 299 では書店が出版社の上に出た）。**測った** —— **構成図 44 枚のうち閉路があるのは 8 枚**で、そこでは**逆向きに描かれる辺が 31%**、閉路の無い 36 枚では **15%** だった（2026-09-21 に測り直した。母数が 33 → 44 枚に増えても、差は 2 倍のまま）。戻りを描きたいなら、**終端の節にする**（「返品」という節を 1 つ置いて、そこで止める）か、戻る先を節の technology に書く。',
      '**`arrows` は「矢印を出すか」だけでなく、「辺を箱の上に描くか」の切り替えでもある。** `arrows: true` だと辺が箱より上、`false` だと下に敷かれる（`src/render.ts`）。**測った** —— 配置図で `arrows: true` の 201 枚のうち **165 枚（82%）は、既定の矢印を 1 本も出していない**（2026-09-21 に測り直した。見本が 313 → 338 枚に増えて、割合は 68% から上がった）。みんな上下の順のために書いている。記号を線の中まで描き込みたい図（TOPS 図の「中心まで引いた線」、回路の分岐点）では `arrows: true` にして、端は `ends: { from: none, to: none }` で消す。逆に、線を図そのものとして敷きたい図（路線図・型紙・伏図）は `arrows: false`。',
      '**囲み（groups）は、構成図の紙を伸ばす。** **測った** —— groups を持つ構成図 21 枚で、groups を外すだけで**長辺が中央値 1.28 倍（最大 1.54 倍）短くなった**（05 業務の流れ 1621 → 1058px、11 取材から公開まで 1707 → 1116px）。囲みは段を増やすので、**紙が長くて字が読めないときは、まず囲みを疑う。** 囲みの名前を節の名前の中へ入れられるなら（「電気炉」→「電気炉（電炉法）」）、そのほうが短い。**分けて見せること自体が中身の図**（工区・VLAN・部署）では囲みを残す —— 消すかどうかは、囲みが意味を運んでいるかで決める。',
    ],
    noChrome:
      'Chrome が見つからないので、絵にできませんでした。svg で書き出して開くか、CHROME_PATH に Chrome の場所を渡してください（符号化器は同梱しません）。',
    pngMade: '図を png にしました（2 倍の大きさ）。**絵を見てから直すこと。**',
    pngFailed: 'png にできませんでした。svg で書き出して開いてください。',
    pdfMade: 'PDF にしました。paper を書いた図はその紙の大きさ、書いていない図は画面の大きさの 1 ページです。',
    pdfFailed: 'PDF にできませんでした。svg で書き出して、ブラウザから印刷してください。',
    mustEndWith: (suffix: string) =>
      `名前は ${suffix} で終わること（マージドライバが効かなくなる）`,
    alreadyExists: '既にあります。既存の図を変えるなら propose を使ってください',
    notFound: 'ありません。新しく作るなら create を使ってください',
    invalid: '形式に適合していません',
    invalidProposal: '提案が形式に適合していません',
  },

  /** 形式の検証（`src/validate.ts`） */
  timelapse: {
    needTwo: '段が 1 つしかありません。タイムラプスは、図が育つところを見せるものなので、2 段以上要ります。',
    noPaper: '紙の大きさが読めませんでした。',
    stepBroken: (step: number, why: string) =>
      `${step} 段目が読めません（${why}）。黙って飛ばすと、出来上がった動画から段が 1 つ消えたことに誰も気づけないので、ここで止めます。`,
    recipeHead: 'mp4 が要るなら、手元の道具で作れます（zumen は符号化器を同梱しません）。',
    recipeTail: '  H は絵の高さ。webm なら -c:v libvpx-vp9 -crf 36 -b:v 0 に替えてください。',
  },
  validate: {
    notMapping: '文書の最上位が写像になっていません。version: 1 から始まる形にします。',
    versionMissing: 'version がありません。v1 の文書は version: 1 から始めます。',
    versionUnsupported: (found: string) =>
      `version が ${found} になっています。この検証器が読めるのは 1 です。`,
    nodesMissing: 'nodes がありません。要素を 1 つも持たない図は描けません。',
    nodesNotSequence: 'nodes が並びになっていません。- で始まる行を並べます。',
    nodeIdMissing: (position: number) => `nodes の ${position} 番目に id がありません。`,
    nodeIdDuplicated: (id: string, first?: number) =>
      `id "${id}" が 2 か所以上にあります。id は文書の中で一意です。${first === undefined ? '' : `**先に出てきたのは ${first} 行目**です —— どちらかの名前を変えてください。`}`,
    edgeEndpointUnknown: (edge: string, id: string) =>
      `エッジ ${edge} が id "${id}" を指していますが、そのノードがありません。`,
    edgeEndpointMissing: (position: number) =>
      `edges の ${position} 番目に from か to がありません。`,
    nodeGroupUnknown: (nodeId: string, groupId: string) =>
      `ノード "${nodeId}" が group "${groupId}" に属していますが、その囲みがありません。`,
    /** 迷子。**壊れているのではなく、人の手直しの行き先が失われている状態。** */
    pinOrphan: (key: string) =>
      `pins の "${key}" は、どの要素も指していません。手直しの行き先が失われています。`,
    /** 知らない語は捨てずに保つのが v1 の規則（仕様 §4）。**弾かずに知らせるだけ。** */
    appearanceUnknown: (word: string) =>
      `体裁の語 "${word}" は v1 が定めたものではありません。既定の体裁で描きます。`,
    /** §6.1。**読み書きで行が変われば、差分が「人が何を直したか」を映さなくなる。** */
    roundTripChanged: '読んで書き戻すと行が変わります。人が触っていない行に差分が出ます。',

    /**
     * **AI が書く場所の検査**（仕様 §3.1）。どれも `warning`。
     *
     * 読めない文書になるわけではなく、描画側が黙って無視する。
     * **黙って無視されると、書いた側は「効かない」理由が分からない。**
     */
    nodeAtInvalid: (id: string) =>
      `ノード "${id}" の at が { x: 数, y: 数 } になっていません。置き場所は無視されます。`,
    nodeLinkInvalid: (id: string) =>
      `ノード "${id}" の link を描きません。http: ・ https: ・ mailto: か、スキームの無い相対パス（./別の図.zumen.yaml・#見出し）だけを通します（javascript: などは通しません）。`,
    nodeHeightInvalid: (id: string) => `ノード "${id}" の height が正の数ではありません。立体の高さ（px）を書きます。`,
    nodeHeightIgnored: (id: string) =>
      `ノード "${id}" に height がありますが、効いていません。立体になるのは、配置図（kind: placement）で projection を書き、at と size のある節だけです。`,
    nodeAtIgnored: (id: string) =>
      `ノード "${id}" に at がありますが、構成図では効きません。置き場所は機械が決めます（kind: placement で効きます）。`,
    nodeSizeInvalid: (id: string) =>
      `ノード "${id}" の size が { w: 正の数, h: 正の数 } になっていません。大きさは無視されます。`,
    openingKindUnknown: (id: string, word: string) =>
      `ノード "${id}" の建具 "${word}" は v1 が定めたものではありません（door / double / slide / window / open）。この建具は描かれません。`,
    openingSideUnknown: (id: string, word: string) =>
      `ノード "${id}" の建具が辺 "${word}" に付いています（top / right / bottom / left）。この建具は描かれません。`,
    markupNotList: '`markup`（赤入れ）は一覧（- ink: … ／ - note: …）で書いてください。この赤入れは表示されません。',
    markupKind: (n: string) => `赤入れの ${n} 件目は、手書きの線（ink）でも付箋（note）でもありません。表示されません。`,
    markupInkShort: (n: string) => `赤入れの ${n} 件目の線（ink）は、[x, y] の点が 2 つ以上ありません。表示されません。`,
    markupNoteAt: (n: string) => `赤入れの ${n} 件目の付箋に置き場所（at: { x, y }）がありません。表示されません。`,
    markupColor: (n: string, word: string) => `赤入れの ${n} 件目の色 "${word}" は選べません（red / blue / green / black / orange）。赤で表示します。`,
    markupWidth: (n: string, word: string) => `赤入れの ${n} 件目の太さ "${word}" は選べません（thin / normal / thick）。普通の太さで表示します。`,
    markupOrphaned: (n: string, id: string) => `赤入れの ${n} 件目が結んだ箱 "${id}" が図にありません。行き先の無い赤入れです（消えた箱のことか、確かめてください）。`,
    sourcesNotList: '`sources` は一覧（- { name, url, retrieved, license }）で書いてください。この出典は描かれません。',
    sourceNameMissing: (index: string) => `出典の ${index} 件目に name がありません。名前の無い出典は描かれません。`,
    sourceDateMissing: (name: string) => `出典「${name}」に取得日（retrieved: YYYY-MM-DD）がありません。いつの数かが分からなくなります。`,
    sourceDateFormat: (name: string, text: string) => `出典「${name}」の取得日 "${text}" は YYYY-MM-DD の形ではありません。`,
    watermarkInvalid: '`watermark` は字（`watermark: 見本 SAMPLE`）か `{ text, note }` で書いてください。この透かしは描かれません。',
    basisInvalid: '`basis` は `{ rule: 規則票の id, as_of: YYYY-MM-DD }` で書いてください。この図は描きません。',
    basisKeyUnknown: (key: string) => `\`basis\` に知らない鍵 "${key}" があります（書けるのは rule・as_of・shows・not_applicable だけ）。綴り違いのまま描くと、as_of の無い図として今日の版で描いてしまうので、ここで止めます。`,
    basisRuleMissing: '`basis` に `rule`（規則票の id。例 `jp/koseki/kon-in`）がありません。この図は描きません。',
    basisAsOfFormat: (text: string) => `\`basis.as_of\` の "${text}" は YYYY-MM-DD の日付ではありません。この図は描きません。`,
    basisRuleUnknown: (rule: string, known: string) => `規則票 "${rule}" が rules/ にありません（ある票：${known}）。この図は描きません。`,
    basisNotInForce: (rule: string, asOf: string, versions: string) =>
      `規則票 "${rule}" に、${asOf} に施行されている版がありません（ある版：${versions}）。近い版で代わりに描かず、ここで止めます。as_of を確かめるか、その日の版の票を足してください。`,
    ruleInvalid: (path: string, keys: string) => `規則票 rules/${path} に、欠けた値か読めない値があります（${keys}）。この図は描きません。`,
    ruleKeyMissing: (key: string) => `${key} が無い`,
    /** 並べて言うときの区切り（票の版・欠けた鍵）。 */
    basisListSeparator: '、',
    ruleKeyFormat: (key: string) => `${key} の形が違う`,
    basisStale: (rule: string, date: string) => `規則票 "${rule}" の見直しの期限（review_by: ${date}）が過ぎています。一次資料と照らし直し、checked と review_by を進めてください。書き出した図には「期限切れ」の帯が出ます。`,
    basisSuperseded: (rule: string, date: string) => `規則票 "${rule}" には、${date} 施行の新しい版があります。as_of を新しくして描き直してください。書き出した図には「期限切れ」の帯が出ます。`,
    basisTransitionEnded: (rule: string, date: string) => `規則票 "${rule}" の旧版で描いていますが、経過措置は ${date} に終わっています。書き出した図には「期限切れ」の帯が出ます。`,
    basisRequiresMissing: (key: string, label: string, rule: string) =>
      `明示すべき事項「${label}」（${key}）が図にありません。規則票 "${rule}" が、この図面に載っていなければならないとしている事項です。描いた要素の id を \`basis.shows.${key}\` に書くか、要らない場合は \`basis.not_applicable.${key}\` に理由を書いてください。`,
    basisRequiresDangling: (key: string, label: string, id: string) =>
      `明示すべき事項「${label}」（${key}）を描いた所として \`basis.shows\` が指す "${id}" が、図にありません（節・辺・線・寸法・群の id か、図の鍵 \`$north\`・\`$scale\`・\`$grid\` を書きます）。`,
    basisRequiresWhen: (label: string, applies: string) => `${label}（${applies}）`,
    basisNotApplicableUnconditional: (key: string, label: string) =>
      `明示すべき事項「${label}」（${key}）は、条件の無い（いつでも要る）事項です。\`not_applicable\` で外せるのは、規則票が条件（applies）を書いた事項だけです。`,
    basisShowsKeyUnknown: (key: string, known: string) => `\`basis\` の "${key}" は、規則票に無い事項の鍵です（ある鍵：${known}）。綴りを確かめてください。`,
    inVersionsInvalid: (name: string) =>
      `"${name}" の \`in_versions\` は、規則票の版（\`YYYY-MM-DD\` か \`YYYY-MM\`）を 1 つ以上並べた一覧で書いてください（例 \`in_versions: [ 2025-05-26 ]\`）。`,
    perVersionKeyUnknown: (name: string, version: string, key: string) =>
      `"${name}" の \`per_version.${version}\` の "${key}" は、要素に書いていない鍵です。綴りを確かめてください（上書きできるのは、要素に書いてある鍵だけです）。`,
    perVersionOutsideInVersions: (name: string, version: string) =>
      `"${name}" の \`per_version\` に版 "${version}" がありますが、\`in_versions\` にその版が無いので、その版では要素を描かず、上書きは効きません。`,
    perVersionPinned: (name: string, version: string, key: string) => {
      const what = key === 'position' || key === 'points' ? '位置' : key === 'size' ? '大きさ' : key === 'label' ? '字' : '体裁';
      return `"${name}" は人が${what}を直しています（pins.${key}）が、\`per_version.${version}\` も${what}を上書きしています。人の手直しはどの版でも勝つので、版 "${version}" では上書きした${what}になりません。`;
    },
    inVersionCopy: (version: string, message: string) => `（版 ${version} の写しで）${message}`,
    perVersionInvalid: (name: string) =>
      `"${name}" の \`per_version\` は、\`{ 規則票の版: { 上書きする鍵: 値 } }\` の写像で書いてください（例 \`per_version: { 2025-05-26: { at: { x: 0, y: 40 } } }\`）。`,
    perVersionReference: (name: string, version: string, key: string) =>
      `"${name}" の \`per_version.${version}\` が "${key}" を上書きしています。ほかの要素を指す鍵（from ・ to ・ group）は、版で替えられません（描かない要素を決めたあとで指す先が変わり、辺の手直しの鍵 <from>><to> もその版で効かなくなります）。指す先が版で違うなら、in_versions で要素を分けてください。`,
    perVersionFixed: (name: string, version: string, key: string) =>
      `"${name}" の \`per_version.${version}\` が "${key}" を上書きしています。id ・ in_versions ・ per_version は版で替えられません。`,
    perVersionDuplicate: (name: string, version: string) =>
      `"${name}" の \`per_version\` に、前後の空白を削ると同じ版 "${version}" になる鍵が 2 つあります。どちらが効くか決まらないので、1 つにしてください。`,
    inVersionsOutsideGroup: (name: string, version: string, group: string) =>
      `節 "${name}" は版 "${version}" で描くと書いてありますが、入っている群 "${group}" はその版で描きません。群を描かない版では、中の節も描きません。`,
    inVersionsWithoutBasis: (name: string, key: string) =>
      `"${name}" に \`${key}\` がありますが、この図には \`basis\` がありません。版を選ぶ規則票が無いので、鍵は効かず、どの日付でも描きます。`,
    inVersionsUnknown: (name: string, key: string, version: string, rule: string, known: string) =>
      `"${name}" の \`${key}\` の "${version}" は、規則票 "${rule}" に無い版です（ある版：${known}）。このままだと、その版を選んでも効きません。`,
    basisShowsConflict: (key: string) => `事項 "${key}" に、描いた所（shows）と要らない理由（not_applicable）の両方が書いてあります。どちらか 1 つにしてください（描いた所のほうで照らします）。`,
    basisShowsInvalid: (key: string) =>
      key === '' ? '`basis.shows` は `{ 事項の鍵: 要素の id か、id の一覧 }` で書いてください。' : `\`basis.shows.${key}\` は、要素の id か id の一覧で書いてください。`,
    basisNotApplicableInvalid: (key: string) =>
      key === '' ? '`basis.not_applicable` は `{ 事項の鍵: 要らない理由 }` で書いてください。' : `\`basis.not_applicable.${key}\` に、要らない理由を字で書いてください。`,
    watermarkNoteEdge: '透かしの下の 1 行が、字を下限まで小さくしても、紙の縁から 24px の内側に入りません。1 行が長すぎます —— 票の `title` ・ `edition` ・ `disclaimer` を短くするか、紙を大きくしてください。',
    basisNoteWritten: '`basis` のある図に、透かしの `note` が手で書いてあります。時点の 1 行は規則票から作るので、`note` を消してください（手で書いた日付は、票が改まっても古いまま残ります）。',
    watermarkNoteMissing: '透かしに `note` がありません。いつ時点の様式を写したか、公式ではないことを 1 行で書いてください（`note: 2026-11-10 時点の様式を写したもの。公式の様式ではありません`）。',
    areaSqmMismatch: (id: string, written: string, expected: string) =>
      `ノード "${id}" に ${written}㎡ と書いてありますが、箱の大きさと縮尺から出る値は ${expected}㎡ です。箱の大きさか、書いた数を直してください。`,
    areaMatMismatch: (id: string, written: string, most: string) =>
      `ノード "${id}" に ${written}帖 と書いてありますが、箱の大きさと縮尺から出せるのは ${most}帖 までです（1 帖 1.62㎡ 以上で、小数 1 桁を切り捨て）。`,
    openingSwingUnknown: (id: string, word: string) =>
      `ノード "${id}" の建具の開く向きが "${word}" です（in / out）。内開き（in）として描きます。`,
    openingHingeUnknown: (id: string, word: string) =>
      `ノード "${id}" の建具の蝶番の側が "${word}" です（start / end）。辺の始まり（start）として描きます。`,
    openingIgnored: (id: string) =>
      `ノード "${id}" に openings がありますが、構成図では描かれません（kind: placement で描かれます）。`,
    kindUnknown: (word: string) =>
      `kind が "${word}" になっています（structure / placement / construction）。構成図として描きます。`,
    directionUnknown: (word: string) =>
      `direction が "${word}" になっています（right / down）。既定の横で描きます。`,
    wrapNotBoolean: (found: string) =>
      `wrap が ${found} になっています。折り返すのは true と書いたときだけです。`,
    arrowsNotBoolean: (found: string) =>
      `arrows が ${found} になっています。矢印を消すのは false と書いたときだけです（"false" のように引用符で囲むと矢印が出ます）。`,
    projectionUnknown: (word: string) =>
      `projection が "${word}" になっています（isometric / dimetric / cabinet / cavalier）。投影せずに平面で描きます。`,
    gridAxisInvalid: (position: number) =>
      `通り芯の ${position} 番目が { id: 符号, at: 数 } になっていません。この芯は描かれません。`,
    gridIgnored:
      'grid（通り芯）がありますが、構成図では描かれません（kind: placement で描かれます）。',
    gridMarkUnknown: (position: number, word: string) =>
      `通り芯の ${position} 番目の mark が "${word}" になっています（code / level）。丸の符号で描きます。`,
    scaleMissing:
      '通り芯はありますが scale がありません。寸法の数値は出ません（scale: { mm: 20 } で 1px = 20mm）。',
    viewsInvalid: 'views が一覧になっていません。1 枚に複数の図を置くには - id: … を並べます。',
    viewsIgnored:
      'views（1 枚に複数の図）がありますが、構成図では描かれません（kind: placement で描かれます）。',
    viewIdMissing: (position: number) =>
      `views の ${position} 番目に id がありません。この図は描かれません。`,
    viewIdDuplicate: (id: string) =>
      `views に同じ id が 2 つあります（"${id}"）。どちらの寸法かが読めません。`,
    viewFrameMissing: (id: string) =>
      `views の "${id}" に at と size がありません（at: { x, y } / size: { w, h }）。どこへ描くか決められないので、この図は描かれません。`,
    viewsNoGrid:
      'views はありますが、どの図にも grid がありません。名前は出ますが、**寸法も通り芯も描かれません** —— 出したいなら、その図の grid を書いてください。ただし**縮尺を図ごとに変えているなら、それだけで意味があります**（views[].scale は絵に出なくても正本に残り、読む側と別の実装へ「この範囲は 1px が何 mm か」を伝えます）。',
    pinPositionInConstruction: (id: string) =>
      `この図では位置を直せません（"${id}" の pins.position）。位置は作図の手順が決めています。**直すのは let の定数です**（R など）。定数を 1 つ直すと、図全体が比を保ったまま動きます。`,
    constructionNothingDrawn:
      '描くものがありません。arcs を書くか、circles に draw: true を付けてください（点と円は決まっていても、描く指定が無ければ絵に出ません）。',
    numberTextChanged: (id: string, key: string, written: string, got: string) =>
      `"${id}" の ${key} に ${written} と書いてありますが、**数として読まれて ${got} になります**（絵には ${got} と出ます）。書いたとおりに出すには "${written}" と引用符で囲んでください。`,
    idSharedWithGroup: (id: string) =>
      `"${id}" を囲みと節の両方で使っています。**囲みが二重に描かれ、名前が同じ場所に 2 回出ます**（重なるので目で見ても分かりません）。どちらかの id を変えてください。`,
    scaleInvalid: (found: string) =>
      `scale.mm が ${found} になっています。正の数を書きます（1px が何 mm か）。インチで描くなら scale.in を書きます。寸法の数値は出ません。`,
    scaleTwoUnits:
      'scale に mm と in の両方が書いてあります。mm のほうを採ります（寸法はミリで出ます）。フィートとインチで書きたいなら mm を消してください。',
    northUnknown: (word: string) =>
      `north が "${word}" になっています（up / right / down / left）。方位記号は描かれません。`,
    paperSizeInvalid: `paper の大きさが読めません（A3 / A4 / A5 / B4 / B5 / Letter / Legal / Tabloid / Hagaki / Naga3）。紙を決めずに、px の大きさで出ます。`,
    paperOrientInvalid: 'paper.orient は portrait（縦）か landscape（横）です。縦で出ます。',
    paperMarginInvalid: 'paper.margin は 0 以上の数（mm）です。既定の 10 mm で出ます。',
    wallInvalid: (found: string) =>
      `wall.mm が ${found} になっています。正の数を書きます（壁の厚み・mm）。壁の太さは変わりません。`,
    wallNeedsScale:
      'wall（壁の厚み）はありますが scale がありません。mm を px にできないので、壁の太さは変わりません。',
    radiusInvalid: (id: string) =>
      `ノード "${id}" の radius が正の数になっていません。範囲の円は描かれません。`,
    /**
     * **角の丸みのつもりで書いた radius**（2026-09-20）。
     *
     * `radius` は**範囲の円**（作業半径・警戒区域）。CSS の `border-radius` と同じ名前なので、
     * **角を丸くするつもりで小さい値を書くと、節の中に点線の丸が出る。**
     * 手元の 24 節に、節より小さい円は 1 つも無かった。
     */
    radiusTooSmall: (id: string, drawn: string, size: string) =>
      `ノード "${id}" の radius が ${drawn} で、節そのもの（${size}px）より小さい円になります。radius は**範囲の円**（作業半径・警戒区域）で、**角の丸みではありません** —— 角を丸くする書き方はありません。範囲を示したいなら節より大きい値を、そうでなければ radius を外してください。`,
    radiusIgnored: (id: string) =>
      `ノード "${id}" に radius がありますが、構成図では描かれません（kind: placement で描かれます）。`,
    facingIgnored: (id: string) =>
      `ノード "${id}" に facing / view がありますが、構成図では描かれません（kind: placement で描かれます）。`,
    facingInvalid: (id: string, found: string) =>
      `ノード "${id}" の facing（${found}）が読めません。角度（0 が右・時計回り）、up / right / down / left、ほかの節の id のどれかを書きます。向きは描かれません。`,
    viewInvalid: (id: string) =>
      `ノード "${id}" の view が読めません。扇の半径（px）の数か、{ angle: <度・0〜360>, range: <px> } を書きます。扇は描かれません。`,
    viewNeedsFacing: (id: string) =>
      `ノード "${id}" に view（撮る範囲の扇）がありますが、facing（向き）がありません。どちらへ開く扇か決まらないので、描かれません。`,
    viewWithinUnknown: (id: string, within: string) =>
      `ノード "${id}" の view.within（${within}）という節がありません。扇は壁で切らずに描かれます。`,
    /**
     * **使える形を、全部出す**（2026-09-20）。
     *
     * この文言は `box / circle / double / none` の 4 つしか出しておらず、
     * **ellipse・diamond・bar は、あることすら言っていなかった** ——
     * `line-unknown` は同じ穴を 2026-09-19 に塞いでいる（`test/line.test.ts`）。
     * 当てずっぽうを繰り返させないために、**受け取った一覧をそのまま出す。**
     */
    markerUnknown: (id: string, word: string, words: string) =>
      `ノード "${id}" の marker が "${word}" になっています（${words}）。矩形で描きます。`,
    markerIgnored: (id: string) =>
      `ノード "${id}" に marker がありますが、構成図では効きません（形は type で決まります）。`,
    curveUnknown: (name: string, word: string) =>
      `エッジ ${name} の curve が "${word}" になっています（none / smooth）。折れ線で描きます。`,
    viaInvalid: (name: string) =>
      `エッジ ${name} の via が点の並びになっていません（- { x: 100, y: 40 }）。通り道は使いません。`,
    viaIgnored: (name: string) =>
      `エッジ ${name} に via がありますが、構成図では効きません（線の通り道は機械が決めます）。`,
    closeNotBoolean: (name: string) =>
      `エッジ ${name} の close が true / false になっていません。輪は閉じません。`,
    closeIgnored: (name: string) =>
      `エッジ ${name} に close がありますが、構成図では効きません（線の通り道は機械が決めます）。`,
    edgeUnderBox: (edge: string, box: string) =>
      `エッジ ${edge} は、箱 "${box}" の塗りに隠れて描かれません（arrows: false のとき、線は箱より先に描きます）。線を箱の上に出すなら arrows: true にしてください。`,
    /**
     * **刻みが 1 回も出そろわない線**（2026-09-20）。
     *
     * `line-unknown` は知らない語を拾うが、**正しい語を書いて、それでも
     * 実線に見える**場合は誰も見ていなかった。中心線も破線も、線種そのものが意味なので、
     * 実線に見えた時点で意味が消える。**書いた人は、出てきた図からは気づけない。**
     */
    lineTooShort: (edge: string, line: string, length: string, need: string) =>
      `エッジ ${edge} の line: ${line} は、描かれる長さが ${length}px しかありません（刻みが 1 周するのに ${need}px 要ります）。実線と見分けがつきません —— 伸ばすか、line: solid にしてください。`,
    /** 箱が離れているときの言い方。 */
    endsApart: '節を離すか、`ends: { to: none }` にしてください。',
    /** **壁を共有する部屋には「離せ」が当たらない**（2026-09-21）。 */
    endsTouching: (apart: string) =>
      `ただし、この 2 つの節は **${apart}px しか離れていません** —— 壁を共有する部屋や、積み重なった段のように、**離すと図が嘘になる置き方**です。その場合は線を諦めて、**記号だけで向きを示す**のが正しい（いまの絵はそうなっています）。気になるなら \`ends: { to: none }\` にしてください。`,
    endsTooLong: (edge: string, length: string, need: string, advice: string) =>
      `エッジ ${edge} は ${length}px しかないのに、端の記号が ${need}px 要ります。記号は線の長さまで縮めて描きますが、**線そのものは見えません** —— ${advice}`,
    alignUnknown: (id: string, word: string) =>
      `ノード "${id}" の align が "${word}" になっています（left / center / right）。中央で描きます。`,
    alignIgnored: (id: string) =>
      `ノード "${id}" に align がありますが、構成図では効きません（箱の大きさを文字から決めているためです）。`,
    writeUnknown: (id: string, word: string) =>
      `ノード "${id}" の write が "${word}" になっています（across / down）。横組みで描きます。`,
    floorUnknown: (id: string, name: string) =>
      `ノード "${id}" の floor が "${name}" ですが、floors の一覧にありません。階の枠は描かれません。`,
    floorsMissing: (id: string) =>
      `ノード "${id}" に floor がありますが、floors の一覧がありません（floors に下から順に並べてください）。`,
    verticalUnknown: (name: string, word: string) =>
      `エッジ ${name} の vertical が "${word}" になっています（stair / escalator / elevator）。縦動線として扱いません。`,
    verticalSameFloor: (name: string) =>
      `エッジ ${name} に vertical がありますが、両端が同じ階です。階をまたがないものは縦動線ではありません。`,
    appearanceInNodes: (id: string) =>
      `ノード "${id}" に appearance がありますが、体裁は人が pins に書くものです（nodes では効きません）。`,
    writeIgnored: (id: string) =>
      `ノード "${id}" に write がありますが、構成図では効きません（箱の大きさを文字から決めているためです）。`,
    styleUnknown: (id: string, name: string) =>
      `ノード "${id}" の style が "${name}" になっていますが、styles にその名前がありません。見せ方なしで描きます。`,
    styleKeyUnknown: (name: string, key: string) =>
      `styles.${name} に "${key}" があります。見せ方の表に書けるのは fill（面）・color（線）・hatch（模様）だけです（置き場所や大きさは部屋に書く）。`,
    hatchUnknown: (id: string, word: string) =>
      `ノード "${id}" の hatch が "${word}" になっています（none / solid / dots / lines / cross / rows / columns / grid）。無地で描きます。`,
    symbolUnknown: (id: string, word: string) =>
      `ノード "${id}" の symbol が "${word}" になっています。描ける図記号は SYMBOLS の語だけです（矩形で描きます）。`,
    hatchIgnored: (id: string) =>
      `ノード "${id}" に hatch がありますが、構成図では描かれません（kind: placement で描かれます）。`,
    endsUnknown: (edge: string, word: string) =>
      `エッジ ${edge} の ends が "${word}" になっています（ENDS の語のいずれか）。記号は描かれません。`,
    lineUnknown: (edge: string, word: string) =>
      `エッジ ${edge} の line が "${word}" になっています（solid / dashed / dotted / double / chain）。実線で描きます。**chain は一点鎖線** —— 中心線・対称軸・光軸・基準線・切断線はこれです。`,
    weightUnknown: (edge: string, word: string) =>
      `エッジ ${edge} の weight が "${word}" になっています（thin / normal / thick）。ふつうの太さで描きます。`,
    colorUnknown: (target: string, key: string) =>
      `${target} の color が "${key}" ですが、palette にその鍵がありません。色は付きません。`,
    /**
     * **符号が文字で出ているなら、言うことが変わる**（2026-09-21）。
     *
     * 測ったら `color-faint` は 10 件とも**実物の路線色**（山手線 #9acd32、
     * 阪急 #8b0000、東京メトロ各線）で、**どれも符号が図に文字で出ていた。**
     * 文言自身が逃げ道として「符号を添えてください」と言っているのに、
     * **添えてあっても同じ文で鳴り続けていた。**
     */
    colorFaintCoded:
      'ただし、この符号は図に文字で出ています —— **色が読めなくても区別はつきます。**線の太さだけ確かめてください。',
    colorFaintPlain:
      '実物の色で変えられないなら（路線図の路線色など）、線を太くするか、**色以外の見分け（符号・線種）を必ず添えて**ください。',
    /** **逃げ道を書いたなら、満たしたかどうかも見る**（2026-09-21）。太さは道具が数えられる。 */
    colorFaintThick: ' その色を使っている辺は、いちばん細いところで `weight: thick` です —— **太さのほうは足りています。**',
    colorFaintThin: ' その色を使っている辺は、いちばん細いところが `weight: normal` 以下です —— **太さでは補えていません。**',
    colorFaintNodes: ' その色は**辺ではなく節の枠**に付いています —— 節に `weight` は無いので、太さでは補えません。印（marker）か符号（tag）で分けてください。',
    colorFaint: (key: string, value: string, light: number, dark: number, advice: string) =>
      `palette の "${key}"（${value}）が薄すぎます。地に沈んで線が消えます。**白地で ${light}:1 ／ 暗い地で ${dark}:1**（非文字の下限は 3:1）—— **${light < 3 && dark < 3 ? 'どちらの地でも' : light < 3 ? '白地だけ' : '暗い地だけ'}**足りません。${advice}`,
    labelMarkdown: (id: string) =>
      `"${id || '(id なし)'}" の名前に ** が入っています（節でも、辺のラベルでも、図の名前でも同じ）。**zumen の名前は素のテキスト**で、Markdown ではありません —— ** は強調にならず、**そのまま絵に出ます**。正本のコメントや変更の記録は Markdown なので、そこから持ち込みやすいところです。`,
    colorNotHex: (key: string, value: string) =>
      `palette の "${key}" の色 "${value}" が読めません。**#rrggbb（6 桁）**で書いてください。3 桁（#a33）も色名（red）も受けません —— 貼り先で解釈が割れるためです。この鍵は色が付かないまま残ります。`,
    edgeSelfOpen: (id: string) =>
      `ノード "${id}" から自分自身への辺に via がありません。長さ 0 の線になり、節の真ん中に矢印の粒が出るだけになります。自分自身への辺は、via を並べて close: true にすると閉じた形（視野・範囲・輪郭）が描けます。`,
    edgeFillIgnored: (edge: string) =>
      `エッジ ${edge} に fill がありますが、辺に fill はありません（面の色は nodes[].fill）。**閉じた輪の中を塗るのは hatch で、その色は color** です —— close: true ＋ hatch: solid ＋ color: <palette の鍵> と書いてください。いまは塗られません。`,
    edgeHatchIgnored: (edge: string) =>
      `エッジ ${edge} に hatch がありますが、close: true でないので効きません。閉じていない辺には面が無く、塗りようがありません。`,
    casingUnknown: (edge: string, key: string) =>
      `エッジ ${edge} の casing が "${key}" ですが、palette にその鍵がありません。縁取りは描かれません。地の色の縁なら paper、それ以外は palette の鍵を書いてください。`,
    hatchColorUnknown: (target: string, key: string) =>
      `${target} の hatch_color が "${key}" ですが、palette にその鍵がありません。模様はこれまでどおり枠の色で描きます。地の色なら paper、それ以外は palette の鍵を書いてください。`,
    hatchColorIgnored: (target: string) =>
      `${target} に hatch_color がありますが、hatch が無いので効きません。模様の色は、hatch で描く模様にだけ付きます。`,
    offsetNotNumber: (edge: string, value: string) =>
      `エッジ ${edge} の offset が "${value}" になっています。px の数で書いてください（進む向きの右が正、左が負）。ずらさずに描きます。`,
    pathsNotList: 'paths が一覧になっていません。節に属さない線は - id: … を並べて書きます。',
    pathsIgnored:
      'paths（節に属さない線）がありますが、配置図でしか描かれません（kind: placement で描かれます）。構成図は置き場所を機械が決めるので、座標で書いた線は意味を持ちません。',
    pathIdMissing: (position: number) =>
      `paths の ${position} 番目に id がありません。この線は描かれません。id は人の手直し（pins）の鍵になります。`,
    pathIdDuplicated: (id: string) =>
      `paths に同じ id が 2 つあります（"${id}"）。描くのは先に書いたほうだけです。人の手直し（pins）がどちらの線のものか読めません。`,
    pathIdSharedWithNode: (id: string) =>
      `paths の "${id}" が、節の id と同じです。人の手直し（pins）の鍵が、節と線のどちらを指すか読めません。名前を変えてください。`,
    pathShapeMissing: (id: string) =>
      `paths の "${id}" に points も arc もありません。形が無いので描かれません。点を並べるなら points: [ [ x, y ], … ]、弧なら arc: { center: [ x, y ], r, from, to } です。`,
    pathShapeBoth: (id: string) =>
      `paths の "${id}" に points と arc の両方があります。どちらの形か決められないので描かれません。1 つにしてください。`,
    pathPointsShort: (id: string) =>
      `paths の "${id}" の points が 2 つ未満です。線になりません。`,
    pathPointsInvalid: (id: string) =>
      `paths の "${id}" の points に、点として読めないものがあります。[ x, y ] か { x, y } の並びで書いてください。この線は描かれません。`,
    pathArcInvalid: (id: string) =>
      `paths の "${id}" の arc が読めません。arc: { center: [ x, y ], r: 正の数, from: 度, to: 度 } で書きます（0 度が右、時計回り。from と to は同じにせず、差は 360 度まで）。この線は描かれません。`,
    pathCloseInvalid: (id: string) =>
      `paths の "${id}" の close が読めません。true（閉じる）か false です。sector（扇形。中心へ戻る）は arc にだけ書けます。いまは閉じずに描きます。`,
    pathRibbonInvalid: (id: string, value: string) =>
      `paths の "${id}" の ribbon が "${value}" ですが、帯の幅として読めません。ふつうの線で描きます。幅は px の正の数で書いてください（例：ribbon: 18）。`,
    pathHatchIgnored: (id: string) =>
      `paths の "${id}" に hatch がありますが、閉じていない（close: true でも sector でもない）ので効きません。閉じていない線には面が無く、塗りようがありません。`,
    pathKeyIgnored: (id: string, key: string) =>
      `paths の "${id}" に ${key} がありますが、節に属さない線では効きません。${key === 'via' ? '通る点は points に並べます。' : key === 'from' || key === 'to' ? '端は points の最初と最後の点です。節から節へ引くなら edges に書きます。' : '線に書けるのは line / weight / color / ends / curve / close / hatch / hatch_color / casing / ribbon / label です。'}`,
    pinPointsInvalid: (id: string) =>
      `pins の "${id}" の points が読めません（[ x, y ] か { x, y } を 2 つ以上）。人の点は使わず、正本の形で描きます。`,
    scaleUnitInvalid: (unit: string) =>
      `scale の unit が "${unit}" になっています。書けるのは mm / m / um（μm）です。この単位は使わず、縮尺が単位を決めます。`,
    scaleUnitOnInch: (unit: string) =>
      `scale の unit（"${unit}"）は、ミリの縮尺（scale: { mm: … }）にだけ付きます。インチの縮尺は、いつもフィートとインチで書きます。`,
    dimsNotList: 'dims が一覧になっていません。寸法は - id: … を並べて書きます。',
    dimsIgnored:
      'dims（2 点を指して引く寸法）がありますが、配置図でしか描かれません（kind: placement で描かれます）。構成図は置き場所を機械が決めるので、測る点に意味がありません。',
    dimIdMissing: (position: number) =>
      `dims の ${position} 番目に id がありません。この寸法は描かれません。id は人の手直し（pins）の鍵になります。`,
    dimIdDuplicated: (id: string) =>
      `dims に同じ id が 2 つあります（"${id}"）。描くのは先に書いたほうだけです。`,
    dimIdShared: (id: string) =>
      `dims の "${id}" が、節か paths の id と同じです。人の手直し（pins）の鍵が、どれを指すか読めません。名前を変えてください。`,
    dimEndInvalid: (id: string, key: string) =>
      `dims の "${id}" の ${key} が読めません。点なら [ x, y ]、箱の辺なら { node: <節の id>, side: left | right | top | bottom } です。この寸法は描かれません。`,
    dimNodeUnknown: (id: string, node: string) =>
      `dims の "${id}" が、無い節 "${node}" の辺を指しています。この寸法は描かれません。`,
    dimSideMismatch: (id: string) =>
      `dims の "${id}" は、何を測るか決められません。left / right の辺は横の位置（x）、top / bottom の辺は縦の位置（y）しか持ちません。両端の辺の向きと along を揃えてください。この寸法は描かれません。`,
    dimZeroLength: (id: string) =>
      `dims の "${id}" は、測る長さが 0 です（同じ点か、along の向きに離れていない）。この寸法は描かれません。`,
    dimAlongInvalid: (id: string, word: string) =>
      `dims の "${id}" の along が "${word}" になっています。x（水平の成分）か y（垂直の成分）です。省いたときと同じに測ります。`,
    dimOffsetInvalid: (id: string, word: string) =>
      `dims の "${id}" の offset が "${word}" になっています。px の数で書いてください（測る物の外側から。正は進む向きの右）。0 として描きます。`,
    dimEndsUnknown: (id: string, word: string) =>
      `dims の "${id}" の ends が "${word}" になっています。arrow（矢印。既定）か tick（斜線）です。矢印で描きます。`,
    dimExactInvalid: (id: string, word: string) =>
      `dims の "${id}" の exact が "${word}" になっています。略図なら false と書きます（真偽値）。`,
    dimSketchValue: (id: string) =>
      `dims の "${id}" は exact: false（略図）なのに、機械の数値を出しています（text に {} がある、または text が無い）。略図から測った数値は実寸ではありません。人の数値を text に書いてください。`,
    dimNoScale: (count: number) =>
      `dims が ${count} 本ありますが、scale が無いので数値を出しません（text の文字だけ描きます）。知らない縮尺で数値を書くより、出さないほうがよいためです。scale: { mm: … } を書いてください。`,
    dimTextDiffers: (id: string, text: string, value: string) =>
      `dims の "${id}" の文字「${text}」の数が、図から測った ${value} と 1 % 以上違います。図か数値のどちらかが間違っています。図を直すか、数値を機械に出させる（text に {} を書く）か、略図なら exact: false と書いてください。`,
    dimKeyIgnored: (id: string, key: string) =>
      `dims の "${id}" に ${key} がありますが、寸法では効きません。${key === 'label' ? '文字は text に書きます（{} に機械の数値が入る）。' : key === 'points' || key === 'via' ? '測る点は from と to に書きます。' : '寸法に書けるのは id / from / to / along / offset / text / exact / ends です。'}`,
    pinOffsetInvalid: (id: string) =>
      `pins の "${id}" の offset が px の数になっていません。人の値は使わず、正本の offset で描きます。`,
    partsNotMap: 'parts が写像になっていません。部品は parts: { <名前>: { nodes: …, paths: …, dims: … } } と書きます。',
    placeNotList: 'place が一覧になっていません。置き方は - { part: <部品の名前>, as: <置いたものの名前>, at: { x, y } } を並べて書きます。',
    partsIgnored:
      'parts / place（部品を定義して使い回す）がありますが、配置図でしか展開されません（kind: placement で描かれます）。構成図は置き場所を機械が決めるので、部品の中の座標に意味がありません。',
    partEmpty: (name: string) =>
      `部品 "${name}" に中身がありません（nodes / paths / dims に id のあるものが 1 つも無い）。置いても何も描かれません。`,
    partKeyUnknown: (name: string, key: string) =>
      `部品 "${name}" に ${key} がありますが、部品に書けるのは nodes / paths / dims だけです。${key === 'edges' ? '部品の中の線は paths で書きます（節から節へ引く辺は、置いたあとに edges で L1.body のように書けます）。' : ''}この ${key} は使いません。`,
    partNested: (name: string) =>
      `部品 "${name}" の中に部品を置こうとしています。この版では、部品の中に部品は置けません（展開が 1 段で済むように）。中身を直に書いてください。`,
    partMemberIdInvalid: (name: string, kind: string, position: number, id: string) =>
      `部品 "${name}" の ${kind} の ${position} 番目${id === '' ? 'に id がありません' : `の id "${id}" が使えません（. と > は名前の区切りに使うので、中の名前には使えない）`}。これは置かれません。`,
    partMemberIdDuplicated: (name: string, id: string) =>
      `部品 "${name}" の中に、同じ id が 2 つあります（"${id}"）。nodes / paths / dims をまたいで 1 つの名前です。置くのは先に書いたほうだけです。`,
    placeNth: (position: number) => `place の ${position} 番目`,
    placeKeyUnknown: (label: string, key: string) =>
      `${label.startsWith('place') ? label : `置いたもの "${label}"`} に ${key} がありますが、置き方に書けるのは part / as / at / set / grid / rotate だけです。${key === 'size' ? '大きさは部品の中で決めます。' : ''}この ${key} は使いません。`,
    placePartUnknown: (label: string, part: string) =>
      `${label.startsWith('place') ? label : `置いたもの "${label}"`} の部品${part === '' ? 'が書かれていません' : ` "${part}" が parts にありません`}。これは置かれません。`,
    placeAsInvalid: (position: number, as: string) =>
      `place の ${position} 番目${as === '' ? 'に as（置いたものの名前）がありません' : `の as "${as}" が使えません（. と > は名前の区切りに使う）`}。中の名前（<as>.<id>）が作れないので、これは置かれません。`,
    placeAsDuplicated: (as: string) =>
      `place に同じ as が 2 つあります（"${as}"）。中の名前が被るので、置くのは先に書いたほうだけです。`,
    placeAtInvalid: (label: string) =>
      `${label.startsWith('place') ? label : `置いたもの "${label}"`} の at が読めません（{ x, y } の数）。どこに置くか決められないので、これは置かれません。`,
    placeGridInvalid: (label: string) =>
      `置いたもの "${label}" の grid が読めません。{ cols: <正の整数>, rows: <正の整数>, step: { x: <px>, y: <px> } } で、マスは 10,000 までです。これは置かれません。`,
    placeRotateInvalid: (label: string, word: string) =>
      `置いたもの "${label}" の rotate が "${word}" になっています。回せるのは 90 / 180 / 270（時計回り）だけです。回さずに置きます。`,
    placeRotatePartial: (label: string, keys: string) =>
      `置いたもの "${label}" を回しましたが、${keys} は向きを持ったまま回りません（建具・立体・画像・図記号、90 度の三角）。形と向きが食い違って見えたら、回した向きの部品を別に作ってください。`,
    placeSetInvalid: (label: string) =>
      `置いたもの "${label}" の set が読めません。set: { <中の id>: { <語>: <値> } } と書きます。`,
    placeSetMemberUnknown: (label: string, id: string) =>
      `置いたもの "${label}" の set が、部品に無い名前 "${id}" を指しています。何も変わりません。`,
    placeSetKeyFixed: (label: string, id: string, key: string) =>
      `置いたもの "${label}" の set で "${id}" の ${key} を変えようとしていますが、形（id / at / size / points / arc / from / to）は部品のものなので、置いたものごとには変えられません。違う形なら、部品を別に作ってください。`,
    placeIdCollision: (id: string) =>
      `展開した名前 "${id}" が、いまある節・paths・dims の id と同じです。人の手直し（pins）の鍵がどちらを指すか読めないので、これは置かれません。名前を変えてください。`,
    pinInstanceKeyIgnored: (key: string, field: string) =>
      `pins の "${key}" は置いたもの全体の手直しで、効くのは position（全体を動かす）だけです。${field} は使いません。中の 1 つを直すなら pins の "${key}.<中の id>" に書きます。`,
    nameCrowded: (id: string) =>
      `ノード "${id}" の名前は箱に入りきらず、外へ出した先も空いていません（**他の要素に重なる**か、**紙の縁で切れます**）。箱を大きくするか、名前を **\`\\n\`** で折り返すか、文字を短くしてください（消してはいません —— 名前が消えるのは、重なるより悪いためです）。`,
    /**
     * **注記には、表の話をしない**（2026-09-21）。
     *
     * 「表の欄なら、値が欄から離れて行が空に見えます」は枠のある箱の話で、
     * **`marker: none` の注記には当たらない** —— そちらは**まわりの図に重なる。**
     * この夜だけで 10 回以上この指摘を受け、そのたびに表ではなく注記だった。
     */
    /** `nameAdrift` に渡す語。**枠のある箱と、注記で言うことが違う。** */
    adriftCell: '表の欄なら、値が欄から離れて行が空に見えます。',
    adriftNote: '注記なので、はみ出した分はまわりの図に重なります。',
    /**
     * **足りない px が負になっていた**（2026-09-21）。
     *
     * 幅は足りているのに外へ出ることがある（行が増えて**高さ**が足りないとき）。
     * そのとき「**-88px 足りません**」と出ていた —— 数として意味がないうえ、
     * **直す場所（幅）を間違って指している。**
     */
    nameAdrift: (id: string, needs: number, has: number, what: string) =>
      needs <= has
        ? `ノード "${id}" は幅のある箱ですが、名前が外へ出ています（名前に ${needs}px 要るところ、箱は ${has}px —— **幅は足りています**）。${what}原因は**高さ**です。行が増えたぶん \`size.h\` を増やすか、行を減らしてください。`
        : `ノード "${id}" は幅のある箱ですが、名前が入りきらず外へ出ています（名前に ${needs}px 要るところ、箱は ${has}px。${needs - has}px 足りません）。${what}箱を広げるか、名前を **\`\\n\`** で折り返すか（いちばん長い行で測ります）、文字を短くしてください。`,
    tagHidden: (id: string) =>
      `ノード "${id}" の tag は、印に入りきらないので描かれません。印を大きくするか、符号を短くしてください（消してはいません。書いたのに出ない状態を知らせています）。`,
    /** 長辺の向き（`tooSmallToPrint` に渡す語）。 */
    alongVertical: '縦',
    alongHorizontal: '横',
    paperOverflow: (paper: string, w: number, h: number, pct: number): string =>
      `この図は ${paper} の余白の内側（${w} × ${h} px）からはみ出すので、**${pct}% に縮めて刷ります。** 画面で見た大きさのまま刷るなら、図をこの枠に収めてください（アプリでは紙の枠が出ます）。`,
    tooSmallOnPaper: (paper: string, mm: number): string =>
      `この図を ${paper} に刷ると、いちばん小さい字が ${mm} mm になります（下限は JIS Z 8313 の 2.5 mm）。**紙に対して図が大きすぎます。** 欄や余白を詰めて図を小さくするか、大きい紙（または向き）にしてください。文字だけを大きくすると図も伸びて、比は変わりません。`,
    tooSmallToPrint: (
      ratio: string,
      floor: string,
      smallest: number,
      longest: number,
      need: number,
      /** 長辺の向きの語（`alongVertical` / `alongHorizontal`）と、その両端にいる要素。 */
      axis: string,
      head: string,
      tail: string,
      /**
       * **いちばん空いている帯**（無ければ 4 つとも空文字）。
       * **どこを詰めればよいか**を名指しする。文字で受けるのは、
       * 文言表の検査が「引数が出力に現れること」を見るため（`test/messages.test.ts`）。
       */
      gapAxis: string,
      gapAt: string,
      gapTo: string,
      gapWide: string,
    ) =>
      `この図は A3 に印刷しても字が読めません（いちばん小さい字 ${smallest}px ÷ 長辺 ${longest}px ＝ ${ratio}。下限は ${floor}）。**あと ${Math.max(1, Math.ceil(longest - need))}px 詰めてください** —— 長辺が ${need}px 以下なら収まります。**長辺は${axis}で、端は "${head}" と "${tail}" です。**この 2 つの間を詰めてください。**文字を大きくしないでください**（図が伸びて比がさらに下がります）。表や注記を詰めるか、図を分けてください。${gapAxis === '' ? '' : `**いちばん空いているのは ${gapAxis} ${gapAt}〜${gapTo} の ${gapWide}px** です —— ここに中身がありません。`}`,
    /**
     * **構成図には、別の言い方が要る**（2026-09-21）。
     *
     * `tooSmallToPrint` は「長辺の端の 2 つの間を詰めてください」と言うが、
     * **構成図では置き場所を機械が決める**ので、詰めようがない。
     * 動かせるのは**節の数と、鎖の深さ**だけ —— そこを名指しする
     * （見本 287 を描くとき、この言い方が無くて 4 回やり直した）。
     */
    tooSmallToPrintStructure: (
      ratio: string,
      floor: string,
      smallest: number,
      longest: number,
      need: number,
      ranks: number,
      perRank: number,
      fits: number,
    ) =>
      `この図は A3 に印刷しても字が読めません（いちばん小さい字 ${smallest}px ÷ 長辺 ${longest}px ＝ ${ratio}。下限は ${floor}）。**構成図では置き場所を機械が決めるので、節を動かしても縮みません。** いま**長辺の向きに ${ranks} 段**並んでいて、1 段およそ ${perRank}px です。長辺が ${need}px 以下なら収まるので、**${fits} 段まで減らしてください** —— 節をまとめるか、図を 2 枚に分けるかのどちらかです。`,
    inkOverlap: (a: string, b: string, x: number, y: number) =>
      `紙の上で ${a} と ${b} の文字が重なって描かれます。名前どうしだけでなく、符号・寸法の数値・通り芯の符号・図の名前も同じ場所を取ります。**横に ${x}px か、縦に ${y}px** ずらせば離れます（どちらへ逃がすかは、図の都合で決めてください）。`,
    lineOverText: (edge: string, box: string, text: string, px: number) =>
      `辺 ${edge} が、枠の無い注記 ${box} の「${text}」を ${px}px ぶん横切っています。**箱の中の字なら枠が「これは中身だ」と言いますが、注記には枠がありません** —— 線は取り消し線にしか見えません。注記をずらすか、線をその手前で止めてください（寸法の数字を自分の寸法線に乗せるのは正しい置き方なので、短い交差は数えていません）。`,
    codeOverBox: (code: string, box: string) =>
      `通り芯 ${code} の符号の丸が、${box} に重なって描かれます。図（views）の芯の丸は図の外側に出るので、そこへ表や注記を置くと乗ります。${box} をずらすか、図を離してください。`,
    textOverlap: (a: string, b: string) =>
      `${a} と ${b} の文字が重なって描かれます。器の名前を器の真ん中に書くと、中の節の名前に乗ります（器の名前は端の欄へ出してください）。`,
    edgeNodeKeyIgnored: (name: string, key: string) =>
      `辺 "${name}" に \`${key}\` を書いていますが、**これは節（nodes）の語**です。辺に書いても黙って落ちます。辺は 2 点を結ぶ線なので、置き場所も大きさも印も持ちません。通り道を曲げたいなら \`via\`、線の見た目なら \`line\` / \`weight\` / \`color\`、端の形なら \`ends\` を使ってください。`,
    nodeEdgeKeyIgnored: (id: string, key: string) =>
      `ノード "${id}" に \`${key}\` を書いていますが、**これは辺（edges）の語**です。節に書いても黙って落ちます。枠の線種なら \`line\`（実線・破線・点線・一点鎖線）、面の模様なら \`hatch\`、線の色なら \`color\` を使ってください。**枠の太さを変える語は、いまはありません** —— 太さで示したいなら、線種を変えるか \`hatch\` で面を示してください。`,
    viewTitleCovered: (view: string, box: string, grow: number) =>
      `図 "${view}" の名前が、"${box}" の上に乗って描かれます。**図の名前は、その図の下辺のすぐ下**に置かれるので、\`size\` に書いた高さより中身が下へ出ていると重なります。**この図の \`size.h\` を ${grow}px 増やすか、中身を上へ詰めてください。**`,
    labelPlaceholder: (who: string, word: string) =>
      `${who} の文字に「${word}」が入っています。**これは図の言葉ではなく、組み立てに失敗した跡**です（引数が足りない・数が数にならなかった）。そのまま絵に描かれ、交差にも文字の重なりにも数えられません —— 絵を見るまで誰も止めません。書いた側を直してください。`,
    labelGluedWord: (id: string, found: string) =>
      `"${id}" の名前に **"${found}"** が入っています —— 日本語の字のすぐ隣に、小文字の英単語がくっついています。下書きの英語を日本語へ直し忘れた形（「前framing」のような、**無い言葉**）か、語の順が入れ替わった形（「160 以上cm」＝「160cm 以上」）です。**そのまま絵に出ます。** 日本語に直すか、あいだに空きを入れてください。単位（mm・cm・kg）や「PoE の」のように空きがある書き方は当たりません。`,
    circleNotSquare: (id: string, marker: string, w: number, h: number, d: number) =>
      `ノード "${id}" は \`marker: ${marker}\`（丸）ですが、\`size\` が ${w}×${h} で正方形ではありません。**丸は短いほうが直径になる**ので、描かれるのは**直径 ${d} の丸**で、長いほうの ${Math.max(w, h)} は消えます。ところが名前の置き場所と重なりの判定は ${w}×${h} のほうを見るので、**丸の横に空きが残ります**。横長・縦長の丸が欲しいなら \`marker: ellipse\`（w と h の両方を使います）、丸でよいなら \`size\` を正方形にしてください。`,
    /**
     * **折り返した名前が、箱からはみ出す**（2026-09-21）。
     *
     * 名前は箱の**上下の真ん中**から積むので、行が増えると上下へはみ出す
     * （`src/render.ts`）。**幅は `name-adrift` が見ていたが、高さは誰も見ていなかった。**
     * 見本 297 を描いていて自分で踏んだ —— 2 行の名前を高さ 18px の箱に入れ、
     * 2 行目が下の図にかぶった。
     */
    /**
     * **細長すぎる構成図**（2026-09-21）。
     *
     * 貼った先で幅に合わせて縮むので、**細長いほど字が小さくなる**（`src/wrap.ts`）。
     * 測ったら、構成図の縦横比の中央値は **2.19**（配置図は 1.27）で、
     * **4 を超えるものが 34 枚中 5 枚**あった。
     *
     * **`wrap: true` は万能ではない。** 見本 301（閉路も groups も無い）は
     * 4.09 : 1 → 1.7 : 1 になって読む順もそのままだったが、
     * 見本 287（groups あり）は折り返すと**三段仕込みの 4 つがばらばらの順**に出た。
     */
    structureWrapOff:
      '`wrap: true` で折り返せますが、**並びの順が崩れることがあります**（戻る辺や groups があるとき）—— 折り返したら必ず絵にして、読む順どおりに出ているか見てください。崩れるなら、節をまとめて段を減らすか、図を分けてください。',
    /** **`wrap: false` と自分で書いてある図には、折り返しを勧めない**（2026-09-21。5 例目）。 */
    structureWrapTried:
      '**正本に `wrap: false` と書いてあります。** 一度試して戻した形かもしれないので、折り返しは勧めません —— 残っているのは、節をまとめて鎖を短くするか、図を 2 枚に分けるかです。',
    /** **逃げ道を書いたなら、逃げ道を満たしたかどうかも見る。** すでに折り返してある図に「折り返せます」と言わない。 */
    structureWrapOn:
      '**すでに `wrap: true` が書いてあります。** 折り返してもこの比なので、残っているのは 2 つだけです —— 節をまとめて鎖を短くするか、図を 2 枚に分けるか。',
    structureTooThin: (ratio: string, width: number, height: number, advice: string) =>
      `この構成図は ${width} × ${height}px で、縦横の比が ${ratio} あります。**貼った先では幅に合わせて縮む**ので、細長いほど字が小さくなります。${advice}`,
    labelTooTallDown: (id: string, chars: number, need: number, has: number) =>
      `ノード "${id}" の名前は縦書きで ${chars} 字ありますが、箱の高さが ${has}px しかありません（${need}px 要ります）。縦書きは箱の上端から 1 字ずつ積むので、**足りない分は下の枠を突き抜けます**。\`size.h\` を ${need}px 以上にするか、字を減らしてください。`,
    labelTooTall: (id: string, lines: number, need: number, has: number) =>
      `ノード "${id}" の名前は ${lines} 行ありますが、箱の高さが ${has}px しかありません（${need}px 要ります）。名前は箱の上下の真ん中から積むので、**足りない分は上下へはみ出して**、まわりの図に重なります。\`size.h\` を ${need}px 以上にするか、行を減らしてください。`,
    hatchTooThin: (id: string, hatch: string, side: number) =>
      `ノード "${id}" に \`hatch: ${hatch}\` を書いていますが、**面の短いほうが ${side}px しかないので、模様は 1 つも描かれません**（無地と見分けがつきません）。点は間隔 9px で置くので半間隔に満たない面には乗らず、斜線・格子は面で切り取られるので細いほど切れ端が短くなります。**線のつもりなら \`hatch\` を外して \`line\` で線種を指定**し、模様で材料を示したいなら**短いほうを 9px 以上**にしてください。`,
    colorWithoutCode: (key: string) =>
      `色 "${key}" を使っていますが、その記号が図のどこにも文字として出ていません。色だけだと、白黒と色覚特性で読めなくなります。どこか 1 か所（凡例でも可）に "${key}" を文字で出してください。`,
  },

  /** Mermaid への書き出し（`src/mermaid.ts`） */
  /** **作図**（`src/construct.ts`）。 */
  construct: {
    exprUnreadable: (text: string) => `式が読めません: ${text}`,
    exprLeftover: (text: string) => `式の後ろに余りがあります: ${text}`,
    parenMissing: '括弧が閉じていません。',
    dividedByZero: '0 で割っています。',
    distanceNeedsTwo: 'distance は 2 つの点を取ります（distance(A, B)）。',
    unknownName: (name: string) =>
      `"${name}" が分かりません。**作図は前から順に評価する**ので、先に決めた名前しか引けません。`,
    unknownPoint: (name: string) => `点 "${name}" がありません。先に points で決めてください。`,
    noMeeting: (a: string, b: string) =>
      `"${a}" と "${b}" は交わりません（離れているか、片方がもう片方の中にあります）。この点は決まりません。`,
    takeMissing: (id: string) =>
      `"${id}" にどちらの交点を採るかがありません（take: upper / lower / left / right / first / second）。**機械に推測させません** —— 次の生成で反対を採ると、図が裏返ります。`,
    takeUnknown: (id: string, word: string) =>
      `"${id}" の take が "${word}" になっています（upper / lower / left / right / first / second）。`,
    unknownCircle: (name: string) => `円 "${name}" がありません。先に circles で決めてください。`,
    unknownShape: (name: string) =>
      `かたまり "${name}" がありません。define で決めるか、after に置いたものの名前（as）を書いてください。`,
    circleNeedsCenter: (id: string) => `円 "${id}" に center がありません。`,
    duplicate: (id: string) => `"${id}" が 2 回出てきます。名前は 1 つの意味しか持てません。`,
    pinPosition: (id: string) =>
      `この図では位置を直せません（"${id}" の pins.position）。位置は手順が決めています。**直すのは let の定数です**（R など）。`,
  },

  mermaid: {
    /**
     * 手直しが落ちることの断り書き。**書き出したものを人が貼る前に読む場所**なので、
     * 落ちた事実と、正本がどちらかを、この 2 行で言い切る。
     */
    lossPlacement:
      'この正本は**配置図**です。どこに何があるかが中身ですが、**Mermaid には位置と大きさの器がありません** —— 以下は位置を失った箱の一覧で、元の図とは別のものです。図として使うなら SVG か draw.io で書き出してください。',
    lossPaths: (count: number) =>
      `節に属さない線（paths）が ${count} 本あります。Mermaid の線は節から節へしか引けないので、**ここには出ていません。**`,
    lossDims: (count: number) =>
      `寸法（dims）が ${count} 本あります。Mermaid の線は節から節へしか引けないので、**ここには出ていません**（数値も）。`,
    geometryDroppedHeading: '【注意】Mermaid には位置・大きさ・線の曲げ方を書く場所が無い。',
    geometryDroppedDetail: '次の手直しは、この書き出しでは失われている。正本は .zumen.yaml の側。',
  },
};

/** 英語。**`ja` と同じ鍵をすべて持つこと**（`test/messages.test.ts` が確認する）。 */
const en: Catalog = {
  embed: {
    renderFailed: (reason: string) => `Could not draw the diagram: ${reason}`,
    untitledDiagram: 'Diagram',
  },
  figure: {
    source: (body: string) => `Source: ${body}`,
    retrieved: (date: string) => ` (retrieved ${date})`,
    basisNote: (asOf: string, title: string, edition: string | null, disclaimer: string | null) =>
      `Copied from ${title}${edition === null ? '' : ` (${edition})`} as of ${asOf}. ${disclaimer ?? 'Not the official form'}`,
    basisStamp: (rule: string, version: string, checked: string, exported: string, bases: readonly { rule: string; version: string }[] = []) =>
      `Drawn under rule ${rule}, version ${version} (checked ${checked})${bases.map((b) => `, stacked on ${b.rule}, version ${b.version}`).join('')}; exported ${exported}`,
    ruleInJurisdiction: (rule: string, where: string) => `${rule} (${where})`,
    jurisdictionFederal: (country: string) => `${country} federal`,
    jurisdictionState: (region: string) => `${region} state`,
    jurisdictionPrefecture: (region: string) => `${region} prefecture`,
    jurisdictionMunicipal: (region: string, locality: string) => `${locality}, ${region}, municipal`,
    basisStale: (date: string, rule: string) => `EXPIRED: drawn under a rule (${rule}) whose review date passed on ${date}. Check it against the primary sources before use`,
    basisSuperseded: (date: string, rule: string) => `EXPIRED: the rule (${rule}) has a newer version in force from ${date}. Redraw under the new version before use`,
    basisTransitionEnded: (date: string, rule: string) => `EXPIRED: drawn under an old version of the rule (${rule}) whose transition period ended on ${date}`,
  },
  compare: {
    title: 'Before and after',
    before: 'Before',
    after: 'After',
    added: 'new',
    removed: 'gone',
    human: 'you',
  },
  format: {
    atLine: (line: number, reason: string) => `line ${line}: ${reason}`,
  },
  app: {
    review: 'Reviewed?',
    reviewed: 'Reviewed',
    reviewStale: 'Review again',
    reviewHint: 'Mark that you have looked at this diagram. Only a person can press this.',
    reviewAgain: 'The diagram changed meaning after it was reviewed. Please look again.',
    open: 'Open',
    save: 'Save',
    readProposal: 'Load proposal',
    openSample: 'Open the bundled example',
    emptyHint: 'Open a diagram. You can also drop one here.',
    unreadable: 'This diagram cannot be read.',
    atLine: (line: number) => `line ${line}: `,
    resetView: 'Back to 100% (0)',
    zoomOut: 'Zoom out (−)',
    zoomIn: 'Zoom in (+)',
    fit: 'Fit',
    fitHint: 'Size it so the whole diagram is visible (F)',

    liveOn: 'Connected to the agent',
    liveOff: 'Not connected to an agent',
    liveConnecting: 'Looking for an agent…',
    liveOnHint: 'Proposals from the agent appear on this screen. Whether they go in is your call.',
    liveOffHint: 'The MCP server (pnpm mcp) is not running. Start it to adjust the diagram by talking.',
    liveFrom: 'From the agent',

    conflictsHeading: 'Conflicts',
    paperFrame: (size: string, orient: string, margin: number) => `${size} ${orient}, ${margin} mm margin (inside the dotted line is printable)`,
    portrait: 'portrait',
    landscape: 'landscape',
    paperOverflow: (pct: number) => `Overflows, so it prints at ${pct}%`,
    printPreview: 'Print preview',
    printPreviewHint: 'See the one sheet that will print (only when the source names a paper)',
    print: 'Print',
    close: 'Close',
    noConflicts: 'No disagreements.',
    takeMine: 'Keep mine',
    takeProposal: 'Take the proposal',
    takeProposalAnyway: 'Take the proposal after all',
    conflictRemoved: 'The proposal drops it. A person placed it, so it was kept.',
    conflictSuppressed: (x: number, y: number) =>
      `The proposal says (${x}, ${y}). You chose your own placement, so this is not asked again.`,
    conflictPosition: (humanX: number, humanY: number, aiX: number, aiY: number) =>
      `yours (${humanX}, ${humanY}) / proposal (${aiX}, ${aiY})`,
    conflictValue: (human: string, ai: string) => `yours ${human} / proposal ${ai}`,
    conflictValueSuppressed: (ai: string) => `The proposal says ${ai}. You chose your own value, so this is not asked again.`,
    conflictKind: (human: string, ai: string) =>
      `The diagram kind differs (yours ${human} / proposal ${ai}). Changing it changes how coordinates and hand edits are read, so it was not applied.`,

    diffHeading: 'Look before applying',
    noChange: 'Nothing changes.',
    notApplied: (count: number) =>
      `${count} are not applied. They disagree with a hand edit, so you choose afterwards.`,
    apply: 'Apply to the source of truth',
    agentName: 'Agent',
    agentNotFound: (target: string) => `"${target}" is not on screen.`,
    agentHumanOnly: (target: string) => `"${target}" is for the person to press. The agent does not press it.`,
    agentNotField: (target: string) => `"${target}" is not a field you can type into.`,
    agentClose: 'Close',
    discard: 'Cancel',

    measureHeading: 'How much is still automatic',
    autonomy: 'Autonomy',
    layoutAutonomy: 'Layout autonomy',
    measureNote: (placed: number, elements: number) =>
      `${placed} of ${elements} elements were moved by hand. If you are re-arranging, this is a drawing tool again.`,

    warningsHeading: 'Worth a look',

    collisionsHeading: 'Still overlapping',
    collision: (a: string, b: string) =>
      `"${a}" and "${b}" are both placed by hand and overlap. Nothing was moved.`,

    canvasLabel: 'Diagram',
    statusHuman: (count: number) => `Set by a person ${count}`,
    statusAuto: (count: number) => `Placed by AI ${count}`,
    statusSelected: (what: string) => `Selected ${what}`,
    pendingBanner: 'The diagram has not changed yet. Check the diff on the right, then press "Apply to the source of truth".',
    pendingConflicts: (count: number) => `${count} conflict(s)`,
    pendingConflictsNote: 'Applying keeps what the person set. You can take the proposal instead after applying.',
    humanSide: 'Person',
    proposalSide: 'Proposal',
    reviewNone: 'Nobody has looked at this yet',
    reviewNoneHint: 'Press "Reviewed?" at the top right once you have. Only a person can.',
    reviewDoneHint: 'The meaning has not changed since then.',
    reviewStaleTitle: 'Changed since it was reviewed',
    autonomyMark: ' The tick marks 90%.',
    keysLabel: 'Keys',
    keyReset: '100%',
    keyZoom: 'Zoom',
    markup: 'Markup',
    markupHint: 'Write notes for people with a pen and sticky notes. They do not change the diagram (nor the export), but stay in the source',
    markupPen: 'Pen',
    markupNote: 'Note',
    markupErase: 'Erase',
    markupColor: 'Colour',
    markupWidth: 'Width',
    markupRed: 'Red',
    markupBlue: 'Blue',
    markupGreen: 'Green',
    markupBlack: 'Black',
    markupOrange: 'Orange',
    markupThin: 'Thin',
    markupNormal: 'Normal',
    markupThick: 'Thick',
    markupShow: 'Show markup',
    markupNotePlaceholder: 'What to tell (Enter to stick)',
    undo: 'Undo',
    redo: 'Redo',
    saving: 'Saving…',
    saved: 'Saved',
    unsaved: 'Not saved',
    autosaveOff: 'No destination yet, so nothing is saved automatically',
    fileKind: 'zumen diagram',
    mountTargetMissing: 'There is no #app to mount into.',
  },

  cli: {
    usage: 'Usage: pnpm validate <diagram file> ...',
    usageMergeDriver: 'Usage: merge-driver <base> <ours> <theirs>',
    usageDrawio: 'Usage: pnpm drawio <diagram file> [output path]',
    usageMeasure: 'Usage: pnpm measure <diagram file> ...',
    usageInspect: 'Usage: pnpm inspect <diagram file> ... [--tally] (--tally counts them up instead)',
    usageSvg: 'Usage: pnpm svg <diagram file> [output path] [--dark] [--vivid] [--embed-font]',
    usagePdf: 'Usage: pnpm pdf <diagram file> [output path] [--vivid]   # a printable PDF (real paper size when the source names a paper)',
    usageTimelapse:
      'Usage: pnpm timelapse <step files…> [--out dir] [--hold seconds per step] (two or more steps)',
    timelapseWrote: (steps: number, seconds: number, path: string) =>
      `Wrote a ${seconds}s timelapse of ${steps} steps to ${path} (numbered SVGs are beside it).`,
    usageMermaid: 'Usage: pnpm mermaid <diagram file> [output path]',
    usageEr: 'Usage: pnpm er <foreign keys.json> [table columns.json …] [--out output path]   # build an ER diagram source from foreign-key and table-column JSON',
    erWritten: (target: string, tables: number, lines: number) =>
      `Wrote an ER diagram source to ${target} (${tables} tables, ${lines} foreign keys). Layout is automatic; moves you make are kept in pins.`,
    erNotJson: (path: string, reason: string) => `Cannot read ${path} as JSON: ${reason}`,
    erTitle: (name: string) => `${name}: tables and foreign keys (ER, crow's foot)`,
    usageTimeline: 'Usage: pnpm timeline <track.tsv> … [--level values.tsv] [--title title] [--out output path]   # build a time-strip diagram from a table of name, seconds and kind',
    timelineWritten: (target: string, tracks: number, segments: number) =>
      `Wrote a time-strip diagram source to ${target} (${tracks} tracks, ${segments} segments). Moves you make are kept in pins.`,
    timelineEmpty: (path: string) => `${path} has no row with readable seconds (columns: name, seconds, kind; a header row picks them by name).`,
    timelineScale: (px: number) => `Time runs left to right (1 s = ${px} px); each box is as wide as its duration`,
    usageCompare: 'Usage: pnpm compare <before> <after> [output.svg] [--dark]',
    compared: (target: string, added: number, removed: number, kept: number) =>
      `Wrote ${target} (${added} nodes added, ${removed} removed, ${kept} human placements kept).`,
    usageEmbed: 'Usage: pnpm embed <markdown file> [output path]',
    usageMerge: 'Usage: pnpm merge <source of truth> <proposal>',
    embedNoBlocks: (path: string) => `${path} has no zumen blocks.`,
    mergedConflicts: (count: number) => `${count} place(s) where the proposal disagrees with a hand edit. Not applied.`,
    conflictLine: (elementId: string, detail: string) => `  ${elementId}: ${detail}`,
    conflictRemoved: 'The proposal drops it, but a person placed it, so it was kept.',
    conflictPosition: (human: string, ai: string) => `hand edit ${human} / proposal ${ai}`,
    conflictSuppressed: (ai: string) => `proposal ${ai}. The person chose their own placement, so this is not asked again.`,
    conflictKind: (human: string, ai: string) => `The diagram kind differs (yours ${human} / proposal ${ai}). Not applied.`,
    mergedClean2: 'No disagreements.',
    inspected: (path: string) => `${path}`,
    inspectCounts: (nodes: number, edges: number, kind: string) => `  ${nodes} nodes / ${edges} edges / ${kind}`,
    inspectRanks: (ranks: number) => `  ${ranks} ranks deep (about 145px each)`,
    inspectPlan: 'placement (you write the positions)',
    inspectStructure: 'structure (the machine lays it out)',
    inspectConstruction: 'construction (solved from the steps; no coordinates in the source)',
    inspectClean: '  0 crossings / 0 straddles / 0 text overlaps / 0 buried edges / every name and tag is drawn',
    inspectCrossings: (count: number, groups: number, pairs: string) =>
      `  **${count} crossings** (${groups} pairs; two lines that cross more than once count as one pair)\n    ${pairs}`,
    straddleBy: (a: string, b: string, x: string, y: string) => `${a}<->${b} (overlap ${x}px wide, ${y}px tall)`,
    inspectWarnings: (count: string, codes: string) =>
      `  **${count} warning(s)** (${codes}; run \`pnpm validate\` to see them)`,
    andMore: (rest: string) => `and ${rest} more`,
    straddleAllSame: (x: string, y: string) => `all of them ${x}px across / ${y}px down`,
    inspectStraddles: (count: number, pairs: string) => `  **${count} straddles** (${pairs})`,
    inspectOverlaps: (count: number, pairs: string) => `  **${count} text overlaps** (${pairs})`,
    roomAccessWhy: (why: 'toilet' | 'bath' | 'bedroom') =>
      ({ toilet: 'the toilet door opens onto neither a corridor nor a washroom', bath: 'the bath door opens onto no washroom, corridor or bedroom', bedroom: 'the room cannot be entered from a corridor or the living room' })[why] ?? why,
    inspectRoomAccess: (count: number, list: string) =>
      `  **${count} rooms cannot be reached from a corridor** (${list}) — move the openings or rearrange the rooms`,
    inspectUnderLabels: (count: number, pairs: string) =>
      `  **${count} edges run under another edge's label** (${pairs}) — the label may be read as belonging to the wrong line. Reroute with via, or shorten the label`,
    inspectStacked: (count: number, pairs: string) =>
      `  **${count} pairs of differently coloured edges run on top of each other** (${pairs}) — the lower colour disappears and nobody can tell where they part. Pull parallel routes apart with offset (5px or more), or leave it if that is the content (a mark laid over a line, a shared boundary)`,
    inspectThroughBoxes: (count: number, pairs: string) =>
      `  **${count} edges run through unrelated boxes** (${pairs}) — reroute with via, or leave it if that is the content`,
    inspectDoorSwings: (count: number, pairs: string) =>
      `  **${count} things in a door swing** (${pairs}) — the door would hit them, or the leaf hides under text. Move the hinge, the swing, the position (at), or the thing`,
    inspectUnderBoxes: (count: number, pairs: string) => `  **${count} edges buried under boxes** (${pairs})`,
    hiddenLabelText: (edge: string, text: string) => `${edge} "${text}"`,
    inspectHiddenLabels: (count: number, ids: string) => `  **${count} edge labels never drawn** (${ids})`,
    inspectCrowded: (count: number, ids: string) => `  **${count} names with nowhere to go** (${ids})`,
    adriftWidth: (id: string, needs: string, has: string) => `${id} (needs ${needs}px, has ${has}px)`,
    inspectAdrift: (count: number, ids: string) => `  ${count} names drifting away from their box (${ids})`,
    inspectHiddenTags: (count: number, ids: string) => `  ${count} tags that did not fit their marker (${ids})`,
    inspectPaper: (width: number, height: number, smallest: number, longest: number, ratio: string) =>
      `  paper ${width} × ${height}px / smallest text ${smallest}px / longest side ${longest}px / ratio ${ratio}`,
    inspectPrint: '  **Too small to read when printed on A3.**',
    inspectSheet: (paper: string, mm: number) => `  Paper ${paper} / smallest text is ${mm} mm on paper`,
    inspectSheetSmall: '  **Text on paper is below 2.5 mm (JIS Z 8313): hard to read once printed.**',
    inspectPrintable: (w: number, h: number) => `  Printable area ${w} × ${h} px (96 dpi)`,
    inspectShrink: (pct: number) => `  **Overflows, so it is printed at ${pct}%**`,
    inspectProject: '  **Large enough to project** (the text stays readable on a slide).',
    tallyHead: (files: number, quiet: number) =>
      `Counted ${files} drawings (${quiet} of them said nothing).`,
    tallyRow: (code: string, times: number, files: number, said: string) =>
      `  ${code}  ${times} finding(s) across ${files} drawing(s)  ${said}`,
    tallyGates: (crossed: number, straddled: number) =>
      `  ${crossed} drawing(s) have crossings, ${straddled} have straddles — **both are usually content**, so check them against the table in \`test/names.test.ts\`.`,
    tallyNone: '  No check is firing.',
    inspectNote:
      'These are **observations, not a verdict**. Crossings and straddles are right when the subject crosses — nothing is stopped here.',
    inspectUnreadable: (count: number) =>
      `**${count} could not be read.** No observations were produced — fix what is listed above, then look again.`,
    inspectGate:
      'To ship this as a gallery sample, **bring crossings and straddles to zero, or add it to the table in `test/names.test.ts` with the reason.** Left as is, the test fails.',
    measured: (path: string, autonomy: string, layout: string) =>
      `${path} — autonomy ${autonomy} / layout autonomy ${layout}`,
    measurePassed: (count: number, line: string) => `All ${count} diagram(s) meet the ${line} line.`,
    measureUnseen: (count: number) =>
      `${count} of them have not been looked at yet (open it with pnpm app and mark it reviewed).`,
    measureStale: (count: number) =>
      `${count} of them changed meaning after a person reviewed them. Please look again.`,
    measureApproved: (count: number) =>
      `${count} of them were reviewed by a person with nothing to change. That 100% is real.`,
    measureFailed: (count: number, line: string) =>
      `${count} diagram(s) fall short of the ${line} line. A human may be re-arranging shapes by hand.`,
    measurePlacement: (count: number) =>
      `${count} of them are placement drawings (positions come from \`at\` in the source; the machine does not re-arrange them).`,
    wrote: (path: string) => `Wrote ${path}.`,
    unknownCommand: (name: string) => `There is no command named ${name}.`,
    mergedClean: (path: string) => `Merged ${path} structurally. No conflicts.`,
    mergedWithConflicts: (path: string, count: number) =>
      `${path} has ${count} place(s) both sides changed differently. They are marked for you to choose.`,
    outputLooksLikeFlag: (value: string) =>
      `The output path is ${value}. zumen has no ${value} option — write the output path directly (for example \`pnpm svg drawing.zumen.yaml drawing.svg\`).`,
    fileUnreadable: (path: string, reason: string) => `Cannot read ${path}: ${reason}`,
    fileHeading: (path: string) => `${path}`,
    severityError: 'error',
    severityWarning: 'warning',
    allClear: (count: number) => `Looked at ${count} diagram(s); nothing to fix.`,
    warningsOnly: (count: number) => `${count} warning(s). The diagrams are readable, so this is not a failure.`,
    failed: (count: number) => `${count} diagram(s) could not be read.`,
  },
  drawio: {
    lossHeading: 'Exported from zumen. The following did not survive.',
    lossPinned:
      'The distinction between hand-placed and auto-laid-out elements. Everything in draw.io carries coordinates, so the format has no such distinction.',
    lossAppearance: 'Appearance words (primary / muted). They become colors, so the word is gone.',
    lossDouble: 'The double line (line: double). draw.io edges have no double-line style, so it comes out solid — **in a family-register chart, a marriage becomes indistinguishable from a parent link.** (dashed, dotted and chain do survive, as dash patterns.)',
    lossComments: 'Comments and ordering from the source of truth.',
    lossLocked: 'The record of resolved conflicts (locked).',
    lossRoundTrip: 'The source of truth stays in .zumen.yaml. Edits made here cannot come back.',
    pinnedNote:
      'Hand-placed elements carry zumenPinned="1" (visible via Edit Data in draw.io). Re-saving may drop it.',
  },
  mcp: {
    aboutTitle: 'About this tool',
    aboutDesc:
      'Call this once, first. Says what the tool is for, what it will not do, **which doors are closed** (so you do not try them), and what changed in each version.',
    specTitle: 'Diagram format',
    specDesc:
      'Returns the format, the type and appearance words you may use, and the rules to follow. Read this before writing a diagram. Writing without it is guesswork.',
    listTitle: 'Find diagrams',
    listDesc: 'Returns the paths of diagrams (*.zumen.yaml) underneath. **Look at what already exists first** — if the diagram is already there, edit it rather than creating a new one (changing ids detaches a person\'s edits). Only paths come back; read the contents with zumen_read.',
    listDir: 'Where to start looking',
    examplesTitle: 'Browse the bundled examples',
    examplesDesc:
      '**Returns the catalogue of the examples bundled with this tool, and their sources.** ' +
      '**Look here first when deciding what to draw.** zumen_spec only tells you how to write a file — ' +
      "the value of zumen is not the syntax but how the drawings that professionals actually use are put together: " +
      'a periodontal chart, a plywood cutting diagram, a stage lighting plot, a used-car appraisal chart, ' +
      'a timber joint, tactile paving. Each one-liner states **what that drawing must get right**, not its title. ' +
      'With no arguments you get the categories and counts. Narrow with query (Japanese or English); **it also matches the text drawn inside each diagram** (labels, notes, sources), not just the title. ' +
      'Pass name to get **that example’s YAML source**, so you can copy how it is written. ' +
      'You can also query by feature (views, hatch, chain, openings…) — the syntax is in zumen_spec, but a **working example** only exists here. ' +
      '**Do not churn out generic network diagrams and flowcharts** — adding what existing tools already do proves nothing.',
    examplesQuery: 'Filter (matches the name, the one-liner and the text inside each diagram, in either language)',
    examplesName: 'Name of the example whose source you want (use the name from the catalogue)',
    examplesNone: 'No examples are bundled with this build (check that examples/gallery/*.zumen.yaml is in the npm files list).',
    examplesMissing: (name: string) =>
      `There is no example called "${name}". Call with no arguments, or narrow with query, then pass a name from the catalogue.`,
    readTitle: 'Read a diagram',
    readDesc: 'Returns the source (*.zumen.yaml) verbatim. **Always read before changing it** — rewriting without knowing the contents drops the pins a person added and any keys you do not recognise. Pass changes through zumen_propose; there is no tool that writes a file directly.',
    readPath: 'Path to the diagram',
    pinsTitle: 'What a person decided by hand',
    pinsDesc:
      'Returns the positions, sizes, labels and appearance a person set. Read only; there is no way to write here. Leave it alone and change the structure instead.',
    inspectTitle: 'Inspect a diagram',
    inspectDesc:
      'Returns readability, element counts, edge crossings, box overlaps, group escapes, size, and the autonomy figure. Always look at this after writing. tooTangled only means there are more crossings than edges, which is **not a defect in itself**: of the 333 examples, the 19 where it is true are keyline grids, a spider web, gear pitch circles and measuring graticules — in all 19 the crossing lines *are* the drawing. When it is true, judge for yourself whether the drawing is made of overlapping lines or merely knotted. Any edge id in hiddenLabels has a label that did not fit and is not drawn — shorten it or use fewer edges. **Always check kind**: for a placement drawing positionsInSource is true, meaning you write the positions yourself (nodes[].at as { x, y }) and the machine will not re-arrange them. You can also set sizes with nodes[].size ({ w, h }, which works for structure diagrams too) — without it every room comes out the same size. Never write pins — those belong to the person. If tooSmallToProject is true the text is too small to read when projected. **If tooSmallToPrint is false, the drawing is simply one to be printed rather than projected** (transit maps, appraisal charts, lighting plots and stowage plans land here — 36 of the 95 examples do). **Only when both are true is there really something to fix.** Do NOT fix it by enlarging the text (that grows the diagram and lowers the ratio further). **Try wrap: true first** — if the diagram is just one long row, wrapping brings it back (a chain of 8 goes from 13.9 to 2.2). If that is not enough, ask the person whether the diagram can be split. Any id in crowdedNames has a name that did not fit its box and had nowhere free outside it, so it is drawn overlapping something. Make the box bigger or shorten technology. It is NOT dropped — a room losing its name is worse than an overlap. Any id in adriftNames is a wide box whose name did not fit and is drawn outside it — in a table that leaves the row looking empty. Any id in hiddenTags has a tag that does not fit its marker and is not drawn — make the marker bigger or shorten the tag. Any pair in crossingEdges is two edges that cross (crossings is the count, crossingEdges names which edges). Any pair in straddles is two boxes overlapping without either containing the other: two things taking the same place on the floor (distinct from nesting, which `overlaps` also counts). Some drawings layer on purpose (a column on a slab, a stone on a board). Any pair in overlappingText is two labels drawn on top of each other (placement drawings only). Any room in roomAccess cannot be reached from a corridor (a toilet entered across the living room, a bedroom through the bath); room kinds are read from the names. Move the openings or rearrange the rooms. Any pair in edgesUnderLabels is an edge running under the label of another edge, so the label may be read as belonging to the wrong line; reroute with via or shorten the label. Any pair in edgesThroughBoxes is an edge running across a box that is neither its end nor its container (an arrow seems to pass through another step or zone); reroute with via, or leave it if that is the content. Any pair in edgesUnderBoxes is an edge that is hidden under a box fill: with arrows: false, lines are drawn before boxes, so a line drawn inside a filled box disappears. Set arrows: true to bring the lines above the boxes. Any pair in doorSwings is text or a fixture sitting inside the swing of a door (the quarter circle it sweeps): the door would hit it, or the leaf hides under a name. Change hinge (start / end), swing (in / out — Japanese front doors open out) or at, or move the thing. Overlapping boxes are often intended (a frame around sections), but overlapping text almost never is. A container that holds children should not repeat its name in the middle — move it to an edge cell. If reviewed is false, nobody has looked at this diagram yet.',
    inspectSource: 'The diagram body. Either this or path',
    inspectPath: 'Path to the diagram. Either this or source',
    createTitle: 'Create a new diagram',
    createDesc:
      'Creates a new diagram. Fails if the file already exists (this is not an overwrite path). Nothing is written unless it conforms to the format. To change an existing diagram, use zumen_propose.',
    createPath: 'Where to create it. Must end with .zumen.yaml',
    createSource: 'The diagram body',
    createNearby: (names: string) =>
      `There are bundled examples close to this diagram (${names}). Read them with zumen_examples (pass name), check that this diagram follows the same conventions of the field (symbols, ordering, terms, how the tables are laid out), then fix it with zumen_propose.`,
    instructions:
      'zumen draws the specialist drawings people use at work (lighting plots, appraisal charts, periodontal charts, wiring diagrams…) from a YAML source. ' +
      'Before drawing: (1) read zumen_spec for the syntax, (2) call zumen_examples with words for the field (e.g. "lighting plot") to find close examples, ' +
      '(3) read the closest ones by name and follow their symbols, ordering, terms and table layout — they were checked against primary sources. ' +
      'After drawing, run zumen_inspect and look at a png from zumen_export. Change an existing diagram with zumen_propose (hand edits survive).',
    proposeTitle: 'Apply a proposal to the source of truth',
    proposeDesc:
      'Applies a proposal to an existing diagram. The pins in your proposal are not read, so hand edits survive. Anything that disagrees with a hand edit is not applied and comes back as a conflict. Conflicts are decided by a person, not by you.',
    proposePath: 'Path to the diagram to change',
    proposeSource: 'The proposal (the whole diagram)',
    timelapseTitle: 'Film the drawing growing',
    timelapseDesc:
      'Writes one animated SVG plus numbered SVGs (all padded to the same paper) from a list of steps. No screen recording, so it works remotely. **No encoder is bundled** — the returned recipe shows how to make an mp4 with the tools you already have.',
    timelapseSources: 'The step sources themselves (two or more). Either this or paths.',
    timelapsePaths: 'Paths to the step files (two or more). Either this or sources.',
    timelapseOut: 'Where to write (created if missing). timelapse.svg and step-001.svg… land there.',
    timelapseHold: 'Seconds each step stays on screen (2 unless given).',
    exportTitle: 'Export',
    exportDesc:
      'Exports to svg (to show), **png (to look at yourself)**, pdf (to print; real paper size when the source names a paper), mermaid (readable tomorrow) or drawio (editable tomorrow). Each exporter states what it could not carry. **png comes back as the picture itself** — always look at one before calling a drawing done (the numeric checks only tell you whether it is readable). It needs Chrome, and says so when Chrome is missing.',
    exportTheme:
      'The background the diagram will be pasted onto (svg only). Light unless given. Pass dark only when the destination is dark.',
    exportIntent:
      'How strongly to show the main element (svg only). safe unless given (a quiet tint). Use vivid for a room viewed from a distance. Either way the diagram stays readable in black and white.',
    exportEmbedFont:
      'Embed the typeface (Noto Sans JP, only the characters this diagram uses) inside the SVG (svg and png only), so it looks the same on every device. Use it for drill packs or for a diagram shown as an image in a map pop-up. Adds a few tens of KB per diagram. Off unless given.',
    exportOut:
      'Where to write the pdf (pdf only). Omit it to write a .pdf with the same name next to path (required when only source is given).',
    needSourceOrPath: 'Either source or path is required',

    liveStatusTitle: 'Is the app connected?',
    liveStatusDesc:
      'Reports whether the desktop app is on the other end of the live link and what it is showing. **Check this before using any zumen_live_* tool.** If nothing is connected, use zumen_propose (which writes the file) instead. screens = 0 means no human is looking at this screen.',
    liveReadTitle: 'Read what the screen is showing',
    liveReadDesc:
      '**Reads the screen, not the disk.** Edits the person just made but has not saved live here; zumen_read would not see them. Read this before changing anything.',
    liveProposeTitle: 'Put a proposal on the screen',
    liveProposeDesc:
      'Puts a proposal **on the screen only**. It does not enter the source of truth; nothing happens until the person presses "apply". **You have no way to press it.** With wait, this blocks until the person answers (applied = they took it / discarded = they rejected it / timeout = they have not looked yet / gone = the screen went away). **timeout does not mean rejected.** A proposal that fails validation is never shown.',
    liveProposeSource: 'The proposal (the whole diagram)',
    liveProposePath: 'Path the screen should have open. Given, the proposal goes only to a screen showing that diagram',
    liveProposeNote: 'One line for the person ("evened out the widths"). It appears on screen',
    liveProposeWait: 'Seconds to wait for the person to answer (max 300). Returns at once if omitted',
    livePointTitle: 'Point at an element',
    livePointDesc:
      'Selects that element on screen. **Selecting only; the diagram does not change.** Use it instead of describing in words which thing you mean.',
    livePointIds: 'Ids of the elements to point at',
    livePointNote: 'One line to go with it',
    screenTitle: 'Point, click, type and talk inside the app window with the agent cursor',
    screenDesc:
      'Shows a purple arrow (labelled "Agent") inside the desktop app and moves it to whatever you name by the words visible on screen. **The person\'s mouse and keyboard are never used.** ' +
      'action: point, click, type (into a field), go (to a place starting with #), say (one line in a bubble), filter (refused: the zumen window has no filter field). ' +
      '**Buttons the person must press themselves (Apply to the source of truth, Reviewed, Save…) are refused by the window** — the agent does not approve on their behalf. If nothing matches, the window says it was not found.',
    screenAction: 'point / click / type / go / say / filter',
    screenTarget: 'Words visible on screen (button text, heading, id). No coordinates. For go, a place starting with #',
    screenText: 'Text to type into the field (type)',
    screenMessage: 'One line for the bubble (up to 500 characters)',
    screenSeconds: 'Seconds to show the bubble (1–60). Omitted, it follows the length (5 s plus 0.1 s a character, at most 20 s)',
    screenSent: 'Sent to the window. The cursor moves; anything it may not press or cannot find is said in a bubble on screen.',
    screenFilterNone: 'The zumen window has no filter field, so filter is not available. Use point to show something.',
    agentRefused: (reason: string) =>
      ({
        'not-object': 'Pass the instruction as { action, target, … }.',
        'action-unknown': 'action is one of point / click / type / go / say / filter.',
        'target-missing': 'target (words visible on screen) is required. Coordinates are not accepted.',
        'target-too-long': 'target is too long (200 characters at most).',
        'go-not-hash': 'go only moves within the window (a place starting with #). It never opens other pages.',
        'text-missing': 'type needs text (what to type).',
        'text-too-long': 'text is too long (2000 characters at most).',
        'message-missing': 'say needs message (one line).',
        'message-too-long': 'message is too long (500 characters at most).',
        'seconds-out-of-range': 'seconds is a number from 1 to 60.',
      })[reason] ?? reason,
    liveElsewhere:
      'Another seat on this PC (another zumen MCP server) holds the link to the screen. This seat cannot read the screen or put proposals on it. Ask that seat, or close it and call again (the next call from this seat then reopens the link).',
    liveNoScreen:
      'The desktop app is not connected. Start it (pnpm app), or use zumen_propose, which writes the file.',
    liveNothingOpen: 'The app is connected but has no diagram open.',
    liveOtherDiagram: (asked: string, showing: string | null) =>
      showing === null
        ? `The screen does not have ${asked} open.`
        : `The screen has ${showing} open, not ${asked}.`,
    liveOffOn: 'Could not open the live link',
    liveWaitingHuman: 'It is on the screen. **Nothing changes until the person presses apply.**',
    liveApplied: 'The person applied it to the source of truth.',
    liveDiscarded: 'The person did not take this proposal. **Offer a different one, or ask what is wrong with it.**',
    liveTimeout:
      'The person has not answered yet. **This is not a rejection.** The proposal is still on screen.',
    liveGone: 'The screen went away. The person never saw this proposal.',
  },

  kind: {
    structure: 'Autonomy',
    structureWhy:
      'What connects to what is the content, so the machine may decide placement. If a person is re-arranging shapes, this is a fancy drawing app, not this product.',
    placement: 'Placed in the source',
    placementWhy:
      'Where things sit is the content, so positions live in the source (nodes[].at). The machine does not re-arrange them. The AI writes at; a person overrides with pins.',
    construction: 'Constant autonomy',
    constructionWhy:
      'A drawing with no coordinates. The steps decide position, so "what share of placement a person decided" is not a question here. What is counted is how many constants a person pinned, in the same direction (fewer means the AI did more).',
  },

  about: {
    oneLine:
      'A diagram tool that draws the specialist drawings a trade really uses (lighting plots, damage sheets, wiring and architecture diagrams) from a YAML source, where the one spot a person fixes survives the next generation.',
    purpose: [
      'The contest is not the first drawing but every one after it — for when the architecture changed and the diagram must follow.',
      '**Keeping the human in the loop is the point.** A diagram nobody argued with is a diagram nobody understood.',
      'The source of truth is text (`*.zumen.yaml`), and the format is specified apart from this implementation, so the diagrams outlive the tool.',
      'Hand edits land only in `pins`, so one file tells you how much a person touched.',
      '**It links to the open window** (check with `zumen_live_status`). When linked, a proposal appears on screen and the person decides there and then — the "no, like this" round trip. `zumen_propose`, which writes the file first, is the unlinked path.',
    ],
    closed: [
      {
        what: 'Resolving conflicts',
        why: 'The moment this opens, the AI can approve its own proposal. Nobody can take responsibility for what they did not look at.',
      },
      {
        what: 'Writing `pins`',
        why: 'What a person set by hand is theirs. A proposal that writes `pins` is ignored (measured: 10 of 10 runs tried).',
      },
      {
        what: 'Marking a diagram reviewed',
        why: 'Only the desktop window can set it. Open it and the AI can call a diagram reviewed that nobody has seen.',
      },
      {
        what: 'Overwriting an existing file',
        why: '`zumen_create` fails if the file exists. Change it through `zumen_propose`.',
      },
      {
        what: 'Accepting your own proposal on the screen',
        why: 'There is no way across the link to press apply. The applied that `zumen_live_propose` returns only comes from a person pressing it. timeout means "has not looked yet", not rejected.',
      },
    ],
    notDoing: [
      'No chase after shape coverage. `type` stays at 11 words; expertise lives in the tags, and only symbols whose shape a standard fixes are named with `symbol`.',
      'No dedicated renderer per industry. The question is how far one renderer and a few parts can reach.',
      'No realtime collaborative editing.',
      'No web version first. Being a desktop app is the first decision itself.',
      'No importing other formats first. A wider entrance drags output quality down to whatever came in.',
    ],
  },
  tools: {
    shape: [
      'version: 1',
      'title: <diagram title>',
      'kind: <structure (default) | placement | construction (a drawing with no coordinates; spec §3.6)>',
      'direction: <right (default, flows sideways) | down>',
      'wrap: <true wraps a long chain. off by default>',
      'groups:            # containers (VPC, subnet, floor, zone). optional',
      '  - id: <letters, digits, hyphen. unique in the document>',
      '    label: <display name>',
      'nodes:             # required',
      '  - id: <letters, digits, hyphen. unique in the document>',
      '    type: <one of nodeTypes. unknown values are drawn as generic>',
      '    label: <display name>',
      '    technology: <version, role, area. drawn as a subtitle in the box>',
      '    tag: <code. C1 / G1 / LBS-1. drawn small at the top left>',
      '    group: <id of the containing group. omit if none>',
      '    size: { w: <width>, h: <height> }   # applies to structure diagrams too',
      '    radius: <px>                         # range circle (crane reach, alarm zone)',
      '    facing: <degrees (0 = right, clockwise) | up | right | down | left | id of the node to face>  # heading: a nose outside the node (people, cameras)',
      '    view: { angle: <degrees, default 60>, range: <px>, within: <node id> }   # camera fan opening toward facing; moves with the node; cut at the within node (views stop at walls)',
      '    marker: <box (default) | rounded (rounded corners; seats) | circle | double | ellipse | diamond | triangle | triangle-down | bar | none>  # how it is marked on a plan',
      '                                          # circle for stations, acupoints, instruments; bar for a band',
      '    hatch: <none (default) | solid | dots | lines | cross | rows | columns | grid>  # material / zone pattern (rows/columns/grid are floor finishes)',
      '    style: <a name from styles>         # take face, line and pattern from the style table (values written here win)',
      '    write: <across (default) | down>     # vertical setting: stack the glyphs (Latin is laid on its side; commas and periods sit top-right, ー〜… turn upright)',
      '    align: <left | center (default) | right> # which edge the label lines up on; use left for a run of notes',
      '    floor: <a name from floors>          # which floor; does not move the box',
      '    symbol: <from SYMBOLS>               # electrical symbol (IEC / JIS)',
      '    at:   { x: <left>, y: <top> }       # only with kind: placement',
      '    openings:                            # only with kind: placement',
      '      - { kind: <from openings>, side: <from sides>, at: <0..1>, width: <px> }',
      'scale: { mm: <how many mm one pixel is>, unit: <mm | m | um> }   # required for dimension figures; unit picks one unit for the whole drawing (omit it and the scale decides)',
      'north: <up / right / down / left>',
      'paper: { size: <A3 | A4 | A5 | B4 | B5 | Letter | Legal | Tabloid | Hagaki (Japanese postcard, 100×148) | Naga3 (Japanese envelope, 120×235)>, orient: <portrait (default) | landscape>, margin: <mm, default 10> }   # the sheet it is printed on: the SVG comes out at real size in mm, 1px = 96 dpi, so build inside the printable area (895×1300px on B4 portrait); overflow is shrunk to fit (answer sheets, notices). paper: B4 alone also works',
      'wall: { mm: <partition thickness>, outer: <outer wall thickness> }  # poché walls',
      'styles:                               # style table: swap it to change the house style (colour-coded or greyscale sales plans)',
      '  <name>: { fill: <palette key>, color: <palette key>, hatch: <pattern> }   # only these three',
      'grid:                                 # only with kind: placement',
      '  x:',
      '    - { id: X1, at: <px> }',
      '    - { id: X2, at: <px> }',
      '  y:',
      '    - { id: Y1, at: <px> }',
      '    - { id: GL±0, at: <px>, mark: level }   # 断面図の高さ基準線',
      'edges:',
      '  - from: <node id>',
      '    to: <node id>',
      '    label: <optional>',
      '    ends: { from: <from ENDS>, to: <from ENDS> }   # end symbols (ER cardinality, UML)',
      '    line: <solid (default) | dashed | dotted | double | chain>  # line style (UML realization, temporary works, marriage, **centre line**)',
      '    weight: <thin | normal (default) | thick>      # line width (transit routes)',
      '    via: [{ x: <left>, y: <top> }, ...]            # waypoints; only with kind: placement',
      '    curve: <none (default) | smooth>               # round the waypoints (roads, rivers, paths)',
      '    close: <true closes the loop>                  # pond, running track, outline',
      '    hatch: <none (default) | solid | dots | lines | cross | rows | columns | grid>  # **fills a closed loop**',
      '                                              # **from and to on the same node, plus via,',
      '                                              # draws a sector (a camera field of view)**',
      '    vertical: <none (default) | stair | escalator | elevator>   # level change (JIS Z 8210)',
      'paths:             # lines and shapes that belong to no node; only with kind: placement (no invisible anchor nodes)',
      '  - id: <letters, digits, hyphens; unique; not the id of a node>',
      '    points: [ [ <x>, <y> ], [ <x>, <y> ], ... ]   # spaces inside the brackets; { x, y } also works',
      '    arc: { center: [ <x>, <y> ], r: <px>, from: <deg>, to: <deg> }   # an arc instead of points; 0 = right, clockwise',
      '    close: <true | sector>                        # true closes it (an arc by its chord); sector returns to the centre',
      '    # same line words as edges: line / weight / color / ends / curve / hatch / hatch_color / casing / label',
      '    ribbon: <px>                                  # band width: a stroke with width (taping, knots). A paper-coloured face and two edges; a later band passes over an earlier one. Dashed dashes only the edges (the part behind)',
      'dims:              # dimensions between two named points; only with kind: placement (drawings with no grid; buildings use grid)',
      '  - id: <letters, digits, hyphens; unique; not the id of a node or a path>',
      '    from: [ <x>, <y> ]                            # a point, or a side of a box { node: <node id>, side: <left | right | top | bottom> }',
      '    to: { node: <node id>, side: <left | right | top | bottom> }',
      '    along: <x | y>                                # only the horizontal / vertical part; omitted, the sides decide, or from → to for two points',
      '    offset: <px>                                  # from the outside of what is measured to the dimension line; positive = right of travel',
      '    text: "<words; {} becomes the measured value>"  # omitted = the value alone; without {} only your words are shown',
      '    exact: false                                  # a sketch: do not warn when your figure differs from the drawing',
      '    ends: <arrow (default) | tick>',
      '    # the value sits outside the dimension line; on a vertical line it is turned 90° left to read from the right (JIS B 0001, JIS A 0150)',
      'parts:             # parts defined once and placed many times; only with kind: placement. Coordinates inside are from the part origin (top left)',
      '  <part name>:',
      '    nodes: [ … ]                                  # written like nodes / paths / dims; member ids cannot contain . or > (no edges)',
      '    paths: [ … ]',
      '    dims: [ … ]                                   # { node, side } can point at a member',
      'place:             # place parts; expanded nodes keep the order written (before nodes if written before them; larger boxes are still drawn first)',
      '  - part: <part name>',
      '    as: <instance name>                           # members become <as>.<id> (for edge from / to and pins keys)',
      '    at: { x: <left>, y: <top> }',
      '    set: { <member id>: { label: <text>, … } }    # what differs per instance; the shape (at / size / points / arc / from / to) cannot',
      '    grid: { cols: <columns>, rows: <rows>, step: { x: <px>, y: <px> } }   # lay out in a grid; names are <as>.<row>.<col>.<id> (from 0)',
      '    rotate: <90 | 180 | 270>                       # clockwise about the origin; text stays upright',
    ].join('\n'),
    rules: [
      'Do not write pins. That section holds what a person decided by hand; anything you write there is dropped.',
      '**When the same shape appears many times, define it once under parts and place it with place** (fixtures, stones, seats, grid cells). Do not write the same nodes once per copy — when the shape changes, one missed copy comes out different. Put only what differs per instance (a channel number) under set; use grid for a regular grid. **Only in placement drawings.** Do not build tables (hookups, legends) out of parts.',
      '**Write dimensions as dims** (drawings with no grid: machine parts, sports fields, sections, furniture). Do not draw the dimension line as a path and type the figure into a note — the figure will not follow when the shape changes. Name the measured points as [ x, y ] or { node, side }; the machine works out the value from the scale (it goes where text has {}). Building plans still take their dimensions from grid.',
      '**Write lines that belong to no node (dimension lines, tape strips, outlines, wedges) as paths.** Do not place nameless 2×2 nodes and join them with edges — the dots get counted as nodes and the human\'s edits end up on unreadable keys like p17>p18. A path is keyed by its id and written as points (a list of [ x, y ]) or arc (centre, radius, angles); its line words are the same as an edge\'s. **Only in placement drawings.**',
      'With kind: placement you place things yourself; the machine does not lay them out. Floor plans, framing plans, store layouts and escape routes are placement. Write both nodes[].at and nodes[].size. Without sizes, a toilet and a 16-mat living room come out the same box.',
      'For an architectural drawing, always write grid and scale. A drawing with no dimension figures cannot be used on site. Put the grid lines on the centre of walls and columns, and code them X1 / Y1.',
      'Sections and elevations also use kind: placement (the measure is the same; read y as height). Mark the horizontal reference lines with mark: level and write the id as GL±0 or 2FL+3,200. Do not write north.',
      '**When unsure what to draw, call zumen_examples.** What is written here is only the syntax; **what to draw** exists only in the examples — how a periodontal chart, a plywood cutting diagram, a stage lighting plot, a used-car appraisal chart, a timber joint or tactile paving is actually put together. Pass a name to get the source itself, so you can copy how it is written; query by feature (views, hatch, chain, openings…) to find a working example of that syntax. **Do not churn out generic network diagrams and flowcharts.**',
      'To put two or more drawings on one sheet, write views (floor-by-floor plans, a ship general arrangement, a three-view drawing, an unfolded room). Without views there is only one grid and one scale for the whole sheet, so dimensions are measured straight through both drawings and meaningless figures come out (an "overall length" spanning two floors), and grid lines skewer the neighbouring drawing. Every view needs id, at and size, plus its own grid and scale. **The scale can differ per view** — a 1/20 detail can sit beside a 1/200 general drawing. When one sheet must carry dimensions orders of magnitude apart (a 12 mm stud and a 1.5 m run of paving), **split them into views instead of forcing one scale**. A title is drawn under each view so a reader can tell which floor is which. Nodes do NOT belong to a view — this is a coordinate drawing, so which drawing a node is in is decided by where it is.\n\n(Whether dimensions agree between drawings is not checked yet. In a three-view drawing, keeping the front and side heights equal is the writer\'s job for now.)',
      'Leave 130px or more below a view. Grid-line codes (90px) and the view title (116px) are drawn below it, so anything placed there collides. **The validator does report it** (it counts view titles, grid codes and dimension figures as ink on the paper) — but zumen_inspect overlappingText only looks at node text, so run pnpm validate as well. The same applies sideways: codes appear on both sides, so leave 260px between two views placed side by side.',
      '**If your edges carry labels, try direction: down first** (structure diagrams; **re-measured across all 38 examples with edge labels, 2026-09-21**). **When several edges converge on one node, right leaves no room for their labels** — laying all 38 out both ways, **right loses 17 labels and down loses none**. Down never hid more (0 cases) and hid fewer in **9** drawings, up from 2 when this was measured on 25. But **right still gives a smaller sheet in 28 of 38 (74%)**, so if every label is drawn, right is fine — that advantage has narrowed from 92%. Use down for hierarchies (courts, org charts, utilities) and right for processes.',
      '**Groups make the sheet bigger** (structure diagrams; re-measured across the 21 examples that use them, 2026-09-21). **All 21 shrank when groups were removed** — to 32-94% of the area, median 51%. **None of the 21 had a crossing either way**, so containers do not cause crossings, and no clear relation showed up with edges that go back (rework, resubmission, division). Use containers to say that things exist at once (a VPC, a floor, a zone), and expect the paper to grow for each one — for a diagram meant to be projected, drop them or use fewer.',
      'In a placement diagram rooms and shelves normally touch. Do not leave gaps; neighbours share a wall.',
      'When you line up several notes, write align: left. Text is centred in its box by default, so lines of different length do not share a left edge and the list comes out as a staircase. Do NOT try to fix it by matching each box width to its text — the width estimate is off by up to 20px per line.',
      'Make a table cell wide enough for its value. If a name does not fit a wide box, the text is drawn outside the cell and the row looks empty (zumen_inspect reports it as adriftNames, validate as name-adrift).',
      'A container that holds other boxes must not carry its name in the middle. The name is centred, so it lands on the names of the children (Global Navigation printed over Header; a trap printed over the zone it sits in). Leave the container label empty and put a name-only node (marker: none) in an edge cell instead. zumen_inspect reports this as overlappingText and validate as text-overlap — it is the kind of collision you cannot see until the drawing is laid out.',
      'Do not put two things in the same place on the floor. A chilled case and a bento fixture, a crane and a vehicle route, a fire engine and a keep-out zone. Nesting (a box inside a box) is intentional; a partial overlap usually is not. zumen_inspect reports it as straddles. Some drawings layer on purpose (a column on a slab, a drain pipe through a wall, a stone on a board), so it is an observation, not a verdict.',
      'Do not pad with spaces to line up columns, and do not use flow style ([{ ... }, { ... }]). Reading and writing the file back collapses them, which puts a diff on lines nobody touched.',
      'Do not add to type. Domain specificity is carried by the code (tag), not by shape. A column is C1, not a cylinder.',
      'If a diagram stretches into one long row, write wrap: true. Do not try to fix it by enlarging the text.',
      'Use radius for a reach or zone: crane working radius, fire-extinguisher coverage, shading offset. It is an annotation, not a shape, so type stays as it is.',
      'For a tall narrow box holding Japanese, use write: down (glyphs are stacked one per line; Latin runs are laid on their side). It is what a transit line-guide needs: station names stay readable while the stops stay close together. It is not the same as rotating (along) — real transit charts stack.',
      '**Set a box outline\u2019s line type with nodes[].line** (solid / dashed / dotted / chain). A property boundary is a chain line; a safety margin or an assumed line is dashed; an unraised braille dot is a dotted circle — real drawings separate meanings by line type. **There is no word for outline thickness**: weight / curve / ends / via / close belong to edges and are dropped in silence on a node (validate reports node-edge-key-ignored). The other way round, at / size / marker / tag belong to nodes and are dropped on an edge.',
      'On a plan, use marker: circle for a round mark (double for an interchange): transit stations, acupuncture points, instruments. marker values are shape names only — there is no semantic value like an extinguisher, and type does not grow. The name is drawn outside the mark, except a short label (a number) which goes inside.',
      'A UML class diagram is written with ends and line: generalization is solid + triangle, realization is dashed + triangle, aggregation is diamond, composition is solid-diamond, dependency is dashed + arrow. The same end symbol means different things depending on the line style (generalization and realization differ only in that). Do NOT draw attributes and operations — copying what the code already says makes the diagram a lie the moment the code changes.',
      'Write ER cardinality with ends, not words (bar for one, crow for many, dot-crow for zero-or-more). Database people read the end shape. Words run out of room as edges multiply. ends values are shape names only, never a semantic value like one-to-many.',
      'Draw an electronic circuit with symbol (resistor, capacitor, and so on). Symbols follow IEC / JIS shapes — a resistor is a rectangle, not an ANSI zigzag. No box is drawn, only the symbol; the part name and value go beside it. Wires bend at right angles automatically and attach to the legs. Transistors and op-amps need named legs and cannot be drawn yet. Fire alarm floor plans use the JIS C 0303 device symbols (rate-of-rise-detector, fixed-temperature-detector, waterproof-fixed-temperature-detector, smoke-detector, fire-alarm-panel, manual-call-point, alarm-bell, indicator-lamp). Device symbols have no legs; wires attach to the middle of the nearest side.',
      'Distinguish materials and zones with hatch: solid for asphalt and concrete, dots for crushed stone and sand, lines for ground and existing work, cross for removal or no-entry areas; rows and columns for floorboards (laid across or lengthwise), grid for tiled wet areas — a 45-degree hatch on a floor reads as ground or demolition. A section or a zoning drawing does not read as professional without patterns (shrink it and the text disappears but the pattern remains). Values are pattern names only, never a material name.',
      'Do not rename an id whose meaning has not changed. Hand edits are tied to ids.',
      'The order of nodes carries meaning. It is the order a person reads. Do not reorder without a reason.',
      'Keep keys you do not recognise.',
      'Do not write colour codes. Express appearance with the words in appearances.',
      '**Before drawing, find out whether the drawing actually exists in the trade.** Never draw "something that looks like the field" from memory: for dentistry it is a tooth chart and a periodontal chart, not a picture of teeth; for fishing it is a rig diagram, not a fish; for theatre it is a lighting plot, not a stage. Research what the real sheet carries (who uses it, for which task, what is a node, what is a line, whether coordinates and dimensions carry meaning, which symbols the trade has) before you draw. Search in the trade\'s own language as well as your own. **A drawing made without that research is obvious to anyone in the field.**',
      '**Once drawn, look at it as a picture.** The numeric checks (zumen_inspect / validate) only tell you whether it is readable — a name landing on a door swing, a line crossing a fixture, a radius you cannot read: none of that shows up until you look. Export the svg and open it, or use png (returned as an image when Chrome is present). **Never call a drawing finished without having looked at one.**',
      'Write colours in palette ONLY where colour is the notation itself (transit line colours, pipe identification colours, zone colour-coding). Put it on lines with color (nodes/edges), on areas with fill (nodes). They are NOT the same: color paints the frame, so a pale value makes the walls vanish; fill tints the face only, laid thinly over the ground so the text on it stays readable in both light and dark. Either way the key must appear somewhere as text (once in a legend is enough) — never let colour alone carry the meaning.',
      '**A back edge scrambles the order of a structure diagram.** The machine lays nodes out top to bottom, so a cycle puts later nodes above earlier ones. Re-measured 2026-09-21 across 44 structure diagrams: the 8 with a cycle draw **31%** of their edges backwards, the 36 without only **15%** — the gap held at 2x as the collection grew from 33 to 44. If you want to show something going back, make it a terminal node and stop there, or say it in the node technology.',
      '**`arrows` does two things: it draws the default arrowheads, and it decides whether edges are drawn above or below the boxes.** Measured: of 201 placement drawings with `arrows: true`, **165 (82%) never draw a single default arrowhead** (re-measured 2026-09-21; the share rose from 68% as the collection grew) — they set it for the stacking order. Use `arrows: true` plus `ends: { from: none, to: none }` when a line has to reach into the middle of a symbol; use `arrows: false` when the lines are the drawing itself (transit maps, patterns, framing plans).',
      '**Groups stretch a structure diagram.** Measured: across the 21 structure drawings that use `groups`, removing the groups alone made the longest side **1.28x shorter at the median (up to 1.54x)** — groups add ranks. So when the sheet is too long to read, **suspect the groups first.** If the group name can move into the node names ("electric furnace" becomes "electric furnace (scrap route)"), that is the shorter drawing. Keep the groups where the separation is itself the content (site zones, VLANs, departments) — decide by whether the box carries meaning, not by the measurement alone.',
    ],
    noChrome:
      'Chrome was not found, so the drawing could not be rendered. Export svg and open it, or pass the path to Chrome in CHROME_PATH (no encoder is bundled).',
    pngMade: 'Rendered the drawing to png (at 2x). **Look at it before you fix anything.**',
    pngFailed: 'Could not render to png. Export svg and open it instead.',
    pdfMade: 'Made a PDF: one page the size of the paper when the drawing names one, otherwise the size it has on screen.',
    pdfFailed: 'Could not make a PDF. Export svg and print it from a browser.',
    mustEndWith: (suffix: string) => `The name must end with ${suffix} (the merge driver keys off it)`,
    alreadyExists: 'It already exists. Use propose to change an existing diagram.',
    notFound: 'It does not exist. Use create to make a new one.',
    invalid: 'Does not conform to the format',
    invalidProposal: 'The proposal does not conform to the format',
  },

  timelapse: {
    needTwo:
      'Only one step. A timelapse shows a drawing growing, so it needs two or more steps.',
    noPaper: 'Could not read the paper size.',
    stepBroken: (step: number, why: string) =>
      `Step ${step} could not be read (${why}). Skipping it silently would drop a step from the finished film without anyone noticing, so this stops here.`,
    recipeHead: 'If you need mp4, build it with the tools you already have (zumen ships no encoder).',
    recipeTail: '  H is the height of the drawing. For webm use -c:v libvpx-vp9 -crf 36 -b:v 0.',
  },
  validate: {
    notMapping: 'The top level of the document is not a mapping. It should start with version: 1.',
    versionMissing: 'version is missing. A v1 document starts with version: 1.',
    versionUnsupported: (found: string) =>
      `version is ${found}. This validator reads version 1.`,
    nodesMissing: 'nodes is missing. A diagram with no elements cannot be drawn.',
    nodesNotSequence: 'nodes is not a sequence. It should be a list of items starting with -.',
    nodeIdMissing: (position: number) => `Item ${position} of nodes has no id.`,
    nodeIdDuplicated: (id: string, first?: number) =>
      `id "${id}" appears more than once. Ids are unique per document.${first === undefined ? '' : ` **The first one is on line ${first}** — rename one of them.`}`,
    edgeEndpointUnknown: (edge: string, id: string) =>
      `Edge ${edge} points at id "${id}", but no such node exists.`,
    edgeEndpointMissing: (position: number) => `Item ${position} of edges has no from or no to.`,
    nodeGroupUnknown: (nodeId: string, groupId: string) =>
      `Node "${nodeId}" belongs to group "${groupId}", but no such group exists.`,
    pinOrphan: (key: string) =>
      `pins entry "${key}" points at nothing. A hand edit has lost its target.`,
    appearanceUnknown: (word: string) =>
      `Appearance word "${word}" is not one v1 defines. It will be drawn with the default style.`,
    roundTripChanged: 'Reading and writing back changes lines that nobody edited.',

    nodeAtInvalid: (id: string) =>
      `Node "${id}" has an at that is not { x: number, y: number }. The position is ignored.`,
    nodeLinkInvalid: (id: string) =>
      `Node "${id}" has a link that will not be drawn. Only http:, https:, mailto: and scheme-less relative paths (./other.zumen.yaml, #heading) are allowed — not javascript: and the like.`,
    nodeHeightInvalid: (id: string) => `Node "${id}" has a height that is not a positive number. Write the solid's height in px.`,
    nodeHeightIgnored: (id: string) =>
      `Node "${id}" has a height, but it has no effect. Only nodes with at and size in a placement diagram (kind: placement) that sets projection become solids.`,
    nodeAtIgnored: (id: string) =>
      `Node "${id}" has an at, but it has no effect on a structure diagram (positions are computed). Use kind: placement.`,
    nodeSizeInvalid: (id: string) =>
      `Node "${id}" has a size that is not { w: positive number, h: positive number }. The size is ignored.`,
    openingKindUnknown: (id: string, word: string) =>
      `Node "${id}" has an opening "${word}" that v1 does not define (door / double / slide / window / open). It is not drawn.`,
    openingSideUnknown: (id: string, word: string) =>
      `Node "${id}" has an opening on side "${word}" (top / right / bottom / left). It is not drawn.`,
    markupNotList: 'Write `markup` as a list (- ink: … / - note: …). This markup is not shown.',
    markupKind: (n: string) => `Markup item ${n} is neither a pen stroke (ink) nor a note. It is not shown.`,
    markupInkShort: (n: string) => `Markup item ${n} (ink) does not have two or more [x, y] points. It is not shown.`,
    markupNoteAt: (n: string) => `Markup item ${n} is a note with no position (at: { x, y }). It is not shown.`,
    markupColor: (n: string, word: string) => `Markup item ${n} uses colour "${word}", which is not offered (red / blue / green / black / orange). It is shown in red.`,
    markupWidth: (n: string, word: string) => `Markup item ${n} uses width "${word}", which is not offered (thin / normal / thick). It is shown at normal width.`,
    markupOrphaned: (n: string, id: string) => `Markup item ${n} is tied to box "${id}", which is not in the diagram. Check whether it was about a box that has gone.`,
    sourcesNotList: 'Write `sources` as a list (- { name, url, retrieved, license }). These sources are not drawn.',
    sourceNameMissing: (index: string) => `Source ${index} has no name. A source without a name is not drawn.`,
    sourceDateMissing: (name: string) => `Source "${name}" has no retrieval date (retrieved: YYYY-MM-DD). Readers cannot tell when the figures were taken.`,
    sourceDateFormat: (name: string, text: string) => `The retrieval date "${text}" of source "${name}" is not in YYYY-MM-DD form.`,
    watermarkInvalid: 'Write `watermark` as text (`watermark: SAMPLE`) or as `{ text, note }`. This watermark is not drawn.',
    basisInvalid: 'Write `basis` as `{ rule: rule table id, as_of: YYYY-MM-DD }`. This diagram is not drawn.',
    basisKeyUnknown: (key: string) => `\`basis\` has an unknown key "${key}" (only rule, as_of, shows and not_applicable are allowed). Drawing with a misspelt key would use today's version as if as_of were missing, so this stops here.`,
    basisRuleMissing: '`basis` has no `rule` (the rule table id, e.g. `jp/koseki/kon-in`). This diagram is not drawn.',
    basisAsOfFormat: (text: string) => `\`basis.as_of\` "${text}" is not a YYYY-MM-DD date. This diagram is not drawn.`,
    basisRuleUnknown: (rule: string, known: string) => `Rule table "${rule}" is not in rules/ (tables there: ${known}). This diagram is not drawn.`,
    basisNotInForce: (rule: string, asOf: string, versions: string) =>
      `Rule table "${rule}" has no version in force on ${asOf} (versions: ${versions}). Stopping here rather than drawing with a nearby version. Check as_of, or add the table for that date.`,
    ruleInvalid: (path: string, keys: string) => `Rule table rules/${path} has missing or unreadable values (${keys}). This diagram is not drawn.`,
    ruleKeyMissing: (key: string) => `${key} missing`,
    basisListSeparator: ', ',
    ruleKeyFormat: (key: string) => `${key} malformed`,
    basisStale: (rule: string, date: string) => `The review date of rule table "${rule}" (review_by: ${date}) has passed. Check it against the primary sources and move checked and review_by forward. Exported diagrams carry an EXPIRED band.`,
    basisSuperseded: (rule: string, date: string) => `Rule table "${rule}" has a newer version in force from ${date}. Move as_of forward and redraw. Exported diagrams carry an EXPIRED band.`,
    basisTransitionEnded: (rule: string, date: string) => `This diagram uses an old version of rule table "${rule}", whose transition period ended on ${date}. Exported diagrams carry an EXPIRED band.`,
    basisRequiresMissing: (key: string, label: string, rule: string) =>
      `Required item "${label}" (${key}) is not on this drawing. Rule table "${rule}" says this drawing must show it. Put the id of the element that shows it in \`basis.shows.${key}\`, or, if it does not apply, give the reason in \`basis.not_applicable.${key}\`.`,
    basisRequiresDangling: (key: string, label: string, id: string) =>
      `\`basis.shows\` says required item "${label}" (${key}) is shown by "${id}", but there is no such element (use a node, edge, path, dim or group id, or one of the document keys \`$north\`, \`$scale\`, \`$grid\`).`,
    basisRequiresWhen: (label: string, applies: string) => `${label} (${applies})`,
    basisNotApplicableUnconditional: (key: string, label: string) =>
      `Required item "${label}" (${key}) has no condition: it always applies. \`not_applicable\` can only drop items whose rule table gives a condition (applies).`,
    basisShowsKeyUnknown: (key: string, known: string) => `"${key}" in \`basis\` is not an item of the rule table (items: ${known}). Check the spelling.`,
    inVersionsInvalid: (name: string) =>
      `Write \`in_versions\` of "${name}" as a list of one or more rule table versions (\`YYYY-MM-DD\` or \`YYYY-MM\`), e.g. \`in_versions: [ 2025-05-26 ]\`.`,
    perVersionKeyUnknown: (name: string, version: string, key: string) =>
      `"${key}" in \`per_version.${version}\` of "${name}" is not a key the element has. Check the spelling (only keys the element already has can be overridden).`,
    perVersionOutsideInVersions: (name: string, version: string) =>
      `\`per_version\` of "${name}" has version "${version}", but \`in_versions\` does not include it, so the element is not drawn under that version and the override has no effect.`,
    perVersionPinned: (name: string, version: string, key: string) => {
      const what = key === 'position' || key === 'points' ? 'position' : key === 'size' ? 'size' : key === 'label' ? 'text' : 'look';
      return `A person changed the ${what} of "${name}" (pins.${key}), and \`per_version.${version}\` also overrides its ${what}. A person's edit wins under every version, so under "${version}" the override does not apply.`;
    },
    inVersionCopy: (version: string, message: string) => `(In the copy for version ${version}) ${message}`,
    perVersionInvalid: (name: string) =>
      `Write \`per_version\` of "${name}" as \`{ rule table version: { key to override: value } }\`, e.g. \`per_version: { 2025-05-26: { at: { x: 0, y: 40 } } }\`.`,
    perVersionReference: (name: string, version: string, key: string) =>
      `\`per_version.${version}\` of "${name}" overrides "${key}". Keys that point at other elements (from, to, group) cannot change by version: what they point at would change after the hidden elements are decided, and the edge's hand-edit key <from>><to> would stop working under that version. If the target differs by version, split the element with in_versions.`,
    perVersionFixed: (name: string, version: string, key: string) =>
      `\`per_version.${version}\` of "${name}" overrides "${key}". id, in_versions and per_version cannot change by version.`,
    perVersionDuplicate: (name: string, version: string) =>
      `\`per_version\` of "${name}" has two keys that become the same version "${version}" once surrounding spaces are removed. Which one applies is undefined; keep one.`,
    inVersionsOutsideGroup: (name: string, version: string, group: string) =>
      `Node "${name}" says it is drawn under version "${version}", but its group "${group}" is not drawn under that version. When a group is not drawn, neither are the nodes in it.`,
    inVersionsWithoutBasis: (name: string, key: string) =>
      `"${name}" has \`${key}\`, but this diagram has no \`basis\`. With no rule table to pick a version, the key has no effect and the element is always drawn.`,
    inVersionsUnknown: (name: string, key: string, version: string, rule: string, known: string) =>
      `"${version}" in \`${key}\` of "${name}" is not a version of rule table "${rule}" (versions: ${known}). As written, it has no effect under that version.`,
    basisShowsConflict: (key: string) => `Item "${key}" has both where it is shown (shows) and a reason it does not apply (not_applicable). Keep one (it is checked as shown).`,
    basisShowsInvalid: (key: string) =>
      key === '' ? 'Write `basis.shows` as `{ item key: element id or list of ids }`.' : `Write \`basis.shows.${key}\` as an element id or a list of ids.`,
    basisNotApplicableInvalid: (key: string) =>
      key === '' ? 'Write `basis.not_applicable` as `{ item key: reason }`.' : `Give \`basis.not_applicable.${key}\` a reason in words.`,
    watermarkNoteEdge: 'The line under the watermark does not fit 24px inside the edge of the paper, even at its smallest size. It is too long: shorten the rule table\'s `title`, `edition` or `disclaimer`, or use a larger paper.',
    basisNoteWritten: 'This diagram has `basis` but also a hand-written watermark `note`. The date line is made from the rule table, so remove `note` (a hand-written date stays stale when the table changes).',
    watermarkNoteMissing: 'The watermark has no `note`. Add one line saying when the form was copied and that it is not the official form (`note: Copied from the form as of 2026-11-10. Not the official form`).',
    areaSqmMismatch: (id: string, written: string, expected: string) =>
      `Node "${id}" says ${written} m², but its size and the scale give ${expected} m². Fix the box size or the number.`,
    areaMatMismatch: (id: string, written: string, most: string) =>
      `Node "${id}" says ${written} jō, but its size and the scale allow at most ${most} jō (a jō counts only from 1.62 m², rounded down to one decimal).`,
    openingSwingUnknown: (id: string, word: string) =>
      `Node "${id}" has an opening that swings "${word}" (in / out). It is drawn swinging in.`,
    openingHingeUnknown: (id: string, word: string) =>
      `Node "${id}" has an opening hinged at "${word}" (start / end). It is drawn hinged at the start.`,
    openingIgnored: (id: string) =>
      `Node "${id}" has openings, but they are not drawn on a structure diagram. Use kind: placement.`,
    kindUnknown: (word: string) =>
      `kind is "${word}" (structure / placement / construction). Drawing it as a structure diagram.`,
    directionUnknown: (word: string) =>
      `direction is "${word}" (right / down). Drawing it in the default horizontal direction.`,
    wrapNotBoolean: (found: string) =>
      `wrap is ${found}. Wrapping happens only when it is written as true.`,
    arrowsNotBoolean: (found: string) =>
      `arrows is ${found}. Arrows are removed only when it is written as false (a quoted "false" still draws them).`,
    projectionUnknown: (word: string) =>
      `projection is "${word}" (isometric / dimetric / cabinet / cavalier). Drawing it flat, without projection.`,
    gridAxisInvalid: (position: number) =>
      `Axis ${position} of grid is not { id: code, at: number }. It is not drawn.`,
    gridIgnored: 'grid is present, but grid lines are not drawn on a structure diagram. Use kind: placement.',
    gridMarkUnknown: (position: number, word: string) =>
      `Axis ${position} of grid has mark "${word}" (code / level). It is drawn as a circled code.`,
    scaleMissing:
      'There is a grid but no scale, so no dimension figures are drawn (scale: { mm: 20 } means 1px = 20mm).',
    viewsInvalid: 'views is not a list. To put several drawings on one sheet, list them as - id: ….',
    viewsIgnored:
      'There is a views block (several drawings on one sheet) but it is not drawn in an architecture diagram (use kind: placement).',
    viewIdMissing: (position: number) => `views entry ${position} has no id, so that drawing is not drawn.`,
    viewIdDuplicate: (id: string) =>
      `Two views share the id "${id}", so it cannot be told which drawing a dimension belongs to.`,
    viewFrameMissing: (id: string) =>
      `View "${id}" has no at and size (at: { x, y } / size: { w, h }). There is no way to tell where to draw it, so it is not drawn.`,
    viewsNoGrid:
      'There are views but not one of them has a grid, so names are drawn but **no dimensions or grid lines**. Add a grid to the view if you want them. Note that **declaring a different scale per view is worthwhile on its own**: views[].scale stays in the source even when nothing is drawn from it, telling a reader (and another implementation) how many mm one pixel is in that region.',
    pinPositionInConstruction: (id: string) =>
      `Position cannot be edited in this drawing (pins.position on "${id}"). The construction steps decide it. **Edit the constants under let** (R and so on) — change one and the whole drawing moves while keeping its ratios.`,
    constructionNothingDrawn:
      'Nothing is drawn. Add arcs, or draw: true on a circle (points and circles can be decided without appearing).',
    numberTextChanged: (id: string, key: string, written: string, got: string) =>
      `The ${key} on "${id}" is written as ${written} but **is read as a number and becomes ${got}** (the drawing shows ${got}). Quote it as "${written}" to keep what you wrote.`,
    idSharedWithGroup: (id: string) =>
      `"${id}" is used both as a group and as a node. **The container is drawn twice and its name appears twice in the same spot** — they overlap exactly, so you cannot see it. Change one of the ids.`,
    scaleInvalid: (found: string) =>
      `scale.mm is ${found}. Write a positive number (how many mm one pixel is), or scale.in to draw in inches. No dimension figures are drawn.`,
    scaleTwoUnits:
      'scale has both mm and in. mm wins, so the dimensions come out in millimetres. Drop mm if you want feet and inches.',
    northUnknown: (word: string) =>
      `north is "${word}" (up / right / down / left). No north arrow is drawn.`,
    paperSizeInvalid: 'paper size is not one we know (A3 / A4 / A5 / B4 / B5 / Letter / Legal / Tabloid / Hagaki / Naga3). The drawing comes out in pixels, with no paper.',
    paperOrientInvalid: 'paper.orient is portrait or landscape. It comes out portrait.',
    paperMarginInvalid: 'paper.margin is a number of mm, 0 or more. It comes out with the default 10 mm.',
    wallInvalid: (found: string) =>
      `wall.mm is ${found}. Write a positive number (wall thickness in mm). Wall thickness is unchanged.`,
    wallNeedsScale:
      'wall is present but scale is not, so mm cannot be turned into pixels and the wall thickness is unchanged.',
    radiusInvalid: (id: string) =>
      `Node "${id}" has a radius that is not a positive number. The range circle is not drawn.`,
    radiusTooSmall: (id: string, drawn: string, size: string) =>
      `Node "${id}" has radius ${drawn}, smaller than the node itself (${size}px). radius draws a **range circle** (a working radius, a keep-out zone) — it is **not corner rounding**, and there is no corner rounding. Use a value larger than the node, or drop radius.`,
    radiusIgnored: (id: string) =>
      `Node "${id}" has a radius, but range circles are not drawn on a structure diagram. Use kind: placement.`,
    facingIgnored: (id: string) =>
      `Node "${id}" has facing / view, but they are not drawn on a structure diagram. Use kind: placement.`,
    facingInvalid: (id: string, found: string) =>
      `Node "${id}" has facing "${found}", which cannot be read. Write an angle (0 is right, clockwise), up / right / down / left, or another node's id. No heading is drawn.`,
    viewInvalid: (id: string) =>
      `Node "${id}" has a view that cannot be read. Write the fan's radius in px, or { angle: <degrees, 0-360>, range: <px> }. No fan is drawn.`,
    viewNeedsFacing: (id: string) =>
      `Node "${id}" has a view (camera fan) but no facing, so the fan has no direction and is not drawn.`,
    viewWithinUnknown: (id: string, within: string) =>
      `Node "${id}" has view.within "${within}", but there is no such node. The fan is drawn without being cut at the walls.`,
    markerUnknown: (id: string, word: string, words: string) =>
      `Node "${id}" has marker "${word}" (${words}). It is drawn as a rectangle.`,
    markerIgnored: (id: string) =>
      `Node "${id}" has a marker, but it has no effect on a structure diagram (shape comes from type).`,
    curveUnknown: (name: string, word: string) =>
      `Edge ${name} has curve "${word}" (none / smooth). It is drawn as a polyline.`,
    viaInvalid: (name: string) =>
      `Edge ${name} has a via that is not a list of points (- { x: 100, y: 40 }). The route is ignored.`,
    viaIgnored: (name: string) =>
      `Edge ${name} has via, but it has no effect on a structure diagram (the machine routes the line).`,
    closeNotBoolean: (name: string) =>
      `Edge ${name} has a close that is not true / false. The loop is left open.`,
    closeIgnored: (name: string) =>
      `Edge ${name} has close, but it has no effect on a structure diagram (the machine routes the line).`,
    edgeUnderBox: (edge: string, box: string) =>
      `Edge ${edge} is hidden under the fill of box "${box}" (with arrows: false, lines are drawn before boxes). Set arrows: true to bring the line above the boxes.`,
    lineTooShort: (edge: string, line: string, length: string, need: string) =>
      `Edge ${edge} is drawn only ${length}px long, but line: ${line} needs ${need}px for one full dash cycle. It will look solid — make it longer, or use line: solid.`,
    endsApart: 'Move the nodes apart, or use `ends: { to: none }`.',
    endsTouching: (apart: string) =>
      `But these two nodes are only **${apart}px apart** — rooms sharing a wall, or stacked tiers, where moving them apart would make the drawing lie. Then give up on the line and let the symbol alone carry the direction (which is what is drawn now). Use \`ends: { to: none }\` if it bothers you.`,
    endsTooLong: (edge: string, length: string, need: string, advice: string) =>
      `Edge ${edge} is only ${length}px long, but its end symbols want ${need}px. They are shrunk to fit, but no line shows at all — ${advice}`,
    alignUnknown: (id: string, word: string) =>
      `Node "${id}" has align "${word}" (left / center / right). It is centred.`,
    alignIgnored: (id: string) =>
      `Node "${id}" has align, but it has no effect on a structure diagram (box size is derived from the text there).`,
    writeUnknown: (id: string, word: string) =>
      `Node "${id}" has write "${word}" (across / down). It is set horizontally.`,
    floorUnknown: (id: string, name: string) =>
      `Node "${id}" has floor "${name}", which is not listed in floors. No floor band is drawn.`,
    floorsMissing: (id: string) =>
      `Node "${id}" has a floor, but there is no floors list (list them bottom to top).`,
    verticalUnknown: (name: string, word: string) =>
      `Edge ${name} has vertical "${word}" (stair / escalator / elevator). It is not treated as a level change.`,
    verticalSameFloor: (name: string) =>
      `Edge ${name} has vertical, but both ends are on the same floor. That is not a level change.`,
    appearanceInNodes: (id: string) =>
      `Node "${id}" has appearance, but appearance belongs to pins (it has no effect under nodes).`,
    writeIgnored: (id: string) =>
      `Node "${id}" has write, but it has no effect on a structure diagram (box size is derived from the text there).`,
    styleUnknown: (id: string, name: string) =>
      `Node "${id}" has style "${name}", but styles has no such name. It is drawn without a style.`,
    styleKeyUnknown: (name: string, key: string) =>
      `styles.${name} has "${key}". A style may only hold fill (face), color (line) and hatch (pattern); position and size belong to the room.`,
    hatchUnknown: (id: string, word: string) =>
      `Node "${id}" has hatch "${word}" (none / solid / dots / lines / cross / rows / columns / grid). It is drawn plain.`,
    symbolUnknown: (id: string, word: string) =>
      `Node "${id}" has symbol "${word}". Only the words in SYMBOLS are drawn (it falls back to a rectangle).`,
    hatchIgnored: (id: string) =>
      `Node "${id}" has a hatch, but hatching is not drawn on a structure diagram. Use kind: placement.`,
    endsUnknown: (edge: string, word: string) =>
      `Edge ${edge} has ends "${word}" (one of ENDS). No symbol is drawn.`,
    lineUnknown: (edge: string, word: string) =>
      `Edge ${edge} has line "${word}" (solid / dashed / dotted / double / chain). It is drawn solid. **chain is the drafting centre line** — use it for axes of symmetry, optical axes, datum lines and cutting planes.`,
    weightUnknown: (edge: string, word: string) =>
      `Edge ${edge} has weight "${word}" (thin / normal / thick). It is drawn at the normal width.`,
    colorUnknown: (target: string, key: string) =>
      `${target} has color "${key}", but palette has no such key. No colour is applied.`,
    colorFaintCoded:
      'The code does appear as text in the drawing, so the distinction survives without colour; just check the line weight.',
    colorFaintPlain:
      'If the colour is fixed by the subject (a transit line, say), thicken the line or add a non-colour distinction.',
    colorFaintThick: ' The thinnest edge drawn in it is `weight: thick`, so **the weight side is already covered.**',
    colorFaintThin: ' The thinnest edge drawn in it is `weight: normal` or below, so **weight is not making up for it.**',
    colorFaintNodes: ' The colour is on **node outlines, not edges** — nodes have no `weight`, so thickness cannot make up for it. Separate them by `marker` or `tag` instead.',
    colorFaint: (key: string, value: string, light: number, dark: number, advice: string) =>
      `palette entry "${key}" (${value}) is too faint: the line sinks into the ground — ${light}:1 on the light ground, ${dark}:1 on the dark one (3:1 is the floor for non-text). ${advice}`,
    labelMarkdown: (id: string) =>
      `"${id || '(no id)'}" has ** in its label (nodes, edge labels and view titles alike). **Labels are plain text**, not Markdown — the asterisks are not emphasis, they are **drawn as they are**. They creep in from the Markdown used in source comments and changelogs.`,
    colorNotHex: (key: string, value: string) =>
      `palette entry "${key}" has the colour "${value}", which cannot be read. Write it as **#rrggbb** (six digits). Three digits (#a33) and colour names (red) are not accepted — they are interpreted differently wherever the drawing is pasted. The key stays, with no colour.`,
    edgeSelfOpen: (id: string) =>
      `The edge from node "${id}" to itself has no via points, so it draws a zero-length line — just an arrowhead at the node's centre. A self-edge with via points and close: true draws a closed shape (a field of view, a range, an outline).`,
    edgeFillIgnored: (edge: string) =>
      `Edge ${edge} has fill, but edges have no fill (that is nodes[].fill). **A closed loop is filled with hatch, and its colour is color** — write close: true, hatch: solid and color: <a palette key>. Nothing is filled as written.`,
    edgeHatchIgnored: (edge: string) =>
      `Edge ${edge} has a hatch, but without close: true there is no face to fill, so it does nothing.`,
    casingUnknown: (edge: string, key: string) =>
      `Edge ${edge} has casing "${key}", but palette has no such key. No casing is drawn. Write paper for a casing in the ground colour, or a palette key.`,
    hatchColorUnknown: (target: string, key: string) =>
      `${target} has hatch_color "${key}", but palette has no such key. The pattern is drawn in the outline colour as before. Write paper for the ground colour, or a palette key.`,
    hatchColorIgnored: (target: string) =>
      `${target} has hatch_color but no hatch, so it does nothing. The pattern colour applies only to a pattern drawn with hatch.`,
    offsetNotNumber: (edge: string, value: string) =>
      `Edge ${edge} has offset "${value}". Write it as a number of px (positive to the right of the direction of travel, negative to the left). It is drawn without the offset.`,
    pathsNotList: 'paths is not a list. Write free lines as a list of - id: … entries.',
    pathsIgnored:
      'There are paths (lines that belong to no node), but they are drawn only in placement drawings (kind: placement). In a structure drawing the machine decides where things go, so lines written in coordinates mean nothing.',
    pathIdMissing: (position: number) =>
      `Path ${position} has no id, so it is not drawn. The id is the key for the human's edits (pins).`,
    pathIdDuplicated: (id: string) =>
      `Two paths share the id "${id}". Only the first one is drawn, and a human edit (pins) cannot tell which line it belongs to.`,
    pathIdSharedWithNode: (id: string) =>
      `Path "${id}" has the same id as a node. A human edit (pins) cannot tell whether it is for the node or the line. Rename one of them.`,
    pathShapeMissing: (id: string) =>
      `Path "${id}" has neither points nor arc, so it has no shape and is not drawn. Write points: [ [ x, y ], … ] for a line of points, or arc: { center: [ x, y ], r, from, to } for an arc.`,
    pathShapeBoth: (id: string) =>
      `Path "${id}" has both points and arc, so its shape is ambiguous and it is not drawn. Keep one.`,
    pathPointsShort: (id: string) =>
      `Path "${id}" has fewer than two points, so it is not a line.`,
    pathPointsInvalid: (id: string) =>
      `Path "${id}" has something in points that is not a point. Write a list of [ x, y ] or { x, y }. The line is not drawn.`,
    pathArcInvalid: (id: string) =>
      `The arc of path "${id}" cannot be read. Write arc: { center: [ x, y ], r: <positive>, from: <degrees>, to: <degrees> } (0 degrees points right and angles run clockwise; from and to must differ, by at most 360). The line is not drawn.`,
    pathCloseInvalid: (id: string) =>
      `The close of path "${id}" cannot be read. It is true (closed) or false; sector (a wedge back to the centre) is only for arcs. It is drawn open.`,
    pathRibbonInvalid: (id: string, value: string) =>
      `Path "${id}" has ribbon "${value}", which is not a band width. It is drawn as a plain line. Write a positive number of px (e.g. ribbon: 18).`,
    pathHatchIgnored: (id: string) =>
      `Path "${id}" has a hatch, but it is not closed (neither close: true nor sector), so there is no face to fill and it does nothing.`,
    pathKeyIgnored: (id: string, key: string) =>
      `Path "${id}" has ${key}, which does nothing on a free line. ${key === 'via' ? 'List the points it passes through under points.' : key === 'from' || key === 'to' ? 'Its ends are the first and last points. To join two nodes, write an edge.' : 'A path takes line / weight / color / ends / curve / close / hatch / hatch_color / casing / ribbon / label.'}`,
    pinPointsInvalid: (id: string) =>
      `The points under pins "${id}" cannot be read (two or more [ x, y ] or { x, y }). The human points are not used; the line is drawn from the source.`,
    scaleUnitInvalid: (unit: string) =>
      `scale has unit "${unit}". It can be mm / m / um (μm). This unit is not used; the scale decides the unit.`,
    scaleUnitOnInch: (unit: string) =>
      `scale unit ("${unit}") only goes with a millimetre scale (scale: { mm: … }). An inch scale always writes feet and inches.`,
    dimsNotList: 'dims is not a list. Write dimensions as a list of - id: … entries.',
    dimsIgnored:
      'There are dims (dimensions between two points), but they are drawn only in placement drawings (kind: placement). In a structure drawing the machine decides where things go, so the measured points mean nothing.',
    dimIdMissing: (position: number) =>
      `Dimension ${position} has no id, so it is not drawn. The id is the key for the human's edits (pins).`,
    dimIdDuplicated: (id: string) =>
      `Two dims share the id "${id}". Only the first one is drawn.`,
    dimIdShared: (id: string) =>
      `Dimension "${id}" has the same id as a node or a path. A human edit (pins) cannot tell which one it is for. Rename it.`,
    dimEndInvalid: (id: string, key: string) =>
      `The ${key} of dimension "${id}" cannot be read. A point is [ x, y ]; a side of a box is { node: <node id>, side: left | right | top | bottom }. The dimension is not drawn.`,
    dimNodeUnknown: (id: string, node: string) =>
      `Dimension "${id}" points at a side of "${node}", which is not a node. The dimension is not drawn.`,
    dimSideMismatch: (id: string) =>
      `Dimension "${id}" does not say what to measure. A left / right side only has a horizontal position (x) and a top / bottom side only a vertical one (y); make the two sides and along agree. The dimension is not drawn.`,
    dimZeroLength: (id: string) =>
      `Dimension "${id}" measures nothing (the same point, or no distance in the direction of along). It is not drawn.`,
    dimAlongInvalid: (id: string, word: string) =>
      `Dimension "${id}" has along "${word}". It is x (the horizontal part) or y (the vertical part). It is measured as if along were omitted.`,
    dimOffsetInvalid: (id: string, word: string) =>
      `Dimension "${id}" has offset "${word}". Write a number of px (from the outside of what is measured; positive to the right of travel). It is drawn with 0.`,
    dimEndsUnknown: (id: string, word: string) =>
      `Dimension "${id}" has ends "${word}". It is arrow (the default) or tick (an oblique stroke). Arrows are drawn.`,
    dimExactInvalid: (id: string, word: string) =>
      `Dimension "${id}" has exact "${word}". For a sketch, write false (a boolean).`,
    dimSketchValue: (id: string) =>
      `Dimension "${id}" is exact: false (a sketch) but still prints the measured value (text has {} or there is no text). A value measured from a sketch is not the real size. Write your own figure in text.`,
    dimNoScale: (count: number) =>
      `There are ${count} dims but no scale, so no values are printed (only the words in text are drawn). Printing a value from an unknown scale is worse than printing none. Add scale: { mm: … }.`,
    dimTextDiffers: (id: string, text: string, value: string) =>
      `The figure in "${text}" on dimension "${id}" is more than 1% away from the ${value} measured on the drawing. Either the drawing or the figure is wrong. Fix the drawing, let the machine print the value (write {} in text), or mark a sketch with exact: false.`,
    dimKeyIgnored: (id: string, key: string) =>
      `Dimension "${id}" has ${key}, which does nothing on a dimension. ${key === 'label' ? 'Write the words in text ({} becomes the measured value).' : key === 'points' || key === 'via' ? 'The measured points go in from and to.' : 'A dimension takes id / from / to / along / offset / text / exact / ends.'}`,
    pinOffsetInvalid: (id: string) =>
      `The offset under pins "${id}" is not a number of px. The human value is not used; the dimension is drawn from the source offset.`,
    partsNotMap: 'parts is not a mapping. Write parts as parts: { <name>: { nodes: …, paths: …, dims: … } }.',
    placeNotList: 'place is not a list. Write each placement as - { part: <part name>, as: <instance name>, at: { x, y } }.',
    partsIgnored:
      'There are parts / place (parts defined once and placed many times), but they are expanded only in placement drawings (kind: placement). In a structure drawing the machine decides where things go, so the coordinates inside a part mean nothing.',
    partEmpty: (name: string) =>
      `Part "${name}" is empty (no nodes / paths / dims with an id). Placing it draws nothing.`,
    partKeyUnknown: (name: string, key: string) =>
      `Part "${name}" has ${key}, but a part takes only nodes / paths / dims. ${key === 'edges' ? 'Lines inside a part are paths (edges between placed nodes go under edges, as L1.body). ' : ''}This ${key} is not used.`,
    partNested: (name: string) =>
      `Part "${name}" tries to place a part inside itself. Parts cannot nest in this version (expansion stays one level deep). Write the contents directly.`,
    partMemberIdInvalid: (name: string, kind: string, position: number, id: string) =>
      `Item ${position} under ${kind} of part "${name}" ${id === '' ? 'has no id' : `has id "${id}", which cannot be used (. and > separate names, so they cannot appear in a member id)`}. It is not placed.`,
    partMemberIdDuplicated: (name: string, id: string) =>
      `Part "${name}" has two members with the id "${id}" (nodes / paths / dims share one set of names). Only the first one is placed.`,
    placeNth: (position: number) => `place item ${position}`,
    placeKeyUnknown: (label: string, key: string) =>
      `${label.startsWith('place') ? label : `Instance "${label}"`} has ${key}, but a placement takes only part / as / at / set / grid / rotate. ${key === 'size' ? 'The size belongs to the part. ' : ''}This ${key} is not used.`,
    placePartUnknown: (label: string, part: string) =>
      `${label.startsWith('place') ? label : `Instance "${label}"`} ${part === '' ? 'names no part' : `names part "${part}", which is not under parts`}. It is not placed.`,
    placeAsInvalid: (position: number, as: string) =>
      `place item ${position} ${as === '' ? 'has no as (the instance name)' : `has as "${as}", which cannot be used (. and > separate names)`}. Its member names (<as>.<id>) cannot be made, so it is not placed.`,
    placeAsDuplicated: (as: string) =>
      `Two place items share the as "${as}". Their member names would collide, so only the first one is placed.`,
    placeAtInvalid: (label: string) =>
      `The at of ${label.startsWith('place') ? label : `instance "${label}"`} cannot be read (numbers { x, y }). There is nowhere to put it, so it is not placed.`,
    placeGridInvalid: (label: string) =>
      `The grid of instance "${label}" cannot be read. It is { cols: <positive integer>, rows: <positive integer>, step: { x: <px>, y: <px> } }, up to 10,000 cells. It is not placed.`,
    placeRotateInvalid: (label: string, word: string) =>
      `Instance "${label}" has rotate "${word}". It can only turn 90 / 180 / 270 (clockwise). It is placed unturned.`,
    placeRotatePartial: (label: string, keys: string) =>
      `Instance "${label}" is turned, but ${keys} keep their direction (openings, solids, images, symbols, and triangles at 90 degrees). If the shape and its direction look wrong, make a separate part drawn the other way.`,
    placeSetInvalid: (label: string) =>
      `The set of instance "${label}" cannot be read. Write set: { <member id>: { <word>: <value> } }.`,
    placeSetMemberUnknown: (label: string, id: string) =>
      `The set of instance "${label}" names "${id}", which is not in the part. Nothing changes.`,
    placeSetKeyFixed: (label: string, id: string, key: string) =>
      `The set of instance "${label}" tries to change ${key} of "${id}", but the shape (id / at / size / points / arc / from / to) belongs to the part and cannot differ per instance. If the shape differs, make another part.`,
    placeIdCollision: (id: string) =>
      `The expanded name "${id}" is already the id of a node, a path or a dimension. A human edit (pins) could not tell which one it is for, so it is not placed. Rename one of them.`,
    pinInstanceKeyIgnored: (key: string, field: string) =>
      `pins "${key}" is an edit to the whole instance; only position (moving all of it) works there. ${field} is not used. To fix one member, write it under pins "${key}.<member id>".`,
    nameCrowded: (id: string) =>
      `The name on node "${id}" does not fit its box and there is no free room outside either: it either lands on something else or is cut off at the edge of the sheet. Make the box bigger, break the name with **\`\\n\`**, or shorten the text. It is NOT dropped: losing a name is worse than an overlap.`,
    adriftCell: 'In a table that leaves the row looking empty.',
    adriftNote: 'It is a note, so the overflow lands on whatever is next to it.',
    nameAdrift: (id: string, needs: number, has: number, what: string) =>
      `Node "${id}" is a wide box whose name did not fit, so it is drawn outside: the name needs ${needs}px and the box is ${has}px, so it is ${needs - has}px short. ${what} Widen the box, break the name with **\`\\n\`** (it is measured by its longest line), or shorten the text.`,
    tagHidden: (id: string) =>
      `The tag on node "${id}" does not fit its marker and is not drawn. Make the marker bigger or shorten the tag.`,
    alongVertical: 'vertically',
    alongHorizontal: 'horizontally',
    paperOverflow: (paper: string, w: number, h: number, pct: number): string =>
      `This drawing overflows the printable area of ${paper} (${w} × ${h} px), so **it is printed shrunk to ${pct}%.** To print it at the size you see on screen, fit it inside that frame (the app shows the paper frame).`,
    tooSmallOnPaper: (paper: string, mm: number): string =>
      `Printed on ${paper}, the smallest text comes out at ${mm} mm (the floor is 2.5 mm, JIS Z 8313). **The drawing is too big for the paper.** Tighten the boxes and gaps so the drawing gets smaller, or choose a bigger paper (or turn it). Enlarging only the text stretches the drawing too and changes nothing.`,
    tooSmallToPrint: (
      ratio: string,
      floor: string,
      smallest: number,
      longest: number,
      need: number,
      axis: string,
      head: string,
      tail: string,
      gapAxis: string,
      gapAt: string,
      gapTo: string,
      gapWide: string,
    ) =>
      `This drawing is too small to read even printed on A3 (smallest text ${smallest}px / longest side ${longest}px = ${ratio}; the floor is ${floor}). **Take ${Math.max(1, Math.ceil(longest - need))}px off** — a longest side of ${need}px or less fits. **The long side runs ${axis}, between "${head}" and "${tail}".** Close the gap between those two. **Do not enlarge the text** (that grows the drawing and lowers the ratio further). Tighten the tables and notes, or split the drawing.${gapAxis === '' ? '' : ` **The widest empty band is ${gapAxis} ${gapAt}-${gapTo}, ${gapWide}px wide** with nothing in it.`}`,
    tooSmallToPrintStructure: (
      ratio: string,
      floor: string,
      smallest: number,
      longest: number,
      need: number,
      ranks: number,
      perRank: number,
      fits: number,
    ) =>
      `This drawing is unreadable even printed on A3 (smallest text ${smallest}px over longest side ${longest}px = ${ratio}; the floor is ${floor}). **On a structure diagram the machine decides the positions, so moving nodes will not shrink it.** It is ${ranks} ranks across the long side at about ${perRank}px each; the longest side has to come down to ${need}px, so **cut it to ${fits} ranks** — merge nodes, or split the drawing in two.`,
    inkOverlap: (a: string, b: string, x: number, y: number) =>
      `On the sheet, ${a} and ${b} are drawn on top of each other. It is not only names: tags, dimension values, grid codes and view titles take room too. **Moving one ${x}px sideways or ${y}px vertically** clears it — which way is yours to choose.`,
    lineOverText: (edge: string, box: string, text: string, px: number) =>
      `Edge ${edge} runs ${px}px through "${text}" in the unboxed note ${box}. **Text inside a box has a frame saying it is contents; a bare note has none** — the line reads as a strike-through. Move the note, or stop the line short of it. (Short crossings are not counted: a dimension value sitting on its own dimension line is placed correctly.)`,
    codeOverBox: (code: string, box: string) =>
      `The circle of grid line ${code} is drawn over ${box}. Grid circles of a view sit outside the view, so a table or note placed there is covered. Move ${box} or move the view away.`,
    textOverlap: (a: string, b: string) =>
      `The labels of ${a} and ${b} are drawn on top of each other. A container that holds children should not repeat its name in the middle — move it to an edge cell.`,
    edgeNodeKeyIgnored: (name: string, key: string) =>
      `Edge "${name}" carries \`${key}\`, but **that word belongs to nodes**. On an edge it is dropped in silence: an edge joins two points, so it has no position, no size and no marker. Bend its route with \`via\`, style the line with \`line\` / \`weight\` / \`color\`, shape its ends with \`ends\`.`,
    nodeEdgeKeyIgnored: (id: string, key: string) =>
      `Node "${id}" carries \`${key}\`, but **that word belongs to edges**. On a node it is dropped in silence. Use \`line\` for the outline's line type (solid / dashed / dotted / chain), \`hatch\` for a fill pattern, \`color\` for the stroke colour. **There is no word for outline thickness yet** — change the line type, or show the area with \`hatch\`.`,
    viewTitleCovered: (view: string, box: string, grow: number) =>
      `The title of view "${view}" is drawn on top of "${box}". **A view title sits just below the view's bottom edge**, so anything that reaches past the height you wrote in \`size\` ends up underneath it. **Grow this view's \`size.h\` by ${grow}px, or move its contents up.**`,
    labelPlaceholder: (who: string, word: string) =>
      `The text of ${who} contains "${word}". **That is not a word of the drawing; it is the trace of a build that went wrong** (a missing argument, a number that never became a number). It is drawn as it stands, and it counts as neither a crossing nor an overlap — nothing stops you until you look at the picture. Fix the side that wrote it.`,
    labelGluedWord: (id: string, found: string) =>
      `The label of "${id}" contains **"${found}"** — a lowercase English word glued straight onto Japanese text. That is usually a draft term left untranslated (an invented word), or two parts in the wrong order. **It is drawn exactly as written.** Translate it, or put a space between the scripts. Units (mm, cm, kg) and spaced forms like "PoE の" are not flagged.`,
    circleNotSquare: (id: string, marker: string, w: number, h: number, d: number) =>
      `Node "${id}" is \`marker: ${marker}\` (a circle), but its \`size\` is ${w}x${h}, not square. **A circle takes the shorter side as its diameter**, so what gets drawn is a **${d} circle** and the ${Math.max(w, h)} you wrote is gone. Label placement and overlap still measure the ${w}x${h} box, so **empty room is left beside the circle**. Use \`marker: ellipse\` for an oval (it uses both w and h), or make \`size\` square.`,
    structureWrapOff:
      '`wrap: true` folds it, but **it can scramble the reading order** (back edges and groups both do this) — always look at the picture afterwards. If it scrambles, merge nodes to shorten the chain, or split the drawing.',
    structureWrapTried:
      '**The source says `wrap: false`.** That may be a fold that was tried and backed out, so folding is not suggested — what is left is to merge nodes to shorten the chain, or split the drawing in two.',
    /** **If you offer a way out, check whether it has already been taken.** */
    structureWrapOn:
      '**`wrap: true` is already set.** Folded, it is still this thin, so only two things are left: merge nodes to shorten the chain, or split the drawing in two.',
    structureTooThin: (ratio: string, width: number, height: number, advice: string) =>
      `This structure diagram is ${width} × ${height}px, an aspect ratio of ${ratio}. **Pasted anywhere it will be scaled to the column width**, so the thinner it is the smaller the text gets. ${advice}`,
    labelTooTallDown: (id: string, chars: number, need: number, has: number) =>
      `Node "${id}" has a ${chars}-character vertical name but the box is only ${has}px tall (it needs ${need}px). Vertical names are stacked one character at a time from the top edge, so **the overflow runs through the bottom of the box**. Raise \`size.h\` to ${need}px or shorten the name.`,
    labelTooTall: (id: string, lines: number, need: number, has: number) =>
      `Node "${id}" has a ${lines}-line name but the box is only ${has}px tall (it needs ${need}px). Lines are stacked from the middle of the box, so **the overflow spills above and below** onto whatever is there. Raise \`size.h\` to ${need}px or use fewer lines.`,
    hatchTooThin: (id: string, hatch: string, side: number) =>
      `Node "${id}" carries \`hatch: ${hatch}\`, but **its short side is only ${side}px, so not one mark is drawn** — it comes out indistinguishable from plain. Dots sit on a 9px pitch, so a face narrower than half that holds none; diagonals and cross-hatch are clipped to the face, so the thinner it is the shorter the stubs. **If you meant a line, drop \`hatch\` and set \`line\` instead**; if the pattern is meant to name a material, make the short side 9px or more.`,
    colorWithoutCode: (key: string) =>
      `Colour "${key}" carries meaning, but that code appears nowhere as text in the drawing. Colour alone fails in black and white and for colour vision deficiency. Write "${key}" as text somewhere — a legend entry is enough.`,
  },
  construct: {
    exprUnreadable: (text: string) => `Cannot read the expression: ${text}`,
    exprLeftover: (text: string) => `Leftover after the expression: ${text}`,
    parenMissing: 'A bracket is not closed.',
    dividedByZero: 'Division by zero.',
    distanceNeedsTwo: 'distance takes two points: distance(A, B).',
    unknownName: (name: string) =>
      `"${name}" is unknown. **A construction is evaluated in order**, so only names decided earlier can be used.`,
    unknownPoint: (name: string) => `There is no point "${name}". Decide it first under points.`,
    noMeeting: (a: string, b: string) =>
      `"${a}" and "${b}" do not meet (too far apart, or one is inside the other), so this point is undecided.`,
    takeMissing: (id: string) =>
      `"${id}" does not say which of the two intersections to take (take: upper / lower / left / right / first / second). **The machine will not guess** — take the other one and the drawing flips.`,
    takeUnknown: (id: string, word: string) =>
      `The take on "${id}" is "${word}" (upper / lower / left / right / first / second).`,
    unknownCircle: (name: string) => `There is no circle "${name}". Decide it first under circles.`,
    unknownShape: (name: string) =>
      `There is no shape "${name}". Define it under define, or give after the name (as) of something already placed.`,
    circleNeedsCenter: (id: string) => `Circle "${id}" has no center.`,
    duplicate: (id: string) => `"${id}" appears twice. A name can only mean one thing.`,
    pinPosition: (id: string) =>
      `Position cannot be edited in this drawing (pins.position on "${id}"). The steps decide it. **Edit the constants under let** (R and so on).`,
  },

  mermaid: {
    lossPlacement:
      'This source is a **placement drawing**: what matters is where things are, and **Mermaid has no place for positions or sizes**. What follows is a list of boxes with the geometry gone — it is not the same drawing. Export to SVG or draw.io if you need the drawing itself.',
    lossPaths: (count: number) =>
      `There are ${count} free lines (paths). Mermaid lines only run from node to node, so **they are not in this export.**`,
    lossDims: (count: number) =>
      `There are ${count} dimensions (dims). Mermaid lines only run from node to node, so **they are not in this export** (nor are their values).`,
    geometryDroppedHeading:
      'NOTE: Mermaid has nowhere to put positions, sizes, or edge waypoints.',
    geometryDroppedDetail:
      'The edits below are lost in this export. The source of truth stays in .zumen.yaml.',
  },
};

/**
 * 文言の型。**`ja` の形がそのまま契約になる。**
 *
 * `ja` に鍵を足せば `en` が型エラーになる。**足し忘れをコンパイルで止める**ため、
 * 型を手で二重に書かない。
 */
export type Catalog = typeof ja;

const catalogs: Record<Locale, Catalog> = { ja, en };

/** 指定したロケールの文言を返す。 */
export function messages(locale: Locale = defaultLocale()): Catalog {
  return catalogs[locale];
}

/**
 * いま動いている場所の環境。
 *
 * **`process` はブラウザに無い。** 既定引数で `process.env` を触ると、
 * 画面側で文言を 1 つ使った瞬間に `process is not defined` で全体が止まる
 * （2026-09-06、実際にそうなった）。
 *
 * 画面では `navigator.language` を見る。ここが利用者の設定に相当する。
 */
function ambient(): Record<string, string | undefined> {
  const runtime = globalThis as {
    process?: { env?: Record<string, string | undefined> };
    navigator?: { language?: string };
  };
  const fromProcess = runtime.process?.env;
  if (fromProcess !== undefined) return fromProcess;
  const language = runtime.navigator?.language;
  return language === undefined ? {} : { LANG: language };
}

/**
 * 環境からロケールを決める。**分からなければ日本語**。
 *
 * `ZUMEN_LOCALE` を最優先にするのは、`LANG` が意図と食い違う環境
 * （CI・Docker・SSH 越し）で、利用者が明示的に上書きできる口を残すため。
 */
export function resolveLocale(env: Record<string, string | undefined> = ambient()): Locale {
  const raw = env['ZUMEN_LOCALE'] ?? env['LC_ALL'] ?? env['LC_MESSAGES'] ?? env['LANG'] ?? '';
  const tag = raw.toLowerCase().replace('_', '-');
  for (const locale of LOCALES) {
    if (tag === locale || tag.startsWith(`${locale}-`) || tag.startsWith(`${locale}.`)) return locale;
  }
  return 'ja';
}

let cached: Locale | undefined;

/**
 * 既定のロケール。プロセスの間は変わらないものとして 1 回だけ解決する。
 *
 * **テストから環境を差し替えたいときは `resolveLocale` と `messages` を直に呼ぶ。**
 * ここに設定用の口を足すと、どこからでも書き換えられる隠れた状態になる。
 */
export function defaultLocale(): Locale {
  cached ??= resolveLocale();
  return cached;
}
