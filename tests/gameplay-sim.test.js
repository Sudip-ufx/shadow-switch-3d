// gameplay-sim.test.js — all-level gameplay validation (TEST.md §6, §14)
import { installLocalStorage, runSuite, assert } from './lib.js';
import { allLevels } from '../js/levels.js';
import { runLevel } from './sim-test.js';

export async function main() {
  installLocalStorage();

  return runSuite('Gameplay: all levels', [['every level is solvable', () => {
    const results = [];
    for (const lv of allLevels()) {
      const r = runLevel(lv);
      results.push(`${lv.id}:${r.ok ? 'PASS' : 'FAIL'}${r.ok ? '' : ' (' + r.reason + ')'}`);
      assert(r.ok, `level ${lv.id} failed: ${r.reason}`);
    }
    console.log('    ' + results.join('  '));
  }]]);
}
