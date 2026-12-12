// Tideglass Labyrinth — seeded maze generation and pathfinding.
//
// Every depth is a fresh labyrinth grown from a seed: a recursive-backtracker
// maze over a cell grid, lightly braided (a few walls knocked through so the
// route is a choice, not a single thread), then dressed with the things a run
// is counted by — three tide shards in far dead ends, a marked exit gate at
// the farthest cell from the start, and undertow wisps with patrol routes.
// The same seed always grows the same maze, so a run can be replayed, raced,
// and screenshotted honestly.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEPTHS = [
  { name: 'Depth I — The Sunken Steps', cellsX: 17, cellsY: 10, wisps: 2, braid: 0.10,
    palette: { deep: '#0a2f3f', floor: '#17657a', floorAlt: '#125468', wall: '#0d3d4d', wallTop: '#2a93a3', trim: '#7fe7dc', accent: '#ffb454' } },
  { name: 'Depth II — Coral Galleries', cellsX: 20, cellsY: 11, wisps: 3, braid: 0.13,
    palette: { deep: '#1e1440', floor: '#4a3485', floorAlt: '#3f2c73', wall: '#2a1d52', wallTop: '#7a5cc0', trim: '#c9a7ff', accent: '#ff7fa5' } },
  { name: 'Depth III — The Bell Vault', cellsX: 23, cellsY: 12, wisps: 4, braid: 0.16,
    palette: { deep: '#2a1a08', floor: '#6e4d1a', floorAlt: '#5f4114', wall: '#3d2a10', wallTop: '#b98a2e', trim: '#ffd97a', accent: '#7fe7dc' } },
];

// Tile grid: 1 = wall, 0 = open water. Cells live on odd coordinates.
export function generateMaze(seed, depthIndex) {
  const spec = DEPTHS[depthIndex];
  const rand = mulberry32(seed * 7919 + depthIndex * 104729 + 13);
  const W = spec.cellsX * 2 + 1;
  const H = spec.cellsY * 2 + 1;
  const tiles = new Uint8Array(W * H).fill(1);
  const at = (x, y) => y * W + x;

  // Recursive backtracker (iterative, so big depths cannot blow the stack).
  const visited = new Set(['1,1']);
  const stack = [[1, 1]];
  tiles[at(1, 1)] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && !visited.has(nx + ',' + ny)) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rand() * options.length)];
    tiles[at(wx, wy)] = 0;
    tiles[at(nx, ny)] = 0;
    visited.add(nx + ',' + ny);
    stack.push([nx, ny]);
  }

  // Braid: knock through a few interior walls to make loops and shortcuts.
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (tiles[at(x, y)] !== 1) continue;
      const horiz = tiles[at(x - 1, y)] === 0 && tiles[at(x + 1, y)] === 0;
      const vert = tiles[at(x, y - 1)] === 0 && tiles[at(x, y + 1)] === 0;
      if ((horiz !== vert) && rand() < spec.braid) tiles[at(x, y)] = 0;
    }
  }

  const start = { x: 1, y: 1 };
  const dist = bfsDistances(tiles, W, H, start);

  // The exit gate stands at the farthest reachable cell: the way out is
  // marked on the chart from the first second, but it is never a short swim.
  let exit = start, best = -1;
  for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) {
    if (dist[at(x, y)] > best) { best = dist[at(x, y)]; exit = { x, y }; }
  }

  // Shards hide in far dead ends (one way in), spread away from each other.
  const deadEnds = [];
  for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) {
    if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
    let open = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (tiles[at(x + dx, y + dy)] === 0) open++;
    if (open === 1) deadEnds.push({ x, y, d: dist[at(x, y)] });
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const shards = [];
  for (const cand of deadEnds) {
    if (shards.length >= 3) break;
    if (shards.every((s) => Math.abs(s.x - cand.x) + Math.abs(s.y - cand.y) >= 10)) {
      shards.push({ x: cand.x, y: cand.y, taken: false });
    }
  }
  // A braided maze can run short of dead ends; top up with far cells.
  if (shards.length < 3) {
    const far = [];
    for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) far.push({ x, y, d: dist[at(x, y)] });
    far.sort((a, b) => b.d - a.d);
    for (const cand of far) {
      if (shards.length >= 3) break;
      if ((cand.x === exit.x && cand.y === exit.y)) continue;
      if (shards.every((s) => Math.abs(s.x - cand.x) + Math.abs(s.y - cand.y) >= 8)) {
        shards.push({ x: cand.x, y: cand.y, taken: false });
      }
    }
  }

  // Wisps patrol between two far-apart cells; their route is a real BFS path
  // through the corridors, walked back and forth.
  const wisps = [];
  for (let i = 0; i < spec.wisps; i++) {
    const a = farCell(rand, tiles, W, H, dist, Math.floor(best * 0.45));
    const b = farCell(rand, tiles, W, H, dist, Math.floor(best * 0.45));
    const route = findPath(tiles, W, H, a, b);
    if (route && route.length > 6) {
      wisps.push({ route, seg: Math.floor(rand() * (route.length - 1)), t: rand(), dir: 1,
                   speed: 1.55 + depthIndex * 0.35 + rand() * 0.4, phase: rand() * Math.PI * 2 });
    }
  }

  // Seeded dressing: coral, shells and glow-weed pinned to wall faces, so the
  // same seed always decorates the same way.
  const decor = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tiles[at(x, y)] !== 1) continue;
    const nearOpen = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
      x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && tiles[at(x + dx, y + dy)] === 0);
    if (nearOpen && rand() < 0.16) decor.push({ x, y, kind: Math.floor(rand() * 3), r: rand() });
  }

  return { tiles, W, H, start, exit, shards, wisps, decor, spec, seed, depthIndex, solution: best };
}

function farCell(rand, tiles, W, H, dist, minDist) {
  for (let tries = 0; tries < 80; tries++) {
    const x = 1 + 2 * Math.floor(rand() * ((W - 1) / 2));
    const y = 1 + 2 * Math.floor(rand() * ((H - 1) / 2));
    if (tiles[y * W + x] === 0 && dist[y * W + x] >= minDist) return { x, y };
  }
  return { x: W - 2, y: H - 2 };
}

export function bfsDistances(tiles, W, H, from) {
  const dist = new Int32Array(W * H).fill(-1);
  const queue = [from];
  dist[from.y * W + from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (tiles[ny * W + nx] === 1 || dist[ny * W + nx] !== -1) continue;
      dist[ny * W + nx] = dist[y * W + x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest corridor path between two tiles, or null. Powers click-to-swim,
// the wisp patrols, and the hint thread the flare leaves behind.
export function findPath(tiles, W, H, from, to) {
  if (tiles[to.y * W + to.x] === 1) return null;
  const prev = new Int32Array(W * H).fill(-2);
  const queue = [from];
  prev[from.y * W + from.x] = -1;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    if (x === to.x && y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (tiles[ny * W + nx] === 1 || prev[ny * W + nx] !== -2) continue;
      prev[ny * W + nx] = y * W + x;
      queue.push({ x: nx, y: ny });
    }
  }
  if (prev[to.y * W + to.x] === -2) return null;
  const path = [];
  let cur = to.y * W + to.x;
  while (cur !== -1) { path.push({ x: cur % W, y: Math.floor(cur / W) }); cur = prev[cur]; }
  return path.reverse();
}

export function isOpen(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.W && y < maze.H && maze.tiles[y * maze.W + x] === 0;
}
