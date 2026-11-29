// main.js — wires Toppleworks together: the game loop (fixed 1/120 substeps),
// the toolbar tools, bombs with fuses, the grab spring, impact sounds, and
// screen shake. The game state is exposed as window.__toppleworks for testing.

import { VIEW } from './config.js';
import { createWorld, stepWorld, explode, wakeBody, bodySpeed } from './physics.js';
import {
  buildStatics, buildTower, buildPyramid, buildDomino, buildCar,
  spawnCrate, spawnPlank, spawnSteel, spawnBall, spawnHeavy, spawnGlass,
} from './parts.js';
import { createInput } from './input.js';
import { draw, toolbarButtons } from './render.js';
import { setupShot } from './shots.js';
import { ensureAudio, playPop, playThock, playBoom, playFlip } from './audio.js';

const DT = 1 / 120;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  world: createWorld(),
  tool: 'grab',
  hoverTool: null,
  titleShown: true,
  paused: false,
  frozen: false,
  time: 0,
  shake: 0,
  bombs: [],
  particles: [],
  grabbed: null,
  grabPrev: null, // previous pointer position, for throw velocity
  message: '',
  messageTime: 0,
  pointer: { x: 0, y: 0 },
};

const input = createInput(canvas);

// ---- setup --------------------------------------------------------------------

buildStatics(state.world);
buildTower(state.world, 560);
buildPyramid(state.world, 950);

// ---- helpers ------------------------------------------------------------------

function showMessage(text) {
  state.message = text;
  state.messageTime = 2.5;
}

function topmostBodyAt(x, y) {
  let best = null;
  for (const b of state.world.bodies) {
    if (b.isStatic) continue;
    if (pointInBody(x, y, b)) best = b; // later bodies are on top
  }
  return best;
}

function pointInBody(x, y, b) {
  if (b.shape === 'circle') return Math.hypot(x - b.x, y - b.y) <= b.r;
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = x - b.x, dy = y - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh;
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.4, maxLife: 0.4, size: 2 + Math.random() * 3, color,
    });
  }
}

function detonate(bomb) {
  explode(state.world, bomb.x, bomb.y);
  playBoom();
  state.shake = 14;
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 380;
    state.particles.push({
      x: bomb.x, y: bomb.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140,
      life: 0.7, maxLife: 0.7, size: 2 + Math.random() * 4,
      color: ['#ffcf3d', '#ff7a3d', '#5a5f66', '#ff503c'][i % 4],
    });
  }
}

function flipGravity() {
  state.world.gravityDir *= -1;
  for (const b of state.world.bodies) wakeBody(b);
  playFlip();
  showMessage(state.world.gravityDir < 0 ? 'Gravity flipped — up is down!' : 'Gravity back to normal');
}

function clearYard() {
  state.world.bodies = state.world.bodies.filter((b) => b.isStatic && b.kind !== 'ramp');
  state.bombs.length = 0;
  state.particles.length = 0;
  state.grabbed = null;
  showMessage('Yard cleared');
}

function togglePause() {
  state.paused = !state.paused;
  showMessage(state.paused ? 'Paused' : 'Resumed');
}

const SPAWNERS = {
  crate: spawnCrate, plank: spawnPlank, steel: spawnSteel,
  ball: spawnBall, heavy: spawnHeavy, glass: spawnGlass,
};

function useToolOnYard(x, y) {
  const tool = state.tool;
  if (SPAWNERS[tool]) {
    const b = SPAWNERS[tool](state.world, x, y);
    playPop();
    spawnBurst(x, y, '#f5c518');
    return;
  }
  if (tool === 'bomb') {
    state.bombs.push({ x, y, fuse: 0.75, timer: 0.75 });
    playPop();
    showMessage('Bomb planted — run!');
    return;
  }
  if (tool === 'erase') {
    const b = topmostBodyAt(x, y);
    if (b) {
      b.dead = true;
      state.world.bodies = state.world.bodies.filter((o) => !o.dead);
      spawnBurst(x, y, '#9aa5b1');
    }
    return;
  }
  if (tool === 'grab') {
    const b = topmostBodyAt(x, y);
    if (b) {
      wakeBody(b);
      state.grabbed = b;
      state.grabPrev = { x, y };
    }
    return;
  }
  if (tool === 'tower') { buildTower(state.world, 680); showMessage('Tower built!'); playPop(); return; }
  if (tool === 'pyramid') { buildPyramid(state.world, 900); showMessage('Pyramid built!'); playPop(); return; }
  if (tool === 'domino') { buildDomino(state.world, 1050); showMessage('Domino run set!'); playPop(); return; }
  if (tool === 'car') { buildCar(state.world, 480); showMessage('Car ready — push it off the ramp!'); playPop(); return; }
  if (tool === 'gravity') { flipGravity(); return; }
  if (tool === 'pause') { togglePause(); return; }
  if (tool === 'clear') { clearYard(); return; }
}

