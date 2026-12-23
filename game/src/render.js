// All drawing for Sunset Coast Kart GP: sunset sky, pseudo-3D road,
// hand-drawn karts, scenery sprites, HUD, title and results screens.
import { W, H, MAX_SPEED, CAM_H, CAM_DEPTH, PLAYER_Z, TOTAL_LAPS, DRAW_DIST, FOG_DENSITY, segmentAt, wrapZ } from './main.js';
import { SEG_LEN, ROAD_W } from './track.js';

const COLORS = [
  { road: '#4a4a58', grass: '#2e9e6b', rumble: '#f4f1de', lane: '#ffd166' },
  { road: '#43434f', grass: '#27875c', rumble: '#e63946', lane: '#ffd166' },
  { road: '#f4f1de', grass: '#2e9e6b', rumble: '#22223b', lane: '#22223b' },
];

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,8,40,0.55)'; ctx.fillText(str, x + 3, y + 3);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function drawSky(ctx, state, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#2b1055'); g.addColorStop(0.42, '#7597de');
  g.addColorStop(0.68, '#ff8c69'); g.addColorStop(1, '#ffd29d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun with glow, low over the sea.
  const sunX = W * 0.72 - (state.skyX % 40), sunY = H * 0.44;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)'); glow.addColorStop(0.25, 'rgba(255,150,90,0.55)');
  glow.addColorStop(1, 'rgba(255,120,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, 6.29); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,190,170,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 340 - state.skyX * 2.2) % (W + 360) + W + 360) % (W + 360) - 180;
    const cy = 52 + (i % 3) * 46;
    for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.7, r * 0.55, 0, 0, 6.29); ctx.fill();
    }
  }
  // Sea band + distant headland.
  ctx.fillStyle = '#2a6f97'; ctx.fillRect(0, H * 0.5, W, H * 0.14);
  ctx.fillStyle = 'rgba(255,210,150,0.5)';
  for (let i = 0; i < 26; i++) {
    const y = H * 0.515 + (i % 6) * 13, x = ((i * 173 - state.skyX * 4) % W + W) % W;
    ctx.fillRect(x, y, 42 + (i % 4) * 16, 3);
  }
  ctx.fillStyle = '#4a2c6d';
  ctx.beginPath(); ctx.moveTo(0, H * 0.52);
  for (let x = 0; x <= W; x += 80) {
    const h = 34 + 46 * Math.abs(Math.sin((x + state.hillX * 3) * 0.004)) + 18 * Math.sin((x + state.hillX) * 0.011);
    ctx.lineTo(x, H * 0.52 - h);
  }
  ctx.lineTo(W, H * 0.52); ctx.closePath(); ctx.fill();
  // Lighthouse on the headland.
  const lx = ((W * 0.16 - state.hillX * 3) % (W + 300) + W + 300) % (W + 300) - 150;
  const ly = H * 0.52 - 66;
  ctx.fillStyle = '#f4f1de'; ctx.fillRect(lx - 9, ly, 18, 66);
  ctx.fillStyle = '#e63946'; ctx.fillRect(lx - 9, ly + 14, 18, 12); ctx.fillRect(lx - 9, ly + 38, 18, 12);
  ctx.fillStyle = '#22223b'; ctx.fillRect(lx - 12, ly - 12, 24, 12);
  const beam = 0.35 + 0.3 * Math.sin(now * 1.6);
  ctx.fillStyle = `rgba(255,240,180,${beam})`;
  ctx.beginPath(); ctx.moveTo(lx, ly - 6); ctx.lineTo(lx + 190, ly - 34); ctx.lineTo(lx + 190, ly + 22); ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
}

