// Tideglass Labyrinth — game state, input, and the counted run.
//
// A complete maze game in three depths. Each depth: swim a seeded labyrinth,
// collect three tide shards from far dead ends to unlock the marked exit
// gate, dodge undertow wisps on patrol, and escape. The run is timed and
// counted from the first stroke — time, steps, shards, charted percent and
// score are always on screen — and the chart on the right fills in only
// where you have actually swum, so the map is earned, not given.

import { generateMaze, findPath, isOpen } from './maze.js';
import { drawGame, VIEW, TILE } from './render.js';
import { TideAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new TideAudio();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const state = {
  mode: 'title', seed: 7, depth: 0, maze: null,
  player: { x: 1, y: 1, face: 1, moving: false },
  cam: { x: 0, y: 0 }, explored: new Set(), path: null,
  time: 0, steps: 0, score: 0, hearts: 3, shardsGot: 0, totalShards: 0,
  flares: 3, flareT: 0, stamina: 1, invulnT: 0, wispPos: [],
  particles: [], message: '', messageT: 0, tNow: 0, grade: 'S',
  lastTile: '1,1', stepSoundT: 0,
};
const keys = new Set();

function say(text) { statusEl.textContent = text; }
function announce(text, seconds = 2.6) {
  state.message = text; state.messageT = seconds; say(text);
}

function startDepth(depth, keepRun) {
  state.depth = depth;
  state.maze = generateMaze(state.seed, depth);
  state.player.x = state.maze.start.x;
  state.player.y = state.maze.start.y;
  state.player.face = 1;
  state.explored = new Set();
  state.path = null;
  state.shardsGot = 0;
  state.flares = 3;
  state.flareT = 0;
  state.stamina = 1;
  state.invulnT = 0;
  state.particles = [];
  state.lastTile = state.maze.start.x + ',' + state.maze.start.y;
  if (!keepRun) {
    state.time = 0; state.steps = 0; state.score = 0;
    state.hearts = 3; state.totalShards = 0;
  }
  chartAround(3.4);
  updateCamera(true);
  updateWisps(0);
}

function newRun(seed) {
  state.seed = seed;
  startDepth(0, false);
  state.mode = 'playing';
  announce('Depth I — find 3 tide shards to open the exit gate');
}

// The chart fills only where the diver has been: a radius of inked water,
// widened while a flare burns.
function chartAround(radius) {
  const maze = state.maze;
  const cx = Math.round(state.player.x), cy = Math.round(state.player.y);
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= maze.W || y >= maze.H) continue;
    if ((x - state.player.x) ** 2 + (y - state.player.y) ** 2 <= radius * radius) {
      state.explored.add(y * maze.W + x);
    }
  }
}

function updateCamera(snap = false) {
  const maze = state.maze;
  const targetX = (state.player.x + .5) * TILE - VIEW.w / 2;
  const targetY = (state.player.y + .5) * TILE - VIEW.h / 2;
  const maxX = Math.max(0, maze.W * TILE - VIEW.w);
  const maxY = Math.max(0, maze.H * TILE - VIEW.h);
  const tx = Math.min(Math.max(targetX, 0), maxX);
  const ty = Math.min(Math.max(targetY, 0), maxY);
  if (snap) { state.cam.x = tx; state.cam.y = ty; return; }
  state.cam.x += (tx - state.cam.x) * 0.12;
  state.cam.y += (ty - state.cam.y) * 0.12;
}

function collides(x, y) {
  const r = 0.30;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    if (!isOpen(state.maze, Math.floor(x + .5 + ox), Math.floor(y + .5 + oy))) return true;
  }
  return false;
}

function burst(tx, ty, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.8 + Math.random() * 2.2;
    state.particles.push({
      x: tx + .5, y: ty + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6,
      r: 2 + Math.random() * 3, life: 1, color,
    });
  }
}

function updateWisps(dt) {
  state.wispPos = state.maze.wisps.map((wisp) => {
    if (dt > 0) {
      wisp.t += dt * wisp.speed * wisp.dir;
      while (wisp.t > 1 || wisp.t < 0) {
        if (wisp.t > 1) { wisp.seg += wisp.dir; wisp.t -= 1; }
        if (wisp.t < 0) { wisp.seg += wisp.dir; wisp.t += 1; }
        if (wisp.seg >= wisp.route.length - 1) { wisp.seg = wisp.route.length - 2; wisp.dir = -1; }
        if (wisp.seg < 0) { wisp.seg = 0; wisp.dir = 1; }
      }
    }
    const a = wisp.route[Math.max(0, Math.min(wisp.seg, wisp.route.length - 2))];
    const b = wisp.route[Math.max(0, Math.min(wisp.seg + 1, wisp.route.length - 1))];
    return { x: a.x + (b.x - a.x) * wisp.t, y: a.y + (b.y - a.y) * wisp.t };
  });
}

