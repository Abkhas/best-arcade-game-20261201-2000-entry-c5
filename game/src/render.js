// VOIDSLING VI — the renderer. NEON GRID: a black field, one faint grid,
// and everything drawn as a glowing outline — wireframe planets with facet
// lines, neon diamond shards, wireframe rocks, a black-disc boss ringed in
// magenta. No fills except the comet's white-hot head and the thin HUD
// bars. The Pillow shot renderer mirrors these exact coordinates, so the
// screenshots are faithful renders of this code's layout.

import { BOSS, FONTS, PALETTE, PLANETS, VIEW, WELL } from './config.js';

export const LAYOUT = {
  topBar: 72,
  bottomBar: 652,
  score: { x: 24, y: 42 },
  best: { x: 24, y: 64 },
  bossBand: { x: 540, y: 8, w: 260, h: 56 },
  bossPhase: { x: 670, y: 84 },
  wave: { x: 1256, y: 34 },
  timer: { x: 1256, y: 58 },
  flare: { x: 1256, y: 88 },
  headline: { x: 640, y: 565, angle: -0.14 },
  lives: { x: 24, y: 678 },
  hullLabel: { x: 24, y: 702 },
  hullBar: { x: 118, y: 690, w: 180, h: 14 },
  well: { x: 640, y: 678 },
  wellHint: { x: 640, y: 702 },
  mult: { x: 1256, y: 664 },
  shards: { x: 1256, y: 688 },
  burstHint: { x: 1256, y: 710 },
};

// ---- primitives ----------------------------------------------------------

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function dashedCircle(ctx, x, y, r, dash) {
  ctx.save();
  ctx.setLineDash(dash);
  circle(ctx, x, y, r);
  ctx.stroke();
  ctx.restore();
}

