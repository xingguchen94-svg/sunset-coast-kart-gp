// Sunset Coast Kart GP — an original pseudo-3D kart racer.
// Race 7 rivals over 3 laps on a sunset coastal circuit: drift to charge a
// boost, grab item boxes for rockets, shields and stars, and cross the
// finish line first. Keyboard: arrows/WASD drive, Shift drifts, Space uses
// an item, P pauses, M mutes, Enter starts. Mouse: click to start / restart.
import { buildTrack, SEG_LEN, ROAD_W, RUMBLE } from './track.js';
import { drawSky, drawRoad, drawKart, drawHud, drawTitle, drawResults, drawCountdown } from './render.js';
import { engine, blip, fanfare } from './audio.js';

export const W = 1280, H = 720;
export const MAX_SPEED = 12500, ACCEL = MAX_SPEED / 4.2, BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6, OFFROAD_DECEL = -MAX_SPEED / 1.1, OFFROAD_LIMIT = MAX_SPEED / 3.2;
export const CENTRIFUGAL = 0.31, CAM_H = 1080, CAM_DEPTH = 0.84, PLAYER_Z = CAM_H * CAM_DEPTH;
export const TOTAL_LAPS = 3, DRAW_DIST = 110, FOG_DENSITY = 5;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

export const RIVALS = [
  { name: 'MIO',  color: '#ff4d6d', dark: '#a4133c', skill: 0.985 },
  { name: 'REX',  color: '#ffb703', dark: '#b97e06', skill: 0.972 },
  { name: 'PIP',  color: '#38e1c6', dark: '#0f8f7d', skill: 0.960 },
  { name: 'NOVA', color: '#9b5de5', dark: '#5f2ea6', skill: 0.950 },
  { name: 'JUNO', color: '#4cc9f0', dark: '#1d6f8f', skill: 0.940 },
  { name: 'SOL',  color: '#f15bb5', dark: '#9c2b72', skill: 0.928 },
  { name: 'ECHO', color: '#80ed99', dark: '#2f9e57', skill: 0.915 },
];
export const ITEMS = ['rocket', 'boost', 'shield', 'star', 'banana'];

export const state = {
  mode: 'title',            // title | countdown | race | finished | paused
  segments: [], trackLength: 0,
  position: 0,              // camera z along track
  playerX: 0, speed: 0, totalDist: 0,
  lap: 1, lapTime: 0, raceTime: 0, bestLap: 0, lastLap: 0,
  countdown: 3.6, drift: 0, driftCharge: 0, boostT: 0, starT: 0, shieldT: 0, spinT: 0,
  item: null, itemT: 0, message: '', messageT: 0, shake: 0,
  rivals: [], bananas: [], rockets: [], particles: [], confetti: [],
  muted: false, finishedAt: 0, place: 8, skyX: 0, hillX: 0,
};

const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' && (state.mode === 'title' || state.mode === 'finished')) startRace();
  if (e.code === 'KeyP' && (state.mode === 'race' || state.mode === 'paused'))
    state.mode = state.mode === 'race' ? 'paused' : 'race';
  if (e.code === 'KeyM') state.muted = !state.muted;
  if (e.code === 'Space' && state.mode === 'race') useItem();
});
addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('pointerdown', () => {
  if (state.mode === 'title' || state.mode === 'finished') startRace();
  else if (state.mode === 'race') useItem();
});

export function segmentAt(z) {
  const n = state.segments.length;
  return state.segments[Math.floor(z / SEG_LEN) % n];
}
export function wrapZ(z) {
  const L = state.trackLength;
  return ((z % L) + L) % L;
}
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}
export function say(text, secs = 1.6) { state.message = text; state.messageT = secs; }

export function resetWorld() {
  const t = buildTrack();
  state.segments = t.segments; state.trackLength = t.length;
  state.position = 0; state.playerX = 0.35; state.speed = 0; state.totalDist = 0;
  state.lap = 1; state.lapTime = 0; state.raceTime = 0; state.bestLap = 0; state.lastLap = 0;
  state.drift = 0; state.driftCharge = 0; state.boostT = 0; state.starT = 0;
  state.shieldT = 0; state.spinT = 0; state.item = null; state.shake = 0;
  state.bananas = []; state.rockets = []; state.particles = []; state.confetti = [];
  // Starting grid: two columns ahead of the player, staggered.
  state.rivals = RIVALS.map((r, i) => ({
    ...r, dist: 2800 + Math.floor(i / 2) * 1700, x: (i % 2 === 0 ? -0.45 : 0.45),
    speed: 0, wobble: Math.random() * 6.28, finished: 0, spinT: 0, lane: (i % 2 === 0 ? -0.45 : 0.45),
  }));
  updatePlace();
}