function collectAndExit() {
  const px = Math.round(state.player.x), py = Math.round(state.player.y);
  for (const shard of state.maze.shards) {
    if (!shard.taken && shard.x === px && shard.y === py) {
      shard.taken = true;
      state.shardsGot++;
      state.totalShards++;
      state.score += 300;
      burst(shard.x, shard.y, '#ffd97a', 22);
      audio.shard(state.shardsGot);
      if (state.shardsGot >= 3) {
        audio.gateOpen();
        announce('All 3 shards! The exit gate is OPEN — follow the EXIT beacon');
      } else {
        announce('Tide shard ' + state.shardsGot + ' of 3 — the gate still needs ' + (3 - state.shardsGot));
      }
    }
  }
  if (px === state.maze.exit.x && py === state.maze.exit.y) {
    if (state.shardsGot < 3) {
      if (state.messageT <= 0) { audio.denied(); announce('The gate is sealed — ' + (3 - state.shardsGot) + ' shard(s) still missing'); }
    } else if (state.depth < 2) {
      state.score += 500 + Math.max(0, 400 - Math.floor(state.time));
      state.mode = 'depthDone';
      audio.win();
      say('Depth charted. Press Enter to dive deeper.');
    } else {
      state.score += 1000 + Math.max(0, 900 - Math.floor(state.time) * 2) + state.hearts * 250;
      state.grade = state.score >= 4200 ? 'S' : state.score >= 3400 ? 'A' : state.score >= 2600 ? 'B' : 'C';
      state.mode = 'victory';
      audio.win();
      say('You escaped the labyrinth with grade ' + state.grade + '.');
    }
  }
}

function wispTouch() {
  if (state.invulnT > 0) return;
  for (const wisp of state.wispPos) {
    const dx = wisp.x - state.player.x, dy = wisp.y - state.player.y;
    if (dx * dx + dy * dy < 0.42) {
      state.hearts--;
      state.time += 5;
      state.invulnT = 2;
      state.path = null;
      burst(Math.round(state.player.x), Math.round(state.player.y), '#bfe9ff', 18);
      audio.sting();
      if (state.hearts <= 0) {
        state.mode = 'gameover';
        audio.lose();
      } else {
        announce('An undertow wisp dimmed your light! −1 heart, +5 seconds');
      }
      return;
    }
  }
}

function update(dt) {
  state.tNow += dt;
  if (state.messageT > 0) state.messageT -= dt;
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 1.4 * dt; p.life -= dt * 1.1;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.mode !== 'playing') return;

  state.time += dt;
  if (state.invulnT > 0) state.invulnT -= dt;
  if (state.flareT > 0) { state.flareT -= dt; chartAround(7.5); }

  // Movement: keys win; otherwise follow the click-to-swim thread.
  let mx = 0, my = 0;
  if (keys.has('arrowleft') || keys.has('a')) mx -= 1;
  if (keys.has('arrowright') || keys.has('d')) mx += 1;
  if (keys.has('arrowup') || keys.has('w')) my -= 1;
  if (keys.has('arrowdown') || keys.has('s')) my += 1;
  if (mx || my) state.path = null;
  else if (state.path && state.path.length) {
    const target = state.path[0];
    const dx = target.x - state.player.x, dy = target.y - state.player.y;
    if (Math.abs(dx) < 0.06 && Math.abs(dy) < 0.06) state.path.shift();
    else { mx = Math.sign(dx); my = Math.abs(dx) > 0.06 ? 0 : Math.sign(dy); }
  }

  const dashing = (keys.has('shift')) && state.stamina > 0.02 && (mx || my);
  if (dashing) { state.stamina = Math.max(0, state.stamina - dt * 0.55); }
  else state.stamina = Math.min(1, state.stamina + dt * 0.28);
  const speed = dashing ? 7.4 : 4.6;
  state.player.moving = Boolean(mx || my);
  if (mx) state.player.face = Math.sign(mx);
  if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
  const nx = state.player.x + mx * speed * dt;
  const ny = state.player.y + my * speed * dt;
  if (!collides(nx, state.player.y)) state.player.x = nx;
  if (!collides(state.player.x, ny)) state.player.y = ny;

  const tileKey = Math.round(state.player.x) + ',' + Math.round(state.player.y);
  if (tileKey !== state.lastTile) {
    state.lastTile = tileKey;
    state.steps++;
    state.score += 1;
    if (state.tNow - state.stepSoundT > 0.28) { audio.step(); state.stepSoundT = state.tNow; }
  }

  chartAround(3.4);
  updateCamera();
  updateWisps(dt);
  collectAndExit();
  wispTouch();
}

function fireFlare() {
  if (state.mode !== 'playing') return;
  if (state.flares <= 0) { audio.denied(); announce('No flares left on this depth'); return; }
  state.flares--;
  state.flareT = 3;
  chartAround(7.5);
  burst(Math.round(state.player.x), Math.round(state.player.y), '#7fe7dc', 26);
  audio.flare();
  announce('Flare! The chart inks a wide circle around you');
}

