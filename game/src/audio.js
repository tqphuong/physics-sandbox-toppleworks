// audio.js — every sound in Toppleworks is synthesized with WebAudio; there are
// no audio files. The context is created lazily on the first user gesture, so
// the page never tries to play before the browser allows it.

let ctx = null;
let lastThock = 0;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function blip(freq, dur, type, gain, slideTo) {
  const c = ensureAudio();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, lowFreq) {
  const c = ensureAudio();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t);
}

// A soft pop when a part spawns.
export function playPop() { blip(520, 0.08, 'sine', 0.12, 880); }

// A wooden thock on a hard impact; rate-limited so a collapsing stack does
// not become a machine gun.
export function playThock(strength = 1) {
  const now = performance.now();
  if (now - lastThock < 70) return;
  lastThock = now;
  const v = Math.min(1, 0.25 + strength * 0.5);
  noiseBurst(0.07, v * 0.5, 900);
  blip(190, 0.07, 'triangle', v * 0.25, 120);
}

// A deep boom for bombs.
export function playBoom() {
  noiseBurst(0.5, 0.9, 320);
  blip(90, 0.45, 'sine', 0.7, 38);
}

// A rising sweep when gravity flips.
export function playFlip() { blip(220, 0.35, 'sawtooth', 0.10, 660); }
