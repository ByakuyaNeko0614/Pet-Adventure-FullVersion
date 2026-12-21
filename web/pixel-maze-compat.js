'use strict';
/* ===== 美術組｜像素介面：迷宮找路相容處理（開始）=====
  What does pixel-maze-compat.js do?（李宇哲：放在 core/maze.js 之後；整支拿掉、或呼叫 PixelMazeCompat.restore() 就還原）
    現在 main 的 core/maze.js（白夜貓的檔）裡，neighbors() 產生 { direction, position }，
    但 neighbors 的牆壁過濾、bfs()、dijkstra() 讀的是 next.po（undefined）：牆壁沒被濾掉、距離全是 Infinity，
    generate() 因此丟出「No valid path from start to treasure.」。
    這支的做法（不改 core/maze.js、不動任何全域原型或內建物件、不用 eval、不攔網路）：
      1. 先用一張 2 格的小地圖實際跑一次 Maze.bfs。算得出距離＝core/maze.js 是好的 → 這支什麼都不做。
      2. 壞的時候，只把 Maze 物件上公開的 neighbors、bfs、dijkstra 換成同樣規則、改讀 position 的版本；
         generate 因為在 core/maze.js 的閉包裡直接呼叫壞掉的 bfs，換成這裡一份同規則、同亂數順序的確定性後備
         （只有在瀏覽器本機產生地圖時用得到；雲端存檔的地圖是伺服器產生的，伺服器那份不受這支影響）。
      3. cost、stepCost 和其他功能都不動。原本的四個方法留在 PixelMazeCompat.original，restore() 會放回去。
*/
(() => {
  if (typeof Maze === 'undefined' || !Maze || typeof Maze.bfs !== 'function') return;
  const broken = () => {
    try { return !Number.isFinite(Maze.bfs({ size: 2, cells: ['ground', 'ground'] }, 0)[1]); } catch { return false; }
  };
  if (!broken()) return;                                   // 正常版本：完全不啟用

  // 跟 core/maze.js 同規則，只是讀 next.position
  function neighbors(map, po) {
    const { size, cells } = map;
    const x = po % size;
    const y = Math.floor(po / size);
    const adjacent = [];
    if (y > 0) adjacent.push({ direction: 'up', position: po - size });
    if (x < size - 1) adjacent.push({ direction: 'right', position: po + 1 });
    if (po + size < cells.length) adjacent.push({ direction: 'down', position: po + size });
    if (x > 0) adjacent.push({ direction: 'left', position: po - 1 });
    return adjacent.filter(next => cells[next.position] !== 'wall');
  }
  function bfs(map, start) {
    const dist = Array(map.cells.length).fill(Infinity);
    const queue = [start];
    dist[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const curr = queue[i];
      for (const next of neighbors(map, curr)) {
        if (dist[next.position] !== Infinity) continue;
        dist[next.position] = dist[curr] + 1;
        queue.push(next.position);
      }
    }
    return dist;
  }
  function dijkstra(map, target, enterCost, excluded = -1) {
    const dist = Array(map.cells.length).fill(Infinity);
    const settled = new Set();
    dist[target] = 0;
    for (let i = 0; i < map.cells.length; i++) {
      let curr = -1, best = Infinity;
      for (let j = 0; j < dist.length; j++) if (dist[j] < best && !settled.has(j)) { curr = j; best = dist[j]; }
      if (curr < 0) break;
      settled.add(curr);
      const through = best + enterCost(curr);
      for (const next of neighbors(map, curr)) {
        if (next.position === excluded || settled.has(next.position)) continue;
        if (through < dist[next.position]) dist[next.position] = through;
      }
    }
    return dist;
  }
  // generate 的確定性後備：以下照抄 core/maze.js 的 generate（同一個 Rules.seeded 亂數、同樣的呼叫順序），
  // 差別只在它呼叫的是上面讀 position 的 bfs。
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

  const original = { neighbors: Maze.neighbors, bfs: Maze.bfs, dijkstra: Maze.dijkstra, generate: Maze.generate };
  Object.assign(Maze, { neighbors, bfs, dijkstra, generate });
  if (broken()) { Object.assign(Maze, original); return; }   // 換了還是不對就撤掉，不留副作用
  window.PixelMazeCompat = { active: true, original, restore: () => Object.assign(Maze, original) };
  console.info('美術組｜像素介面：core/maze.js 讀 next.po 的錯字，瀏覽器這邊已用相容版本（伺服器那份不受影響）。');
})();
/* ===== 美術組｜像素介面：迷宮找路相容處理（結束）===== */