function toolbarHit(x, y) {
  if (x >= VIEW.toolbarWidth) return null;
  for (const btn of toolbarButtons()) {
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) return btn;
  }
  return null;
}

// ---- per-frame input ------------------------------------------------------------

function handleInput() {
  state.pointer.x = input.x;
  state.pointer.y = input.y;

  // Hover highlight for toolbar buttons.
  const hover = toolbarHit(input.x, input.y);
  state.hoverTool = hover ? hover.id : null;

  if (input.pressed.has('Space')) togglePause();
  if (input.pressed.has('KeyG')) flipGravity();
  if (input.pressed.has('KeyC')) clearYard();

  if (input.clicked) {
    ensureAudio();
    if (state.titleShown) {
      state.titleShown = false;
      showMessage('Welcome to the yard — pick a tool on the left!');
    } else {
      const btn = toolbarHit(input.clickedX, input.clickedY);
      if (btn) {
        state.tool = btn.id;
        // World actions fire on the click itself; the rest become the tool.
        if (btn.id === 'gravity') flipGravity();
        else if (btn.id === 'pause') togglePause();
        else if (btn.id === 'clear') clearYard();
      } else if (input.clickedX > VIEW.yardLeft) {
        useToolOnYard(input.clickedX, input.clickedY);
      }
    }
  }

  // Drag-erase while the pointer is held with the erase tool.
  if (input.down && state.tool === 'erase' && !state.titleShown && input.x > VIEW.yardLeft) {
    const b = topmostBodyAt(input.x, input.y);
    if (b) {
      state.world.bodies = state.world.bodies.filter((o) => o !== b);
      spawnBurst(input.x, input.y, '#9aa5b1');
    }
  }

  // Release the grab: throw with the pointer's recent velocity.
  if (input.released && state.grabbed) {
    const b = state.grabbed;
    if (state.grabPrev) {
      b.vx = (input.x - state.grabPrev.x) * 14;
      b.vy = (input.y - state.grabPrev.y) * 14;
    }
    state.grabbed = null;
    state.grabPrev = null;
  }
  if (input.down && state.grabbed) {
    state.grabPrev = { x: input.x, y: input.y };
  }
}

// ---- per-frame physics ------------------------------------------------------------

function handlePhysics(dt) {
  // The grab spring pulls the held part toward the pointer.
  if (state.grabbed && !state.frozen) {
    const b = state.grabbed;
    const k = 55, damp = 10;
    b.vx += ((state.pointer.x - b.x) * k - b.vx * damp) * dt;
    b.vy += ((state.pointer.y - b.y) * k - b.vy * damp) * dt;
    // The grabbed part never sleeps mid-drag.
    b.sleeping = false;
    b.sleepTime = 0;
  }

  // Bombs tick down, then go off.
  for (const bomb of state.bombs) bomb.timer -= dt;
  const goingOff = state.bombs.filter((b) => b.timer <= 0);
  state.bombs = state.bombs.filter((b) => b.timer > 0);
  for (const bomb of goingOff) detonate(bomb);

  stepWorld(state.world, dt);

  // Hard impacts thock, and kick up a few dust puffs.
  for (const hit of state.world.impacts) {
    playThock(Math.min(1, hit.speed / 900));
    if (state.particles.length < 120) {
      state.particles.push({
        x: hit.x, y: hit.y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40,
        life: 0.35, maxLife: 0.35, size: 2, color: '#cfc8bd',
      });
    }
  }

  // Particles drift and fade.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  state.shake = Math.max(0, state.shake - dt * 30);
  if (state.messageTime > 0) state.messageTime -= dt;
}

// ---- the loop ---------------------------------------------------------------------

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.time += elapsed;

  handleInput();
  input.endFrame();

  if (!state.paused && !state.frozen) {
    acc += elapsed;
    let guard = 0;
    while (acc >= DT && guard < 12) {
      handlePhysics(DT);
      acc -= DT;
      guard++;
    }
    if (guard >= 12) acc = 0;
  }

  draw(ctx, state);
}

// Staged screenshot scenes (?shot=title|tower|collapse|flight) run before the
// loop starts, so the first painted frame is already the frozen scene.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  state.titleShown = false;
  setupShot(state, shot);
}

requestAnimationFrame(frame);

// Test hook: the playtest and screenshots drive the game through this.
window.__toppleworks = {
  state,
  world: state.world,
  get tool() { return state.tool; },
  set tool(t) { state.tool = t; },
  get bodies() { return state.world.bodies; },
  dismissTitle() { state.titleShown = false; },
  useToolOnYard,
  topmostBodyAt,
  flipGravity,
  clearYard,
};
