// render.js — everything Toppleworks shows: the sky and yard, every body drawn
// by its material, the toolbar, the top bar, and the title card. No images are
// loaded; the backdrop is painted (skyline, crane, clouds) from code.

import { VIEW, MATERIALS } from './config.js';

const TOOLBAR = { x: 6, w: 88, btnH: 30, gap: 4, headerH: 19, startY: 36 };

export const TOOL_SECTIONS = [
  { name: 'SPAWN', tools: [
    { id: 'crate', label: 'Crate' }, { id: 'plank', label: 'Plank' },
    { id: 'steel', label: 'Steel' }, { id: 'ball', label: 'Ball' },
    { id: 'heavy', label: 'Heavy' }, { id: 'glass', label: 'Glass' },
    { id: 'bomb', label: 'Bomb' },
  ]},
  { name: 'HANDS', tools: [
    { id: 'grab', label: 'Grab' }, { id: 'erase', label: 'Erase' },
  ]},
  { name: 'BUILDS', tools: [
    { id: 'tower', label: 'Tower' }, { id: 'pyramid', label: 'Pyramid' },
    { id: 'domino', label: 'Domino' }, { id: 'car', label: 'Car' },
  ]},
  { name: 'WORLD', tools: [
    { id: 'gravity', label: 'Gravity' }, { id: 'pause', label: 'Pause' },
    { id: 'clear', label: 'Clear' },
  ]},
];

// The toolbar's button rectangles, shared with main.js for hit-testing.
export function toolbarButtons() {
  const out = [];
  let y = TOOLBAR.startY;
  for (const section of TOOL_SECTIONS) {
    y += TOOLBAR.headerH;
    for (const tool of section.tools) {
      out.push({ ...tool, section: section.name, x: TOOLBAR.x, y, w: TOOLBAR.w, h: TOOLBAR.btnH });
      y += TOOLBAR.btnH + TOOLBAR.gap;
    }
  }
  return out;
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

// ---- backdrop ---------------------------------------------------------------

const CLOUDS = [
  { x: 180, y: 90, s: 1.0 }, { x: 420, y: 60, s: 0.7 }, { x: 700, y: 110, s: 1.2 },
  { x: 950, y: 70, s: 0.8 }, { x: 1180, y: 100, s: 1.0 }, { x: 300, y: 150, s: 0.6 },
];
const SKYLINE = [
  { x: 130, w: 70, h: 120 }, { x: 210, w: 46, h: 170 }, { x: 266, w: 90, h: 100 },
  { x: 366, w: 54, h: 150 }, { x: 430, w: 80, h: 90 }, { x: 520, w: 60, h: 140 },
  { x: 590, w: 96, h: 110 }, { x: 700, w: 50, h: 160 }, { x: 760, w: 84, h: 105 },
  { x: 854, w: 62, h: 145 }, { x: 926, w: 78, h: 95 }, { x: 1014, w: 56, h: 155 },
  { x: 1080, w: 88, h: 115 }, { x: 1178, w: 60, h: 135 },
];

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#7db8e8');
  g.addColorStop(0.55, '#a8d0ef');
  g.addColorStop(1, '#d9ecfa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of CLOUDS) {
    const cx = ((c.x + time * 6) % 1400) - 60;
    const s = c.s;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26 * s, c.y + 4 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28 * s, c.y + 5 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant skyline.
  ctx.fillStyle = '#8fa8c0';
  for (const b of SKYLINE) {
    ctx.fillRect(b.x, VIEW.floorTop - b.h, b.w, b.h);
  }
  ctx.fillStyle = 'rgba(143,168,192,0.55)';
  for (const b of SKYLINE) {
    for (let wy = VIEW.floorTop - b.h + 12; wy < VIEW.floorTop - 14; wy += 22) {
      for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 18) {
        ctx.fillRect(wx, wy, 8, 10);
      }
    }
  }

  // A tower crane silhouette on the right, behind the yard.
  ctx.strokeStyle = '#6d8296';
  ctx.fillStyle = '#6d8296';
  ctx.lineWidth = 5;
  const mx = 1200, top = 150;
  ctx.beginPath(); ctx.moveTo(mx, VIEW.floorTop); ctx.lineTo(mx, top); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(mx - 90, top + 26); ctx.lineTo(mx + 150, top + 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx, top); ctx.lineTo(mx + 150, top + 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx, top); ctx.lineTo(mx - 90, top + 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx, top - 26); ctx.lineTo(mx, top); ctx.stroke();
  ctx.fillRect(mx - 8, top - 34, 16, 10);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(mx + 120, top + 26); ctx.lineTo(mx + 120, top + 96); ctx.stroke();
  ctx.fillRect(mx + 112, top + 96, 16, 12);
}

