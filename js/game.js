// game.js — core game loop + scene + state machine
import * as THREE from './three.module.min.js';
import { WORLDS, allLevels, parseLevel } from './levels.js';
import { WorldBuilder } from './world.js';
import { Mover } from './entities.js';
import { Puzzle } from './puzzle.js';
import { GameCamera } from './camera.js';
import { calculateStars } from './progress.js';
import * as Snd from './audio.js';

const SWITCH_COOLDOWN = 0.3;

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.last = 0;
    this.time = 0;          // global t
    this.levelTime = 0;
    this.state = 'menu';    // menu | playing | paused | complete | dead
    this.startFade = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 140);
    this.cam = new GameCamera(this.camera, null);

    this.levels = allLevels();
    this.level = null;
    this.world = null;
    this.puzzle = null;
    this.char = null;
    this.shadow = null;
    this.active = null;
    this.switchCd = 0;
    this.deadAt = 0;
    this.completeAt = 0;
    this.input = { x: 0, z: 0, jump: false };
    this.startFade = 1;

    this._doorFeedback = new Map();
  }

  createScene() {
    // lights (per-theme if level loaded)
    const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x1a1030, 0.75);
    this.scene.add(hemi);
    this.hemi = hemi;

    const key = new THREE.DirectionalLight(0xfff0d0, 1.15);
    key.position.set(14, 22, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 60;
    key.shadow.camera.left = -22;
    key.shadow.camera.right = 22;
    key.shadow.camera.top = 22;
    key.shadow.camera.bottom = -22;
    this.scene.add(key);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight(0x7a9dff, 0.5);
    fill.position.set(-10, 8, -12);
    this.scene.add(fill);
    this.fillLight = fill;

    // decorative distant ring (horizon glow)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(60, 1.6, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x39e6ff, transparent: true, opacity: 0.12 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2;
    this.scene.add(ring);
    this.horizon = ring;
  }

  applyTheme(world) {
    const th = WORLDS[world - 1].colors;
    this.scene.background = new THREE.Color(th.fog);
    this.scene.fog = new THREE.Fog(th.fog, 14, 60);
    this.keyLight.color.set(0xfff0d0);
    this.keyLight.intensity = 1.15;
    this.fillLight.color.set(0x7a9dff);
    this.hemi.color.set(0xbfd4ff);
    this.hemi.groundColor.set(0x14102a);
    this.horizon.material.color.set(th.accent);
  }

  loadLevel(levelId) {
    const def = this.levels.find((l) => l.id === levelId);
    if (!def) throw new Error(`unknown level ${levelId}`);
    this.state = 'playing';
    this.levelTime = 0;
    this.switchCd = 0;
    this.deadAt = 0;
    this.completeAt = 0;
    this.startFade = 1;

    // clear old
    if (this.world) {
      this.scene.remove(this.world.group);
    }
    if (this.entityGroup) {
      this.scene.remove(this.entityGroup);
    }
    this.entityGroup = new THREE.Group();
    this.scene.add(this.entityGroup);

    this.applyTheme(def.world);
    this.cam.setLevel(def);

    this.world = new WorldBuilder(WORLDS[def.world - 1].colors, this.scene, def);
    this.world.build();

    this.char = new Mover(def, 'char');
    this.shadow = new Mover(def, 'shadow');
    this.char.spawn(def.start.x, def.start.z);
    this.shadow.spawn(def.start.x, def.start.z);

    // wire door/platform refs into movers
    const doorsMap = new Map();
    for (const d of def.doors) doorsMap.set(d.id, false);
    this.char.doors = doorsMap;
    this.shadow.doors = doorsMap;
    this.char.platforms = [];
    this.shadow.platforms = [];
    this.platformObjs = [];
    for (const pm of this.world.platformMeshes) {
      this.platformObjs.push(pm);
      this.char.platforms.push(pm);
      this.shadow.platforms.push(pm);
    }

    this.puzzle = new Puzzle(def);
    this.puzzle.setEntities([this.char, this.shadow]);
    this.char.puzzle = this.puzzle;
    this.shadow.puzzle = this.puzzle;

    // character meshes
    this.charMesh = this._buildCharMesh();
    this.shadowMesh = this._buildShadowMesh();
    this.ringMesh = this._buildRing();

    this.active = this.char;
    this.cam.focus(this.active);

    this.ui.onLevelStart(def);
    Snd.Sfx.start();
  }

  _buildCharMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.5, 0.3),
      new THREE.MeshLambertMaterial({ color: 0xffe9d6 })
    );
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 12),
      new THREE.MeshLambertMaterial({ color: 0xffe9d6 })
    );
    head.position.y = 1.08;
    head.castShadow = true;
    g.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.1, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x1a2a55 })
    );
    visor.position.set(0, 1.08, 0.14);
    g.add(visor);

    const scarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x39e6ff })
    );
    scarf.position.y = 0.5;
    g.add(scarf);
    this.scarf = scarf;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), new THREE.MeshLambertMaterial({ color: 0x2a3350 }));
    legL.position.set(-0.12, 0.14, 0);
    const legR = legL.clone();
    legR.position.x = 0.12;
    g.add(legL, legR);
    this.legs = [legL, legR];

    g.userData.kind = 'char';
    this.entityGroup.add(g);
    return g;
  }

  _buildShadowMesh() {
    const g = new THREE.Group();
    const blob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.42, 0.2, 16),
      new THREE.MeshLambertMaterial({ color: 0x191233, transparent: true, opacity: 0.92 })
    );
    blob.position.y = 0.1;
    g.add(blob);
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.52, 0.05, 16),
      new THREE.MeshBasicMaterial({ color: 0xa06bff, transparent: true, opacity: 0.25 })
    );
    halo.position.y = 0.02;
    g.add(halo);
    g.userData.kind = 'shadow';
    this.entityGroup.add(g);
    return g;
  }

  _buildRing() {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x3dffb0, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    this.entityGroup.add(ring);
    return ring;
  }

  // ---------- input API (from ui) ----------
  setMove(x, z) { this.input.x = x; this.input.z = z; }

  requestJump() {
    if (this.state !== 'playing') return;
    this.input.jump = true;
  }

  requestSwitch() {
    if (this.state !== 'playing') return;
    if (this.switchCd > 0) return;
    this.switchCd = SWITCH_COOLDOWN;
    this.active = this.active === this.char ? this.shadow : this.char;
    this.cam.focus(this.active);
    if (this.active === this.shadow) Snd.Sfx.switchTo(); else Snd.Sfx.switchFrom();
    Snd.haptic(14);
    this.ui.onSwitch(this.active.kind);
  }

  pause() {
    if (this.state === 'playing') { this.state = 'paused'; this.ui.onPause(); }
  }

  resume() {
    if (this.state === 'paused') { this.state = 'playing'; this.ui.onResume(); }
  }

  quitToLevels() {
    this.state = 'menu';
    this.ui.showLevelSelect(this.level.world);
  }

  restart() {
    if (!this.level) return;
    this.loadLevel(this.level.id);
  }

  // ---------- main loop ----------
  frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.033, Math.max(0.0001, now - (this.last || now)));
    this.last = now;
    this.time += dt;
    try {
      this._frameInner(now, dt);
    } catch (e) {
      console.error('frame error', e);
      if (typeof window !== 'undefined') window.__ssLastError = String((e && e.stack) || e);
    }
    this.renderer.render(this.scene, this.camera);
  }

  _frameInner(now, dt) {
    if (this.state === 'playing') {
      this._updatePlaying(dt);
    } else if (this.state === 'dead') {
      // fade in after death
      if (now >= this.deadAt + 0.9) this.restart();
    }

    // world visuals animate in playing & complete states
    if (this.world && (this.state === 'playing' || this.state === 'complete')) {
      this.world.update(dt, this.time, {
        platePressed: (x, z) => this.puzzle.platePressed(x, z),
        switchActive: (x, z) => this.puzzle.switchActive(x, z, this.time),
        switchMax: (x, z) => this.puzzle.switchMax(x, z),
        switchRemain: (x, z) => this.puzzle.switchRemain(x, z, this.time),
        beamOn: (b) => this.puzzle.beamOn(b),
        platformPos: (def, t) => this._platformPos(def, t),
      });
      this._updateEntityMeshes(dt);
      this._updateDoors();
      this._updateFade(dt);
    }

    if (this.state === 'playing') {
      this.cam.update(dt, this.time);
    }
  }

  _platformPos(def, t) {
    const x = ((t * def.speed + def.phase) % 1 + 1) % 1;
    const offset = (Math.sin(x * Math.PI * 2) * 0.5 + 0.5) * def.span;
    if (def.axis === 'x') {
      return { x: def.x + offset, z: def.z };
    }
    return { x: def.x, z: def.z + offset };
  }

  _updatePlaying(dt) {
    this.levelTime += dt;
    this.switchCd = Math.max(0, this.switchCd - dt);

    // update platform physics positions
    for (const pm of this.platformObjs) {
      const pos = this._platformPos(pm.def, this.time);
      pm.pos = { x: pos.x, y: pm.y, z: pos.z };
    }

    const inp = { x: this.input.x, z: this.input.z, jump: this.input.jump };
    this.char.step(dt, inp, this);
    this.shadow.step(dt, { x: 0, z: 0, jump: false }, this);
    this.input.jump = false;

    // plate pressure uses both entities
    for (const p of this.puzzle.plates) {
      if (p.justTriggered) {
        Snd.Sfx.plate();
        Snd.haptic(10);
      }
    }

    const res = this.puzzle.update(dt, this.time);

    // gem pickup feedback
    for (const g of this.puzzle.gems) {
      if (g.taken && g.takenBy && !g._sfxPlayed) {
        g._sfxPlayed = true;
        Snd.Sfx.gem();
        Snd.haptic(18);
      }
    }

    // door feedback
    const doorOpen = this.puzzle.doors;
    for (const [key, d] of doorOpen) {
      const was = this._doorFeedback.get(key);
      if (was === false && d.open) {
        Snd.Sfx.door();
        Snd.haptic(12);
      }
      this._doorFeedback.set(key, d.open);
    }

    // deaths
    if (this.char.dead || this.shadow.dead) {
      const deadEnt = this.char.dead ? this.char : this.shadow;
      if (deadEnt.deathReason === 'void') Snd.Sfx.fall();
      else Snd.Sfx.death();
      Snd.haptic(30);
      this.deadAt = this.time;
      this.state = 'dead';
      this.ui.onDeath(deadEnt.deathReason);
      return;
    }

    if (res.complete) {
      this.completeAt = this.time;
      this.state = 'complete';
      this._finishLevel();
    }

    // HUD
    this.ui.updateHud(this.levelTime, this.puzzle.gems.filter((g) => g.taken).length, this.puzzle.gems.length, this.active.kind);
  }

  _finishLevel() {
    const gems = this.puzzle.gems.filter((g) => g.taken).length;
    const gemsTotal = this.puzzle.gems.length;
    const stars = calculateStars(this.level, this.levelTime, gems);
    Snd.Sfx.win();
    Snd.haptic([30, 40, 60]);
    this.ui.onComplete(this.level, this.levelTime, stars, gems, gemsTotal);
  }

  _updateEntityMeshes(dt) {
    // character
    const ch = this.charMesh;
    const e = this.char;
    if (!e.dead) {
      ch.position.copy(e.pos);
      ch.position.y = e.pos.y;
      // orientation
      const moving = Math.abs(this.input.x) + Math.abs(this.input.z) > 0.01;
      if (moving && this.active === e) {
        const targetYaw = Math.atan2(this.input.x, this.input.z);
        // smooth turn
        let d = targetYaw - ch.rotation.y;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        ch.rotation.y += d * Math.min(1, dt * 10);
      }
      const bob = moving && e.grounded ? Math.sin(this.time * 12) * 0.05 : 0;
      ch.position.y += bob;
      this.scarf.rotation.y = Math.sin(this.time * 6) * 0.4;
      this.legs[0].rotation.x = moving ? Math.sin(this.time * 12) * 0.6 : 0;
      this.legs[1].rotation.x = moving ? -Math.sin(this.time * 12) * 0.6 : 0;
      if (!e.grounded) {
        ch.scale.set(1.08, 0.9, 1.08);
      } else {
        ch.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 10));
      }
    } else {
      ch.visible = false;
    }

    // shadow
    const sh = this.shadowMesh;
    const se = this.shadow;
    if (!se.dead) {
      sh.visible = true;
      sh.position.copy(se.pos);
      sh.position.y = Math.max(0.02, se.pos.y - 0.05);
    } else {
      sh.visible = false;
    }

    // active ring
    if (this.active && this.state !== 'dead') {
      this.ringMesh.visible = true;
      const a = this.active;
      this.ringMesh.position.copy(a.pos);
      this.ringMesh.position.y = Math.max(0.05, a.pos.y + 0.06);
      const c = a.kind === 'shadow' ? 0xa06bff : 0x3dffb0;
      this.ringMesh.material.color.setHex(c);
      this.ringMesh.rotation.z = this.time * 1.5;
    } else {
      this.ringMesh.visible = false;
    }
  }

  _updateDoors() {
    // door open state -> world visuals
    for (const d of this.world.doors) {
      const key = `${d.x},${d.z}`;
      const st = this.puzzle.doors.get(key);
      d.open = !!(st && st.open);
    }
  }

  _updateFade(dt) {
    this.startFade = Math.max(0, this.startFade - dt * 2);
    this.ui.setFade(this.startFade);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
}
