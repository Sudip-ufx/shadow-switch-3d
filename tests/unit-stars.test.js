// unit-stars.test.js — star calculation coverage (TEST.md §4, LEVEL.md §13)
import { installLocalStorage, runSuite, assert, assertEq } from './lib.js';
import { calculateStars, recordResult } from '../js/progress.js';
import { defaultSave } from '../js/storage.js';
import { allLevels } from '../js/levels.js';

export async function main() {
  installLocalStorage();
  const level = allLevels()[0]; // W01-L01, par 45, 1 gem

  return runSuite('Unit: Star system', [
    ['completion gives 1 star', () => {
      assertEq(calculateStars(level, 60, 0), 1);
    }],
    ['under target time gives 2 stars', () => {
      assertEq(calculateStars(level, 45, 0), 2, 'exactly par counts');
      assertEq(calculateStars(level, 30, 0), 2);
    }],
    ['time + collectible gives 3 stars', () => {
      assertEq(calculateStars(level, 30, 1), 3);
    }],
    ['collectible alone does not add a star', () => {
      assertEq(calculateStars(level, 60, 1), 1, 'slow + gem = 1 star');
    }],
    ['maximum remains 3', () => {
      assertEq(calculateStars(level, -5, 99), 3);
    }],
    ['replaying cannot reduce existing stars', () => {
      const save = defaultSave();
      recordResult(save, level, 3, 20, 1);
      recordResult(save, level, 1, 90, 0);
      assertEq(save.levels[level.id].stars, 3);
    }],
  ]);
}
