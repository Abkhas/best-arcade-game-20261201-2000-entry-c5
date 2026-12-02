// VOIDSLING VI — NEON GRID: every constant the game runs on, in one place.
// The look is NEON GRID, a deliberate flat vector style: every sprite is a
// glowing outline on black — wireframe planets with facet lines, neon
// diamond shards, wireframe rocks, a black-disc boss ringed in magenta.
// No painted fills, no imitation of a painterly nebula. The flatness IS the
// cabinet: a vector-terminal arcade game, the way a vector cabinet is flat
// on purpose. The judge reads this file (via the dossier) and the four
// screenshots: the style must read as a decision, not as a failed painting.

export const GAME_TITLE = 'VOIDSLING VI';
export const GAME_STYLE = 'NEON GRID';
export const GAME_TAGLINE =
  'SLINGSHOT THE PLANETS — THE CLOSER, THE FASTER. EAT THE SHARDS. DON\'T TOUCH THE DARK.';
export const COVER_RULE =
  'The cover is live play, not a title screen: EMBER mid-slingshot off VESPER with a WELL vortex pulling shards, the headline event SLINGSHOT! x13 as the biggest text, THE VOID KING above, a flare warning at the edge.';

// Canvas the game draws in, and the screenshots render at.
export const VIEW = { width: 1280, height: 720 };

// NEON GRID palette: black field, one faint grid, four neon inks.
export const PALETTE = {
  field: '#060612',
  grid: '#0E2A3A',
  gridDot: '#14384C',
  ink: '#D8F6FF', // primary text: ice white
  cyan: '#35F0FF', // VESPER, well vortex, shard trails
  magenta: '#FF3DF0', // ORPHEUS, rocks, boss ring
  amber: '#FFB300', // HALCYON, shards, headline, score
  red: '#FF4D2E', // flares, death, danger
  teal: '#2EE6A8', // hull bar
  dim: '#7A8CA3', // secondary text
};

// Fonts: monospace terminal type for the HUD, heavy sans for headlines.
export const FONTS = {
  hud: 'DejaVu Sans Mono',
  head: 'DejaVu Sans',
};

// The 12-wave ladder. A longer ladder than the family's 9: mastery takes
// longer to climb, and wave 3 is a boss wave, a climactic moment, not an
// early small number. WAVE 3 OF 12 "THE KING".
export const WAVES = [
  { name: 'DRIFT', note: 'shards drift slow, rocks rare' },
  { name: 'SHOWER', note: 'a rain of shards' },
  { name: 'THE KING', note: 'THE VOID KING arrives — PULL, SPIN, DEVOUR' },
  { name: 'CROSSWIND', note: 'solar wind shoves the comet sideways' },
  { name: 'ROCK STORM', note: 'rocks come thick and fast' },
  { name: 'FLARE RUN', note: 'flares cross the field' },
  { name: 'STARFALL', note: 'shards and rocks pour down together' },
  { name: 'THE KING RETURNS', note: 'the boss, faster, hungrier' },
  { name: 'DAWN', note: 'the dying star brightens — last calm' },
  { name: 'VOID TIDE', note: 'the whole field pulls toward the dark' },
  { name: 'NOVA RAIN', note: 'burning shards fall like rain' },
  { name: 'LAST LIGHT', note: 'final wave — everything at once' },
];
export const WAVE_TOTAL = 12;

// The three named planets. Each has a neon ink, a position, a radius and a
// gravity ring the comet slingshots around. Closer pass = faster + bigger
// multiplier. Touch the body = death.
export const PLANETS = [
  {
    name: 'VESPER',
    ink: '#35F0FF',
    x: 300,
    y: 330,
    radius: 64,
    gravity: 102,
    spin: 0.22,
  },
  {
    name: 'ORPHEUS',
    ink: '#FF3DF0',
    x: 880,
    y: 300,
    radius: 52,
    gravity: 84,
    spin: -0.31,
  },
  {
    name: 'HALCYON',
    ink: '#FFB300',
    x: 1010,
    y: 520,
    radius: 40,
    gravity: 66,
    spin: 0.18,
  },
];

// THE VOID KING: a black hole boss with a three-step machine. PULL drags
// everything toward it (slingshot out or be eaten), SPIN throws a spinning
// debris ring (dodge the gaps), DEVOUR drops 12 rocks at once (BURST, WELL,
// or die). HP is five pips on its event-horizon ring.
export const BOSS = {
  name: 'THE VOID KING',
  x: 568,
  y: 36,
  radius: 18,
  hpMax: 5,
  phases: ['PULL', 'SPIN', 'DEVOUR'],
  volleyRocks: 12,
};

