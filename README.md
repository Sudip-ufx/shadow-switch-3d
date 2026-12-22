# Shadow Shift 3D

A 3D puzzle-platformer: switch control between a **character** and its **shadow** to solve compact puzzles and reach the exit.

18 levels (6 per world) with a spec difficulty curve:

- **World 1 – Forgotten Temple** (W01-L01…C01): movement, switching, pressure plates, doors, timed door, chains
- **World 2 – Underground Factory** (W02-L01…C01): conveyor belts, moving platforms, timing, shadow-held switches
- **World 3 – Neon Ruins** (W03-L01…C01): lasers, timed switches, platform+laser combos, multi-dependency puzzles

## Play

Open `index.html` in any modern browser (mobile-first, works on Android WebView / Chrome / Safari). No build step, no dependencies beyond the vendored Three.js (`js/three.module.min.js`).

Or run a static server:

```bash
python3 -m http.server 8123
# open http://127.0.0.1:8123/
```

## Controls

- Left joystick — move (character walks/jumps; shadow glides, immune to lasers, can cross gaps)
- ⤒ — jump (character only)
- ⇄ — switch between Character and Shadow
- Pause menu — restart, settings, quit

## Levels & data

All levels are data-driven (`js/levels.js`): a character grid plus plates, doors, switches, lasers, and moving-platform definitions. New levels can be added without touching engine code. Map legend is at the top of that file.

## Mechanics

- **Pressure plates**: `P` (character), `S` (shadow), `A` (any). Triggering all linked plates opens the linked door permanently.
- **Timed switches**: `T` — hold to keep linked lasers/doors open; release and they revert after the timer.
- **Lasers**: `|` / `-` — lethal to the character, harmless to the shadow.
- **Conveyors**: `> < ^ v` push entities.
- **Moving platforms**: carry anything standing on them.
- **Stars** (LEVEL.md §13): 1 for completing, 2 if under par time, 3 if under par **and** all gems collected. Stars unlock worlds (4★ for World 2, 9★ for World 3).

## Tests

```bash
node tests/run-all.js
```

Full automated suite (TEST.md): unit tests for SaveManager (corruption, versioning, v1→v2 migration), ProgressManager (unlock rules, world gates), star calculation, switch/plate affinity; integration tests for the full plate→door→exit chain; and a gameplay suite where a headless autopilot (A* + real physics) plays **all 18 levels**. `node tests/trace.js <level-id>` prints a step-by-step trace.

## Project layout

```
index.html          UI shell, HUD, menus, styles
manifest.json       PWA manifest
js/
  main.js           bootstrap
  game.js           game loop, scene, state machine
  world.js          Three.js level geometry
  entities.js       character/shadow physics
  puzzle.js         plates/doors/switches/lasers/gems
  camera.js         third-person follow camera
  ui.js             screens, HUD, touch controls, settings
  audio.js          synthesized SFX/music (no assets)
  storage.js        versioned save data (localStorage, v1 migration)
  progress.js       star/unlock logic (pure, tested)
  levels.js         level data + parser (18 levels)
tests/
  run-all.js        test runner (all suites)
  unit-save.test.js unit-progress.test.js
  unit-stars.test.js unit-switch.test.js
  integration-puzzle.test.js
  gameplay-sim.test.js  autopilot plays all 18 levels
  sim-test.js       autopilot engine (A* + physics)
  trace.js          single-level debug trace
```
