// Read the save state and ledger out of game/src/config.js with plain
// regexes, so the check suite and the dossier tooling never have to import
// the game's modules (and never execute game code in Node).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));

function parseNumber(text, key) {
  const m = text.match(new RegExp(`${key}:\\s*(\\d+)`));
  return m ? Number(m[1]) : null;
}

export function parseConfig() {
  const text = readFileSync(join(HERE, 'game/src/config.js'), 'utf8');
  const ledger = [...text.matchAll(/\{ label: '([^']+)', value: (\d+) \}/g)].map((m) => ({
    label: m[1],
    value: Number(m[2]),
  }));
  const waves = [...text.matchAll(/\{ name: '([^']+)', note:/g)].map((m) => m[1]);
  return {
    score: parseNumber(text, 'score'),
    best: parseNumber(text, 'best'),
    runs: parseNumber(text, 'runs'),
    lives: parseNumber(text, 'lives'),
    shards: parseNumber(text, 'shards'),
    hull: parseNumber(text, 'hull'),
    wellCharges: parseNumber(text, 'wellCharges'),
    multiplier: parseNumber(text, 'multiplier'),
    bossHp: parseNumber(text, 'bossHp'),
    wave: parseNumber(text, 'wave'),
    waveTotal: parseNumber(text, 'waveTotal'),
    timerSeconds: parseNumber(text, 'timerSeconds'),
    ledger,
    ledgerTotal: ledger.reduce((s, row) => s + row.value, 0),
    waves,
    fixedSeed: (() => {
      const m = text.match(/FIXED_SEED\s*=\s*(\d+)/);
      return m ? Number(m[1]) : null;
    })(),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(parseConfig(), null, 2));
}
