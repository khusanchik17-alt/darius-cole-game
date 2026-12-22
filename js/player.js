// Player state: movement, jump/landing physics, punch, sit, lie, and the
// rules that decide which animation plays. Animation changes are requested
// through CharacterAnimator, which handles crossfades.

import * as THREE from 'three';
import { PLAYER } from './config.js';
import { CLIPS } from './character.js';

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class Player {
  constructor(animator, model, colliders, bounds) {
    this.animator = animator;
    this.model = model;
    this.colliders = colliders;
    this.bounds = bounds;
    this.position = new THREE.Vector3();
    this.facing = 0;
    this.velY = 0;
    this.onGround = true;
    this.sitting = false;
    this.lying = false;
    this._apply();
  }

  update(dt, input, yaw) {
    const a = this.animator;

    if (!this.onGround) {
      this.velY += PLAYER.gravity * dt;
      this.position.y += this.velY * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velY = 0;
        this.onGround = true;
        a.play(CLIPS.LAND, { fade: 0.08 });
      }
    }

    // A one-shot action owns the body until it finishes.
    if (a.busy) { this._apply(); return; }

    if (this.onGround) {
      if (input.lie && !this.sitting) {
        this.lying = !this.lying;
        a.play(this.lying ? CLIPS.LIE : CLIPS.GET_UP, { fade: 0.15 });
        this._apply(); return;
      }
      if (input.sit && !this.lying) {
        this.sitting = !this.sitting;
        a.play(this.sitting ? CLIPS.SIT : CLIPS.STAND_UP, { fade: 0.15 });
        this._apply(); return;
      }
      if (this.sitting || this.lying) { this._apply(); return; }

      if (input.jump) {
        this.velY = PLAYER.jumpSpeed;
        this.onGround = false;
        a.play(CLIPS.JUMP, { fade: 0.08 });
      } else if (input.punch) {
        a.play(CLIPS.PUNCH, { fade: 0.05 });
        this._apply(); return;
      }
    }

    const mag = Math.min(1, Math.hypot(input.mx, input.my));
    if (mag > 0.05) {
      // Camera-relative movement: forward points away from the camera.
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const rx = -fz, rz = fx;
      let dx = fx * input.my + rx * input.mx;
      let dz = fz * input.my + rz * input.mx;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const speed = (input.run ? PLAYER.runSpeed : PLAYER.walkSpeed) * mag * (this.onGround ? 1 : 0.85);
      this.position.x += dx * speed * dt;
      this.position.z += dz * speed * dt;
      this._resolve();
      this.facing = lerpAngle(this.facing, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12));
      if (this.onGround) a.play(input.run ? CLIPS.RUN : CLIPS.WALK);
    } else if (this.onGround) {
      a.play(CLIPS.IDLE);
    }
    this._apply();
  }

  _apply() {
    this.model.position.copy(this.position);
    this.model.rotation.y = this.facing;
  }

  // Push the capsule (radius) out of building and tree boxes.
  _resolve() {
    const r = PLAYER.radius;
    const p = this.position;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.colliders) {
        const cx = Math.max(c.minX, Math.min(p.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
        const dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 < 1e-8) {
          const left = p.x - c.minX, right = c.maxX - p.x;
          const back = p.z - c.minZ, front = c.maxZ - p.z;
          const m = Math.min(left, right, back, front);
          if (m === left) p.x = c.minX - r;
          else if (m === right) p.x = c.maxX + r;
          else if (m === back) p.z = c.minZ - r;
          else p.z = c.maxZ + r;
        } else {
          const d = Math.sqrt(d2), push = (r - d) / d;
          p.x += dx * push;
          p.z += dz * push;
        }
      }
    }
    p.x = Math.max(this.bounds.minX, Math.min(p.x, this.bounds.maxX));
    p.z = Math.max(this.bounds.minZ, Math.min(p.z, this.bounds.maxZ));
  }
}
