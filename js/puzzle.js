// puzzle.js — puzzle state: plates, doors, switches, lasers, gems, exit
export class Puzzle {
  constructor(level) {
    this.level = level;
    this.entities = [];

    // doors: key "x,z" -> { id, x,z, linkedPlates:[], linkedSwitches:[], open:false }
    this.doors = new Map();
    for (const d of level.doors) {
      this.doors.set(d.id, { id: d.id, x: d.x, z: d.z, linkedPlates: [], linkedSwitches: [], open: false });
    }

    // plates
    this.plates = level.plates.map((p) => ({
      x: p.x, z: p.z, kind: p.kind,
      links: p.links.map(([x, z]) => `${x},${z}`),
      triggered: false,
    }));

    // switches
    this.switches = level.switches.map((s) => ({
      x: s.x, z: s.z, timer: s.timer,
      targets: s.targets.map((t) => [t[0], t[1]]),
      activeUntil: 0,
    }));

    // beams
    this.beams = level.beams.map((b) => ({
      b,
      targets: [],
      on: true,
    }));

    // wire links
    for (const p of this.plates) {
      for (const key of p.links) {
        const d = this.doors.get(key);
        if (d) d.linkedPlates.push(p);
      }
    }
    const beamCovers = (b, x, z) => {
      if (b.axis === 'z') return x === b.x && z >= b.z0 && z <= b.z1;
      return z === b.z && x >= b.x0 && x <= b.x1;
    };
    for (const s of this.switches) {
      for (const t of s.targets) {
        const [tx, tz] = t;
        const d = this.doors.get(`${tx},${tz}`);
        if (d) { d.linkedSwitches.push(s); continue; }
        for (const b of this.beams) {
          if (beamCovers(b.b, tx, tz)) b.targets.push(s);
        }
      }
    }

    this.gems = level.gems.map((g) => ({ x: g.x, z: g.z, taken: false }));
    this.complete = false;
    this.completeAt = 0;
    this.activeBeamCells = new Set();
  }

  setEntities(entities) { this.entities = entities; }

  // ---------- queries used by world visuals ----------
  platePressed(x, z) {
    const plate = this.plates.find((p) => p.x === x && p.z === z);
    for (const e of this.entities) {
      if (e.dead) continue;
      const dx = e.pos.x - (x + 0.5);
      const dz = e.pos.z - (z + 0.5);
      if (dx * dx + dz * dz < 0.36) {
        if (!plate) return true; // switch / generic pad
        if (plate.kind === 'any') return true;
        if (plate.kind === e.kind) return true;
      }
    }
    return false;
  }

  switchActive(x, z, t) {
    const s = this.switches.find((sw) => sw.x === x && sw.z === z);
    return !!s && t <= s.activeUntil;
  }

  switchMax(x, z, t) {
    const s = this.switches.find((sw) => sw.x === x && sw.z === z);
    return s ? s.timer : 0;
  }

  switchRemain(x, z, t) {
    const s = this.switches.find((sw) => sw.x === x && sw.z === z);
    if (!s) return 0;
    return Math.max(0, s.activeUntil - t);
  }

  beamOn(b) {
    // beams are ON unless a linked switch is currently active
    const beam = this.beams.find((bm) => bm.b === b);
    if (!beam) return true;
    for (const s of beam.targets) {
      if (this.currentTime <= s.activeUntil) return false;
    }
    return true;
  }

  doorOpen(key) {
    const d = this.doors.get(key);
    if (!d) return false;
    if (d.linkedPlates.some((p) => !p.triggered)) return false;
    if (d.linkedSwitches.some((s) => !(this.currentTime <= s.activeUntil))) return false;
    return true;
  }

  // ---------- update loop (called every frame) ----------
  update(dt, t) {
    this.currentTime = t;

    // plates
    for (const p of this.plates) {
      if (this.platePressed(p.x, p.z)) {
        if (!p.triggered) {
          p.triggered = true;
          p.justTriggered = true;
        }
      } else {
        p.justTriggered = false;
      }
    }

    // switches — hold to keep active (timed while released)
    for (const s of this.switches) {
      if (this.platePressed(s.x, s.z)) {
        s.activeUntil = t + s.timer;
        s._held = true;
      } else {
        s._held = false;
      }
    }

    // doors
    for (const d of this.doors.values()) {
      d.open = this.doorOpen(d.id);
    }

    // beams
    for (const b of this.beams) {
      b.on = this.beamOn(b.b);
    }
    this.activeBeamCells = new Set();
    for (const bm of this.beams) {
      if (!bm.on) continue;
      const b = bm.b;
      if (b.axis === 'z') {
        for (let z = b.z0; z <= b.z1; z++) this.activeBeamCells.add(`${b.x},${z}`);
      } else {
        for (let x = b.x0; x <= b.x1; x++) this.activeBeamCells.add(`${x},${b.z}`);
      }
    }

    // gems
    for (const g of this.gems) {
      if (g.taken) continue;
      for (const e of this.entities) {
        const dx = e.pos.x - (g.x + 0.5);
        const dz = e.pos.z - (g.z + 0.5);
        if (dx * dx + dz * dz < 0.5) {
          g.taken = true;
          g.takenBy = e;
          break;
        }
      }
    }

    // exit
    if (!this.complete) {
      for (const e of this.entities) {
        if (e.dead) continue;
        const dx = e.pos.x - (this.level.exit.x + 0.5);
        const dz = e.pos.z - (this.level.exit.z + 0.5);
        if (dx * dx + dz * dz < 0.55) {
          this.complete = true;
          this.completeAt = t;
          this.completer = e;
          break;
        }
      }
    }

    // hazard deaths (lasers)
    const beams = this.beams.filter((b) => b.on);
    for (const e of this.entities) {
      if (e.kind === 'shadow') continue;
      for (const bm of beams) {
        const b = bm.b;
        if (b.axis === 'z') {
          if (Math.abs(e.pos.x - (b.x + 0.5)) < 0.32 &&
              e.pos.z - 0.3 < b.z1 + 0.5 && e.pos.z + 0.3 > b.z0 + 0.5 &&
              e.pos.y < 0.9) {
            e.kill('laser');
          }
        } else {
          if (Math.abs(e.pos.z - (b.z + 0.5)) < 0.32 &&
              e.pos.x - 0.3 < b.x1 + 0.5 && e.pos.x + 0.3 > b.x0 + 0.5 &&
              e.pos.y < 0.9) {
            e.kill('laser');
          }
        }
      }
    }

    return {
      complete: this.complete,
      gemsTaken: this.gems.filter((g) => g.taken).length,
    };
  }
}