export function drawRoad(ctx, state, now) {
  const base = segmentAt(state.position);
  const basePct = (state.position % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(state.position + PLAYER_Z);
  const playerPct = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H, x = 0, dx = -(base.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = state.segments[(base.index + n) % state.segments.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2) * 0.55);
    seg.clip = maxY;
    const camZ = state.position - (seg.looped ? state.trackLength : 0);
    project(seg.p1, state.playerX * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, state.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    const c = COLORS[seg.color];
    const x1 = seg.p1.screen.x, y1 = seg.p1.screen.y, w1 = seg.p1.screen.w;
    const x2 = seg.p2.screen.x, y2 = seg.p2.screen.y, w2 = seg.p2.screen.w;
    const r1 = w1 / 7, r2 = w2 / 7, l1 = w1 / 36, l2 = w2 / 36;
    ctx.fillStyle = c.grass; ctx.fillRect(0, y2, W, y1 - y2);
    // Sandy shoulder outside the rumble strips.
    poly(ctx, x1 - w1 - r1 * 2.4, y1, x1 + w1 + r1 * 2.4, y1, x2 + w2 + r2 * 2.4, y2, x2 - w2 - r2 * 2.4, y2, '#e9c46a');
    poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, c.rumble);
    poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, c.rumble);
    poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, c.road);
    if (seg.color !== 2) {
      for (const laneX of [-0.34, 0.34]) {
        poly(ctx, x1 + w1 * laneX - l1, y1, x1 + w1 * laneX + l1, y1,
                  x2 + w2 * laneX + l2, y2, x2 + w2 * laneX - l2, y2, c.lane);
      }
    } else {
      // Checker band.
      for (let i = 0; i < 8; i++) {
        const fx1 = x1 - w1 + (2 * w1 * i) / 8, fx2 = x2 - w2 + (2 * w2 * i) / 8;
        poly(ctx, fx1, y1, fx1 + w1 / 4, y1, fx2 + w2 / 4, y2, fx2, y2, i % 2 ? '#22223b' : '#f4f1de');
      }
    }
    if (seg.fog < 0.98) {
      ctx.fillStyle = `rgba(255,170,130,${(1 - seg.fog) * 0.85})`;
      ctx.fillRect(0, y2, W, y1 - y2);
    }
    maxY = y1;
    drawn.push(seg);
  }

  // Sprites, boxes, bananas, rockets and rivals, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const s of seg.sprites) drawSprite(ctx, seg, s, now);
    for (const b of seg.boxes) if (!b.taken) drawItemBox(ctx, seg, b, now);
  }
  const entities = [];
  for (const r of state.rivals) entities.push({ kind: 'rival', dist: r.dist, x: r.x, r });
  for (const b of state.bananas) entities.push({ kind: 'banana', dist: b.dist, x: b.x });
  for (const r of state.rockets) entities.push({ kind: 'rocket', dist: r.dist, x: r.x });
  entities.sort((a, b) => b.dist - a.dist);
  for (const e of entities) drawEntity(ctx, state, e, now);

  // Drift smoke / dust behind the player.
  for (const p of state.particles) {
    const a = Math.max(0, p.life);
    ctx.fillStyle = p.kind === 'smoke' ? `rgba(240,240,250,${a * 0.55})` : `rgba(233,196,106,${a * 0.6})`;
    const px = W / 2 + (p.x - state.playerX) * 300 + (Math.random() - 0.5) * 90;
    const py = H - 92 + (0.7 - p.life) * 60;
    ctx.beginPath(); ctx.arc(px, py, 16 + (0.7 - p.life) * 46, 0, 6.29); ctx.fill();
  }

  drawPlayerKart(ctx, state, now);
  if (state.boostT > 0 || state.starT > 0) drawSpeedLines(ctx, state);
}

function spriteXY(seg, spriteX) {
  const scale = seg.p1.screen.scale;
  return {
    x: seg.p1.screen.x + scale * spriteX * ROAD_W * W / 2,
    y: seg.p1.screen.y, scale,
  };
}

