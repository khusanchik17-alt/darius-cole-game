// Simple traffic: boxy cars driving the road lanes in both directions.
// Vehicles are placeholder-quality primitives by design (they are not
// characters); swap in a GLB later through the same InstancedMesh.

import * as THREE from 'three';

const MAX_CARS = 20;
const COLORS = ['#c0392b', '#2c3e50', '#ecf0f1', '#f1c40f', '#7f8c8d', '#1f6fb4', '#27ae60'];
const UP = new THREE.Vector3(0, 1, 0);

export class Traffic {
  constructor(scene, lines, extent) {
    this.lines = lines;
    this.min = extent[0];
    this.max = extent[1];
    this.active = MAX_CARS;

    const geo = new THREE.BoxGeometry(2.0, 1.0, 4.2).translate(0, 0.6, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_CARS);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.cars = [];
    const color = new THREE.Color();
    for (let i = 0; i < MAX_CARS; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.cars.push({
        alongX: Math.random() < 0.5,
        base: lines[Math.floor(Math.random() * lines.length)] + side * 2.8,
        dir: side,
        s: this.min + Math.random() * (this.max - this.min),
        speed: 7 + Math.random() * 6,
      });
      this.mesh.setColorAt(i, color.set(COLORS[i % COLORS.length]));
    }
    this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    this._m = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
  }

  setCount(n) { this.active = Math.min(MAX_CARS, n); }

  update(dt) {
    const span = this.max - this.min;
    for (let i = 0; i < MAX_CARS; i++) {
      const c = this.cars[i];
      c.s += c.speed * c.dir * dt;
      if (c.s > this.max) c.s -= span;
      else if (c.s < this.min) c.s += span;

      if (c.alongX) this._p.set(c.s, 0.02, c.base);
      else this._p.set(c.base, 0.02, c.s);

      const ry = c.alongX ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
      this._q.setFromAxisAngle(UP, ry);
      const k = i < this.active ? 1 : 0;
      this._s.set(k, k, k);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
