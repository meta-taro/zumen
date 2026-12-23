/**
 * **印刷する 1 枚を、その場で描き直す**（印刷プレビューと［印刷］。2026-12-23）。
 *
 * 画面の配置（`Session.placed`）は、正本を書き換えたときにしか作り直さない。そのまま刷ると、
 * 規則票（`basis`）で描いた図の下端の「書き出し <日付>」と期限切れの帯が、**図を開いた日のまま**になる
 * （12/23 に開いて、編集しないまま 12/24 に刷ると「書き出し 2026-12-23」）。
 * 刷る直前に正本から配置を作り直し、今日の日付で描く。
 */
import type { BasisOptions } from '../../src/basis.ts';
import { layout } from '../../src/layout.ts';
import { render } from '../../src/render.ts';

/** 刷る絵（ライト）。`options.today` を渡さなければ手元の時計の今日。 */
export async function printSheet(text: string, plan: boolean, options: BasisOptions = {}): Promise<string> {
  return render(await layout(text, new Map(), options), 'light', 'safe', plan);
}