function drawSprite(ctx, seg, s, now) {
  if (s.kind === 'gantry') return drawGantry(ctx, seg);
  const { x, y, scale } = spriteXY(seg, s.x);
  const size = Math.min(380, scale * 720000 * s.w);
  if (size < 3 || y > seg.clip + size) return;
  ctx.save(); ctx.translate(x, y);
  if (s.kind === 'palm') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = Math.max(2, size * 0.07);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.12, -size * 0.6, size * 0.3, -size * 1.05); ctx.stroke();
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = Math.max(2, size * 0.055); ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = -0.4 - i * 0.42 + Math.sin(now * 1.3 + i) * 0.04;
      ctx.beginPath(); ctx.moveTo(size * 0.3, -size * 1.05);
      ctx.quadraticCurveTo(size * 0.3 + Math.cos(a) * size * 0.55, -size * 1.05 + Math.sin(a) * size * 0.4 - size * 0.22,
                           size * 0.3 + Math.cos(a) * size * 0.85, -size * 1.05 + Math.sin(a) * size * 0.55 + size * 0.12);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(size * 0.26, -size * 0.98, size * 0.07, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.38, -size * 0.95, size * 0.06, 0, 6.29); ctx.fill();
  } else if (s.kind === 'lamp') {
    ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -size * 1.5); ctx.lineTo(size * 0.34 * Math.sign(-s.x || 1), -size * 1.5); ctx.stroke();
    const lx = size * 0.34 * Math.sign(-s.x || 1);
    const glow = ctx.createRadialGradient(lx, -size * 1.48, 1, lx, -size * 1.48, size * 0.5);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow; ctx.fillRect(lx - size * 0.5, -size * 2, size, size);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(lx, -size * 1.48, size * 0.09, 0, 6.29); ctx.fill();
  } else if (s.kind === 'sign') {
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(-size * 0.04, -size * 0.95, size * 0.08, size * 0.95);
    ctx.fillStyle = '#e63946'; roundRect(ctx, -size * 0.52, -size * 1.45, size * 1.04, size * 0.55, size * 0.08); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(6, size * 0.3)}px "Trebuchet MS",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.x < 0 ? '▶▶' : '◀◀', 0, -size * 1.17);
  } else if (s.kind === 'rock') {
    ctx.fillStyle = '#8d7d8f';
    ctx.beginPath(); ctx.moveTo(-size * 0.6, 0); ctx.lineTo(-size * 0.35, -size * 0.62);
    ctx.lineTo(size * 0.1, -size * 0.85); ctx.lineTo(size * 0.58, -size * 0.4); ctx.lineTo(size * 0.62, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(-size * 0.35, -size * 0.62); ctx.lineTo(size * 0.1, -size * 0.85);
    ctx.lineTo(size * 0.2, -size * 0.3); ctx.lineTo(-size * 0.1, -size * 0.25); ctx.closePath(); ctx.fill();
  } else if (s.kind === 'umbrella') {
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.12, -size * 0.95); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1de' : '#ff5964';
      ctx.beginPath(); ctx.moveTo(size * 0.12, -size * 1.25);
      ctx.arc(size * 0.12, -size * 0.92, size * 0.72, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
  } else { // bush / flower
    ctx.fillStyle = '#177245';
    for (const [ox, oy, r] of [[-0.3, -0.25, 0.34], [0.05, -0.42, 0.42], [0.38, -0.24, 0.32]]) {
      ctx.beginPath(); ctx.arc(ox * size, oy * size, r * size, 0, 6.29); ctx.fill();
    }
    if (s.kind === 'flower') {
      const cols = ['#ff4d6d', '#ffd166', '#f15bb5', '#ffffff'];
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.arc((Math.sin(i * 7.3) * 0.42) * size, (-0.25 - (i % 3) * 0.16) * size, size * 0.055, 0, 6.29); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawGantry(ctx, seg) {
  const w = seg.p1.screen.w, x = seg.p1.screen.x, y = seg.p1.screen.y;
  const h = w * 0.5;
  if (w < 24) return;
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(x - w * 1.18, y - h, w * 0.07, h); ctx.fillRect(x + w * 1.11, y - h, w * 0.07, h);
  ctx.fillStyle = '#e63946'; roundRect(ctx, x - w * 1.22, y - h - w * 0.2, w * 2.44, w * 0.24, w * 0.04); ctx.fill();
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#22223b' : '#f4f1de';
    ctx.fillRect(x - w * 1.22 + i * w * 0.1525, y - h - w * 0.2, w * 0.1525, w * 0.06);
  }
  if (w > 90) text(ctx, 'SUNSET COAST GP', x, y - h - w * 0.055, Math.min(34, w * 0.13), '#ffffff', 'center');
}

function drawItemBox(ctx, seg, b, now) {
  const { x, y, scale } = spriteXY(seg, b.x);
  const size = scale * 175000;
  if (size < 4) return;
  const bob = Math.sin(now * 3.2 + seg.index) * size * 0.12;
  const cy = y - size * 0.85 + bob, spin = Math.sin(now * 2.4 + seg.index) * 0.22;
  ctx.save(); ctx.translate(x, cy); ctx.rotate(spin);
  const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(120,240,255,0.92)'); g.addColorStop(0.5, 'rgba(80,160,255,0.75)');
  g.addColorStop(1, 'rgba(200,120,255,0.9)');
  ctx.fillStyle = g; roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.5, size * 0.05); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${size * 0.68}px "Trebuchet MS",sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

function entityScreen(state, dist, ex) {
  const rel = dist - (state.totalDist + PLAYER_Z);
  if (rel < -900 || rel > SEG_LEN * DRAW_DIST) return null;
  const seg = segmentAt(wrapZ(dist));
  const pct = ((wrapZ(dist)) % SEG_LEN) / SEG_LEN;
  const scale = CAM_DEPTH / Math.max(60, rel + PLAYER_Z);
  const roadX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct;
  const roadY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
  const roadW = seg.p1.screen.w + (seg.p2.screen.w - seg.p1.screen.w) * pct;
  return { x: roadX + ex * roadW, y: roadY, scale, rel };
}

function drawEntity(ctx, state, e, now) {
  const p = entityScreen(state, e.dist, e.x);
  if (!p) return;
  if (e.kind === 'rival') {
    const size = p.scale * 300000;
    if (size < 5) return;
    drawKart(ctx, p.x, p.y, size, e.r.color, e.r.dark, e.r.spinT > 0 ? now * 14 : 0, e.r.name, size > 46);
  } else if (e.kind === 'banana') {
    const size = p.scale * 75000; if (size < 3) return;
    ctx.save(); ctx.translate(p.x, p.y - size * 0.3); ctx.rotate(-0.5);
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = size * 0.34; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.62, 0.4, 2.5); ctx.stroke();
    ctx.strokeStyle = '#b08900'; ctx.lineWidth = size * 0.1;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.62, 0.4, 2.5); ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'rocket') {
    const size = p.scale * 150000; if (size < 4) return;
    ctx.save(); ctx.translate(p.x, p.y - size * 0.55);
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.22, size * 0.5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f4f1de'; ctx.fillRect(-size * 0.22, size * 0.08, size * 0.44, size * 0.2);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.moveTo(-size * 0.16, size * 0.5); ctx.lineTo(0, size * (0.95 + Math.random() * 0.3));
    ctx.lineTo(size * 0.16, size * 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// A chunky cartoon kart seen from behind: fat tyres, wing, driver helmet.
export function drawKart(ctx, x, y, size, color, dark, spin = 0, name = '', label = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  const s = size / 100;
  ctx.fillStyle = 'rgba(20,10,30,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2 * s, 52 * s, 10 * s, 0, 0, 6.29); ctx.fill();
  // rear tyres
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1c1c26'; roundRect(ctx, side * 46 * s - 13 * s, -34 * s, 26 * s, 36 * s, 8 * s); ctx.fill();
    ctx.fillStyle = '#3a3a4a'; roundRect(ctx, side * 46 * s - 8 * s, -30 * s, 16 * s, 28 * s, 6 * s); ctx.fill();
    ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(side * 46 * s, -16 * s, 6.5 * s, 0, 6.29); ctx.fill();
  }
  // body
  const g = ctx.createLinearGradient(0, -58 * s, 0, 0);
  g.addColorStop(0, color); g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-44 * s, -4 * s); ctx.quadraticCurveTo(-48 * s, -34 * s, -30 * s, -42 * s);
  ctx.lineTo(30 * s, -42 * s); ctx.quadraticCurveTo(48 * s, -34 * s, 44 * s, -4 * s);
  ctx.quadraticCurveTo(0, 6 * s, -44 * s, -4 * s); ctx.fill();
  // seat + driver suit
  ctx.fillStyle = '#2b2d42'; roundRect(ctx, -21 * s, -62 * s, 42 * s, 34 * s, 10 * s); ctx.fill();
  ctx.fillStyle = dark; roundRect(ctx, -16 * s, -58 * s, 32 * s, 26 * s, 9 * s); ctx.fill();
  // arms to wheel
  ctx.strokeStyle = dark; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14 * s, -50 * s); ctx.lineTo(-24 * s, -36 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14 * s, -50 * s); ctx.lineTo(24 * s, -36 * s); ctx.stroke();
  // helmet
  const hg = ctx.createLinearGradient(0, -92 * s, 0, -56 * s);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.35, color); hg.addColorStop(1, dark);
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -72 * s, 21 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-7 * s, -82 * s, 7 * s, 4.5 * s, -0.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22223b'; roundRect(ctx, -21 * s, -76 * s, 42 * s, 7 * s, 3.5 * s); ctx.fill();
  // rear wing
  ctx.fillStyle = dark; roundRect(ctx, -34 * s, -60 * s, 68 * s, 8 * s, 4 * s); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `900 ${Math.max(5, 8 * s)}px "Trebuchet MS",sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (s > 0.55) ctx.fillText('★', 0, -55.5 * s);
  // exhausts
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#9aa3b2'; ctx.beginPath(); ctx.arc(side * 15 * s, -8 * s, 5.5 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#33333f'; ctx.beginPath(); ctx.arc(side * 15 * s, -8 * s, 3 * s, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  if (label && name) {
    ctx.font = '900 15px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(name).width + 18;
    ctx.fillStyle = 'rgba(20,10,45,0.72)'; roundRect(ctx, x - w / 2, y - size - 30, w, 22, 11); ctx.fill();
    text(ctx, name, x, y - size - 18, 14, '#ffffff', 'center');
  }
}

function drawPlayerKart(ctx, state, now) {
  const bounce = Math.abs(state.speed) / MAX_SPEED * Math.sin(now * 26) * 2.2;
  const x = W / 2 + state.drift * 26;
  const y = H - 34 + bounce;
  const size = 265;
  if (state.boostT > 0 || state.starT > 0) {
    for (const side of [-1, 1]) {
      const fx = x + side * 40, fy = y - 18;
      const len = 66 + Math.random() * 55;
      const g = ctx.createLinearGradient(fx, fy, fx, fy + len);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ff8500'); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx - 13, fy); ctx.lineTo(fx + 13, fy); ctx.lineTo(fx, fy + len);
      ctx.closePath(); ctx.fill();
    }
  }
  const spin = state.spinT > 0 ? (1.1 - state.spinT) * 11 : state.drift * 0.16;
  drawKart(ctx, x, y, size, '#ff5964', '#b81f35', spin);
  if (state.shieldT > 0) {
    ctx.strokeStyle = 'rgba(110,230,255,0.9)'; ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(110,230,255,0.14)';
    ctx.beginPath(); ctx.ellipse(x, y - 105, 150, 122, 0, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  if (state.starT > 0) {
    ctx.fillStyle = 'rgba(255,214,64,0.9)';
    for (let i = 0; i < 8; i++) {
      const a = now * 5 + i * 0.785;
      const sx = x + Math.cos(a) * 145, sy = y - 105 + Math.sin(a) * 112;
      ctx.beginPath(); ctx.arc(sx, sy, 6 + Math.sin(now * 9 + i) * 2.5, 0, 6.29); ctx.fill();
    }
  }
}

function drawSpeedLines(ctx, state) {
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283 + Math.random() * 0.12;
    const r1 = 330 + Math.random() * 160, r2 = r1 + 60 + Math.random() * 90;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * r1 * 1.5, H / 2 + Math.sin(a) * r1 * 0.72);
    ctx.lineTo(W / 2 + Math.cos(a) * r2 * 1.5, H / 2 + Math.sin(a) * r2 * 0.72);
    ctx.stroke();
  }
}

function fmtTime(t) {
  if (!t) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}
const PLACE_WORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const ITEM_ICON = { rocket: '🚀', boost: '🔥', shield: '🛡', star: '⭐', banana: '🍌' };

export function drawHud(ctx, state) {
  // Top-left: lap + times.
  ctx.fillStyle = 'rgba(22,10,48,0.66)'; roundRect(ctx, 22, 20, 252, 104, 16); ctx.fill();
  text(ctx, 'LAP ' + Math.min(state.lap, TOTAL_LAPS) + ' / ' + TOTAL_LAPS, 42, 48, 34, '#ffd166');
  text(ctx, 'TIME  ' + fmtTime(state.raceTime), 42, 84, 20, '#ffffff');
  text(ctx, 'BEST  ' + fmtTime(state.bestLap), 42, 108, 17, '#a8dadc');
  // Top-right: place.
  ctx.fillStyle = 'rgba(22,10,48,0.66)'; roundRect(ctx, W - 196, 20, 174, 104, 16); ctx.fill();
  text(ctx, PLACE_WORD[state.place - 1], W - 109, 62, 52, state.place === 1 ? '#ffd60a' : '#ffffff', 'center');
  text(ctx, 'of 8 racers', W - 109, 102, 16, '#cdb4db', 'center');
  // Item slot.
  const pop = 1 + state.itemT * 0.7;
  ctx.save(); ctx.translate(W - 109, 178); ctx.scale(pop, pop);
  ctx.fillStyle = state.item ? 'rgba(40,90,160,0.85)' : 'rgba(22,10,48,0.55)';
  roundRect(ctx, -42, -42, 84, 84, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  if (state.item) {
    ctx.font = '46px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEM_ICON[state.item], 0, 2);
  } else text(ctx, '?', 0, 2, 40, 'rgba(255,255,255,0.5)', 'center');
  ctx.restore();
  if (state.item) text(ctx, 'SPACE', W - 109, 238, 15, '#ffffff', 'center');
  // Speedometer bottom-right.
  const kmh = Math.round(Math.abs(state.speed) / MAX_SPEED * 168);
  ctx.fillStyle = 'rgba(22,10,48,0.66)'; roundRect(ctx, W - 232, H - 116, 210, 92, 16); ctx.fill();
  text(ctx, String(kmh), W - 160, H - 68, 54, '#ffffff', 'center');
  text(ctx, 'km/h', W - 84, H - 52, 19, '#ffd166', 'center');
  const frac = Math.min(1, Math.abs(state.speed) / (MAX_SPEED * 1.32));
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; roundRect(ctx, W - 212, H - 40, 170, 10, 5); ctx.fill();
  ctx.fillStyle = state.boostT > 0 ? '#ff8500' : '#38e1c6';
  roundRect(ctx, W - 212, H - 40, 170 * frac, 10, 5); ctx.fill();
  // Drift charge meter.
  if (state.driftCharge > 0.05) {
    text(ctx, 'DRIFT', 42, H - 66, 16, '#ffffff');
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; roundRect(ctx, 42, H - 50, 190, 13, 6); ctx.fill();
    ctx.fillStyle = state.driftCharge > 1.05 ? '#ff5964' : '#ffd60a';
    roundRect(ctx, 42, H - 50, 190 * Math.min(1, state.driftCharge / 1.3), 13, 6); ctx.fill();
  }
  // Minimap: loop outline with racer dots.
  drawMinimap(ctx, state);
  if (state.messageT > 0) {
    const a = Math.min(1, state.messageT * 2.4);
    ctx.save(); ctx.globalAlpha = a;
    text(ctx, state.message, W / 2, 118, 44, '#ffd60a', 'center');
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const cx = 112, cy = H - 168, rx = 74, ry = 52;
  ctx.fillStyle = 'rgba(22,10,48,0.55)'; roundRect(ctx, 22, H - 244, 180, 152, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -0.25, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx + rx * 0.94, cy + ry * 0.34); ctx.lineTo(cx + rx * 1.12, cy + ry * 0.12); ctx.stroke();
  const dot = (dist, color, r) => {
    const f = ((dist % state.trackLength) + state.trackLength) % state.trackLength / state.trackLength;
    const a = -0.25 + f * 6.283;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  };
  for (const r of state.rivals) dot(r.dist, r.color, 5);
  dot(state.totalDist + PLAYER_Z, '#ffffff', 7);
}

export function drawCountdown(ctx, state, label) {
  const n = label || (state.countdown > 0.6 ? String(Math.ceil(state.countdown - 0.6)) : 'GO!');
  ctx.save();
  ctx.fillStyle = 'rgba(22,10,48,0.35)'; ctx.fillRect(0, 0, W, H);
  const scale = label ? 1 : 1 + (state.countdown % 1) * 0.35;
  ctx.translate(W / 2, H * 0.36); ctx.scale(scale, scale);
  text(ctx, n, 0, 0, label ? 72 : 150, n === 'GO!' ? '#80ed99' : '#ffd60a', 'center');
  ctx.restore();
  if (!label) text(ctx, 'Arrows / WASD drive · Shift drift · Space item', W / 2, H * 0.36 + 118, 24, '#ffffff', 'center');
}

export function drawTitle(ctx, state, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(20,6,44,0.42)'); g.addColorStop(0.55, 'rgba(20,6,44,0.05)');
  g.addColorStop(1, 'rgba(20,6,44,0.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  text(ctx, 'SUNSET COAST', W / 2, 108, 92, '#ffd60a', 'center');
  text(ctx, 'KART GP', W / 2, 196, 92, '#ff5964', 'center');
  text(ctx, '3 laps · 8 racers · drift boosts · rockets, shields & stars', W / 2, 258, 25, '#ffffff', 'center');
  const pulse = 1 + Math.sin(now * 4) * 0.035;
  ctx.save(); ctx.translate(W / 2, 612); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946'; roundRect(ctx, -228, -36, 456, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '▶  PRESS ENTER TO RACE', 0, 2, 28, '#ffffff', 'center');
  ctx.restore();
  text(ctx, '↑↓←→ / WASD drive    SHIFT drift    SPACE use item    P pause', W / 2, 678, 20, '#e0cffc', 'center');
}

export function drawResults(ctx, state) {
  for (const c of state.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(22,10,48,0.78)'; roundRect(ctx, W / 2 - 320, 74, 640, 500, 26); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 4; ctx.stroke();
  const won = state.place === 1;
  text(ctx, won ? '🏆 YOU WIN!' : 'FINISH — ' + PLACE_WORD[state.place - 1], W / 2, 136, 56, won ? '#ffd60a' : '#ffffff', 'center');
  text(ctx, 'Your time  ' + fmtTime(state.finishedAt) + '    Best lap  ' + fmtTime(state.bestLap), W / 2, 188, 23, '#a8dadc', 'center');
  const rows = [
    { name: 'YOU', color: '#ff5964', dist: state.totalDist, finished: state.finishedAt },
    ...state.rivals.map(r => ({ name: r.name, color: r.color, dist: r.dist, finished: r.finished })),
  ].sort((a, b) => (b.finished ? 1 : 0) - (a.finished ? 1 : 0) || b.dist - a.dist);
  rows.forEach((r, i) => {
    const y = 238 + i * 38;
    if (r.name === 'YOU') { ctx.fillStyle = 'rgba(255,214,64,0.2)'; roundRect(ctx, W / 2 - 280, y - 17, 560, 34, 10); ctx.fill(); }
    text(ctx, PLACE_WORD[i], W / 2 - 248, y, 22, i === 0 ? '#ffd60a' : '#ffffff');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(W / 2 - 168, y, 10, 0, 6.29); ctx.fill();
    text(ctx, r.name, W / 2 - 142, y, 22, '#ffffff');
    text(ctx, r.finished ? fmtTime(r.finished) : 'racing…', W / 2 + 248, y, 20, '#cdb4db', 'right');
  });
  text(ctx, 'Press ENTER to race again', W / 2, 540, 22, '#ffd166', 'center');
}
