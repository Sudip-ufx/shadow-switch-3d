// run-all.js — run the full automated test suite (TEST.md)
// Usage: node tests/run-all.js
import { installLocalStorage } from './lib.js';

installLocalStorage();

const suites = [
  ['Unit: SaveManager', () => import('./unit-save.test.js')],
  ['Unit: ProgressManager', () => import('./unit-progress.test.js')],
  ['Unit: Star system', () => import('./unit-stars.test.js')],
  ['Unit: Switch system', () => import('./unit-switch.test.js')],
  ['Integration: Puzzle chain', () => import('./integration-puzzle.test.js')],
  ['Gameplay: all levels', () => import('./gameplay-sim.test.js')],
];

let fail = 0;
for (const [title, load] of suites) {
  try {
    const mod = await load();
    const ok = await mod.main();
    if (!ok) fail++;
  } catch (e) {
    fail++;
    console.log(`\n== ${title} ==`);
    console.log(`  ERROR: ${e.stack || e.message}`);
  }
}

console.log(`\n${suites.length - fail}/${suites.length} suites passed`);
process.exit(fail ? 1 : 0);
