// Tideglass Labyrinth — canvas rendering.
// One wide chart-table frame (1280x480): the maze fills the left, the chart
// that fills in as you swim hangs on the right, and the run's counters —
// time, steps, shards, depth, score — ride along the top where a screenshot
// can prove them. Everything is drawn with code; there are no image files.

export const VIEW = { x: 16, y: 64, w: 876, h: 400 };
export const PANEL = { x: 908, y: 64, w: 356, h: 400 };
export const TILE = 38;

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function chip(ctx, x, label, value, color) {
  ctx.fillStyle = 'rgba(4,26,36,.82)';
  roundRect(ctx, x, 12, 118, 40, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,220,.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#8fc7c2'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 12, 27);
  ctx.fillStyle = color; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(value, x + 12, 47);
  return x + 128;
}

export function drawGame(ctx, s) {
  const pal = s.maze.spec.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, 480);
  grad.addColorStop(0, '#082a3a'); grad.addColorStop(1, '#03131c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 480);

  // Header: title, then the counted run.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8fff9'; ctx.font = '700 27px Georgia, serif';
  ctx.fillText('TIDEGLASS LABYRINTH', 18, 38);
  ctx.fillStyle = '#8fc7c2'; ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText('chart the drowned maze · open the marked gate', 18, 55);
  let x = 452;
  x = chip(ctx, x, 'TIME', formatTime(s.time), '#ffffff');
  x = chip(ctx, x, 'STEPS', String(s.steps), '#ffffff');
  x = chip(ctx, x, 'SHARDS', s.shardsGot + ' / 3', '#ffd97a');
  x = chip(ctx, x, 'DEPTH', (s.depth + 1) + ' / 3', '#7fe7dc');
  x = chip(ctx, x, 'SCORE', String(s.score), '#ffb454');
  // Hearts, top right.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < s.hearts ? '#ff7fa5' : 'rgba(255,127,165,.22)';
    ctx.font = '22px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('♥', 1180 + i * 30, 40);
  }

  drawMaze(ctx, s, pal);
  drawPanel(ctx, s, pal);
  if (s.mode === 'title') drawTitle(ctx, s);
  if (s.mode === 'paused') drawOverlay(ctx, 'PAUSED', 'Press P or click to keep swimming.');
  if (s.mode === 'depthDone') drawDepthDone(ctx, s);
  if (s.mode === 'victory') drawVictory(ctx, s);
  if (s.mode === 'gameover') drawOverlay(ctx, 'THE TIDE TAKES YOU', 'The wisps dimmed your light. Press Enter to dive this depth again.');
  if (s.messageT > 0 && s.message) {
    ctx.fillStyle = 'rgba(3,19,28,.88)';
    const w = ctx.measureText(s.message).width + 90;
    roundRect(ctx, VIEW.x + (VIEW.w - w) / 2, VIEW.y + 14, w, 36, 18); ctx.fill();
    ctx.strokeStyle = pal.trim; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(s.message, VIEW.x + VIEW.w / 2, VIEW.y + 38);
  }
}

