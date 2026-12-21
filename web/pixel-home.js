'use strict';
/* ===== 美術組｜像素介面：寵物窩新房間座標（開始）=====
  What does pixel-home.js do?（李宇哲：只在 hatch.html 載，放在 core/home.js 之後、web/home.js 之前）
    寵物窩換成新的六角小屋圖（418×418 正方形、只有一間房），窩、碗、毛線球、休息點都換了位置，
    寵物也改成固定 64 美術格寬的像素圖。core/home.js（白夜貓的檔）裡的座標還是舊房間的，
    這支不改它，只在外面把座標換成新房間的：
      - HomeLife.layout、HomeLife.createBall 換成新座標（web/home.js 用它們擺窩、碗、毛線球按鈕和球）
      - HomeLife.tick 外面包一層：原本的 tick 照常跑（選狀態、球、時間、遊戲規則都不變），
        只有「睡覺、吃飯、休息」這三個要走到固定地點的狀態，把這一格的目標點換成新房間的，
        再用跟 core/home.js 一樣的走路和肚子、精神公式重算這一格。
    數字跟試玩版 5.5 一樣。如果之後 core/home.js 本身換成新座標，這裡算出來的結果也一樣，不會打架。
    拿掉這支（和 hatch.html 那一行）就回到 core/home.js 原本的行為。
*/
(() => {
  if (typeof HomeLife === 'undefined' || !HomeLife || typeof HomeLife.tick !== 'function') return;
  // 新房間：三間房都用同一組（試玩版 5.5 的 core/home.js）
  const cottage = { sleep: [21, 76], bowl: [75.4, 64.6], toy: [51, 78], rest: [45, 74] };
  // 吃飯時嘴巴在像素圖裡的位置（0–1），像素寵物固定 64 美術格寬、房間 418 正方形
  const mouths = { fox: [.289, .961], cat: [.344, .953], rabbit: [.336, .961], dragon: [.266, .961] };
  const petWidth = 64 / 418 * 100;
  const foot = HomeLife.spriteFoot;
  const mealPoint = species => {
    const [mouthX, mouthY] = mouths[species] || mouths.fox;
    return [cottage.bowl[0] - (mouthX - .5) * petWidth, cottage.bowl[1] - (mouthY - foot) * petWidth];
  };
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  HomeLife.layout = () => cottage;
  HomeLife.createBall = () => ({ x: cottage.toy[0], y: cottage.toy[1], spin: 0, hits: 0, playerId: null, to: null });

  const originalTick = HomeLife.tick;
  HomeLife.tick = function (life, pet, condition, dt, ...rest) {
    const before = { x: life.x, y: life.y, speed: life.speed, facing: life.facing, hunger: life.hunger, energy: life.energy };
    originalTick.call(this, life, pet, condition, dt, ...rest);
    const state = life.state;
    if (pet.away || !['sleep', 'eat', 'rest'].includes(state)) return;
    // 這一格重算：從這格開始前的位置，走向新房間的目標點（公式同 core/home.js tick）
    dt = Math.min(1, Math.max(0, dt));
    life.target = state === 'eat' ? mealPoint(pet.species) : [...cottage[state]];
    const dx = life.target[0] - before.x, dy = life.target[1] - before.y;
    const distance = Math.hypot(dx, dy * .75);
    life.speed = Math.min(12, before.speed + 36 * dt, Math.sqrt(72 * distance));
    const travel = life.speed * dt;
    life.moving = distance > Math.max(.12, travel);
    life.facing = before.facing;
    if (life.moving) {
      life.x = before.x + dx * travel / distance;
      life.y = before.y + dy * travel / distance;
      if (Math.abs(dx) > 1) life.facing = dx < 0 ? -1 : 1;
    } else {
      [life.x, life.y] = life.target;
      life.speed = 0;
      if (state === 'eat') life.facing = 1;
    }
    const stationaryTime = Math.max(0, dt - (travel > 0 ? distance / travel * dt : 0));
    life.hunger = clamp(before.hunger + (state === 'eat' ? -8 * stationaryTime : .13 * dt), 0, 100);
    life.energy = clamp(before.energy + (state === 'sleep' ? 3 * stationaryTime : -.09 * dt), 0, 100);
  };
})();
/* ===== 美術組｜像素介面：寵物窩新房間座標（結束）===== */
