// VOIDSLING VI — the browser entry: game loop, fixed timestep, shot mode.
// Open game/index.html to play. Open game/index.html?shot=cover (or pick,
// gameover, well) with &seed=1583573103 to render one deterministic shot.

import { VIEW } from './config.js';
import { createInput, bindInput, edgeTriggers } from './input.js';
import {
  createState,
  update,
  checkClosePass,
  dropWell,
  fireBurst,
  fireOrbitLock,
  kill,
} from './world.js';
import { PLANETS } from './config.js';
import { drawScene } from './render.js';
import { drawShot } from './shots.js';

const FIXED_STEP = 1 / 60;

export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    // Shot mode: one deterministic frame, no loop, no input.
    drawShot(ctx, shot);
    return { shot: true };
  }
  const input = createInput();
  const unbind = bindInput(input, window);
  let state = createState();
  const passed = new Set();
  let last = performance.now();
  let acc = 0;
  let message = '';
  let messageTimer = 0;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    acc += dt;
    while (acc >= FIXED_STEP) {
      acc -= FIXED_STEP;
      if (!state.gameOver) {
        update(state, input, FIXED_STEP);
        for (const planet of PLANETS) checkClosePass(state, planet, passed);
        const fired = edgeTriggers(input);
        if (fired.burst) message = fireBurst(state);
        if (fired.orbit) message = fireOrbitLock(state);
        if (fired.well) message = dropWell(state);
        if (message) messageTimer = 2;
        if (fired.restart && state.gameOver) {
          state = createState();
          state.runs += 1;
          passed.clear();
        }
      } else if (edgeTriggers(input).restart) {
        state = createState();
        state.runs += 1;
        passed.clear();
      }
      if (messageTimer > 0) messageTimer -= FIXED_STEP;
    }
    drawScene(ctx, state, state.gameOver ? 'gameover' : 'cover', state.time);
    if (message && messageTimer > 0) {
      ctx.font = '700 18px "DejaVu Sans Mono", monospace';
      ctx.fillStyle = '#FFB300';
      ctx.textAlign = 'center';
      ctx.fillText(message, VIEW.width / 2, 120);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { shot: false, unbind, getState: () => state };
}

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) boot(canvas);
}
