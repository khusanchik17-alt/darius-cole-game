// Smooth third-person camera orbiting the player.

import * as THREE from 'three';
import { PLAYER } from './config.js';

const LOOK_HEIGHT = 1.1;

export class ThirdPersonCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.35;
    this.distance = PLAYER.cameraDistance;
    this._look = new THREE.Vector3();
    this._target = new THREE.Vector3();
    this._ideal = new THREE.Vector3();
    this._ready = false;
  }

  update(dt, focus, autoOrbit = false) {
    if (autoOrbit) this.yaw += dt * 0.12;
    this.pitch = THREE.MathUtils.clamp(this.pitch, 0.1, 0.9);

    this._target.set(focus.x, focus.y + LOOK_HEIGHT, focus.z);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this._ideal.set(
      this._target.x + Math.sin(this.yaw) * cp * this.distance,
      this._target.y + sp * this.distance,
      this._target.z + Math.cos(this.yaw) * cp * this.distance
    );

    const k = this._ready ? 1 - Math.exp(-dt * 8) : 1;
    this.camera.position.lerp(this._ideal, k);
    this._look.lerp(this._target, k);
    this.camera.lookAt(this._look);
    this._ready = true;
  }
}