function drawGround(ctx) {
  // Concrete slab.
  ctx.fillStyle = '#7c7f82';
  ctx.fillRect(0, VIEW.floorTop, VIEW.width, VIEW.height - VIEW.floorTop);
  ctx.fillStyle = '#8d9093';
  ctx.fillRect(0, VIEW.floorTop, VIEW.width, 4);
  // Hazard-stripe band along the slab's top edge, across the yard.
  const stripeH = 12, stripeW = 18;
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.yardLeft, VIEW.floorTop, VIEW.yardRight - VIEW.yardLeft, stripeH);
  ctx.clip();
  for (let x = VIEW.yardLeft - stripeH; x < VIEW.yardRight + stripeH; x += stripeW * 2) {
    ctx.fillStyle = '#f5c518';
    ctx.beginPath();
    ctx.moveTo(x, VIEW.floorTop + stripeH);
    ctx.lineTo(x + stripeH, VIEW.floorTop);
    ctx.lineTo(x + stripeH + stripeW, VIEW.floorTop);
    ctx.lineTo(x + stripeW, VIEW.floorTop + stripeH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22252a';
    ctx.beginPath();
    ctx.moveTo(x + stripeW, VIEW.floorTop + stripeH);
    ctx.lineTo(x + stripeH + stripeW, VIEW.floorTop);
    ctx.lineTo(x + stripeH + stripeW * 2, VIEW.floorTop);
    ctx.lineTo(x + stripeW * 2, VIEW.floorTop + stripeH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Yard edge lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.yardLeft, VIEW.floorTop);
  ctx.lineTo(VIEW.yardLeft, VIEW.topBarHeight);
  ctx.moveTo(VIEW.yardRight, VIEW.floorTop);
  ctx.lineTo(VIEW.yardRight, VIEW.topBarHeight);
  ctx.stroke();
}

// ---- bodies -----------------------------------------------------------------

function drawBoxBody(ctx, b) {
  const m = MATERIALS[b.material];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = m.fill;
  ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
  if (b.kind === 'crate') {
    ctx.strokeStyle = 'rgba(90,55,15,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.hw + 5, -b.hh / 3); ctx.lineTo(b.hw - 5, -b.hh / 3);
    ctx.moveTo(-b.hw + 5, b.hh / 3); ctx.lineTo(b.hw - 5, b.hh / 3);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-b.hw, -b.hh); ctx.lineTo(b.hw, b.hh); ctx.stroke();
  } else if (b.kind === 'plank') {
    ctx.strokeStyle = 'rgba(120,85,25,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.hw + 6, 0); ctx.lineTo(b.hw - 6, 0);
    ctx.stroke();
  } else if (b.kind === 'steel' || b.kind === 'carbody') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-b.hw + 6, i * b.hh / 2);
      ctx.lineTo(b.hw - 6, i * b.hh / 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#3c4650';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * (b.hw - 6), sy * (b.hh - 6), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.kind === 'glass' || b.kind === 'cab') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-b.hw + 6, b.hh - 6);
    ctx.lineTo(b.hw - 10, -b.hh + 6);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.hw + 14, b.hh - 6);
    ctx.lineTo(b.hw - 4, -b.hh + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCircleBody(ctx, b) {
  const m = MATERIALS[b.material];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = m.fill;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.rotate(b.angle);
  if (b.kind === 'wheel') {
    ctx.fillStyle = '#2c2f34';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * b.r * 0.45, Math.sin(a) * b.r * 0.45);
      ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
      ctx.stroke();
    }
  } else if (b.kind === 'heavy') {
    ctx.fillStyle = '#6b7178';
    for (const a of [0.5, 2.1, 3.8, 5.3]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * b.r * 0.6, Math.sin(a) * b.r * 0.6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shine: a small pale arc at the upper left.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, b.r * 0.72, Math.PI * 0.95, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, b) {
  if (b.shape === 'box') drawBoxBody(ctx, b);
  else drawCircleBody(ctx, b);
}

// ---- toolbar icons ------------------------------------------------------------

function drawToolIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#e8eef4';
  ctx.fillStyle = '#e8eef4';
  ctx.lineWidth = 1.6;
  switch (id) {
    case 'crate': ctx.strokeRect(-7, -7, 14, 14); ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.stroke(); break;
    case 'plank': ctx.fillRect(-9, -2.5, 18, 5); break;
    case 'steel': ctx.fillStyle = '#9aa5b1'; ctx.fillRect(-8, -5, 16, 10); ctx.strokeRect(-8, -5, 16, 10); break;
    case 'ball': ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); break;
    case 'heavy': ctx.fillStyle = '#2c2f34'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); break;
    case 'glass': ctx.fillStyle = 'rgba(191,227,238,0.8)'; ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14); break;
    case 'bomb':
      ctx.fillStyle = '#16181c'; ctx.beginPath(); ctx.arc(0, 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, -3); ctx.quadraticCurveTo(8, -8, 11, -6); ctx.stroke(); break;
    case 'grab':
      ctx.beginPath(); ctx.arc(0, 1, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-9, -8); ctx.moveTo(0, -5); ctx.lineTo(0, -9); ctx.moveTo(6, -4); ctx.lineTo(9, -8); ctx.stroke(); break;
    case 'erase': ctx.save(); ctx.rotate(-0.5); ctx.fillRect(-8, -4, 16, 8); ctx.restore(); break;
    case 'tower':
      ctx.strokeRect(-7, 1, 6, 6); ctx.strokeRect(1, 1, 6, 6);
      ctx.strokeRect(-7, -7, 6, 6); ctx.strokeRect(1, -7, 6, 6); break;
    case 'pyramid':
      ctx.strokeRect(-8, 2, 5, 5); ctx.strokeRect(-1.5, 2, 5, 5); ctx.strokeRect(5, 2, 5, 5);
      ctx.strokeRect(-4.5, -5, 5, 5); ctx.strokeRect(2.5, -5, 5, 5); break;
    case 'domino':
      for (const dx of [-7, 0, 7]) { ctx.fillRect(dx - 1.5, -8, 3, 16); } break;
    case 'car':
      ctx.fillRect(-9, -4, 18, 6);
      ctx.beginPath(); ctx.arc(-5, 4, 3, 0, Math.PI * 2); ctx.arc(5, 4, 3, 0, Math.PI * 2); ctx.fill(); break;
    case 'gravity':
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(-4, -3); ctx.lineTo(4, -3); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(-4, 3); ctx.lineTo(4, 3); ctx.closePath(); ctx.fill(); break;
    case 'pause': ctx.fillRect(-5, -8, 3.5, 16); ctx.fillRect(1.5, -8, 3.5, 16); break;
    case 'clear':
      ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); break;
    default: break;
  }
  ctx.restore();
}

