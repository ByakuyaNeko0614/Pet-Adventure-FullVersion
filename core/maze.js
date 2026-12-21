'use strict';
/*
What does maze.js do?
  1. find neighbors cells
  2. calculate the dist
  3. generate the maze
  4. calculate the cost at every steps

neighbors(map, po):
Even through the maze looks like an 18*8 2D grid, map.cells stores all 144 tiles in a single flat 1D arr (row 0 is 0...17, row 1 is 18...35, etc.):
  1. x = po % size gives the col (0...17)
  2. y = Math.floor(po/size) gives the row (0...7)
  3. Moving up substracts one full row (po-size), down adds one full row (po+size), right adds 1, and left substracts 1
  4. Each if guard stops u from wrapping off the map edge, and .filter(next => cells[next.position]!=="wall") removes impassable walls

  bfs(map, start) vs dijkstra(map, target, enterCost, excluded):
  bfs(Bredth-First-Search) counts unweighted steps -- every walkable tile costs 1, ignoring
  swamp/forest penalties. It expands layer by layer from start using a FIFO queue and
  return dist[] (minimum steps from start to every tile). Used for connectivity checks, placing
  distant exits/chests, and computing the shortest step benchmark.

  dijkstra(Reverse Weighted Shortest Path) accounts for different terrain costs (enterCost).
    1. Why it runs backwards from target: In this game, you pay the cost of the tile you
    step into (enterCost(curr)). Starting at target with cost 0, once we settle the cheapest
    cell curr (distance best), any neighbor next heading toward target via curr must pay
    enterCost(curr) to step into curr, so its total cost is through = best + enterCost(curr).

    2. Running this once from target gives u an arr dist[] where dist[anyCell] is the minimum
    weighted cost from anyCell to target.

    3. "excluded" lets callers optionally forbid passing through one specific tile (default-1, meaning
    no tile excluded).

    generate(seed, difficulty): 5 Stage Procedural Maze Pipeline
      1. Seeded terrain roll: Creates a deterministic PRNG(Rules.seeded), then fills all 144 cells with
      "wall", "swamp", "forest" or "ground" based on the difficulty's probability thresholds.
      Same seed + difficulty always reproduces the exact same map.

      2. Guaranteed solvable backbone: Picks start in the top-left 3 tiles (0...2) and main exit "treasure"
      in the bottom-right 3 tiles (141...143). The while loop walks only right or down from "start" to
      "treasure", clearing any "wall" along the way to "ground" (Plus softening 70% of terrain on "easy").
      Then bfs verifies "treasure" is reachable

      3. Second far exit: Find all reachable tiles at least "config.minExit" steps from "start" ("eligible"),
      prefers outer-border tiles ("boundary" -> "edge"), sorts them farthest-first from "treasure"
      (fromExit[b]-fromExit[a]), and marks both exits as "exit".

      4. Chesting & spring placement
        i. "open" collects all reachable non-exit tiles at least 3 steps from "start".

        ii. "place(pool, kind, count)" randomly drows "count" tiles without replacement ("splice" removes
        each chosen tile so nothing gets overwritten)

        iii. On "easy" (cargoCost==0), springs and chests are placed anywhere in "open".

        iv. On "normal" / "hard" / "expert" (cargoCost>0), chests are pushed into "remote" tiles (far 
        from "start" AND far from every exit), and springs are placed in midfield tiles along the 
        middle stretch to create a risk/recovery loop.

        v. Shortest round-trip metric: For every "chest" tile, computes [(start -> chest) + min(chest -> 
        any exit)] and takes the min across all chests as "shortest" (used by the Courier mission)
      
      cost(): to be continued...

      stepCost(): to be continued...
*/
var Maze = (() => {
  function neighbors(map, po){ // find the neighbors of the curr cell
    const {size, cells} = map; // size: the width of the maze, cells: the arr of cells in the maze
    const x = po % size; // 0~size-1
    const y = Math.floor(po/size); // 0~rows-1
    const adjacent =[]; // the adjacent cells (nighbors of current cell)
    if(y>0) adjacent.push({direction: "up", position: po-size}); // Up
    if(x<size-1) adjacent.push({direction: "right", position: po+1}); //Right
    if(po+size<cells.length) adjacent.push({direction: "down", position: po+size}); //Down
    if(x>0) adjacent.push({direction: "left", position: po-1}); //Left
    return adjacent.filter(next => cells[next.position] !== "wall"); // filter the walls
  }

  function bfs(map, start){ // find the shortest path from start to all other cells in the maze
    const dist = Array(map.cells.length).fill(Infinity); // the dist from start to each cell
    const queue = [start]; // the queue for bfs
    dist[start] = 0; //the dist from start to start is 0
    for(let i = 0; i < queue.length; i++){ // for each cell in the queue
      const curr = queue[i]; // the curr cell
      for(const next of neighbors(map, curr)){ // for each neighbor of the curr cell
        if(dist[next.position]!==Infinity) continue; // if the next cell has been visited, skip it
        dist[next.position] = dist[curr]+1; // the dist from start to next cell is the dist from start to curr cell+1
        queue.push(next.position); //add the next cell to the queue
      }
    }
    return dist; // return the dist from start to all other cells
  }
  
  function dijkstra(map, target, enterCost, excluded=-1){ // find the shortest path from target to all other cells in the maze, but exclude the excluded cell
    const dist = Array(map.cells.length).fill(Infinity); // the dist from target to each cell
    const settled = new Set(); // the set of cells that have been visited
    dist[target] = 0; // the dist from target to target is 0
    for(let i = 0; i < map.cells.length; i++){ //for each cell in the maze
      let curr = -1; // the curr cell
      let best = Infinity; // the best dist from target to curr cell
      for(let j = 0; j < dist.length; j++){ // for each cell in the maze
        if(dist[j]<best && !settled.has(j)){ // if the dist from target to j is less than best and j has not been visited
          curr = j; // set curr to j
          best = dist[j]; // set best to dist from target to j
        }
      } 
      if(curr<0) break; // if curr is -1, break the loop
      settled.add(curr); // add curr to the set of visited cells
      const through = best + enterCost(curr); // the dist from target to curr cell + the cost to enter curr cell
      for(const next of neighbors(map, curr)){ // for each neighbor of the curr cell
        if(next.position === excluded || settled.has(next.position)) continue; // if the next cell is the excluded cell or has been visited, skip it
        if(through < dist[next.position]) dist[next.position] = through; // if the dist from target to next cell is greater than through, set it to through
      }
    }
    return dist; // return the dist from target to all other cells
  }

  // maze generation algorithm
  function generate(seed, difficulty){ // generate a maze with the given seed and difficulty
    if(!Rules.own(Rules.difficulties, difficulty)) throw new Error("Invalid difficulty."); // if the difficulty is not valid, throw an error
    const size = Rules.columns; // the width of the maze
    const rows = Rules.rows; // the height of the maze
    const config = Rules.difficulties[difficulty]; // get the config for the given difficulty
    const random = Rules.seeded("map", seed, difficulty); // create a seeded random number generator
    const cells = Array.from({length: size*rows}, () => {
      const roll = random(); // get a random num between 0 and 1
      if(roll < config.walls) return "wall"; // if the roll is < wall prob, return a wall
      if(roll < config.walls + config.swamp) return "swamp" // if the roll < wall prob + swamp prob, return a swamp
      if(roll < config.walls + config.swamp + config.forest) return "forest"; // if the roll < wall prob + swamp prob + forest prob, return a forest
      return "ground"; // else, return a ground
    });

    const start = Math.floor(random()*3); // get a random start po between 0 and 2
    const treasure = cells.length-1-Math.floor(random()*3); // get a random treasure po between cells.length-1 and cells.length-3
    const map = {seed, difficulty, size, start, treasure, cells}; // create a map object with the given seed, difficulty, size, start po, treasure po, and cells

    // first, open up a path from start to the main exit in the southeast corner
    // then, retain the forks and terrains determined by the seed
    let x = start;
    let y = 0;
    const endX = treasure % size; // get the x po of the treasure
    while(x<endX||y<rows-1){ // while the x po of the curr cell is less than the x po of the treasure or the y po of the curr cell is less than the y po of the treasure
      if(y==rows-1||(x<endX&&random()<0.5)){ // if the y po of the curr cell is equal to the y po of the treasure or the x po of the curr cell is less than the x po of the treasure and a random num <0.5
        x++; // move right
      }else y++; // else, move down
      const index = y*size+x; // get the index of the curr cell
      if(cells[index]=="wall"||difficulty=="easy"&&random()<0.7) cells[index]="ground"; // if the curr cell is a wall or the difficulty is easy and a random num <0.7, set the curr cell to ground
    }
    cells[map.start]="start"; // set the start cell to start
    cells[map.treasure]="treasure"; // set the treasure cell to treasure
    const dist = bfs(map, map.start); // get the dist from start to all other cells in the maze
    if(!Number.isFinite(dist[map.treasure])) throw new Error("No valid path from start to treasure.") // if the dist from start to treasure is not finite, throw an error
    const boundary = index => index <size || index >= size*(rows-1) || index%size==0 || index%size==size-1; // the boundary of the maze is the first row, last row, first col, and last col
    const exits = [treasure]; // the exits of the maze is the treasure cell
    // keep two exits of the maze, then distribute treasures and springs
    const eligible = cells.flatMap((_, index) => 
    index!==treasure&&Number.isFinite(dist[index])&&dist[index]>=config.minExit? [index]:[]); // get the eligible cells for exits, treasures, and springs
    const edge = eligible.filter(boundary); // get the eligible cells that are on the boundary of the maze
    const fromExit = bfs(map, treasure); // get the dist from treasure to all other cells in the maze
    const candidates = edge.length? edge: eligible; // if there are eligible cells on the boundary, use them as candidates, else use all eligible cells as candidates
    candidates.sort((a, b) => fromExit[b]-fromExit[a]||a-b); // sort the candidates by dist from treasure to each cell, then by index
    if(candidates.length) exits.push(candidates[0]); // if there are candidates, add the first candidate to the exits
    for(const exit of exits) cells[exit]="exit"; // set the exit cells to exit

    const open = cells.map((_, index) => index).filter(index => !exits.includes(index)&&dist[index]>=3&&Number.isFinite(dist[index])); // get the open cells that are not exits, have a dist from start >=3, and have a finite dist from start
    const place = (spring, kind, count) => { // place a spring of the given kind in the maze, with the given count
      for(let i = 0; i < count && spring.length; i++){ // for each spring to be placed, while there are still open cells
        const index = Math.floor(random()*spring.length); // get a random index from the open cells
        cells[spring.splice(index, 1)[0]] = kind; // set the cell at the random index to the given count, and remove it from the open cells
      }
    };

    if(config.cargoCost){ // if the config has a cargo cost, place the cargo in the maze
      const fields = exits.map(exit => bfs(map, exit)); // get the dist from each exit to all other cells in the maze
      const remote = open.filter(index => dist[index]>=config.minChest&&fields.every(field => field[index]>=config.chestFromExit)); // get the open cells that are far enough from all exits
      place(remote.length >= config.chests? remote: open, "chest", config.chests); // if there are enough remote cells, place the chests in the remote cells, else place them in the open cells
      // place a few springs in mid-stage cells, away from the starting point but close to the exploration path, to encourage players to explore the maze
      const remaining = open.filter(index => cells[index]!=="chest"); // get the remaining open cells that are not chests
      const midfield = remaining.filter(index => dist[index]>=config.minChest-2&&fields.every(field => field[index]>=3)); // get the remaining open cells that are far enough from all exits and have a dist from start >= config.minChest-2
      place(midfield.length >= config.springs? midfield: remaining, "spring", config.springs);
    }else{
      place(open, "spring", config.springs) // if there is no cargo cost, place the springs in the open cells
      place(open, "chest", config.chests) // place the chests in the open cells
    }
    const exitfields = exits.map(exit => bfs(map, exit)) // get the dist from each exit to all other cells in the maze
    const shortest = Math.min(...cells.map((cell, index) => cell =="chest"? dist[index]+Math.min(...exitfields.map(field => field[index])):Infinity)); // get the shortest dist from start to a chest and then to an exit
    return {...map, exits, shortest}; // return the map with the exits and shortest dist
  }
  function cost(map, po, carried=0){ // get the cost of moving from the current cell to the next cell, with the given carried cargo
    const difficulty = Rules.difficulties[map.difficulty]; // get the difficulty of the maze
    const terrain = map.cells[po]; // get the terrain of the current cell
    return {
      //
      stamina: (terrain=="swamp"? difficulty.swampCost: difficulty.groundCost) + carried*difficulty.cargoCost,
      courage: (terrain=="forest"? difficulty.forestCost: 0) }; 
  }
  function stepCost(state, po, map = state.map){
    const carried = state.cargo?.count || 0;
    const need = cost(map, po, carried);
    const ability = Rules.expeditionAbility(state.ticket);
    if(!ability?.terrain || ability.terrain !== map.cells[po] || ability.emptyOnly && carried) return need;
    const cargoCost = carried*Rules.difficulties[map.difficulty].cargoCost;
    const load = ability.resource=="stamina"? cargoCost: 0;
    const base = need[ability.resource]-load;
    const saving = ability.saving ?? Math.min(base-1, Math.ceil(base*ability.fraction));
    return { ...need, [ability.resource]: base-saving+load, ability: ability.name };
  }
  return { neighbors, bfs, dijkstra, generate, cost, stepCost };
})();