// parts.js — everything the player can put in the yard: the six spawnable parts
// and the four one-click builds. Builds spawn exactly touching, which is fine:
// the engine's contact skin (physics.js) already has those layers in contact
// on the first step, so nothing free-falls into place.

import { VIEW } from './config.js';
import { makeBox, makeCircle, addBody } from './physics.js';

const FLOOR = VIEW.floorTop;

// ---- the yard itself ----------------------------------------------------------

// The floor slab and the two side walls. They are static bodies, invisible
// (the ground is painted by render.js); the walls keep parts inside the yard,
// between the toolbar and the right edge.
export function buildStatics(world) {
  const made = [];
  made.push(spawn(world, makeBox(640, FLOOR + 40, 1280, 80, 0, 'metal', { world, kind: 'floor', isStatic: true })));
  made.push(spawn(world, makeBox(54, 360, 108, 720, 0, 'metal', { world, kind: 'wall', isStatic: true })));
  made.push(spawn(world, makeBox(1266, 360, 28, 720, 0, 'metal', { world, kind: 'wall', isStatic: true })));
  return made;
}

function spawn(world, body, vx = 0, vy = 0, w = 0) {
  body.vx = vx; body.vy = vy; body.w = w;
  return addBody(world, body);
}

// ---- spawnable parts --------------------------------------------------------

export function spawnCrate(world, x, y) {
  return spawn(world, makeBox(x, y, 44, 44, 0, 'wood', { world, kind: 'crate' }));
}
export function spawnPlank(world, x, y) {
  return spawn(world, makeBox(x, y, 132, 18, 0, 'pine', { world, kind: 'plank' }));
}
export function spawnSteel(world, x, y) {
  return spawn(world, makeBox(x, y, 52, 34, 0, 'metal', { world, kind: 'steel' }));
}
export function spawnBall(world, x, y) {
  return spawn(world, makeCircle(x, y, 21, 'rubber', { world, kind: 'ball' }));
}
export function spawnHeavy(world, x, y) {
  return spawn(world, makeCircle(x, y, 25, 'iron', { world, kind: 'heavy' }));
}
export function spawnGlass(world, x, y) {
  return spawn(world, makeBox(x, y, 40, 40, 0, 'glass', { world, kind: 'glass' }));
}

// ---- one-click builds ---------------------------------------------------------

// Six levels: two crates side by side, a plank across each level's top, and a
// small ball resting on the very top. Level pitch is crate height + plank
// thickness (44 + 18 = 62), so every layer sits exactly on the one below.
export function buildTower(world, cx = 560) {
  const made = [];
  for (let level = 0; level < 6; level++) {
    const y = FLOOR - 22 - level * 62;
    made.push(spawn(world, makeBox(cx - 22, y, 44, 44, 0, 'wood', { world, kind: 'crate' })));
    made.push(spawn(world, makeBox(cx + 22, y, 44, 44, 0, 'wood', { world, kind: 'crate' })));
    made.push(spawn(world, makeBox(cx, FLOOR - 53 - level * 62, 132, 18, 0, 'pine', { world, kind: 'plank' })));
  }
  made.push(spawn(world, makeCircle(cx, FLOOR - 372 - 21, 21, 'rubber', { world, kind: 'ball' })));
  return made;
}

// Five rows of crates, 5-4-3-2-1, each row centred on the one below.
export function buildPyramid(world, cx = 950) {
  const made = [];
  for (let row = 0; row < 5; row++) {
    const n = 5 - row;
    const y = FLOOR - 22 - row * 44;
    for (let j = 0; j < n; j++) {
      const x = cx + (j - (n - 1) / 2) * 44;
      made.push(spawn(world, makeBox(x, y, 44, 44, 0, 'wood', { world, kind: 'crate' })));
    }
  }
  return made;
}

// Nine thin planks standing on end in a row, a ball behind the first one
// already rolling forward to knock the run over.
export function buildDomino(world, x0 = 1060) {
  const made = [];
  for (let i = 0; i < 9; i++) {
    made.push(spawn(world, makeBox(x0 + i * 17, FLOOR - 66, 18, 132, 0, 'pine', { world, kind: 'plank' })));
  }
  made.push(spawn(world, makeCircle(x0 - 34, FLOOR - 21, 21, 'rubber', { world, kind: 'ball' }, 320, 0)));
  return made;
}

// A car: two big rubber wheels, a steel plank body resting across their tops,
// a glass cab on the body — plus a static steel ramp standing nearby for it
// to launch off. The ramp is a static body, so it never moves.
export function buildCar(world, cx = 480) {
  const made = [];
  const wheelY = FLOOR - 24;
  made.push(spawn(world, makeCircle(cx, wheelY, 24, 'rubber', { world, kind: 'wheel' })));
  made.push(spawn(world, makeCircle(cx + 110, wheelY, 24, 'rubber', { world, kind: 'wheel' })));
  made.push(spawn(world, makeBox(cx + 55, FLOOR - 58, 150, 20, 0, 'metal', { world, kind: 'carbody' })));
  made.push(spawn(world, makeBox(cx + 78, FLOOR - 88, 40, 40, 0, 'glass', { world, kind: 'cab' })));
  // Ramp: a rotated static steel slab, lip on the left, rising to the right.
  made.push(spawn(world, makeBox(cx - 150, FLOOR - 42, 170, 16, -0.42, 'metal', { world, kind: 'ramp', isStatic: true })));
  return made;
}
