/**
 * **撮る範囲と縦横比を、図のいちばん外の `<svg>` の viewBox から決める**（`scripts/shot.mjs` が使う）。
 *
 * 紙を決めた図（`paper`）の viewBox は余白のぶん負の数から始まる（`-37.8 -37.8 1587.4 1122.5`）。
 * 以前は `viewBox="0 0 …"` の形だけを探していたので、紙の図では `--crop` も縦横比も黙って効かず、
 * 正方形の窓に小さく撮れていた。中の模様（`<pattern viewBox="0 0 10 10">`）を拾わないよう、外の `<svg>` の開きタグだけを見る。
 *
 * @param {string} svg
 * @param {number[] | null} crop `[x, y, w, h]`（図の座標）。null なら図ぜんたい
 * @returns {{ svg: string, ratio: number }} 差し替えた SVG と、高さ ÷ 幅
 */
export function framed(svg, crop) {
  const open = /<svg\b[^>]*>/.exec(svg);
  if (open === null) return { svg, ratio: 1 };
  const box = /viewBox="(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)"/.exec(open[0]);
  const usable = crop !== null && crop.length === 4 && !crop.some(Number.isNaN);
  if (box === null) return { svg, ratio: usable ? crop[3] / crop[2] : 1 };
  if (!usable) return { svg, ratio: Number(box[4]) / Number(box[3]) };
  const tag = open[0].replace(box[0], `viewBox="${crop.join(' ')}"`);
  return { svg: svg.slice(0, open.index) + tag + svg.slice(open.index + open[0].length), ratio: crop[3] / crop[2] };
}
