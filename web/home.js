'use strict';

var PetHome;
Repository.startPage(() => {
  const { byId, node, button, meter } = UI;
  const actors = new Map();
  const sound = new GameSound({theme:'home'});
  const world = byId('home-world');
  const yarn = byId('home-yarn');
  const balls = Object.fromEntries(Object.keys(Rules.rooms).map(id => [id, HomeLife.createBall(id)]));
  const pixelRoom = document.documentElement.classList.contains('pixel-page');
  const pixelPetWidth = 64 / 418 * 100;
  const pixelPlayWidth = pixelPetWidth * 1.6;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const pixelFloorRange = y => [
    Math.max(32 + Math.max(0, 74 - y) * 1.4, 27 + Math.max(0, y - 74) * 1.35),
    73 - Math.max(Math.max(0, 74 - y) * 1.4, Math.max(0, y - 74) * 1.35)
  ];
  const clampPixelFloor = (x, y) => {
    const cy = clamp(y, 67, 87);
    const [lo, hi] = pixelFloorRange(cy);
    return [clamp(x, lo, hi), cy];
  };
  const clampPixelBall = (x, y) => {
    const cy = clamp(y, 69, 85);
    const [lo, hi] = pixelFloorRange(cy);
    const pad = 4;
    return [clamp(x, lo + pad, Math.max(lo + pad, hi - pad)), cy];
  };
  const stepPixelToward = (life, before, target, maxSpeed, dt, arriveFacing) => {
    life.target = target;
    const dx = target[0] - before.x, dy = target[1] - before.y;
    const distance = Math.hypot(dx, dy * .75);
    life.speed = Math.min(maxSpeed, before.speed + 36 * dt, Math.sqrt(72 * distance));
    const travel = life.speed * dt;
    life.moving = distance > Math.max(.12, travel);
    life.facing = before.facing;
    if (life.moving) {
      life.x = before.x + dx * travel / distance;
      life.y = before.y + dy * travel / distance;
      if (Math.abs(dx) > 1) life.facing = dx < 0 ? -1 : 1;
    } else {
      [life.x, life.y] = target;
      life.speed = 0;
      if (arriveFacing != null) life.facing = arriveFacing;
    }
    return { distance, travel };
  };
  if (pixelRoom && !document.getElementById('home-pixel-compat-style')) {
    const style = document.createElement('style');
    style.id = 'home-pixel-compat-style';
    style.textContent = [
      '.pixel-page .home-pet:not(.walking):not([data-state=sleep]):not([data-state=eat]) .home-sprite { background-position-y: var(--u); }',
      '.pixel-page .home-pet[data-state=flee]:not(.walking) .home-sprite { animation: none; }',
      '.pixel-page .home-pet.ball-tapping:not(.walking) .home-sprite { animation: px-paw .28s steps(2) 1; }',
      '.pixel-page .home-pet.ball-tapping.walking .home-sprite { animation: px-strip-4 .6s steps(4) infinite, px-paw .28s steps(2) 1; }',
      '@keyframes px-paw { 50% { transform: translate(calc(-2 * var(--u)), calc(-2 * var(--u))); } }',
      '.pixel-page .home-pet[data-state="eat"]:not(.walking) .pet-bubble { top: calc(14 * var(--u)); }'
    ].join('\n');
    document.head.append(style);
  }
  let lastHitCount = 0;
  world.style.setProperty('--pet-width', HomeLife.spriteWidth + '%');
  world.style.setProperty('--pet-foot', -HomeLife.spriteFoot * 100 + '%');
  let data, commit, selected, lastSelected, stamp = performance.now(), lastPaint = 0;
  let room, roomKey = '', moveKey = '', roomBusy = false;
  const roomStorageKey = Repository.playerKey('pet-home-room');
  const lifeStorageKey = Repository.playerKey('pet-home-life-v1');
  let widths = {};
  try { const saved = localStorage.getItem(roomStorageKey); if (Rules.own(Rules.rooms, saved)) room = saved; } catch {}
  let remembered = {};
  try { remembered = JSON.parse(localStorage.getItem(lifeStorageKey) || '{}') || {}; } catch {}
  function drawing(species) {
    return `<span class="home-sprite sprite-${species}" aria-hidden="true"></span>`;
  }
  function condition(pet) { return Rules.condition(pet, new Date().toISOString(), pet.away); }
  function feedback(text) { byId('home-feedback').textContent = text; }
  function activityLabel(life) {
    if (life.moving && life.state === 'eat') return '正走向飯碗。';
    if (life.moving && life.state === 'sleep') return '正走回窩裡。';
    if (life.ballTap > 0) return '把球拍走了！';
    if (life.moving && life.state === 'play') return '追著球跑！';
    return HomeLife.labels[life.state];
  }
  function add(pet) {
    const life = HomeLife.create(pet, remembered[pet.id]);
    if (pixelRoom) {
      [life.x, life.y] = clampPixelFloor(life.x, life.y);
      if (life.target) life.target = clampPixelFloor(life.target[0], life.target[1]);
    }
    const el = button('', () => {
      selected = pet.id;
      const action = HomeLife.touch(life, actors.get(pet.id).pet);
      if (pixelRoom && life.state === 'flee' && life.target) life.target = clampPixelFloor(life.target[0], life.target[1]);
      feedback(`${pet.name}：${activityLabel(life)}`);
      if (action === 'love') sound.play('pet');
      if (action === 'flee') sound.play('shy');
      paintStatus();
    }, { className: 'home-pet' });
    el.innerHTML = `<span class="pet-bubble"></span><span class="puppet">${drawing(pet.species)}</span><span class="pet-name"></span>`;
    el.querySelector('.pet-name').textContent = pet.name;
    byId('home-pets').append(el);
    const actor = { life, el, pet }; actors.set(pet.id, actor); return actor;
  }

  function selectResident(preferred = selected) {
    const residents = data.pets.filter(pet => pet.room === room);
    selected = residents.find(pet => pet.id === preferred)?.id || residents.find(pet => !pet.away)?.id || residents[0]?.id;
  }

  function showRoom(id, preferred) {
    room = id;
    lastHitCount = balls[id].hits;
    selectResident(preferred);
    if (data.rooms.includes(room)) try { localStorage.setItem(roomStorageKey, room); } catch {}
    renderRoom();
    paintStatus();
  }

  function renderRoom() {
    const unlocked = data.rooms.includes(room);
    const residents = data.pets.filter(pet => pet.room === room);
    const key = JSON.stringify([room, data.coins, data.rooms, data.pets.map(pet => [pet.room, pet.away]), roomBusy]);
    if (key !== roomKey) {
      roomKey = key;
      byId('home-rooms').replaceChildren(...Object.entries(Rules.rooms).map(([id, info]) => {
        const owned = data.rooms.includes(id);
        const count = data.pets.filter(pet => pet.room === id).length;
        const tab = button(`${info.icon} ${info.name} · ${owned ? count + ' 隻' : info.price + ' 金幣'}`, () => {
          showRoom(id);
          byId('home-rooms').querySelector('[aria-pressed="true"]')?.focus();
        }, {className:'home-room-tab', disabled:roomBusy});
        tab.setAttribute('aria-pressed', String(id === room));
        return tab;
      }));
    }
    const info = Rules.rooms[room];
    const unlock = byId('home-room-unlock');
    unlock.hidden = unlocked;
    unlock.disabled = roomBusy || data.coins < info.price;
    unlock.textContent = `解鎖${info.name} · ${info.price} 金幣`;
    byId('home-room-note').textContent = info.text + (unlocked ? '' :
      data.coins < info.price ? ` 再存 ${info.price - data.coins} 金幣就能解鎖。` : ' 解鎖後就能讓夥伴住進來。');
    world.dataset.room = room;
    world.dataset.preview = String(!unlocked);
    sound.setRoom(room);
    const scene = HomeLife.layout(room);
    for (const [label, point] of [['bed', scene.sleep], ['food', scene.bowl], ['toy', scene.toy]]) {
      world.style.setProperty(`--${label}-x`, point[0] + '%');
      world.style.setProperty(`--${label}-y`, point[1] + '%');
    }
    world.style.setProperty('--pet-width', widths[room] + '%');
    for (const actor of actors.values()) actor.el.hidden = actor.pet.room !== room;
    yarn.hidden = !unlocked;
    paintBall();
    const empty = byId('home-empty');
    empty.hidden = !unlocked || residents.some(pet => !pet.away);
    if (!empty.hidden) {
      if (!data.pets.length) {
        const hatchLink = node('a', 'button', '🥚 免費孵化第一位夥伴');
        hatchLink.href = UI.route('nursery');
        empty.replaceChildren(
          node('strong', '', '小屋裡還靜悄悄的。'),
          node('span', 'fine-print muted', '去孵化窩領取你的第一顆免費蛋，讓第一位夥伴住進暖陽小屋吧。'),
          hatchLink
        );
      } else {
        empty.textContent = residents.length ? '這間房的夥伴正在霧谷探險，晚點就會回來。'
          : '這間房還沒有住客。到有寵物的房間點一隻夥伴，就能幫牠搬過來。';
      }
    }
    byId('home-firefly-lamp').hidden = room !== 'cottage' || !data.inventory.fireflyLamp;
  }

  function paintBall() {
    const ball = balls[room];
    yarn.style.left = ball.x + '%'; yarn.style.top = ball.y + '%';
    yarn.style.zIndex = String(Math.round(ball.y) + 1);
    yarn.style.setProperty('--ball-spin', ball.spin + 'deg');
  }

  function leaveBall(actor) {
    const ball = balls[actor.pet.room];
    if (ball.playerId === actor.pet.id) { ball.playerId = null; ball.to = null; }
  }

  byId('home-room-unlock').addEventListener('click', async () => {
    const id = room;
    roomBusy = true;
    renderRoom();
    const result = await commit('unlockRoom', {roomId:id});
    roomBusy = false;
    showRoom(id);
    if (result.ok) feedback(`已解鎖${Rules.rooms[id].name}！可以把夥伴搬進來了。`);
  });

  function renderMove(actor) {
    const panel = byId('home-move');
    const pet = actor?.pet;
    const destinations = data.rooms.filter(id => id !== room);
    const key = JSON.stringify([pet?.id, pet?.name, pet?.away, destinations, roomBusy]);
    panel.hidden = !pet || !destinations.length;
    if (key === moveKey) return;
    moveKey = key;
    if (panel.hidden) return;
    const options = node('select');
    options.id = 'pet-destination';
    UI.options(options, [['', '選擇房間'], ...destinations.map(id => [id, Rules.rooms[id].name])], '');
    options.disabled = pet.away || roomBusy;
    const move = button('搬房間', async () => {
      const destination = options.value;
      roomBusy = true;
      renderMove(actor);
      const result = await commit('movePet', {petId:pet.id, roomId:destination});
      roomBusy = false;
      if (result.ok) {
        showRoom(destination, pet.id);
        feedback(`${pet.name} 搬進${Rules.rooms[destination].name}了。`);
      } else {
        renderRoom();
        paintStatus();
      }
    }, {disabled:true});
    options.addEventListener('change', () => { move.disabled = !options.value; });
    const label = node('label', 'fine-print', `幫 ${pet.name} 搬家`);
    label.htmlFor = options.id;
    panel.replaceChildren(label, node('div', 'inline', options, move));
  }

  function sync(next, handler) {
    data = next; commit = handler;
    const focus = data.pets.find(pet => pet.id === data.selected);
    if (!room || (lastSelected === undefined && !data.rooms.includes(room)) ||
        (lastSelected !== undefined && data.selected !== lastSelected && focus)) {
      room = focus?.room || 'cottage';
      selected = focus?.id;
      lastHitCount = balls[room].hits;
    }
    lastSelected = data.selected;
    selectResident(selected || focus?.id);
    widths = Object.fromEntries(Object.keys(Rules.rooms).map(id => [id, HomeLife.widthFor(data.pets.filter(pet => pet.room === id).length)]));
    for (const [id,actor] of actors) if (!data.pets.some(p=>p.id===id)) { leaveBall(actor); actor.el.remove(); actors.delete(id); }
    for (const pet of data.pets) {
      const actor = actors.get(pet.id) || add(pet);
      if (actor.pet.room !== pet.room) {
        leaveBall(actor);
        Object.assign(actor.life, HomeLife.create(pet, actor.life), {ball:null, ballTap:0, invite:null});
        if (pixelRoom) {
          [actor.life.x, actor.life.y] = clampPixelFloor(actor.life.x, actor.life.y);
          if (actor.life.target) actor.life.target = clampPixelFloor(actor.life.target[0], actor.life.target[1]);
        }
      }
      actor.pet = pet;
      actor.el.querySelector('.pet-name').textContent = pet.name;
    }
    const lamp = byId('home-firefly-lamp');
    const origin = data.history.find(entry => entry.items?.fireflyLamp);
    lamp.dataset.story = origin ? `${origin.petName} 帶回的螢火燈 · ${new Date(origin.finishedAt).toLocaleDateString('zh-TW')}`
      : '從螢火遺跡帶回的紀念品。';
    byId('home-adventure').href = UI.route('adventure');
    renderRoom();
    paintStatus();
  }
  function paintStatus() {
    const actor = actors.get(selected), panel = byId('home-status');
    byId('home-invitations').hidden = !actor || actor.pet.away;
    byId('home-tree-details').hidden = !actor;
    byId('home-adventure').hidden = !actor;
    renderMove(actor);
    if (!actor) {
      panel.replaceChildren(node('h2','',Rules.rooms[room].name), node('p','muted',
        data.rooms.includes(room) ? '這間房還沒有住客。' : '房間預覽'));
      byId('home-care').replaceChildren();
      byId('home-care').dataset.key = '';
      return;
    }
    const {pet,life} = actor, c = condition(pet);
    panel.replaceChildren(node('h2','',pet.name), node('p','home-thought',pet.away ? HomeLife.labels.away : activityLabel(life)),
      node('div','home-resources',meter('體力',Math.floor(c.stamina),pet.maxStamina,'stamina'),meter('膽量',Math.floor(c.courage),pet.maxCourage,'courage'),meter('耐心',Math.floor(c.patience),pet.patience,'patience')),
      node('p','fine-print',`肚子 ${life.hunger>68?'餓了':life.hunger<20?'飽飽的':'還好'} · 精神 ${life.energy<24?'想睡':life.energy>75?'很有精神':'放鬆中'}`));
    byId('home-tree').replaceChildren(...[['sleep','累了 → 去窩裡睡覺'],['eat','餓了 → 走去吃飯'],['rest','膽量或耐心低 → 安靜休息'],['play','收到玩球邀請 → 玩一會兒'],['wander','沒有急事 → 自己探索小屋']].map(([key,text])=>node('li',life.state===key?'branch-active':'',text)));
    // Do not rebuild focused controls every animation frame.
    const careKey = pet.id + JSON.stringify(data.inventory) + pet.away;
    if (byId('home-care').dataset.key !== careKey) {
      byId('home-care').dataset.key = careKey;
      byId('home-care').replaceChildren(...Object.entries(Rules.items).filter(([id,item])=>data.inventory[id] && ['adventure','recovery'].includes(item.type)).map(([id,item])=>button(`${item.icon} ${item.name} ×${data.inventory[id]}`,async()=>{
        const result = await commit('care',{petId:pet.id,itemId:id});
        if(result.ok) { feedback(`${pet.name}使用了${item.name}。`); sound.play('item'); }
      },{disabled:pet.away})));
    }
  }
  for(const [id,state,text] of [['home-bed','sleep','窩已經準備好了，想睡就來吧。'],['home-food','eat','新鮮的飯飯準備好了。'],['home-toy','play','球球滾過來了，來玩吧！']]) byId(id).addEventListener('click',()=>{
    const actor=actors.get(selected); if(!actor || actor.pet.away) { feedback('先選一位在家的夥伴。'); return; }
    const {life} = actor;
    if (state === 'play') {
      const ball = balls[room];
      const other = actors.get(ball.playerId);
      if (other && other !== actor) {
        if (other.life.state === 'play') other.life.held = 0;
        if (other.life.invite === 'play') other.life.invite = null;
      }
      ball.playerId = actor.pet.id;
    }
    if (life.state !== state) {
      life.invite = state;
      if (life.state !== 'sleep' && life.state !== 'eat') life.held = 0;
    }
    feedback(state === 'play' && ['sleep', 'eat', 'rest'].includes(life.state)
      ? '球準備好了，等牠忙完再一起玩。' : text);
    if (state === 'eat') sound.play('food');
    if (state === 'play') sound.play('ball');
  });
  yarn.addEventListener('click', () => byId('home-toy').click());
  document.querySelectorAll('[data-invite]').forEach(el => el.addEventListener('click', () => byId(el.dataset.invite).click()));
  byId('home-firefly-lamp').addEventListener('click', event => {
    feedback(event.currentTarget.dataset.story);
    sound.play('spring');
  });
  byId('home-adventure').addEventListener('click',async event=>{
    if(!selected || data.selected===selected) return;
    event.preventDefault();const result=await commit('select',{petId:selected});if(result.ok) location.href=byId('home-adventure').href;
  });
  function soundStatus() {
    byId('home-sound').textContent = sound.waiting ? '♫ 播放小屋音樂' : sound.enabled ? '♫ 小屋靜音' : '♫ 開啟小屋聲音';
    byId('home-sound').setAttribute('aria-pressed', String(sound.enabled && !sound.waiting));
    byId('home-audio-status').textContent = !sound.enabled ? '目前靜音 · 點一下開關，讓小屋響起音樂與生活聲。' :
      sound.volume === 0 ? '音量目前為 0，拉高音量就聽得見。' :
      `${sound.waiting ? '點一下畫面即可播放音樂' : sound.music ?
        (sound.track.error ? '目前無法載入音樂' : '播放中：' + sound.trackName) : '背景音樂已關閉'} · ${sound.effects ? '互動音效開啟' : '互動音效關閉'}`;
  }
  byId('home-music').checked = sound.music;
  byId('home-effects').checked = sound.effects;
  byId('home-volume').value = Math.round(sound.volume*100);
  for (const id of ['home-music','home-effects','home-volume']) byId(id).addEventListener('input',()=>{
    sound.configure(byId('home-music').checked,byId('home-effects').checked,Number(byId('home-volume').value)/100); soundStatus();
  });
  byId('home-sound').addEventListener('click',async()=>{try {
    if(sound.enabled && !sound.waiting) sound.disable(); else { await sound.enable(); sound.play('pet'); }
    soundStatus();
  } catch {feedback('目前無法播放聲音，仍然可以和夥伴互動。');} });
  sound.start(soundStatus, byId('home-sound'));
  let lastAmbient = 0, previousState = '';
  function save() { try {localStorage.setItem(lifeStorageKey,JSON.stringify(Object.fromEntries([...actors].map(([id,a])=>[id,{hunger:a.life.hunger,energy:a.life.energy,social:a.life.social}]))));} catch {} }
  setInterval(save,5000); window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{stamp=performance.now();if(document.hidden)save();});
  function frame(now) {
    const dt=(now-stamp)/1000;stamp=now;
    if(!document.hidden && data) {
      for(const actor of actors.values()) {
        const {life,pet,el} = actor;
        const before = pixelRoom ? { x: life.x, y: life.y, speed: life.speed, facing: life.facing, hunger: life.hunger, energy: life.energy } : null;
        HomeLife.tick(life,pet,condition(pet),dt,Math.random,pixelRoom ? pixelPlayWidth : widths[pet.room],balls[pet.room]);
        if (pixelRoom && !pet.away) {
          const stepDt = Math.min(1, Math.max(0, dt));
          if (life.state === 'eat') {
            const bowlX = HomeLife.layout(pet.room).bowl[0];
            const target = [2 * bowlX - life.target[0], life.target[1]];
            const { distance, travel } = stepPixelToward(life, before, target, 12, stepDt, 1);
            const stationaryTime = Math.max(0, stepDt - (travel > 0 ? distance / travel * stepDt : 0));
            life.hunger = clamp(before.hunger - 8 * stationaryTime, 0, 100);
            life.energy = clamp(before.energy - .09 * stepDt, 0, 100);
          } else if (life.state === 'sleep') {
            const { distance, travel } = stepPixelToward(life, before, [22.2, 76], 12, stepDt, null);
            const stationaryTime = Math.max(0, stepDt - (travel > 0 ? distance / travel * stepDt : 0));
            life.hunger = clamp(before.hunger + .13 * stepDt, 0, 100);
            life.energy = clamp(before.energy + 3 * stationaryTime, 0, 100);
          } else if (life.state === 'wander' || life.state === 'flee') {
            const clampedTarget = clampPixelFloor(life.target[0], life.target[1]);
            const clampedPos = clampPixelFloor(life.x, life.y);
            if (clampedTarget[0] !== life.target[0] || clampedTarget[1] !== life.target[1] ||
                clampedPos[0] !== life.x || clampedPos[1] !== life.y) {
              stepPixelToward(life, before, clampedTarget, life.state === 'flee' ? 21 : 12, stepDt, null);
              [life.x, life.y] = clampPixelFloor(life.x, life.y);
            }
          } else if (life.state === 'play') {
            if (life.ball && life.ball.playerId === pet.id) {
              if (life.ball.to) life.ball.to = clampPixelBall(life.ball.to[0], life.ball.to[1]);
              [life.ball.x, life.ball.y] = clampPixelBall(life.ball.x, life.ball.y);
            }
            if (life.target) life.target = clampPixelFloor(life.target[0], life.target[1]);
            [life.x, life.y] = clampPixelFloor(life.x, life.y);
          }
        }
        if (pet.room !== room) continue;
        if (pet.id === selected && !pet.away) {
          const activity = life.moving ? 'moving' : life.state;
          if (activity !== previousState) {
            if (activity === 'sleep') sound.play('sleep');
            if (activity === 'eat') sound.play('nibble');
            previousState = activity;
          }
          if (now - lastAmbient > (life.moving ? 950 : 2800)) {
            if (life.moving) sound.play('paw'); else if (life.state === 'eat') sound.play('nibble');
            lastAmbient = now;
          }
        }
        el.style.left=life.x+'%';el.style.top=life.y+'%';el.style.zIndex=String(Math.round(life.y));
        el.dataset.state = pet.away ? 'away' : (pixelRoom && life.state === 'flee' && !life.moving ? 'wander' : life.state);el.classList.toggle('walking',life.moving);el.classList.toggle('selected',selected===pet.id);
        el.classList.toggle('ball-tapping', life.ballTap > 0);
        el.style.setProperty('--facing', pixelRoom ? -life.facing : life.facing);
        el.setAttribute('aria-label', `${pet.name}，${activityLabel(life)} 點一下摸摸`);
        let bubble = '';
        if (life.state === 'love') bubble = '♥ ♥';
        if (life.state === 'flee') bubble = '等一下～';
        if (!life.moving && life.state === 'sleep') bubble = 'z Z';
        if (!life.moving && life.state === 'eat') bubble = '飯飯！';
        el.querySelector('.pet-bubble').textContent = bubble;
      }
      paintBall();
      if (balls[room].hits > lastHitCount) sound.play('ball');
      lastHitCount = balls[room].hits;
      if(now-lastPaint>1000) {paintStatus();lastPaint=now;}
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  PetHome = { sync };
});