export function startRace() {
  resetWorld();
  state.mode = 'countdown'; state.countdown = 3.6;
  blip(440, 0.12, state.muted);
}

export function updatePlace() {
  let place = 1;
  for (const r of state.rivals) if (r.dist > state.totalDist + PLAYER_Z) place++;
  state.place = place;
}

function giveItem() {
  // Better items when trailing, classic kart rubber-banding.
  const pool = state.place >= 6 ? ['star', 'rocket', 'boost', 'rocket']
             : state.place >= 3 ? ['rocket', 'boost', 'shield', 'banana']
             : ['banana', 'shield', 'boost'];
  state.item = pool[Math.floor(Math.random() * pool.length)];
  state.itemT = 0.45;
  say('ITEM: ' + state.item.toUpperCase() + '  —  SPACE!', 1.4);
  blip(880, 0.09, state.muted); blip(1320, 0.12, state.muted);
}

export function useItem() {
  if (!state.item) return;
  const item = state.item; state.item = null;
  if (item === 'boost') { state.boostT = 1.5; say('BOOST!', 0.9); }
  if (item === 'star') { state.starT = 5; state.boostT = Math.max(state.boostT, 2.5); say('STAR POWER!', 1.2); }
  if (item === 'shield') { state.shieldT = 8; say('SHIELD UP!', 1.1); }
  if (item === 'banana') {
    state.bananas.push({ dist: state.totalDist - 500, x: state.playerX });
    say('BANANA DROPPED!', 1.1);
  }
  if (item === 'rocket') {
    state.rockets.push({ dist: state.totalDist + PLAYER_Z + 600, x: state.playerX, life: 4 });
    say('ROCKET AWAY!', 1.1);
  }
  blip(660, 0.1, state.muted);
}

function spinOut(who) {
  if (who === 'player') {
    if (state.shieldT > 0) { state.shieldT = 0; say('SHIELD SAVED YOU!', 1.2); return; }
    if (state.starT > 0) return;
    state.spinT = 1.1; state.shake = 14; say('SPIN OUT!', 1.2); blip(160, 0.35, state.muted);
  }
}

function updatePlayer(dt) {
  const seg = segmentAt(state.position + PLAYER_Z);
  const speedPct = state.speed / MAX_SPEED;
  const dx = dt * 1.12 * speedPct;
  const startPos = state.position;
  const boosting = state.boostT > 0 || state.starT > 0;
  const topSpeed = boosting ? MAX_SPEED * 1.32 : MAX_SPEED;

  if (state.spinT > 0) {
    state.spinT -= dt;
    state.speed = Math.max(0, state.speed - MAX_SPEED * dt * 1.4);
  } else {
    const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
    const up = keys.ArrowUp || keys.KeyW, down = keys.ArrowDown || keys.KeyS;
    const drifting = (keys.ShiftLeft || keys.ShiftRight) && (left || right) && speedPct > 0.35;
    if (left) state.playerX -= dx * (drifting ? 1.35 : 1);
    if (right) state.playerX += dx * (drifting ? 1.35 : 1);
    state.drift += (((left ? -1 : 0) + (right ? 1 : 0)) * (drifting ? 1 : 0.35) - state.drift) * Math.min(1, dt * 9);
    if (drifting) {
      state.driftCharge = Math.min(1.6, state.driftCharge + dt);
      spawnSmoke();
    } else if (state.driftCharge > 0.45) {
      state.boostT = Math.max(state.boostT, state.driftCharge > 1.05 ? 1.5 : 0.8);
      say(state.driftCharge > 1.05 ? 'SUPER DRIFT BOOST!' : 'DRIFT BOOST!', 1.0);
      state.driftCharge = 0; blip(990, 0.14, state.muted);
    } else state.driftCharge = 0;

    if (up) state.speed += ACCEL * dt * (boosting ? 1.7 : 1);
    else if (down) state.speed += BRAKE * dt;
    else state.speed += DECEL * dt;
    if (boosting) state.speed += MAX_SPEED * 0.55 * dt;
  }
  state.playerX -= dx * speedPct * seg.curve * CENTRIFUGAL;

  // Off-road: rumble strips and sand slow you down.
  if (state.playerX < -1 || state.playerX > 1) {
    if (state.speed > OFFROAD_LIMIT) state.speed += OFFROAD_DECEL * dt;
    state.shake = Math.max(state.shake, speedPct > 0.4 ? 5 : 0);
    if (speedPct > 0.5 && Math.random() < 0.5) spawnDust();
  }
  // Roadside sprites are solid.
  for (const s of seg.sprites) {
    if (s.solid && overlap(state.playerX, 0.55, s.x, s.w, 0.8) && state.speed > MAX_SPEED * 0.2) {
      state.speed = MAX_SPEED * 0.2; state.shake = 10; blip(120, 0.2, state.muted);
    }
  }
  // Item boxes.
  for (const b of seg.boxes) {
    if (!b.taken && overlap(state.playerX, 0.6, b.x, 0.5)) {
      b.taken = true; b.respawn = 9; if (!state.item) giveItem();
    }
  }
  // Rival contact.
  for (const r of state.rivals) {
    const dz = r.dist - (state.totalDist + PLAYER_Z);
    if (Math.abs(dz) < 420 && overlap(state.playerX, 0.55, r.x, 0.55, 0.85)) {
      if (state.starT > 0 && r.spinT <= 0) { r.spinT = 1.6; say('STAR HIT ' + r.name + '!', 1.2); }
      else if (state.speed > r.speed) { state.speed = r.speed * 0.92; state.shake = 6; }
      state.playerX += (state.playerX < r.x ? -1 : 1) * dt * 1.6;
    }
  }
  state.speed = Math.max(0, Math.min(topSpeed, state.speed));
  state.position = wrapZ(state.position + state.speed * dt);
  state.totalDist += state.speed * dt;
  state.playerX = Math.max(-2.4, Math.min(2.4, state.playerX));
  state.skyX += seg.curve * speedPct * dt * 14;
  state.hillX += seg.curve * speedPct * dt * 30;

  // Lap crossing.
  if (state.position < startPos && state.speed > 0) {
    state.lastLap = state.lapTime;
    if (!state.bestLap || state.lapTime < state.bestLap) state.bestLap = state.lapTime;
    state.lapTime = 0; state.lap++;
    if (state.lap > TOTAL_LAPS) finishRace();
    else say(state.lap === TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + state.lap + ' / ' + TOTAL_LAPS, 1.8);
    blip(1046, 0.18, state.muted);
  }
}

