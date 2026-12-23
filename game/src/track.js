// Sunset Coast circuit: a designed closed loop — harbour straight, lighthouse
// sweeper, palm esses, cliff climb, tunnel of bougainvillea, beachfront finish.
export const SEG_LEN = 200;
export const ROAD_W = 2100;
export const RUMBLE = 3;

const LENGTH = { NONE: 0, SHORT: 25, MEDIUM: 50, LONG: 90 };
const CURVE = { NONE: 0, EASY: 2, MEDIUM: 4, HARD: 6 };
const HILL = { NONE: 0, LOW: 20, MEDIUM: 40, HIGH: 60 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}
function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
    sprites: [], boxes: [], fog: 0, clip: 0, looped: false,
  });
}
function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments), endY = startY + y * SEG_LEN, total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(segments, curve * (n / enter), startY + (endY - startY) * (n / total));
  for (let n = 0; n < hold; n++)
    addSegment(segments, curve, startY + (endY - startY) * ((enter + n) / total));
  for (let n = 0; n < leave; n++)
    addSegment(segments, curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
}
function addStraight(segments, n = LENGTH.MEDIUM) { addRoad(segments, n, n, n, CURVE.NONE, HILL.NONE); }
function addCurve(segments, n, curve, hill) { addRoad(segments, n, n, n, curve, hill); }
function addHill(segments, n, hill) { addRoad(segments, n, n, n, CURVE.NONE, hill); }
function addSCurves(segments) {
  addRoad(segments, LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.EASY, HILL.NONE);
  addRoad(segments, LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, CURVE.MEDIUM, HILL.MEDIUM);
  addRoad(segments, LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, CURVE.EASY, -HILL.LOW);
  addRoad(segments, LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.MEDIUM, HILL.MEDIUM);
  addRoad(segments, LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.EASY, -HILL.MEDIUM);
}

const SCENERY = [
  { kind: 'palm', w: 0.55, solid: true }, { kind: 'palm', w: 0.55, solid: true },
  { kind: 'lamp', w: 0.3, solid: true }, { kind: 'sign', w: 0.7, solid: true },
  { kind: 'rock', w: 0.8, solid: true }, { kind: 'bush', w: 0.6, solid: false },
  { kind: 'flower', w: 0.5, solid: false }, { kind: 'umbrella', w: 0.7, solid: true },
];

export function buildTrack() {
  const segments = [];
  addStraight(segments, LENGTH.SHORT);                    // harbour straight + grid
  addCurve(segments, LENGTH.MEDIUM, CURVE.EASY, HILL.LOW);
  addCurve(segments, LENGTH.LONG, CURVE.MEDIUM, HILL.MEDIUM);   // lighthouse sweeper
  addStraight(segments, LENGTH.SHORT);
  addSCurves(segments);                                   // palm esses
  addCurve(segments, LENGTH.MEDIUM, -CURVE.HARD, HILL.HIGH);    // cliff climb
  addHill(segments, LENGTH.MEDIUM, -HILL.HIGH);
  addCurve(segments, LENGTH.LONG, -CURVE.EASY, HILL.NONE);
  addCurve(segments, LENGTH.MEDIUM, CURVE.HARD, -HILL.MEDIUM);  // bougainvillea bend
  addStraight(segments, LENGTH.MEDIUM);
  addCurve(segments, LENGTH.MEDIUM, -CURVE.MEDIUM, HILL.LOW);
  addHill(segments, LENGTH.SHORT, HILL.MEDIUM);
  addCurve(segments, LENGTH.MEDIUM, CURVE.EASY, -HILL.LOW);     // beachfront run home

  // Flatten the join so the loop is seamless.
  const totalY = lastY(segments);
  const flat = Math.min(segments.length, 60);
  for (let i = 0; i < flat; i++) {
    const seg = segments[segments.length - flat + i];
    const t = (i + 1) / flat;
    seg.p2.world.y -= totalY * t;
    if (i + 1 < flat) segments[segments.length - flat + i + 1].p1.world.y = seg.p2.world.y;
  }
  segments[0].p1.world.y = 0;

  // Scenery, item box rows and the start gantry.
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let n = 12; n < segments.length; n += 2) {
    const seg = segments[n];
    if (rand() < 0.82) {
      const s = SCENERY[Math.floor(rand() * SCENERY.length)];
      seg.sprites.push({ ...s, x: (rand() < 0.5 ? -1 : 1) * (1.7 + rand() * 2.6) });
    }
    if (rand() < 0.4) {
      const s = SCENERY[Math.floor(rand() * SCENERY.length)];
      seg.sprites.push({ ...s, x: (rand() < 0.5 ? -1 : 1) * (3.4 + rand() * 3.5) });
    }
  }
  const boxRows = [0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9];
  for (const f of boxRows) {
    const seg = segments[Math.floor(segments.length * f)];
    for (const x of [-0.55, 0, 0.55]) seg.boxes.push({ x, taken: false, respawn: 0 });
  }
  segments[9].sprites.push({ kind: 'gantry', x: 0, w: 3.4, solid: false });
  segments[4].color = 2; // start/finish checker band
  segments[5].color = 2;
  return { segments, length: segments.length * SEG_LEN };
}
