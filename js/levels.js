// levels.js — data-driven level definitions + parser (LEVEL.md conformant)
// Grid legend:
//   . floor   O void/pit   # wall h=2.2 (unclimbable)
//   H block h=1.0 (jumpable)   B block h=0.5 (step)
//   X block h=1.0 with gem on top   Y block h=0.5 with gem on top
//   C start   E exit   G gem (on floor)
//   P plate(char)   S plate(shadow)   A plate(any)
//   T timed switch (hold to keep active)
//   D door (gate cell)
//   | laser beam along z, - laser beam along x
//   > < ^ v conveyor direction

export const WORLDS = [
  {
    id: 1, name: 'Forgotten Temple', short: 'Temple',
    starsRequired: 0, colors: { stone: 0x7d8a7a, stoneDark: 0x4d564d, accent: 0x39e6ff, fog: 0x0e1226 },
    desc: 'Learn movement and the art of switching.',
  },
  {
    id: 2, name: 'Underground Factory', short: 'Factory',
    starsRequired: 4, colors: { stone: 0x3d4a63, stoneDark: 0x232c40, accent: 0xffb43a, fog: 0x0a0c1c },
    desc: 'Timing, belts and moving platforms.',
  },
  {
    id: 3, name: 'Neon Ruins', short: 'Neon',
    starsRequired: 9, colors: { stone: 0x4a3b63, stoneDark: 0x2a203c, accent: 0xff5ec4, fog: 0x120a22 },
    desc: 'Lasers and timed switches. Shadows fear nothing.',
  },
];

const w = (n) => n; // world id shorthand

// ---------- helpers ----------
function mk(width, height, fill = '.') {
  const cells = [];
  for (let z = 0; z < height; z++) {
    const row = [];
    for (let x = 0; x < width; x++) row.push(fill);
    cells.push(row);
  }
  return cells;
}

function put(cells, x, z, ch) { cells[z][x] = ch; }

function rect(cells, x0, z0, x1, z1, ch) {
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) cells[z][x] = ch;
}

function row(cells, z, str) {
  for (let x = 0; x < str.length; x++) {
    const c = str[x];
    if (c !== ' ') cells[z][x] = c;
  }
}

// columns: full-height wall with a door at rowY
function wall(cells, x, h, doorY) {
  rect(cells, x, 0, x, h - 1, '#');
  if (doorY !== undefined && doorY !== null) put(cells, x, doorY, 'D');
}

// horizontal band segment for conveyor arrows
function belt(cells, x0, x1, z, ch) {
  for (let x = x0; x <= x1; x++) put(cells, x, z, ch);
}