function updateRivals(dt) {
  for (const r of state.rivals) {
    const seg = segmentAt(r.dist);
    let target = MAX_SPEED * r.skill;
    // Rubber-band gently so the pack stays in sight.
    const gap = r.dist - state.totalDist;
    if (gap > 26000) target *= 0.94; else if (gap < -26000) target *= 1.05;
    if (Math.abs(seg.curve) > 3.4) target *= 0.82;
    if (r.spinT > 0) { r.spinT -= dt; target = MAX_SPEED * 0.12; }
    r.speed += Math.max(-MAX_SPEED * dt, Math.min(ACCEL * dt, target - r.speed));
    r.dist += r.speed * dt;
    r.wobble += dt * 1.7;
    const laneGoal = Math.max(-0.75, Math.min(0.75, r.lane + Math.sin(r.wobble) * 0.35 - seg.curve * 0.09));
    r.x += (laneGoal - r.x) * Math.min(1, dt * 1.4);
    if (!r.finished && r.dist >= state.trackLength * TOTAL_LAPS) r.finished = state.raceTime;
    // Bananas bite rivals too.
    for (const b of state.bananas) {
      if (Math.abs(b.dist - r.dist) < 380 && overlap(r.x, 0.55, b.x, 0.4) && r.spinT <= 0) {
        r.spinT = 1.7; b.dist = -1e9; say(r.name + ' SLIPPED!', 1.3);
      }
    }
  }
  for (const rock of state.rockets) {
    rock.dist += MAX_SPEED * 1.75 * dt; rock.life -= dt;
    let best = null, bestDz = 1e9;
    for (const r of state.rivals) {
      const dz = r.dist - rock.dist;
      if (dz > -300 && dz < bestDz) { bestDz = dz; best = r; }
    }
    if (best) {
      rock.x += (best.x - rock.x) * Math.min(1, dt * 5);
      if (bestDz < 420 && overlap(rock.x, 0.4, best.x, 0.55)) {
        best.spinT = 1.9; rock.life = 0; say('ROCKET HIT ' + best.name + '!', 1.4); blip(220, 0.3, state.muted);
      }
    }
  }
  state.rockets = state.rockets.filter(r => r.life > 0);
  state.bananas = state.bananas.filter(b => state.totalDist - b.dist < state.trackLength * 0.6);
}

function spawnSmoke() {
  state.particles.push({ x: state.playerX, z: state.totalDist + PLAYER_Z - 200, life: 0.7, kind: 'smoke', vx: -state.drift * 0.6 });
}
function spawnDust() {
  state.particles.push({ x: state.playerX, z: state.totalDist + PLAYER_Z - 200, life: 0.6, kind: 'dust', vx: (Math.random() - 0.5) * 0.5 });
}
function burstConfetti() {
  const colors = ['#ff4d6d', '#ffb703', '#38e1c6', '#4cc9f0', '#f15bb5', '#80ed99'];
  for (let i = 0; i < 160; i++) state.confetti.push({
    x: Math.random() * W, y: -30 - Math.random() * 260, vy: 90 + Math.random() * 160,
    vx: (Math.random() - 0.5) * 70, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9,
    color: colors[i % colors.length], w: 7 + Math.random() * 7,
  });
}

