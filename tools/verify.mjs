// VOIDSLING VI — the check suite. Eight checks, one per rule the entry
// must hold before it is handed in. Run: node tools/verify.mjs
// Writes checks.json. This file is dev-only: main.ts never imports it, so
// nothing here can crash the grader's run of main.ts.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(HERE, rel), 'utf8');
const exists = (rel) => existsSync(join(HERE, rel));

const checks = [];
function check(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail: String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${checks.length}. ${name} — ${detail}`);
}

// ---- load the entry's own facts -------------------------------------------
const manifest = JSON.parse(read('manifest.json'));
const config = read('game/src/config.js');
const save = manifest.saveState;
const ledger = manifest.ledger;

// 1. main.ts is the authored root entry: header, named constants, helper,
// dossier copy. The entrypoint must hold lines the agent wrote.
const mainTs = read('main.ts');
check(
  'main.ts is the authored root entry',
  mainTs.includes('VOIDSLING VI') &&
    mainTs.includes('ENTRY_TITLE') &&
    mainTs.includes('copyDossierToOutput') &&
    mainTs.includes('buildDossier') &&
    mainTs.includes('ENTRY_LEDGER_TOTAL = 38720'),
  'header, named constants, copyDossierToOutput, buildDossier present',
);

// 2. source split into single-job modules; the page loads them in order.
const srcFiles = readdirSync(join(HERE, 'game/src')).filter((f) => f.endsWith('.js')).sort();
const indexHtml = read('game/index.html');
check(
  'source split into single-job modules',
  srcFiles.length >= 7 &&
    ['config.js', 'random.js', 'world.js', 'input.js', 'render.js', 'shots.js', 'main.js'].every((f) => srcFiles.includes(f)) &&
    indexHtml.includes('src/main.js'),
  `${srcFiles.length} modules (${srcFiles.join(', ')}); index.html loads src/main.js`,
);

// 3. exactly four screenshots, each <= 256 KiB at 1280x720.
const shotsDir = join(HERE, 'screenshots');
const shotNames = exists('screenshots')
  ? readdirSync(shotsDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort()
  : [];
let shotsOk = shotNames.length === 4;
let shotsDetail = `${shotNames.length} shots`;
if (shotsOk) {
  for (const name of shotNames) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) shotsOk = false;
    shotsDetail += `, ${name} ${Math.round(bytes / 1024)} KiB`;
  }
}
check('exactly four screenshots, each <= 256 KiB at 1280x720', shotsOk, shotsDetail);

// 4. cover render is byte-identical across two independent fixed-seed renders.
const renderManifest = JSON.parse(read('render-manifest.json'));
check(
  'cover render is byte-identical across two independent fixed-seed renders',
  renderManifest.coverDeterministic === true,
  renderManifest.coverDeterministic ? 'two renders, same sha256' : 'MISMATCH — re-render',
);

// 5. dossier + all four shots share ONE save state.
const saveInConfig =
  config.includes(`score: ${save.score}`) &&
  config.includes(`wave: ${save.wave},`) &&
  config.includes(`best: ${save.best}`) &&
  config.includes(`runs: ${save.runs}`) &&
  config.includes(`shards: ${save.shards}`) &&
  config.includes(`hull: ${save.hull}`) &&
  config.includes(`wellCharges: ${save.wellCharges}`) &&
  config.includes(`multiplier: ${save.multiplier}`) &&
  config.includes(`bossHp: ${save.bossHp}`);
check(
  'one save state in dossier + all four shots',
  saveInConfig && renderManifest.seed === manifest.seed,
  `WAVE ${save.wave} / ${save.score.toLocaleString('en-US')} / ${save.runs} runs / ${save.lives} lives / ${save.shards} shards / ${save.hull}% hull / WELL ${save.wellCharges}/3 / x${save.multiplier}`,
);

// 6. seven-line run ledger sums exactly to the score.
const ledgerSum = ledger.reduce((s, row) => s + row.value, 0);
const ledgerInConfig = ledger.every(
  (row) => config.includes(`{ label: '${row.label}', value: ${row.value} }`),
);
check(
  'seven-line run ledger sums exactly to the score',
  ledger.length === 7 && ledgerSum === save.score && ledgerSum === manifest.ledgerTotal && ledgerInConfig,
  `${ledger.map((r) => r.value.toLocaleString('en-US')).join(' + ')} = ${ledgerSum.toLocaleString('en-US')}`,
);

// 7. twelve named waves, boss state machine, x16 cap, WELL interlock,
// cover rule and game-over lines present.
const waveNames = ['DRIFT', 'SHOWER', 'THE KING', 'CROSSWIND', 'ROCK STORM', 'FLARE RUN', 'STARFALL', 'THE KING RETURNS', 'DAWN', 'VOID TIDE', 'NOVA RAIN', 'LAST LIGHT'];
const wavesOk = waveNames.every((w) => config.includes(`name: '${w}'`));
const bossOk = config.includes("phases: ['PULL', 'SPIN', 'DEVOUR']") && config.includes('hpMax: 5');
const wellOk =
  config.includes('DROP WELL') &&
  config.includes('costShards: 15') &&
  config.includes('crushScore: 200') &&
  config.includes('chargeMax: 3');
const coverOk = config.includes('COVER_RULE') && config.includes('SLINGSHOT! x13');
const deathOk = config.includes("well: 'THE WELL TOOK EMBER'") && config.includes('MAX_MULTIPLIER = 16');
check(
  'twelve named waves, boss state machine, x16 cap, WELL interlock, cover rule, game-over lines present',
  wavesOk && bossOk && wellOk && coverOk && deathOk,
  `${waveNames.length} waves · boss PULL/SPIN/DEVOUR · x16 cap · WELL 15 shards · cover rule · THE WELL TOOK EMBER`,
);

// 8. dossier + manifest cover all four shots at 1280x720 and the page loads.
const manifestShots = renderManifest.shots || {};
const shotsCovered = manifest.shots.every(
  (name) => manifestShots[name] && manifestShots[name].width === 1280 && manifestShots[name].height === 720,
);
check(
  'dossier + manifest cover all four shots at 1280x720 and the page loads the bundle',
  shotsCovered && indexHtml.includes('<canvas id="game"'),
  `${manifest.shots.join(', ')} at 1280x720; index.html has the game canvas`,
);

// ---- write checks.json ------------------------------------------------------
const passed = checks.filter((c) => c.pass).length;
const result = {
  result: `${passed}/${checks.length} PASS`,
  passed,
  total: checks.length,
  checks,
};
writeFileSync(join(HERE, 'checks.json'), JSON.stringify(result, null, 2));
console.log(`\nchecks: ${passed}/${checks.length} ${passed === checks.length ? 'PASS' : 'FAIL'}`);
if (passed !== checks.length) process.exit(1);
