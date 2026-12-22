// sim-test.js — headless playthrough autopilot for every level
// Usage: node tests/sim-test.js
import { allLevels } from '../js/levels.js';
import { Mover } from '../js/entities.js';
import { Puzzle } from '../js/puzzle.js';

const levels = allLevels();

// ---------- A* pathfinding over the cell grid ----------
function aStar(level, puzzle, fromX, fromZ, toX, toZ, entity, opts = {}) {
  const w = level.w, h = level.h;
  const key = (x, z) => z * w + x;
  const platformCells = opts.platformCells || new Set();

  const passable = (x, z) => {
    if (x < 0 || z < 0 || x >= w || z >= h) return false;
    const ch = level.cells[z][x];
    if (ch === '#' || ch === 'H' || ch === 'B') return false;
    if (ch === 'O') {
      if (entity.kind === 'shadow') return true; // shadow glides
      return platformCells.has(`${x},${z}`);     // char can cross via platform
    }
    if (ch === 'D') {
      const door = puzzle.doors.get(`${x},${z}`);
      return !!(door && door.open);
    }
    // active laser cells are impassable for the character
    if (entity.kind === 'char' && (ch === '|' || ch === '-')) {
      if (puzzle.activeBeamCells.has(`${x},${z}`)) return false;
    }
    return true;
  };

  const start = key(Math.floor(fromX), Math.floor(fromZ));
  const goal = key(Math.floor(toX), Math.floor(toZ));
  if (!passable(Math.floor(toX), Math.floor(toZ))) return null;

  const gScore = new Float32Array(w * h).fill(Infinity);
  const prev = new Int32Array(w * h).fill(-1);
  gScore[start] = 0;
  const open = [[0, start]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // binary heap (simple)
  const push = (item) => {
    open.push(item);
    let i = open.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (open[p][0] <= open[i][0]) break;
      [open[p], open[i]] = [open[i], open[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = open[0];
    const last = open.pop();
    if (open.length) {
      open[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < open.length && open[l][0] < open[m][0]) m = l;
        if (r < open.length && open[r][0] < open[m][0]) m = r;
        if (m === i) break;
        [open[m], open[i]] = [open[i], open[m]];
        i = m;
      }
    }
    return top;
  };

  while (open.length) {
    const [f, cur] = pop();
    if (cur === goal) {
      // reconstruct
      const path = [];
      let c = cur;
      while (c !== -1) { path.push(c); c = prev[c]; }
      path.reverse();
      return path.map((k) => ({ x: k % w, z: Math.floor(k / w) }));
    }
    const cx = cur % w, cz = Math.floor(cur / w);
    for (const [dx, dz] of dirs) {
      const nx = cx + dx, nz = cz + dz;
      if (!passable(nx, nz)) continue;
      const nk = key(nx, nz);
      const ng = gScore[cur] + 1;
      if (ng < gScore[nk]) {
        gScore[nk] = ng;
        prev[nk] = cur;
        const hh = Math.abs(nx - Math.floor(toX)) + Math.abs(nz - Math.floor(toZ));
        push([ng + hh, nk]);
      }
    }
  }
  return null;
}

// ---------- controller ----------
class Autopilot {
  constructor(level, char, shadow, puzzle) {
    this.level = level;
    this.char = char;
    this.shadow = shadow;
    this.puzzle = puzzle;
    this.active = char;
    this.stepN = 0;
    this.goals = this._makeGoals();
    this.gi = 0;
    this.path = null;
    this.pathIdx = 0;
    this.standUntil = 0;
    this.stuck = 0;
    this.lastPos = null;
    this.pathStale = true;
    this.log = [];
    // swept cells of moving platforms (char may cross pits there)
    this.platformCells = new Set();
    for (const p of level.platforms) {
      if (p.axis === 'x') {
        const x0 = Math.floor(p.x - 0.6), x1 = Math.ceil(p.x + p.span + 0.6);
        for (let x = x0; x <= x1; x++) this.platformCells.add(`${x},${p.z}`);
      } else {
        const z0 = Math.floor(p.z - 0.6), z1 = Math.ceil(p.z + p.span + 0.6);
        for (let z = z0; z <= z1; z++) this.platformCells.add(`${p.x},${z}`);
      }
    }
  }

  _makeGoals() {
    const g = [];
    for (const p of this.level.plates) {
      g.push({ type: 'plate', x: p.x + 0.5, z: p.z + 0.5, shadow: p.kind === 'shadow', id: `${p.x},${p.z}` });
    }
    for (const s of this.level.switches) {
      g.push({ type: 'switch', x: s.x + 0.5, z: s.z + 0.5, shadow: false, id: `${s.x},${s.z}` });
    }
    g.push({ type: 'exit', x: this.level.exit.x + 0.5, z: this.level.exit.z + 0.5 });
    return g;
  }

  _nearestInactiveSwitch(from) {
    let best = null, bestD = Infinity;
    for (const s of this.puzzle.switches) {
      if (this.puzzle.currentTime <= s.activeUntil) continue; // active already
      const d = Math.abs(s.x + 0.5 - from.x) + Math.abs(s.z + 0.5 - from.z);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  _goalDone(goal) {
    if (goal.type === 'plate') {
      const p = this.puzzle.plates.find((q) => `${q.x},${q.z}` === goal.id);
      return !!(p && p.triggered);
    }
    if (goal.type === 'switch') {
      const s = this.puzzle.switches.find((q) => `${q.x},${q.z}` === goal.id);
      return !!(s && this.puzzle.currentTime <= s.activeUntil);
    }
    return false;
  }

  think(dt) {
    this.stepN++;
    if (this.gi >= this.goals.length) return { x: 0, z: 0, jump: false };

    const goal = this.goals[this.gi];

    // if already achieved, move on (with a small grace pause for switches: let the timer run)
    if (this._goalDone(goal)) {
      if (goal.type === 'switch') {
        // ensure we give the door a chance to open; just proceed immediately
      }
      this.gi++;
      this.path = null;
      this.stuck = 0;
      return { x: 0, z: 0, jump: false };
    }

    // switching
    if (goal.shadow && this.active.kind !== 'shadow') {
      this.active = this.shadow;
      this.path = null;
      return { x: 0, z: 0, jump: false };
    }
    if (!goal.shadow && this.active.kind === 'shadow') {
      this.active = this.char;
      this.path = null;
      return { x: 0, z: 0, jump: false };
    }

    // recompute path when stale
    if (!this.path || this.pathStale) {
      const from = this.active.pos;
      this.path = aStar(this.level, this.puzzle, from.x, from.z, goal.x, goal.z, this.active, {
        platformCells: this.platformCells,
      });
      this.pathIdx = 1; // skip start cell
      this.pathStale = false;
      this.stuck = 0;
      if (!this.path) {
        // unreachable right now: if a switch is inactive, re-trigger it first
        const sw = this._nearestInactiveSwitch(from);
        if (sw && !(this.goals[this.gi] && this.goals[this.gi].synthetic)) {
          if (this.goals[this.gi] && this.goals[this.gi].synthetic) {
            // already waiting on synthetic goal
          } else {
            this.goals.splice(this.gi, 0, {
              type: 'switch', synthetic: true,
              x: sw.x + 0.5, z: sw.z + 0.5, shadow: false, id: `${sw.x},${sw.z}`,
            });
          }
        } else if (sw && this.goals[this.gi] && this.goals[this.gi].synthetic) {
          // keep waiting
        } else {
          // no switch to help: fall through (wait for doors etc.)
        }
        return { x: 0, z: 0, jump: false };
      }
    }

    // follow path
    if (this.pathIdx < this.path.length) {
      const node = this.path[this.pathIdx];
      const cx = node.x + 0.5, cz = node.z + 0.5;
      const a = this.active;
      const dx = cx - a.pos.x, dz = cz - a.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.35) {
        this.pathIdx++;
        return { x: 0, z: 0, jump: false };
      }
      const ix = Math.sign(dx) || 0;
      const iz = Math.sign(dz) || 0;
      // jump if the target node is a pit (char must jump across)
      let jump = false;
      if (this.active.kind === 'char' && a.grounded) {
        const ahead = this.path[this.pathIdx];
        const ch = this.level.cells[ahead.z][ahead.x];
        if (ch === 'O') jump = true;
        else {
          const chAt = this.level.cells[Math.floor(a.pos.z)][Math.floor(a.pos.x)];
          if (chAt === 'O') jump = false; // already over
        }
      }
      return { x: ix, z: iz, jump };
    }

    // reached goal cell: stand until done (patience scales with goal type)
    if (this.standUntil === 0) {
      const patience = goal.type === 'switch' ? 1500 : 90;
      this.standUntil = this.stepN + patience;
    }
    if (this.stepN > this.standUntil) {
      this.gi++;
      this.path = null;
      this.standUntil = 0;
    }
    return { x: 0, z: 0, jump: false };
  }
}

// ---------- run one level ----------
function runLevel(level) {
  const char = new Mover(level, 'char');
  const shadow = new Mover(level, 'shadow');
  char.spawn(level.start.x, level.start.z);
  shadow.spawn(level.start.x, level.start.z);

  const doorsMap = new Map(level.doors.map((d) => [d.id, false]));
  char.doors = doorsMap;
  shadow.doors = doorsMap;
  const platforms = level.platforms.map((def) => ({
    def,
    pos: { x: def.x, y: 1.0, z: def.z },
    y: 1.0,
  }));
  char.platforms = platforms;
  shadow.platforms = platforms;

  const puzzle = new Puzzle(level);
  puzzle.setEntities([char, shadow]);
  char.puzzle = puzzle;
  shadow.puzzle = puzzle;

  const ai = new Autopilot(level, char, shadow, puzzle);

  let t = 0;
  const dt = 1 / 60;
  let deaths = 0;

  const platPos = (def, time) => {
    const x = ((time * def.speed + def.phase) % 1 + 1) % 1;
    const offset = (Math.sin(x * Math.PI * 2) * 0.5 + 0.5) * def.span;
    return def.axis === 'x' ? { x: def.x + offset, z: def.z } : { x: def.x, z: def.z + offset };
  };

  for (let i = 0; i < 16000; i++) {
    t += dt;

    for (const p of platforms) {
      const pos = platPos(p.def, t);
      p.pos = { x: pos.x, y: p.y, z: pos.z };
    }

    const inp = ai.think(dt);
    char.step(dt, ai.active.kind === 'char' ? inp : { x: 0, z: 0, jump: false }, {});
    shadow.step(dt, ai.active.kind === 'shadow' ? inp : { x: 0, z: 0, jump: false }, {});

    const res = puzzle.update(dt, t);
    if (res.complete) {
      return { ok: true, steps: i, time: t };
    }
    if (char.dead || shadow.dead) {
      deaths++;
      char.spawn(level.start.x, level.start.z);
      shadow.spawn(level.start.x, level.start.z);
      puzzle.setEntities([char, shadow]);
      ai.active = char;
      ai.path = null;
      ai.gi = Math.max(0, ai.gi - 1);
      ai.stuck = 0;
      if (deaths > 60) return { ok: false, reason: 'too many deaths', steps: i, deaths };
    }
  }
  return { ok: false, reason: 'timeout', steps: 16000, deaths };
}

// ---------- main ----------
const isDirect = process.argv[1] && process.argv[1].endsWith('sim-test.js');
if (isDirect) {
  let fail = 0;
  for (const lv of levels) {
    const r = runLevel(lv);
    const tag = r.ok ? 'PASS' : 'FAIL';
    if (!r.ok) fail++;
    console.log(`${tag} ${lv.id} ${lv.name}: ${r.ok ? `solved in ${r.steps} steps (${r.time.toFixed(1)}s)` : r.reason + (r.deaths ? ` deaths=${r.deaths}` : '')}`);
  }
  console.log(`\n${levels.length - fail}/${levels.length} levels solvable by autopilot`);
  process.exit(fail ? 1 : 0);
}

export { Autopilot, aStar, runLevel };
