/**
 * DL ページの動き（拡大と絞り込み）。**日本語と英語のページで同じものを使う。**
 */
  // **押すと全体に出す。** 縦長の図は並べると読めないので、拡大の口を用意する。
  // `<dialog>` の既定の挙動（Esc で閉じる・背後を覆う）をそのまま使う。
  const zoom = document.getElementById('zoom');
  const big = zoom.querySelector('img');
  // **キーボードでも開ける**（2026-12-18）。それまではマウスで押すしかなく、
  // キーボードだけで動く人は拡大に届かなかった。Tab で止まり、Enter か Space で開く。
  const enlarge = document.documentElement.lang === 'ja' ? '拡大して見る：' : 'Enlarge: ';
  for (const img of document.querySelectorAll('.gallery img, .hero img')) {
    img.style.cursor = 'zoom-in';
    const open = () => {
      // **いま出ている方**を拡大する（<picture> でテーマごとに差し替わるため、
      // `src` 属性ではなく `currentSrc` を見る）。
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      zoom.showModal();
    };
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', enlarge + img.alt);
    img.addEventListener('click', open);
    img.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      open();
    });
  }

  // **種類で絞り込む。** 見本が 93 件になり、全部並べると
  // 自分に関係する 1 枚が沈む。**数を減らすのではなく、選べるようにする。**
  //
  // 2026-09-14 に分類と並びを直した。それまでは**足した順**に近く、
  // 路線図が 3 か所に散っていた（25 / 45 / 52〜54 / 71 / 78〜83）。
  // **同じものは同じ所に置く** —— 探すときは「鉄道の図」を探すのであって、
  // 「78 番」を探すのではない。
  const filters = document.querySelector('.filters');
  if (filters) {
    filters.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-pick]');
      if (button === null) return;
      const pick = button.dataset.pick;
      for (const other of filters.querySelectorAll('button')) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      for (const figure of document.querySelectorAll('.gallery figure')) {
        figure.hidden = pick !== 'all' && figure.dataset.cat !== pick;
      }
      // **見出しも一緒に隠す。** 残さないと、1 枚も無い区切りが並ぶ。
      for (const heading of document.querySelectorAll('.gallery h3.cat')) {
        heading.hidden = pick !== 'all' && heading.dataset.cat !== pick;
      }
    });
  }

  // 窓のどこを押しても閉じる。右上の「閉じる」の釦も、押せばここへ届く（2026-12-25）。
  // 閉じたあとの焦点は、<dialog> の既定の挙動で、開いた絵へ戻る。
  zoom.addEventListener('click', () => zoom.close());

  // **動く絵を止める**（2026-12-25。WCAG 2.2.2）。SVG の中の動きは <img> の外から止められないので、
  // 止めたら、組み上がった最後の段の止め絵（`*-still.svg`）へ差し替える。動かすと頭から動き直す。
  const motionWords = document.documentElement.lang === 'ja' ? ['止める', '動かす'] : ['Pause', 'Play'];
  for (const button of document.querySelectorAll('.motion-toggle')) {
    const img = button.parentElement.querySelector('img');
    const moving = img.getAttribute('src');
    const still = moving.replace(/\.svg$/, '-still.svg');
    button.hidden = false;
    button.addEventListener('click', () => {
      const stopped = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(stopped));
      button.textContent = motionWords[stopped ? 1 : 0];
      img.src = stopped ? still : moving;
    });
  }
