'use strict';

var Decision = (() => { // uses an Immediately Invoked Function Expression(IIFE) to create a private scope for the decision module
  function nextMood(state, entered) { // computes the pet's next mood based on the curr state and the entered tile type
    if (entered === 'spring') return { key: 'normal', remaining: 3 }; // entering a spring resets the mood to 'normal' for 3 steps
    if (entered === 'chest') return { key: 'curious', remaining: 4 }; // opening a chest switches the mood to 'curious' for 4 steps
    if (state.mood.remaining > 1) return { ...state.mood, remaining: state.mood.remaining - 1 }; // if more than 1 step remains on the curr mood, keeps it and decrements 'remaining' by 1

    const pet = state.ticket.pet; // retrieves the active pet data object from the expedition ticket
    const type = Rules.personalities[pet.personality]; // looks up the rule profile (curiousity, etc.) for the pet's personality
    const random = Rules.seeded('mood', state.ticket.decisionSeed, state.steps); // create a deterministic seeded RNG using 'mood', the decision seed, and curr step count
    const duration = 3 + Math.floor(random() * 3); // randomly picks a new mood duration between 3 and 5 steps
    const threats = Maze.neighbors(state.map, state.position).filter(next => dangerous(state, next.position)).length; // counts how many adjacent tiles around the curr po are dangerous terrain
    const roll = random(); // rolls a random float in [0, 1) to determine the mood transition
    let key = 'normal'; // defaults the new mood key to 'normal'
    if (state.stamina / pet.maxStamina <= .38) key = 'tired'; // switches to 'tired' if stamina <= 38% max stamina
    else if (threats && roll < type.threat + (state.courage / pet.maxCourage < .4 ? .18 : 0)) key = 'nervous'; // switches to 'nervous' if threats are adjacent and roll is below the threat threshold (+0.18 bonus when courage is under 40%)
    else if (pet.personality === 'impatient' && roll < .23) key = 'impulsive'; // switches to 'impulsive' for impatient pets when roll < 0.23
    else if (roll < .12 + type.curiosity * .25 + pet.traits.curiosity * .12) key = 'curious'; // switches to 'curious' if roll falls below the combined base, personality, and indiviual trait curiousity threshold
    return { key, remaining: duration }; // returns the newly selected mood key and duration
  }

  // returns true if the cell at po is 'forest' or 'swamp'
  function dangerous(state, position) {
    return ['forest', 'swamp'].includes(state.map.cells[position]);
  }

  function safety(state, position) { // checks if stepping into po is safe; returns ' ' if safe, or a shortage message otherwise
    const need = Maze.stepCost(state, position); // calculates the stamina and courage req to enter po
    const cell = state.map.cells[position]; // reads the cell type at po
    const restores = cell === 'spring' && !state.claimed.has(position); // checks whether the cell is an unclaimed spring
    const delivers = cell === 'exit' && state.cargo; // checks whether the cell is an exit while the pet is carrying cargo
    if (need.stamina > state.stamina || (need.stamina === state.stamina && !restores && !delivers)) {
      return '體力不足';
      // returns 'insufficient stamina' if cost exceeds stamina, or drops it to 0 without restoring or delivering
    }
    if (need.courage > 0 && need.courage >= state.courage) return '膽量不足'; // returns 'insufficuent courage' if the cell costs courage and would reduce courage to <= 0
    return ''; // returns an empty string indicating the step is safe
  }

  const goal = (kind, position, reason) => ({ kind, position, reason }); // shorthand factory f that constructs a target goal object

  function weights(state) { // computes the pathfinding cost weights [dist, stamina, courage]
    const pet = state.ticket.pet; //fetches the pet and its personality's default weight profile
    const personality = Rules.personalities[pet.personality]; // fetches the pet and its personality's default weight profile
    const factors = [1.14 - state.patience / 120, 1 + (.5 - pet.traits.riskTolerance) * .22,
      1 + (.5 - pet.traits.riskTolerance) * .35]; // ocmputes multipilers: lower patience increases dist cost weight; lower risk tolerance increaces stamina and courage cost weights
    const base = personality.weights.map((weight, index) => weight * factors[index]); // multiplies each default personality weight by its corresponding factor
    return { base, actual: base }; // returns both 'base' & 'actual' weights identically to prevent transient moods from causing goal thrashing
  }

  /*
   * 同一格可保留多條消耗不同的路。路程較長但省膽量，可能是資源不足時唯一走得通的方案。
   * 若已有一條路的成本、體力和膽量消耗都不高於它，才淘汰這條路。
   */

  // 資源受限多目標尋路 / Resource-Constrained Pathfinding
  function affordableRoutes(state, map, actual, stopAtChests = false) { // runs a pareto-optimal dijkstra search for all affordable paths within current resources; 'stopAtChests' halts expansion at unclaimed chests
    const labels = map.cells.map(() => []); // init a list of candidate path labels per cell so multiple non-domained trade-offs con coexist
    const root = { position: state.position, stamina: 0, courage: 0, cost: 0, path: [] }; // Create the starting label at the curr po with 0 costs and an empty path
    labels[root.position].push(root);  // inserts the root label into the label table and the exploration queue
    const queue = [root]; // same as above
    while (queue.length) { // loops until all candidate labels in the queue have been processed
      queue.sort((a, b) => b.cost - a.cost); // sorts descending by cost and pops the last element to always expand the lowest-cost label next
      const current = queue.pop(); // same as above
      if (!labels[current.position].includes(current)) continue; // skips the label if it was prev pruned by a strickly better path
      const cell = map.cells[current.position]; // reads the cell type of the curr node
      if (current.path.length && ((cell === 'spring' && !state.claimed.has(current.position)) ||
          (stopAtChests && cell === 'chest' && !state.claimed.has(current.position)) ||
          (cell === 'exit' && state.cargo))) continue; // after moving at least one step, stops expanding further upon reaching an unclaimed spring, an unclaimed chest (if stopAtChests), or an exit while carrying cargo
      for (const next of Maze.neighbors(map, current.position)) { // iterates over all neighboring cells of curr.po
        const need = Maze.stepCost(state, next.position, map);
        const stamina = current.stamina + need.stamina;
        const courage = current.courage + need.courage;
        const restores = map.cells[next.position] === 'spring' && !state.claimed.has(next.position); // check if next is an 'unclaimed' spring or a cargo-delivering exit
        const delivers = map.cells[next.position] === 'exit' && state.cargo;
        if (stamina > state.stamina || (stamina === state.stamina && !restores && !delivers) || courage >= state.courage) continue; // skips the neighbor if stamina is exceeded, stamina hits 0 without restoring/delivering, or courage is depleted
        const cost = current.cost + actual[0] + actual[1] * need.stamina + actual[2] * need.courage; // computes the new weighted path cost using dist, stamina, and courage weights
        const existing = labels[next.position];
        if (existing.some(label => label.cost <= cost && label.stamina <= stamina && label.courage <= courage)) continue; // prunes the new path if an existing label alr has lower or equal cost, stamina, and courage (Pareto dominance check)
        const label = { ...next, stamina, courage, cost, path: [...current.path, next] }; // constructs the new path label by appending next to curr.path
        labels[next.position] = existing.filter(old => !(cost <= old.cost && stamina <= old.stamina && courage <= old.courage)); // removes any existing labels that are now dominated by the new label across all three metrics
        labels[next.position].push(label); // saves the new label and pushes it onto the queue for further expansion
        queue.push(label); // same as above
      }
    }
    return labels.map(entries => entries.sort((a, b) => a.cost - b.cost)[0] || null); // returns the lowest-cost route for every cell (or 'null' if unreachable)
  }

  // 走不到完整路徑時，保留目前目標並找安全的下一步，避免在兩個方向間來回消耗。
  function approach(state, map, kind) {
    const tile = kind === 'lantern' ? 'chest' : kind;
    const [distance, stamina, courage] = Rules.personalities[state.ticket.pet.personality].weights;
    const enterCost = position => {
      const need = Maze.stepCost(state, position, map);
      return distance + stamina * need.stamina + courage * need.courage;
    };
    const neighbors = Maze.neighbors(map, state.position);
    const candidates = [];
    for (const [position, cell] of map.cells.entries()) {
      if (cell !== tile || position === state.position || state.claimed.has(position) ||
        (kind === 'lantern' && position !== state.lampSite?.position)) continue;
      const field = Maze.dijkstra(map, position, enterCost);
      if (!Number.isFinite(field[state.position])) continue;
      const forward = neighbors.filter(step => field[step.position] < field[state.position])
        .sort((a, b) => enterCost(a.position) + field[a.position] - enterCost(b.position) - field[b.position]);
      candidates.push({position, distance:field[state.position],
        first:forward.find(step => !safety(state, step.position)),
        shortage:safety(state, forward[0]?.position ?? position)});
    }
    candidates.sort((a, b) => a.distance - b.distance || a.position - b.position);
    return candidates.find(entry => state.goal?.kind === kind && entry.position === state.goal.position) ||
      candidates.find(entry => entry.first) || candidates[0];
  }

  //Main Planning Logic
  function plan(state) {
    // 取固定的性格權重規劃運送路線，避免途中情緒變化使目標反覆更換。
    const map = state.map; // grabs the map, computes fixed weights, and calculates all affordable routes from the curr po
    const weightSet = weights(state); // same as above
    const routes = affordableRoutes(state, map, weightSet.actual); // same as above
    const destinations = kind => map.cells.map((cell, position) => ({ cell, position, route: routes[position] }))
      .filter(entry => entry.cell === kind && entry.route?.path.length && !state.claimed.has(entry.position))
      .sort((a, b) => a.route.cost - b.route.cost || a.position - b.position); // helper that lists all reachable, unclaimed cells of given kind (with non-empty paths), sorted by route costs
    const pet = state.ticket.pet; //extracts the pet and reachable lists of chests, the lantern site, exits, and springs
    const chests = destinations('chest');
    const lantern = chests.find(entry => entry.position === state.lampSite?.position);
    const exits = destinations('exit');
    const springs = destinations('spring');
    const committed = (entries, kind) => entries.find(entry => entry.position === state.goal?.position && state.goal.kind === kind) || entries[0]; // goal-stickness helper: returns the currently committed goal if still reachable, otherwise the cheapest entry
    const select = (entry, kind, why) => ({ entry, kind, why });
    const returnHome = why => select(committed(exits, 'exit'), 'exit', why);
    const carryingLimit = { timid: 1, steady: 2, impatient: 2, adventurous: 3 }[pet.personality];
    const reserve = Math.ceil(pet.maxStamina * ({ timid: .25, steady: .18, impatient: .12, adventurous: .08 }[pet.personality]));
    const cargoCost = Boolean(Rules.difficulties[map.difficulty].cargoCost);
    function returnFrom(chest) {
      const after = { ...state, position: chest.position, stamina: state.stamina - chest.route.stamina,
        cargo: { ...state.cargo, count: (state.cargo?.count || 0) + 1 },
        courage: state.courage - chest.route.courage };
      const onward = affordableRoutes(after, map, weightSet.actual, cargoCost);
      const home = state.map.exits.map(exit => onward[exit]).filter(Boolean).sort((a, b) => a.cost - b.cost)[0];
      return {after, home};
    }
    function firstChest() {
      const closest = committed(chests, 'chest');
      if (cargoCost && state.goal?.kind !== 'chest') {
        const viable = chests.find(chest => returnFrom(chest).home);
        if (viable) return select(viable, 'chest', '先找一箱能負擔來回體力的寶箱。');
      }
      return select(closest, 'chest', '我還沒有寶箱，先找一個走得到的寶箱。');
    }
    function nextChestWithReturn() {
      const preferred = committed(chests, 'chest');
      const ordered = preferred ? [preferred, ...chests.filter(entry => entry !== preferred)] : [];
      const range = Rules.extraChestRange(pet, state.patience);
      for (const chest of ordered) {
        if (chest.route.path.length > range) continue;
        const {after, home} = returnFrom(chest);
        if (home && after.stamina - home.stamina >= reserve && after.courage - home.courage >= 2) {
          return select(chest, 'chest', `我現在帶著 ${state.cargo.count} 箱，${Rules.personalities[pet.personality].name}的我想再多帶一些。下一箱還有 ${chest.route.path.length} 格，之後回出口 ${home.path.length} 格，預計還能留 ${after.stamina - home.stamina} 體力。`);
        }
      }
      return null;
    }

    // 行為樹選擇器順序：玩家指令 → 已承諾撤離 → 低資源保護 → 性格搬運數量 → 可負擔來回的下一箱 → 安全撤離。
    const deliveryTree = [
      () => state.intent === 'exit' && state.cargo && returnHome('你要求我前往出口，我會優先把身上的寶箱送回去。'),
      () => state.intent === 'lantern' && lantern && select(lantern, 'lantern', '你指定了螢火遺跡，我會朝地圖上的燈走。'),
      () => state.intent === 'collect' && (chests.length
        ? select(committed(chests, 'chest'), 'chest', '你要求我繼續搜寶，我會帶著現有寶箱去找下一箱。')
        : state.cargo && returnHome('已沒有能走到的下一箱，先把身上的寶箱送回去。')),
      () => !state.cargo && firstChest(),
      () => state.goal?.kind === 'exit' && returnHome('我已決定撤離，會持續朝出口走，不會中途反覆改變目標。'),
      () => (state.stamina < pet.maxStamina * .35 || state.courage < pet.maxCourage * .3) &&
        returnHome('體力或膽量偏低，身上的寶箱比下一箱更重要，我想先撤離。'),
      () => state.cargo.count >= carryingLimit && returnHome(`我已帶著 ${state.cargo.count} 箱，達到${Rules.personalities[pet.personality].name}這次願意承擔的數量，先送到出口。`),
      () => nextChestWithReturn(),
      () => returnHome('下一箱太遠，或收集後的回程餘裕不足，我想先保住身上的寶箱。')
    ];
    const selectedGoal = deliveryTree.reduce((selection, node) => selection || node(), null);
    let selected = selectedGoal.entry;
    let targetKind = selectedGoal.kind;
    let why = selectedGoal.why;
    const committedSpring = springs.find(entry => state.goal?.kind === 'spring' && entry.position === state.goal.position);
    const courageSpring = state.intent === 'auto' && (!state.cargo || !exits.length) &&
      Rules.expeditionAbility(state.ticket)?.springCourage && state.courage < pet.maxCourage * .3 &&
      springs.find(entry => entry.route.path.length <= 5 && entry.route.courage === 0);
    if (committedSpring || !selected || courageSpring || (state.stamina < pet.maxStamina * .4 && springs[0]?.route.path.length <= 5)) {
      const spring = committedSpring || courageSpring || springs[0];
      if (spring) {
        selected = spring;
        targetKind = 'spring';
        why = spring === courageSpring ? '我能在泉水邊恢復膽量，先去那裡。' :
          '目前需要補充體力，我先去這座還沒用過的泉水，再繼續原本的任務。';
      }
    }
    let partial = false;
    let shortage = '';
    if (!selected) {
      if (!state.cargo && state.intent === 'lantern') targetKind = 'lantern';
      const nearby = approach(state, map, targetKind);
      shortage = nearby?.shortage || '';
      if (nearby?.first) {
        const step = nearby.first;
        const need = Maze.stepCost(state, step.position, map);
        selected = {position:nearby.position, route:{...need, cost:weightSet.actual[0] +
          weightSet.actual[1] * need.stamina + weightSet.actual[2] * need.courage, path:[step]}};
        partial = true;
        why = '我還能往目標走一格，但目前的資源可能走不完整段。';
      }
    }
    let route = selected?.route;
    let first = route?.path[0];
    let explored = false;
    const routeFlex = 1 + (.5 - pet.traits.stubbornness) * .8;
    const epsilon = routeFlex * { timid: .25, steady: .35, impatient: .45, adventurous: .6 }[pet.personality];
    const random = Rules.seeded('delivery-detour', state.ticket.decisionSeed, state.version);
    if (first && !partial && epsilon && !state.cooldown && random() < epsilon) {
      const distances = Maze.bfs(map, selected.position);
      const alternatives = [];
      for (const next of Maze.neighbors(map, state.position)) {
        if (next.position === first.position || state.visited.has(next.position) || safety(state, next.position) ||
            distances[next.position] >= distances[state.position] || ['spring', 'chest', 'exit'].includes(map.cells[next.position])) continue;
        const need = Maze.stepCost(state, next.position, map);
        const after = { ...state, position: next.position, stamina: state.stamina - need.stamina, courage: state.courage - need.courage };
        const onward = affordableRoutes(after, map, weightSet.actual)[selected.position];
        if (!onward) continue;
        const cost = onward.cost + weightSet.actual[0] + weightSet.actual[1] * need.stamina + weightSet.actual[2] * need.courage;
        if (cost <= route.cost * 1.3 && onward.stamina + need.stamina <= route.stamina + 2 && onward.courage + need.courage <= route.courage) {
          alternatives.push({ cost, stamina: onward.stamina + need.stamina, courage: onward.courage + need.courage, path: [next, ...onward.path] });
        }
      }
      if (alternatives.length) {
        route = Rules.pick(alternatives, random);
        first = route.path[0];
        explored = true;
        why = '我想試試另一條沒走過的路，它仍然更靠近目標，而且整段路的資源足夠。' + why;
      }
    }
    const candidates = Maze.neighbors(map, state.position).map(next => ({ ...next, terrain: map.cells[next.position],
      cost: first?.position === next.position ? route.cost : null,
      issue: safety(state, next.position) || (first?.position === next.position ? '' : '目前搬運路線不經過這格') }));
    const chosen = candidates.find(next => next.position === first?.position) || null;
    const failure = shortage ? `往目標前進的下一格${shortage}，需要先補給。` : '目前沒有可前往的目標。';
    const destination = targetKind === 'lantern' ? '前往螢火遺跡' : targetKind === 'exit' ? `把背上的 ${state.cargo.count} 個寶箱送到出口` : targetKind === 'spring' ? '先喝泉水補充體力'
      : state.cargo ? `帶著 ${state.cargo.count} 個寶箱，繼續找下一箱` : '先找到一個寶箱';
    const returnRisk = (Boolean(state.cargo) && !exits.length) ||
      (['chest', 'lantern'].includes(targetKind) && Boolean(chosen) &&
        (partial || !returnFrom({...selected, route}).home));
    const reason = !chosen ? failure : partial ? '這一步還走得動，先往目標靠近。' :
      `到目前目標需要 ${route.stamina} 體力、${route.courage} 膽量，現有資源足夠。`;
    const need = chosen && Maze.stepCost(state, chosen.position, map);
    const thought = chosen && partial ? (returnRisk ? '可能回不去……' : '') + why :
      chosen ? (returnRisk ? '以目前的資源可能回不去……' : '') + why +
      `接著${destination}（還有 ${route.path.length} 格）。整段需要 ${route.stamina} 體力、${route.courage} 膽量；現有體力 ${state.stamina}、膽量 ${state.courage}。下一步${Rules.directions[chosen.direction]}，消耗 ${need.stamina} 體力${need.courage ? '、' + need.courage + ' 膽量' : ''}。` : failure;
    return { version: state.version, position: state.position, target: goal(targetKind, selected?.position ?? state.position, reason),
      mood: { ...state.mood }, weights: weightSet, candidates, chosen, best: chosen, explored, epsilon,
      thought, reason, failure: chosen ? null : failure, lanternReachable: Boolean(lantern),
      returnRisk, shortage: chosen ? '' : shortage };
  }

  return { nextMood, safety, weights, plan };
})();