// ---------- level definitions (18 levels) ----------
const DEFS = [
  // ============ WORLD 1 — Forgotten Temple ============
  {
    id: 'W01-L01', name: 'First Steps', world: w(1), par: 45, w: 11, h: 6,
    difficulty: 1, mechanics: ['move', 'jump'], gems: 1,
    build(c) {
      row(c, 0, '......OO...');
      row(c, 1, '...X......');
      row(c, 2, '...........');
      row(c, 3, '...........');
      row(c, 4, '..B...OO...');
      row(c, 5, 'C........E.');
    },
  },
  {
    id: 'W01-L02', name: 'Two Selves', world: w(1), par: 75, w: 16, h: 7,
    difficulty: 1, mechanics: ['switch', 'plate', 'door'], gems: 1,
    build(c) {
      wall(c, 8, 7, 3);
      put(c, 6, 3, 'S');
      put(c, 13, 1, 'G');
      put(c, 0, 6, 'C');
      put(c, 15, 3, 'E');
    },
    plateLinks: { '6,3': [['8,3']] },
  },
  {
    id: 'W01-L03', name: 'Weight of Two', world: w(1), par: 100, w: 18, h: 7,
    difficulty: 2, mechanics: ['plate', 'door', 'switch'], gems: 1,
    build(c) {
      wall(c, 9, 7, 3);
      wall(c, 14, 7, 3);
      put(c, 6, 3, 'P');
      put(c, 12, 3, 'S');
      put(c, 10, 1, 'G');
      put(c, 1, 6, 'C');
      put(c, 16, 3, 'E');
    },
    plateLinks: {
      '6,3': [['9,3']],
      '12,3': [['14,3']],
    },
  },
  {
    id: 'W01-L04', name: 'Clockwork', world: w(1), par: 80, w: 16, h: 7,
    difficulty: 2, mechanics: ['timed switch', 'door'], gems: 1,
    build(c) {
      wall(c, 8, 7, 3);
      put(c, 5, 3, 'T');
      put(c, 11, 1, 'G');
      put(c, 1, 6, 'C');
      put(c, 13, 3, 'E');
    },
    switches: [{ x: 5, z: 3, timer: 4, targets: [['8,3']] }],
  },
  {
    id: 'W01-L05', name: 'Chain Reaction', world: w(1), par: 120, w: 21, h: 8,
    difficulty: 3, mechanics: ['plate', 'door', 'switch', 'chain'], gems: 1,
    build(c) {
      wall(c, 8, 8, 4);
      wall(c, 14, 8, 4);
      put(c, 5, 4, 'P');
      put(c, 11, 4, 'S');
      put(c, 10, 2, 'G');
      put(c, 1, 7, 'C');
      put(c, 16, 4, 'E');
    },
    plateLinks: {
      '5,4': [['8,4']],
      '11,4': [['14,4']],
    },
  },
  {
    id: 'W01-C01', name: 'The Vault', world: w(1), par: 150, w: 24, h: 9,
    difficulty: 4, mechanics: ['plate', 'door', 'jump', 'switch', 'mastery'], gems: 1,
    build(c) {
      wall(c, 9, 9, 4);
      wall(c, 20, 9, 4);
      rect(c, 13, 1, 16, 8, 'O');
      rect(c, 13, 4, 16, 4, '.'); // bridge row
      put(c, 6, 4, 'P');
      put(c, 18, 4, 'S');
      put(c, 14, 2, 'G');
      put(c, 1, 8, 'C');
      put(c, 22, 4, 'E');
    },
    plateLinks: {
      '6,4': [['9,4']],
      '18,4': [['20,4']],
    },
  },

  // ============ WORLD 2 — Underground Factory ============
  {
    id: 'W02-L01', name: 'Assembly Line', world: w(2), par: 95, w: 22, h: 8,
    difficulty: 1, mechanics: ['conveyor', 'platform', 'plate'], gems: 1,
    build(c) {
      wall(c, 10, 8, 4);
      rect(c, 14, 0, 19, 7, 'O');
      row(c, 4, '.>>>>P>>>');
      put(c, 2, 1, 'B');
      put(c, 20, 1, 'G');
      put(c, 1, 7, 'C');
      put(c, 20, 6, 'E');
    },
    plateLinks: { '5,4': [['10,4']] },
    platforms: [{ x: 14, z: 4, axis: 'x', span: 7, speed: 1.5, phase: 0 }],
  },
  {
    id: 'W02-L02', name: 'The Gears', world: w(2), par: 115, w: 20, h: 9,
    difficulty: 2, mechanics: ['platform', 'plate', 'door'], gems: 1,
    build(c) {
      wall(c, 8, 9, 4);
      rect(c, 10, 0, 13, 8, 'O');
      row(c, 4, '.>>>P');
      put(c, 17, 7, 'G');
      put(c, 1, 8, 'C');
      put(c, 18, 4, 'E');
    },
    plateLinks: { '4,4': [['8,4']] },
    platforms: [
      { x: 9, z: 2, axis: 'x', span: 5, speed: 1.5, phase: 0 },
      { x: 9, z: 6, axis: 'x', span: 5, speed: 1.9, phase: 0.5 },
    ],
  },
  {
    id: 'W02-L03', name: 'Steady Hands', world: w(2), par: 130, w: 20, h: 8,
    difficulty: 3, mechanics: ['shadow hold', 'door', 'platform'], gems: 1,
    build(c) {
      wall(c, 7, 8, 4);
      rect(c, 9, 0, 14, 7, 'O');
      put(c, 5, 4, 'S');
      put(c, 17, 2, 'G');
      put(c, 1, 7, 'C');
      put(c, 17, 4, 'E');
    },
    plateLinks: { '5,4': [['7,4']] },
    platforms: [{ x: 8, z: 4, axis: 'x', span: 7, speed: 1.6, phase: 0 }],
  },
  {
    id: 'W02-L04', name: 'Cross Currents', world: w(2), par: 140, w: 24, h: 9,
    difficulty: 3, mechanics: ['conveyor', 'platform', 'plate', 'door'], gems: 1,
    build(c) {
      rect(c, 10, 0, 15, 8, 'O');
      wall(c, 17, 9, 4);
      belt(c, 2, 9, 3, '>');
      belt(c, 15, 20, 6, '<');
      put(c, 5, 4, 'P');
      put(c, 20, 2, 'G');
      put(c, 1, 8, 'C');
      put(c, 22, 4, 'E');
    },
    plateLinks: { '5,4': [['17,4']] },
    platforms: [{ x: 9, z: 4, axis: 'x', span: 7, speed: 1.7, phase: 0 }],
  },
  {
    id: 'W02-L05', name: 'Double Time', world: w(2), par: 150, w: 24, h: 10,
    difficulty: 4, mechanics: ['platform', 'timing', 'shadow', 'door'], gems: 1,
    build(c) {
      rect(c, 10, 0, 15, 9, 'O');
      wall(c, 17, 10, 5);
      put(c, 16, 5, 'S');
      put(c, 19, 2, 'G');
      put(c, 1, 9, 'C');
      put(c, 22, 5, 'E');
    },
    plateLinks: { '16,5': [['17,5']] },
    platforms: [
      { x: 9, z: 3, axis: 'x', span: 7, speed: 1.5, phase: 0 },
      { x: 9, z: 7, axis: 'x', span: 7, speed: 1.9, phase: 0.4 },
    ],
  },
  {
    id: 'W02-C01', name: 'The Foundry', world: w(2), par: 190, w: 26, h: 10,
    difficulty: 5, mechanics: ['conveyor', 'timed switch', 'platform', 'plate', 'mastery'], gems: 1,
    build(c) {
      wall(c, 8, 10, 4);
      wall(c, 21, 10, 5);
      rect(c, 11, 0, 16, 9, 'O');
      belt(c, 1, 7, 4, '>');
      put(c, 3, 6, 'T');
      put(c, 18, 5, 'S');
      put(c, 23, 2, 'G');
      put(c, 1, 9, 'C');
      put(c, 24, 5, 'E');
    },
    plateLinks: { '18,5': [['21,5']] },
    switches: [{ x: 3, z: 6, timer: 5, targets: [['8,4']] }],
    platforms: [{ x: 10, z: 5, axis: 'x', span: 7, speed: 1.6, phase: 0 }],
  },

  // ============ WORLD 3 — Neon Ruins ============
  {
    id: 'W03-L01', name: 'Laser Lines', world: w(3), par: 80, w: 18, h: 8,
    difficulty: 1, mechanics: ['laser', 'switch', 'timed switch'], gems: 1,
    build(c) {
      rect(c, 6, 0, 6, 7, '|');
      wall(c, 8, 8, 4);
      put(c, 2, 4, 'S');
      put(c, 4, 5, 'T');
      put(c, 14, 6, 'G');
      put(c, 1, 7, 'C');
      put(c, 14, 4, 'E');
    },
    plateLinks: { '2,4': [['8,4']] },
    switches: [{ x: 4, z: 5, timer: 5, targets: [['6,1']] }],
  },
  {
    id: 'W03-L02', name: 'Splitlight', world: w(3), par: 120, w: 20, h: 9,
    difficulty: 2, mechanics: ['laser', 'switch', 'shadow', 'door'], gems: 1,
    build(c) {
      rect(c, 8, 0, 8, 8, '|');
      wall(c, 12, 9, 4);
      put(c, 10, 4, 'O');
      put(c, 4, 6, 'T');
      put(c, 11, 4, 'S');
      put(c, 16, 2, 'G');
      put(c, 1, 8, 'C');
      put(c, 17, 4, 'E');
    },
    plateLinks: { '11,4': [['12,4']] },
    switches: [{ x: 4, z: 6, timer: 5, targets: [['8,1']] }],
  },
  {
    id: 'W03-L03', name: 'Timed Rails', world: w(3), par: 140, w: 24, h: 10,
    difficulty: 3, mechanics: ['laser', 'timed switch', 'platform'], gems: 1,
    build(c) {
      rect(c, 9, 0, 9, 9, '|');
      rect(c, 11, 0, 16, 9, 'O');
      wall(c, 18, 10, 5);
      put(c, 4, 7, 'T');
      put(c, 17, 5, 'S');
      put(c, 21, 2, 'G');
      put(c, 1, 9, 'C');
      put(c, 22, 5, 'E');
    },
    plateLinks: { '17,5': [['18,5']] },
    switches: [{ x: 4, z: 7, timer: 6, targets: [['9,1']] }],
    platforms: [{ x: 10, z: 5, axis: 'x', span: 7, speed: 1.7, phase: 0 }],
  },
  {
    id: 'W03-L04', name: 'Symphony', world: w(3), par: 160, w: 26, h: 10,
    difficulty: 4, mechanics: ['laser', 'switch', 'plate', 'door'], gems: 1,
    build(c) {
      rect(c, 8, 0, 8, 9, '|');
      rect(c, 15, 0, 15, 9, '|');
      put(c, 4, 7, 'T');
      put(c, 11, 7, 'T');
      put(c, 17, 5, 'P');
      put(c, 24, 2, 'G');
      put(c, 1, 9, 'C');
      put(c, 23, 5, 'E');
    },
    plateLinks: { '17,5': [['20,5']] },
    switches: [
      { x: 4, z: 7, timer: 5, targets: [['8,1']] },
      { x: 11, z: 7, timer: 5, targets: [['15,1']] },
    ],
  },
  {
    id: 'W03-L05', name: 'Neon Crucible', world: w(3), par: 170, w: 24, h: 10,
    difficulty: 5, mechanics: ['laser', 'switch', 'platform', 'plate', 'combine'], gems: 1,
    build(c) {
      rect(c, 5, 0, 5, 9, '|');
      wall(c, 9, 10, 5);
      rect(c, 12, 0, 15, 9, 'O');
      wall(c, 19, 10, 5);
      put(c, 6, 5, 'P');
      put(c, 17, 5, 'S');
      put(c, 3, 7, 'T');
      put(c, 21, 8, 'G');
      put(c, 1, 9, 'C');
      put(c, 22, 5, 'E');
    },
    plateLinks: {
      '6,5': [['9,5']],
      '17,5': [['19,5']],
    },
    switches: [{ x: 3, z: 7, timer: 5, targets: [['5,1']] }],
    platforms: [{ x: 11, z: 5, axis: 'x', span: 7, speed: 1.6, phase: 0 }],
  },
  {
    id: 'W03-C01', name: 'The Obelisk', world: w(3), par: 220, w: 28, h: 11,
    difficulty: 6, mechanics: ['laser', 'switch', 'platform', 'plate', 'mastery'], gems: 1,
    build(c) {
      rect(c, 6, 0, 6, 10, '|');
      wall(c, 10, 11, 6);
      rect(c, 13, 0, 17, 10, 'O');
      wall(c, 22, 11, 6);
      belt(c, 1, 5, 8, '>');
      put(c, 3, 8, 'T');
      put(c, 7, 6, 'P');
      put(c, 20, 6, 'S');
      put(c, 25, 2, 'G');
      put(c, 1, 10, 'C');
      put(c, 25, 6, 'E');
    },
    plateLinks: {
      '7,6': [['10,6']],
      '20,6': [['22,6']],
    },
    switches: [{ x: 3, z: 8, timer: 6, targets: [['6,1']] }],
    platforms: [{ x: 12, z: 6, axis: 'x', span: 7, speed: 1.7, phase: 0 }],
  },
];

