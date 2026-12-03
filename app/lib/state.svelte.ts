/**
 * 画面の状態。**中核（`src/`）を呼ぶ向きだけにする**（中核は画面を知らない。差し替えるものは境界の外）。
 *
 * ここに置くのは「いま何を見ているか」だけで、
 * **判断は中核が持つ**（マージ・競合・検証・計測）。
 *
 * 操作は承認に要る 8 つに限ってある。**承認に紐づかない操作は増やさない。**
 */
import { diffLines, condense, hasChange } from '../../src/diff.ts';
import type { DiffLine } from '../../src/diff.ts';
import { reviewOf, setReviewed } from '../../src/review.ts';
import type { Review } from '../../src/review.ts';
import { getPins, parse, serialize, setPin } from '../../src/format.ts';
import { kindOf } from '../../src/kind.ts';
import { pageBox } from '../../src/paper.ts';
import { layout } from '../../src/layout.ts';
import type { Placed } from '../../src/layout.ts';
import { measure } from '../../src/measure.ts';
import type { Measurement } from '../../src/measure.ts';
import { merge, resolve } from '../../src/merge.ts';
import type { Conflict } from '../../src/merge.ts';
import { hasError, validate } from '../../src/validate.ts';
import { addMarkup, markupOf, placeMarkup, removeMarkup, strokeOf } from '../../src/markup.ts';
import type { MarkupColor, MarkupWidth, PlacedMarkup, Point } from '../../src/markup.ts';

/** 赤入れの道具。`none` のときは、いつもどおり箱を掴める。 */
export type MarkupTool = 'none' | 'pen' | 'note' | 'erase';
import type { Finding } from '../../src/validate.ts';

export class Session {
  /** 正本。**書き換わるのは常にこちら**（AI の出力は提案）。 */
  text = $state('');
  /** 開いているファイルの名前。保存先が分からないときは null。 */
  name = $state<string | null>(null);
  /**
   * 開いている図の道。**殻（Tauri）の中でだけ分かる。**
   *
   * ブラウザで開いたときは名前しか無い。エージェントへ
   * 「どの図を映しているか」を伝えるのに要る。
   */
  path = $state<string | null>(null);
  /** 保存していない変更があるか。 */
  dirty = $state(false);

  placed = $state<Placed | null>(null);
  findings = $state<Finding[]>([]);
  conflicts = $state<Conflict[]>([]);
  selected = $state<string | null>(null);

  /**
   * 提案を当てた結果。**まだ正本に入れていない。**
   * 適用してから見せるのでは、承認ではなく事後報告になる（8 操作の 6）。
   */
  pending = $state<{ text: string; conflicts: Conflict[] } | null>(null);

  /**
   * **赤入れ**（仕様 §3.7、D46）。図には効かない、人へ伝えるための手書きと付箋。
   * 道具を選んでいる間は、箱を掴まない・紙を動かさない（ペンの線と取り違えないため）。
   */
  markupTool = $state<MarkupTool>('none');
  markupColor = $state<MarkupColor>('red');
  markupWidth = $state<MarkupWidth>('normal');
  /** 赤入れを見せるか。**隠しても消えない**（正本には残る）。 */
  showMarkup = $state(true);

  zoom = $state(1);
  panX = $state(0);
  panY = $state(0);

  /**
   * 画面（canvas）の大きさ。`Canvas.svelte` が測って渡す。
   *
   * **図を画面に収めるのに要る。** 開いた直後に等倍・原点のままだと、
   * 少し大きい図は**切れたまま出る** —— 最初に見る画面がそれになる。
   */
  view = $state({ w: 0, h: 0 });

  /**
   * 人が拡大・移動したか。
   *
   * **人が動かしたあとに、勝手に収め直さない。** 窓の大きさが変わったときの
   * 収め直しは、まだ人が触っていないときだけにする（手直しを壊さないのと同じ考え）。
   */
  #touched = false;