function drawToolbar(ctx, state) {
  ctx.fillStyle = '#232a33';
  ctx.fillRect(0, 0, VIEW.toolbarWidth, VIEW.height);
  ctx.fillStyle = '#2e3742';
  ctx.fillRect(VIEW.toolbarWidth, 0, 2, VIEW.height);
  let y = TOOLBAR.startY;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const section of TOOL_SECTIONS) {
    ctx.fillStyle = '#8fa3b5';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(section.name, TOOLBAR.x + 2, y + 7);
    y += TOOLBAR.headerH;
    for (const tool of section.tools) {
      const active = state.tool === tool.id;
      const hovered = state.hoverTool === tool.id;
      ctx.fillStyle = active ? '#e8a33d' : hovered ? '#3a4552' : '#2e3742';
      roundRect(ctx, TOOLBAR.x, y, TOOLBAR.w, TOOLBAR.btnH, 5);
      ctx.fill();
      ctx.strokeStyle = active ? '#f5c518' : '#4a5866';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawToolIcon(ctx, tool.id, TOOLBAR.x + 16, y + TOOLBAR.btnH / 2);
      ctx.fillStyle = active ? '#1d232b' : '#e8eef4';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(tool.label, TOOLBAR.x + 32, y + TOOLBAR.btnH / 2 + 0.5);
      y += TOOLBAR.btnH + TOOLBAR.gap;
    }
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#232a33';
  ctx.fillRect(VIEW.yardLeft, 0, VIEW.yardRight - VIEW.yardLeft, VIEW.topBarHeight);
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOPPLEWORKS', VIEW.yardLeft + 14, VIEW.topBarHeight / 2 + 1);
  ctx.fillStyle = '#c7d3de';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('the crash-test sandbox', VIEW.yardLeft + 168, VIEW.topBarHeight / 2 + 1);
  const count = state.world.bodies.filter((b) => !b.isStatic).length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8eef4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`parts: ${count}`, VIEW.yardRight - 14, VIEW.topBarHeight / 2 + 1);
  if (state.world.gravityDir < 0) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText('gravity: UP', VIEW.yardRight - 110, VIEW.topBarHeight / 2 + 1);
  }
  ctx.textAlign = 'left';
}