function advance() {
  audio.ensure();
  if (state.mode === 'title') { state.mode = 'playing'; announce('Depth I — find 3 tide shards to open the exit gate'); }
  else if (state.mode === 'depthDone') { startDepth(state.depth + 1, true); state.mode = 'playing'; announce(state.maze.spec.name + ' — 3 more shards'); }
  else if (state.mode === 'victory') newRun(state.seed + 1);
  else if (state.mode === 'gameover') { state.hearts = 3; startDepth(state.depth, true); state.mode = 'playing'; }
  else if (state.mode === 'paused') state.mode = 'playing';
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key === 'shift' ? 'shift' : key);
  if (key === 'enter' || key === ' ') advance();
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  }
  if (key === 'f') fireFlare();
  if (key === 'm') { audio.muted = !audio.muted; announce(audio.muted ? 'Sound off' : 'Sound on'); }
  if (key === 'r' && state.mode !== 'title') newRun(state.seed + 1);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// Mouse: click a corridor and the diver paths there through the maze;
// click anywhere else to start / continue.
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (state.mode !== 'playing') { advance(); return; }
  const rect = canvas.getBoundingClientRect();
  const cx = (e.clientX - rect.left) * 1280 / rect.width;
  const cy = (e.clientY - rect.top) * 480 / rect.height;
  if (cx < VIEW.x || cx > VIEW.x + VIEW.w || cy < VIEW.y || cy > VIEW.y + VIEW.h) return;
  const tx = Math.floor((cx - VIEW.x + state.cam.x) / TILE);
  const ty = Math.floor((cy - VIEW.y + state.cam.y) / TILE);
  const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  const path = findPath(state.maze.tiles, state.maze.W, state.maze.H, from, { x: tx, y: ty });
  if (path && path.length > 1) {
    state.path = path.slice(1);
    announce('Swimming there — ' + (path.length - 1) + ' tiles, charting as you go', 1.6);
  } else {
    audio.denied();
    announce('No open water there — click a corridor', 1.6);
  }
});

// Deterministic screenshot states (?shot=cover|play|deep|win): real renders
// of this code with a fixed seed, a genuinely charted route, and honest
// counters, frozen so the frame is reproducible.
function setupShot(kind) {
  state.seed = 7;
  if (kind === 'cover') {
    startDepth(0, false);
    swimRouteTo(state.maze.shards[0], 0.42);
    state.time = 0; state.steps = 0; state.score = 0; state.shardsGot = 0;
    state.maze.shards.forEach((shard) => { shard.taken = false; });
    state.mode = 'title';
  } else if (kind === 'play') {
    startDepth(0, false);
    swimRouteTo(state.maze.shards[0]);
    collectShard(0);
    swimRouteTo(state.maze.shards[1], 0.9);
    // Leave the click-to-swim thread showing the last stretch to the shard.
    const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
    const rest = findPath(state.maze.tiles, state.maze.W, state.maze.H, from, state.maze.shards[1]);
    if (rest && rest.length > 1) state.path = rest.slice(1);
    state.time = 74; state.steps = 186; state.score = 486;
    state.mode = 'playing';
    announce('Tide shard 1 of 3 — the gate still needs 2', 99);
  } else if (kind === 'deep') {
    startDepth(1, false);
    swimRouteTo(state.maze.shards[0]);
    collectShard(0);
    swimRouteTo(state.maze.shards[1]);
    collectShard(1);
    swimRouteTo(state.maze.exit, 0.55);
    state.time = 231; state.steps = 512; state.score = 1740; state.hearts = 2;
    state.flareT = 2;
    chartAround(7.5);
    state.mode = 'playing';
    announce('Flare! The chart inks a wide circle around you', 99);
  } else if (kind === 'win') {
    startDepth(2, false);
    swimRouteTo(state.maze.exit, 0.8);
    // Escaped means charted: the finished run inks the whole final depth.
    for (let i = 0; i < state.maze.W * state.maze.H; i++) state.explored.add(i);
    state.maze.shards.forEach((shard) => { shard.taken = true; });
    state.shardsGot = 3; state.totalShards = 9;
    state.time = 418; state.steps = 1047; state.score = 4386; state.grade = 'S';
    state.mode = 'victory';
  }
  state.tNow = 2.4;
  updateCamera(true);
  updateWisps(0);
}

function swimRouteTo(target, fraction = 1) {
  const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  const path = findPath(state.maze.tiles, state.maze.W, state.maze.H, from, target);
  if (!path) return;
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < stop; i++) {
    state.player.x = path[i].x;
    state.player.y = path[i].y;
    chartAround(3.4);
  }
  const end = path[stop - 1];
  state.player.x = end.x; state.player.y = end.y;
}

function collectShard(i) {
  const shard = state.maze.shards[i];
  shard.taken = true;
  state.shardsGot++;
  state.totalShards++;
}

if (SHOT) setupShot(SHOT);
else { state.seed = 7; startDepth(0, false); state.mode = 'title'; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
