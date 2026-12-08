'use strict';

var Maze = (() => {
  function neighbors(map, po){ // find the neighbors of the curr cell
    const {size, cells} = map; // size: the width of the maze, cells: the arr of cells in the maze
    const x = po % size; // 0~size-1
    const y = Math.floor(po/size); // 0~size-1
    const adjacent =[]; // the adjacent cells (nighbors of current cell)
    if(y>0) adjacent.push({direction: "up", position: po-size}); // Up
    if(x<size-1) adjacent.push({direction: "left", position: po+1}); //Left
    if(po+size<cells.length) adjacent.push({direction: "down", position: po+size}); //Down
    if(x>0) adjacent.push({direction: "right", position: po-1}); //Right
    return adjacent.filter(next => cells[next.po] !== "wall"); // filter the walls
  }

  function bfs(map, start){ // find the shortest path from start to all other cells in the maze
    const dist = Array(map.cells.length).fill(Infinity); // the dist from start to each cell
    const queue = [start]; // the queue for bfs
    dist[start] = 0; //the dist from start to start is 0
    for(let i = 0; i < queue.length; i++){ // for each cell in the queue
      const curr = queue[i]; // the curr cell
      for(const next of neighbors(map, curr)){ // for each neighbor of the curr cell
        if(dist[next.po]!==Infinity) continue; // if the next cell has been visited, skip it
        dist[next.po] = dist[curr]+1; // the dist from start to next cell is the dist from start to curr cell+1
        queue.push(next.po); //add the next cell to the queue
      }
      return dist; // return the dist from start to all other cells
    }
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
        if(next.po === excluded || settled.has(next.po)) continue; // if the next cell is the excluded cell or has been visited, skip it
        if(through < dist[next.po]) dist[next.po] = through; // if the dist from target to next cell is greater than through, set it to through
      }
    }
    return dist; // return the dist from target to all other cells
  }

  // maze generation algorithm
  function generate(seed, difficulty){ // generate a maze with the given seed and difficulty
    if(!Rules.own(Rules.difficultys, difficulty)) throw new Error("Invalid difficulty."); // if the difficulty is not valid, throw an error
    const size = Rules.columns; // the width of the maze
    const rows = Rules.rows; // the height of the maze
    const config = Rules.difficultys[difficulty]; // get the config for the given difficulty
    const random = Ruules.seeded("map", seed, difficulty); // create a seeded random number generator
    const cells = Array.from({length: size*rows}, () => {
      const roll = random(); // get a random num between 0 and 1
      if(roll < config.walls) return "wall"; // if the roll is < wall prob, return a wall
      if(roll < config.walls + config.swamps) return "swamp" // if the roll < wall prob + swamp prob, return a swamp
      if(roll < config.walls + config.swamps + config.froest) return "forest"; // if the roll < wall prob + swamp prob + forest prob, return a forest
      return "ground"; // else, return a ground
    });
  }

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
      const fields = exit.map(exit => bfs(map, exit)); // get the dist from each exit to all other cells in the maze
      const remote = open.filter(index => dist[index]>=config.minChest&&fields.every(field => field[index]>=config.minChest)); // get the open cells that are far enough from all exits
      place(remote.length >= config.chests? remote: open, "chest", config.chests); // if there are enough remote cells, place the chests in the remote cells, else place them in the open cells
      // place a few springs in mid-stage cells, away from the starting point but close to the exploration path, to encourage players to explore the maze
      const remaining = open.filter(index => cells[index]!=="chest"); // get the remaining open cells that are not chests
      const midfield = remaining.filter(index => dist[index]>=config.minChest-2&&fields.every(field => field[index]>=3)); // get the remaining open cells that are far enough from all exits and have a dist from start >= config.minChest-2
      place(midfield.length >= config.springs? midfield: remaining, "spring", config.springs);
    }else{
      place(open, "spring", config.springs) // if there is no cargo cost, place the springs in the open cells
      place(open, "chest", config.chests) // place the chests in the open cells
    }
  }
})