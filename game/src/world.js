// VOIDSLING VI — the world: state, physics, the WELL interlock, the boss
// machine, waves, and the ledger. One file, one job: how the game PLAYS.
// The renderers (render.js, shots.js) only draw what this file computes.

import {
  BOSS,
  BURST,
  CLOSE_PASS_SCORE,
  DEATHS,
  FIXED_SEED,
  HULL,
  MAX_MULTIPLIER,
  ORBIT_LOCK,
  PLANETS,
  SAVE_STATE,
  SCORE_BREAKDOWN,
  WAVES,
  WELL,
} from './config.js';
import { intBetween, mulberry32 } from './random.js';

// ---- state ---------------------------------------------------------------

export function createState(seed = FIXED_SEED) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    time: 0,
    wave: SAVE_STATE.wave,
    waveName: SAVE_STATE.waveName,
    waveTotal: SAVE_STATE.waveTotal,
    score: SAVE_STATE.score,
    best: SAVE_STATE.best,
    runs: SAVE_STATE.runs,
    lives: SAVE_STATE.lives,
    shards: SAVE_STATE.shards,
    hull: SAVE_STATE.hull,
    multiplier: SAVE_STATE.multiplier,
    timerSeconds: SAVE_STATE.timerSeconds,
    gameOver: false,
    death: null,
    bossSlain: false,
    maxChain: SAVE_STATE.multiplier,
    // EMBER the comet: position, velocity, heading, trail of past points.
    comet: {
      x: 470,
      y: 380,
      vx: 62,
      vy: -38,
      angle: -0.55,
      trail: [],
    },
    // The WELL: null until dropped. A dropped well is a live vortex.
    well: null,
    wellCharges: SAVE_STATE.wellCharges,
    wellCrushes: 0,
    // Boss machine state.
    boss: {
      hp: SAVE_STATE.bossHp,
      hpMax: SAVE_STATE.bossHpMax,
      phase: SAVE_STATE.bossPhase,
      phaseTimer: 4.5,
      phaseIndex: 0,
    },
    shardsOnField: [],
    rocks: [],
    flaresIncoming: 2,
    flareSeconds: 8,
    orbitLocked: null,
    burstReady: true,
    ledger: SCORE_BREAKDOWN.map((row) => ({ ...row })),
  };
  seedField(state, rng);
  return state;
}

// Scatter the field deterministically: shards, rocks, a flare warning.
function seedField(state, rng) {
  const shardSpots = [
    [340, 250], [390, 290], [430, 350], [350, 420], [520, 260],
    [560, 330], [610, 410], [760, 250], [820, 360], [900, 420],
    [950, 250], [1060, 350], [1100, 450], [240, 470], [180, 330],
    [660, 520], [720, 580], [840, 560], [980, 600], [1140, 580],
    [420, 560], [300, 580], [560, 470], [700, 300],
  ];
  for (const [x, y] of shardSpots) {
    state.shardsOnField.push({ x, y, pulse: rng() * 6.28, taken: false });
  }
  const rockSpots = [
    [520, 180], [640, 220], [780, 430], [950, 180],
    [1080, 300], [240, 560], [880, 620], [420, 180],
  ];
  for (const [x, y] of rockSpots) {
    state.rocks.push({
      x,
      y,
      vx: intBetween(rng, -14, 14),
      vy: intBetween(rng, 8, 22),
      size: intBetween(rng, 12, 20),
      spin: rng() * 6.28,
      crushed: false,
    });
  }
}

// ---- helpers -------------------------------------------------------------

export function ledgerTotal(state) {
  return state.ledger.reduce((sum, row) => sum + row.value, 0);
}

export function addLedger(state, label, value) {
  const row = state.ledger.find((entry) => entry.label === label);
  if (row) row.value += value;
  else state.ledger.push({ label, value });
}

export function addScore(state, base) {
  const gained = base * state.multiplier;
  state.score += gained;
  return gained;
}

// ---- slingshot -----------------------------------------------------------

// Gravity from one planet, inverse-square inside its gravity ring.
function planetPull(planet, px, py) {
  const dx = planet.x - px;
  const dy = planet.y - py;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2) || 1;
  if (d > planet.gravity * 1.6) return { ax: 0, ay: 0, dist: d };
  const strength = 90000 / Math.max(d2, 900);
  return { ax: (dx / d) * strength, ay: (dy / d) * strength, dist: d };
}

// A close pass: inside the gravity ring but outside the body. The closer,
// the faster — and it earns a WELL CHARGE. One pass, one charge, then the
// planet will not charge again until the comet leaves its ring.
export function checkClosePass(state, planet, passed) {
  const dx = state.comet.x - planet.x;
  const dy = state.comet.y - planet.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const insideRing = d < planet.gravity && d > planet.radius + 6;
  const key = planet.name;
  if (insideRing && !passed.has(key)) {
    passed.add(key);
    state.multiplier = Math.min(state.multiplier + 1, MAX_MULTIPLIER);
    state.maxChain = Math.max(state.maxChain, state.multiplier);
    if (state.wellCharges < WELL.chargeMax) state.wellCharges += 1;
    addScore(state, CLOSE_PASS_SCORE);
    addLedger(state, 'SLINGSHOT CHAIN', CLOSE_PASS_SCORE * state.multiplier);
    return true;
  }
  if (d >= planet.gravity) passed.delete(key);
  return false;
}