// ---------- parse ----------
export function parseLevel(def) {
  const cells = mk(def.w, def.h);
  if (def.build) def.build(cells);

  const level = {
    id: def.id, name: def.name, world: def.world, par: def.par,
    w: def.w, h: def.h,
    difficulty: def.difficulty || 1,
    mechanics: def.mechanics || [],
    cells, start: null, exit: null,
    gems: [], plates: [], switches: [], doors: [], conveyors: [], beams: [], platforms: def.platforms || [],
    hints: def.hints || [],
  };

  const plates = [];
  const switchCells = [];

  for (let z = 0; z < level.h; z++) {
    for (let x = 0; x < level.w; x++) {
      const ch = cells[z][x];
      switch (ch) {
        case 'C': level.start = { x, z }; break;
        case 'E': level.exit = { x, z }; break;
        case 'G': level.gems.push({ x, z }); break;
        case 'X':
        case 'Y':
          level.gems.push({ x, z, onBlock: true });
          cells[z][x] = ch === 'X' ? 'H' : 'B';
          break;
        case 'P': plates.push({ x, z, kind: 'char' }); break;
        case 'S': plates.push({ x, z, kind: 'shadow' }); break;
        case 'A': plates.push({ x, z, kind: 'any' }); break;
        case 'T': switchCells.push({ x, z }); break;
        case 'D': level.doors.push({ x, z, id: `${x},${z}` }); break;
        case '>': level.conveyors.push({ x, z, dx: 1, dz: 0 }); break;
        case '<': level.conveyors.push({ x, z, dx: -1, dz: 0 }); break;
        case '^': level.conveyors.push({ x, z, dx: 0, dz: -1 }); break;
        case 'v': level.conveyors.push({ x, z, dx: 0, dz: 1 }); break;
        case '|': level.beams.push({ x, z, axis: 'z' }); break;
        case '-': level.beams.push({ x, z, axis: 'x' }); break;
      }
    }
  }

  for (const p of plates) {
    const links = (def.plateLinks && def.plateLinks[`${p.x},${p.z}`]) || [];
    p.links = links.map((l) => (Array.isArray(l) ? l : [l]).flatMap((s) => String(s).split(',')).map(Number));
  }
  level.plates = plates;

  const switchDefs = (def.switches || []).slice();
  for (const s of switchCells) {
    const match = switchDefs.find((d) => d.x === s.x && d.z === s.z);
    level.switches.push({
      x: s.x, z: s.z,
      timer: (match && match.timer) || 4,
      targets: ((match && match.targets) || []).map((t) =>
        (Array.isArray(t) ? t : [t]).flatMap((s) => String(s).split(',')).map(Number)
      ),
    });
  }

  const segs = [];
  for (const b of level.beams) {
    if (b.axis === 'z') {
      let z0 = b.z, z1 = b.z;
      while (z0 - 1 >= 0 && cells[z0 - 1][b.x] === '|') z0--;
      while (z1 + 1 < level.h && cells[z1 + 1][b.x] === '|') z1++;
      segs.push({ x: b.x, z0, z1, axis: 'z' });
    } else {
      let x0 = b.x, x1 = b.x;
      while (x0 - 1 >= 0 && cells[b.z][x0 - 1] === '-') x0--;
      while (x1 + 1 < level.w && cells[b.z][x1 + 1] === '-') x1++;
      segs.push({ z: b.z, x0, x1, axis: 'x' });
    }
  }
  level.beams = [];
  const seen = new Set();
  for (const s of segs) {
    const k = s.axis === 'z' ? `z${s.x}:${s.z0}-${s.z1}` : `x${s.z}:${s.x0}-${s.x1}`;
    if (!seen.has(k)) { seen.add(k); level.beams.push(s); }
  }

  if (!level.start) throw new Error(`level ${level.id}: missing start (C)`);
  if (!level.exit) throw new Error(`level ${level.id}: missing exit (E)`);

  return level;
}