export function finishRace() {
  state.mode = 'finished'; state.finishedAt = state.raceTime;
  updatePlace(); burstConfetti(); fanfare(state.muted);
}

function update(dt) {
  state.messageT = Math.max(0, state.messageT - dt);
  state.itemT = Math.max(0, state.itemT - dt);
  state.shake = Math.max(0, state.shake - dt * 26);
  for (const seg of state.segments) for (const b of seg.boxes)
    if (b.taken) { b.respawn -= dt; if (b.respawn <= 0) b.taken = false; }
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  for (const c of state.confetti) { c.y += c.vy * dt; c.x += c.vx * dt; c.rot += c.vr * dt; }

  if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    if (Math.ceil(state.countdown) !== before && state.countdown > 0) blip(440, 0.12, state.muted);
    if (state.countdown <= 0) { state.mode = 'race'; say('GO!', 1.0); blip(880, 0.3, state.muted); }
    return;
  }
  if (state.mode !== 'race' && state.mode !== 'finished') return;
  state.raceTime += dt; state.lapTime += dt;
  state.boostT = Math.max(0, state.boostT - dt);
  state.starT = Math.max(0, state.starT - dt);
  state.shieldT = Math.max(0, state.shieldT - dt);
  if (state.mode === 'race') updatePlayer(dt);
  else { // victory cruise
    state.speed = Math.max(MAX_SPEED * 0.45, state.speed - MAX_SPEED * 0.2 * dt);
    state.position = wrapZ(state.position + state.speed * dt);
    state.totalDist += state.speed * dt;
  }
  updateRivals(dt);
  updatePlace();
  engine(state.speed / MAX_SPEED, state.muted, state.mode === 'race');
}

function render(now) {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  drawSky(ctx, state, now);
  drawRoad(ctx, state, now);
  ctx.restore();
  if (state.mode === 'title') drawTitle(ctx, state, now);
  else {
    drawHud(ctx, state);
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    if (state.mode === 'paused') drawCountdown(ctx, state, 'PAUSED');
    if (state.mode === 'finished') drawResults(ctx, state);
  }
}

// Deterministic screenshot scenes: ?shot=title|grid|race|finish
function setupShot(name) {
  resetWorld();
  if (name === 'title') { state.mode = 'title'; state.position = wrapZ(-PLAYER_Z - 600); }
  if (name === 'grid') { state.mode = 'countdown'; state.countdown = 2.4; state.position = wrapZ(-PLAYER_Z - 600); }
  if (name === 'race') {
    state.mode = 'race'; state.lap = 2; state.raceTime = 74.3; state.lapTime = 31.2; state.bestLap = 38.6;
    state.position = state.trackLength * 0.336; state.totalDist = state.trackLength + state.position;
    state.speed = MAX_SPEED * 0.97; state.playerX = -0.25; state.drift = -0.8; state.driftCharge = 1.2;
    state.boostT = 1.2; state.item = 'rocket'; state.message = 'DRIFT BOOST!'; state.messageT = 2;
    state.rivals.forEach((r, i) => {
      r.dist = state.totalDist + [4600, 3000, 1700, 750, -2600, -5200, -8400][i];
      r.x = [-0.5, 0.45, -0.15, 0.55, 0.2, -0.55, 0.1][i]; r.speed = MAX_SPEED * 0.9;
    });
    for (let i = 0; i < 26; i++) spawnSmoke();
    state.bananas.push({ dist: state.totalDist + 2400, x: 0.62 });
    state.rockets.push({ dist: state.totalDist + 3300, x: -0.3, life: 3 });
    updatePlace();
  }
  if (name === 'finish') {
    state.mode = 'finished'; state.lap = TOTAL_LAPS; state.raceTime = 118.42; state.finishedAt = 118.42;
    state.bestLap = 37.91; state.lastLap = 38.44; state.speed = MAX_SPEED * 0.6;
    state.position = wrapZ(2600); state.totalDist = state.trackLength * TOTAL_LAPS + 2600;
    state.rivals.forEach((r, i) => {
      r.dist = state.totalDist + [0, -1800, -3600, -6100, -9200, -13100, -17800][i] - (i === 0 ? 900 : 0);
      r.x = [-0.45, 0.4, -0.1, 0.55, -0.5, 0.15, 0.45][i]; r.speed = MAX_SPEED * 0.8;
      r.finished = i < 3 ? 119.6 + i * 1.8 : 0;
    });
    burstConfetti();
    for (const c of state.confetti) c.y = Math.random() * H * 0.75;
    updatePlace();
  }
}

resetWorld();
if (SHOT) setupShot(SHOT);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
