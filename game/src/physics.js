// physics.js — Toppleworks' own 2D rigid-body engine, written from scratch for
// this game: boxes and circles, sequential impulses, and sleeping stacks.
//
// The tuning below is load-bearing, and each choice fixes a failure a naive
// version of this engine has:
//  * One contact-normal convention everywhere (from body A to body B). The
//    circle/box pair is the trap: the closest-point math hands you a normal
//    pointing from the box toward the circle, so it must be flipped (or the
//    bodies swapped) before it reaches the solver, or circles fall through
//    floors while boxes stack fine.
//  * A contact skin: contacts are reported while bodies are still ~2px apart,
//    so exactly-touching stack layers are already in contact on the first
//    step instead of free-falling into each other and bouncing apart.
//  * Gentle positional correction: only penetration past most of the skin is
//    fixed, and only ~30% of it per step, so a resting stack is not pumped
//    apart by its own correction.
//  * ~30 solver passes per step, so the floor's stillness climbs a tall stack
//    inside one step instead of leaving the top in free fall.
//  * Two contact points for face-to-face box contacts, so a stack can resist
//    rotation instead of twisting on a single central point.
//  * Restitution only on real impacts (approach over ~260 px/s); settling
//    contacts get none, or stacks jitter themselves apart.
//  * Warm starting: each step's contacts inherit the impulses the same
//    contact ended with last step, so a resting stack does not re-converge
//    from zero every step. Without it, a tall stack leans a little more
//    every step and ends up visibly tilted even though it never falls.
//    before this step's gravity is added.

import { MATERIALS, SKIN, SOLVER_PASSES, CORRECTION, REST_THRESHOLD, SLEEP_SPEED, SLEEP_ANGULAR, SLEEP_TIME, WAKE_SPEED, BOMB_RADIUS } from './config.js';

const MASS_SCALE = 1000;

export function createWorld() {
  return {
    bodies: [],
    gravity: 1500,
    gravityDir: 1,
    contacts: [],
    impacts: [], // {x, y, speed} hard hits this step, for sound + particles
    prevContacts: [], // last step's contacts, for warm starting the solver
    nextId: 1,
  };
}

function finishBody(world, b) {
  b.id = world.nextId++;
  b.vx = b.vx ?? 0;
  b.vy = b.vy ?? 0;
  b.w = b.w ?? 0;
  b.sleeping = false;
  b.sleepTime = 0;
  b.dead = false;
  return b;
}

export function makeBox(x, y, w, h, angle, material, opts = {}) {
  const m = MATERIALS[material];
  const mass = (m.density * w * h) / MASS_SCALE;
  return finishBody(opts.world, {
    shape: 'box', x, y, angle, hw: w / 2, hh: h / 2,
    material, kind: opts.kind ?? 'box',
    mass, invMass: opts.isStatic ? 0 : 1 / mass,
    invI: opts.isStatic ? 0 : 12 / (mass * (w * w + h * h)),
    isStatic: !!opts.isStatic,
  });
}

export function makeCircle(x, y, r, material, opts = {}) {
  const m = MATERIALS[material];
  const mass = (m.density * Math.PI * r * r) / MASS_SCALE;
  return finishBody(opts.world, {
    shape: 'circle', x, y, angle: 0, r,
    material, kind: opts.kind ?? 'ball',
    mass, invMass: opts.isStatic ? 0 : 1 / mass,
    invI: opts.isStatic ? 0 : 2 / (mass * r * r),
    isStatic: !!opts.isStatic,
  });
}

export function addBody(world, body) {
  if (body.id === undefined) finishBody(world, body);
  world.bodies.push(body);
  return body;
}

export function bodySpeed(b) {
  return Math.hypot(b.vx, b.vy);
}

export function wakeBody(b) {
  if (!b.sleeping) return;
  b.sleeping = false;
  b.sleepTime = 0;
}

// A body the solver treats as immovable this step: static, or asleep.
function effInvMass(b) { return (b.isStatic || b.sleeping) ? 0 : b.invMass; }
function effInvI(b) { return (b.isStatic || b.sleeping) ? 0 : b.invI; }

// ---- contact collection -------------------------------------------------

function cornerPoints(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lx = sx * b.hw, ly = sy * b.hh;
    pts.push({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c });
  }
  return pts;
}

// Point-in-box test with a little slack along the normal, for contact points.
function pointInsideBox(px, py, b, slack) {
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.hw + slack && Math.abs(ly) <= b.hh + slack;
}