function drawTitleCard(ctx) {
  ctx.fillStyle = 'rgba(20,28,36,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pw = 600, ph = 330;
  const px = (VIEW.width - pw) / 2, py = (VIEW.height - ph) / 2;
  ctx.fillStyle = '#232a33';
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('TOPPLEWORKS', VIEW.width / 2, py + 78);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('the crash-test sandbox', VIEW.width / 2, py + 118);
  ctx.fillStyle = '#c7d3de';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Stack it. Smash it. Flip gravity. Watch it fall.', VIEW.width / 2, py + 158);
  ctx.fillText('Spawn parts, build towers, drop bombs —', VIEW.width / 2, py + 186);
  ctx.fillText('your own little physics yard, running live.', VIEW.width / 2, py + 210);
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Click anywhere to start', VIEW.width / 2, py + 268);
  ctx.textAlign = 'left';
}

// ---- main draw ---------------------------------------------------------------

export function draw(ctx, state) {
  const { world } = state;
  ctx.save();
  if (state.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSky(ctx, state.time);
  drawGround(ctx);

  for (const b of world.bodies) {
    if (b.kind === 'floor' || b.kind === 'wall') continue; // painted by drawGround
    drawBody(ctx, b);
  }

  // Bombs: black spheres with a sparking fuse.
  for (const bomb of state.bombs) {
    ctx.fillStyle = '#16181c';
    ctx.beginPath(); ctx.arc(bomb.x, bomb.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bomb.x + 6, bomb.y - 9);
    ctx.quadraticCurveTo(bomb.x + 14, bomb.y - 18, bomb.x + 18, bomb.y - 12);
    ctx.stroke();
    const flick = Math.random() * Math.PI * 2;
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.arc(bomb.x + 18 + Math.cos(flick) * 3, bomb.y - 12 + Math.sin(flick) * 3, 3, 0, Math.PI * 2);
    ctx.fill();
    // Fuse ring: how much time is left.
    ctx.strokeStyle = 'rgba(255,80,60,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bomb.x, bomb.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - bomb.timer / bomb.fuse));
    ctx.stroke();
  }

  // Grab spring: a line from the pointer to the grabbed part.
  if (state.grabbed) {
    ctx.strokeStyle = 'rgba(245,197,24,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.pointer.x, state.pointer.y);
    ctx.lineTo(state.grabbed.x, state.grabbed.y);
    ctx.stroke();
    ctx.fillStyle = '#f5c518';
    ctx.beginPath();
    ctx.arc(state.pointer.x, state.pointer.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  drawToolbar(ctx, state);
  drawTopBar(ctx, state);

  // Transient message line, fading.
  if (state.message && state.messageTime > 0) {
    ctx.globalAlpha = Math.min(1, state.messageTime);
    ctx.fillStyle = 'rgba(35,42,51,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 28;
    roundRect(ctx, (VIEW.width + VIEW.yardLeft) / 2 - w / 2, 44, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#f5c518';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, (VIEW.width + VIEW.yardLeft) / 2, 60);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  if (state.paused && !state.frozen) {
    ctx.fillStyle = 'rgba(20,28,36,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#e8eef4';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#c7d3de';
    ctx.fillText('Press Space to resume', VIEW.width / 2, VIEW.height / 2 + 28);
    ctx.textAlign = 'left';
  }

  if (state.titleShown) drawTitleCard(ctx);
}
