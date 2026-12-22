'use strict';
/*
  What does pages-bridge.js do?（GitHub Pages ↔ Apps Script 的跨網站橋樑）
    為什麼需要：遊戲放在 GitHub Pages，存檔在 Google Apps Script，兩個是不同網站，
    瀏覽器不讓它們直接互叫，所以：
      1. open()：在頁面裡塞一個隱藏 iframe，載入 Apps Script 的 ?page=bridge（gas/Bridge.html）
         並附上一次性的 nonce（隨機識別碼）
      2. iframe 準備好會 postMessage 'ready'，這裡核對 nonce、來源網域、iframe 階層後才建立連線
      3. call(kind, method, payload, token)：用 postMessage 送請求，以請求 id 對應回覆
         16 秒連不上、30 秒沒回覆都會顯示錯誤（不會自動重送，避免重複寫入）

    對外：PagesBridge.call、PagesBridge.prepare（account.js 使用）

    ⚠ 部署設定：deployment 要換成你自己 Apps Script「部署 → 網頁應用程式」的 /exec 網址
*/

var PagesBridge = (() => {
  // 部署設定：Hardy 的 Apps Script 網頁應用程式 /exec 網址。更新程式請用「管理部署作業 → 新版本」，網址就不會變
    const deployment = 'https://script.google.com/macros/s/AKfycbz6Z89_zehC1FL1PTEalmJlu636xrJ-b8zokf7KbCemKu3Tp3y2K5O7q738_bNWCKM/exec';
  const protocol = 'pet-adventure-v1';
  const pending = new Map();
  let connection;

  function trustedOrigin(origin) {
    return /^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+-)?script\.googleusercontent\.com)$/.test(origin);
  }

  function insideFrame(source, frame) {
    // Apps Script 可能再嵌一層 sandbox。只接受這個 iframe 底下的視窗。
    for (let current = source, depth = 0; current && depth < 5; depth++) {
      if (current === frame.contentWindow) return true;
      if (current === window || current.parent === current) return false;
      current = current.parent;
    }
    return false;
  }

  /*
   * 接受第一個握手前，核對一次性識別、來源網域與 iframe 階層。
   * 握手成功後鎖定回覆視窗及網域，再靠請求 ID 將回覆交給原本的呼叫者。
   */
  window.addEventListener('message', event => {
    const active = connection;
    const message = event.data;
    if (!active || message?.protocol !== protocol || message.nonce !== active.nonce) return;
    if (!active.source) {
      if (message.type !== 'ready' || !trustedOrigin(event.origin) || !insideFrame(event.source, active.frame)) return;
      active.source = event.source;
      active.origin = event.origin;
      clearTimeout(active.timeout);
      active.resolve(active);
      return;
    }
    if (event.source !== active.source || event.origin !== active.origin || message.type !== 'result') return;
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timeout);
    if (typeof message.error === 'string') request.reject(new Error(message.error));
    else request.resolve(message.result);
  });

  function open() {
    if (connection) return connection.ready;
    const frame = document.createElement('iframe');
    const nonce = crypto.randomUUID();
    const url = new URL(deployment);
    url.search = new URLSearchParams({ page: 'bridge', nonce });
    frame.src = url.href;
    frame.title = '遊戲存檔連線';
    frame.hidden = true;
    frame.referrerPolicy = 'no-referrer';
    const active = { frame, nonce };
    connection = active;
    active.ready = new Promise((resolve, reject) => {
      active.resolve = resolve;
      active.timeout = setTimeout(() => {
        frame.remove();
        if (connection === active) connection = null;
        reject(new Error('暫時無法連到遊戲存檔服務，請稍後重試。'));
      }, 16000);
    });
    document.body.append(frame);
    return active.ready;
  }

  // 逾時只表示未收到回覆，伺服器可能已處理寫入，因此這裡不會自動重送。
  async function call(kind, method, payload, token) {
    const { source, origin, nonce } = await open();
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error('存檔服務回應逾時，請再試一次。'));
      }, 30000);
      pending.set(id, { resolve, reject, timeout });
      source.postMessage({ protocol, nonce, type: 'request', id, kind, method, payload, token }, origin);
    });
  }

  return { call, prepare: open };
})();
