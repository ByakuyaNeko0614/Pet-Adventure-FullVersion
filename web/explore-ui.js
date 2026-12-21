'use strict';
// ===== 美術組｜像素介面：探索頁（開始）=====
// 探索頁 v8 像素介面：只讀寫 explore.js 畫出來的 DOM，不改 explore.js 本身。
// 做的事：棋子換圖（牆/樹的變化、寵物表情、便橋修好）、翻開棋盤＋棋子落下、介面字精簡、任務佈告板接原本表單。
(() => {
  const CELLS = [[83.88,145.74,19.97,9.42],[103.85,145.74,19.97,9.42],[123.82,145.74,19.97,9.42],[143.79,145.74,19.97,9.42],[163.75,145.74,19.97,9.42],[183.72,145.74,19.97,9.42],[203.69,145.74,19.97,9.42],[223.65,145.74,19.97,9.42],[243.62,145.74,19.97,9.42],[268.38,145.74,19.97,9.42],[288.35,145.74,19.97,9.42],[308.31,145.74,19.97,9.42],[328.28,145.74,19.97,9.42],[348.25,145.74,19.97,9.42],[368.21,145.74,19.97,9.42],[388.18,145.74,19.97,9.42],[408.15,145.74,19.97,9.42],[428.12,145.74,19.97,9.42],[81.62,155.29,20.23,9.67],[101.85,155.29,20.23,9.67],[122.08,155.29,20.23,9.67],[142.31,155.29,20.23,9.67],[162.54,155.29,20.23,9.67],[182.77,155.29,20.23,9.67],[203.0,155.29,20.23,9.67],[223.23,155.29,20.23,9.67],[243.46,155.29,20.23,9.67],[268.54,155.29,20.23,9.67],[288.77,155.29,20.23,9.67],[309.0,155.29,20.23,9.67],[329.23,155.29,20.23,9.67],[349.46,155.29,20.23,9.67],[369.69,155.29,20.23,9.67],[389.92,155.29,20.23,9.67],[410.15,155.29,20.23,9.67],[430.38,155.29,20.23,9.67],[79.31,165.08,20.5,9.93],[99.8,165.08,20.5,9.93],[120.3,165.08,20.5,9.93],[140.8,165.08,20.5,9.93],[161.3,165.08,20.5,9.93],[181.8,165.08,20.5,9.93],[202.29,165.08,20.5,9.93],[222.79,165.08,20.5,9.93],[243.29,165.08,20.5,9.93],[268.71,165.08,20.5,9.93],[289.21,165.08,20.5,9.93],[309.71,165.08,20.5,9.93],[330.2,165.08,20.5,9.93],[350.7,165.08,20.5,9.93],[371.2,165.08,20.5,9.93],[391.7,165.08,20.5,9.93],[412.2,165.08,20.5,9.93],[432.69,165.08,20.5,9.93],[76.92,175.14,20.77,10.2],[97.7,175.14,20.77,10.2],[118.47,175.14,20.77,10.2],[139.25,175.14,20.77,10.2],[160.02,175.14,20.77,10.2],[180.8,175.14,20.77,10.2],[201.57,175.14,20.77,10.2],[222.35,175.14,20.77,10.2],[243.12,175.14,20.77,10.2],[268.88,175.14,20.77,10.2],[289.65,175.14,20.77,10.2],[310.43,175.14,20.77,10.2],[331.2,175.14,20.77,10.2],[351.98,175.14,20.77,10.2],[372.75,175.14,20.77,10.2],[393.53,175.14,20.77,10.2],[414.3,175.14,20.77,10.2],[435.08,175.14,20.77,10.2],[74.48,185.48,21.06,10.48],[95.54,185.48,21.06,10.48],[116.59,185.48,21.06,10.48],[137.65,185.48,21.06,10.48],[158.71,185.48,21.06,10.48],[179.77,185.48,21.06,10.48],[200.83,185.48,21.06,10.48],[221.89,185.48,21.06,10.48],[242.94,185.48,21.06,10.48],[269.06,185.48,21.06,10.48],[290.11,185.48,21.06,10.48],[311.17,185.48,21.06,10.48],[332.23,185.48,21.06,10.48],[353.29,185.48,21.06,10.48],[374.35,185.48,21.06,10.48],[395.41,185.48,21.06,10.48],[416.46,185.48,21.06,10.48],[437.52,185.48,21.06,10.48],[71.96,196.1,21.35,10.77],[93.31,196.1,21.35,10.77],[114.66,196.1,21.35,10.77],[136.01,196.1,21.35,10.77],[157.36,196.1,21.35,10.77],[178.71,196.1,21.35,10.77],[200.06,196.1,21.35,10.77],[221.41,196.1,21.35,10.77],[242.76,196.1,21.35,10.77],[269.24,196.1,21.35,10.77],[290.59,196.1,21.35,10.77],[311.94,196.1,21.35,10.77],[333.29,196.1,21.35,10.77],[354.64,196.1,21.35,10.77],[375.99,196.1,21.35,10.77],[397.34,196.1,21.35,10.77],[418.69,196.1,21.35,10.77],[440.04,196.1,21.35,10.77],[69.38,207.02,21.65,11.07],[91.03,207.02,21.65,11.07],[112.68,207.02,21.65,11.07],[134.33,207.02,21.65,11.07],[155.98,207.02,21.65,11.07],[177.63,207.02,21.65,11.07],[199.28,207.02,21.65,11.07],[220.93,207.02,21.65,11.07],[242.58,207.02,21.65,11.07],[269.42,207.02,21.65,11.07],[291.07,207.02,21.65,11.07],[312.72,207.02,21.65,11.07],[334.37,207.02,21.65,11.07],[356.02,207.02,21.65,11.07],[377.67,207.02,21.65,11.07],[399.32,207.02,21.65,11.07],[420.97,207.02,21.65,11.07],[442.62,207.02,21.65,11.07],[66.72,218.25,21.96,11.39],[88.68,218.25,21.96,11.39],[110.64,218.25,21.96,11.39],[132.59,218.25,21.96,11.39],[154.55,218.25,21.96,11.39],[176.51,218.25,21.96,11.39],[198.47,218.25,21.96,11.39],[220.43,218.25,21.96,11.39],[242.39,218.25,21.96,11.39],[269.61,218.25,21.96,11.39],[291.57,218.25,21.96,11.39],[313.53,218.25,21.96,11.39],[335.49,218.25,21.96,11.39],[357.45,218.25,21.96,11.39],[379.41,218.25,21.96,11.39],[401.36,218.25,21.96,11.39],[423.32,218.25,21.96,11.39],[445.28,218.25,21.96,11.39]]; // 每格 [中心x, 中心y, 寬, 高]（美術格，棋盤已含 16,57 位移）
  const FRAMES = Array.from({ length: 35 }, (_, i) => 'web/assets/ex-open-' + String(i).padStart(2, '0') + '.webp');
  const HEAD = { fox: 8, cat: 8, rabbit: 4, dragon: 8 };
  const DIFF_TXT = {
    easy: ['沼澤扣 3 體力，森林扣 2 膽量', '恢復泉 4 座，每座補 20 體力'],
    normal: ['沼澤扣 6 體力，森林扣 5 膽量', '恢復泉 2 座，搬箱每步多 1 體力'],
    hard: ['沼澤扣 8 體力，森林扣 7 膽量', '恢復泉 1 座，搬箱每步多 2 體力'],
    expert: ['沼澤扣 10 體力，森林扣 9 膽量', '泉 1 座，補給各限帶 1 份']
  };
  const ABILITY = {
    fox: ['靈敏嗅覺', '泉水另補 4 膽量'], cat: ['夜視', '森林少扣 1/3 膽量'],
    rabbit: ['輕快跳步', '空手平地少扣體力'], dragon: ['低空滑翔', '沼澤少扣 1/3 體力']
  };
  const QUESTS = ['lantern', 'courier', 'collector', 'careful'];
  const DIFFS = ['easy', 'normal', 'hard', 'expert'];
  const $ = id => document.getElementById(id);

  document.addEventListener('DOMContentLoaded', () => {
    const stage = $('stage');
    if (!stage || !stage.classList.contains('explore-stage')) return;
    const board = $('board');
    const frames = $('ex-open-frames');
    const form = $('adventure-form');
    const setup = $('setup-details');
    let tilesNode = null;
    let wantOpening = false, deferBoard = false;
    let busyAnim = false;
    let oldTiles = null, oldMarker = null;

    // ---------- 字貼框：定案的牌子都是「字的墨」置中（左右留白量到墨），CSS 排的是字寬（中文字右邊 1 格空白、「（」左邊 3 格空白…）
    // → 用 canvas 量字的墨，調牌子左右邊框寬（--bl/--br，美術格數）；邊框圖寬不變，只是讓字往外貼到跟定案一樣
    const inkCtx = document.createElement('canvas').getContext('2d');
    inkCtx.fontKerning = 'none';   // 定案圖是一個字一個字畫的，沒有字距微調；頁面也關掉了（font-kerning: none）
    const inkMemo = new Map();
    // 9×9 粗體、字距 1：照定案 bb_mask 一個字一個字排，回傳墨的左緣、寬，和整串前進寬（含最後一個字距）
    const F9 = 'bold 10px "BoutiqueBitmap9x9"';
    function ink9(text, track = 1) {
      if (!text || !document.fonts || !document.fonts.check(F9, text)) return null;
      inkCtx.font = F9;
      let x = 0, L = Infinity, R = -Infinity;
      for (const ch of text) {
        const m = inkCtx.measureText(ch);
        if (ch.trim()) { L = Math.min(L, x - m.actualBoundingBoxLeft); R = Math.max(R, x + m.actualBoundingBoxRight); }
        x += m.width + track;
      }
      return L === Infinity ? null : { l: Math.round(L), w: Math.round(R - L), adv: Math.round(x) };
    }
    const setVarIf = (el, n, v) => { if (el && el.style.getPropertyValue(n) !== v) el.style.setProperty(n, v); };
    // 夥伴卡：名字＋等級（中間空 6）、能力兩行，都照定案「墨在卡內 2–115 置中（無條件捨去）」
    function layoutCard() {
      const nm = $('db-name'), ab = $('db-ability');
      if (!nm || !ab) return;
      const lvEl = nm.querySelector('small');
      const name = [...nm.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('');
      const a = ink9(name), b = lvEl && ink9(lvEl.textContent);
      if (a && b) {
        const tw = a.w + 6 + b.w, tx = 2 + Math.floor((114 - tw) / 2);
        const P = tx - a.l;
        setVarIf(nm, '--nx', String(P));
        setVarIf(nm, '--lvx', String(tx + a.w + 6 - b.l - (P + a.adv)));
      }
      for (const el of ab.children) {
        const k = ink9(el.textContent);
        if (k) setVarIf(el, '--ax', String(2 + Math.floor((114 - k.w) / 2) - k.l));
      }
    }
    document.fonts?.ready.then(() => layoutCard());
    const F7 = '8px "BoutiqueBitmap7x7"';
    function inkOf(text) {
      if (!text || !document.fonts || !document.fonts.check(F7, text)) return null;
      let k = inkMemo.get(text);
      if (!k) {
        inkCtx.font = F7; const m = inkCtx.measureText(text);
        k = { l: Math.round(-m.actualBoundingBoxLeft), r: Math.round(m.width - m.actualBoundingBoxRight), w: Math.round(m.width) };
        if (inkMemo.size > 400) inkMemo.clear();
        inkMemo.set(text, k);
      }
      return k;
    }
    function inkFit(el, gap, text = el?.textContent) {
      if (!el || !text || !text.trim()) return;
      const k = inkOf(text); if (!k) return;
      for (const [n, v] of [['--bl', String(gap - k.l)], ['--br', String(gap - k.r)]]) if (el.style.getPropertyValue(n) !== v) el.style.setProperty(n, v);
    }
    const artW = el => { const u = (window.PixelUnit?.() || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1); return Math.round(el.getBoundingClientRect().width / u); };

    // ---------- 事件紙條：置中在 x=256、左緣對齊美術格（寬度單數時往左取整，跟定案一樣） ----------
    const fb = $('game-feedback');
    const placeFb = () => {
      inkFit(fb, 11);
      const u = (window.PixelUnit?.() || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1);
      const w = Math.round(fb.getBoundingClientRect().width / u);
      if (w > 0) fb.style.setProperty('--fbx', String(256 - Math.ceil(w / 2)));
    };
    new MutationObserver(placeFb).observe(fb, { childList: true, characterData: true, subtree: true });
    new MutationObserver(placeFb).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', placeFb);
    placeFb();

    // ---------- 主人技能一直在（定案 A／B）：遊戲沒給 B 鍵時放一顆不能按的 ----------
    const lantern = $('lantern-trail');
    if (lantern && !stage.querySelector('.ex-skill-ghost')) {
      const g = document.createElement('div'); g.className = 'ex-skill-ghost'; g.setAttribute('aria-hidden', 'true');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ex-plate t7'; b.disabled = true; b.tabIndex = -1; b.textContent = 'B 架便橋（1 點）';
      g.append(b); lantern.after(g);
    }

    // ---------- 任務佈告板：像素按鍵 → 原本的 select ----------
    const quests = $('db-quests'), diffs = $('db-diffs');
    QUESTS.forEach((key, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'db-quest'; b.dataset.value = key;
      b.textContent = $('mission').querySelector('option[value="' + key + '"]')?.textContent || key;
      b.addEventListener('click', () => { const s = $('mission'); s.value = key; s.dispatchEvent(new Event('change', { bubbles: true })); sync(); });
      quests.append(b);
    });
    DIFFS.forEach(key => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'db-diff'; b.dataset.value = key;
      b.textContent = $('difficulty').querySelector('option[value="' + key + '"]')?.textContent || key;
      b.addEventListener('click', () => { const s = $('difficulty'); s.value = key; s.dispatchEvent(new Event('change', { bubbles: true })); sync(); });
      diffs.append(b);
    });
    const cyclePet = dir => {
      const s = $('pet-select');
      const n = s.options.length;
      if (n < 2) return;
      s.selectedIndex = (s.selectedIndex + dir + n) % n;
      s.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    };
    $('db-prev').addEventListener('click', () => cyclePet(-1));
    $('db-next').addEventListener('click', () => cyclePet(1));
    // 按開始探索：先攔下來播佈告板往右出去（explore.js 一開局就會收起表單），播完再交給 explore.js 開局
    let replaying = false, starting = false;
    form.addEventListener('submit', async event => {
      if (replaying) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if ($('start').disabled || starting) return;
      starting = true;
      const sel = { pet: $('pet-select').value, mission: $('mission').value, difficulty: $('difficulty').value };
      const first = !tilesNode;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        if (!reduced) await boardOut(1);
        if (overlay) { parent.postMessage({ type: 'db-start', sel }, '*'); return; }   // 寵物窩那頁接著退場、換頁
        if (first && !reduced) { await hudOut(); await introSpin(); }
        wantOpening = first;
        replaying = true;
        form.requestSubmit($('start'));
      } finally { replaying = false; starting = false; }
    }, true);
    // 佈告板右上的叉叉：往左收回去
    document.querySelector('.db-close')?.addEventListener('click', async event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      const href = event.currentTarget.href;
      await boardOut(-1);
      if (overlay) { parent.postMessage({ type: 'db-closed' }, '*'); return; }
      location.href = href;
    });
    // 冒險紀錄、過程：點外面收起
    document.addEventListener('click', e => {
      for (const d of [$('ex-journal'), $('ex-process')]) if (d.open && !d.contains(e.target)) d.open = false;
    });
    // 速度鍵：輪流切換原本的速度選單
    $('ex-speed').addEventListener('click', () => {
      const s = $('speed');
      s.selectedIndex = (s.selectedIndex + 1) % s.options.length;
      s.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      $('ex-speed').blur(); // 空白鍵是暫停／繼續，不要變成再按一次速度鍵
    });

    const speciesOf = text => {
      if (typeof Rules === 'undefined') return 'fox';
      for (const [key, sp] of Object.entries(Rules.species)) if (text.includes(sp.icon)) return key;
      return 'fox';
    };
    const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
    const setData = (el, key, value) => { if (el && el.dataset[key] !== String(value)) el.dataset[key] = value; };
    const setClass = (el, cls, on) => { if (el && el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };
    const setVar = (el, name, value) => { if (el && el.style.getPropertyValue(name) !== String(value)) el.style.setProperty(name, value); };

    // ---------- 翻開棋盤、棋子落下（照定案：佈告板 v2 進退場影片、folding-board v3 棋子落下、v4 白狐落起點） ----------
    const FR = 1000 / 24;
    const M = window.TrialMove;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const SPIN = Array.from({ length: 27 }, (_, i) => 'web/assets/ex-spin-' + String(i).padStart(2, '0') + '.webp');
    // 美術組｜像素介面（效能）：棋盒轉進來 27 張、翻開 35 張一進頁就開始解碼留著（以前只下載：冷啟動時翻開影格 63 張裡 34 張換上去時還沒好）
    const decode = (t, max) => window.PixelDecode ? window.PixelDecode(t, max) : Promise.resolve();
    // 疊在寵物窩上的佈告板（iframe）不播棋盒：只先下載（換到迷宮頁時就在快取裡），不在這裡解碼佔記憶體
    const fetchOnly = list => { list.forEach(src => { const im = new Image(); im.src = src; }); return Promise.resolve(); };
    const spinReady = /[?&]board=1\b/.test(location.search) ? fetchOnly(SPIN) : decode(SPIN, 1500);
    const framesReady = /[?&]board=1\b/.test(location.search) ? fetchOnly(FRAMES) : decode(FRAMES, 2500);
    const spin = document.createElement('img');
    spin.className = 'ex-spin'; spin.alt = ''; spin.hidden = true; spin.setAttribute('aria-hidden', 'true');
    stage.append(spin);
    const overlay = /[?&]board=1\b/.test(location.search);
    const HUD_SKIP = '.ex-board-img, .ex-open-frames, .ex-spin, .ex-departure, #notice, #result, #board, .board, .page-iris, .px-confirm, #plan-body, script';

    // 遊戲時鐘：動畫播放時先停住，全部播完再接著走（explore.js 自己的暫停鍵）
    let holdN = 0, holdPaused = false, holdTimer = 0;
    const pauseIfRunning = () => { const t = $('toggle'); if (t && !t.disabled && t.textContent.includes('暫停')) { t.click(); holdPaused = true; } };
    function hold() {
      holdN += 1;
      if (holdN === 1) { stage.classList.add('ex-holding'); pauseIfRunning(); holdTimer = setInterval(pauseIfRunning, 40); }
      let done = false;
      return () => {
        if (done) return; done = true;
        holdN -= 1;
        if (holdN > 0) return;
        clearInterval(holdTimer);
        stage.classList.remove('ex-holding');
        const t = $('toggle');
        if (holdPaused && t && !t.disabled && t.textContent.includes('繼續')) t.click();
        holdPaused = false;
      };
    }

    // 介面（數值、對話、按鍵…）往四邊退場／從四邊滑進來，跟寵物窩同一套
    const hudItems = () => M.stageItems(stage, HUD_SKIP, true);
    async function hudOut() { await M.moveOut(stage, hudItems()); stage.classList.add('ex-intro'); }
    async function hudIn() {
      const items = hudItems();
      const run = M.moveIn(stage, items);              // 先放到畫面外，再顯示，才不會閃一下
      stage.classList.remove('ex-intro');
      await run;
    }

    // 佈告板：從左邊滑進來（14 格 ease-out-back）、往右出去（12 格 ease-in-back），背後變暗 55%
    function boardIn() {
      stage.classList.add('ex-hide-result');            // 「準備下一場」：上一場的結算卡不要在佈告板進出時從後面露出來
      stage.classList.remove('db-gone', 'db-leaving', 'db-leaving-left', 'db-entering');
      void stage.offsetWidth;
      stage.classList.add('db-entering');
      setTimeout(() => stage.classList.remove('db-entering'), 14 * FR + 60);
    }
    async function boardOut(dir) {
      stage.classList.remove('db-entering');
      stage.classList.add(dir > 0 ? 'db-leaving' : 'db-leaving-left');
      await wait(12 * FR);
      stage.classList.add('db-gone');
      stage.classList.remove('db-leaving', 'db-leaving-left');
    }

    // 全黑 3 格 → 棋盒旋轉著從下面升到正中間（27 格）→ 停 4 格
    async function introSpin(skipBlack) {
      stage.classList.add('ex-intro', 'ex-spinning');
      if (!skipBlack) await wait(3 * FR);
      await spinReady;                                   // 美術組｜像素介面（效能）：27 張都好了才開始轉（平常黑 3 格時就好了；最多 1.5 秒）
      spin.hidden = false;
      for (const src of SPIN) { spin.src = src; await wait(FR); }
      frames.src = FRAMES[0]; frames.hidden = false;
      spin.hidden = true;
      stage.classList.remove('ex-spinning');
      stage.classList.add('ex-opening');
      await wait(4 * FR);
    }

    let piecesReady = Promise.resolve();
    function drop() {
      const tiles = board.querySelector('.tiles:not(.ex-old-tiles)');
      if (tiles) for (const t of tiles.children) t.style.setProperty('--d', Math.floor(Math.random() * 21) * FR + 'ms');   // 每顆錯開 0～20 格
      const release = hold();
      // 美術組｜像素介面（效能）：已經在落的才需要「拿掉→強制重算→再加」重播；第一次落不用多算一次整個棋盤
      if (stage.classList.contains('ex-dropping')) { stage.classList.remove('ex-dropping'); void stage.offsetWidth; }
      stage.classList.add('ex-dropping');
      // 棋子最晚第 20 格開始、8 格落定；寵物第 31 格開始落、第 39 格站穩，再等 8 格才開始走
      setTimeout(async () => {
        stage.classList.remove('ex-dropping');
        if (stage.classList.contains('ex-intro')) { await piecesReady; await hudIn(); }   // 介面的圖好了才滑進來
        busyAnim = false;
        release();
      }, 47 * FR);
    }
    function flyAway(tiles, marker) {
      tiles.classList.add('ex-old-tiles');
      board.append(tiles);
      if (marker) { marker.classList.add('ex-old-marker'); board.append(marker); }
      stage.classList.add('ex-flying');
      const release = hold();
      setTimeout(() => {
        tiles.remove(); marker?.remove();
        stage.classList.remove('ex-flying');
        drop();
        release();
      }, 900);
    }
    async function opening() {
      busyAnim = true;
      const release = hold();
      stage.classList.add('ex-opening');
      frames.hidden = false;
      let i = 0;
      frames.src = FRAMES[0];
      // 美術組｜像素介面（效能）：翻開影格都解好、棋子和介面的圖也開始解，才翻（停在第一格等，不跳格；最多 2.5 秒）
      piecesReady = decode([board, ...hudItems()], 2500);
      await framesReady;
      const timer = setInterval(() => {
        i += 1;
        if (i < FRAMES.length) { frames.src = FRAMES[i]; return; }
        clearInterval(timer);
        frames.hidden = true;
        stage.classList.remove('ex-opening');
        drop();
        release();
      }, 1000 / 12);
    }


    // 寵物走一格（v4–v6 定案）：直直移過去＋小跳 3.5 格（正弦），24 格／秒逐格；explore.js 給的時間不變
    const reshaped = new WeakSet();
    function reshapeStep(marker) {
      if (!marker.classList.contains('stepping')) return;
      for (const anim of marker.getAnimations()) {
        if (reshaped.has(anim) || !(anim.effect instanceof KeyframeEffect) || anim instanceof CSSAnimation) continue;
        const kf = anim.effect.getKeyframes();
        const m = /translate\(\s*(-?[\d.]+)%\s*,\s*(-?[\d.]+)%\s*\)/.exec(kf[0]?.transform || '');
        reshaped.add(anim);
        if (!m) continue;
        const dx = +m[1], dy = +m[2];
        // v4 定案：換方向時先在原地翻面 4 格（只翻紙片寵物，寬度 |cos|，最窄 0.12，過一半換朝向），再走一步 10 格（直線＋小跳 3.5 格）
        const face = (marker.style.getPropertyValue('--trail-facing') || '-1').trim();
        const prev = marker.dataset.exFace || '-1';
        marker.dataset.exFace = face;
        const F = face !== prev ? 4 : 0, S = 10, n = F + S;
        const u = (window.PixelUnit?.() || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 2);
        const dpr = window.devicePixelRatio || 1, snap = (v) => Math.round(v * dpr) / dpr;
        // 用兩格真正的中心算位移（棋盤有透視和中間折線，explore.js 的百分比會讓寵物一開始就橫跳一下）
        marker.dataset.exFrom = marker.dataset.exCell ?? '';
        const from = CELLS[Number(marker.dataset.exCell)], to = CELLS[(Number(marker.style.getPropertyValue('--y')) || 0) * 18 + (Number(marker.style.getPropertyValue('--x')) || 0)];
        const frames = [];
        for (let i = 0; i <= n; i += 1) {
          const t = i <= F ? 0 : (i - F) / S, lift = snap(3.5 * u * Math.sin(Math.PI * t));
          const transform = from && to
            ? `translate(${snap((from[0] - to[0]) * u * (1 - t))}px, ${snap((from[1] - to[1]) * u * (1 - t)) - lift}px)`
            : `translate(${(dx * (1 - t)).toFixed(2)}%, calc(${(dy * (1 - t)).toFixed(2)}% - ${lift}px))`;
          frames.push({ offset: i / n, easing: 'steps(1, end)', transform });
        }
        anim.effect.setKeyframes(frames);
        anim.effect.updateTiming({ duration: n * FR, easing: 'linear' });
        stepInfo.set(marker, { anim, F, S, n, from, to });   // 滾輪放大時鏡頭跟著寵物（用同一套逐格位置）
        const pet = marker.querySelector('.trail-pet');
        if (F && pet) {
          const s0 = -Number(prev), s1 = -Number(face), flip = [];
          for (let k = 0; k <= F; k += 1) {
            const u = k / F, w = Math.max(Math.abs(Math.cos(Math.PI * u)), 0.12);
            flip.push({ offset: u, easing: 'steps(1, end)', transform: `scaleX(${((u < 0.5 ? s0 : s1) * (k === F ? 1 : w)).toFixed(3)})` });
          }
          pet.animate(flip, { duration: F * FR, easing: 'linear' });
        }
      }
    }

    // ---------- 滾輪縮放（12-21 他：「我希望我在下棋時，用滾輪可以做縮放，然後是往角色位置縮」） ----------
    // 每一級都是「1 美術格＝整數個實際像素」（K → K+1 → … → 3K），像素不會糊；以寵物為中心：寵物留在 1 倍時的位置，
    // 棋盤繞著牠放大；寵物走動時鏡頭跟著（照走路同一套 24 格／秒逐格位置算，位移取整數個實際像素）。
    // 換級也是 24 格／秒一級一級走（滾很快、或佈告板進來時退回 1 倍，看起來是逐格縮放）。
    const stepInfo = new WeakMap();
    const zoom = { K: 0, levels: [1], i: 0, target: 0, last: -1e9, raf: 0, tx: NaN, ty: NaN };
    const curK = () => (parseFloat(document.documentElement.style.getPropertyValue('--u')) || 2) * (window.devicePixelRatio || 1);
    const levelsFor = K => { const a = [K]; for (let L = Math.floor(K + 1e-6) + 1; L <= Math.floor(3 * K + 1e-6); L += 1) a.push(L); return a; };
    function petAnchor() {
      const marker = board.querySelector('.marker:not(.ex-old-marker)');
      const cell = marker && CELLS[Number(marker.dataset.exCell)];
      if (!cell) return null;
      let x = cell[0], y = cell[1];
      const st = stepInfo.get(marker);
      if (st && st.to === cell && st.from && st.anim.playState !== 'finished' && st.anim.currentTime != null) {
        const k = Math.min(st.n, Math.floor(st.anim.currentTime / FR + 1e-6));
        const t = k <= st.F ? 0 : (k - st.F) / st.S;
        x = st.to[0] + (st.from[0] - st.to[0]) * (1 - t);
        y = st.to[1] + (st.from[1] - st.to[1]) * (1 - t);
      }
      return [x, y - 10];                              // 寵物圖 32 格高、腳在格子中心下 6 → 身體中間在格子中心上 10
    }
    function applyZoom() {
      const root = document.documentElement.style;
      const K = zoom.K, L = zoom.levels[zoom.i] || K;
      if (zoom.i === 0) {
        if (stage.classList.contains('ex-zoomed')) {
          stage.classList.remove('ex-zoomed');
          for (const v of ['--zs', '--ztx', '--zty']) root.removeProperty(v);
        }
        zoom.tx = zoom.ty = NaN;
        return;
      }
      const p = petAnchor() || [256, 192];
      const dpr = window.devicePixelRatio || 1;
      const tx = Math.round(p[0] * (K - L)), ty = Math.round(p[1] * (K - L));
      const zs = String(L / K);
      if (root.getPropertyValue('--zs') !== zs) root.setProperty('--zs', zs);
      if (tx !== zoom.tx || ty !== zoom.ty) {
        zoom.tx = tx; zoom.ty = ty;
        root.setProperty('--ztx', tx / dpr + 'px');
        root.setProperty('--zty', ty / dpr + 'px');
      }
      if (!stage.classList.contains('ex-zoomed')) stage.classList.add('ex-zoomed');
    }
    function zoomLoop(now) {
      zoom.raf = 0;
      const K = curK();
      if (Math.abs(K - zoom.K) > 1e-6) {               // 視窗大小變了：換成新倍數裡最接近的那一級
        const near = (L0) => { const want = L0 / zoom.K * K; let best = 0; levelsFor(K).forEach((L, j) => { if (Math.abs(L - want) < Math.abs(levelsFor(K)[best] - want)) best = j; }); return best; };
        const i = zoom.K ? near(zoom.levels[zoom.i]) : 0, t = zoom.K ? near(zoom.levels[zoom.target]) : 0;
        zoom.K = K; zoom.levels = levelsFor(K); zoom.i = i; zoom.target = t;
      }
      if (!stage.classList.contains('ex-has-map')) zoom.i = zoom.target = 0;
      if (zoom.i !== zoom.target && now - zoom.last >= FR - 2) {
        zoom.i += Math.sign(zoom.target - zoom.i);
        zoom.last = now;
      }
      applyZoom();
      if (zoom.i > 0 || zoom.i !== zoom.target) zoom.raf = requestAnimationFrame(zoomLoop);
    }
    const kickZoom = () => { if (!zoom.raf) zoom.raf = requestAnimationFrame(zoomLoop); };
    function zoomBy(n) {
      if (!zoom.K) { zoom.K = curK(); zoom.levels = levelsFor(zoom.K); }
      zoom.target = Math.max(0, Math.min(zoom.levels.length - 1, zoom.target + n));
      kickZoom();
    }
    function zoomReset(animate) {
      zoom.target = 0;
      if (!animate) { zoom.i = 0; applyZoom(); }
      kickZoom();
    }
    const canZoom = () => !overlay && !busyAnim && stage.classList.contains('ex-has-map')
      && !['ex-intro', 'ex-opening', 'ex-spinning', 'ex-flying', 'ex-dropping'].some(c => stage.classList.contains(c)) && !depShown();
    // 滑鼠滾輪一格＝一級；觸控板（很多小步）累積 40 一級，捏合（ctrlKey）10 一級；停 180ms 重新累積
    let wheelAcc = 0, wheelAt = 0;
    stage.addEventListener('wheel', e => {
      if (!canZoom()) return;
      for (let el = e.target; el && el !== stage; el = el.parentElement) {
        if (el.matches('#result, #plan-body, .px-confirm, .ex-departure, .ex-process-panel, .ex-journal, dialog')) return;   // 打開的清單、對話視窗上面不縮放
        const cs = getComputedStyle(el);
        if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return;   // 可以捲動的清單照樣捲
      }
      e.preventDefault();
      let d = e.deltaY || 0;
      if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= 400;
      if (!d) return;
      const now = performance.now();
      if (now - wheelAt > 180) wheelAcc = 0;
      wheelAt = now;
      let n = 0;
      if (Math.abs(d) >= 50) { n = -Math.sign(d); wheelAcc = 0; }
      else {
        const step = e.ctrlKey ? 10 : 40;
        wheelAcc += d;
        while (Math.abs(wheelAcc) >= step) { n -= Math.sign(wheelAcc); wheelAcc -= Math.sign(wheelAcc) * step; }
      }
      if (n) zoomBy(n);
    }, { passive: false });

    // ---------- 每次 explore.js 重畫後同步 ----------
    function syncBoard() {
      const tiles = board.querySelector('.tiles:not(.ex-old-tiles)');
      setClass(stage, 'ex-has-map', Boolean(tiles));
      if (!tiles) { tilesNode = null; return; }
      const cells = tiles.children;
      if (tiles !== tilesNode) {
        tilesNode = tiles;
        zoomReset(false);
        stage.classList.remove('ex-hide-result');
        for (let i = 0; i < cells.length; i += 1) {
          const t = cells[i];
          const h = (i * 7 + Math.floor(i / 18) * 3) % 4;
          if (t.classList.contains('wall') || t.classList.contains('forest')) t.dataset.v = h;
        }
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (deferBoard) { /* 中途退出又回來：棋盒轉進來、翻開之後才掉（見下面「進場」） */ }
        else if (wantOpening && !reduced) { wantOpening = false; opening(); }
        else if (oldTiles && !oldTiles.isConnected && !reduced) { wantOpening = false; flyAway(oldTiles, oldMarker); }
        else { wantOpening = false; drop(); }
        oldTiles = tiles;
      }
      for (const t of cells) setClass(t, 'bridge-done', t.classList.contains('bridge-site') && t.title.startsWith('便橋已架好'));
      const marker = board.querySelector('.marker:not(.ex-old-marker)');
      oldMarker = marker;
      if (!marker) return;
      reshapeStep(marker);
      const x = Number(marker.style.getPropertyValue('--x')) || 0;
      const y = Number(marker.style.getPropertyValue('--y')) || 0;
      const index = y * 18 + x;
      marker.dataset.exCell = index;
      const cell = CELLS[index] || CELLS[0];
      setVar(marker, '--mx', (cell[0] - cell[2] / 2).toFixed(2));
      setVar(marker, '--my', (cell[1] - cell[3] / 2).toFixed(2));
      setVar(marker, '--mw', cell[2].toFixed(2));
      setVar(marker, '--mh', cell[3].toFixed(2));
      // 走一步的途中畫在兩排裡比較前面那排（v4：row = max(起點列, 終點列)），走完才換到新的一排
      const fromRow = marker.classList.contains('stepping') && marker.dataset.exFrom ? Math.floor(Number(marker.dataset.exFrom) / 18) : y;
      setVar(marker, '--mz', Math.max(fromRow, y) * 2 + 3);
      const sp = (marker.querySelector('.trail-sprite')?.className.match(/sprite-(\w+)/) || [])[1] || 'fox';
      setData(marker, 'species', sp);
      if (marker.dataset.exPreload !== sp) { marker.dataset.exPreload = sp; window.trialPreloadStates?.(); }   // 受傷、開心棋子圖先載好，踩進沼澤那格才不會空一下
      setVar(marker, '--head', HEAD[sp] || 8);
      const here = cells[index];
      for (const t of cells) setClass(t, 'pet-here', t === here);
      let mood = 'run';
      if (here) {
        // 受傷圖：踩進沼澤那一步（12-20 他：「扣血量時就用這個圖」、卡片選「只算踩進沼澤」）。
        // 小龍低空滑翔也照樣扣 2/3 沼澤體力，所以一樣換受傷圖（5.4 以前誤把小龍排除）
        if (here.classList.contains('swamp')) mood = 'hurt';
        else if (here.classList.contains('claimed') && (here.classList.contains('chest') || here.classList.contains('spring'))) mood = 'happy';
      }
      setData(marker, 'mood', mood);
    }

    function syncHud() {
      const toggle = $('toggle');
      setData(toggle, 'running', toggle.textContent.includes('暫停') ? 1 : 0);
      setData($('run-status'), 'paused', /暫停/.test($('run-status')?.textContent || '') ? 1 : 0);
      toggle.title = toggle.textContent; $('step').title = '單步';
      const sp = $('speed');
      setText($('ex-speed'), '速度：' + (sp.options[sp.selectedIndex]?.textContent.split(' ')[0] || '一般'));
      const sc = $('step-count'); setText(sc, sc.textContent.replace(/^第\s*/, ''));
      // 名牌、頭像
      const runPet = $('run-pet');
      const name = runPet?.querySelector('h2')?.textContent;
      const av = runPet?.querySelector('.avatar');
      const species = av ? (['fox', 'cat', 'rabbit', 'dragon'].find(s => av.classList.contains(s)) || 'fox') : null;
      // 美術組｜像素介面：名牌最寬 66 格（左右框各 7，字距尾巴和小數再留 4）→ 7×7 字墨最多 48 格；放不下保留開頭接「...」，原名放 title／aria-label
      if (name && runPet.querySelector('.pet-profile')) {
        const shown = window.PixelFitName?.(name, 48, inkOf) ?? name;
        if (window.PixelShowName) window.PixelShowName($('ex-pet-name'), name, shown); else setText($('ex-pet-name'), name);
      }
      if (species) setData($('ex-portrait'), 'species', species);
      // 狀況牌（v8：三行）引導點／攜帶・送達／委託・進度
      const cargo = $('trail-cargo');
      if (cargo && !cargo.querySelector('span') && cargo.textContent) {
        const parts = cargo.textContent.split(' · ').map(t => t.replace('🏮 ', ''));
        const lines = [parts[0], parts.slice(1).join('・')];
        cargo.replaceChildren(...lines.map(p => { const s = document.createElement('span'); s.textContent = p; return s; }));
      }
      const mp = $('mission-progress');
      if (mp && mp.textContent && !mp.querySelector('span')) {
        const [a, ...rest] = mp.textContent.split(' · ');
        const s1 = document.createElement('span'); s1.textContent = '委託：' + a.replace('✦ ', '') + (rest.length ? '・' + rest.join(' · ') : '');
        mp.replaceChildren(s1);
      }
      // 目標牌：拿掉「1 · 」「 · 3 點」；「前往螢火遺跡」改「前往遺跡」（12-21 他在卡片選：改 9×9 後四塊一樣 4 個字，按放棄本場時「再按一次確認放棄」才不會碰到）
      for (const b of $('behavior-controls').querySelectorAll('button')) {
        const t = b.textContent.replace(/^\w\s·\s/, '').replace(/\s·\s3 點$/, '').replace(/^前往螢火遺跡$/, '前往遺跡');
        if (b.textContent !== t) { b.title = b.textContent; b.textContent = t; }
      }
      for (const b of $('lantern-trail').querySelectorAll('button')) {
        if (/^B\s·/.test(b.textContent)) { b.title = b.textContent; b.textContent = 'B 架便橋（1 點）'; }
      }
      // 暫停時的補給
      for (const b of $('run-items').querySelectorAll('button[data-shortcut]')) {
        const m = b.textContent.match(/×(\d+)/);
        if (m) { setData(b, 'count', m[1]); setData(b, 'key', b.dataset.shortcut.toUpperCase()); if (b.title !== b.textContent) b.title = b.textContent; }
      }
      // 送達／遺跡選擇、結算卡：拿掉 emoji 和按鍵編號
      for (const el of stage.querySelectorAll('#plan-body h3, #plan-body button, #result h2, #result button, #result a, #result dd')) {
        const t = el.textContent.replace(/^\d\s·\s/, '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s?/gu, '').replace(/^✦\s/, '');
        if (t !== el.textContent) el.textContent = t;
      }
      // 金幣、帳號
      const wallet = stage.querySelector('.header-status .wallet');
      if (wallet && wallet.textContent.includes('🪙')) wallet.textContent = '金幣 ' + wallet.textContent.replace('🪙', '').trim();
      const acct = stage.querySelector('.header-status .account-name');
      if (acct && acct.dataset.full === undefined) {
        acct.dataset.full = acct.textContent;
        if (window.TrialEllipsis) window.TrialEllipsis(acct, acct.textContent);
      }
      syncInk();
    }

    // 美術組｜像素介面（效能）：量過的寬度記住（字、畫面大小沒變就不再量）
    const PU = () => window.PixelUnit?.() || 1;
    let ctlKeyLast = null, ctlUnitLast = 0;
    const artWCache = new WeakMap();
    const artWOnce = (el, key) => { const k = key + '|' + PU() + '|' + (document.fonts?.status || ''); const c = artWCache.get(el); if (c && c.k === k) return c.w; const w = artW(el); if (w) artWCache.set(el, { k, w }); return w; };
    // 牌子左右照字的墨留白、置中的東西落在整格（定案：寬度單數時往左取整）
    function syncInk() {
      const sum = stage.querySelector('.ex-process > summary');
      inkFit(sum, 5, sum && sum.textContent + ' ▶');
      for (const el of [$('ex-speed'), $('run-status'), stage.querySelector('.header-status .wallet'), ...stage.querySelectorAll('#run-items button.danger, #lantern-trail button, .ex-skill-ghost button')]) inkFit(el, 5);
      const sc = $('step-count'); inkFit(sc, 5, sc && '第 ' + sc.textContent);
      const nm = $('ex-pet-name');
      if (nm && nm.textContent.trim()) { inkFit(nm, 7); const w = artWOnce(nm, nm.textContent); if (w) setVar(nm, '--nx', String(Math.floor((66 - w) / 2))); }
      // 狀況牌：最長那行的墨離右框 7
      const st = stage.querySelector('.ex-status');
      if (st) {
        let cw = 0, ir = 0;
        for (const ln of st.querySelectorAll('#trail-cargo > span, #mission-progress > span')) {
          if (ln.closest('[hidden]')) continue;
          const k = inkOf(ln.textContent); if (!k) continue;
          cw = Math.max(cw, k.w); ir = Math.max(ir, k.w - k.r);
        }
        if (cw) setVar(st, '--br', String(7 - (cw - ir)));
      }
      const ctl = stage.querySelector('.game-toolbar .ex-controls');
      // 美術組｜像素介面（效能）：按鍵列的字、顯示的按鍵、畫面狀態都沒變就不再量（以前迷宮每走一步都量兩次＝兩次強制排版）
      const ctlKey = ctl && [ctl.textContent, ...[...ctl.querySelectorAll('*')].map(e => (e.hidden ? 'h' : '') + e.className), stage.className, document.body.className].join('|');
      if (ctl && (ctlKey !== ctlKeyLast || PU() !== ctlUnitLast) && (ctlKeyLast = ctlKey, ctlUnitLast = PU(), ctl.offsetParent)) {
        const w = artW(ctl);
        if (w) {
          const x0 = 256 - Math.ceil(w / 2);
          setVar(ctl, '--ctlx', String(x0));
          // 「放棄本場」：12-21 他「這按鈕別放這裡」「放在最底下那一排的右邊」→ 那排右緣再隔 6（跟那排按鍵之間一樣）
          const ab = stage.querySelector('#run-items button.danger');
          if (ab) setVar(ab, '--abx', String(x0 + w + 6));
        }
      }
    }

    function syncDeparture() {
      const m = $('mission').value, d = $('difficulty').value;
      for (const b of quests.children) b.setAttribute('aria-pressed', String(b.dataset.value === m));
      for (const b of diffs.children) b.setAttribute('aria-pressed', String(b.dataset.value === d));
      const note = $('db-note');
      const lines = DIFF_TXT[d] || DIFF_TXT.easy;
      if (note.dataset.d !== d) { note.dataset.d = d; note.replaceChildren(...lines.map(l => { const s = document.createElement('span'); s.textContent = l; return s; })); }
      const s = $('pet-select');
      const opt = s.options[s.selectedIndex];
      const card = $('db-card');
      const has = Boolean(opt && opt.value);
      card.hidden = !has;
      $('db-prev').disabled = $('db-next').disabled = s.options.length < 2;
      if (!has) return;
      const sp = speciesOf(opt.textContent);
      setData(card, 'species', sp);
      const m2 = opt.textContent.match(/^\S+\s(.+?)\s·\sLv\.\s(\d+)/);
      const nm = $('db-name');
      const key = opt.value + '|' + opt.textContent + '|' + (document.fonts?.status || '');
      if (nm.dataset.key !== key) {
        nm.dataset.key = key;
        const full = m2 ? m2[1] : opt.textContent;
        const lv = document.createElement('small'); lv.textContent = 'Lv.' + (m2 ? m2[2] : '1');
        // 美術組｜像素介面：卡內墨 2–115（114 格）放「名字＋空 6＋等級」→ 名字照實際字寬量，放不下保留開頭接「...」
        const lk = ink9(lv.textContent);
        let shown = lk ? window.PixelFitName?.(full, 114 - 6 - lk.w, ink9) : null;
        if (shown == null) shown = full.length > 4 ? full.slice(0, 3) + '...' : full;   // 字型還沒好：先用舊做法，fonts.ready 會再排一次
        nm.title = full; nm.setAttribute('aria-label', full + ' ' + lv.textContent);
        nm.replaceChildren(shown, lv);
        const ab = $('db-ability');
        const [an, at] = ABILITY[sp] || ABILITY.fox;
        const b1 = document.createElement('b'); b1.textContent = an;
        const s1 = document.createElement('span'); s1.textContent = at;
        ab.replaceChildren(b1, s1);
      }
      layoutCard();
      // 三條：體力、耐心、膽量（跟探索中同順序）
      const src = $('departure-resources');
      const vals = {};
      for (const p of src.querySelectorAll('progress')) vals[p.className] = [p.value, p.max];
      const bars = $('db-bars');
      const sig = JSON.stringify(vals);
      if (bars.dataset.sig !== sig) {
        bars.dataset.sig = sig;
        bars.replaceChildren(...[['hp', 'stamina', '體力'], ['pat', 'patience', '耐心'], ['brave', 'courage', '膽量']].map(([cls, k, label]) => {
          const row = document.createElement('div'); row.className = 'db-row ' + cls;
          const p = document.createElement('progress');
          const [v, mx] = vals[k] || [0, 1];
          p.max = mx; p.value = v; p.title = label + ' ' + Math.round(v) + ' / ' + mx; p.setAttribute('aria-label', p.title);
          row.append(p); return row;
        }));
      }
    }


    // ---------- 進場：寵物窩疊上來的佈告板（iframe）／從寵物窩過來直接開局／直接打開這頁 ----------
    const waitFor = (test, max) => new Promise(r => { const t0 = Date.now(); const k = setInterval(() => { if (test() || Date.now() - t0 > max) { clearInterval(k); r(); } }, 40); });
    const canStart = () => $('pet-select').options.length > 0 && !$('start').disabled;
    let go = null;
    try { go = JSON.parse(sessionStorage.getItem('ex-go') || 'null'); sessionStorage.removeItem('ex-go'); } catch {}
    const activeRun = () => Boolean(window.PixelSave?.()?.active);
    const resume = !overlay && activeRun() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let boardAuto = !overlay && !go && !resume;
    let lastDep = false;
    const depShown = () => Boolean(setup?.open) && getComputedStyle($('ex-departure')).display !== 'none';
    function watchDeparture() {
      const shown = depShown();
      if (shown && !lastDep) zoomReset(true);           // 佈告板進來：棋盤逐格縮回 1 倍
      if (shown && !lastDep && boardAuto && !starting) boardIn();
      lastDep = shown;
    }
    if (overlay) {
      stage.classList.add('db-gone');
      addEventListener('message', event => { if (event.source === parent && event.data?.type === 'db-open') boardIn(); });
      // 美術組｜像素介面（效能）：佈告板藏著時圖不會解碼 → 回報「好了」之前先把佈告板的圖解好（最多 2.5 秒），按下去滑進來第一格就是完整的
      waitFor(() => canStart() && depShown(), 8000).then(() => decode([$('ex-departure')], 2500)).then(() => parent.postMessage({ type: 'db-ready', ok: canStart() && depShown() }, '*'));
    } else if (resume) {
      // 中途退出又回來（12-21 他：「只要中途退出棋局，下次登入一樣要做打開掉落的動畫，掉至上一次的紀錄」）：
      // 全黑 → 棋盒轉進來 → 翻開 → 棋子和寵物掉回上次的位置 → 介面滑進來；explore.js 照樣停在「按空白鍵繼續」
      stage.classList.add('db-gone', 'ex-intro');
      deferBoard = true;
      document.documentElement.classList.remove('ex-go');
      (async () => {
        await introSpin(Boolean(go));                 // 從寵物窩退場過來那邊已經黑了；直接打開這頁先黑 3 格
        await waitFor(() => board.querySelector('.tiles:not(.ex-old-tiles)'), 8000);
        deferBoard = false;
        boardAuto = true;
        if (board.querySelector('.tiles:not(.ex-old-tiles)')) opening();
        else { frames.hidden = true; stage.classList.remove('ex-opening'); await hudIn(); }
      })();
    } else if (go) {
      stage.classList.add('db-gone', 'ex-intro');
      document.documentElement.classList.remove('ex-go');
      (async () => {
        const spun = introSpin(true);                 // 一進頁面就開始轉（寵物窩那邊已經黑了），同時等遊戲準備好
        await waitFor(canStart, 8000);
        for (const [id, v] of [['pet-select', go.pet], ['mission', go.mission], ['difficulty', go.difficulty]]) {
          const el = $(id);
          if (v && [...el.options].some(o => o.value === v) && el.value !== v) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }
        }
        await spun;
        boardAuto = true;
        wantOpening = true;
        replaying = true;
        try { form.requestSubmit($('start')); } finally { replaying = false; }
      })();
    }
    // 放棄本場後 explore.js 只把這場清掉、不會再打開出發設定（Demo 要自己點「出發設定」展開；新版沒有那顆鍵）
    // → 沒有進行中的探索、也沒有結算畫面時，自動打開，佈告板就會滑進來
    function reopenSetup() {
      if (overlay || !setup || setup.open || document.body.classList.contains('exploring')) return;
      if (stage.classList.contains('ex-intro') || $('start').disabled || $('result')?.hidden === false) return;
      setup.open = true;
    }
    let observer;
    const OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'disabled', 'open'] };
    function sync() {
      observer.disconnect();
      try { syncBoard(); syncHud(); syncDeparture(); reopenSetup(); watchDeparture(); } catch (err) { console.error('explore-ui', err); }
      observer.takeRecords();
      observer.observe(stage, OPTS);
    }
    observer = new MutationObserver(sync);
    observer.observe(stage, OPTS);
    sync();
    document.fonts?.ready.then(sync);
  });
})();
// ===== 美術組｜像素介面：探索頁（結束）=====