// ---------- ASCII preview (debug) ----------
export function printLevel(level) {
  let out = `\n=== ${level.id} ${level.name} (${level.w}x${level.h}) par=${level.par}s ===\n`;
  for (let z = 0; z < level.h; z++) {
    out += String(z).padStart(2, '0') + ' ';
    for (let x = 0; x < level.w; x++) out += level.cells[z][x];
    out += '\n';
  }
  out += `  start=${level.start.x},${level.start.z} exit=${level.exit.x},${level.exit.z}\n`;
  out += `  plates: ${level.plates.map((p) => `${p.kind}@${p.x},${p.z}->${p.links.map((l) => l.join(',')).join('|')}`).join(' ')}\n`;
  out += `  switches: ${level.switches.map((s) => `${s.x},${s.z} t=${s.timer} targets=[${s.targets.map((t) => t.join(',')).join(' ')}]`).join(' ') || 'none'}\n`;
  out += `  beams: ${level.beams.map((b) => (b.axis === 'z' ? `z@${b.x} rows${b.z0}-${b.z1}` : `x@${b.z} cols${b.x0}-${b.x1}`)).join(' ') || 'none'}\n`;
  out += `  platforms: ${level.platforms.map((p) => `${p.axis}@${p.x},${p.z} span${p.span} spd${p.speed}`).join(' ') || 'none'}\n`;
  out += `  gems: ${level.gems.map((g) => `${g.x},${g.z}`).join(' ') || 'none'}\n`;
  return out;
}

export const LEVEL_DEFS = DEFS;
let _cache = null;
export function allLevels() {
  if (!_cache) {
    _cache = DEFS.map(parseLevel);
    const debug = typeof location !== 'undefined' && location.search.includes('debug');
    if (debug && typeof console !== 'undefined') {
      _cache.forEach((l) => console.log(printLevel(l)));
    }
  }
  return _cache;
}
