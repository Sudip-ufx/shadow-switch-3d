// entities.js — character & shadow movement/physics
import * as THREE from './three.module.min.js';

export const CHAR = {
  speed: 3.4,
  jumpV: 7.2,
  gravity: 24,
  radius: 0.28,
  step: 0.55,      // auto-step climb
  bodyH: 1.0,
};

export const SHADOW = {
  speed: 3.9,
  jumpV: 0,
  gravity: 24,
  radius: 0.28,
  step: 0.3,       // cannot climb tall blocks
  bodyH: 0.25,     // flattened
};

function blockHeight(ch) {
  if (ch === '#') return 2.2;
  if (ch === 'H') return 1.0;
  if (ch === 'B') return 0.5;
  return 0;
}

export class Mover {
  constructor(level, kind) {
    this.level = level;
    this.kind = kind;
    const cfg = kind === 'shadow' ? SHADOW : CHAR;
    this.cfg = cfg;
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.grounded = true;
    this.dead = false;
    this.ridingPlatform = null;
    this.lastPlatformPos = null;
    this.moveX = 0;
    this.moveZ = 0;
    this.jumpQueued = false;
    this.falling = false;
    this.yStep = 0;
    this.dyStep = 0;
  }

  spawn(x, z) {
    this.pos.set(x + 0.5, 0.02, z + 0.5);
    this.vel.set(0, 0, 0);
    this.grounded = true;
    this.dead = false;
    this.falling = false;
    this.ridingPlatform = null;
    this.yStep = 0;
  }

  cellAt(x, z) {
    if (x < 0 || z < 0 || x >= this.level.w || z >= this.level.h) return '#';
    return this.level.cells[z][x];
  }

  // highest “standing surface” at (x,z) overlapped by radius:
  // returns { y, kind: 'floor'|'block'|'void'|'platform', platform }
  supportAt(x, z, feetY) {
    const r = this.cfg.radius;
    const cols = [Math.floor(x - r), Math.floor(x + r)];
    const rows = [Math.floor(z - r), Math.floor(z + r)];
    let best = -Infinity;
    let kind = 'void';
    let blockTop = 0;
    for (const cx of cols) {
      for (const cz of rows) {
        const ch = this.cellAt(cx, cz);
        if (ch === 'O') continue;
        const bh = blockHeight(ch);
        let y = 0;
        if (bh > 0) {
          y = bh;
          if (y > blockTop) blockTop = y;
        }
        if (y > best) { best = y; kind = bh > 0 ? 'block' : 'floor'; }
      }
    }
    // platform support
    let plat = null;
    let platY = -Infinity;
    for (const p of this.platforms) {
      const halfW = 1.2, halfD = 0.7;
      if (Math.abs(x - p.pos.x) <= halfW && Math.abs(z - p.pos.z) <= halfD) {
        if (p.pos.y > platY) { platY = p.pos.y; plat = p; }
      }
    }
    if (plat && platY >= best - 0.01) {
      return { y: platY, kind: 'platform', platform: plat };
    }
    if (best === -Infinity) return { y: -Infinity, kind: 'void' };
    return { y: best, kind, blockTop };
  }

  // horizontal collision: returns true if blocked
  collideSolid(nx, nz, feetY) {
    const r = this.cfg.radius;
    const margin = 0.02;
    const stepLimit = this.grounded ? this.cfg.step : 0;
    const cols = [Math.floor(nx - r), Math.floor(nx + r)];
    const rows = [Math.floor(nz - r), Math.floor(nz + r)];
    for (const cx of cols) {
      for (const cz of rows) {
        const ch = this.cellAt(cx, cz);
        if (ch === 'O') continue;
        const bh = blockHeight(ch);
        if (bh > 0 && bh > feetY + stepLimit + margin) return true;
        // closed door
        if (ch === 'D' && this.doorClosed(cx, cz)) return true;
        // boundary outside map blocked via cellAt returning '#'
        if (ch === '#' && cx >= this.level.w) return true; // safety
      }
    }
    return false;
  }

