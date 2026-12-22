// trace.js — debug a single level run
import { allLevels } from '../js/levels.js';
import { Mover } from '../js/entities.js';
import { Puzzle } from '../js/puzzle.js';
import { Autopilot } from './sim-test.js';

const levels = allLevels();
const level = levels.find((l) => l.id === (process.argv[2] || 'w1-2'));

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
const ai = new Autopilot(level, char, shadow, puzzle);

let t = 0;
const dt = 1 / 60;
const platPos = (def, time) => {
  const x = ((time * def.speed + def.phase) % 1 + 1) % 1;
  const offset = (Math.sin(x * Math.PI * 2) * 0.5 + 0.5) * def.span;
  return def.axis === 'x' ? { x: def.x + offset, z: def.z } : { x: def.x, z: def.z + offset };
};

for (let i = 0; i < 12000; i++) {
  t += dt;
  for (const p of platforms) { const pos = platPos(p.def, t); p.pos = { x: pos.x, y: p.y, z: pos.z }; }
  const inp = ai.think(dt);
  char.step(dt, ai.active.kind === 'char' ? inp : { x: 0, z: 0, jump: false }, {});
  shadow.step(dt, ai.active.kind === 'shadow' ? inp : { x: 0, z: 0, jump: false }, {});
  const res = puzzle.update(dt, t);
  if (i % 600 === 0 || res.complete || char.dead || shadow.dead) {
    const g = ai.goals[ai.gi];
    console.log(`[${i}] t=${t.toFixed(1)} active=${ai.active.kind} goal=${g ? g.type + '@' + g.x.toFixed(1) + ',' + g.z.toFixed(1) : 'none'} gi=${ai.gi} path=${ai.path ? ai.path.length : 'null'} pIdx=${ai.pathIdx} frust=${ai.stuck}`);
    console.log(`   char=(${char.pos.x.toFixed(2)},${char.pos.y.toFixed(2)},${char.pos.z.toFixed(2)}) dead=${char.dead} | shadow=(${shadow.pos.x.toFixed(2)},${shadow.pos.y.toFixed(2)},${shadow.pos.z.toFixed(2)}) dead=${shadow.dead}`);
    console.log(`   plates: ${puzzle.plates.map((p) => `${p.x},${p.z}:${p.kind}:${p.triggered}`).join(' ')}`);
    console.log(`   doors: ${[...puzzle.doors.entries()].map(([k, d]) => `${k}:${d.open}`).join(' ')}`);
    if (res.complete) { console.log('COMPLETE'); break; }
    if (char.dead || shadow.dead) {
      console.log('DEATH', char.dead ? char.deathReason : shadow.deathReason);
      char.spawn(level.start.x, level.start.z);
      shadow.spawn(level.start.x, level.start.z);
      puzzle.setEntities([char, shadow]);
      ai.active = char; ai.path = null; ai.gi = Math.max(0, ai.gi - 1); ai.stuck = 0;
    }
  }
}