// Circle vs box. Returns the normal pointing FROM the box TO the circle, the
// penetration, and the contact point — callers flip it when the circle is A.
function circleBoxInfo(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const qx = Math.max(-box.hw, Math.min(box.hw, lx));
  const qy = Math.max(-box.hh, Math.min(box.hh, ly));
  const inside = qx === lx && qy === ly;
  let nx, ny, pen, px, py;
  if (!inside) {
    const ox = lx - qx, oy = ly - qy;
    const dist = Math.hypot(ox, oy);
    if (dist > circle.r + SKIN) return null;
    const iw = 1 / (dist || 1);
    // Local normal from the box toward the circle; rotate back to world.
    const lnx = ox * iw, lny = oy * iw;
    const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
    nx = lnx * wc - lny * ws;
    ny = lnx * ws + lny * wc;
    pen = circle.r - dist;
    const cc = Math.cos(box.angle), ss = Math.sin(box.angle);
    px = box.x + qx * cc - qy * ss;
    py = box.y + qx * ss + qy * cc;
  } else {
    // Centre inside the box: leave through the shallowest face.
    const dxFace = box.hw - Math.abs(lx);
    const dyFace = box.hh - Math.abs(ly);
    let lnx, lny;
    if (dxFace < dyFace) { lnx = lx >= 0 ? 1 : -1; lny = 0; pen = circle.r + dxFace; }
    else { lnx = 0; lny = ly >= 0 ? 1 : -1; pen = circle.r + dyFace; }
    const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
    nx = lnx * wc - lny * ws;
    ny = lnx * ws + lny * wc;
    px = circle.x - nx * circle.r * 0.5;
    py = circle.y - ny * circle.r * 0.5;
  }
  return { nx, ny, pen, px, py };
}

function circleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const reach = a.r + b.r + SKIN;
  if (dist >= reach) return null;
  const iw = 1 / (dist || 1);
  const nx = dx * iw, ny = dy * iw;
  return {
    nx, ny,
    pen: a.r + b.r - dist,
    px: a.x + nx * (a.r - (a.r + b.r - dist) / 2),
    py: a.y + ny * (a.r - (a.r + b.r - dist) / 2),
  };
}

function boxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let best = null;
  for (const ax of axes) {
    const project = (body) => {
      const c = Math.cos(body.angle), s = Math.sin(body.angle);
      const ux = c, uy = s, vx = -s, vy = c;
      return body.hw * Math.abs(ax.x * ux + ax.y * uy) + body.hh * Math.abs(ax.x * vx + ax.y * vy);
    };
    const centre = (b.x - a.x) * ax.x + (b.y - a.y) * ax.y;
    const overlap = project(a) + project(b) - Math.abs(centre);
    if (overlap < -SKIN) return null;
    if (!best || overlap < best.overlap) best = { axis: ax, overlap, centre };
  }
  let nx = best.axis.x, ny = best.axis.y;
  if (best.centre < 0) { nx = -nx; ny = -ny; }
  // Two contact points: the corners of each box that lie inside the other,
  // with a little slack; keep the two farthest apart so rotation is resisted.
  const slack = SKIN + 1;
  const candidates = [];
  for (const p of cornerPoints(a)) if (pointInsideBox(p.x, p.y, b, slack)) candidates.push(p);
  for (const p of cornerPoints(b)) if (pointInsideBox(p.x, p.y, a, slack)) candidates.push(p);
  let points;
  if (candidates.length === 0) {
    points = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  } else if (candidates.length <= 2) {
    points = candidates;
  } else {
    let far = [candidates[0], candidates[1]], farD = -1;
    for (let i = 0; i < candidates.length; i++) {
      for (let j = i + 1; j < candidates.length; j++) {
        const d = (candidates[i].x - candidates[j].x) ** 2 + (candidates[i].y - candidates[j].y) ** 2;
        if (d > farD) { farD = d; far = [candidates[i], candidates[j]]; }
      }
    }
    points = far;
  }
  return points.map((p) => ({ nx, ny, pen: best.overlap, px: p.x, py: p.y }));
}

