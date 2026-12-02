# VOIDSLING VI — NEON GRID

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Abkhas/best-arcade-game-20261201-2000-entry-c5/rank.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Abkhas/best-arcade-game-20261201-2000-entry-c5/reward.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)

Pilot the comet EMBER through a collapsing star system. Slingshot around the
planets — the closer you pass a gravity ring, the faster you fly and the
bigger your multiplier. Touch a planet and you die.

**One rule, ten seconds:** SLINGSHOT THE PLANETS — THE CLOSER, THE FASTER.
EAT THE SHARDS. DON'T TOUCH THE DARK.

## The second system — GRAVITY WELL

Every close slingshot pass earns a WELL CHARGE (max 3). Press **[G] DROP WELL**
(15 shards) to drop a gravity vortex where you are. The well pulls shards
and rocks toward it for 6 seconds: shards caught inside are auto-collected,
rocks caught inside are CRUSHED for +200 each, and the well collapses after
crushing 5 rocks. The well also pulls EMBER — slingshot out of your own
well's pull, or it drags you into the rocks it gathered. A well dropped next
to a planet harvests a fortune and can kill you in the same breath.

## The look — NEON GRID

A deliberate flat vector look: every sprite is a glowing outline on black —
wireframe planets with facet lines, neon diamond shards, wireframe rocks, a
black-disc boss ringed in magenta. No painted fills, no imitation of a
painterly nebula. The flatness IS the cabinet: a vector-terminal arcade game.

## Play

- Arrows / WASD — thrust and steer (same-frame response)
- **[B] BURST** — spend 10 shards, clear rocks in a radius
- **[O] ORBIT LOCK** — spend 5 shards, lock an orbit and harvest next wave
- **[G] DROP WELL** — spend 15 shards + 1 charge, drop a gravity well
- **R** — instant restart, no menu, no loading

WAVE 3 OF 12 "THE KING" · SCORE 38,720 · BEST 41,050 · RUNS 48 · LIVES 8 ·
SHARDS 53 · HULL 74% · WELL 2/3 · ×13 · BOSS HP 2/5 · 0:44

Run it: `node tools/serve.mjs`, then open http://localhost:8080 (game at
`game/index.html`, no network requests, no build step).
Hand it in: `MAKEFUN_OUTPUT_DIR=out node main.ts`.