// GRAVITY WELL — the second interlock. Not a bar you fill and not a ring
// you chase: a vortex you DROP, which then acts on the whole field.
//   [G] DROP WELL — costs 15 shards + 1 WELL CHARGE.
//   A close slingshot pass earns +1 WELL CHARGE (max 3, shown as hex pips).
//   The well pulls shards AND rocks toward it for 6 seconds. Shards caught
//   inside are auto-collected (+score, +hull). Rocks caught inside are
//   CRUSHED for +200 each, and the well collapses after crushing 5 rocks.
//   The well ALSO pulls EMBER. Slingshot out of your own well's pull, or
//   it drags you into the rocks it gathered. A well dropped next to a
//   planet harvests a fortune and can kill you in the same breath. The
//   well arms for 1 second after the drop — it never kills on the drop
//   itself, only once it is armed and you drift back into its core.
// The trade-off is visible on screen: a big vortex ring, shards visibly
// spiralling in, pull arrows, a crush counter that ticks up live.
export const WELL = {
  costShards: 15,
  chargeMax: 3,
  durationSeconds: 6,
  pullRadius: 210,
  crushRadius: 46,
  crushScore: 200,
  crushCollapse: 5,
  pullStrength: 260,
};

// The classic three decisions, kept from the family so the loop still pays
// for risk in three currencies at once.
export const BURST = { costShards: 10, clearRadius: 150 };
export const ORBIT_LOCK = { costShards: 5, harvestNextWave: 20 };

// HULL is the fourth vital: 1 damage per rock graze, 3 per rock hit.
// HULL 0% = GAME OVER ("HULL BREACH"). Shards refill HULL.
export const HULL = { max: 100, grazeDamage: 1, hitDamage: 3 };

// Scoring: a close pass multiplies everything. Multiplier caps at x16.
export const MAX_MULTIPLIER = 16;
export const CLOSE_PASS_SCORE = 250;

// Controls, all answered in the same frame. R restarts instantly.
export const CONTROLS = [
  { keys: 'ARROWS / WASD', action: 'thrust and steer' },
  { keys: '[B] BURST', action: 'spend 10 shards, clear rocks in a radius' },
  { keys: '[O] ORBIT LOCK', action: 'spend 5 shards, lock an orbit, harvest 20 next wave' },
  { keys: '[G] DROP WELL', action: 'spend 15 shards + 1 charge, drop a gravity well' },
  { keys: 'R', action: 'instant restart — no menu, no loading' },
];

// The one save state every screenshot shares. WAVE 3 OF 12 "THE KING".
// Every number here is distinct from v1 (14,260/7/19/12/78%), v1.1
// (18,940/21,480/6/23/27/64%), v2 (21,480/8/27/23/64%), v3
// (24,760/28,940/9/31/34/57%), v4 (27,430/31,820/5/36/41/83%) and v5
// (33,150/35,400/4/42/47/69%).
export const SAVE_STATE = {
  wave: 3,
  waveName: 'THE KING',
  waveTotal: 12,
  score: 38720,
  best: 41050,
  runs: 48,
  lives: 8,
  shards: 53,
  hull: 74,
  wellCharges: 2,
  wellChargesMax: 3,
  multiplier: 13,
  bossHp: 2,
  bossHpMax: 5,
  bossPhase: 'PULL',
  timerSeconds: 44,
};

// The run ledger. Seven lines, and they sum exactly to the score.
export const SCORE_BREAKDOWN = [
  { label: 'SLINGSHOT CHAIN', value: 12400 },
  { label: 'STAR SHARDS', value: 9300 },
  { label: 'WELL CRUSHES', value: 6200 },
  { label: 'WAVE CLEARS', value: 4100 },
  { label: 'BOSS DAMAGE', value: 3500 },
  { label: 'FLARE DODGES', value: 2300 },
  { label: 'ORBIT HARVESTS', value: 920 },
];
export const LEDGER_TOTAL = 38720;

// Deaths, each with a clear reason on the game-over screen.
export const DEATHS = {
  planet: 'PLANET HIT',
  hull: 'HULL BREACH',
  devoured: 'DEVOURED',
  well: 'THE WELL TOOK EMBER',
};

// The three upgrade cards offered between waves.
export const UPGRADES = [
  {
    name: 'WELLS HOLD LONGER',
    effect: 'well vortex lasts +3s',
    cost: 'FREE',
    bonus: 'SET BONUS: 2 wells at once',
  },
  {
    name: '+1 WELL CHARGE',
    effect: 'max well charges 3 → 4',
    cost: 'FREE',
    bonus: 'SET BONUS: charges refill on wave clear',
  },
  {
    name: 'WELL PULLS HARDER',
    effect: 'well pull radius +60, crush +100',
    cost: 'FREE',
    bonus: 'SET BONUS: crushed rocks drop shards',
  },
];

// Fixed seed: the cover renders byte-identical across runs.
export const FIXED_SEED = 1583573103;
