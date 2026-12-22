/*
  What does serve.mjs do?（本機測試伺服器，npm start 執行的就是它）
    - 用 Node 內建 http 模組，在 http://127.0.0.1:5173/ 提供遊戲檔案（PORT 環境變數可改埠號）
    - 網址 / 會導向 index.html（標題選單頁，跟 GitHub Pages 一樣）
    - 白名單：只允許 index/hatch/nursery/adventure/shop.html、core/ 與 web/ 底下的 .js/.css、
      web/assets/ 底下的圖片與音樂
      ⚠ 檔名只能用小寫英文、數字、連字號；新增 HTML 頁面要把名稱加進下面的正規表達式
    - Cache-Control: no-store，改完程式重新整理就看得到
*/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const port = Number(process.env.PORT || 5173);
const contentTypes = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', wav: 'audio/wav', ttf: 'font/ttf', json: 'application/json' };

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!['GET', 'HEAD'].includes(request.method) ||
    !/^(?:(?:index|hatch|nursery|adventure|shop)\.html|(?:core|web)\/[a-z-]+\.(?:css|js|json)|web\/assets\/[a-z0-9-]+\.(?:png|webp|jpg|mp3|wav|ttf))$/.test(file)) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(file, root));
    response.writeHead(200, { 'Content-Type': contentTypes[file.split('.').at(-1)] + '; charset=utf-8',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const missing = error.code === 'ENOENT';
    response.writeHead(missing ? 404 : 500).end(missing ? 'Not found' : 'Server error');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`寵物尋寶 Demo　http://127.0.0.1:${port}/`);
});
