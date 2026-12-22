// camera.js — smooth third-person / isometric follow
import * as THREE from './three.module.min.js';

export class GameCamera {
  constructor(camera, level) {
    this.camera = camera;
    this.target = null;
    this.smooth = new THREE.Vector3();
    this.pulse = 0;
    this.dist = 10;
    this.pitch = 0.62;
    this.yaw = Math.PI * 0.26;
    if (level) this.setLevel(level);
  }

  setLevel(level) {
    if (!level) return;
    const size = Math.max(level.w, level.h);
    this.dist = THREE.MathUtils.clamp(size * 0.9, 8.5, 16);
  }

  focus(entity) {
    this.target = entity;
    this.pulse = 1;
  }

  update(dt, t) {
    if (!this.target) return;
    const e = this.target.pos;
    const p = this.target;
    // smoothing position
    if (!this.smooth.length()) this.smooth.copy(e);
    const k = 1 - Math.exp(-6.5 * dt);
    this.smooth.lerp(e, k);

    const dist = this.dist * (1 + this.pulse * 0.16);
    this.pulse = Math.max(0, this.pulse - dt * 1.6);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const off = new THREE.Vector3(
      sy * cp * dist,
      sp * dist,
      cy * cp * dist
    );
    this.camera.position.copy(this.smooth).add(off);
    this.camera.lookAt(this.smooth.x, this.smooth.y + 1.1, this.smooth.z);
    this.camera.near = 0.1;
    this.camera.far = 120;
  }
}
