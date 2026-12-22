// Sun, sky, fog and day/night cycle. Windows and street lights glow at night.

import * as THREE from 'three';

const DAY_SKY = new THREE.Color(0x8fc3f5);
const NIGHT_SKY = new THREE.Color(0x060a16);
const DUSK = new THREE.Color(0xf0875a);
const SUN_RANGE = 170;
const tmp = new THREE.Color();

export function createEnvironment(scene) {
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x44464c, 0.9);
  const sun = new THREE.DirectionalLight(0xffebc4, 1.8);
  sun.castShadow = false;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 420 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.background = DAY_SKY.clone();
  scene.fog = new THREE.Fog(DAY_SKY.clone(), 80, 250);

  return {
    setShadows(enabled, size) {
      sun.castShadow = enabled;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
    },
    update(hour, focus, quality, mats) {
      const t = ((hour - 6) / 12) * Math.PI;   // 0 at 06:00, PI at 18:00
      const elev = Math.sin(t);
      const day = THREE.MathUtils.smoothstep(elev, -0.12, 0.12);
      const night = 1 - day;

      sun.position.set(focus.x - Math.cos(t) * SUN_RANGE, Math.max(5, elev * SUN_RANGE), focus.z + 90);
      sun.target.position.set(focus.x, 0, focus.z);
      sun.target.updateMatrixWorld();
      sun.intensity = Math.max(0, elev) * 1.9;
      hemi.intensity = 0.25 + day * 0.6;

      tmp.copy(NIGHT_SKY).lerp(DAY_SKY, day);
      tmp.lerp(DUSK, Math.max(0, 1 - Math.abs(elev) / 0.3) * 0.5);
      scene.background.copy(tmp);
      scene.fog.color.copy(tmp);
      scene.fog.near = quality.drawDistance * 0.35;
      scene.fog.far = quality.drawDistance * 0.95;

      mats.building.emissiveIntensity = night * 1.2;
      mats.lamp.emissiveIntensity = 0.05 + night * 2.4;
    },
  };
}
