// integration-puzzle.test.js — full Per→Shadow→Plate→Door→Character→Exit chain
// (TEST.md §5, §6)
import { installLocalStorage, runSuite, assert, assertEq } from './lib.js';
import { allLevels } from '../js/levels.js';
import { Puzzle } from '../js/puzzle.js';
import { Mover } from '../js/entities.js';
import { Autopilot, aStar } from './sim-test.js';

export async function main() {
  installLocalStorage();

  return runSuite('Integration: Puzzle chain', [
    ['door blocks passage until opened', () => {
      const level = allLevels().find((l) => l.id === 'W01-L02');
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

      // try walking straight into the closed door from the left
      char.pos.set(7.7, 0, 3.5);
      const before = char.pos.x;
      char.step(1 / 60, { x: 1, z: 0, jump: false }, {});
      assert(char.pos.x < 8.4, 'blocked by closed door (x=' + char.pos.x.toFixed(2) + ')');
      assert(before <= char.pos.x + 0.001, 'did not move through');
    }],
    ['full playthrough of W01-L02 with autopilot', () => {
      const level = allLevels().find((l) => l.id === 'W01-L02');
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
      const ai = new Autopilot(level, char, shadow, puzzle);

      let t = 0;
      const dt = 1 / 60;
      let complete = false;
      for (let i = 0; i < 6000 && !complete; i++) {
        t += dt;
        const inp = ai.think(dt);
        char.step(dt, ai.active.kind === 'char' ? inp : { x: 0, z: 0, jump: false }, {});
        shadow.step(dt, ai.active.kind === 'shadow' ? inp : { x: 0, z: 0, jump: false }, {});
        complete = puzzle.update(dt, t).complete;
      }
      assert(complete, 'level completed');
      assert(puzzle.plates[0].triggered, 'shadow plate triggered');
      assert(puzzle.doors.get('8,3').open, 'door opened');
      assert(char.pos.x > 9, 'character passed through the door');
    }],
    ['ais different path is deterministic', () => {
      const level = allLevels().find((l) => l.id === 'W01-L02');
      const pz = new Puzzle(level);
      pz.doors.get('8,3').linkedPlates[0].triggered = true;
      pz.update(0, 1);
      const entity = { kind: 'char' };
      const p1 = aStar(level, pz, 0.5, 6.5, 15.5, 3.5, entity);
      const p2 = aStar(level, pz, 0.5, 6.5, 15.5, 3.5, entity);
      assertEq(JSON.stringify(p1), JSON.stringify(p2), 'same route twice');
      assert(p1 && p1.length > 5, 'route exists');
    }],
  ]);
}
