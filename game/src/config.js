// config.js — the numbers Toppleworks is tuned around: the view, the yard, gravity,
// and one table describing every material a part can be made of.
export const VIEW = {
  width: 1280,
  height: 720,
  floorTop: 664,
  // The playable yard sits between the toolbar and the right edge.
  yardLeft: 108,
  yardRight: 1252,
  toolbarWidth: 100,
  topBarHeight: 30,
};

export const GRAVITY = 1500; // px/s^2, pulling down while gravityDir is +1

// density scales mass (mass = density * area / 1000); restitution is bounciness;
// friction is the Coulomb coefficient; fill/edge are the paint for the material.
export const MATERIALS = {
  wood:   { density: 1.0, restitution: 0.15, friction: 0.50, fill: '#c98f4e', edge: '#8a5a28' },
  pine:   { density: 0.8, restitution: 0.20, friction: 0.45, fill: '#e2b96e', edge: '#a67c33' },
  metal:  { density: 2.2, restitution: 0.10, friction: 0.35, fill: '#9aa5b1', edge: '#5d6b7a' },
  rubber: { density: 0.9, restitution: 0.75, friction: 0.90, fill: '#d94f3d', edge: '#8f2f24' },
  iron:   { density: 3.0, restitution: 0.05, friction: 0.40, fill: '#4a4f57', edge: '#23262b' },
  glass:  { density: 0.7, restitution: 0.25, friction: 0.20, fill: 'rgba(191,227,238,0.75)', edge: '#7fb3c8' },
};

// How many pixels a body may sink into another before the solver treats it as a
// real overlap, and how the solver is tuned (see physics.js for why these matter).
export const SKIN = 2;
export const SOLVER_PASSES = 30;
export const CORRECTION = 0.3;      // fraction of excess penetration fixed per step
export const REST_THRESHOLD = 260;  // approach speed (px/s) below which no bounce
export const SLEEP_SPEED = 11;      // px/s
export const SLEEP_ANGULAR = 0.25;  // rad/s
export const SLEEP_TIME = 0.45;     // seconds of stillness before a body sleeps
export const WAKE_SPEED = 170;      // a body this fast wakes sleepers it touches
export const BOMB_RADIUS = 240;