  /** 最後に測った大きさ。**比べるためだけ**なので、リアクティブにしない。 */
  #lastW = 0;
  #lastH = 0;

  /**
   * 戻る／進むのための控え。**正本のテキストをそのまま積む。**
   *
   * 当初は「Undo は作らない。正本が Git にあるので二重管理になる」と決めていた。
   * **自動保存を入れると判断が変わる** — 保存しないという逃げ道が消えるので、
   * 取り消しが要る。
   *
   * 二重管理にならないのは、**積むのが正本そのもの**だから。
   * 作図操作の履歴ではないので、正本と食い違いようがない。
   * 持続もしない（開き直せば消える）。**残る記録は Git のほう。**
   */
  #past: string[] = [];
  #future: string[] = [];

  /** 控えの上限。**無限に持たない。** 古いものは落とす。 */
  static readonly HISTORY = 100;

  get canUndo(): boolean {
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  /** 戻る／進むが押せるかを画面へ出すための印。 */
  historyVersion = $state(0);

  /** これから正本を変える、という記録。**変える直前に呼ぶ。** */
  #remember(): void {
    this.#past.push(this.text);
    if (this.#past.length > Session.HISTORY) this.#past.shift();
    // 新しく変えたら、進む先は消える（分岐を作らない）。
    this.#future = [];
    this.historyVersion += 1;
  }

  /** 検証で読めないと出たか。 */
  get broken(): boolean {
    return hasError(this.findings);
  }

  /** 「9 割」の数字（自力率）。読めない図では出さない。 */
  get measurement(): Measurement | null {
    if (this.text === '' || this.broken) return null;
    try {
      return measure(this.text);
    } catch {
      return null;
    }
  }

  /** 適用前の差分。変わっていなければ空。 */
  get diff(): DiffLine[] {
    if (this.pending === null) return [];
    const lines = diffLines(this.text, this.pending.text);
    return hasChange(lines) ? condense(lines) : [];
  }

  async load(text: string, name: string | null): Promise<void> {
    // 別の図を開いたら、控えは持ち越さない。**別の図の履歴は別。**
    this.#past = [];
    this.#future = [];
    this.historyVersion += 1;
    this.text = text;
    this.name = name;
    this.dirty = false;
    this.pending = null;
    this.#proposal = null;
    this.conflicts = [];
    this.selected = null;
    // **別の図を開いたら、また収める。** 前の図の見え方を持ち越さない。
    this.#touched = false;
    await this.refresh();
    this.fit();
  }

  /** 正本から、描くものと指摘を作り直す。 */
  async refresh(): Promise<void> {
    this.findings = this.text === '' ? [] : validate(this.text);
    if (this.text === '' || this.broken) {
      this.placed = null;
      return;
    }
    this.placed = await layout(this.text);
  }

  /**
   * **平面図として描くか**（`kind: placement`）。
   *
   * 2026-09-16。画面と書き出しで**別の絵**が出ていた —— 模様も副題も壁の厚みも
   * 建具も、画面には無かった。**人が承認するのは画面のほう**なので、
   * 見ていないものを承認させていたことになる。
   */
  get plan(): boolean {
    return this.text !== '' && kindOf(this.text) === 'placement';
  }

  /** 人がこの図を見たか（仕様 §3.5）。 */
  get review(): Review {
    return this.text === '' ? { reviewed: false, at: null, stale: false } : reviewOf(this.text);
  }

  /**
   * **人が「見た」と印を付けた。**
   *
   * **この口は画面にしか無い。** MCP にも `src/tools.ts` にも開けていない。
   * 開けた瞬間、**AI が自分の絵を自分で承認できる**（AI が採用する口を開けないのと同じ理由）。
   *
   * ここを押せるのは、**画面に図が出ている人だけ**。それが唯一の担保。
   */
  async markReviewed(): Promise<void> {
    if (this.text === '' || this.broken) return;
    this.#remember();
    this.text = setReviewed(this.text);
    this.dirty = true;
    await this.refresh();
  }

  /**
   * 人が要素を動かした（8 操作の 4）。
   *
   * **これが人の手直しの最小形。** 結果は `pins.position` に入り、
   * 次の提案でも壊れない（提案は人の正本へマージする）。
   */
  async place(id: string, x: number, y: number): Promise<void> {
    this.#remember();
    const doc = parse(this.text);
    const pin = getPins(doc)[id] ?? {};
    setPin(doc, id, { ...pin, position: { x: Math.round(x), y: Math.round(y) } });
    this.text = serialize(doc);
    this.dirty = true;
    await this.refresh();
  }

  /**
   * 提案を受け取る（8 操作の 5）。**当てた結果を作るだけで、正本は変えない。**
   *
   * v0 では AI の API を呼ばない。**鍵の投入は人の作業**。
   */
  propose(proposalText: string): void {
    this.#proposal = proposalText;
    this.pending = merge(this.text, proposalText);
  }

  /** 受け取った提案の原文（入れる直前に、いまの正本へ当て直すため）。 */
  #proposal: string | null = null;

  /** 差分を見たうえで、人が入れると決めた。 */
  async applyPending(): Promise<void> {
    if (this.pending === null) return;
    // **入れる直前に、いまの正本へ当て直す**（2026-12-03）。
    // 差分を見ている間に人が箱を動かすと、受け取った時点の結果で上書きして、その手直しが消えていた。
    const result = this.#proposal === null ? this.pending : merge(this.text, this.#proposal);
    this.#remember();
    this.text = result.text;
    this.conflicts = result.conflicts;
    this.pending = null;
    this.#proposal = null;
    this.dirty = true;
    await this.refresh();
  }

  discardPending(): void {
    this.pending = null;
    this.#proposal = null;
  }

  /**
   * 競合を決着させる（8 操作の 7）。
   *
   * **決めた結果は正本へ書く。** 実行中の変数に持つと、
   * 次に開いたときに同じことを聞き直す（S1 の判定基準 3.3）。
   */
  async decide(conflict: Conflict, choice: 'human' | 'ai'): Promise<void> {
    this.#remember();
    this.text = resolve(this.text, conflict, choice);
    this.conflicts = this.conflicts.filter((item) => item !== conflict);
    this.dirty = true;
    await this.refresh();
  }

  /**
   * 1 つ戻る。**正本を 1 つ前のテキストへ差し替えるだけ。**
   *
   * 競合の一覧は作り直さない（戻した先の正本に対する競合は、
   * その時点で分かっているものと違うため）。**分からないものを作らない。**
   */
  async undo(): Promise<void> {
    const previous = this.#past.pop();
    if (previous === undefined) return;
    this.#future.push(this.text);
    this.text = previous;
    this.dirty = true;
    this.historyVersion += 1;
    await this.refresh();
  }

  /** 1 つ進む。 */
  async redo(): Promise<void> {
    const next = this.#future.pop();
    if (next === undefined) return;
    this.#past.push(this.text);
    this.text = next;
    this.dirty = true;
    this.historyVersion += 1;
    await this.refresh();
  }

  /** 紙の上の赤入れ。箱に結んだものは箱の今の位置から測る。 */
  get markup(): PlacedMarkup[] {
    if (this.text === '' || this.broken || this.placed === null) return [];
    try {
      return placeMarkup(markupOf(parse(this.text).doc.toJSON()?.markup), this.placed.boxes);
    } catch {
      return [];
    }
  }

  /**
   * 書き始めた点の下にある箱（いちばん上のもの）。**そこに結ぶ** —— 箱が動いても赤入れがついていく。
   * 箱の外なら紙の座標のまま。
   */
  #boxAt(p: Point): { id: string; x: number; y: number } | null {
    const boxes = this.placed?.boxes ?? [];
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b;
    }
    return null;
  }

  /** ペンで 1 本引いた（紙の座標の点の並び）。 */
  async addInk(raw: Point[]): Promise<void> {
    if (raw.length < 2 || this.broken) return;
    const box = this.#boxAt(raw[0]);
    const local = raw.map((p) => (box === null ? p : { x: p.x - box.x, y: p.y - box.y }));
    const points = strokeOf(local);
    if (points.length < 2) return;
    this.#remember();
    this.text = addMarkup(this.text, { kind: 'ink', points, color: this.markupColor, width: this.markupWidth, on: box?.id ?? null });
    this.dirty = true;
    await this.refresh();
  }

  /** 付箋を貼った。 */
  async addNote(text: string, at: Point): Promise<void> {
    const body = text.trim();
    if (body === '' || this.broken) return;
    const box = this.#boxAt(at);
    const local = box === null ? at : { x: at.x - box.x, y: at.y - box.y };
    this.#remember();
    this.text = addMarkup(this.text, { kind: 'note', text: body, at: local, color: this.markupColor, width: 'normal', on: box?.id ?? null });
    this.dirty = true;
    await this.refresh();
  }

  /** 赤入れを 1 件消した（正本の中の何件目か）。 */
  async eraseMarkup(index: number): Promise<void> {
    this.#remember();
    this.text = removeMarkup(this.text, index);
    this.dirty = true;
    await this.refresh();
  }

  /** 選ぶ（8 操作の 3）。同じものを押したら外す。 */
  select(id: string | null): void {
    this.selected = this.selected === id ? null : id;
  }

  /** 見る（8 操作の 2）。**編集ではなく閲覧。** */
  zoomBy(factor: number): void {
    this.zoom = Math.min(4, Math.max(0.2, this.zoom * factor));
    this.#touched = true;
  }

  panBy(dx: number, dy: number): void {
    this.panX += dx;
    this.panY += dy;
    this.#touched = true;
  }

  /** 等倍に戻す。**人が明示的に押したときだけ。** */
  resetView(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.#touched = true;
  }

  /**
   * 画面の大きさを受け取る（`Canvas.svelte` から）。
   *
   * **まだ人が触っていなければ、そのたびに収め直す。**
   * 窓を広げたのに図が隅に寄ったまま、ということが起きない。
   */
  setView(w: number, h: number): void {
    // **同じ大きさなら何もしない。** 収め直すと図の見え方が変わり、
    // それがまた測り直しを呼ぶ —— 1px 未満のゆらぎで回り続ける。
    if (Math.abs(w - this.#lastW) < 1 && Math.abs(h - this.#lastH) < 1) return;
    this.#lastW = w;
    this.#lastH = h;
    this.view = { w, h };
    if (!this.#touched) this.fit();
  }

  /**
   * 図ぜんぶが見える大きさにする（8 操作の 2「見る」）。
   *
   * **拡大はしない。** 小さい図を引き伸ばすと、線の太さの意味が変わる
   * （人の指定は太さで示している。`DESIGN.md` §2.3）。
   */
  fit(): void {
    const placed = this.placed;
    if (placed === null || this.view.w === 0 || this.view.h === 0) return;
    const PAD = 24;
    // **紙を決めた図は、紙ぜんたいを見せる**（紙から逆算して作るので、枠が見えないと意味が無い）。
    // 紙の上に名前を書くぶん、上を少し空ける。
    const frame =
      placed.paper == null
        ? { x: 0, y: 0, w: placed.width, h: placed.height }
        : (() => {
            const page = pageBox(placed.paper, placed.width, placed.height);
            return { x: page.x, y: page.y - 24, w: page.w, h: page.h + 24 };
          })();
    const scale = Math.min((this.view.w - PAD * 2) / frame.w, (this.view.h - PAD * 2) / frame.h, 1);
    this.zoom = Math.min(4, Math.max(0.2, scale));
    this.panX = (this.view.w - frame.w * this.zoom) / 2 - frame.x * this.zoom;
    this.panY = (this.view.h - frame.h * this.zoom) / 2 - frame.y * this.zoom;
    // **収めたら「触っていない」に戻す。** 窓の大きさが変わったら、また収める。
    this.#touched = false;
  }
}
