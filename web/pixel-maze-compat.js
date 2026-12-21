'use strict';
/* ===== 美術組｜像素介面：迷宮找路相容處理（開始）=====
  What does pixel-maze-compat.js do?（李宇哲：放在 core/maze.js 之後；可以整支拿掉）
    現在 main 的 core/maze.js（白夜貓的檔）裡，neighbors() 回傳 { direction, position }，
    但 bfs()、dijkstra() 讀的是 next.po（拿到 undefined），所以每張地圖都找不到路、
    丟出「No valid path from start to treasure.」。
    這支不改 core/maze.js、不複製它：
      1. 先用一張 2 格的小地圖實際跑一次 Maze.bfs，確認錯誤真的存在才啟用；core/maze.js 修好之後就什麼都不做。
      2. 啟用時，只讓「剛好只有 direction 和 position 兩個欄位的鄰格物件」讀 .po 時拿到 .position。
         其他物件讀 .po 一律跟原本一樣是 undefined；寫入 .po 會變成物件自己的欄位。
    限制：這只修得到瀏覽器這一邊。雲端存檔時，地圖是在 Apps Script 伺服器上產生的（core/store.js → Maze.generate），
    伺服器那份 core/maze.js 還是要白夜貓修好、Hardy 重新部署，不然出發時伺服器會回傳同一個錯誤。
*/
(() => {
  if (typeof Maze === 'undefined' || !Maze || typeof Maze.bfs !== 'function') return;
  const broken = () => {
    try {
      const dist = Maze.bfs({ size: 2, cells: ['ground', 'ground'] }, 0);
      return !Number.isFinite(dist[1]);
    } catch { return false; }
  };
  if (!broken() || Object.prototype.hasOwnProperty('po')) return;
  const neighborShape = object => {
    if (!object || typeof object !== 'object') return false;
    const keys = Object.keys(object);
    return keys.length === 2 && keys.includes('direction') && keys.includes('position');
  };
  Object.defineProperty(Object.prototype, 'po', {
    configurable: true,
    enumerable: false,
    get() { return neighborShape(this) ? this.position : undefined; },
    set(value) { Object.defineProperty(this, 'po', { value, writable: true, enumerable: true, configurable: true }); }
  });
  if (broken()) { delete Object.prototype.po; return; }   // 沒修好就撤掉，不留副作用
  window.PixelMazeCompat = { active: true, remove: () => { delete Object.prototype.po; } };
  console.info('美術組｜像素介面：core/maze.js 的 next.po 錯字，瀏覽器這邊已暫時相容（伺服器那份仍需修正）。');
})();
/* ===== 美術組｜像素介面：迷宮找路相容處理（結束）===== */