  doorClosed(x, z) {
    if (this.puzzle) return !this.puzzle.doorOpen(`${x},${z}`);
    return this.doors.get(`${x},${z}`) === false;
  }

  step(dt, input, state) {
    const cfg = this.cfg;
    if (this.dead) return;

    // horizontal intent (character moves on ground plane; shadow same)
    let ix = input.x * cfg.speed;
    let iz = input.z * cfg.speed;

    // conveyor push
    const cv = this.conveyorAt(Math.floor(this.pos.x), Math.floor(this.pos.z));
    if (cv && this.grounded) {
      ix += cv.dx * 2.1;
      iz += cv.dz * 2.1;
    }

    // platform carry
    if (this.ridingPlatform) {
      const p = this.ridingPlatform;
      const dx = p.pos.x - this.lastPlatformPos.x;
      const dz = p.pos.z - this.lastPlatformPos.z;
      this.pos.x += dx;
      this.pos.z += dz;
    }

    // move X
    this.pos.x += ix * dt;
    if (this.collideSolid(this.pos.x, this.pos.z, this.pos.y)) {
      this.pos.x -= ix * dt;
    }
    // move Z
    this.pos.z += iz * dt;
    if (this.collideSolid(this.pos.x, this.pos.z, this.pos.y)) {
      this.pos.z -= iz * dt;
    }

    // jump
    if (input.jump && this.grounded && cfg.jumpV > 0) {
      this.vel.y = cfg.jumpV;
      this.grounded = false;
      this.dyStep = 0;
      this.yStep += 1;
    }

    // support lookup
    const prevFeet = this.pos.y;
    const support = this.supportAt(this.pos.x, this.pos.z, this.pos.y);

    if (support.kind === 'void') {
      // shadow glides over voids; character falls
      if (this.kind === 'shadow') {
        this.pos.y = Math.max(this.pos.y, 0.02);
        this.grounded = true;
        this.vel.y = 0;
      } else {
        this.falling = true;
        this.grounded = false;
        this.vel.y -= cfg.gravity * dt;
        this.pos.y += this.vel.y * dt;
        if (this.pos.y < -5) { this.dead = true; this.deathReason = 'void'; }
      }
    } else if (support.kind === 'platform') {
      const p = support.platform;
      if (this.ridingPlatform !== p) {
        this.ridingPlatform = p;
        this.lastPlatformPos = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
      }
      this.lastPlatformPos = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
      if (this.vel.y <= 0) {
        this.pos.y = p.pos.y + 0.18;
        this.vel.y = 0;
        this.grounded = true;
        this.falling = false;
      }
    } else {
      // floor / block support
      if (this.ridingPlatform) {
        // left the platform
        this.ridingPlatform = null;
        this.lastPlatformPos = null;
      }
      const surfaceY = support.y;
      if (this.vel.y <= 0 && this.pos.y > surfaceY - 0.35 && this.pos.y <= surfaceY + 0.1) {
        // land / stick
        this.pos.y = surfaceY;
        this.vel.y = 0;
        this.grounded = true;
        this.falling = false;
      } else if (this.grounded && this.pos.y <= surfaceY + 0.01) {
        this.pos.y = surfaceY;
      } else {
        // airborne
        this.grounded = false;
        this.vel.y -= cfg.gravity * dt;
        this.pos.y += this.vel.y * dt;
        if (this.vel.y <= 0 && this.pos.y <= surfaceY + 0.02 && this.pos.y >= surfaceY - 0.5) {
          this.pos.y = surfaceY;
          this.vel.y = 0;
          this.grounded = true;
        }
      }
    }

    // keep above any block we are overlapping horizontally (walls handled by collide)
    this.dyStep = this.pos.y - prevFeet;
  }

  conveyorAt(x, z) {
    const ch = this.cellAt(x, z);
    const map = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
    if (map[ch]) return { dx: map[ch][0], dz: map[ch][1] };
    return null;
  }

  kill(reason) {
    if (!this.dead) { this.dead = true; this.deathReason = reason || 'hazard'; }
  }
}
