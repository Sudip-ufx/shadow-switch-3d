// unit-progress.test.js — ProgressManager coverage (TEST.md §4, §5)
import { installLocalStorage, runSuite, assert, assertEq } from './lib.js';
import { defaultSave } from '../js/storage.js';
import {
  calculateStars, getStars, totalStars, worldStars,
  isUnlocked, lastUnlockedLevel, recordResult,
} from '../js/progress.js';
import { allLevels } from '../js/levels.js';

export async function main() {
  installLocalStorage();
  const levels = allLevels();
  const save = defaultSave();
  const byId = (id) => levels.find((l) => l.id === id);

  return runSuite('Unit: ProgressManager', [
    ['first level always unlocked', () => {
      assert(isUnlocked(save, levels, 'W01-L01'), 'W01-L01 open');
      assert(!isUnlocked(save, levels, 'W01-L02'), 'L02 locked until L01 beaten');
    }],
    ['sequential unlock within world', () => {
      recordResult(save, byId('W01-L01'), 1, 40, 0);
      assert(isUnlocked(save, levels, 'W01-L02'));
      assert(!isUnlocked(save, levels, 'W01-L05'), 'L05 still locked');
      recordResult(save, byId('W01-L02'), 2, 70, 0);
      recordResult(save, byId('W01-L03'), 2, 90, 0);
      recordResult(save, byId('W01-L04'), 2, 75, 0);
      assert(isUnlocked(save, levels, 'W01-L05'));
      recordResult(save, byId('W01-L05'), 1, 130, 0);
      assert(isUnlocked(save, levels, 'W01-C01'), 'challenge unlocks after L05');
    }],
    ['world 2 locked until 4 stars', () => {
      assert(!isUnlocked(save, levels, 'W02-L01'), 'W2 locked at <4 stars');
      recordResult(save, byId('W01-C01'), 3, 120, 1);
      assert(totalStars(save) >= 4, 'now >=4 stars');
      assert(isUnlocked(save, levels, 'W02-L01'), 'W2 unlocks');
    }],
    ['world 3 locked until 9 stars', () => {
      assert(!isUnlocked(save, levels, 'W03-L01'), 'W3 locked');
      // simulate enough stars: set every W1/W2 level 3 stars through recordResult
      for (const l of levels) {
        if (l.world <= 2) recordResult(save, l, 3, 10, 1);
      }
      assert(totalStars(save) >= 9);
      assert(isUnlocked(save, levels, 'W03-L01'), 'W3 unlocks');
    }],
    ['star storage and world totals', () => {
      assertEq(getStars(save, 'W01-L01'), 3);
      assertEq(worldStars(save, 1, levels), 18, 'six levels x 3 stars');
      assertEq(worldStars(save, 2, levels), 18);
    }],
    ['lastUnlockedLevel returns next to play', () => {
      const fresh = defaultSave();
      assertEq(lastUnlockedLevel(fresh, levels), 'W01-L01');
      recordResult(fresh, byId('W01-L01'), 2, 40, 0);
      assertEq(lastUnlockedLevel(fresh, levels), 'W01-L02');
    }],
    ['duplicate completion does not reduce', () => {
      const s2 = defaultSave();
      recordResult(s2, byId('W01-L01'), 3, 20, 1);
      recordResult(s2, byId('W01-L01'), 1, 500, 0);
      assertEq(getStars(s2, 'W01-L01'), 3, 'stars kept');
      assertEq(s2.levels['W01-L01'].gem, true, 'gem kept');
      assertEq(s2.levels['W01-L01'].best, 20, 'best time kept');
    }],
  ]);
}
