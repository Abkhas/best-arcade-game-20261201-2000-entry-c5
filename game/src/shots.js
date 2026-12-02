// Deterministic shot scenes: each of the four screenshots is one fixed
// scene drawn from the one save state, with a fixed seed and a fixed time.
// The cover renders byte-identical across runs because nothing in the scene
// depends on wall-clock time or on randomness outside the seeded stream.
// The Pillow renderer (tools/render_shots.py) mirrors these scenes exactly.

import { SAVE_STATE, WELL } from './config.js';
import { createState } from './world.js';
import { drawScene } from './render.js';

// The cover moment: live play, EMBER mid-slingshot off VESPER, a WELL
// vortex already pulling shards, five rocks crushed so far in this well.
export function coverState() {
  const state = createState();
  state.well = {
    x: 700,
    y: 410,
    age: 2.4,
    crushes: 5,
    shardsEaten: 9,
  };
  // A trail arcing off VESPER toward the well: the slingshot just flown.
  state.comet.trail = [
    { x: 330, y: 300 }, { x: 360, y: 315 }, { x: 390, y: 330 },
    { x: 415, y: 348 }, { x: 435, y: 362 }, { x: 452, y: 372 },
    { x: 470, y: 380 },
  ];
  return state;
}

// The WELL moment: same save state, the well at the centre of the field
// with a full charge, the boss mid-DEVOUR. A different moment of the same
// run — score, wave, lives, shards and hull all match the other shots.
export function wellState() {
  const state = createState();
  state.wellCharges = 3;
  state.boss.phase = 'DEVOUR';
  state.well = {
    x: 640,
    y: 400,
    age: 3.1,
    crushes: 5,
    shardsEaten: 12,
  };
  state.comet.x = 560;
  state.comet.y = 330;
  state.comet.trail = [
    { x: 420, y: 300 }, { x: 455, y: 305 }, { x: 490, y: 312 },
    { x: 520, y: 320 }, { x: 545, y: 326 }, { x: 560, y: 330 },
  ];
  return state;
}

// The pick moment: wave 3 cleared, three upgrades on offer.
export function pickState() {
  return createState();
}

// The game-over moment: the run ended on the well — "THE WELL TOOK
// EMBER". The boss is alive at HP 2/5; the ledger sums to the score.
export function gameOverState() {
  const state = createState();
  state.gameOver = true;
  state.death = 'THE WELL TOOK EMBER';
  state.lives = 7;
  return state;
}

// Draw a named shot onto ctx. `time` is fixed at 0 so the render is
// deterministic; the spiral and spin phases are functions of it.
export function drawShot(ctx, name) {
  if (name === 'pick') return drawScene(ctx, pickState(), 'pick', 0);
  if (name === 'gameover') return drawScene(ctx, gameOverState(), 'gameover', 0);
  if (name === 'well') return drawScene(ctx, wellState(), 'well', 0);
  return drawScene(ctx, coverState(), 'cover', 0);
}

// The four shots, in name order. The first by name is the cover.
export const SHOT_NAMES = ['cover', 'pick', 'gameover', 'well'];
export const SHOT_FILES = [
  '01-cover.jpg',
  '02-pick.jpg',
  '03-gameover.jpg',
  '04-well.jpg',
];

// The save state, for the dossier and the checks: one state, all shots.
export function saveStateSummary() {
  return {
    wave: SAVE_STATE.wave,
    waveName: SAVE_STATE.waveName,
    waveTotal: SAVE_STATE.waveTotal,
    score: SAVE_STATE.score,
    best: SAVE_STATE.best,
    runs: SAVE_STATE.runs,
    lives: SAVE_STATE.lives,
    shards: SAVE_STATE.shards,
    hull: SAVE_STATE.hull,
    wellCharges: SAVE_STATE.wellCharges,
    multiplier: SAVE_STATE.multiplier,
    bossHp: SAVE_STATE.bossHp,
    timerSeconds: SAVE_STATE.timerSeconds,
    wellCostShards: WELL.costShards,
  };
}