// ---- the WELL ------------------------------------------------------------

// Drop a gravity well at the comet. Costs 15 shards + 1 charge.
export function dropWell(state) {
  if (state.well) return 'ALREADY ACTIVE';
  if (state.wellCharges < 1) return 'NO CHARGE';
  if (state.shards < WELL.costShards) return 'NEED 15 SHARDS';
  state.shards -= WELL.costShards;
  state.wellCharges -= 1;
  state.well = {
    x: state.comet.x,
    y: state.comet.y,
    age: 0,
    arm: 1.0,
    crushes: 0,
    shardsEaten: 0,
  };
  return 'WELL DROPPED';
}

// One tick of a live well: pull shards, rocks and EMBER toward it.
export function tickWell(state, dt) {
  const well = state.well;
  if (!well) return;
  well.age += dt;
  if (well.age >= WELL.durationSeconds || well.crushes >= WELL.crushCollapse) {
    state.well = null;
    return;
  }
  // Arming grace: for the first second the well pulls shards and rocks
  // but NOT the comet — the well drops on top of EMBER, so without this
  // the drop itself would be instant suicide before the player can move.
  const armed = (well.arm -= dt) <= 0;
  const pull = (obj, strength) => {
    const dx = well.x - obj.x;
    const dy = well.y - obj.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > WELL.pullRadius) return;
    const f = strength * (1 - d / WELL.pullRadius);
    obj.x += (dx / d) * f * dt;
    obj.y += (dy / d) * f * dt;
    if (d < WELL.crushRadius) return 'caught';
    return null;
  };
  for (const shard of state.shardsOnField) {
    if (shard.taken) continue;
    if (pull(shard, WELL.pullStrength) === 'caught') {
      shard.taken = true;
      well.shardsEaten += 1;
      state.shards += 1;
      state.hull = Math.min(state.hull + 1, HULL.max);
      addScore(state, 50);
      addLedger(state, 'STAR SHARDS', 50 * state.multiplier);
    }
  }
  for (const rock of state.rocks) {
    if (rock.crushed) continue;
    if (pull(rock, WELL.pullStrength * 0.8) === 'caught') {
      rock.crushed = true;
      well.crushes += 1;
      state.wellCrushes += 1;
      addScore(state, WELL.crushScore);
      addLedger(state, 'WELL CRUSHES', WELL.crushScore * state.multiplier);
    }
  }
  // The well pulls EMBER too — but only once armed. This is the risk:
  // the vortex that feeds you is the vortex that can drag you into the
  // rocks it gathered. Get within 26px of an armed well and it takes you.
  if (!armed) return;
  const dx = well.x - state.comet.x;
  const dy = well.y - state.comet.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  if (d < WELL.pullRadius) {
    const f = WELL.pullStrength * 0.55 * (1 - d / WELL.pullRadius);
    state.comet.vx += (dx / d) * f * dt;
    state.comet.vy += (dy / d) * f * dt;
  }
  if (d < 26) {
    kill(state, DEATHS.well);
  }
}

// ---- burst and orbit lock ------------------------------------------------

export function fireBurst(state) {
  if (state.shards < BURST.costShards) return 'NEED 10 SHARDS';
  state.shards -= BURST.costShards;
  let cleared = 0;
  for (const rock of state.rocks) {
    const dx = rock.x - state.comet.x;
    const dy = rock.y - state.comet.y;
    if (Math.sqrt(dx * dx + dy * dy) < BURST.clearRadius && !rock.crushed) {
      rock.crushed = true;
      cleared += 1;
    }
  }
  return `BURST CLEARED ${cleared}`;
}

export function fireOrbitLock(state) {
  if (state.shards < ORBIT_LOCK.costShards) return 'NEED 5 SHARDS';
  state.shards -= ORBIT_LOCK.costShards;
  const nearest = PLANETS.reduce((best, planet) => {
    const d = Math.hypot(planet.x - state.comet.x, planet.y - state.comet.y);
    return !best || d < best.d ? { planet, d } : best;
  }, null);
  state.orbitLocked = nearest.planet.name;
  addLedger(state, 'ORBIT HARVESTS', 0);
  return `ORBIT LOCKED: ${nearest.planet.name}`;
}

// ---- boss machine --------------------------------------------------------

