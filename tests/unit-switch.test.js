// unit-switch.test.js — switch/plate affinity coverage (TEST.md §4)
import { installLocalStorage, runSuite, assert, assertEq } from './lib.js';
import { allLevels } from '../js/levels.js';
import { Puzzle } from '../js/puzzle.js';
import { Mover } from '../js/entities.js';

function setup(levelId) {
  const level = allLevels().find((l) => l.id === levelId);
  const char = new Mover(level, 'char');
  const shadow = new Mover(level, 'shadow');
  char.spawn(level.start.x, level.start.z);
  shadow.spawn(level.start.x, level.start.z);
  const doorsMap = new Map(level.doors.map((d) => [d.id, false]));
  char.doors = doorsMap;
  shadow.doors = doorsMap;
  const platforms = level.platforms.map((def) => ({ def, pos: { x: def.x, y: 1, z: def.z }, y: 1 }));
  char.platforms = platforms;
  shadow.platforms = platforms;
  const puzzle = new Puzzle(level);
  puzzle.setEntities([char, shadow]);
  char.puzzle = puzzle;
  shadow.puzzle = puzzle;
  return { level, char, shadow, puzzle };
}

export async function main() {
  installLocalStorage();

  return runSuite('Unit: Switch system', [
    ['character cannot press a shadow plate', () => {
      const { level, char, puzzle } = setup('W01-L02'); // S@6,3 -> door
      const plate = level.plates[0];
      assertEq(plate.kind, 'shadow');
      char.pos.set(6.5, 0, 3.5);
      assert(!puzzle.platePressed(6, 3), 'shadow plate ignores character');
    }],
    ['shadow can press a shadow plate', () => {
      const { shadow, puzzle } = setup('W01-L02');
      shadow.pos.set(6.5, 0, 3.5);
      assert(puzzle.platePressed(6, 3), 'shadow plate accepts shadow');
    }],
    ['door locked until linked plate triggered', () => {
      const { puzzle } = setup('W01-L02');
      assert(!puzzle.doors.get('8,3').open, 'door starts closed');
      puzzle.plates[0].triggered = true;
      puzzle.update(1 / 60, 1);
      assert(puzzle.doors.get('8,3').open, 'door opens after trigger');
    }],
    ['switch hold keeps beam off, release re-enables', () => {
      const { level, puzzle } = setup('W03-L01');
      const sw = puzzle.switches[0];
      assert(puzzle.beams[0].on, 'beam starts on');
      // simulate standing on switch
      puzzle.plates = puzzle.plates; // (no-op)
      // force press via helper by placing an entity on the switch
      const t = 5;
      // emulate hold: set activeUntil via update with an entity on the cell
      const probe = new Mover(level, 'char');
      probe.spawn(sw.x, sw.z);
      probe.pos.set(sw.x + 0.5, 0, sw.z + 0.5);
      puzzle.setEntities([probe]);
      puzzle.update(1 / 60, t);
      assert(!puzzle.beams[0].on, 'beam off while held');
      // release
      puzzle.setEntities([]);
      puzzle.update(1 / 60, t + 6);
      assert(puzzle.beams[0].on, 'beam back on after release+timer');
    }],
    ['shadow immune to active beam, character dies', () => {
      const { level, char, shadow, puzzle } = setup('W03-L01');
      char.pos.set(6.5, 0.02, 3.5);
      shadow.pos.set(6.5, 0.02, 3.5);
      puzzle.update(1 / 60, 1);
      assert(char.dead, 'character killed by laser');
      assert(!shadow.dead, 'shadow survives laser');
    }],
  ]);
}
