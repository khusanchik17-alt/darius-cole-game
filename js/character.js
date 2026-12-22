// Loads models/character.glb and runs its embedded AnimationMixer clips.
// One-shot clips "block" the character until they finish; looping clips do not.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const CLIPS = {
  IDLE: 'Idle',
  WALK: 'Walking',
  RUN: 'Running',
  JUMP: 'Jumping',
  LAND: 'Landing',
  SIT: 'Sitting',
  STAND_UP: 'StandingUp',
  PUNCH: 'Punching',
  LIE: 'LyingDown',
  GET_UP: 'GettingUp',
};

const LOOPING = new Set([CLIPS.IDLE, CLIPS.WALK, CLIPS.RUN, CLIPS.SIT]);
const BLOCKING = new Set([CLIPS.LAND, CLIPS.STAND_UP, CLIPS.PUNCH, CLIPS.LIE, CLIPS.GET_UP]);

export async function loadCharacter(url, onProgress) {
  const gltf = await new GLTFLoader().loadAsync(url, onProgress);
  gltf.scene.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; }
  });
  return { model: gltf.scene, clips: gltf.animations };
}

export class CharacterAnimator {
  constructor(model, clips) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.missing = Object.values(CLIPS).filter((n) => !this.actions.has(n));
    this.current = null;
    this.currentName = null;
    this.busy = false;
    this.mixer.addEventListener('finished', (e) => {
      const name = e.action.getClip().name;
      if (name === this.currentName && BLOCKING.has(name)) this.busy = false;
    });
  }

  play(name, { fade = 0.2 } = {}) {
    const next = this.actions.get(name);
    if (!next) return null;
    if (name === this.currentName && LOOPING.has(name)) return next;

    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (LOOPING.has(name)) {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = false;
    } else {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;   // hold the last pose
    }
    next.fadeIn(fade).play();
    if (this.current && this.current !== next) this.current.fadeOut(fade);

    this.current = next;
    this.currentName = name;
    this.busy = BLOCKING.has(name);
    return next;
  }

  update(dt) { this.mixer.update(dt); }
}
