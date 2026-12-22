// world.js — builds the 3D scene for a level
import * as THREE from './three.module.min.js';

const WALL_H = 2.2;
const BLOCK_H = 1.0;
const LOW_H = 0.5;

function boxMat(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

function glowMat(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, ...opts });
}

export class WorldBuilder {
  constructor(theme, parent, level) {
    this.theme = theme;
    this.parent = parent;
    this.level = level;
    this.doors = [];
    this.plates = [];
    this.switches = [];
    this.gems = [];
    this.beamMeshes = [];
    this.platformMeshes = [];
    this.conveyorMeshes = [];
    this.exit = null;
  }

  build() {
    const { level, theme, parent } = this;
    const g = new THREE.Group();
    g.name = 'world';
    parent.add(g);
    this.group = g;
    this.g = g;

    // ground slab
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(level.w + 30, 0.4, level.h + 30),
      boxMat(theme.stoneDark)
    );
    ground.position.set((level.w - 1) / 2, -0.2, (level.h - 1) / 2);
    ground.receiveShadow = true;
    g.add(ground);

    // subtle grid lines on ground
    const grid = new THREE.GridHelper(level.w + 30, level.w + 30, theme.stone, theme.stone);
    grid.material.transparent = true;
    grid.material.opacity = 0.16;
    grid.position.set((level.w - 1) / 2, 0.01, (level.h - 1) / 2);
    g.add(grid);

    const opaquePool = [];

