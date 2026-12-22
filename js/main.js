// Entry point: renderer, scene assembly, quality switching, game loop.

import * as THREE from 'three';
import { QUALITY_PRESETS, WORLD, ASSET_URL, getSavedQuality, saveQuality } from './config.js';
import { createWorld } from './world.js';
import { createEnvironment } from './environment.js';
import { Traffic } from './traffic.js';
import { loadCharacter, CharacterAnimator, CLIPS } from './character.js';
import { Player } from './player.js';
import { ThirdPersonCamera } from './camera.js';
import { Controls } from './controls.js';
import { createUI } from './ui.js';

const ORIGIN = new THREE.Vector3();
const ui = createUI({ onQuality: (name) => applyQuality(name, true) });

let qualityName = getSavedQuality();
let quality = QUALITY_PRESETS[qualityName];

const renderer = new THREE.WebGLRenderer({
  antialias: qualityName === 'HIGH',
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('game-root').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 600);
const env = createEnvironment(scene);
const world = createWorld(scene);
const traffic = new Traffic(scene, world.roadLines, world.extent);
const controls = new Controls();
const rig = new ThirdPersonCamera(camera);
const clock = { hour: WORLD.startHour };

let animator = null;
let player = null;
let last = performance.now();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function applyQuality(name, persist = false) {
  qualityName = name;
  quality = QUALITY_PRESETS[name];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.shadowMap.enabled = quality.shadows;
  env.setShadows(quality.shadows, quality.shadowMapSize);
  world.setShadows(quality.shadows);
  traffic.setCount(quality.trafficCount);
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  ui.setActiveQuality(name);
  if (persist) saveQuality(name);
  resize();
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const input = controls.read();
  const look = controls.consumeLook();
  rig.yaw -= look.dx * 0.0055;
  rig.pitch += look.dy * 0.003;

  if (player) player.update(dt, input, rig.yaw);
  if (animator) animator.update(dt);

  const focus = player ? player.position : ORIGIN;
  rig.update(dt, focus, !player);

  clock.hour = (clock.hour + (dt * 24) / WORLD.dayLengthSeconds) % 24;
  env.update(clock.hour, focus, quality, world.materials);
  world.update(focus, quality);
  traffic.update(dt);
  ui.setClock(clock.hour);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function init() {
  applyQuality(qualityName);
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);

  try {
    const { model, clips } = await loadCharacter(ASSET_URL, (e) => {
      if (e.lengthComputable) ui.setProgress(e.loaded / e.total);
    });
    scene.add(model);
    animator = new CharacterAnimator(model, clips);
    player = new Player(animator, model, world.colliders, world.bounds);
    animator.play(CLIPS.IDLE, { fade: 0 });
    if (animator.missing.length) {
      ui.showError(`Character loaded, but these animation clips are missing: ${animator.missing.join(', ')}. Re-run blender/generate_darius_cole.py.`);
    }
  } catch (err) {
    console.error(err);
    ui.showError(`Could not load ${ASSET_URL}. Generate it with blender/generate_darius_cole.py (see README). Details: ${err && err.message ? err.message : err}`);
  }
  ui.hideLoading();
}

init();
