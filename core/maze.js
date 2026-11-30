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
})