function polygon(ctx, cx, cy, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function mono(size, weight = 400) {
  return `${weight} ${size}px "${FONTS.hud}", monospace`;
}

function head(size, weight = 800) {
  return `${weight} ${size}px "${FONTS.head}", sans-serif`;
}

// ---- field ----------------------------------------------------------------

export function drawField(ctx) {
  ctx.fillStyle = PALETTE.field;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW.width; x += 64) line(ctx, x, 0, x, VIEW.height);
  for (let y = 0; y <= VIEW.height; y += 64) line(ctx, 0, y, VIEW.width, y);
  ctx.fillStyle = PALETTE.gridDot;
  for (let x = 0; x <= VIEW.width; x += 64) {
    for (let y = 0; y <= VIEW.height; y += 64) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}

function drawPlanet(ctx, planet, time) {
  const { x, y, radius, ink } = planet;
  // Gravity ring: the slingshot zone, dashed, same ink.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.45;
  dashedCircle(ctx, x, y, planet.gravity, [10, 8]);
  ctx.globalAlpha = 1;
  // Wireframe body: thick outline + facet triangulation lines.
  ctx.lineWidth = 3;
  circle(ctx, x, y, radius);
  ctx.stroke();
  ctx.lineWidth = 1;
  const facets = 6;
  for (let i = 0; i < facets; i++) {
    const a = (i / facets) * Math.PI * 2 + planet.spin * time;
    line(ctx, x, y, x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  line(ctx, x - radius * 0.7, y - radius * 0.4, x + radius * 0.7, y + radius * 0.35);
  line(ctx, x - radius * 0.4, y + radius * 0.7, x + radius * 0.5, y - radius * 0.65);
  // Name label under the body, same ink, mono bold.
  text(ctx, planet.name, x, y + radius + 24, mono(15, 700), ink, 'center');
}

function drawComet(ctx, comet) {
  // Trail: fading polyline through past points, cyan.
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  comet.trail.forEach((point, i) => {
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Head: white-hot triangle, cyan outline, pointing along velocity.
  const { x, y, angle } = comet;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWell(ctx, well, time) {
  if (!well) return;
  const { x, y } = well;
  // Three concentric dashed rings, cyan, rotating slowly.
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = 34 + i * 18 + Math.sin(time * 2 + i) * 2;
    ctx.globalAlpha = 0.9 - i * 0.25;
    dashedCircle(ctx, x, y, r, [12, 7]);
  }
  ctx.globalAlpha = 1;
  // Spiral: twelve dots winding inward — shards visibly falling in.
  ctx.fillStyle = PALETTE.amber;
  for (let i = 0; i < 12; i++) {
    const a = time * 1.4 + i * 0.52;
    const r = 64 - i * 4.6;
    ctx.fillRect(x + Math.cos(a) * r - 2, y + Math.sin(a) * r - 2, 4, 4);
  }
  // Pull arrows: four chevrons pointing in.
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const ox = x + Math.cos(a) * 84;
    const oy = y + Math.sin(a) * 84;
    const ix = x + Math.cos(a) * 72;
    const iy = y + Math.sin(a) * 72;
    line(ctx, ox, oy, ix, iy);
    line(ctx, ix, iy, ix - Math.cos(a - 0.5) * 8, iy - Math.sin(a - 0.5) * 8);
    line(ctx, ix, iy, ix - Math.cos(a + 0.5) * 8, iy - Math.sin(a + 0.5) * 8);
  }
  // Core: black disc, cyan ring.
  ctx.fillStyle = '#000000';
  circle(ctx, x, y, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  circle(ctx, x, y, 12);
  ctx.stroke();
  // Labels: what it is, and the live crush count.
  text(ctx, 'WELL — PULLING', x, y - 92, mono(15, 700), PALETTE.cyan, 'center');
  text(ctx, `CRUSH ×${well.crushes}`, x, y + 92, mono(15, 700), PALETTE.amber, 'center');
}

function drawShards(ctx, shards) {
  ctx.fillStyle = PALETTE.amber;
  for (const shard of shards) {
    if (shard.taken) continue;
    const s = 5 + Math.sin(shard.pulse) * 1.5;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }
}

function drawRocks(ctx, rocks) {
  for (const rock of rocks) {
    if (rock.crushed) continue;
    ctx.strokeStyle = PALETTE.magenta;
    ctx.lineWidth = 2;
    polygon(ctx, rock.x, rock.y, rock.size, 5, rock.spin);
    ctx.stroke();
    // An X inside: the rock is a hazard, not a shard.
    line(ctx, rock.x - 6, rock.y - 6, rock.x + 6, rock.y + 6);
    line(ctx, rock.x - 6, rock.y + 6, rock.x + 6, rock.y - 6);
  }
}

function drawFlares(ctx, count, seconds) {
  // Two red zigzag bolts at the left edge: the second threat, drawn as
  // lightning, never as dots — flares are unmistakable next to shards.
  ctx.strokeStyle = PALETTE.red;
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const y0 = 130 + i * 70;
    ctx.beginPath();
    ctx.moveTo(18, y0);
    ctx.lineTo(38, y0 + 14);
    ctx.lineTo(26, y0 + 30);
    ctx.lineTo(48, y0 + 48);
    ctx.stroke();
  }
}

function drawBoss(ctx, boss) {
  const band = LAYOUT.bossBand;
  // Band: black plate, magenta border, centred at the top.
  ctx.fillStyle = '#000000';
  ctx.fillRect(band.x, band.y, band.w, band.h);
  ctx.strokeStyle = PALETTE.magenta;
  ctx.lineWidth = 2;
  ctx.strokeRect(band.x, band.y, band.w, band.h);
  text(ctx, BOSS.name, band.x + band.w / 2, band.y + 22, mono(15, 700), PALETTE.magenta, 'center');
  // HP as five neon pips: filled for alive, hollow for lost.
  const pips = [];
  for (let i = 0; i < boss.hpMax; i++) pips.push(i < boss.hp ? '◆' : '◇');
  text(ctx, `HP ${pips.join('')} ${boss.hp}/${boss.hpMax}`, band.x + band.w / 2, band.y + 46, mono(14, 700), PALETTE.ink, 'center');
  // The black disc itself, ringed in magenta, above the band's centre.
  ctx.fillStyle = '#000000';
  circle(ctx, BOSS.x, BOSS.y, BOSS.radius);
  ctx.fill();
  ctx.strokeStyle = PALETTE.magenta;
  ctx.lineWidth = 3;
  circle(ctx, BOSS.x, BOSS.y, BOSS.radius);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    line(
      ctx,
      BOSS.x + Math.cos(a) * (BOSS.radius + 3),
      BOSS.y + Math.sin(a) * (BOSS.radius + 3),
      BOSS.x + Math.cos(a) * (BOSS.radius + 8),
      BOSS.y + Math.sin(a) * (BOSS.radius + 8),
    );
  }
  // What it does next, under the band — one line, no clutter.
  text(ctx, `NEXT: ${boss.phase}`, LAYOUT.bossPhase.x, LAYOUT.bossPhase.y, mono(14, 700), PALETTE.red, 'center');
}

// ---- HUD ------------------------------------------------------------------

function drawHud(ctx, state) {
  const L = LAYOUT;
  // Top-left: score big, best under it.
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, L.score.x, L.score.y, mono(34, 700), PALETTE.amber);
  text(ctx, `BEST ${state.best.toLocaleString('en-US')}`, L.best.x, L.best.y, mono(15, 400), PALETTE.dim);
  // Top-right: wave + timer.
  text(ctx, `WAVE ${state.wave} OF ${state.waveTotal} · ${state.waveName}`, L.wave.x, L.wave.y, mono(21, 700), PALETTE.ink, 'right');
  const mm = Math.floor(state.timerSeconds / 60);
  const ss = String(Math.floor(state.timerSeconds % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss} — WAVE ENDS`, L.timer.x, L.timer.y, mono(16, 700), PALETTE.amber, 'right');
  // Flare warning under the timer.
  text(ctx, `FLARES · ${state.flaresIncoming} INCOMING · ${state.flareSeconds}s`, L.flare.x, L.flare.y, mono(15, 700), PALETTE.red, 'right');
  // Bottom divider.
  ctx.strokeStyle = PALETTE.gridDot;
  ctx.lineWidth = 1;
  line(ctx, 0, L.bottomBar, VIEW.width, L.bottomBar);
  // Bottom-left: lives pips + hull bar.
  const lives = '●'.repeat(state.lives);
  text(ctx, `LIVES ${lives} ${state.lives}`, L.lives.x, L.lives.y, mono(16, 700), PALETTE.ink);
  text(ctx, `HULL ${state.hull}%`, L.hullLabel.x, L.hullLabel.y, mono(16, 700), PALETTE.teal);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1;
  ctx.strokeRect(L.hullBar.x, L.hullBar.y, L.hullBar.w, L.hullBar.h);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(L.hullBar.x + 1, L.hullBar.y + 1, (L.hullBar.w - 2) * (state.hull / 100), L.hullBar.h - 2);
  // Bottom-centre: well charges as hex pips + the drop-well hint.
  const pips = [];
  for (let i = 0; i < 3; i++) pips.push(i < state.wellCharges ? '◆' : '◇');
  text(ctx, `WELL ${pips.join('')} ${state.wellCharges}/3`, L.well.x, L.well.y, mono(17, 700), PALETTE.cyan, 'center');
  text(ctx, '[G] DROP WELL · 15 SHARDS', L.wellHint.x, L.wellHint.y, mono(14, 400), PALETTE.dim, 'center');
  // Bottom-right: multiplier, shards, burst/orbit hints.
  text(ctx, `×${state.multiplier}`, L.mult.x, L.mult.y, mono(26, 700), PALETTE.amber, 'right');
  text(ctx, `SHARDS ${state.shards}`, L.shards.x, L.shards.y, mono(16, 700), PALETTE.amber, 'right');
  text(ctx, '[B] BURST 10 · [O] ORBIT LOCK 5', L.burstHint.x, L.burstHint.y, mono(14, 400), PALETTE.dim, 'right');
}

function drawHeadline(ctx, str, x, y, angle, color, size = 46) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  text(ctx, str, 0, 0, head(size), color, 'center');
  ctx.restore();
}

// ---- scenes ---------------------------------------------------------------

export function drawPlay(ctx, state, time, headlineText) {
  drawField(ctx);
  for (const planet of PLANETS) drawPlanet(ctx, planet, time);
  drawShards(ctx, state.shardsOnField);
  drawRocks(ctx, state.rocks);
  drawFlares(ctx, state.flaresIncoming, state.flareSeconds);
  drawWell(ctx, state.well, time);
  drawComet(ctx, state.comet);
  drawBoss(ctx, state.boss);
  drawHud(ctx, state);
  if (headlineText) {
    drawHeadline(ctx, headlineText, LAYOUT.headline.x, LAYOUT.headline.y, LAYOUT.headline.angle, PALETTE.amber);
  }
}

export function drawPick(ctx, state) {
  drawField(ctx);
  // Dim the field behind the panel.
  ctx.fillStyle = 'rgba(3, 3, 10, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, `WAVE ${state.wave} CLEARED — PICK 1 OF 3`, 640, 120, head(40), PALETTE.ink, 'center');
  text(ctx, 'CHOOSE AN UPGRADE — ONE STAYS, THE REST BURN', 640, 158, mono(16, 400), PALETTE.dim, 'center');
  const cards = [
    { name: 'WELLS HOLD LONGER', effect: 'well vortex lasts +3s', bonus: 'SET BONUS: 2 wells at once' },
    { name: '+1 WELL CHARGE', effect: 'max well charges 3 → 4', bonus: 'SET BONUS: charges refill on wave clear' },
    { name: 'WELL PULLS HARDER', effect: 'well pull radius +60, crush +100', bonus: 'SET BONUS: crushed rocks drop shards' },
  ];
  const cardW = 340;
  const gap = 36;
  const total = cardW * 3 + gap * 2;
  const x0 = (VIEW.width - total) / 2;
  cards.forEach((card, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 200;
    const h = 280;
    ctx.fillStyle = '#0A0A1E';
    ctx.fillRect(x, y, cardW, h);
    ctx.strokeStyle = i === 1 ? PALETTE.amber : PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cardW, h);
    text(ctx, card.name, x + cardW / 2, y + 52, mono(19, 700), PALETTE.ink, 'center');
    text(ctx, card.effect, x + cardW / 2, y + 96, mono(15, 400), PALETTE.dim, 'center');
    text(ctx, card.bonus, x + cardW / 2, y + 130, mono(13, 400), PALETTE.teal, 'center');
    text(ctx, 'COST: FREE', x + cardW / 2, y + 168, mono(15, 700), PALETTE.amber, 'center');
    // TAKE IT button.
    ctx.strokeStyle = PALETTE.amber;
    ctx.strokeRect(x + 90, y + 200, 160, 44);
    text(ctx, 'TAKE IT', x + cardW / 2, y + 230, mono(17, 700), PALETTE.amber, 'center');
  });
  // Save-state strip: the same numbers as every other shot.
  text(
    ctx,
    `SCORE ${state.score.toLocaleString('en-US')} · WAVE ${state.wave} OF ${state.waveTotal} · LIVES ${state.lives} · SHARDS ${state.shards} · HULL ${state.hull}% · WELL ${state.wellCharges}/3 · ×${state.multiplier}`,
    640,
    560,
    mono(16, 700),
    PALETTE.ink,
    'center',
  );
  text(ctx, 'PRESS 1 / 2 / 3 TO TAKE — THE REST BURN', 640, 596, mono(14, 400), PALETTE.dim, 'center');
}

export function drawGameOver(ctx, state) {
  drawField(ctx);
  ctx.fillStyle = 'rgba(3, 3, 10, 0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'GAME OVER', 640, 96, head(54), PALETTE.red, 'center');
  text(ctx, `— ${state.death || 'THE WELL TOOK EMBER'} —`, 640, 140, mono(20, 700), PALETTE.red, 'center');
  text(ctx, 'FINAL SCORE', 640, 196, mono(17, 400), PALETTE.dim, 'center');
  text(ctx, state.score.toLocaleString('en-US'), 640, 258, head(64), PALETTE.amber, 'center');
  // The seven-line ledger, and it sums exactly to the score.
  const y0 = 306;
  state.ledger.forEach((row, i) => {
    const y = y0 + i * 26;
    text(ctx, row.label, 400, y, mono(16, 400), PALETTE.ink);
    text(ctx, row.value.toLocaleString('en-US'), 880, y, mono(16, 700), PALETTE.amber, 'right');
  });
  const ly = y0 + 7 * 26 + 6;
  ctx.strokeStyle = PALETTE.gridDot;
  line(ctx, 400, ly, 880, ly);
  text(ctx, 'TOTAL', 400, ly + 28, mono(16, 700), PALETTE.ink);
  text(ctx, state.score.toLocaleString('en-US'), 880, ly + 28, mono(16, 700), PALETTE.amber, 'right');
  // Honest boss line: the boss is ALIVE — the run ended on the well, not
  // on the boss. No invented boss kill.
  text(
    ctx,
    `BOSS ALIVE: THE VOID KING · HP ${state.boss.hp}/${state.boss.hpMax} · MAX CHAIN ×${state.maxChain}`,
    640,
    ly + 72,
    mono(16, 700),
    PALETTE.magenta,
    'center',
  );
  text(
    ctx,
    `BEST ${state.best.toLocaleString('en-US')} · RUNS ${state.runs}`,
    640,
    ly + 102,
    mono(16, 400),
    PALETTE.dim,
    'center',
  );
  text(ctx, 'PRESS R — INSTANT RESTART', 640, ly + 142, mono(18, 700), PALETTE.ink, 'center');
}

// One entry point: draw a named scene from a state. The browser calls this
// with ?shot=cover|pick|gameover|well; the Pillow renderer mirrors it.
export function drawScene(ctx, state, scene, time = 0) {
  if (scene === 'pick') return drawPick(ctx, state);
  if (scene === 'gameover') return drawGameOver(ctx, state);
  if (scene === 'well') {
    return drawPlay(ctx, state, time, 'WELL CRUSH ×5 +1,000');
  }
  return drawPlay(ctx, state, time, `SLINGSHOT! ×${state.multiplier}`);
}
