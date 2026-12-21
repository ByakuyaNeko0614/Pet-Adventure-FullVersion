'use strict';
/* ===== 美術組｜像素介面：夥伴手札（開始）=====
   夥伴手札 v7 粗顆粒（只在 hatch.html 用）
   hatch.js 照舊把 #pet-list、#pet-detail 填好；這裡只負責：
   相簿／夥伴那頁切換、把 DOM 標上像素圖要用的屬性、打開和翻頁動畫、點書外面收起來。 */
(() => {
  const $ = id => document.getElementById(id);
  const details = $('home-management'), sheet = $('journal'), book = $('journal-book');
  const list = $('pet-list'), detail = $('pet-detail');
  const SPECIES = ['fox', 'cat', 'dragon', 'rabbit'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- v7 定案的翻頁畫法（journal_v7_粗顆粒.py 的 warp）----------
  // 第 i 格（1～12，每格 60ms）角度 θ = π·ease(i/12)；翻動那張紙寬 = 211·|cos θ|，以書背為軸；
  // 離書背越遠越高（最多高 10%，以頁面 y 145 為中心）；過 90 度後看到的是那張紙的背面。
  const SP = 210, PW = 211, PH = 310, YC = 145, LIFT = 17, F = 60;
  const SHIFT = 97;   // 合起來那本的中心到書背的距離（定案腳本 shift0，量定案影格得到）
  const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const unit = () => window.PixelUnit?.() || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 2;   // 美術組｜像素介面（效能）：用記住的 --u，不每次讀樣式
  const flipAt = i => { const th = Math.PI * ease(i / 12); return { c: Math.cos(th), g: 0.10 * Math.sin(th) }; };
  // 定案腳本是 Python 的 round()：剛好 .5 時取偶數（第 6 格 52.5 → 52），JS 的 Math.round 會變 53，所以自己照做
  const rnd = v => { const f = Math.floor(v); return Math.abs(v - f - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(v); };
  // 寬度算出來是 0 格（第 6 格剛好 90 度，紙是側面）就不畫，跟定案腳本的 if w > 0 一樣
  const shows = c => rnd(PW * Math.abs(c)) > 0;
  // 把 [sx, sx+211] × [0, 310] 這塊（美術格）對到四個角 p = [左上, 右上, 右下, 左下]（美術格）→ CSS matrix3d（transform-origin 0 0）
  function quad(sx, p, u) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p.map(([x, y]) => [x * u, y * u]);
    const ax = x0 - x1 + x2 - x3, ay = y0 - y1 + y2 - y3;
    let a, b, c, d, e, f, g = 0, h = 0;
    if (Math.abs(ax) < 1e-9 && Math.abs(ay) < 1e-9) { a = x1 - x0; b = x3 - x0; c = x0; d = y1 - y0; e = y3 - y0; f = y0; }
    else {
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
      g = (ax * dy2 - dx2 * ay) / den; h = (dx1 * ay - ax * dy1) / den;
      a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
    }
    const W = PW * u, H = PH * u, ox = sx * u;                       // 元素座標 → 單位正方形：((x-ox)/W, y/H)
    const m = [[a / W, b / H, c - a * ox / W], [d / W, e / H, f - d * ox / W], [g / W, h / H, 1 - g * ox / W]];
    return `matrix3d(${[m[0][0], m[1][0], 0, m[2][0], m[0][1], m[1][1], 0, m[2][1], 0, 0, 1, 0, m[0][2], m[1][2], 0, m[2][2]].map(v => +v.toFixed(6)).join(',')})`;
  }
  // 正面（右頁那張紙，軸在左＝書背 hx）／背面（左頁那張紙，軸在右＝書背 hx+1）
  const front = (hx, c, g, dy) => { const w = rnd(PW * c); return [[hx, dy], [hx + w, dy - YC * g], [hx + w, dy + PH + (PH - YC) * g], [hx, dy + PH]]; };
  const back = (hx, c, g, dy) => { const w = rnd(PW * -c); return [[hx + 1 - w, dy - YC * g], [hx + 1, dy], [hx + 1, dy + PH], [hx + 1 - w, dy + PH + (PH - YC) * g]]; };
  // 複製書裡的內容（照當時的相簿／夥伴頁），疊在書上做翻動的那張紙；只露出 clip 那一半
  function copyLayer(mode, clip) {
    const layer = document.createElement('div');
    layer.className = 'journal-turn'; layer.dataset.mode = mode; layer.setAttribute('aria-hidden', 'true');
    refill(layer);
    layer.style.clipPath = clip;
    book.querySelector('.journal-flip').before(layer);
    watch.observe(list, { childList: true, subtree: true, attributes: true, characterData: true });
    watch.observe(detail, { childList: true, subtree: true, attributes: true, characterData: true });
    return layer;
  }
  function refill(layer) {
    layer.replaceChildren(...[...book.querySelectorAll(':scope > :is(.journal-bg, .journal-tab, .section-head, #pet-list, #pet-detail)')].map(el => el.cloneNode(true)));
  }
  // 點照片時 hatch.js 會先把按鍵設成「處理中」（半透明）再畫一次；翻動中的那張紙跟著換成處理完的樣子，不會整頁半透明
  const watch = new MutationObserver(() => book.querySelectorAll('.journal-turn').forEach(refill));
  const LEFT = u => `inset(0 ${(421 - PW) * u}px 0 0)`, RIGHT = u => `inset(0 0 0 ${SP * u}px)`;
  let turning = [];
  function stopTurn() { watch.disconnect(); for (const a of turning) a.cancel(); turning = []; book.querySelectorAll('.journal-turn').forEach(n => n.remove()); book.classList.remove('opening', 'turning'); }
  const step = (frames) => frames.map(k => ({ ...k, easing: 'step-end' }));

  // 點照片翻到夥伴那頁／點「相簿」翻回來：照片按下放開後 0.1 秒開始翻 12 格
  function turnPage(from, to) {
    stopTurn();
    const u = unit(), total = 100 + 11 * F;
    const under = copyLayer(from, LEFT(u));                         // 舊的左頁先蓋著，最後一格才換成新的
    const old = copyLayer(from, RIGHT(u));                          // 翻動那張紙的正面＝舊的右頁
    sheet.dataset.mode = to;
    const nu = copyLayer(to, LEFT(u));                              // 背面＝新的左頁
    book.classList.add('turning');
    const fOld = [{ offset: 0, transform: 'none', visibility: 'visible' }], fNew = [{ offset: 0, transform: 'none', visibility: 'hidden' }];
    const fUnder = [{ offset: 0, clipPath: LEFT(u) }];
    for (let i = 1; i <= 12; i += 1) {
      const { c, g } = flipAt(i), o = (100 + (i - 1) * F) / total;
      fOld.push(c > 0 && shows(c) ? { offset: o, transform: quad(SP, front(SP, c, g, 0), u), visibility: 'visible' } : { offset: o, transform: 'none', visibility: 'hidden' });
      fNew.push(c < 0 && shows(c) ? { offset: o, transform: quad(0, back(SP, c, g, 0), u), visibility: 'visible' } : { offset: o, transform: 'none', visibility: 'hidden' });
      if (i === 7) fUnder.push({ offset: o, clipPath: `inset(${37 * u}px ${(421 - PW) * u}px 0 0)` });   // 過 90 度：上緣分頁換成新的
    }
    fUnder.push({ offset: 1, clipPath: `inset(${37 * u}px ${(421 - PW) * u}px 0 0)` });
    const opt = { duration: total, fill: 'forwards' };
    turning = [old.animate(step(fOld), opt), nu.animate(step(fNew), opt), under.animate(step(fUnder), opt)];
    turning[0].onfinish = () => stopTurn();
  }

  function setMode(mode, animate) {
    if (mode === 'page' && !detail.querySelector('.pet-profile')) mode = 'album';
    const from = sheet.dataset.mode;
    if (from === mode) return;
    if (animate && !reduce && details.open) turnPage(from, mode);
    else sheet.dataset.mode = mode;
  }

  // 打開：合起來的書從下面滑到正中間（8 格：40ms×7＋停 250ms，背景一起變暗）→ 封面往左掀開（12 格×60ms），書同時往右移到書背在畫面正中
  function playOpen() {
    stopTurn();
    const u = unit(), total = 530 + 11 * F;
    const DY = [222, 140, 81, 42, 18, 5, 1, 0], DIM = [0.330, 0.578, 0.756, 0.875, 0.947, 0.984, 0.998, 1];
    const fBook = [], fDim = [], fCover = [{ offset: 0, transform: 'none', visibility: 'visible' }], fSwing = [{ offset: 0, transform: 'none', visibility: 'hidden' }];
    DY.forEach((dy, k) => { const o = 40 * k / total; fBook.push({ offset: o, transform: `translate(${-SHIFT * u}px, ${dy * u}px)` }); fDim.push({ offset: o, opacity: DIM[k] }); });
    const swing = copyLayer('album', LEFT(u));
    for (let i = 1; i <= 12; i += 1) {
      const { c, g } = flipAt(i), o = (530 + (i - 1) * F) / total;
      fBook.push({ offset: o, transform: i === 12 ? 'none' : `translate(${-rnd(SHIFT * (1 - ease(i / 12))) * u}px, 0px)` });
      fCover.push(c > 0 && shows(c) ? { offset: o, transform: quad(0, front(0, c, g, rnd(LIFT * (1 - c) / 2)), u), visibility: 'visible' } : { offset: o, transform: 'none', visibility: 'hidden' });
      fSwing.push(c < 0 && shows(c) ? { offset: o, transform: quad(0, back(SP, c, g, -rnd(LIFT * (1 + c) / 2)), u), visibility: 'visible' } : { offset: o, transform: 'none', visibility: 'hidden' });
    }
    book.classList.add('opening');
    const opt = { duration: total, fill: 'forwards' };
    const cover = book.querySelector('.journal-cover'), dim = $('journal-dim');
    turning = [book.animate(step(fBook), opt), cover.animate(step(fCover), opt), swing.animate(step(fSwing), opt), dim.animate(step(fDim), { duration: total, fill: 'backwards' })];
    turning[0].onfinish = () => stopTurn();
  }

  // ---------- 字照定案擺 ----------
  // 定案腳本（put_c）是一個字一個字畫（字距 1 格），再把字實際畫到的範圍（墨）在框裡置中、無條件捨去。
  // 網頁排字是照字寬排，左右空白跟墨不一樣 → 用 canvas 一個字一個字量墨，算出要往右推幾格。
  const F9 = 'bold 10px "BoutiqueBitmap9x9"';
  const inkCtx = document.createElement('canvas').getContext('2d');
  if ('fontKerning' in inkCtx) inkCtx.fontKerning = 'none';
  function ink9(text, track = 1) {
    if (!text || !document.fonts || !document.fonts.check(F9, text)) return null;
    inkCtx.font = F9;
    let x = 0, L = Infinity, R = -Infinity, A = 0;
    for (const ch of text) {
      const m = inkCtx.measureText(ch);
      if (ch.trim()) { L = Math.min(L, x - m.actualBoundingBoxLeft); R = Math.max(R, x + m.actualBoundingBoxRight); A = Math.max(A, m.actualBoundingBoxAscent); }
      x += m.width + track;
    }
    return L === Infinity ? null : { l: Math.round(L), w: Math.round(R - L), asc: Math.round(A), adv: Math.round(x) };
  }
  const setVarIf = (el, n, v) => { if (el && el.style.getPropertyValue(n) !== v) el.style.setProperty(n, v); };
  // 相簿右頁標題「已有 n / 24 隻」：框是右頁 224～383（寬 160）
  function fitCount() {
    const el = $('pet-count');
    const k = el && ink9('已有 ' + el.textContent + ' 隻');
    if (k) setVarIf(el, '--cx', String(Math.floor((160 - k.w) / 2) - k.l));
  }
  // 照片下緣的名字：框是照片按鍵裡 2～34（寬 33；照片在按鍵圖裡從第 1 格開始，按鍵 39 寬含相片角和影子格）
  function fitNames() {
    list.querySelectorAll('.pet-tab span:not(.pet-art)').forEach(s => {
      const k = ink9(s.textContent);
      if (k) setVarIf(s, '--nx', String(2 + Math.floor((33 - k.w) / 2) - k.l));
    });
  }
  { const c = $('pet-count'); if (c) new MutationObserver(fitCount).observe(c, { childList: true, characterData: true, subtree: true }); }
  document.fonts?.ready.then(() => { fitCount(); fitNames(); });
  document.fonts?.ready.then(() => tagList());   // 美術組｜像素介面：字型好了再量一次名字長度

  // 名字太長：照片寬只放得下 3 個字，後面補 ...
  function shortName(name, max) { return [...name].length > max ? [...name].slice(0, max - 1).join('') + '...' : name; }

  function tagList() {
    list.querySelectorAll('.pet-tab').forEach(btn => {
      const art = btn.querySelector('.pet-art');
      const sp = SPECIES.find(s => art && art.classList.contains(s)) || 'fox';
      if (btn.dataset.species !== sp) btn.dataset.species = sp;
      const label = btn.querySelector('span:not(.pet-art)');
      if (label) {
        const full = label.dataset.full || label.textContent;
        if (label.dataset.full !== full) label.dataset.full = full;
        // 美術組｜像素介面：照片名字框 33 格寬 → 照實際字寬量，放不下保留開頭接「...」（字型還沒好先用 3 個字的舊做法）
        const shown = window.PixelFitName?.(full, 33) ?? shortName(full, 3);
        if (label.getAttribute('aria-label') !== full) label.setAttribute('aria-label', full);
        if (label.textContent !== shown) label.textContent = shown;
        if (btn.title !== full) btn.title = full;
      }
    });
    fitNames();
    const n = list.querySelectorAll('.pet-tab').length;
    const before = Number(sheet.dataset.count || n);
    if (sheet.dataset.count !== String(n)) sheet.dataset.count = n;
    if (n < before && released) {       // 放生之後回到相簿
      setMode('album', true);
      UI.message(`已放生${released}`);
      released = '';
    }
  }

  // 夥伴那頁：把 hatch.js 畫好的內容整理成手札的擺法（只在整頁重畫後做一次）
  function tagDetail() {
    const profile = detail.querySelector('.pet-profile');
    if (!profile || profile.dataset.journal) return;
    profile.dataset.journal = '1';
    const avatar = profile.querySelector('.avatar');
    const sp = SPECIES.find(s => avatar && avatar.classList.contains(s)) || 'fox';
    detail.dataset.species = sp;
    // 「狐狸 · 穩重型 · Lv. 3」→ 第一行「狐狸 · Lv 3」，性格另起一行做成小牌
    const line = profile.querySelector('.profile-name p');
    const tip = line && line.querySelector('.pet-tip');
    if (line && tip) {
      const row = document.createElement('div');
      row.className = 'journal-personality';
      const lab = document.createElement('span'); lab.className = 'journal-label'; lab.textContent = '性格';
      row.append(lab, tip);
      const text = line.textContent.replace(/\s*·\s*·\s*/, ' · ').replace('Lv. ', 'Lv ').trim();
      line.textContent = text;
      line.after(row);
    }
    const pill = profile.querySelector(':scope > .pill');
    if (pill) {
      const away = pill.classList.contains('live');
      pill.textContent = away ? '所在地：探險中' : '所在地：' + pill.textContent.replace(/^\S+\s/, '');
    }
    const ability = detail.querySelector(':scope > .fine-print');
    if (ability) ability.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/^[\s　]+/, ''); });
    const ivs = detail.querySelector('.individual-values');
    if (ivs) {
      ivs.open = true;
      ivs.querySelectorAll('.individual-stat').forEach(card => {
        const strong = card.querySelector('strong'), small = card.querySelector('small');
        const m = strong && strong.textContent.match(/^(\S+?)天賦\s*(\d+)\s*\/\s*(\d+)/);
        if (m) {
          card.style.setProperty('--n', Math.floor(Number(m[2]) / 5));
          strong.innerHTML = '';
          const a = document.createElement('span'); a.className = 'iv-name'; a.textContent = m[1];
          const b = document.createElement('span'); b.className = 'iv-bar';
          const c = document.createElement('span'); c.className = 'iv-value'; c.textContent = `${m[2]}/${m[3]}`;
          strong.append(a, b, c);
        }
        if (small) small.textContent = small.textContent.replace(/\s*·\s*建議 Lv\.\s*\d+/, '');
      });
      const train = ivs.querySelector('a[href*="shop"]');
      if (train) { train.className = 'journal-train'; detail.append(train); }
    }
    const edit = detail.querySelector('.edit-pet');
    if (edit) {
      edit.open = true;
      const note = edit.querySelector('.fine-print');
      const remove = edit.querySelector('.danger');
      if (note && remove) remove.title = note.textContent;
    }
  }

  // ---------- 夥伴那頁：字和小牌照定案擺（journal_v7_粗顆粒.py 的 pet_page；座標是書的美術格，頁頂 PT = 35） ----------
  // 定案 put(字, x, y)：字的「墨」左上角在 (x, y)、字距 1 格；數字靠右＝墨的右緣在 RX1 = 383。
  // 網頁的字是照行高排的（9×9 字型中文的墨在行頂下 1 格、英數下 2 格），這裡量出墨在哪，用 translate 推到定案位置。
  const LX0 = 37, LX1 = 196, RX0 = 224, RX1 = 383;
  const bookRect = () => book.getBoundingClientRect();
  function placeInk(el, x, y, right = false) {
    if (!el) return;
    const k = ink9(el.textContent.replace(/ /g, right ? '' : ' '));
    if (!k) return;
    if (el.style.translate) el.style.translate = '';
    const u = unit(), b = bookRect(), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const px = v => (parseFloat(v) || 0) / u;
    const lh = px(cs.lineHeight);
    const inkTop = (r.top - b.top) / u + px(cs.borderTopWidth) + px(cs.paddingTop) + (lh - 11) / 2 + (8 - k.asc);
    const inkX = right ? (r.right - b.left) / u - px(cs.paddingRight) - k.adv + k.l + k.w - 1
                       : (r.left - b.left) / u + px(cs.borderLeftWidth) + px(cs.paddingLeft) + px(cs.textIndent) + k.l;
    const dx = Math.round(x - inkX), dy = Math.round(y - inkTop);
    const v = dx || dy ? `calc(${dx} * var(--u)) calc(${dy} * var(--u))` : '';
    if (el.style.translate !== v) el.style.translate = v;
  }
  // 小牌（定案 chip）：寬＝字的墨寬＋pad，字的墨在牌裡 (2 + (pad-4)//2, 3)；牌框是 4 格寬的九宮格邊
  function fitChip(btn, pad) {
    const k = btn && ink9(btn.textContent);
    if (!k) return null;
    setVarIf(btn, '--cw', String(k.w + pad));
    setVarIf(btn, '--ci', String(2 + Math.floor((pad - 4) / 2) - 4 - k.l));
    return k.w + pad;
  }
  function fitDetail() {
    const profile = detail.querySelector('.pet-profile');
    if (!profile) return;
    const Y = o => 35 + o;
    placeInk(profile.querySelector('.profile-name h3'), 87, Y(30));
    placeInk(profile.querySelector('.profile-name p'), 87, Y(42));
    placeInk(profile.querySelector('.journal-label'), 87, Y(57));
    fitChip(profile.querySelector('.journal-personality .pet-tip-label'), 10);
    placeInk(profile.querySelector(':scope > .pill'), LX0, Y(75));
    const ability = detail.querySelector(':scope > .fine-print');
    if (ability) placeInk(ability.querySelector('strong'), LX0, Y(96));
    // 隱藏個性三張小牌：定案是左右貼齊頁邊（37～196），中間兩個空隙平分，除不盡多的 1 格給第一個空隙
    const chips = [...detail.querySelectorAll(':scope > .traits .pet-tip')];
    const ws = chips.map(t => fitChip(t.querySelector('.pet-tip-label'), 8));
    if (ws.length === 3 && ws.every(Boolean)) {
      const rest = (LX1 - LX0 + 1) - ws.reduce((a, c) => a + c, 0), gap = Math.floor(rest / 2), extra = rest - 2 * gap;
      setVarIf(chips[1], '--cm', String(gap + extra)); setVarIf(chips[2], '--cm', String(gap));
    }
    // 小牌的說明小窗（寬 143）：置中在小牌下面，但不超出左頁 37～196；位置取整數格（原本 translateX(-50%) 會落半格）
    const u0 = unit(), b0 = bookRect();
    [...detail.querySelectorAll('.pet-tip')].forEach(t => {
      const copy = t.querySelector('.pet-tip-copy'); if (!copy) return;
      const r = t.getBoundingClientRect();
      const left = Math.round((r.left - b0.left) / u0), w = Math.round(r.width / u0);
      const want = Math.max(LX0, Math.min(LX1 + 1 - 143, left + Math.floor((w - 143) / 2)));
      setVarIf(copy, '--tl', String(want - left));
    });
    // 右頁數值：標籤墨在 (224, 64+14i)，數字墨右緣 383；數值條從 249 開始、寬 = 131 - 最寬那個數字的墨寬（離數字空 4 格）
    const stats = detail.querySelector(':scope > .pet-current-stats');
    if (stats) {
      const meters = [...stats.querySelectorAll('.meter')];
      let vw = 0;
      meters.forEach(m => { const k = ink9(m.querySelector('.meter-label span:last-child')?.textContent.replace(/ /g, '')); if (k) vw = Math.max(vw, k.w); });
      const bw = vw ? (RX1 - vw + 1 - 4) - (RX0 + 25) : 95;
      setVarIf(stats, '--bw', String(bw));
      meters.forEach((m, i) => {
        placeInk(m.querySelector('.meter-label span:first-child'), RX0, Y(29) + i * 14);
        placeInk(m.querySelector('.meter-label span:last-child'), RX1, Y(29) + i * 14, true);
        const pr = m.querySelector('progress');
        const f = pr && pr.max ? Math.min(1, Math.max(0, pr.value / pr.max)) : 0;
        setVarIf(m, '--nf', String(rnd(f * (bw - 6))));
      });
    }
    detail.querySelectorAll(':scope > .individual-values .individual-stat').forEach((card, i) => {
      placeInk(card.querySelector('.iv-name'), RX0, Y(104) + i * 24);
      placeInk(card.querySelector('.iv-value'), RX1, Y(104) + i * 24, true);
      placeInk(card.querySelector('small'), RX0 + 25, Y(104) + i * 24 + 11);
    });
  }
  // hatch.js 每 5 秒會只換數值文字（不重畫整頁）→ 數字變寬窄時重新擺
  new MutationObserver(() => fitDetail()).observe(detail, { childList: true, subtree: true, characterData: true });
  document.fonts?.ready.then(() => fitDetail());

  // 照顧道具（右上三格）：home.js 產生的按鈕標上是哪一樣、剩幾個，換成像素圖示＋數量小牌（v7 定案 15_數量小牌）
  // home.js 只畫還有剩的道具 → 用完的那格補一個不能按的空位，跟定案一樣顯示 ×0；10 個以上用 ×N 小牌的數字拼成兩位數
  const CARE = { '活力露': 'tonic', '勇氣茶': 'tea', '安心餅乾': 'cushion' };
  const care = $('home-care');
  const chipImgs = {};
  const chipImg = (d, press) => {
    const k = d + (press ? 'p' : '');
    if (!chipImgs[k]) { const im = new Image(); im.src = 'assets/ui-count-' + d + (press ? '-press' : '') + '.webp'; chipImgs[k] = im; }
    return chipImgs[k];
  };
  const chipMemo = {};
  // 回傳 [圖片網址, 寬]；0–9 直接用定案小牌，10 以上：左邊（框＋×，0–5 欄）＋每個數字（各自小牌的數字欄）＋數字間空 1 欄＋右邊 2 欄
  function chip(n, press) {
    n = Math.max(0, n | 0);
    if (n < 10) return ['url("assets/ui-count-' + n + (press ? '-press' : '') + '.webp")', n === 1 ? 12 : 14];
    const key = n + (press ? 'p' : '');
    if (chipMemo[key]) return chipMemo[key];
    const ds = String(n).split('').map(Number);
    const ims = ds.map(d => chipImg(d, press)), base = chipImg(0, press);
    if (![base, ...ims].every(im => im.complete && im.naturalWidth)) {
      Promise.all([base, ...ims].map(im => im.decode().catch(() => {}))).then(() => tagCare());
      return ['url("assets/ui-count-9' + (press ? '-press' : '') + '.webp")', 14];
    }
    const dw = ds.map(d => d === 1 ? 4 : 6);
    const W = 6 + dw.reduce((a, b) => a + b, 0) + (ds.length - 1) + 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = 11;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0, 6, 11, 0, 0, 6, 11);                       // 左邊：框＋×
    let x = 6;
    ds.forEach((d, i) => {
      if (i) { g.drawImage(base, 5, 0, 1, 11, x, 0, 1, 11); x += 1; }  // 數字之間空 1 欄（羊皮紙）
      g.drawImage(ims[i], 6, 0, dw[i], 11, x, 0, dw[i], 11); x += dw[i];
    });
    g.drawImage(base, 12, 0, 2, 11, x, 0, 2, 11);                      // 右邊 2 欄：羊皮紙＋框
    return (chipMemo[key] = ['url("' + cv.toDataURL() + '")', W]);
  }
  const setVar = (el, k, v) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); };
  function tagCare() {
    const seen = new Set();
    care.querySelectorAll('button:not(.care-empty)').forEach(btn => {
      const m = btn.textContent.match(/(\S+)\s*×(\d+)/);
      if (!m) return;
      const id = CARE[m[1]];
      if (!id) return;
      seen.add(id);
      if (btn.dataset.item !== id) btn.dataset.item = id;
      if (btn.dataset.count !== m[2]) btn.dataset.count = m[2];
      if (btn.title !== `${m[1]} ×${m[2]}`) btn.title = `${m[1]} ×${m[2]}`;
      const n = Number(m[2]), [c, w] = chip(n), [cp, wp] = chip(n - 1, true);
      setVar(btn, '--chip', c); setVar(btn, '--cw', String(w)); setVar(btn, '--chip-press', cp); setVar(btn, '--cwp', String(wp));
    });
    for (const [name, id] of Object.entries(CARE)) {
      let ph = care.querySelector(`.care-empty[data-item="${id}"]`);
      if (seen.has(id)) { ph?.remove(); continue; }
      if (!ph) {
        ph = document.createElement('button'); ph.type = 'button'; ph.disabled = true; ph.className = 'care-empty';
        ph.dataset.item = id; ph.dataset.count = '0'; ph.title = name + ' ×0'; ph.textContent = name + ' ×0';
        const [c, w] = chip(0); ph.style.setProperty('--chip', c); ph.style.setProperty('--cw', String(w));
        care.append(ph);
      }
    }
  }
  if (care) { new MutationObserver(tagCare).observe(care, { childList: true }); tagCare(); }

  // 改名、放生做完跳提示條（hatch.js 本身不跳訊息）
  let released = '';
  detail.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.closest('.edit-pet .inline')) {
      const want = detail.querySelector('.edit-pet input')?.value.trim();
      const once = new MutationObserver(() => {
        const now = detail.querySelector('.profile-name h3')?.textContent;
        if (want && now === want) { once.disconnect(); UI.message('已儲存名字'); }
      });
      once.observe(detail, { childList: true });
      setTimeout(() => once.disconnect(), 3000);
    }
    if (btn.classList.contains('danger')) released = detail.querySelector('.profile-name h3')?.textContent || '';
  }, true);

  function sync() { tagList(); tagDetail(); fitCount(); if (!detail.querySelector('.pet-profile')) setMode('album'); }
  new MutationObserver(sync).observe(list, { childList: true });
  new MutationObserver(sync).observe(detail, { childList: true });
  sync();

  // 點照片：hatch.js 換選的夥伴，這裡翻到那隻那頁
  list.addEventListener('click', event => {
    const btn = event.target.closest('.pet-tab');
    if (!btn || btn.disabled) return;
    const already = btn.getAttribute('aria-pressed') === 'true';
    if (already) setMode('page', true);
    else {
      // 等 hatch.js 重畫完那隻的資料再翻
      const once = new MutationObserver(() => { once.disconnect(); setMode('page', true); });
      once.observe(detail, { childList: true });
      setTimeout(() => { once.disconnect(); setMode('page', true); }, 1500);
    }
  });
  $('journal-tab').addEventListener('click', () => setMode('album', true));

  function close() { details.open = false; }
  $('journal-dim').addEventListener('click', close);
  $('journal-close').addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && details.open && !document.querySelector('.ui-confirm:not([hidden])')) close(); });
  details.addEventListener('toggle', () => {
    details.classList.toggle('j-on', details.open);     // toggle 事件比畫面晚一格：沒加上之前先藏起來，不然會先閃一格打開好的手札
    stopTurn();
    if (!details.open) return;
    sheet.dataset.mode = 'album';
    if (!reduce) playOpen();
  });
})();
/* ===== 美術組｜像素介面：夥伴手札（結束）===== */