function collectContacts(world) {
  const out = [];
  const list = world.bodies;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.isStatic && b.isStatic) continue;
      if (a.sleeping && b.sleeping) continue;
      let hits = null;
      if (a.shape === 'circle' && b.shape === 'circle') {
        const h = circleCircle(a, b);
        if (h) hits = [h];
      } else if (a.shape === 'circle' && b.shape === 'box') {
        const h = circleBoxInfo(a, b);
        // circleBoxInfo's normal runs box -> circle, i.e. B -> A here; flip it.
        if (h) hits = [{ nx: -h.nx, ny: -h.ny, pen: h.pen, px: h.px, py: h.py }];
      } else if (a.shape === 'box' && b.shape === 'circle') {
        const h = circleBoxInfo(b, a);
        if (h) hits = [h]; // already A -> B: box -> circle
      } else {
        hits = boxBox(a, b);
      }
      if (!hits) continue;
      for (const h of hits) {
        out.push({ a, b, nx: h.nx, ny: h.ny, pen: h.pen, px: h.px, py: h.py, jn: 0, jt: 0, vn0: 0 });
      }
    }
  }
  return out;
}

// ---- solving --------------------------------------------------------------

function velocityAt(b, px, py) {
  const rx = px - b.x, ry = py - b.y;
  return { x: b.vx - b.w * ry, y: b.vy + b.w * rx };
}

// Apply a normal impulse jn and a tangential impulse jt at the contact point.
function applyImpulse(c, jn, jt) {
  const { a, b } = c;
  const ima = effInvMass(a), imb = effInvMass(b);
  const iia = effInvI(a), iib = effInvI(b);
  if (ima + imb + iia + iib === 0) return;
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const ix = jn * c.nx + jt * (-c.ny);
  const iy = jn * c.ny + jt * c.nx;
  a.vx -= ima * ix; a.vy -= ima * iy; a.w -= iia * (rax * iy - ray * ix);
  b.vx += imb * ix; b.vy += imb * iy; b.w += iib * (rbx * iy - rby * ix);
}

function solveContact(c, restitution) {
  const { a, b } = c;
  const ima = effInvMass(a), imb = effInvMass(b);
  const iia = effInvI(a), iib = effInvI(b);
  if (ima + imb + iia + iib === 0) return;
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const va = velocityAt(a, c.px, c.py);
  const vb = velocityAt(b, c.px, c.py);
  const rvx = vb.x - va.x, rvy = vb.y - va.y;
  const vn = rvx * c.nx + rvy * c.ny;

  // Normal impulse. Restitution only on the first pass, only on real impacts.
  const rnA = rax * c.ny - ray * c.nx;
  const rnB = rbx * c.ny - rby * c.nx;
  const denom = ima + imb + iia * rnA * rnA + iib * rnB * rnB;
  if (denom === 0) return;
  const target = restitution > 0 ? -restitution * c.vn0 : 0;
  let jn = (-(vn - target)) / denom;
  const oldJn = c.jn;
  c.jn = Math.max(0, oldJn + jn);
  jn = c.jn - oldJn;
  applyImpulse(c, jn, 0);

  // Friction: tangential impulse clamped by mu times the normal impulse.
  const tx = -c.ny, ty = c.nx;
  const va2 = velocityAt(a, c.px, c.py);
  const vb2 = velocityAt(b, c.px, c.py);
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const denomT = ima + imb + iia * rtA * rtA + iib * rtB * rtB;
  if (denomT === 0) return;
  const mu = Math.sqrt(MATERIALS[a.material].friction * MATERIALS[b.material].friction);
  let jt = -vt / denomT;
  const maxJt = mu * c.jn;
  const oldJt = c.jt;
  c.jt = Math.max(-maxJt, Math.min(maxJt, oldJt + jt));
  jt = c.jt - oldJt;
  applyImpulse(c, 0, jt);
}

// Warm starting: a contact that existed last step starts this step with the
// impulses it ended with, so a resting stack does not have to re-converge
// from zero every step — that is what keeps a tall stack from leaning.
function warmStart(world, contacts) {
  const byPair = new Map();
  for (const old of world.prevContacts) {
    const key = `${old.aId}:${old.bId}`;
    if (!byPair.has(key)) byPair.set(key, []);
    byPair.get(key).push(old);
  }
  for (const c of contacts) {
    const key = `${c.a.id}:${c.b.id}`;
    const pool = byPair.get(key);
    if (!pool || pool.length === 0) continue;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = (pool[i].px - c.px) ** 2 + (pool[i].py - c.py) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0 || bestD > 12 * 12) continue;
    const old = pool.splice(best, 1)[0];
    c.jn = old.jn;
    c.jt = old.jt;
    applyImpulse(c, c.jn, c.jt);
  }
}

