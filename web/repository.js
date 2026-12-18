'use strict';
/*
  What does repository.js do?（前端存檔入口：決定資料要存到哪裡）
    依 <html data-mode="..."> 自動切換：
      demo           → localOperation()：讀 localStorage → Store.mutate() → 寫回 localStorage
                       有 navigator.locks 時會上鎖，避免多個分頁同時寫入
      pages / sheets → remote()：透過 Account.game() 送到 Apps Script，由後端改試算表

    對外函式（組員的 explore.js、home.js 也在用，不能改名）：
      Repository.read({ fresh })             讀存檔；雲端模式有 45 秒的分頁快取，fresh=true 會略過快取
      Repository.command(op, input, revision) 送出一個 Store.mutate 指令
      Repository.history(id)                 讀一筆完整冒險紀錄（重播用）
      Repository.startPage(fn)               本機直接執行 fn；雲端模式等登入完成才執行
      Repository.playerKey(prefix)           產生「每個玩家各自一份」的 localStorage key
      Repository.isSheets / isLegacy         目前是不是雲端模式
*/

var Repository = (() => {
  const storageKey = 'pet-treasure-adventure-v1';
  const mode = document.documentElement.dataset.mode;
  const isSheets = mode === 'sheets' || mode === 'pages';
  const isLegacy = mode === 'sheets';
  const snapshotTtl = 45000;
  const id = () => crypto.randomUUID();
  let loading;

  // 快取鍵包含部署位置與玩家 ID，避免登出或切換帳號後顯示上一個人的存檔。
  function snapshotKey() {
    return 'pet-adventure-view:' + Account.cacheKey + ':' + Account.player.playerId;
  }

  function readSnapshot() {
    try { return JSON.parse(sessionStorage.getItem(snapshotKey())); } catch { return null; }
  }

  function cacheSnapshot(result, key = snapshotKey()) {
    try {
      const existing = JSON.parse(sessionStorage.getItem(key));
      // 一次較慢的讀取可能比剛完成的寫入晚回來，不能覆蓋更新的版本。
      if (existing?.result.data.revision > result.data.revision) return;
      sessionStorage.setItem(key, JSON.stringify({
        expires: Date.now() + snapshotTtl,
        result: { data: result.data, active: result.active }
      }));
    } catch {}
  }

  function local() {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return Store.fresh();
    return JSON.parse(raw);
  }

  function localOperation(method, payload) {
    const readWrite = () => {
      const data = local();
      if (method === 'read') return { data: Store.view(data), active: data.active };
      if (method === 'history') return Store.find(data.history, payload.id, '冒險紀錄');
      const mutation = Store.mutate(data, payload, { id: id(), time: new Date().toISOString() });
      if (mutation.changed) localStorage.setItem(storageKey, JSON.stringify(data));
      return { data: Store.view(data), value: mutation.value };
    };
    return navigator.locks ? navigator.locks.request(storageKey, readWrite) : Promise.resolve().then(readWrite);
  }

  async function remote(method, payload) {
    const key = snapshotKey();
    try {
      const result = await Account.game(method, payload);
      if (method !== 'history' && Account.player && key === snapshotKey()) cacheSnapshot(result, key);
      return result;
    } catch (error) {
      Account.requireLogin(error);
      throw error;
    }
  }

  function call(method, payload = {}) {
    return isSheets ? remote(method, payload) : localOperation(method, payload);
  }

  function read({ fresh = false } = {}) {
    if (!isSheets) return localOperation('read', {});
    // 同一分頁的短期快取只加速呈現。伺服器驗證仍用於所有實際讀寫。
    const cached = readSnapshot();
    if (!fresh && cached?.expires > Date.now()) return Promise.resolve(cached.result);
    // 同一頁若同時要求讀取，共用正在等待的後端請求。
    if (!loading) loading = remote('read', {}).finally(() => { loading = null; });
    return loading;
  }

  function startPage(start) {
    if (isSheets) Account.whenReady(start);
    else start();
  }

  function playerKey(prefix) {
    return isSheets ? prefix + '-sheets-' + Account.player.playerId : prefix;
  }

  return { isSheets, isLegacy, startPage, playerKey, read, history: id => call('history', { id }),
    command: (op, input, revision, requestId = id()) => call('command', { op, input, revision, requestId }) };
})();