function drawMaze(ctx, s, pal) {
  const maze = s.maze;
  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.clip();
  ctx.fillStyle = pal.deep; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  const camX = s.cam.x, camY = s.cam.y;
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
  const x1 = Math.min(maze.W - 1, Math.ceil((camX + VIEW.w) / TILE) + 1);
  const y1 = Math.min(maze.H - 1, Math.ceil((camY + VIEW.h) / TILE) + 1);
  const px = (tx) => VIEW.x + tx * TILE - camX;
  const py = (ty) => VIEW.y + ty * TILE - camY;

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const sx = px(tx), sy = py(ty);
      const seen = s.explored.has(ty * maze.W + tx);
      if (maze.tiles[ty * maze.W + tx] === 0) {
        ctx.fillStyle = (tx + ty) % 2 ? pal.floor : pal.floorAlt;
        ctx.fillRect(sx, sy, TILE, TILE);
        // Water shimmer: a slow seeded glint on some floor tiles.
        const glint = Math.sin(s.tNow * 1.4 + tx * 1.7 + ty * 2.3);
        if (glint > 0.86) {
          ctx.fillStyle = 'rgba(190,255,245,.20)';
          ctx.fillRect(sx + 7, sy + 16 + glint * 4, TILE - 14, 2);
        }
        if (!seen) { ctx.fillStyle = 'rgba(2,12,20,.30)'; ctx.fillRect(sx, sy, TILE, TILE); }
      } else {
        ctx.fillStyle = pal.wall;
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = pal.wallTop;
        ctx.fillRect(sx, sy, TILE, 12);
        ctx.fillStyle = 'rgba(255,255,255,.10)';
        ctx.fillRect(sx, sy, TILE, 2);
        ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
        ctx.strokeRect(sx + .5, sy + .5, TILE - 1, TILE - 1);
        if (!seen) { ctx.fillStyle = 'rgba(2,12,20,.38)'; ctx.fillRect(sx, sy, TILE, TILE); }
      }
    }
  }

  // Seeded coral and glow-weed on the wall faces.
  for (const d of maze.decor) {
    if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
    const sx = px(d.x) + TILE / 2, sy = py(d.y) + TILE / 2;
    if (d.kind === 0) {
      ctx.strokeStyle = '#ff7fa5'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath(); ctx.moveTo(sx, sy + 10);
        ctx.quadraticCurveTo(sx + b * 7, sy, sx + b * 11, sy - 9 - d.r * 5); ctx.stroke();
      }
    } else if (d.kind === 1) {
      ctx.fillStyle = 'rgba(127,231,220,.75)';
      for (let b = 0; b < 4; b++) {
        ctx.beginPath();
        ctx.arc(sx - 9 + b * 6, sy + 8 - Math.sin(s.tNow * 2 + b + d.r * 9) * 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath(); ctx.ellipse(sx, sy + 8, 8, 5, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,40,.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // Click-to-swim thread.
  if (s.path && s.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,217,122,.85)'; ctx.lineWidth = 3; ctx.setLineDash([2, 8]); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px(s.player.x) + TILE / 2, py(s.player.y) + TILE / 2);
    for (const p of s.path) ctx.lineTo(px(p.x) + TILE / 2, py(p.y) + TILE / 2);
    ctx.stroke(); ctx.setLineDash([]);
  }

  drawGate(ctx, s, px(maze.exit.x), py(maze.exit.y), pal);
  for (const shard of maze.shards) if (!shard.taken) drawShard(ctx, s, px(shard.x), py(shard.y));
  for (const wisp of s.wispPos) drawWisp(ctx, s, px(wisp.x), py(wisp.y));
  drawDiver(ctx, s, px(s.player.x), py(s.player.y));

  // Particles (shard bursts, gate sparks, dash bubbles).
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Diver's light: a soft radial pool, wider while a flare burns.
  const lx = px(s.player.x) + TILE / 2, ly = py(s.player.y) + TILE / 2;
  const lightR = s.flareT > 0 ? 520 : 360;
  const light = ctx.createRadialGradient(lx, ly, 40, lx, ly, lightR);
  light.addColorStop(0, 'rgba(0,0,0,0)');
  light.addColorStop(0.72, 'rgba(1,10,18,.08)');
  light.addColorStop(1, 'rgba(1,8,16,.42)');
  ctx.fillStyle = light; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  drawGateBeacon(ctx, s, pal);
  ctx.restore();
  ctx.strokeStyle = 'rgba(127,231,220,.4)'; ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.stroke();
}

// The way out, marked: a stone arch with a glowing tide-glass door. Locked
// gates show the three shard sockets; an open gate pours light.
function drawGate(ctx, s, sx, sy, pal) {
  const open = s.shardsGot >= 3;
  const cx = sx + TILE / 2;
  const glow = ctx.createRadialGradient(cx, sy + TILE / 2, 2, cx, sy + TILE / 2, 52);
  glow.addColorStop(0, open ? 'rgba(255,217,122,.75)' : 'rgba(127,231,220,.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(sx - 40, sy - 40, TILE + 80, TILE + 80);
  ctx.fillStyle = '#2c4a52';
  ctx.fillRect(sx + 2, sy + 6, 8, TILE - 4);
  ctx.fillRect(sx + TILE - 10, sy + 6, 8, TILE - 4);
  ctx.beginPath(); ctx.arc(cx, sy + 12, 17, Math.PI, 0); ctx.lineTo(cx + 17, sy + 14); ctx.lineTo(cx - 17, sy + 14); ctx.closePath();
  ctx.fillStyle = '#3a6068'; ctx.fill();
  ctx.fillStyle = open ? '#ffe9a8' : '#123a44';
  ctx.fillRect(sx + 11, sy + 13, TILE - 22, TILE - 13);
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(cx - 2, sy + 13, 4, TILE - 13);
  } else {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < s.shardsGot ? '#ffd97a' : 'rgba(255,255,255,.22)';
      ctx.save(); ctx.translate(cx - 8 + i * 8, sy + 24); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore();
    }
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(open ? 'EXIT OPEN' : 'EXIT GATE', cx, sy - 5);
}

function drawShard(ctx, s, sx, sy) {
  const cx = sx + TILE / 2, bob = Math.sin(s.tNow * 2.6 + sx) * 3;
  const cy = sy + TILE / 2 + bob;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 30);
  glow.addColorStop(0, 'rgba(255,217,122,.8)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - 30, cy - 30, 60, 60);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4 + Math.sin(s.tNow * 2) * 0.18);
  ctx.fillStyle = '#ffd97a'; ctx.fillRect(-8, -8, 16, 16);
  ctx.fillStyle = '#fff3c4'; ctx.fillRect(-8, -8, 8, 8);
  ctx.restore();
}

function drawWisp(ctx, s, sx, sy) {
  const cx = sx + TILE / 2, cy = sy + TILE / 2 + Math.sin(s.tNow * 3.4 + sx * 0.05) * 3;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34);
  glow.addColorStop(0, 'rgba(150,220,255,.65)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - 34, cy - 34, 68, 68);
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath(); ctx.arc(cx, cy, 11, Math.PI, 0);
  ctx.quadraticCurveTo(cx + 11, cy + 12, cx + 5, cy + 8);
  ctx.quadraticCurveTo(cx, cy + 14, cx - 5, cy + 8);
  ctx.quadraticCurveTo(cx - 11, cy + 12, cx - 11, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0b2e3d';
  ctx.beginPath(); ctx.arc(cx - 4, cy - 1, 2.2, 0, Math.PI * 2); ctx.arc(cx + 4, cy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
}

// The chart-diver: brass helmet, teal suit, a lamp that throws the light pool.
function drawDiver(ctx, s, sx, sy) {
  const cx = sx + TILE / 2;
  const bob = s.player.moving ? Math.sin(s.tNow * 9) * 1.6 : Math.sin(s.tNow * 2.2) * 1.2;
  const cy = sy + TILE / 2 + bob;
  if (s.invulnT > 0 && Math.floor(s.tNow * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, sy + TILE - 4, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Fins kicking behind the facing direction.
  ctx.fillStyle = '#ffb454';
  const kick = s.player.moving ? Math.sin(s.tNow * 11) * 4 : 0;
  ctx.save(); ctx.translate(cx, cy + 13); ctx.rotate(s.player.face > 0 ? 0.25 : -0.25);
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-11, 9 + kick); ctx.lineTo(-1, 8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(11, 9 - kick); ctx.lineTo(1, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Suit and tank.
  ctx.fillStyle = '#177e89';
  roundRect(ctx, cx - 9, cy - 2, 18, 17, 7); ctx.fill();
  ctx.fillStyle = '#c8d6d2'; roundRect(ctx, cx - 13, cy - 1, 5, 13, 2.5); ctx.fill();
  // Brass helmet with a glass porthole.
  const helm = ctx.createRadialGradient(cx - 4, cy - 12, 2, cx, cy - 8, 14);
  helm.addColorStop(0, '#ffe1a0'); helm.addColorStop(1, '#b97e26');
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(cx, cy - 8, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d3542';
  ctx.beginPath(); ctx.arc(cx + s.player.face * 2.5, cy - 8, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx + s.player.face * 2.5, cy - 7, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12303c';
  ctx.beginPath(); ctx.arc(cx + s.player.face * 4.2 - 1.8, cy - 8, 1.1, 0, Math.PI * 2);
  ctx.arc(cx + s.player.face * 4.2 + 1.8, cy - 8, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath(); ctx.arc(cx + s.player.face * 2.5 - 3, cy - 12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

// An edge beacon always points at the marked gate, even off-camera.
function drawGateBeacon(ctx, s, pal) {
  const gx = VIEW.x + s.maze.exit.x * TILE - s.cam.x + TILE / 2;
  const gy = VIEW.y + s.maze.exit.y * TILE - s.cam.y + TILE / 2;
  if (gx > VIEW.x + 30 && gx < VIEW.x + VIEW.w - 30 && gy > VIEW.y + 30 && gy < VIEW.y + VIEW.h - 30) return;
  const cx = Math.min(Math.max(gx, VIEW.x + 34), VIEW.x + VIEW.w - 34);
  const cy = Math.min(Math.max(gy, VIEW.y + 34), VIEW.y + VIEW.h - 34);
  const ang = Math.atan2(gy - cy, gx - cx);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = s.shardsGot >= 3 ? '#ffd97a' : pal.trim;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy + 22);
}

function drawPanel(ctx, s, pal) {
  ctx.fillStyle = 'rgba(4,26,36,.88)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,220,.4)'; ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8fff9'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('THE CHART — fills as you swim', PANEL.x + 16, PANEL.y + 26);
  ctx.fillStyle = '#8fc7c2'; ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText(s.maze.spec.name + ' · seed ' + s.seed, PANEL.x + 16, PANEL.y + 44);

  // Minimap: only charted water is inked; the gate and shards are marked.
  const maze = s.maze;
  const mw = PANEL.w - 32, mh = 196;
  const cell = Math.min(mw / maze.W, mh / maze.H);
  const ox = PANEL.x + (PANEL.w - cell * maze.W) / 2;
  const oy = PANEL.y + 54;
  ctx.fillStyle = '#02141d';
  roundRect(ctx, ox - 6, oy - 6, cell * maze.W + 12, cell * maze.H + 12, 8); ctx.fill();
  for (let ty = 0; ty < maze.H; ty++) for (let tx = 0; tx < maze.W; tx++) {
    if (!s.explored.has(ty * maze.W + tx)) continue;
    ctx.fillStyle = maze.tiles[ty * maze.W + tx] === 1 ? pal.wallTop : '#bfe9dd';
    ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
  }
  const mark = (p, color, r) => {
    ctx.fillStyle = color;
    ctx.save(); ctx.translate(ox + (p.x + .5) * cell, oy + (p.y + .5) * cell); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  };
  for (const shard of maze.shards) if (!shard.taken && s.explored.has(shard.y * maze.W + shard.x)) mark(shard, '#ffd97a', 4);
  mark(maze.exit, s.shardsGot >= 3 ? '#ffd97a' : '#ff7fa5', 5.5);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ox + (s.player.x + .5) * cell, oy + (s.player.y + .5) * cell, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0b2e3d'; ctx.lineWidth = 1.6; ctx.stroke();

  const charted = Math.round(100 * s.explored.size / (maze.W * maze.H));
  let y = oy + cell * maze.H + 30;
  ctx.fillStyle = '#8fc7c2'; ctx.font = '700 11px Georgia, serif';
  ctx.fillText('CHARTED ' + charted + '%', PANEL.x + 16, y);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  roundRect(ctx, PANEL.x + 110, y - 10, PANEL.w - 126, 10, 5); ctx.fill();
  ctx.fillStyle = pal.trim;
  if (charted > 0) { roundRect(ctx, PANEL.x + 110, y - 10, (PANEL.w - 126) * charted / 100, 10, 5); ctx.fill(); }
  y += 24;
  ctx.fillStyle = '#ffffff'; ctx.font = '700 14px Georgia, serif';
  ctx.fillText(s.shardsGot >= 3 ? '◆ Gate open — swim to the EXIT!' : '◆ Find ' + (3 - s.shardsGot) + ' more tide shard' + (3 - s.shardsGot === 1 ? '' : 's') + ' to open the gate', PANEL.x + 16, y);
  y += 22;
  ctx.fillStyle = '#cfe8e2'; ctx.font = '13px Georgia, serif';
  ctx.fillText('Flares ' + '✦'.repeat(s.flares) + '☆'.repeat(Math.max(0, 3 - s.flares)) + '   ·   Dash ', PANEL.x + 16, y);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  roundRect(ctx, PANEL.x + 150, y - 10, 120, 10, 5); ctx.fill();
  ctx.fillStyle = '#ffb454';
  if (s.stamina > 0.02) { roundRect(ctx, PANEL.x + 150, y - 10, 120 * s.stamina, 10, 5); ctx.fill(); }
  y += 26;
  ctx.fillStyle = '#8fc7c2'; ctx.font = '12.5px Georgia, serif';
  ctx.fillText('WASD / arrows swim · click a corridor to path there', PANEL.x + 16, y); y += 18;
  ctx.fillText('Shift dash · F flare charts a wide circle · P pause', PANEL.x + 16, y); y += 18;
  ctx.fillText('R new seed · M mute · wisps cost a heart + 5s', PANEL.x + 16, y);
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(2,14,22,.44)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 15px Georgia, serif';
  ctx.fillText('✦  A MAZE THAT CHARTS ITSELF  ✦', VIEW.x + VIEW.w / 2, VIEW.y + 92);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 54px Georgia, serif';
  ctx.fillText('Tideglass Labyrinth', VIEW.x + VIEW.w / 2, VIEW.y + 150);
  ctx.fillStyle = '#cfe8e2'; ctx.font = '17px Georgia, serif';
  ctx.fillText('Swim the drowned maze. Gather 3 tide shards, open the marked exit gate,', VIEW.x + VIEW.w / 2, VIEW.y + 188);
  ctx.fillText('and escape all three depths — timed, step-counted, and charted as you go.', VIEW.x + VIEW.w / 2, VIEW.y + 212);
  ctx.fillStyle = '#7fe7dc'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Press Enter or click to dive', VIEW.x + VIEW.w / 2, VIEW.y + 272);
  ctx.fillStyle = '#8fc7c2'; ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD / arrows · click to path · Shift dash · F flare · seed ' + s.seed, VIEW.x + VIEW.w / 2, VIEW.y + 306);
}

function drawOverlay(ctx, title, line) {
  ctx.fillStyle = 'rgba(2,14,22,.66)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '700 42px Georgia, serif';
  ctx.fillText(title, VIEW.x + VIEW.w / 2, VIEW.y + 180);
  ctx.fillStyle = '#cfe8e2'; ctx.font = '17px Georgia, serif';
  ctx.fillText(line, VIEW.x + VIEW.w / 2, VIEW.y + 222);
}

function drawDepthDone(ctx, s) {
  ctx.fillStyle = 'rgba(2,14,22,.62)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 40px Georgia, serif';
  ctx.fillText('Depth ' + (s.depth + 1) + ' charted!', VIEW.x + VIEW.w / 2, VIEW.y + 150);
  ctx.fillStyle = '#ffffff'; ctx.font = '18px Georgia, serif';
  ctx.fillText('Time ' + formatTime(s.time) + '  ·  Steps ' + s.steps + '  ·  Score ' + s.score, VIEW.x + VIEW.w / 2, VIEW.y + 196);
  ctx.fillStyle = '#7fe7dc'; ctx.font = '700 18px Georgia, serif';
  ctx.fillText('Press Enter to dive deeper', VIEW.x + VIEW.w / 2, VIEW.y + 248);
}

function drawVictory(ctx, s) {
  ctx.fillStyle = 'rgba(2,14,22,.64)';
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 12); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('✦  ALL THREE DEPTHS CHARTED  ✦', VIEW.x + VIEW.w / 2, VIEW.y + 78);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 50px Georgia, serif';
  ctx.fillText('You escaped the labyrinth!', VIEW.x + VIEW.w / 2, VIEW.y + 132);
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 64px Georgia, serif';
  ctx.fillText(s.grade, VIEW.x + VIEW.w / 2 - 190, VIEW.y + 232);
  ctx.fillStyle = '#8fc7c2'; ctx.font = '700 12px Georgia, serif';
  ctx.fillText('GRADE', VIEW.x + VIEW.w / 2 - 190, VIEW.y + 254);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '19px Georgia, serif';
  const lines = [
    'Total time    ' + formatTime(s.time),
    'Steps counted ' + s.steps,
    'Shards        ' + s.totalShards + ' / 9',
    'Final score   ' + s.score,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.x + VIEW.w / 2 - 90, VIEW.y + 180 + i * 32));
  ctx.textAlign = 'center'; ctx.fillStyle = '#7fe7dc'; ctx.font = '700 18px Georgia, serif';
  ctx.fillText('Press Enter for a new seed and a new maze', VIEW.x + VIEW.w / 2, VIEW.y + 332);
}
