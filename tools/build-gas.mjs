/*
  What does build-gas.mjs do?（把專案打包成 Apps Script 可匯入的檔案，npm run build:gas）
    輸出到 dist/gas/：
      Core.gs           合併 core/rules.js、maze.js、decision.js、adventure.js、store.js（前後端共用規則）
      Code.gs、Accounts.gs、SheetsStore.gs、Bridge.html、appsscript.json  直接複製
      AccountCrypto.gs  用 esbuild 把 @noble/hashes 的 PBKDF2 / SHA-256 打包成單一檔案
      GameStyles.html   web/style.css，圖片轉成 base64 內嵌
      Hatch/Nursery/Adventure/Shop.html  把 HTML 改成 Apps Script 模板，JS 與音樂全部內嵌
    另外輸出 dist/程式碼.gs：所有 .gs 合併成一個檔，方便直接貼進 Apps Script 編輯器

    ⚠ 跟李宇哲有關：音樂檔名寫死在下面（home-theme.mp3、forest-theme.mp3…），
      CSS 圖片必須寫成 url('assets/xxx.webp') 才會被內嵌；改檔名或新增頁面要一起改這裡
*/
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const output = new URL('dist/gas/', root);
const read = path => readFile(new URL(path, root), 'utf8');
const write = (path, content) => writeFile(new URL(path, output), content, 'utf8');

await mkdir(output, { recursive: true });
const shared = ['rules', 'maze', 'decision', 'adventure', 'store'];
const scripts = await Promise.all(shared.map(name => read(`core/${name}.js`)));
const coreSource = scripts.join('\n\n');
await write('Core.gs', coreSource);
await Promise.all(['Code.gs', 'Accounts.gs', 'SheetsStore.gs', 'Bridge.html', 'appsscript.json'].map(name =>
  copyFile(new URL(`gas/${name}`, root), new URL(name, output))));

const crypto = await build({
  stdin: { resolveDir: fileURLToPath(root), contents: `
    import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
    import { sha256 } from '@noble/hashes/sha2.js';
    import { bytesToHex } from '@noble/hashes/utils.js';
    const bytes = value => Uint8Array.from(Utilities.newBlob(value).getBytes());
    export const digest = text => bytesToHex(sha256(bytes(text)));
    export const passwordHash = (password, salt, c) =>
      bytesToHex(pbkdf2(sha256, bytes(password), bytes(salt), { c, dkLen: 32 }));
  ` },
  bundle: true, platform: 'browser', format: 'iife', target: 'es2020', globalName: 'AccountCrypto',
  minify: true, write: false
});
const license = await read('node_modules/@noble/hashes/LICENSE');
const accountCryptoSource = '/*\n' + license.trim() + '\n*/\n' + crypto.outputFiles[0].text;
await write('AccountCrypto.gs', accountCryptoSource);

const dataUrl = async (asset, mime) => 'data:' + mime + ';base64,' +
  (await readFile(new URL('web/assets/' + asset, root))).toString('base64');
let style = await read('web/style.css');
const imageEntries = [...new Set([...style.matchAll(/url\('assets\/([a-z0-9-]+\.(?:webp|jpg))'\)/g)].map(match => match[1]))];
const imageVars = await Promise.all(imageEntries.map(async asset => {
  const variable = '--gas-' + asset.split('.')[0];
  style = style.replaceAll(`url('assets/${asset}')`, `var(${variable})`);
  const url = await dataUrl(asset, asset.endsWith('.jpg') ? 'image/jpeg' : 'image/webp');
  return `${variable}:url(${url});`;
}));
await write('GameStyles.html', '<style>\n:root{' + imageVars.join('') + '}\n' + style + '\n</style>');

const accountScript = await read('web/account.js');
for (const [page, name] of [['hatch', 'Hatch'], ['nursery', 'Nursery'], ['adventure', 'Adventure'], ['shop', 'Shop']]) {
  let html = (await read(page + '.html')).replace('data-mode="demo"', 'data-mode="sheets"')
    .replace('<head>', '<head>\n  <base href="<?= appUrl ?>" target="_top">')
    .replace(/href="(hatch|nursery|adventure|shop)\.html"/g, 'href="?page=$1"')
    .replace(`<body data-page="${page}">`, `<body data-page="${page}" class="account-locked">`)
    .replace(/  <script defer src="web\/(pages-bridge|account)\.js"><\/script>\r?\n/g, '')
    .replace('<link rel="stylesheet" href="web/style.css">', "<?!= include_('GameStyles') ?>");
  for (const [tag, path] of html.matchAll(/<script defer src="([^"]+)"><\/script>/g)) {
    let source = (await read(path)).replace(/<\/script/gi, '<\\/script');
    if (path === 'web/audio.js') {
      const audio = page === 'hatch'
        ? ['home-theme.mp3', 'conservatory-theme.mp3', 'loft-theme.mp3'] : ['forest-theme.mp3'];
      for (const asset of audio) source = source.replace('web/assets/' + asset, await dataUrl(asset, 'audio/mpeg'));
    }
    html = html.replace(tag, () => `<script type="text/plain" data-game-script>\n${source}\n</script>`);
  }
  html = html.replace('</body>', () => `<script>\n${accountScript}\nAccount.start();\n</script>\n</body>`);
  await write(name + '.html', html);
}

const [codeSource, sheetsStoreSource, accountsSource] = await Promise.all([
  read('gas/Code.gs'),
  read('gas/SheetsStore.gs'),
  read('gas/Accounts.gs')
]);
await writeFile(
  new URL('dist/程式碼.gs', root),
  [codeSource, coreSource, sheetsStoreSource, accountsSource, accountCryptoSource].join('\n\n'),
  'utf8'
);
console.log('Apps Script 匯入檔已建立於 dist/gas/ 與 dist/程式碼.gs');