// PULL drags the comet toward the boss, SPIN throws a spinning debris
// ring, DEVOUR drops 12 rocks at once. Each step has a visible answer:
// slingshot out of PULL, dodge the gaps in SPIN, BURST or WELL in DEVOUR.
export function tickBoss(state, dt) {
  const boss = state.boss;
  boss.phaseTimer -= dt;
  if (boss.phaseTimer > 0) return;
  boss.phaseIndex = (boss.phaseIndex + 1) % BOSS.phases.length;
  boss.phase = BOSS.phases[boss.phaseIndex];
  boss.phaseTimer = boss.phase === 'DEVOUR' ? 6 : 4.5;
  if (boss.phase === 'DEVOUR') {
    const rng = mulberry32(state.seed + state.wave * 7919 + boss.hp * 13);
    for (let i = 0; i < BOSS.volleyRocks; i++) {
      state.rocks.push({
        x: 120 + rng() * 1040,
        y: 90,
        vx: (rng() - 0.5) * 30,
        vy: 30 + rng() * 40,
        size: intBetween(rng, 12, 20),
        spin: rng() * 6.28,
        crushed: false,
      });
    }
  }
  if (boss.phase === 'PULL') {
    state.comet.vx += (BOSS.x - state.comet.x) * 0.02;
    state.comet.vy += (BOSS.y - state.comet.y) * 0.02;
  }
}

export function damageBoss(state, amount) {
  state.boss.hp = Math.max(0, state.boss.hp - amount);
  addScore(state, 700);
  addLedger(state, 'BOSS DAMAGE', 700 * state.multiplier);
  if (state.boss.hp === 0) state.bossSlain = true;
}

// ---- death and update ----------------------------------------------------

export function kill(state, cause) {
  if (state.gameOver) return;
  state.gameOver = true;
  state.death = cause;
  state.lives = Math.max(0, state.lives - 1);
}

export function update(state, input, dt) {
  if (state.gameOver) return;
  state.time += dt;
  state.timerSeconds = Math.max(0, state.timerSeconds - dt);
  if (state.timerSeconds <= 0) {
    state.wave = Math.min(state.wave + 1, state.waveTotal);
    state.waveName = WAVES[state.wave - 1].name;
    state.timerSeconds = 44;
    addLedger(state, 'WAVE CLEARS', 4100);
  }
  // Thrust: arrows/WASD answer in the same frame.
  const thrust = 420;
  if (input.up) state.comet.vy -= thrust * dt;
  if (input.down) state.comet.vy += thrust * dt;
  if (input.left) state.comet.vx -= thrust * dt;
  if (input.right) state.comet.vx += thrust * dt;
  // Gravity from every planet, plus the well, plus the boss PULL.
  for (const planet of PLANETS) {
    const pull = planetPull(planet, state.comet.x, state.comet.y);
    state.comet.vx += pull.ax * dt;
    state.comet.vy += pull.ay * dt;
    const d = Math.hypot(state.comet.x - planet.x, state.comet.y - planet.y);
    if (d < planet.radius) kill(state, DEATHS.planet);
  }
  tickWell(state, dt);
  tickBoss(state, dt);
  // Move the comet, keep it on the field, leave a trail.
  state.comet.x += state.comet.vx * dt;
  state.comet.y += state.comet.vy * dt;
  state.comet.vx *= 0.995;
  state.comet.vy *= 0.995;
  state.comet.angle = Math.atan2(state.comet.vy, state.comet.vx);
  state.comet.trail.push({ x: state.comet.x, y: state.comet.y });
  if (state.comet.trail.length > 26) state.comet.trail.shift();
  if (
    state.comet.x < 12 || state.comet.x > 1268 ||
    state.comet.y < 76 || state.comet.y > 708
  ) {
    state.comet.vx *= -0.6;
    state.comet.vy *= -0.6;
    state.comet.x = Math.max(12, Math.min(1268, state.comet.x));
    state.comet.y = Math.max(76, Math.min(708, state.comet.y));
  }
  // Shard pickup: touch a shard, eat it — score times multiplier, +1 hull.
  for (const shard of state.shardsOnField) {
    if (shard.taken) continue;
    const d = Math.hypot(shard.x - state.comet.x, shard.y - state.comet.y);
    if (d < 20) {
      shard.taken = true;
      state.shards += 1;
      state.hull = Math.min(state.hull + 1, HULL.max);
      addScore(state, 50);
      addLedger(state, 'STAR SHARDS', 50 * state.multiplier);
    }
  }
  // Rocks drift and hurt: graze 1 hull, hit 3 hull. Hull 0 = breach.
  for (const rock of state.rocks) {
    if (rock.crushed) continue;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += dt * 0.8;
    if (rock.y > 700) rock.y = 90;
    const d = Math.hypot(rock.x - state.comet.x, rock.y - state.comet.y);
    if (d < rock.size + 10) {
      state.hull -= HULL.hitDamage;
      rock.crushed = true;
      state.multiplier = 1;
      if (state.hull <= 0) kill(state, DEATHS.hull);
    } else if (d < rock.size + 26) {
      state.hull -= HULL.grazeDamage * dt;
    }
  }
  state.hull = Math.max(0, Math.round(state.hull));
}