function correctPositions(contacts) {
  for (const c of contacts) {
    // Only fix penetration past most of the skin, and only a fraction of it.
    const excess = c.pen - SKIN * 0.8;
    if (excess <= 0) continue;
    const ima = effInvMass(c.a), imb = effInvMass(c.b);
    const sum = ima + imb;
    if (sum === 0) continue;
    const push = (CORRECTION * excess) / sum;
    c.a.x -= ima * push * c.nx; c.a.y -= ima * push * c.ny;
    c.b.x += imb * push * c.nx; c.b.y += imb * push * c.ny;
  }
}

// ---- the step ---------------------------------------------------------------

export function stepWorld(world, dt) {
  world.impacts.length = 0;

  // Sleep is judged on the velocity the previous step's solving left behind,
  // before this step's gravity is added.
  for (const b of world.bodies) {
    if (b.isStatic || b.sleeping) continue;
    if (bodySpeed(b) < SLEEP_SPEED && Math.abs(b.w) < SLEEP_ANGULAR) {
      b.sleepTime += dt;
      if (b.sleepTime >= SLEEP_TIME) {
        b.sleeping = true;
        b.vx = 0; b.vy = 0; b.w = 0;
      }
    } else {
      b.sleepTime = 0;
    }
  }

  // Gravity, mild damping, integrate.
  for (const b of world.bodies) {
    if (b.isStatic || b.sleeping) continue;
    b.vy += world.gravity * world.gravityDir * dt;
    const damp = Math.exp(-0.10 * dt);
    b.vx *= damp; b.vy *= damp;
    b.w *= Math.exp(-0.25 * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.w * dt;
  }

  const contacts = collectContacts(world);
  world.contacts = contacts;

  // Wake sleepers a fast body is about to hit, and record hard impacts.
  for (const c of contacts) {
    const va = velocityAt(c.a, c.px, c.py);
    const vb = velocityAt(c.b, c.px, c.py);
    const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
    c.vn0 = vn;
    if (c.a.sleeping && !c.b.sleeping && bodySpeed(c.b) > WAKE_SPEED) wakeBody(c.a);
    if (c.b.sleeping && !c.a.sleeping && bodySpeed(c.a) > WAKE_SPEED) wakeBody(c.b);
    // A sleeper the solver is actively pushing into also wakes: a moving body
    // leaning on it at any real speed means the stack is no longer at rest.
    if (c.a.sleeping && !c.b.sleeping && vn < -60) wakeBody(c.a);
    if (c.b.sleeping && !c.a.sleeping && vn < -60) wakeBody(c.b);
    // A sleeper touched by any body that is itself moving wakes too: this is
    // what lets a tower fall when its supports are kicked away from under
    // it — without it, the upper levels stay asleep and float in mid-air
    // after the blast has removed the crates beneath them.
    if (c.a.sleeping && !c.b.sleeping && bodySpeed(c.b) > 30) wakeBody(c.a);
    if (c.b.sleeping && !c.a.sleeping && bodySpeed(c.a) > 30) wakeBody(c.b);
    if (vn < -300) world.impacts.push({ x: c.px, y: c.py, speed: -vn });
  }

  // Warm-start from last step's impulses before the solver passes run.
  warmStart(world, contacts);

  for (let pass = 0; pass < SOLVER_PASSES; pass++) {
    for (const c of contacts) {
      const e = pass === 0 && c.vn0 < -REST_THRESHOLD
        ? Math.sqrt(MATERIALS[c.a.material].restitution * MATERIALS[c.b.material].restitution)
        : 0;
      solveContact(c, e);
    }
  }
  correctPositions(contacts);

  // Remember this step's impulses so the next step can warm-start from them.
  world.prevContacts = contacts.map((c) => ({
    aId: c.a.id, bId: c.b.id, px: c.px, py: c.py, jn: c.jn, jt: c.jt,
  }));

  // Drop anything that has escaped the world entirely.
  world.bodies = world.bodies.filter((b) => b.y < 1500 && b.y > -1200 && b.x > -800 && b.x < 2200);
}

// A bomb blast: a radial shove with falloff, an upward bias and random spin,
// waking every sleeper it touches.
export function explode(world, x, y) {
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - x, dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > BOMB_RADIUS) continue;
    wakeBody(b);
    const fall = 1 - dist / BOMB_RADIUS;
    const power = 950 * fall + 250;
    const iw = 1 / (dist || 1);
    b.vx += (dx * iw) * power;
    b.vy += (dy * iw) * power - 320 * fall;
    b.w += (Math.random() - 0.5) * 14 * fall;
  }
}
