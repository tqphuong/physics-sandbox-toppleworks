// shots.js — the four staged screenshot scenes. Each one builds a scene with
// the real engine, steps it at 1/120 like the live loop, and then freezes the
// game (the `frozen` flag stops physics without showing the PAUSED plaque),
// so Puppeteer captures exactly the moment the scene was staged for.

import { stepWorld, explode } from './physics.js';
import { buildStatics, buildTower, buildPyramid, buildDomino, buildCar, spawnBall, spawnHeavy } from './parts.js';
import { VIEW } from './config.js';

const DT = 1 / 120;

function settle(state, seconds) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) stepWorld(state.world, DT);
}

// The yard's permanent furniture: floor, two side walls, and the opening
// tower + pyramid. (Built by main.js too; shots rebuild it after clearing.)
export function resetYard(state) {
  state.world.bodies.length = 0;
  state.world.gravityDir = 1;
  buildStatics(state.world);
  buildTower(state.world, 560);
  buildPyramid(state.world, 950);
  settle(state, 2.5);
}

export function setupShot(state, name) {
  state.titleShown = false;
  state.paused = false;
  state.bombs.length = 0;
  state.particles.length = 0;
  state.grabbed = null;

  if (name === 'title') {
    resetYard(state);
    buildDomino(state.world, 1060);
    settle(state, 1.5);
    state.titleShown = true;
  } else if (name === 'tower') {
    resetYard(state);
    // A rubber ball mid-flight toward the tower, and an iron ball dropping
    // toward the pyramid — parts in motion, structures still standing.
    spawnBall(state.world, 300, 480).vx = 520;
    const heavy = spawnHeavy(state.world, 950, 300);
    heavy.vy = 120;
    settle(state, 0.22);
  } else if (name === 'collapse') {
    resetYard(state);
    // A blast at the tower's base, set off-centre so the tower is caught
    // mid-collapse — tipping and coming apart — rather than dropping
    // straight down as one piece. Stepped ~0.4s.
    explode(state.world, 520, 640);
    state.particles.push(...burst(520, 640));
    settle(state, 0.4);
  } else if (name === 'flight') {
    // The car, already airborne over its ramp on the left half of the yard
    // (away from the crane silhouette on the right), every part sharing one
    // velocity so the engine carries it ballistically as a unit.
    state.world.bodies.length = 0;
    state.world.gravityDir = 1;
    buildStatics(state.world);
    const parts = buildCar(state.world, 480);
    // Lift the car off the ground and give the whole car one shared velocity.
    for (const p of parts) {
      if (p.isStatic) continue;
      p.y -= 150;
      p.vx = 430;
      p.vy = -300;
    }
    settle(state, 0.35);
  } else {
    resetYard(state);
  }
  state.frozen = true;
}

function burst(x, y) {
  const out = [];
  const colors = ['#ffcf3d', '#ff7a3d', '#5a5f66', '#ff503c'];
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320;
    out.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.6, maxLife: 0.6,
      size: 2 + Math.random() * 4,
      color: colors[i % colors.length],
    });
  }
  return out;
}

// Where the flight scene's ramp sits, for the playtest to check against.
export function rampPosition() {
  return { x: 480 - 150, y: VIEW.floorTop - 42 };
}
