// unit-save.test.js — SaveManager coverage (TEST.md §4, §9)
import { installLocalStorage, runSuite, assert, assertEq } from './lib.js';
import { loadSave, writeSave, resetProgress, defaultSave, SAVE_VERSION } from '../js/storage.js';

export async function main() {
  installLocalStorage();

  return runSuite('Unit: SaveManager', [
    ['fresh save creation', () => {
      const s = loadSave();
      assertEq(s.version, SAVE_VERSION, 'version');
      assertEq(Object.keys(s.levels).length, 0, 'empty levels');
      assertEq(s.settings.music, true, 'default music');
    }],
    ['save write/load roundtrip', () => {
      const s = loadSave();
      s.levels['W01-L01'] = { stars: 2, gem: true, best: 30.5 };
      writeSave(s);
      const loaded = loadSave();
      assertEq(loaded.levels['W01-L01'].stars, 2);
      assertEq(loaded.levels['W01-L01'].gem, true);
      assertEq(loaded.levels['W01-L01'].best, 30.5);
    }],
    ['corrupted save falls back safely', () => {
      localStorage.setItem('shadowshift3d_save_v1', '{not json!!');
      const s = loadSave();
      assertEq(s.version, SAVE_VERSION);
      assertEq(Object.keys(s.levels).length, 0);
    }],
    ['malformed save object falls back safely', () => {
      localStorage.setItem('shadowshift3d_save_v1', JSON.stringify({ foo: 'bar' }));
      const s = loadSave();
      assertEq(s.version, SAVE_VERSION);
      assertEq(Object.keys(s.levels).length, 0);
    }],
    ['v1 save migrates level ids', () => {
      localStorage.setItem('shadowshift3d_save_v1', JSON.stringify({
        version: 1,
        levels: { 'w1-1': { stars: 3, gem: true, best: 10 }, 'w3-2': { stars: 1 } },
        settings: { music: false },
      }));
      const s = loadSave();
      assertEq(s.version, SAVE_VERSION, 'version bumped');
      assertEq(s.levels['W01-L01'].stars, 3, 'old id mapped');
      assertEq(s.levels['W03-L05'].stars, 1, 'second old id mapped');
      assertEq(s.settings.music, false, 'settings preserved');
    }],
    ['reset progress clears levels', () => {
      const s = loadSave();
      s.levels['W01-L01'] = { stars: 3 };
      resetProgress(s);
      assertEq(Object.keys(s.levels).length, 0);
    }],
    ['missing save creates default', () => {
      localStorage.clear();
      const s = loadSave();
      assertEq(s.settings.controlSize, 'M');
    }],
  ]);
}
