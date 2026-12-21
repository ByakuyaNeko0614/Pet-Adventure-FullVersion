'use strict';
/* ===== 美術組｜像素介面：共用畫面小程式（開始）=====
  What does pixel-ui.js do?（李宇哲：像素介面的畫面小程式，只接組員程式畫好的畫面，不改組員的檔案）
    - 畫面縮放：512×384 美術格放大到貼滿視窗（上下貼邊；視窗比 4:3 窄時左右貼邊），位置對齊實際像素。
    - 提示條、像素確認視窗（接 #notice 和 confirm()）、名字太長補「...」、金幣只留數字、數值條對齊整數格。
    - 寵物窩：進場滑入、帶夥伴去探險時疊上任務佈告板（adventure.html?board=1）、退場過場。
    - 孵化室：夥伴資料卡、定案的字、破殼白光圈。
    雲端存檔（GitHub Pages／Apps Script）時：登入框、帳號牌、登出、存檔都由 account.js／ui.js／repository.js 處理，
    這裡只讀 Repository 留在 sessionStorage 的畫面快取來判斷「有沒有進行中的冒險、夥伴數」。
    本機試玩（npm start，沒有後端）時才用這裡的簡易登入框和「每個帳號一份 localStorage 存檔」。
*/
(() => {
  // 雲端存檔模式：判斷方式跟 account.js 一樣（data-mode="sheets"，或在 GitHub Pages 正式網址）
  const CLOUD = document.documentElement.dataset.mode === 'sheets' ||
    (location.origin === 'https://byakuyaneko0614.github.io' && location.pathname.startsWith('/Pet-Adventure-FullVersion/'));
  // 目前的存檔畫面資料：本機讀 localStorage；雲端讀 repository.js 存在 sessionStorage 的最新快取（pet-adventure-view:…）
  function saveView() {
    try {
      if (!CLOUD) return JSON.parse(localStorage.getItem('pet-treasure-adventure-v1') || 'null');
      const acc = window.Account;
      if (acc?.player) {
        const v = JSON.parse(sessionStorage.getItem('pet-adventure-view:' + acc.cacheKey + ':' + acc.player.playerId) || 'null')?.result;
        return v?.data ? { ...v.data, active: v.active || v.data.active } : null;
      }
      let best = null;
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (!k || !k.startsWith('pet-adventure-view:')) continue;
        const v = JSON.parse(sessionStorage.getItem(k))?.result;
        if (v?.data && (!best || v.data.revision >= best.revision)) best = { ...v.data, active: v.active || v.data.active };
      }
      return best;
    } catch { return null; }
  }
  window.PixelSave = saveView;
  const KEY = 'pet-adventure-trial-player';
  const player = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  const activeRun = () => Boolean(saveView()?.active);

  // ---------- 第一次進頁面：圖還沒載完，進場動畫先停在第一格，等這頁的圖都載好、解碼好再一起開始 ----------
  // （12-21 他：「補給小舖第一次點的時候動畫會卡住」：第一次進來，貨架掉下來的時候道具圖還在一張一張載）
  if (/(^|\/)shop\.html$/.test(location.pathname)) document.documentElement.classList.add('px-wait');
  // 這頁看得到的圖（背景圖、邊框圖、img）都載好、解碼好，字型也好了
  async function stageImages() {
    const urls = new Set();
    const grab = v => { for (const m of String(v || '').matchAll(/url\(["']?([^"')]+)["']?\)/g)) urls.add(m[1]); };
    const st = document.getElementById('stage');
    if (st) for (const el of [st, ...st.querySelectorAll('*')]) {
      if (el.checkVisibility && !el.checkVisibility()) continue;   // 收起來的小窗（使用、確認）不用等
      for (const ps of [null, '::before', '::after']) { const cs = getComputedStyle(el, ps); grab(cs.backgroundImage); grab(cs.borderImageSource); }
      if (el.tagName === 'IMG' && el.currentSrc) urls.add(el.currentSrc);
    }
    await Promise.all([...urls].map(src => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); }));
    try { await document.fonts?.ready; } catch {}
  }
  const frame = () => new Promise(r => requestAnimationFrame(r));
  // 遊戲把存檔畫上去了沒：右欄金幣從「—」變成數字（ui.js 同一步畫頁面內容）；選單頁沒有這欄
  const dataShown = () => { const h = document.getElementById('site-header'); if (!h) return true; const w = h.querySelector('.wallet'); return Boolean(w && /\d/.test(w.textContent)); };
  // 這頁準備好了：遊戲程式跑完、存檔畫上去、看得到的圖都解碼好（等存檔最多 1.5 秒）；要用到才開始等
  let readyP = null;
  const pageReady = () => readyP ||= (async () => {
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    await frame();
    const t0 = performance.now();
    while (!dataShown() && performance.now() - t0 < 1500) await frame();
    await stageImages();
  })();
  // 小舖：準備好的那一格才拿掉 px-wait（最多等 4 秒，網路再慢也照播）；有換頁蓋著時跟拿掉舊畫面同一格
  let revealNow = () => {};
  window.trialStageReady = new Promise(resolve => {
    const root = document.documentElement;
    if (!root.classList.contains('px-wait')) { resolve(); return; }
    let over = false;
    const done = () => { if (over) return; over = true; root.classList.remove('px-wait'); revealNow(); resolve(); };
    setTimeout(done, 4000);
    pageReady().then(frame).then(done);
  });

  // ---------- 換頁不閃黑（12-21 20:39 他：「我這個點進去之後，為什麼會閃一下黑色」）----------
  // 每頁是各自的網頁：按選單板換頁時，新頁第一兩格只有黑底（遊戲程式還沒排好畫面、圖還在解碼），
  // 接著一兩格是還沒讀存檔的樣子（蛋、空紀錄、金幣「—」），之後才完整。
  // → style.css 開了同網域換頁的 view transition：舊頁畫面先蓋在最上面（vt-hold）；新頁準備好
  //   （pageReady）的下一格才拿掉、一次換過去（最多等 1.5 秒，網路再慢也照換）。
  //   本來就從全黑開始的進場（按開始冒險→寵物窩光點暈開、去探險／中途退出又回來→棋盒轉進來）：
  //   全黑那格一畫上去就換，開頭那段才不會被舊畫面蓋掉（舊畫面那時也已經收成全黑）。
  addEventListener('pagereveal', e => {
    const vt = e.viewTransition;
    if (!vt) return;
    const root = document.documentElement;
    root.classList.add('vt-hold');
    let over = false;
    const reveal = () => { if (over) return; over = true; root.classList.remove('vt-hold'); try { vt.skipTransition(); } catch {} };
    setTimeout(reveal, 1500);
    let introWanted = false;
    try { introWanted = root.classList.contains('ex-go') || (/(^|\/)hatch\.html$/.test(location.pathname) && sessionStorage.getItem('pet-adventure-intro') === 'home'); } catch {}
    const introOn = () => root.classList.contains('ex-go') || Boolean(document.getElementById('stage')?.matches('.intro-home, .ex-intro'));
    (async () => {
      if (introWanted || introOn()) {
        while (!over && !introOn() && document.readyState === 'loading') await frame();
        if (introOn()) { await frame(); reveal(); return; }
      }
      if (root.classList.contains('px-wait')) { revealNow = reveal; return; }
      await pageReady();
      await frame();
      reveal();
    })();
  });
  // ---------- 按下去、切換狀態才用到的圖，這頁載好後先載進記憶體（12-21 22:03 他：「現在按了變成整個消失」）----------
  // 選單板、按鍵按下去會換成另一張圖（:active、按下、受傷棋子…）；那張圖原本按下去才開始抓，
  // 網路慢時抓到之前那格是空的（選單板是一整張圖，所以整塊消失）。
  // → 掃樣式表：狀態規則拿掉狀態後這頁有那個東西、或一般規則裡放在自訂屬性的圖（--img-press 這類），先載好、解碼好，留著不放。
  const STATE_SEL = /:not\((?::disabled|\[disabled\])\)|:active|:hover|\.is-pressed|\[aria-pressed(?:="[^"]*")?\]|\[data-mood="[^"]*"\]|:disabled|\[disabled\]/g;
  const stateKept = new Map();
  // 美術組｜像素介面（效能）：整份樣式表掃一遍要 70 多毫秒（CPU 慢 4 倍時），以前在 load 一次做完，剛好卡在棋盒轉進來那段。
  // → 改成瀏覽器空閒時分段掃（每段不超過一格畫面的空檔），同一頁同時只跑一輪；掃到的圖照樣先載好、解碼好留著。
  let stateRun = null, stateAgain = false;
  const idle = (cb) => window.requestIdleCallback ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(() => cb({ didTimeout: true, timeRemaining: () => 8 }), 50);
  function preloadStateImages() {
    if (stateRun) { stateAgain = true; return; }
    const jobs = [];
    const collect = (rules, base) => { for (const r of rules) { if (r instanceof CSSStyleRule) { if (r.style.cssText.includes('url(')) jobs.push([r, base]); } else if (r.cssRules) collect(r.cssRules, base); } };
    for (const sheet of document.styleSheets) { try { collect(sheet.cssRules, sheet.href || document.baseURI); } catch {} }
    let i = 0;
    stateRun = true;
    const step = dl => {
      const t0 = performance.now();
      const budget = dl.didTimeout ? 6 : Math.max(2, dl.timeRemaining() - 1);
      while (i < jobs.length && performance.now() - t0 < budget) { const [r, base] = jobs[i++]; stateRule(r, base); }
      if (i < jobs.length) { idle(step); return; }
      stateRun = null;
      if (stateAgain) { stateAgain = false; idle(() => preloadStateImages()); }
    };
    idle(step);
  }
  function stateRule(r, base) {
    const plain = r.selectorText.replace(STATE_SEL, '');
    const isState = plain !== r.selectorText;
    let hit = false;
    try { hit = Boolean(document.querySelector(isState ? plain : r.selectorText)); } catch {}
    if (!hit) return;
    const text = isState ? r.style.cssText : [...r.style].filter(p => p.startsWith('--')).map(p => r.style.getPropertyValue(p)).join(' ');
    for (const m of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      let href; try { href = new URL(m[1], base).href; } catch { continue; }
      if (stateKept.has(href)) continue;
      const im = new Image();
      im.src = href;
      im.decode?.().catch(() => {});
      stateKept.set(href, im);
    }
  }
  window.trialPreloadStates = preloadStateImages;     // 迷宮頁棋子出來（知道是哪隻）後再叫一次

  // ---------- 美術組｜像素介面（效能）：下一幕要用的圖先解碼好，再開始動 ----------
  // （12-21 他：「很多東西都會跑一下才會出現」「開啟棋盤，以及蛋殼碎掉的白色閃光」最卡）
  // 動畫開始前，把那一幕會出現的圖（img、背景圖、邊框圖，含 ::before/::after）都先 decode；
  // 同一張圖只解一次、留著不放。最多等 max 毫秒（預設 1.5 秒）就照常開始，網路再慢、圖壞掉也不會卡住。
  const decodedImgs = new Map();
  const decodeOne = href => {
    let e = decodedImgs.get(href);
    if (!e) { const im = new Image(); im.src = href; e = { im, p: (im.decode ? im.decode() : Promise.resolve()).catch(() => {}) }; decodedImgs.set(href, e); }
    return e.p;
  };
  function imageUrlsIn(roots) {
    const urls = new Set();
    const grab = v => { if (!v || v === 'none') return; for (const m of String(v).matchAll(/url\(["']?([^"')]+)["']?\)/g)) { try { urls.add(new URL(m[1], document.baseURI).href); } catch {} } };
    for (const root of roots) {
      if (!root) continue;
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.tagName === 'SCRIPT' || el.tagName === 'TEMPLATE') continue;
        for (const ps of [null, '::before', '::after']) { const cs = getComputedStyle(el, ps); grab(cs.backgroundImage); grab(cs.borderImageSource); }
        if (el.tagName === 'IMG' && (el.currentSrc || el.src)) urls.add(el.currentSrc || el.src);
      }
    }
    return urls;
  }
  // target：網址陣列，或元素（一個或一串）；回傳的 Promise 一定會在 max 毫秒內結束
  window.PixelDecode = (target, max = 1500) => {
    const list = Array.isArray(target) && typeof target[0] === 'string' ? target.map(u => new URL(u, document.baseURI).href)
      : [...imageUrlsIn(target instanceof Element ? [target] : [...(target || [])])];
    if (!list.length) return Promise.resolve();
    return Promise.race([Promise.all(list.map(decodeOne)), new Promise(r => setTimeout(r, max))]);
  };
  addEventListener('load', () => requestAnimationFrame(() => preloadStateImages()));

  // 其他頁的圖先在背景載（只載介面的小圖，一次 1 MB 多），第一次進小舖、孵化室、探險時就不用等
  // 只抓這個網站自己 web/assets/ 裡的圖（清單 web/pixel-ui-assets.json），不碰遊戲、帳號、存檔的連線。
  // Apps Script 直開的舊模式（data-mode="sheets"）網址會指到 Apps Script，不抓。
  function prefetchOtherPages() {
    if (/[?&]board=1\b/.test(location.search) || document.documentElement.dataset.mode === 'sheets') return;
    try { if (sessionStorage.getItem('pixel-ui-prefetched')) return; sessionStorage.setItem('pixel-ui-prefetched', '1'); } catch {}
    setTimeout(() => {
      fetch('web/pixel-ui-assets.json', { credentials: 'same-origin' }).then(r => r.json()).then(list => {
        for (const f of list) {
          if (typeof f !== 'string' || !/^[a-z0-9-]+\.(?:webp|png|jpg)$/.test(f)) continue; const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'image'; l.href = 'web/assets/' + f; document.head.append(l); }
      }).catch(() => {});
    }, 1500);
  }

  // 每個試玩帳號各自一份存檔（12-21 他：「新建新的帳號，紀錄跟上一個一樣」）
  // 遊戲只認固定的幾個 key → 換帳號時把這幾份收進舊帳號的抽屜，再拿出新帳號的（新帳號沒有＝從頭開始）
  const DATA_KEYS = ['pet-treasure-adventure-v1', 'pet-home-room', 'pet-home-life-v1', 'pet-treasure-mission-demo'];
  const ACC_KEY = 'pet-adventure-trial-accounts';
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
  const accounts = () => { try { return JSON.parse(lsGet(ACC_KEY) || '{}') || {}; } catch { return {}; } };
  const slot = (name, k) => 'pet-adventure-trial:' + name + ':' + k;
  const stash = name => { if (name) for (const k of DATA_KEYS) lsSet(slot(name, k), lsGet(k)); };
  const unstash = name => { for (const k of DATA_KEYS) lsSet(k, name ? lsGet(slot(name, k)) : null); };
  function logout() { const cur = player(); stash(cur); unstash(''); lsSet(KEY, null); }
  // 第 3 版以前沒有帳號表（所有帳號共用一份存檔）：目前登入的人就是這份存檔的主人（下次登入時記下密碼）；
  // 沒人登入時先收進「舊存檔」抽屜，第一個用舊帳號名字登入的人拿走，才不會被新帳號蓋掉
  const LEGACY = ' legacy';                         // 帳號名字不能有空白 → 不會跟真的帳號撞名
  if (!CLOUD && lsGet(ACC_KEY) == null) {
    const acc = {}, cur = player();
    if (cur) acc[cur] = { pw: null };
    else if (DATA_KEYS.some(k => lsGet(k) != null)) { stash(LEGACY); unstash(''); }
    lsSet(ACC_KEY, JSON.stringify(acc));
  }
  const hasLegacy = () => DATA_KEYS.some(k => lsGet(slot(LEGACY, k)) != null);
  function claimLegacy(name) { for (const k of DATA_KEYS) { lsSet(slot(name, k), lsGet(slot(LEGACY, k))); lsSet(slot(LEGACY, k), null); } }
  // 在別頁按登出：遊戲自己的程式離開頁面時還會再存一次（home.js pagehide、explore.js 切走時存進度）
  // → 先記一個「要登出」，到下一頁（還沒有遊戲程式在跑）才把存檔收進帳號抽屜，最後那次存檔才不會漏到下一個帳號
  const OUT_KEY = 'pet-adventure-trial-logout';
  let justOut = false;                              // 剛登出 → 選單頁的訊息紙條寫「已登出」（定案 msg_out）
  if (!CLOUD) try { if (sessionStorage.getItem(OUT_KEY)) { sessionStorage.removeItem(OUT_KEY); logout(); justOut = true; } } catch {}
  async function hashPw(name, pw) {
    const text = 'pet-trial:' + name + ':' + pw;
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    } catch { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return 'f' + h.toString(16); }
  }

  // 畫面大小（12-21 18:55 他：「我說的全銀幕是指那個框框大小」「屋子的框框大小」「至少上下要貼到邊」）：
  //   整個畫面（512×384 美術格，屋子那個金線框就是畫面外緣）放大到剛好貼滿框框：
  //   框框比 4:3 寬 → 上下貼邊、左右留黑；比 4:3 窄 → 左右貼邊、上下留黑（不然兩邊的按鍵會被切掉）。
  //   1 美術格＝K 個螢幕實際像素，K 多半是小數（例：框框 800 高、視網膜 → 4.17）。圖用 pixelated 取最近的點、
  //   Mac 的字不反鋸齒（-webkit-font-smoothing: none），所以不糊，只是筆畫有的 4 點有的 5 點。
  //   （第 5 版為了筆畫一樣粗改成只用整數倍，框框不是剛好倍數時上下會留黑邊；他要的是貼邊。）
  //   位置對齊到實際像素：畫面左上角、高（或寬）都是整數個實際像素。
  // 美術組｜像素介面（效能）：--u 只在這裡設定 → 記住數字給其他程式用（PixelUnit），
  // 不用每次 getComputedStyle 讀回來（每讀一次都會逼瀏覽器先把整頁樣式重算一遍，迷宮每走一步都在讀）
  let unitNow = 0;
  window.PixelUnit = () => unitNow || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
  function fit() {
    const w = Math.min(innerWidth, document.documentElement.clientWidth || innerWidth);
    const h = innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const K = Math.min(Math.round(w * dpr) / 512, Math.round(h * dpr) / 384);
    const unit = K / dpr;
    unitNow = unit;
    const root = document.documentElement.style;
    root.setProperty('--u', unit + 'px');
    const sw = 512 * unit, sh = 384 * unit;
    root.setProperty('--sx', Math.max(0, Math.round((w - sw) / 2 * dpr)) / dpr + 'px');
    root.setProperty('--sy', Math.max(0, Math.round((h - sh) / 2 * dpr)) / dpr + 'px');
  }
  fit();
  // 迷宮頁：在寵物窩上當佈告板（iframe）時背景透明、不放音樂；從寵物窩出發過來時一開始全黑
  try {
    if (/[?&]board=1\b/.test(location.search)) {
      document.documentElement.classList.add('db-overlay');
      HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    } else if (sessionStorage.getItem('ex-go') || (/adventure\.html$/.test(location.pathname) && activeRun())) document.documentElement.classList.add('ex-go');
  } catch {}
  matchMedia?.('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)').addEventListener?.('change', fit);
  addEventListener('resize', fit);

  // 名字放不下：一個字一個字拿掉，後面補「...」（7×7 字型的「…」在中間，所以用三個點）
  function ellipsis(el, name) {
    // 字距會在最後一個字後面多留 1 美術格，所以容許多 1 格
    const unit = window.PixelUnit();
    const fits = () => el.scrollWidth <= el.clientWidth + unit + 1;
    el.textContent = name;
    if (!el.dataset.fontWait) {        // 像素字型還沒載好時量出來的寬度不準，載好後再量一次
      el.dataset.fontWait = '1';
      document.fonts?.ready.then(() => ellipsis(el, name));
    }
    if (fits()) return;
    let s = name;
    while (s.length > 1) {
      s = s.slice(0, -1);
      el.textContent = s + '...';
      if (fits()) return;
    }
  }
  window.TrialEllipsis = ellipsis;



  // ---------- 共用：畫面上的東西往最近的邊退場／從最近的邊滑進來 ----------
  // 照任務佈告板 v2 定案（departure-board/製作腳本/board_anim_v2.py「④其他東西退場」）：
  // 每樣東西往離它最近的那一邊走（左右一樣近時走左右），同一邊的走一樣遠、剛好出畫面再多 4 格；
  // 離邊越遠的越晚走（最多晚 4 格）；12 格（24fps）ease-in-back，位置對齊美術格。
  const FRAME = 1000 / 24;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const artUnit = () => window.PixelUnit();
  function stageItems(stage, skip, includeHidden) {
    const out = [];
    const walk = el => {
      for (const c of el.children) {
        if (skip && c.matches(skip)) continue;
        const cs = getComputedStyle(c);
        if (cs.display === 'none') continue;
        if (cs.display === 'contents') { walk(c); continue; }
        if (cs.position !== 'absolute' && cs.position !== 'fixed') { walk(c); continue; }   // 沒定位的外框（可能 0 大小）：往裡面找
        const r = c.getBoundingClientRect();
        if (!r.width || !r.height || (cs.visibility === 'hidden' && !includeHidden)) continue;
        out.push(c);
      }
    };
    walk(stage);
    return out;
  }
  function planMoves(stage, items) {
    const u = artUnit(), sr = stage.getBoundingClientRect();
    const plan = items.map(el => {
      const r = el.getBoundingClientRect();
      const x0 = (r.left - sr.left) / u, y0 = (r.top - sr.top) / u, x1 = (r.right - sr.left) / u, y1 = (r.bottom - sr.top) / u;
      const near = [['L', x0], ['R', 512 - x1], ['U', y0], ['D', 384 - y1]].sort((a, b) => a[1] - b[1] || 'LRUD'.indexOf(a[0]) - 'LRUD'.indexOf(b[0]));
      const d = el.dataset.moveDir || near[0][0];
      return { el, d, dist: { L: x1, R: 512 - x0, U: y1, D: 384 - y0 }[d] + 4, edge: { L: x0, R: 512 - x1, U: y0, D: 384 - y1 }[d] };
    });
    const gmax = {};
    plan.forEach(p => { gmax[p.d] = Math.max(gmax[p.d] || 0, p.dist); });
    const emax = Math.max(1, ...plan.map(p => Math.max(p.edge, 0)));
    plan.forEach(p => { p.dist = Math.ceil(gmax[p.d]); p.delay = Math.round(4 * Math.max(p.edge, 0) / emax); });
    for (const p of plan) {                       // 疊在別的東西上面的（名牌、數值條、對話文字…）跟著那樣東西一起走
      const host = p.el.dataset.moveWith && plan.find(q => q.el.matches(p.el.dataset.moveWith));
      if (host) { p.d = host.d; p.dist = host.dist; p.delay = host.delay; }
    }
    return plan;
  }
  // 美術組｜像素介面（效能）：以前每樣東西各自「拿掉 class → 強制重算 → 加 class」，N 樣東西就整頁重算 N 次（迷宮介面滑進來那格卡 0.27 秒）。
  // 現在先全部設好、拿掉舊 class，要重播的才強制重算一次，再一起加上 → 同一格開始，動畫、時間、位移都跟原本一樣。
  function applyMove(plan, cls, reverseDelay) {
    let restart = false;
    for (const p of plan) {
      const [dx, dy] = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[p.d];
      p.el.style.setProperty('--mvx', dx * p.dist);
      p.el.style.setProperty('--mvy', dy * p.dist);
      p.el.style.setProperty('--mvdelay', (reverseDelay ? 4 - p.delay : p.delay) * FRAME + 'ms');
      if (p.el.classList.contains('px-move-out') || p.el.classList.contains('px-move-in')) { restart = true; p.el.classList.remove('px-move-out', 'px-move-in'); }
    }
    if (restart) void document.documentElement.offsetWidth;
    for (const p of plan) p.el.classList.add(cls);
  }
  async function moveOut(stage, items) {
    applyMove(planMoves(stage, items), 'px-move-out', false);
    await wait(17 * FRAME);                       // 12 格＋最晚 4 格＋1
  }
  async function moveIn(stage, items) {
    const plan = planMoves(stage, items);
    applyMove(plan, 'px-move-in', true);
    await wait(17 * FRAME);
    plan.forEach(p => p.el.classList.remove('px-move-in'));
  }
  window.TrialMove = { stageItems, moveOut, moveIn, wait, FRAME };

  // ---------- 寵物窩按「帶夥伴去探險」：任務佈告板疊在寵物窩上（照佈告板 v2 定案影片） ----------
  // 佈告板是 adventure.html 的表單，放在透明的 iframe 裡疊上來；按開始探索後佈告板往右出去、
  // 寵物窩的東西往四邊退場、全黑，再換到迷宮頁接「棋盒轉進來 → 翻開 → 棋子落下」。
  function homeBoard() {
    const stage = document.getElementById('stage');
    const go = document.querySelector('.home-adventure');
    if (!stage || !go || document.body.dataset.page !== 'hatch') return;
    let frame = null, ready = false, frameOk = false, loadedSave = '', opening = false;
    const saveNow = () => { const v = saveView(); return v ? JSON.stringify(v) : ''; };
    // 有還沒結束的冒險時不疊佈告板（直接進迷宮頁接著玩），免得背景的迷宮頁自己跑起來
    const hasActiveRun = () => Boolean(saveView()?.active);
    function make() {
      frame?.remove();
      ready = false;
      frame = document.createElement('iframe');
      frame.className = 'db-frame';
      frame.title = '任務佈告板';
      frame.src = 'adventure.html?board=1';
      frame.tabIndex = -1;
      document.body.append(frame);
      loadedSave = saveNow();
    }
    addEventListener('message', async event => {
      if (event.source !== frame?.contentWindow) return;
      const m = event.data || {};
      if (m.type === 'db-ready') { ready = true; frameOk = Boolean(m.ok); }
      if (m.type === 'db-closed') { frame.classList.remove('shown'); opening = false; }
      if (m.type === 'db-start') {
        frame.classList.remove('shown');
        await leave(m.sel || {});
      }
    });
    // 退場（定案）：介面往四邊退、房間往上 → 全黑 → 換到迷宮頁（那邊接著轉進來、翻開、棋子掉下來）
    async function leave(sel) {
        try { sessionStorage.setItem('ex-go', JSON.stringify(sel)); } catch {}
        await wait(4 * FRAME);
        stage.classList.remove('intro-hold', 'intro-home');
        stage.classList.add('home-leaving');
        // home.js 每秒重畫一次 #home-status（名字、想法、數值條、肚子精神），退場途中會在原位重新冒出來
        // → 先放一份不會再變的複本來退場，原本那份藏起來（home.js 照樣畫它，但看不到）
        stage.querySelector('#home-status.intro-snap')?.remove();
        const live = stage.querySelector('#home-status');
        if (live && !live.classList.contains('frozen-src')) {
          const snap = live.cloneNode(true);
          live.after(snap);
          live.classList.add('frozen-src');
        }
        const ui = stageItems(stage, '.home-intro, .journal-sheet, .db-frame, #notice, .px-confirm, .frozen-src');
        const WITH = [['#home-status h2, .home-resources progress', '.ui-stats'], ['.home-thought, #home-status .fine-print, #home-feedback', '.home-dialog'],
          ['.header-status .wallet', '.ui-coins'], ['.header-status .account-name + button', '.header-status .account-name']];
        for (const el of ui) for (const [sel, host] of WITH) if (el.matches(sel)) el.dataset.moveWith = host;
        // 方向照定案腳本：數值面板、邀請、金幣、路標往左；房間往上；對話框、白狐頭像往下；其他往右
        const DIR = [['.ui-stats, .home-invitations button, .ui-coins, .home-adventure, .home-hatch-first', 'L'], ['#home-world', 'U'], ['.home-dialog, .home-speaker, .ui-nameplate', 'D']];
        for (const el of ui) { const hit = DIR.find(([sel]) => el.matches(sel)); el.dataset.moveDir = hit ? hit[1] : 'R'; }
        splitFrame(stage, ui);
        await moveOut(stage, ui.filter(el => !el.classList.contains('ui-frame')).concat([...stage.querySelectorAll('.ui-frame-part')]));
        stage.classList.add('home-black');
        await wait(2 * FRAME);                        // 定案是黑 3 格；換頁本身約 0.05 秒，這裡等 2 格，合起來約 3 格
        location.href = go.href;
    }
    // 全畫面邊框拆成上下左右四塊，各自往自己那邊退（定案做法，不然底邊那條線會從畫面中間掃過去）
    function splitFrame(stage) {
      const fr = stage.querySelector('.ui-frame');
      if (!fr) return;
      const clips = {
        U: 'polygon(0 0, 100% 0, 62.5% 50%, 37.5% 50%)',
        D: 'polygon(0 100%, 100% 100%, 62.5% 50%, 37.5% 50%)',
        L: 'polygon(0 0, 37.5% 50%, 0 100%)',
        R: 'polygon(100% 0, 62.5% 50%, 100% 100%)'
      };
      for (const [d, clip] of Object.entries(clips)) {
        const part = fr.cloneNode(true);
        part.classList.add('ui-frame-part');
        part.dataset.moveDir = d;
        part.style.clipPath = clip;
        fr.after(part);
      }
      fr.style.visibility = 'hidden';
    }
    go.addEventListener('click', async event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      event.preventDefault();
      if (opening) return;
      // 還有沒走完的棋局（中途退出）：不開佈告板，照樣退場、換頁，迷宮頁會重播翻開和掉落、棋子掉回上次的位置
      if (hasActiveRun()) { opening = true; go.classList.add('is-pressed'); await wait(4 * FRAME); go.classList.remove('is-pressed'); await leave({ resume: 1 }); return; }
      opening = true;
      go.classList.add('is-pressed');
      if (!frame || saveNow() !== loadedSave) make();              // 夥伴狀態變過：重新載一次，佈告板上的數值才是最新的
      const t0 = Date.now();
      while (!ready && Date.now() - t0 < 8000) await wait(30);
      await wait(Math.max(0, 4 * FRAME - (Date.now() - t0)));
      go.classList.remove('is-pressed');
      if (!ready || !frameOk) { location.href = go.href; return; }
      frame.classList.add('shown');
      frame.contentWindow.postMessage({ type: 'db-open' }, '*');
    });
    // 先在背景載好，按下去才能馬上滑進來
    setTimeout(() => { if (!hasActiveRun()) make(); }, 600);
  }

  // 4. 提示條（#notice）：畫面最上面正中間，完成＝羊皮紙＋金勾、出錯＝酒紅＋驚嘆號；3.5 秒後自己收起來
  function toast() {
    const notice = document.getElementById('notice');
    if (!notice) return;
    const stage = document.getElementById('stage');
    if (stage && notice.parentElement !== stage) stage.append(notice);   // 放到最上層，不被別的面板蓋住
    let timer = 0, last = '';
    const show = () => {
      const text = notice.hidden ? '' : notice.textContent.trim();
      if (!text) { notice.classList.remove('toast-on'); last = ''; return; }
      if (text === last && notice.classList.contains('toast-on')) return;
      last = text;
      notice.classList.remove('toast-on'); void notice.offsetWidth; notice.classList.add('toast-on');
      clearTimeout(timer);
      timer = setTimeout(() => notice.classList.remove('toast-on'), notice.classList.contains('error') ? 5000 : 3500);
    };
    new MutationObserver(show).observe(notice, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    notice.addEventListener('click', () => notice.classList.remove('toast-on'));
    show();
  }

  // 5. 確認視窗：Demo 用瀏覽器內建 confirm()，試玩版換成像素小窗（不改組員的程式：
  //    先擋下來回答「否」，按了確定再讓同一顆鍵重按一次、這次回答「是」）
  function confirmDialog() {
    const host = document.getElementById('stage') || document.body;
    const dim = document.createElement('div'); dim.className = 'ui-confirm-dim'; dim.hidden = true;
    const box = document.createElement('div'); box.className = 'ui-confirm'; box.hidden = true;
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<h3 class="ui-confirm-title"></h3><div class="ui-confirm-row"><span class="ui-confirm-pet" hidden></span><p class="ui-confirm-text"></p></div>' +
      '<div class="ui-confirm-buttons"><button type="button" class="ui-confirm-ok"></button><button type="button" class="ui-confirm-cancel">取消</button></div>';
    host.append(dim, box);
    let lastTarget = null, approved = false;
    document.addEventListener('click', e => { if (!box.contains(e.target)) lastTarget = e.target.closest('button, a, [role=button]'); }, true);
    const close = () => { box.hidden = dim.hidden = true; if (lastTarget && lastTarget.focus) lastTarget.focus(); };
    box.querySelector('.ui-confirm-cancel').addEventListener('click', close);
    dim.addEventListener('click', close);
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    box.querySelector('.ui-confirm-ok').addEventListener('click', () => {
      const target = lastTarget; close();
      if (target) { approved = true; try { target.click(); } finally { approved = false; } }
    });
    window.confirm = message => {
      if (approved) { approved = false; return true; }
      const m = String(message).match(/要放生「(.+?)」嗎？\s*(.*)$/);
      const title = m ? '放生\u00a0' + m[1] : /刪除/.test(message) ? '刪除' : '確認';
      const lines = m ? [`要放生${m[1]}嗎？`, '放生之後就找不回來了。'] : String(message).split(/(?<=？)/);
      box.querySelector('.ui-confirm-title').textContent = title;
      const text = box.querySelector('.ui-confirm-text'); text.replaceChildren(...lines.map(t => { const s = document.createElement('span'); s.textContent = t.trim(); return s; }));
      box.querySelector('.ui-confirm-ok').textContent = m ? '確定放生' : /刪除/.test(message) ? '確定刪除' : '確定';
      const pet = box.querySelector('.ui-confirm-pet');
      const sp = document.getElementById('pet-detail')?.dataset.species;
      pet.hidden = !(m && sp); if (sp) pet.dataset.species = sp;
      box.hidden = dim.hidden = false;
      box.querySelector('.ui-confirm-cancel').focus();
      return false;
    };
  }

  // 雲端登入框（account.js 的 #account-gate）比照試玩版：
  //   空欄位按登入 → 像素紙條「請輸入帳號／請輸入密碼」（不跳瀏覽器的英文泡泡）；驗證規則照 account.js 欄位上寫的（必填、密碼至少 minlength 個字）
  //   登出 → 直接回到登入框，紙條寫「已登出」；訊息太長時紙條左右各加長一樣多，再長就換行（見下面「登入紙條的字和大小」那段）
  //   帳號、密碼、伺服器驗證都還是 account.js 和後端在做，這裡只管顯示。
  function cloudLoginBox() {
    const gate = document.getElementById('account-gate');
    const form = document.getElementById('account-form');
    const user = document.getElementById('account-username');
    const pass = document.getElementById('account-password');
    const msg = document.getElementById('account-message');
    const back = document.getElementById('account-return');
    const primary = document.getElementById('account-submit');
    const mode = document.getElementById('account-mode');
    if (!gate || !form || !user || !pass || !msg) return;
    form.noValidate = true;
    // 切換鍵的字照試玩版（account.js 寫「已有帳號，回到登入」；切換本身還是 account.js 在做，這裡只換顯示的字）
    if (mode) {
      const relabel = () => { if (mode.textContent === '已有帳號，回到登入') mode.textContent = '已經有帳號？回到登入'; };
      new MutationObserver(relabel).observe(mode, { childList: true, characterData: true, subtree: true });
      relabel();
    }
    document.addEventListener('submit', event => {
      if (event.target !== form) return;
      const min = Number(pass.getAttribute('minlength')) || 3;
      const max = Number(pass.getAttribute('maxlength')) || 128;
      let text = '', focus = null;
      if (!user.value.trim()) { text = '請輸入帳號'; focus = user; }
      else if (!pass.value) { text = '請輸入密碼'; focus = pass; }
      else if (pass.value.length < min) { text = `密碼要 ${min}～128 個字`; focus = pass; }
      else if (pass.value.length > max) { text = `密碼要 ${min}～128 個字`; focus = pass; }
      if (!text) { msg.classList.remove('is-info'); return; }
      event.preventDefault(); event.stopImmediatePropagation();          // 不送到 account.js（它會直接連後端）
      msg.classList.remove('is-info'); msg.textContent = text; focus.focus();
    }, true);
    // ── 美術組｜像素介面：登入紙條的字和大小（起）──────────────────────────────
    // 只改「顯示」：account.js 寫進 #account-message 的字，這裡整理後再量寬度擺紙條；驗證、帳密、後端都不動。
    //   ・去掉技術前綴（Apps Script 傳回來的「Error: 」「TypeError: 」等），也照試玩版不加句號。
    //   ・後端帳號格式那句（帳號請用 3–24 個文字、數字、底線或連字號）換成短一點的同義說法。
    const ACCOUNT_RULE = /^帳號請用\s*3\s*[–—~～-]\s*24\s*個文字、數字、底線或連字號/;
    const tidy = () => {
      let t = msg.textContent;
      t = t.replace(/^\s*(?:[A-Za-z]*Error\s*:\s*)+/, '').replace(/。$/, '');
      if (ACCOUNT_RULE.test(t)) t = '帳號 3–24 字，可用文字、數字、_ 及 -';
      if (t !== msg.textContent) msg.textContent = t;
    };
    // 紙條大小（單位都是美術格 --u；選單頁 512×384，金框內安全區左右各留 8 格）
    //   一行放得下：跟原本一樣，以登入框中線（第 116.5 格）置中，左右各加長一樣多。
    //   放不下：最寬到碰安全區（217 格，還是跟登入框置中）就換行，紙條往上長，最多兩行剛好塞在標題（到第 120 格）
    //           和「切換登入／建立帳號」鍵（第 152 格起）中間，不蓋到兩者。
    //   兩行還放不下（目前程式裡沒有這麼長的訊息）：改用整個安全區的寬度（8～504 格，跟畫面置中）；
    //           再不夠才往上蓋過標題下緣，寧可蓋住也不截字。
    //   多行時紙條上 11 列（含左邊小菱形）、下 6 列照原圖，中間只拉長第 11 列那一條單色列 → 不會糊。
    const BOX_MID = 116.5, SAFE_L = 8, SAFE_R = 504, ONE_TOP = 128, LOW = 150, LINE = 9;
    const WRAP_STYLE = ['white-space', 'text-wrap', 'height', 'top', 'padding', 'border-image-slice', 'border-image-width'];
    const fitMsg = () => {
      msg.style.removeProperty('width'); msg.style.removeProperty('left');
      for (const k of WRAP_STYLE) msg.style.removeProperty(k);
      if (!msg.textContent || !msg.getClientRects().length) return;
      const u = window.PixelUnit();
      const range = document.createRange(); range.selectNodeContents(msg);
      const tw = range.getBoundingClientRect().width / u;
      const place = (w, mid) => { msg.style.width = 'calc(' + w + ' * var(--u))'; msg.style.left = 'calc(' + (mid - w / 2) + ' * var(--u))'; };
      const even = w => w + ((w - 123) % 2 ? 1 : 0);                  // 寬度跟原圖同奇偶 → 左緣落在整數格
      const oneLine = even(Math.max(123, Math.ceil(tw) + 20));
      const boxMax = 2 * (BOX_MID - SAFE_L);                           // 217
      if (oneLine <= boxMax) { if (oneLine > 123) place(oneLine, BOX_MID); return; }
      // 換行版
      Object.assign(msg.style, { whiteSpace: 'normal', textWrap: 'balance',
        padding: 'calc(4 * var(--u)) calc(8 * var(--u)) 0 calc(12 * var(--u))',
        borderImageSlice: '11 6 6 8 fill', borderImageWidth: 'calc(11 * var(--u)) calc(6 * var(--u)) calc(6 * var(--u)) calc(8 * var(--u))' });
      const lines = () => new Set([...range.getClientRects()].map(r => Math.round(r.top / u))).size;
      const widest = () => { const by = new Map(); for (const r of range.getClientRects()) { const k = Math.round(r.top / u); const o = by.get(k) || [Infinity, -Infinity]; by.set(k, [Math.min(o[0], r.left), Math.max(o[1], r.right)]); } return Math.max(...[...by.values()].map(([a, b]) => (b - a) / u)); };
      let mid = BOX_MID, max = boxMax;
      place(max, mid);
      if (lines() > 2) { mid = (SAFE_L + SAFE_R) / 2; max = SAFE_R - SAFE_L; place(max, mid); }
      const n = lines();
      const tight = even(Math.max(123, Math.ceil(widest()) + 20));     // 收到最長那行的寬度，斷行不變才收
      if (tight < max) { place(tight, mid); if (lines() !== n) place(max, mid); }
      const h = 18 + (n - 1) * LINE;
      msg.style.height = 'calc(' + h + ' * var(--u))';
      msg.style.top = 'calc(' + Math.min(ONE_TOP, LOW - h) + ' * var(--u))';
    };
    let fitQueued = false;
    const refit = () => { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitMsg(); }); };
    new MutationObserver(() => { tidy(); fitMsg(); }).observe(msg, { childList: true, characterData: true, subtree: true });
    tidy(); fitMsg();
    document.fonts?.ready.then(refit);
    document.fonts?.addEventListener?.('loadingdone', refit);         // 點陣字晚到 → 重量
    addEventListener('resize', refit);                                 // 螢幕大小、--u 改了 → 重量
    // ── 美術組｜像素介面：登入紙條的字和大小（訖）──────────────────────────────
    for (const el of [user, pass]) el.addEventListener('input', () => { if (msg.classList.contains('is-info')) { msg.classList.remove('is-info'); msg.textContent = ''; } });
    // 登出（或登入失效）：account.js 會藏起登入框、顯示「回登入畫面」；選單頁本來就是登入畫面 → 直接把登入框拿回來
    // account.js 先發 account-locked 事件、之後才藏登入框和寫字 → 等它做完（下一個 task）再接手
    document.addEventListener('account-locked', () => setTimeout(() => {
      const out = /^已登出/.test(msg.textContent);
      if (primary?.textContent === '建立帳號') mode?.click();             // 回到「登入」（account.js 自己切換）
      form.hidden = false;
      if (back) back.hidden = true;
      user.value = ''; pass.value = '';
      if (out) { msg.textContent = '已登出'; msg.classList.add('is-info'); }
    }));
  }

  function loginGate() {
    const stage = document.getElementById('stage');
    const start = document.getElementById('menu-start');
    const account = document.getElementById('menu-account');
    const nameEl = document.getElementById('menu-account-name');
    if (CLOUD) {                             // 雲端：登入框是 account.js 的（選單頁的小程式把它搬進畫面），這裡只補「歡迎回來／名字」
      if (!stage || !start || !nameEl) return;
      const welcome = document.createElement('p'); welcome.className = 'menu-welcome'; welcome.innerHTML = '<span>歡迎回來</span><b></b>';
      stage.insertBefore(welcome, start);
      const showName = name => {
        welcome.hidden = !name;
        if (name) {
          ellipsis(nameEl, name); ellipsis(welcome.querySelector('b'), name);
          const fitTop = () => { const k = ink9(nameEl.textContent); if (k) setVarIf(nameEl, '--asc', String(k.asc)); };
          fitTop(); document.fonts?.ready.then(fitTop);
        }
        centerWelcome(); document.fonts?.ready.then(centerWelcome);
      };
      showName('');
      window.Account?.whenReady(() => setTimeout(() => showName(Account.player.username)));   // 等選單頁小程式先寫完名字
      cloudLoginBox();
      document.addEventListener('account-locked', () => showName(''));
      return;
    }
    if (!stage || !start || document.getElementById('account-gate')) return;
    stage.insertAdjacentHTML('beforeend', `<section class="account-gate" id="account-gate" aria-label="登入">
      <div class="account-card">
        <form id="account-form" novalidate>
          <label for="account-username">帳號名稱</label>
          <input id="account-username" autocomplete="username" maxlength="24" required aria-label="帳號">
          <label for="account-password">密碼</label>
          <input id="account-password" type="password" autocomplete="current-password" minlength="3" maxlength="128" required aria-label="密碼">
          <button id="account-submit" type="submit">登入</button>
          <button id="account-mode" type="button">第一次來？建立帳號</button>
        </form>
        <p id="account-message" role="status"></p>
      </div>
    </section>`);
    const gate = document.getElementById('account-gate');
    stage.insertBefore(gate, start);
    // 登入後面板上半不留空：寫「歡迎回來」和帳號名字
    const welcome = document.createElement('p'); welcome.className = 'menu-welcome'; welcome.innerHTML = '<span>歡迎回來</span><b></b>';
    stage.insertBefore(welcome, start);
    const form = document.getElementById('account-form');
    const user = document.getElementById('account-username');
    const pass = document.getElementById('account-password');
    const msg = document.getElementById('account-message');
    const mode = document.getElementById('account-mode');
    const submit = document.getElementById('account-submit');
    let registering = false;
    // 訊息紙條：字比紙條長（像「這個帳號名稱已有人使用」）就左右各加長一樣多，中心不動；字到左邊菱形、右邊框線各至少留 8 格
    const fitMsg = () => {
      msg.style.removeProperty('width'); msg.style.removeProperty('left');
      if (!msg.textContent) return;
      const u = window.PixelUnit();
      const range = document.createRange(); range.selectNodeContents(msg);
      const tw = range.getBoundingClientRect().width / u;
      let w = Math.max(123, Math.ceil(tw) + 20);
      if ((w - 123) % 2) w += 1;
      if (w > 123) { msg.style.width = 'calc(' + w + ' * var(--u))'; msg.style.left = 'calc(' + (55 - (w - 123) / 2) + ' * var(--u))'; }
    };
    new MutationObserver(fitMsg).observe(msg, { childList: true, characterData: true, subtree: true });
    const setMode = reg => {
      registering = reg;
      pass.autocomplete = registering ? 'new-password' : 'current-password';
      submit.textContent = registering ? '建立帳號' : '登入';
      mode.textContent = registering ? '已經有帳號？回到登入' : '第一次來？建立帳號';
      msg.classList.remove('is-info'); msg.textContent = '';
    };
    const info = text => { msg.classList.add('is-info'); msg.textContent = text; };
    for (const el of [user, pass]) el.addEventListener('input', () => { if (msg.classList.contains('is-info')) { msg.classList.remove('is-info'); msg.textContent = ''; } });
    mode.addEventListener('click', () => setMode(!registering));
    const show = name => {
      const locked = !name;
      document.body.classList.toggle('account-locked', locked);
      form.hidden = !locked;
      gate.hidden = !locked;
      account.hidden = locked;
      welcome.hidden = locked;
      if (name) {
        ellipsis(nameEl, name); ellipsis(welcome.querySelector('b'), name);
        // 帳號牌的名字：跟寵物窩帳號欄一樣「墨頂」固定（定案在牌頂下 24 格），用字的實際高度算行頂
        const fitTop = () => { const k = ink9(nameEl.textContent); if (k) setVarIf(nameEl, '--asc', String(k.asc)); };
        fitTop(); document.fonts?.ready.then(fitTop);
      }
      centerWelcome(); document.fonts?.ready.then(centerWelcome);
    };
    form.addEventListener('submit', async event => {
      event.preventDefault();
      msg.classList.remove('is-info');
      const name = user.value.trim();
      if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(name)) { msg.textContent = name ? '帳號要 3～24 個字' : '請輸入帳號'; user.focus(); return; }
      if (pass.value.length < 3) { msg.textContent = pass.value ? '密碼要 3～128 個字' : '請輸入密碼'; pass.focus(); return; }
      const acc = accounts(), had = Object.prototype.hasOwnProperty.call(acc, name), h = await hashPw(name, pass.value);
      if (registering) {
        if (had) { msg.textContent = '這個帳號名稱已有人使用'; user.focus(); return; }
        acc[name] = { pw: h };
      } else if (!had && hasLegacy()) {
        acc[name] = { pw: h }; claimLegacy(name);       // 第 3 版的舊帳號：拿走舊的共用存檔
      } else {
        if (!had || (acc[name].pw && acc[name].pw !== h)) { msg.textContent = '帳號或密碼錯誤'; pass.focus(); return; }
        if (!acc[name].pw) acc[name].pw = h;
      }
      lsSet(ACC_KEY, JSON.stringify(acc));
      const cur = player();
      if (cur !== name) { stash(cur); unstash(name); }
      lsSet(KEY, name);
      msg.textContent = '';
      pass.value = '';
      show(name);
    });
    document.getElementById('menu-logout').addEventListener('click', () => {
      logout();
      user.value = '';
      setMode(false);                                 // 登出後回到「登入」
      show('');
      info('已登出');
    });
    show(player());
    if (justOut && !player()) info('已登出');
  }

  // 其他頁：ui.js 每次重畫 header 時補上帳號牌（本機模式 ui.js 不會畫）
  function headerAccount() {
    const header = document.getElementById('site-header');
    if (!header) return;
    if (CLOUD) {                             // 雲端：ui.js 自己畫帳號牌和登出鍵，這裡只把太長的名字補「...」
      const fix = () => {
        const span = header.querySelector('.header-status .account-name');
        const name = window.Account?.player?.username;
        if (!span || !name || span.dataset.fitName === name + '|' + span.textContent) return;
        ellipsis(span, name);
        span.dataset.fitName = name + '|' + span.textContent;
        const k = ink9(span.textContent); if (k) setVarIf(span, '--asc', String(k.asc));
      };
      new MutationObserver(fix).observe(header, { childList: true, subtree: true });
      fix();
      return;
    }
    const patch = () => {
      const status = header.querySelector('.header-status');
      if (!status || status.querySelector('.account-name')) return;
      const name = player() || '旅人';
      const span = document.createElement('span');
      span.className = 'account-name';
      const out = document.createElement('button');
      out.type = 'button';
      out.textContent = '登出';
      out.addEventListener('click', () => {
        try { sessionStorage.setItem(OUT_KEY, '1'); } catch { logout(); }
        location.href = 'index.html';
      });
      status.append(span, out);
      ellipsis(span, name);
      const fitTop = () => { const k = ink9(span.textContent); if (k) setVarIf(span, '--asc', String(k.asc)); };
      fitTop(); document.fonts?.ready.then(fitTop);
    };
    new MutationObserver(patch).observe(header, { childList: true, subtree: true });
    patch();
  }


  // 孵化室「夥伴資料」卡：照 v6 定案排成 性格／種族／天賦 三欄（原本三段長句會被卡片切掉）

  // 孵化室破殼（照 pixel-art/egg/給組員_孵蛋接法.md）：光圈從裂口放大 6 格 → 全白 → 退白 3 格
  // 美術組｜像素介面（12-21 他審 32f9ad9：以前全白之後才按原本的鍵 → 白畫面要等兩次雲端寫入，最長 5 秒多）
  // 現在：按下去就照原本流程送出（原本的點擊照常進 nursery.js，只送一次，我們不再補按）；
  //   這段時間破殼圖留在前景、一格一格輕輕晃＋微光；新寵物真的回來、圖也解好了，才一口氣播完
  //   光圈 6 格 → 白約 260ms → 退白 3 格（白光長度固定，不跟網路一起拉長）。
  //   回來之前寵物、夥伴卡、取名的字都先不露出來（只藏畫面，nursery.js 照樣更新）；全白那一刻才放開。
  //   失敗（按鍵又能按、沒有新寵物）或等太久（20 秒）：收掉晃動和遮擋，原本的錯誤訊息照原樣顯示，不重送。
  //   減少動態效果（prefers-reduced-motion）時完全不介入，照原本的樣子。
  let eggHold = false, eggRedraw = null;
  function nurseryFlash() {
    const stage = document.querySelector('.nursery-stage');
    if (!stage) return;
    const egg = stage.querySelector('.hatch-egg');
    const nest = document.getElementById('hatch-nest');
    const reveal = document.getElementById('new-pet');
    const overlay = document.createElement('div');
    overlay.className = 'egg-flash'; overlay.hidden = true; overlay.setAttribute('aria-hidden', 'true');
    stage.append(overlay);
    const RING = [['egg-ring-1', 90], ['egg-ring-2', 80], ['egg-ring-3', 80], ['egg-ring-4', 80], ['egg-ring-5', 70], ['egg-ring-6', 70]];
    const FADE = [['egg-fade-1', 90], ['egg-fade-2', 90], ['egg-fade-3', 90]];
    const url = n => `url('web/assets/${n}.webp')`;
    // 光圈、全白、退白、破殼圖一進頁就解碼好留著
    const flashReady = window.PixelDecode([...RING, ['egg-white'], ...FADE, ['nursery-egg-d']].map(([n]) => `web/assets/${n}.webp`), 1500);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const save = saveView;
    const usable = b => b && !b.disabled && !b.hidden && !b.closest('[hidden]');
    const buttons = () => [document.getElementById('hatch-button'), document.getElementById('open-egg')];
    let running = false;
    // 遮擋：寵物、夥伴卡、取名欄先藏（visibility，不動 hidden／資料）；蛋窩照原本的顯示方式留著
    let nestDisplay = '', idleAnims = [];
    function holdOn() {
      eggHold = true;
      nestDisplay = getComputedStyle(nest).display;
      if (reveal) reveal.style.setProperty('visibility', 'hidden', 'important');
      if (nest && nestDisplay !== 'none') nest.style.setProperty('display', nestDisplay, 'important');
      // 待機：每 0.15 秒左右移 1 美術格（逐格，不補間）＋一點點亮
      const u = window.PixelUnit();
      if (egg?.animate) idleAnims = [
        egg.animate([{ translate: '0 0' }, { translate: `${u}px 0` }, { translate: '0 0' }, { translate: `${-u}px 0` }, { translate: '0 0' }],
          { duration: 600, iterations: Infinity, easing: 'steps(1, end)' }),
        egg.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.12)' }, { filter: 'brightness(1)' }],
          { duration: 900, iterations: Infinity, easing: 'steps(1, end)' })
      ];
    }
    function holdOff() {
      for (const a of idleAnims) a.cancel();
      idleAnims = [];
      reveal?.style.removeProperty('visibility');
      nest?.style.removeProperty('display');
      eggHold = false;
      eggRedraw?.();
    }
    // 等結果：成功＝夥伴數變多且取名畫面出來；失敗＝原本的鍵又能按了（先看到它變不能按、或過了 1.5 秒才算）
    function outcome(before, t0) {
      return new Promise(resolve => {
        let sawBusy = false;
        const k = setInterval(() => {
          const ok = (save()?.pets || []).length > before && reveal && !reveal.hidden;
          if (ok) { clearInterval(k); resolve('ok'); return; }
          const anyUsable = buttons().some(usable);
          if (!anyUsable) sawBusy = true;
          if ((sawBusy || performance.now() - t0 > 1500) && anyUsable) { clearInterval(k); resolve('fail'); return; }
          if (performance.now() - t0 > 20000) { clearInterval(k); resolve('timeout'); }
        }, 50);
      });
    }
    async function run() {
      running = true;
      const t0 = performance.now();
      const before = (save()?.pets || []).length;
      const result = outcome(before, t0);                      // 原本的流程已經在送了；這裡只看結果
      try {
        await window.PixelDecode(['web/assets/nursery-egg-d.webp'], 300);
        stage.classList.add('egg-breaking');                  // 破殼圖在前景、不再搖
        holdOn();
        const r = await result;
        if (r !== 'ok') return;                               // 失敗／太久：收掉，原本的錯誤照常顯示
        // 回來了：寵物、夥伴卡的圖先解好；跟按下去至少隔 0.6 秒（原本破殼圖停 0.6 秒的節奏）
        await Promise.all([flashReady, window.PixelDecode([reveal, document.getElementById('pet-reveal')], 1200), wait(Math.max(0, 600 - (performance.now() - t0)))]);
        overlay.hidden = false;
        for (const [n, ms] of RING) { overlay.style.backgroundImage = url(n); await wait(ms); }
        overlay.style.backgroundImage = url('egg-white');
        holdOff();                                            // 全白底下才放開：寵物、卡片、取名出來
        stage.classList.remove('egg-breaking');
        await wait(260);
        for (const [n, ms] of FADE) { overlay.style.backgroundImage = url(n); await wait(ms); }
      } finally {
        if (eggHold) holdOff();
        stage.classList.remove('egg-breaking');
        overlay.hidden = true; overlay.style.backgroundImage = '';
        running = false;
      }
    }
    document.addEventListener('click', event => {
      const btn = event.target.closest?.('#hatch-button, #open-egg');
      if (!btn || btn.disabled || running || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (btn.id === 'hatch-button' && (save()?.hatched || 0) > 0) return;   // 之後的蛋：這顆鍵只是把蛋放進窩，還不會破殼
      run();                                                  // 不攔點擊：nursery.js 照常收到這一下、照常送出
    }, true);
  }

  function nurseryCard() {
    const box = document.getElementById('pet-reveal');
    if (!box) return;
    const SHORT = { '急躁型': '說走就走', '穩重型': '不慌不忙', '膽小型': '小心翼翼', '冒險型': '愛找寶箱' };
    const patch = () => {
      const per = box.querySelector('p.reveal-personality');
      const abil = box.querySelector('p.reveal-ability');
      const iv = box.querySelector('p.muted');
      if (!per || !abil || !iv) return;
      const key = per.textContent + abil.textContent + iv.textContent;
      let grid = box.querySelector('.reveal-grid');
      if (grid && grid.dataset.key === key) return;
      if (!grid) { grid = document.createElement('div'); grid.className = 'reveal-grid'; }
      grid.dataset.key = key;
      const pname = per.querySelector('.pill')?.textContent || '';
      const aname = (abil.querySelector('strong')?.textContent || '').split('·').pop().trim();
      const stats = iv.textContent.split('（')[0].split('·').map(t => t.trim()).filter(Boolean);
      const total = (iv.textContent.match(/共\s*(\d+)/) || [])[1];
      const rows = [['性格', pname.replace(/型$/, ''), per.textContent.replace(pname, '').trim()], ['', SHORT[pname] || ''], ['種族', aname, abil.textContent],
        ...stats.map((t, i) => [i ? '' : '天賦', t, total ? '個體值共 ' + total : ''])];
      grid.replaceChildren(...rows.flatMap(([label, value, title]) => {
        const a = document.createElement('span'); a.className = 'rg-label'; a.textContent = label;
        const b = document.createElement('span'); b.className = 'rg-value'; b.textContent = value; if (title) b.title = title;
        return [a, b];
      }));
      if (!grid.isConnected) box.append(grid);
      place();
    };
    // 定案 info_card（卡在 14,30、行距 13）：標籤墨左 x=24、值墨左 x=24＋最寬標籤＋8，第 i 列墨頂 50＋13i
    const place = () => {
      const grid = box.querySelector('.reveal-grid');
      if (!grid) return;
      const cells = [...grid.children], labels = cells.filter((_, i) => i % 2 === 0), values = cells.filter((_, i) => i % 2 === 1);
      const lw = Math.max(0, ...labels.map(s => (s.textContent && ink9(s.textContent)?.w) || 0));
      if (!lw) return;                                    // 字型還沒載入：fonts.ready 會再排一次
      const putAt = (s, x, y) => { const k = s.textContent && ink9(s.textContent); if (k) { setVarIf(s, '--px', String(x - k.l)); setVarIf(s, '--py', String(y - k.t)); } };
      labels.forEach((s, i) => putAt(s, 24, 50 + 13 * i));
      values.forEach((s, i) => putAt(s, 24 + lw + 8, 50 + 13 * i));
    };
    new MutationObserver(patch).observe(box, { childList: true });
    patch();
    document.fonts?.ready.then(place);
  }

  // 孵化室（定案 hatch_v6）：名牌、對話框兩行（或一行＋進度條）、孵化紀錄卡（三列＋24 個小蛋格）、取名欄，
  // 字照定案寫、座標是「墨的左上角」（整數美術格）。資料：Demo 畫在頁上的字＋Rules＋存檔（夥伴數、放進窩的時間）。
  function nurseryText() {
    const stage = document.querySelector('.nursery-stage');
    if (!stage || !stage.querySelector('.nursery-lines')) return;
    const $ = id => document.getElementById(id), q = s => stage.querySelector(s);
    const shown = el => el && !el.hidden && !el.closest('[hidden]');
    const ZH = { fox: '白狐', cat: '三花貓', rabbit: '兔子', dragon: '小龍' };
    const SHORT = { '蛋在窩裡慢慢暖起來。': '慢慢暖起來……', '蛋裡傳來輕輕的敲擊。': '輕輕的敲擊……', '蛋殼開始出現裂紋。': '開始出現裂紋……' };
    const at = (el, k, x, y) => { setVarIf(el, '--px', String(x - k.l)); setVarIf(el, '--py', String(y - k.t)); };
    const put = (el, text, x, y) => {
      if (el.textContent !== text) el.textContent = text;
      const k = text && ink9(text);
      el.hidden = !k;
      if (k) at(el, k, x, y);
      return k;
    };
    let data = null, pulling = false, last = 0, queued = false, prevState = '';
    const pull = () => {
      if (pulling || typeof Repository === 'undefined') return;
      pulling = true; last = Date.now();
      Promise.resolve(Repository.read()).then(r => { if (r?.data) data = r.data; }).catch(() => {}).finally(() => { pulling = false; schedule(); });
    };
    const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    eggRedraw = schedule;                          // 破殼等結果時先不換字（美術組｜像素介面），放開後再排一次
    function draw() {
      queued = false;
      if (eggHold) return;
      if (!document.fonts.check(F9, '孵')) return;
      const offer = $('hatch-offer'), status = $('egg-status'), reveal = $('new-pet'), form = $('hatch-form');
      const titleT = $('hatch-title')?.textContent || '';
      const starter = titleT === '你的第一位夥伴';
      const hatched = starter ? 0 : Math.max(0, (parseInt((titleT.match(/\d+/) || [])[0], 10) || 1) - 1);
      const price = Rules.hatchPrice(hatched), minutes = Rules.incubationSeconds(hatched) / 60;
      const nPets = data ? data.pets.length : null;
      let state = '', tag = '', l1 = '', l2 = '', bar = null, log = null;
      if (shown(reveal)) {
        const h2 = $('pet-reveal')?.querySelector('h2')?.textContent || '';
        const sp = ($('pet-reveal')?.querySelector('.home-sprite')?.className.match(/sprite-(\w+)/) || [])[1];
        if (shown(form)) { state = 'D'; tag = '新夥伴'; l1 = `一隻${ZH[sp] || ''}破殼了！`; l2 = '名字：'; }
        else { state = 'E'; tag = h2.split('，')[0]; l1 = h2; l2 = '以後請多多指教。'; }
      } else if (shown(status)) {
        const ready = shown($('open-egg'));
        state = ready ? 'C' : 'B'; tag = `第 ${hatched + 1} 顆蛋`;
        const p = Math.max(0, Math.min(100, Number($('egg-progress')?.value) || 0));
        l1 = ready ? '準備好見你了！' : `${SHORT[$('hatch-stage')?.textContent] || '……'}　${$('egg-time')?.textContent || ''}`;
        bar = ready ? 100 : p;
        const t0 = data?.egg?.startedAt ? new Date(data.egg.startedAt) : null;
        const hm = t0 ? `${String(t0.getHours()).padStart(2, '0')}:${String(t0.getMinutes()).padStart(2, '0')}` : '';
        log = [['放進窩', hm], ['要等', ready ? '孵好了' : `${minutes} 分鐘`]];
      } else if (shown(offer)) {
        const cost = $('hatch-cost')?.textContent || '';
        state = starter ? 'A' : 'A2'; tag = starter ? '第一顆蛋' : `第 ${hatched + 1} 顆蛋`;
        l1 = starter ? '你的第一位夥伴' : '想再迎接一位夥伴嗎？';
        l2 = cost.includes('已滿') ? '寵物欄位已滿。' : starter ? '第一顆免費，放進窩裡馬上破殼！' : `${price} 金幣，要等 ${minutes} 分鐘。${cost.includes('金幣不足') ? '金幣不足。' : ''}`;
        log = [['這一顆', starter ? '免費' : `${price} 金幣`], ['要等', starter ? '馬上破殼' : `${minutes} 分鐘`]];
      }
      stage.dataset.nstate = state;
      // 剛進取名（含重新整理頁面時就停在取名）：游標直接放進取名欄（定案 D 有游標；Demo 只有剛破殼那次會 focus）
      if (state === 'D' && prevState !== 'D' && input && (!document.activeElement || document.activeElement === document.body)) input.focus({ preventScroll: true });
      prevState = state;
      // 名牌：寬＝字墨＋16，字墨在牌 (8,3)；牌在 (142, 對話框頂 313 − 16 + 3)
      const tagEl = q('.nursery-tag'), tk = tag && ink9(tag);
      tagEl.hidden = !tk;
      if (tk) { setVarIf(tagEl, '--tw', String(tk.w + 16)); put(tagEl.firstElementChild, tag, 8, 3); }
      // 對話框（頂 313、字 x=147）：兩行字 → 墨頂 330、342；一行＋進度條 → 字 334、條 347（7 高）、百分比 346
      const L1 = q('.n-l1'), L2 = q('.n-l2'), P = q('.n-pct'), B = q('.n-bar');
      if (bar == null) {
        put(L1, l1, 147, 330); put(L2, l2, 147, 342); put(P, '', 0, 0); B.hidden = true;
      } else {
        put(L1, l1, 147, 334); put(L2, '', 0, 0);
        const pct = Math.floor(bar) + '%', pk = ink9(pct);
        const bw = pk ? 330 - pk.w : 300;
        put(P, pct, 147 + bw + 6, 346);
        const qd = Math.floor((bw - 2) / 4), ticks = [1, 2, 3, 4].map(i => 1 + qd * i).map(x => (x < bw - 1 ? x : -9));
        setVarIf(B, '--bw', String(bw)); setVarIf(B, '--fw', String(Math.floor((bw - 2) * bar / 100)));
        ticks.forEach((x, i) => setVarIf(B, '--t' + (i + 1), String(x)));
        B.hidden = false;
      }
      // 取名欄：在「名字：」右邊 3、比第二行字高 2（定案 field 120×13）
      if (state === 'D') { const nk = ink9('名字：'); if (nk) setVarIf(stage, '--fx', String(147 + nk.w + 3)); }
      // 孵化紀錄卡（14,48）：標題下三列，標籤 x=24（酒紅）、值 x=24＋最寬標籤＋8（深字），列頂 70、85、100；小蛋格 (24,119)、(24,130)
      const logEl = q('.nursery-log');
      logEl.hidden = !log || nPets == null;
      if (log && nPets != null) {
        const rows = [['夥伴', `${nPets} / ${Rules.maxPets}`], ...log];
        const lw = Math.max(...rows.map(([k]) => ink9(k)?.w || 0));
        rows.forEach(([k, v], i) => { put(q('.n-k' + i), k, 24, 70 + 15 * i); put(q('.n-v' + i), v, 24 + lw + 8, 70 + 15 * i); });
        setVarIf(logEl, '--s1', String(Math.min(nPets, 12))); setVarIf(logEl, '--s2', String(Math.max(0, Math.min(nPets - 12, 12))));
      }
      if (Date.now() - last > 1500) pull();
    }
    new MutationObserver(recs => { if (recs.some(r => !r.target.closest?.('.nursery-lines, .nursery-log, .nursery-tag'))) schedule(); })
      .observe(stage, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'value', 'class'] });
    // 取名欄的游標：一格寬、7 格高（定案 field：x=4、第 3–9 列），跟著字尾走
    const input = $('pet-name'), caret = q('.name-caret');
    const moveCaret = () => {
      if (!input || !caret) return;
      const k = input.value ? ink9(input.value) : null;
      setVarIf(caret, '--cx', String(4 + (k ? k.adv : 0)));
      caret.classList.toggle('on', document.activeElement === input);
    };
    if (input) for (const ev of ['input', 'focus', 'blur', 'keyup', 'click']) input.addEventListener(ev, moveCaret);
    document.fonts.ready.then(() => { pull(); schedule(); moveCaret(); });
    pull(); schedule();
  }

  // 從選單頁按「開始冒險」進寵物窩（#stage.intro-home，CSS 動畫）：名字、數值條、想法要跟各自的面板一起滑進來
  // home.js 每秒把 #home-status 整個換成新節點 → 新節點的 CSS 動畫會從頭再播（一直藏著、或原地冒出來）
  // → 進場這段放一份不會變的複本（跟著面板滑進來），原本那份先藏起來；全部滑完拿掉複本和 intro-home
  function introHome() {
    const stage = document.getElementById('stage');
    if (!stage || !stage.classList.contains('intro-home')) return;
    stage.classList.add('intro-hold');
    let snap = null;
    const t0 = performance.now();
    (function take() {
      const live = stage.querySelector('#home-status:not(.intro-snap)');
      if (live && live.children.length) {
        snap = live.cloneNode(true);
        snap.classList.add('intro-snap');
        live.after(snap);
        // 複本的動畫跟面板同一個起點（面板的 CSS 動畫從進頁面就開始算）：對齊 startTime（對 currentTime 會慢一格，滑動中字跟框錯開）
        const ref = stage.querySelector('.ui-stats')?.getAnimations()[0];
        if (ref) for (const a of snap.getAnimations({ subtree: true })) {
          if (ref.startTime != null) a.startTime = ref.startTime; else if (ref.currentTime != null) a.currentTime = ref.currentTime;
        }
        return;
      }
      if (performance.now() - t0 < 2000) requestAnimationFrame(take);
    })();
    // 最後滑進來的是探險鍵（2.3 秒開始、0.42 秒）
    setTimeout(() => { snap?.remove(); stage.classList.remove('intro-hold', 'intro-home'); }, 2800);
  }


  // ---------- v5：字和圖對齊美術格 ----------
  // 9×9 粗體、字距 1：照定案（pixel_text.bb_mask）一個字一個字排，回傳墨的左緣、寬
  const inkCtx = document.createElement('canvas').getContext('2d');
  inkCtx.fontKerning = 'none';
  const F9 = 'bold 10px "BoutiqueBitmap9x9"';
  // 一行字（字距 track）的墨：用畫布實際畫出來再掃像素（字型的外框數字有時比實際的點多一點點，例如「！」量出來高 8、實際 7）
  // l＝墨左邊空、w＝墨寬、asc＝基線上墨高、t＝行高 11 時行頂到墨頂、h＝墨高、adv＝整行筆寬
  const inkCache = new Map();
  const inkPxCanvas = document.createElement('canvas');
  const inkPxCtx = inkPxCanvas.getContext('2d', { willReadFrequently: true });
  function ink9(text, track = 1) {
    if (!text || !document.fonts || !document.fonts.check(F9, text)) return null;
    const key = track + '|' + text;
    if (inkCache.has(key)) return inkCache.get(key);
    inkCtx.font = F9;
    let adv = 0; const xs = [];
    for (const ch of text) { xs.push(adv); adv += inkCtx.measureText(ch).width + track; }
    const W = Math.ceil(adv) + 24, H = 24, base = 16;
    inkPxCanvas.width = W; inkPxCanvas.height = H;
    inkPxCtx.font = F9; try { inkPxCtx.fontKerning = 'none'; } catch {}
    inkPxCtx.fillStyle = '#000';
    let i = 0;
    for (const ch of text) inkPxCtx.fillText(ch, 8 + xs[i++], base);
    const d = inkPxCtx.getImageData(0, 0, W, H).data;
    let L = Infinity, R = -1, T = Infinity, B = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 127) { if (x < L) L = x; if (x > R) R = x; if (y < T) T = y; if (y > B) B = y; }
    const r = L === Infinity ? null : { l: L - 8, w: R - L + 1, asc: base - T, t: 8 - (base - T), h: B - T + 1, adv: Math.round(adv) };
    inkCache.set(key, r);
    return r;
  }
  window.trialInk = ink9;

  // ---------- 美術組｜像素介面：名字太長的名牌（12-21 23:30 他：保留放得下的開頭，後面接三個半形點「...」）----------
  // 照實際像素字型量墨寬（含「...」）：放得下就原樣；放不下就從後面一個字一個字拿掉（emoji、合字算一個字），
  // 最少留第一個完整的字。只改畫面上那一格的字：存檔、取名欄不動；完整原名放在 title、aria-label、data-full-name。
  // measure 預設 9×9 粗體（ink9）；探索頁的 7×7 字傳自己的量法。字型還沒載好量不了 → 回傳 null，呼叫的地方等 fonts.ready 再排。
  const graphemes = t => { try { return [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(t)].map(x => x.segment); } catch { return Array.from(t); } };
  function fitName(full, max, measure = ink9) {
    const k = measure(full);
    if (!k) return null;
    if (k.w <= max) return full;
    const g = graphemes(full);
    for (let n = g.length - 1; n >= 1; n--) {
      const cand = g.slice(0, n).join('').trimEnd() + '...';
      const kk = measure(cand);
      if (kk && kk.w <= max) return cand;
    }
    return g[0] + '...';
  }
  // 顯示用：寫上（可能截短的）名字，完整原名放 title／aria-label／data-full-name；同一格再量時從 data-full-name 拿回原名
  function showName(el, full, shown) {
    if (!el) return;
    if (el.textContent !== shown) el.textContent = shown;
    if (el.dataset.fullName !== full) el.dataset.fullName = full;
    if (el.dataset.shownName !== shown) el.dataset.shownName = shown;
    if (el.title !== full) el.title = full;
    if (el.getAttribute('aria-label') !== full) el.setAttribute('aria-label', full);
  }
  // 這一格原本的完整名字：字還是我們上次寫的 → 用記下的原名；字被遊戲換掉了（換寵物、每秒重畫）→ 用新的字
  const fullNameOf = el => (el && el.dataset.shownName !== undefined && el.textContent === el.dataset.shownName ? el.dataset.fullName : el?.textContent) || '';
  window.PixelFitName = fitName;
  window.PixelShowName = showName;
  window.PixelFullName = fullNameOf;
  const setVarIf = (el, n, v) => { if (el && el.style.getPropertyValue(n) !== v) el.style.setProperty(n, v); };
  // 一行字在寬 boxW 的框裡「墨」置中（無條件捨去，跟定案腳本一樣）：用 margin-left 擺，框本身靠左排
  function centerInk(el, boxW) {
    const k = ink9(el.textContent);
    if (!k) return;
    const v = 'calc(' + (Math.floor((boxW - k.w) / 2) - k.l) + ' * var(--u))';
    if (el.style.marginLeft !== v) el.style.marginLeft = v;
  }

  // 數值條：瀏覽器把填色畫成「比例 × 寬」，常停在半格上，最後一格會糊；Demo 的填色還有 1rem 圓角。
  // → 填色長度換成整數格（跟定案腳本一樣四捨五入，剛好 .5 取偶數），圓角拿掉（CSS 的 progress.fw）
  const rndEven = v => { const f = Math.floor(v); return Math.abs(v - f - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(v); };
  function snapBars() {
    const fit = () => {
      const u = window.PixelUnit();
      if (!u) return;
      document.querySelectorAll('progress').forEach(pr => {
        if (pr.closest('.journal-book') || !pr.offsetWidth) return;
        const max = pr.max || 1, f = Math.min(1, Math.max(0, (pr.value || 0) / max));
        const n = String(rndEven(f * Math.round(pr.offsetWidth / u)));
        if (pr.style.getPropertyValue('--fw') !== n) pr.style.setProperty('--fw', n);
        if (!pr.classList.contains('fw')) pr.classList.add('fw');
      });
    };
    let queued = false;
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fit(); }); } };
    // 美術組｜像素介面（效能）：以前整頁任何 class、hidden 一變就重量全部數值條（迷宮每步都在變 → 每格強制排版）。
    // 現在只在：數值條的 value／max 變了、有新的數值條、數值條本身大小變了（ResizeObserver，收起／展開也算）才重量。
    const sized = new WeakSet();
    const ro = new ResizeObserver(later);
    const track = () => { for (const pr of document.getElementsByTagName('progress')) if (!sized.has(pr)) { sized.add(pr); ro.observe(pr); } };
    new MutationObserver(recs => {
      let hit = false;
      for (const r of recs) {
        if (r.type === 'attributes') { if (r.target.tagName === 'PROGRESS') hit = true; continue; }
        for (const n of r.addedNodes) if (n.nodeType === 1 && (n.tagName === 'PROGRESS' || n.getElementsByTagName('progress').length)) { hit = true; break; }
      }
      if (hit) { track(); later(); }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['value', 'max'] });
    addEventListener('resize', later);
    track();
    fit();
  }

  // 金幣：Demo 寫「🪙 120」，像素字型沒有 🪙（會變成別的字型的圖），定案只有數字、靠左 → 拿掉 🪙
  // （迷宮頁另外由 explore-ui.js 寫成「金幣 120」）
  function walletDigits() {
    const header = document.getElementById('site-header');
    if (!header || document.querySelector('.explore-stage')) return;
    const fix = () => {
      const w = header.querySelector('.header-status .wallet');
      if (w && w.textContent.includes('🪙')) w.textContent = w.textContent.replace('🪙', '').trim();
    };
    document.fonts?.ready.then(fix);
    new MutationObserver(fix).observe(header, { childList: true, subtree: true, characterData: true });
    fix();
  }

  // 寵物窩：home.js 每一格用百分比擺寵物和毛線球（還有 translate(-50%,-95%)），會落在美術格的零點幾格，
  // 3 倍畫面上像素會一格寬一格窄。每次 home.js 移動後，補一個小位移讓它們剛好落在整數美術格上。
  function snapPets() {
    const stage = document.querySelector('main.stage');
    if (!stage || document.body.dataset.page !== 'hatch') return;
    let queued = false, runs = 0, resetQueued = false;
    const fix = () => {
      queued = false;
      const u = artUnit(), st = stage.getBoundingClientRect();
      for (const el of stage.querySelectorAll('.home-pet, #home-yarn')) {
        if (!el.offsetParent) continue;
        const r = el.getBoundingClientRect();
        const ox = (r.left - st.left) / u, oy = (r.top - st.top) / u;
        // 已經在整數格上就不動：位置剛好在半格時，四捨五入會在左右兩格之間來回跳（12-21 寵物睡著後整頁卡死就是這樣）
        if (Math.abs(ox - Math.round(ox)) < 0.02 && Math.abs(oy - Math.round(oy)) < 0.02) continue;
        const cur = (el.style.translate || '').split(' ').map(parseFloat);
        const cx = Number.isFinite(cur[0]) ? cur[0] : 0, cy = Number.isFinite(cur[1]) ? cur[1] : 0;
        const bx = ox - cx / u, by = oy - cy / u;
        const v = ((Math.round(bx) - bx) * u).toFixed(3) + 'px ' + ((Math.round(by) - by) * u).toFixed(3) + 'px';
        if (el.style.translate !== v) el.style.translate = v;
      }
      // 美術組｜像素介面（效能）：上面自己改的 translate 也會被觀察到 → 丟掉，不然每格會再量一次（多一次強制排版）
      mo.takeRecords();
    };
    const mo = new MutationObserver(recs => {
      if (queued || !recs.some(r => r.target.matches?.('.home-pet, #home-yarn'))) return;
      // 保險：同一格畫面裡最多補 4 次，超過就等下一格（絕不會在微任務裡一直轉）
      if (++runs > 4) {
        if (!resetQueued) { resetQueued = true; requestAnimationFrame(() => { resetQueued = false; runs = 0; fix(); }); }
        return;
      }
      if (!resetQueued) { resetQueued = true; requestAnimationFrame(() => { resetQueued = false; runs = 0; }); }
      queued = true; queueMicrotask(fix);
    });
    mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['style'] });
    addEventListener('resize', () => { queued = true; requestAnimationFrame(fix); });
  }

  // 「準備飯飯」：夥伴在睡覺時 home.js 只會記下「醒來去吃」，字也跟平常一樣 → 看起來像沒反應（12-21 他：「我點了沒反應」）
  // → 睡覺時改說清楚；每次按都讓字重新跳出來一下，才看得出有按到
  function inviteFeedback() {
    const fb = document.getElementById('home-feedback');
    if (!fb || document.body.dataset.page !== 'hatch') return;
    const pop = () => { fb.classList.remove('fb-pop'); void fb.offsetWidth; fb.classList.add('fb-pop'); };
    const say = { 'home-food': n => n + '睡得正香，醒來就會去吃飯飯。', 'home-bed': null, 'home-toy': null };
    for (const id of Object.keys(say)) {
      document.getElementById(id)?.addEventListener('click', () => {
        const pet = document.querySelector('.home-pet.selected');
        const asleep = pet && pet.dataset.state === 'sleep' && !pet.classList.contains('walking');
        const name = (pet?.getAttribute('aria-label') || '').split('，')[0];
        if (asleep && say[id] && name) fb.textContent = say[id](name);
        pop();
      });
    }
  }

  // 白色方框（按鍵的鍵盤焦點框）：只在用鍵盤（Tab、方向鍵）操作時才顯示，用滑鼠點不會出現
  function keyboardFocusOnly() {
    const root = document.documentElement;
    addEventListener('keydown', e => { if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) root.classList.add('kb'); }, true);
    addEventListener('pointerdown', () => root.classList.remove('kb'), true);
  }

  // 寵物窩的字照定案（home-buttons/v7_定案 說明.md「字框」）：
  // 數值面板名字、對話框名牌名字＝墨在 20 格寬的字框裡置中；對話框三行＝墨的左緣從 147 開始
  // （home.js 每秒把 #home-status 整個換新 → 位移記在不會換掉的 #home-status 上，新的字一出來就套用）
  function homeText() {
    const st = document.getElementById('home-status');
    if (!st || document.body.dataset.page !== 'hatch') return;
    const plate = document.querySelector('.ui-nameplate'), fb = document.getElementById('home-feedback');
    // 名牌安全寬：數值面板名牌、對話框名牌都是 36 格寬的牌（內框 34），墨最多 28 格（左右各離金框 2 格以上）
    const NAME_MAX = 28;
    const fix = () => {
      const h2 = st.querySelector('h2');
      const full = fullNameOf(h2);
      const name = fitName(full, NAME_MAX) ?? full;
      if (h2 && full) showName(h2, full, name);
      const k = ink9(name);
      if (k) setVarIf(st, '--nmx', String(Math.floor((20 - k.w) / 2) - k.l));
      if (plate) {
        if (full) showName(plate, full, name); else if (plate.textContent) plate.textContent = '';
        if (k) setVarIf(plate, '--nmx', String(Math.floor((20 - k.w) / 2) - k.l));
      }
      for (const [sel, v] of [['.home-thought', '--l1'], ['.fine-print', '--l2']]) {
        const kk = ink9(st.querySelector(sel)?.textContent);
        if (kk) setVarIf(st, v, String(-kk.l));
      }
      const kf = fb && ink9(fb.textContent);
      if (kf) setVarIf(fb, '--l3', String(-kf.l));
    };
    new MutationObserver(fix).observe(st, { childList: true, subtree: true, characterData: true });
    if (fb) new MutationObserver(fix).observe(fb, { childList: true, subtree: true, characterData: true });
    fix(); document.fonts?.ready.then(fix);
  }

  // 選單頁登入後「歡迎回來／帳號名字」：照定案的做法把字的墨在面板（191 寬）裡置中，不落在半格
  function centerWelcome() {
    const w = document.querySelector('.menu-stage > .menu-welcome');
    if (!w || w.hidden) return;
    for (const el of w.children) centerInk(el, 191);
  }

  addEventListener('load', prefetchOtherPages);
  document.addEventListener('DOMContentLoaded', () => {
    keyboardFocusOnly();
    introHome();
    if (document.body.dataset.page === 'index') loginGate();
    else headerAccount();
    toast();
    confirmDialog();
    nurseryCard(); nurseryFlash(); nurseryText();
    homeBoard();
    walletDigits(); snapBars(); snapPets(); inviteFeedback(); homeText();
  });
})();
/* ===== 美術組｜像素介面：共用畫面小程式（結束）===== */
