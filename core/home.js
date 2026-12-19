'use strict';
/*
What does home.js do?
  Manages pets' autonomous daily life and interactions inside the home room (priority-based state machine
   + 2.5D movement and ball-play simulation).

Core Lifecycle:
  1. Init: call create() for each pet's home state (po, hunger, energy, social, state) and createBall() for the shared room ball.
  2. Frame Update: Call tick(life, pet, condition, dt, ...) in the animation loop
     each tick runs: choose() next state -> set() target & hold timer -> update ball/pet movement -> update hunger & energy.
  3. Player Input: Call touch() when the player clicks a pet to trigger 'love' or 'flee' based on rapid-tap count and personality

Coordinate System:
  x and y are room percentage coordinates (0–100). Due to room depth perspective, vertical distance checks scale dy by 0.75.
*/
var HomeLife = (() => {
  // room-specific anchor points [x%, y%] for sleeping, eating, init toy placement, and resting
  const layouts = {
    cottage: {sleep:[16,68], bowl:[81.5,62.5], toy:[62.7,84.5], rest:[42,74]},
    conservatory: {sleep:[20.8,64.5], bowl:[75.9,68.3], toy:[59,85], rest:[42,74]},
    loft: {sleep:[15.8,66], bowl:[84.5,66.9], toy:[62,84], rest:[44,75]}
  };
  const layout = room => layouts[room] || layouts.cottage;
  const spriteWidth = 13;
  // shrinks sprite width by 0.85% per pet beyond 2 (floor at 8.8%) to prevent crowding
  const widthFor = count => Math.max(8.8, spriteWidth - Math.max(0, count - 2) * .85);
  const spriteFoot = .95;
  // The painted bowl and the mouths in the eating column, in image coordinates.
  const mouths = { fox: [.81, .93], cat: [.68, .92], rabbit: [.70, .92], dragon: [.72, .91] };
  /*
  Calculates the standing po needed for eating:
    bc a pet's po is anchored at horizontal center (0.5) and feet (spriteFoot), this offsets from the bowl so the mouth lines up 
    with it
    Multiplying y by 4/3 converts width-percentage units to height-percentage in a 4:3 room.
  */
  function mealPoint(species, scene, width) {
    const [mouthX, mouthY] = mouths[species] || mouths.fox;
    return [scene.bowl[0] - (mouthX - .5) * width,
      scene.bowl[1] - (mouthY - spriteFoot) * width * 4 / 3];
  }
  const labels = { sleep: '窩裡睡一下…', eat: '飯飯聞起來好香！', play: '來追球！', rest: '先安靜待一下。', wander: '這邊有什麼呢？', love: '喜歡你的摸摸 ♥', flee: '等一下，我想自己待著。', away: '正在外面冒險。' };
  
  // creates the shared toy ball state (hits = tap count, playerId = pet currently owning the ball).
  function createBall(room) {
    const [x, y] = layout(room).toy;
    return {x,y,spin:0,hits:0,playerId:null,to:null};
  }

  /*
  Init a pet's home-life state object:
    Uses a deterministic rand num generator seeded by pet.id for initial placement and stats.
    If saved values exist, restores hunger, energy, and social clamped to 0–100.
  */
  function create(pet, saved) {
    const random = Rules.seeded('home', pet.id);
    return { x: 24 + random() * 43, y: 75 + random() * 12, hunger: 25 + random() * 45,
      energy: 45 + random() * 40, social: 60, state: 'wander', target: [30 + random()*37, 77],
      held: 0, touches: 0, sinceTouch: 30, facing: 1, moving: false, speed: 0,
      ...(saved && Number.isFinite(saved.hunger) ? { hunger: Rules.clamp(saved.hunger,0,100), energy: Rules.clamp(saved.energy,0,100), social: Rules.clamp(saved.social ?? 60,0,100) } : {}) };
  }

  /*
  selects the next behavior by priority:
    away > sleep > eat > curr held state > rest > external invite > wander.
    Uses hysteresis for sleep (start <24, exit >=85) and eat (start >68, exit <=12), so pets don't flicker between states 
    near a threshold.
  */
  function choose(life, condition, pet) {
    if (pet.away) return 'away';
    if (life.state === 'sleep' && (life.energy < 85 || life.held > 0)) return 'sleep';
    if (life.energy < 24 || condition.stamina / pet.maxStamina < .3) return 'sleep';
    if ((life.state === 'eat' && (life.moving || life.held > 0 || life.hunger > 12)) || life.hunger > 68) return 'eat';
    if (life.held > 0) return life.state;
    if (condition.courage / pet.maxCourage < .3 || condition.patience / pet.patience < .25) return 'rest';
    if (life.invite) return life.invite;
    return 'wander';
  }

  /*
  picks the ball's next destination (ball.to):
    bounces inward if near the left (<34) or right (>64) edge; otherwise rolls away from the pet.
    clamps the destination within walkable floor bounds (x: 21–74, y: 74–86)
  */
  function rollBall(ball, life, random) {
    const direction = ball.x < 34 ? 1 : ball.x > 64 ? -1 : ball.x < life.x ? -1 : 1;
    ball.to = [Rules.clamp(ball.x + direction * (13 + 10 * random()), 21, 74), 74 + random() * 12];
  }

  /*
  advances ball rolling physics and pet-ball tapping:
    1. moves the ball toward ball.to with dist-proportional easing (speed clamped to 6–26) and updates spin.
    2. continuously targets a spot beside the ball within reach
    3. once the ball nearly stops (dist <= 1), the pet is within reach + 1, and tap cooldown (ballTap) ends,
       counts a hit and triggers rollBall() for the next roll
  */
  function moveBall(life, dt, random, width) {
    const ball = life.ball;
    const dx = ball.to[0] - ball.x, dy = ball.to[1] - ball.y;
    const distance = Math.hypot(dx, dy);
    if (distance > .05) {
      const travel = Math.min(distance, Math.max(6, Math.min(26, distance * 3)) * dt);
      ball.x += dx / distance * travel; ball.y += dy / distance * travel;
      ball.spin += Math.sign(dx || 1) * travel * 33;
    }
    // 球停下、寵物也靠近到可觸碰的範圍後，才算拍中並決定下一次滾動。
    const reach = width * .34;
    const facing = ball.x < life.x ? -1 : 1;
    life.target = [ball.x - facing * reach * .7, ball.y + .55];
    if (distance <= 1 && Math.hypot(ball.x - life.x, (ball.y - life.y) * .75) < reach + 1 && life.ballTap <= 0) {
      life.facing = facing;
      life.ballTap = .28;
      ball.hits++;
      rollBall(ball, life, random);
    }
  }

  /*
  Transitions to a new state and applies entry side effects:
    releases shared ball ownership (playerId) when leaving 'play'
    sets life.target based on the state (aligned bowl point, room anchor, active ball, or random floor point)
    assigns a min lock duration (life.held) to prevent immediate interruption.
  */
  function set(life, state, random, pet = {}, width = spriteWidth, roomBall = null) {
    if (life.state === state && state !== 'wander') return;
    life.state = state;
    const scene = layout(pet.room);
    if (state !== 'play') {
      if (life.ball && life.ball.playerId === pet.id) { life.ball.playerId = null; life.ball.to = null; }
      life.ball = null; life.ballTap = 0;
    }
    if (state === 'eat') life.target = mealPoint(pet.species, scene, width);
    else if (state === 'play') {
      life.ball = roomBall || createBall(pet.room);
      life.ball.playerId = pet.id;
      life.ballTap = 0;
      rollBall(life.ball, life, random);
    }
    else if (scene[state]) life.target = [...scene[state]];
    else life.target = [24 + random() * 43, 75 + random() * 12];
    life.held = { wander: 2 + random() * 3, play: 12, sleep: 30, eat: 4 }[state] || 0;
  }

  /*
  handles player petting interaction:
    ignored while away, sleeping, or eating. tracks rapid touches within a 5s window.
    switches to 'flee' (-5 social) if tapped 3+ times or startled by personality roll (timid 45%, others 12%);
    otherwise stays in place in 'love' (+8 social)
  */
  function touch(life, pet, random = Math.random) {
    if (pet.away) return 'away';
    if (life.state === 'sleep' || life.state === 'eat') return life.state;
    life.touches = life.sinceTouch < 5 ? life.touches + 1 : 1;
    life.sinceTouch = 0;
    const flee = life.touches >= 3 || random() < (pet.personality === 'timid' ? .45 : .12);
    set(life, flee ? 'flee' : 'love', random, pet);
    if (!flee) life.target = [life.x, life.y];
    life.held = flee ? 5 : 3;
    life.social = Rules.clamp(life.social + (flee ? -5 : 8), 0, 100);
    return life.state;
  }

  /*
  per-frame simulation step (dt in seconds, capped at 1s to prevent spikes after tab switches):
    1. Timers & transitions: counts down 'held' only when stationary (or during 'play'), then evaluates choose()
    2. Smooth kinematics: accelerates at a = 36 and caps speed by braking limit v = sqrt(2 * a * d) = sqrt(72 * distance)
       so the pet eases smoothly into its target without overshooting.
    3. Stat updates: computes stationaryTime spent at the target during this tick;
       eating (-hunger) and sleeping (+energy) only apply while stationary, while passive drift uses full dt.
  */
  function tick(life, pet, condition, dt, random = Math.random, width = spriteWidth, roomBall = null) {
    dt = Math.min(1, Math.max(0, dt));
    life.sinceTouch += dt;
    if (!life.moving || life.state === 'play') life.held = Math.max(0, life.held - dt);
    const next = choose(life, condition, pet);
    if (next !== life.state || (next === 'wander' && !life.held && !life.moving)) {
      set(life, next, random, pet, width, roomBall);
    }
    if (next === 'away') { life.moving = false; life.speed = 0; return; }
    if (life.invite === next) life.invite = null;
    if (next === 'eat') life.target = mealPoint(pet.species, layout(pet.room), width);
    if (next === 'play' && life.ball.playerId === pet.id) {
      life.ballTap = Math.max(0, life.ballTap - dt);
      moveBall(life, dt, random, width);
    }
    const dx = life.target[0] - life.x;
    const dy = life.target[1] - life.y;
    const distance = Math.hypot(dx, dy * .75);
    const maxSpeed = next === 'flee' ? 21 : next === 'play' ? 19 : 12;
    life.speed = Math.min(maxSpeed, life.speed + 36 * dt, Math.sqrt(72 * distance));
    const travel = life.speed * dt;
    life.moving = distance > Math.max(.12, travel);
    if (life.moving) {
      life.x += dx * travel / distance;
      life.y += dy * travel / distance;
      if (Math.abs(dx) > 1) life.facing = dx < 0 ? -1 : 1;
    } else {
      [life.x, life.y] = life.target;
      life.speed = 0;
      if (next === 'eat') life.facing = 1;
    }
    const stationaryTime = Math.max(0, dt - (travel > 0 ? distance / travel * dt : 0));
    life.hunger = Rules.clamp(life.hunger + (next === 'eat' ? -8 * stationaryTime : .13 * dt), 0, 100);
    life.energy = Rules.clamp(life.energy + (next === 'sleep' ? 3 * stationaryTime : -.09 * dt), 0, 100);
  }
  return { create, createBall, choose, touch, tick, labels, layout, widthFor, spriteWidth, spriteFoot };
})();