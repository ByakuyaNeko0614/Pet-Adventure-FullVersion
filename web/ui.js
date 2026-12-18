'use strict';
/*
  What does ui.js do?（所有頁面共用的畫面小工具）
    基本工具：
      byId(id)                     document.getElementById 的簡寫
      node(tag, class, ...children) 快速建立 DOM 元素
      button(label, handler, opts)  建立按鈕
      message(text, isError)        在 #notice 顯示提示或錯誤
      meter(label, value, max)      進度條（體力、膽量…）
      options(select, entries)      填入下拉選單
      route(name)                   頁面連結（本機 'shop.html'，舊雲端模式 '?page=shop'）
      formatNumber、accuracy、trainingNote  數字與文字格式化

    最重要的 UI.client(render)：每一頁都靠它和存檔溝通
      const app = UI.client(render);
      app.load(fresh)          讀存檔 → 更新頁首（金幣、登出）→ 呼叫 render(data) 重畫
      app.commit(op, input)    送出指令；成功回傳 { ok:true, value }，失敗會重新讀檔並顯示錯誤
      app.progress(input)      探索中的背景同步（explore.js 使用），不鎖住畫面
      app.data / app.busy      目前的存檔資料 / 是否正在送出

    組員在用：UI.client、UI.message、UI.options、UI.route、UI.formatNumber（不能改名）
*/

var UI = (() => {
  const byId = id => document.getElementById(id);

  function node(tag, className = '', ...children) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.append(...children.flat().filter(child => child !== null && child !== undefined));
    return element;
  }

  function button(label, handler, options = {}) {
    const element = node('button', options.className || '', label);
    element.type = 'button';
    element.disabled = Boolean(options.disabled);
    element.addEventListener('click', handler);
    return element;
  }

  function message(text, error = false) {
    const element = byId('notice');
    element.textContent = text;
    element.hidden = !text;
    element.classList.toggle('error', error);
  }

  const route = name => Repository.isLegacy ? '?page=' + name : name + '.html';
  const formatNumber = (value, digits = 1) => Number(Number(value).toFixed(digits));

  function header(data) {
    const brand = node('a', 'brand', node('span', 'brand-icon', '🐾'), node('span', '', '寵物尋寶', node('small', '', '霧谷暖陽小屋')));
    brand.href = route('hatch');
    const links = Object.entries({ hatch: '🏡 寵物窩', nursery: '🥚 孵化室', adventure: '🧭 迷宮探索', shop: '🧺 補給小舖' });
    const nav = node('nav', 'nav', links.map(([key, label]) => {
      const anchor = node('a', '', label);
      anchor.href = route(key);
      if (document.body.dataset.page === key) anchor.setAttribute('aria-current', 'page');
      return anchor;
    }));
    nav.setAttribute('aria-label', '主導覽');
    const status = node('div', 'header-status', node('span', 'mode', Repository.isSheets ? '☁ 雲端存檔' : '📖 本機試玩'),
      node('span', 'pill wallet', '🪙 ' + (data?.coins ?? '—')));
    if (Repository.isSheets && Account.player) {
      const signOut = button('登出', async () => {
        signOut.disabled = true;
        try { await Account.logout(); } catch (error) { message(error.message, true); }
        finally { signOut.disabled = false; }
      });
      status.append(node('span', 'account-name', Account.player.username), signOut);
    }
    byId('site-header').replaceChildren(node('div', 'shell topbar', brand, nav, status));
  }

  function meter(label, value, max, className) {
    const progress = node('progress', className);
    progress.max = max;
    progress.value = value;
    progress.setAttribute('aria-label', label);
    return node('div', 'meter', node('div', 'meter-label', node('span', '', label),
      node('span', '', `${value} / ${max}`)), progress);
  }

  function options(select, entries, value, fallback) {
    select.replaceChildren(...(entries.length ? entries : [['', fallback]])
      .map(([id, label]) => new Option(label, id)));
    if (entries.some(([id]) => id === value)) select.value = value;
  }

  function client(render) {
    let data = null;
    let busy = false;
    let progressWrite = null;
    async function load(fresh = false) {
      const result = await Repository.read({ fresh });
      if (data && result.data.revision < data.revision) return result;
      data = result.data;
      header(data);
      render(data);
      return result;
    }
    async function commit(op, input, requestId) {
      if (!data || busy) return { ok: false };
      busy = true;
      message('');
      render(data);
      try {
        // 正式命令等正在送出的探索進度，再用最新版本寫入，避免兩筆互撞。
        await progressWrite?.catch(() => {});
        const result = await Repository.command(op, input, data.revision, requestId);
        data = result.data;
        header(data);
        return { ok: true, value: result.value };
      } catch (error) {
        try {
          await load(true);
        } catch {
          // The original operation error remains visible if reloading also fails.
        }
        message(error.message, true);
        return { ok: false };
      } finally {
        busy = false;
        render(data);
      }
    }
    // 背景同步只更新資料版本，保留畫面的輸入能力。正式操作會等待這筆寫入。
    function progress(input) {
      if (!data || busy || progressWrite) return Promise.resolve(false);
      progressWrite = Repository.command('progress', input, data.revision).then(result => {
        data = result.data;
        return true;
      }).finally(() => { progressWrite = null; });
      return progressWrite;
    }
    header(null);
    return { load, commit, progress, get data() { return data; }, get busy() { return busy; } };
  }

  const accuracy = (correct, attempts) => attempts ? Math.round(correct / attempts * 100) + '%' : '—';
  function trainingNote(odds) {
    if (odds.blocked === 'max') return '已達上限';
    if (odds.blocked === 'level') return `下一點需 Lv. ${odds.required}`;
    if (odds.chance === 100) return '保底：本次一定成功';
    return `成功率 ${odds.chance}% · 建議 Lv. ${odds.level}` + (odds.misses ? ` · 保底進度 ${odds.misses}/3` : '');
  }
  return { byId, node, button, message, meter, options, client, accuracy, trainingNote, route, formatNumber };
})();