    for (let z = 0; z < level.h; z++) {
      for (let x = 0; x < level.w; x++) {
        const ch = level.cells[z][x];
        if (ch === 'O') continue;
        let h = 0;
        if (ch === '#') h = WALL_H;
        else if (ch === 'H') h = BLOCK_H;
        else if (ch === 'B') h = LOW_H;

        // floor tile
        if (h === 0 || ch === '.' || ch === 'D' || ch === 'P' || ch === 'S' || ch === 'A' || ch === 'T' || ch === 'C' || ch === 'E' || ch === 'G' || ch === '>' || ch === '<' || ch === '^' || ch === 'v') {
          const tile = new THREE.Mesh(new THREE.BoxGeometry(1, 0.14, 1), boxMat(theme.stone));
          tile.position.set(x, 0.02, z);
          tile.receiveShadow = true;
          g.add(tile);
        }

        // solid block
        if (h > 0) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), boxMat(ch === '#' ? theme.stoneDark : theme.stone));
          m.position.set(x, h / 2, z);
          m.castShadow = true;
          m.receiveShadow = true;
          g.add(m);
          // top highlight
          const top = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, 0.04, 0.96),
            glowMat(theme.accent, { opacity: ch === 'H' ? 0.28 : 0.12 })
          );
          top.position.set(x, h + 0.025, z);
          g.add(top);
        }

        if (ch === 'D') this._door(x, z);
        if (ch === 'P' || ch === 'S' || ch === 'A') this._plate(x, z, ch);
        if (ch === 'T') this._switch(x, z);
        if (ch === '>' || ch === '<' || ch === '^' || ch === 'v') this._conveyor(x, z, ch);
        if (ch === 'E') this._exit(x, z);
        if (ch === 'C') this._startRing(x, z);
      }
    }

    // gems (floor gems + block-top gems)
    for (const gem of level.gems) {
      const hTop = gem.onBlock ? this._cellHeight(gem.x, gem.z) : 0;
      this._gem(gem.x, gem.z, hTop + 0.55);
    }

    // beams
    for (const b of level.beams) this._beam(b);

    // platforms
    for (const pDef of level.platforms) this._platform(pDef);

    // decor: simple pillars at random-ish corners of walls
    this._decor();

    return g;
  }

  _cellHeight(x, z) {
    const ch = this.level.cells[z][x];
    if (ch === '#') return WALL_H;
    if (ch === 'H') return BLOCK_H;
    if (ch === 'B') return LOW_H;
    return 0;
  }

  _door(x, z) {
    const { theme, g } = this;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, WALL_H, 0.3), boxMat(theme.stoneDark));
    frame.position.set(x, WALL_H / 2, z);
    frame.castShadow = true;
    g.add(frame);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.92, WALL_H - 0.1, 0.12), boxMat(0x2a3350));
    panel.position.set(x, (WALL_H - 0.1) / 2, z);
    panel.castShadow = true;
    g.add(panel);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.94, WALL_H - 0.2, 0.14), glowMat(theme.accent, { opacity: 0.25 }));
    glow.position.set(x, (WALL_H - 0.2) / 2, z + 0.02);
    g.add(glow);

    this.doors.push({ x, z, panel, glow, open: false, opened: 0 });
  }

  _plate(x, z, ch) {
    const { theme, g } = this;
    const kind = ch === 'P' ? 'char' : ch === 'S' ? 'shadow' : 'any';
    const color = kind === 'shadow' ? 0xb18cff : kind === 'char' ? 0xffc63a : 0x39e6ff;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 24), boxMat(0x2a3350));
    base.position.set(x, 0.1, z);
    g.add(base);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 24), glowMat(color));
    disc.position.set(x, 0.17, z);
    g.add(disc);

    const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), glowMat(0xffffff, { opacity: 0.9 }));
    glyph.position.set(x, 0.21, z);
    g.add(glyph);

    // small icon: char => dot, shadow => flattened crescent-ish disc
    const icon = new THREE.Mesh(
      kind === 'char'
        ? new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10)
        : new THREE.BoxGeometry(0.18, 0.02, 0.12),
      glowMat(0x050718)
    );
    icon.position.set(x, 0.215, z);
    g.add(icon);

    this.plates.push({ x, z, kind, disc, glyph, triggered: false, once: false });
  }

  _switch(x, z) {
    const { theme, g } = this;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.14, 24), boxMat(0x1c2440));
    base.position.set(x, 0.12, z);
    g.add(base);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 24), glowMat(theme.accent));
    btn.position.set(x, 0.25, z);
    g.add(btn);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 24), glowMat(theme.accent, { opacity: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.06, z);
    g.add(ring);
    this.switches.push({ x, z, btn, active: false, timer: 0, max: 0 });
  }

  _conveyor(x, z, ch) {
    const { g } = this;
    const dir = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }[ch];
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 1), boxMat(0x2c3550));
    strip.position.set(x, 0.06, z);
    g.add(strip);
    const chev = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 6), glowMat(0xffb43a, { opacity: 0.9 }));
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(dir[0] * i * 0.28, 0, dir[1] * i * 0.28);
      chev.add(cone);
    }
    chev.position.set(x, 0.1, z);
    g.add(chev);
    this.conveyorMeshes.push({ x, z, group: chev, dir });
  }

  _exit(x, z) {
    const { theme, g } = this;
    const arch = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.16, 24), boxMat(theme.stoneDark));
    base.position.y = 0.08;
    arch.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 10, 32), glowMat(0x3dffb0));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.1;
    arch.add(ring);
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 0.18), boxMat(theme.stoneDark));
    pillarL.position.set(-0.55, 0.95, 0);
    arch.add(pillarL);
    const pillarR = pillarL.clone();
    pillarR.position.x = 0.55;
    arch.add(pillarR);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.18), boxMat(theme.stoneDark));
    beam.position.y = 1.9;
    arch.add(beam);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), glowMat(0x3dffb0, { opacity: 0.85 }));
    core.position.y = 1.15;
    arch.add(core);
    arch.position.set(x, 0, z);
    g.add(arch);
    this.exit = { x, z, group: arch, core };
  }

  _startRing(x, z) {
    const { theme, g } = this;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28), glowMat(0x3dffb0, { opacity: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.05, z);
    g.add(ring);
    this.startRing = ring;
  }

  _gem(x, z, y) {
    const { g } = this;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glowMat(0x39e6ff));
    gem.position.set(x, y, z);
    g.add(gem);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), glowMat(0x39e6ff, { opacity: 0.16, depthWrite: false }));
    halo.position.copy(gem.position);
    g.add(halo);
    this.gems.push({ x, z, mesh: gem, halo, taken: false, t: Math.random() * 10 });
  }

  _beam(b) {
    const { theme, g } = this;
    let w, d, hgt, cx, cz;
    if (b.axis === 'z') {
      const len = b.z1 - b.z0 + 1;
      w = 0.22; d = len; hgt = 0.12;
      cx = b.x; cz = (b.z0 + b.z1) / 2;
    } else {
      const len = b.x1 - b.x0 + 1;
      w = len; d = 0.22; hgt = 0.12;
      cx = (b.x0 + b.x1) / 2; cz = b.z;
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), glowMat(0xff5ec4, { opacity: 0.55, depthWrite: false }));
    core.position.set(cx, 0.35, cz);
    g.add(core);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, hgt + 0.1, d + 0.14), glowMat(0xff5ec4, { opacity: 0.14, depthWrite: false }));
    shell.position.copy(core.position);
    g.add(shell);
    // emitters at both ends
    for (const [ex, ez] of [[cx, b.axis === 'z' ? b.z0 : cz], [cx, b.axis === 'z' ? b.z1 : cz]]) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 12), boxMat(0x2a3350));
      e.position.set(ex, 0.3, ez);
      g.add(e);
    }
    this.beamMeshes.push({ b, core, shell, on: true });
  }

  _platform(p) {
    const { theme, g } = this;
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 1.4), boxMat(theme.stoneDark));
    m.castShadow = true;
    m.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.2), glowMat(theme.accent, { opacity: 0.5 }));
    rim.position.y = -0.16;
    const rim2 = rim.clone();
    rim2.scale.set(1, 1, 3.2);
    const grp = new THREE.Group();
    grp.add(m);
    grp.add(rim);
    grp.add(rim2);
    grp.position.set(p.x, 1.0, p.z);
    g.add(grp);
    this.platformMeshes.push({ def: p, group: grp, y: 1.0 });
  }

  _decor() {
    // skip heavy decor for perf; add soft pillars at world edges
    const { level, theme, g } = this;
    const n = Math.min(10, Math.floor((level.w + level.h) / 4));
    const placed = new Set();
    let attempts = 0;
    while (placed.size < n && attempts < 200) {
      attempts++;
      const x = Math.floor(Math.random() * level.w);
      const z = Math.floor(Math.random() * level.h);
      if (level.cells[z][x] !== '.') continue;
      const k = `${x},${z}`;
      if (placed.has(k)) continue;
      placed.add(k);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 8), boxMat(theme.stoneDark));
      p.position.set(x, 0.8, z);
      p.castShadow = true;
      g.add(p);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), glowMat(theme.accent, { opacity: 0.4 }));
      top.position.set(x, 1.65, z);
      g.add(top);
    }
  }

  update(dt, t, state) {
    // doors
    for (const d of this.doors) {
      const target = d.open ? 0 : 1;
      d.opened += (target - d.opened) * Math.min(1, dt * 5);
      const y = (WALL_H - 0.1) / 2 * (1 - d.opened) - 0.1;
      d.panel.position.y = y;
      d.glow.position.y = y;
      d.glow.material.opacity = d.open ? 0.1 : 0.25;
    }

    // plates
    for (const p of this.plates) {
      const on = state.platePressed(p.x, p.z);
      const target = on ? 1 : 0;
      p.disc.position.y = 0.17 + target * 0.07;
      p.disc.material.color.setHex(on ? 0x3dffb0 : (p.kind === 'shadow' ? 0xb18cff : p.kind === 'char' ? 0xffc63a : 0x39e6ff));
      p.glyph.position.y = 0.21 + target * 0.07;
      p.disc.material.opacity = on ? 1 : 0.75;
    }

    // switches
    for (const s of this.switches) {
      const active = state.switchActive(s.x, s.z, t);
      s.active = active;
      s.max = state.switchMax(s.x, s.z, t);
      s.btn.position.y = 0.25 + (active ? 0 : 0.06);
      s.btn.material.opacity = active ? 1 : 0.55;
      if (s.max > 0) {
        const frac = active ? (s.max - (state.switchRemain(s.x, s.z, t))) / s.max : 1;
        s.btn.material.opacity = active ? 0.45 + 0.55 * frac : 0.55;
        s.btn.scale.setScalar(0.9 + 0.1 * frac);
      } else {
        s.btn.scale.setScalar(1);
      }
    }

    // beams
    for (const bm of this.beamMeshes) {
      const on = state.beamOn(bm.b);
      bm.on = on;
      bm.core.visible = on;
      bm.shell.visible = on;
      if (on) {
        bm.shell.material.opacity = 0.1 + 0.06 * Math.sin(t * 6);
      }
    }

    // platforms
    for (const pm of this.platformMeshes) {
      const pos = state.platformPos(pm.def, t);
      pm.group.position.x = pos.x;
      pm.group.position.z = pos.z;
    }

    // conveyors
    for (const c of this.conveyorMeshes) {
      c.group.children.forEach((chev, i) => {
        const off = (t * 1.6 + i * 0.7) % 1;
        chev.position.set(
          c.dir[0] * (off - 0.5) * 1.4 + c.dir[0] * i * 0.28,
          0.1 + 0.04 * Math.sin(t * 5 + i),
          c.dir[1] * (off - 0.5) * 1.4 + c.dir[1] * i * 0.28
        );
      });
    }

    // gems
    for (const gem of this.gems) {
      gem.t += dt;
      gem.mesh.rotation.y = gem.t * 2.4;
      gem.mesh.position.y = (gem.taken ? gem.mesh.position.y : gem.mesh.position.y) ;
      if (!gem.taken) {
        const baseY = gem.mesh.userData.baseY !== undefined ? gem.mesh.userData.baseY : (gem.mesh.userData.baseY = gem.mesh.position.y);
        gem.mesh.position.y = baseY + Math.sin(gem.t * 3) * 0.08;
        gem.halo.material.opacity = 0.12 + 0.06 * Math.sin(gem.t * 4);
      }
    }

    // exit core pulse
    if (this.exit) {
      this.exit.core.scale.setScalar(1 + 0.12 * Math.sin(t * 3));
    }
  }
}
