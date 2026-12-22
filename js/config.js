// Central tuning values. Change numbers here rather than in the modules.

export const QUALITY_PRESETS = {
  LOW:    { pixelRatio: 0.6,  shadows: false, shadowMapSize: 512,  drawDistance: 170, detailDistance: 45,  trafficCount: 6  },
  MEDIUM: { pixelRatio: 0.85, shadows: true,  shadowMapSize: 1024, drawDistance: 250, detailDistance: 70,  trafficCount: 12 },
  HIGH:   { pixelRatio: 1.25, shadows: true,  shadowMapSize: 2048, drawDistance: 340, detailDistance: 110, trafficCount: 20 },
};

export const WORLD = {
  blocksPerSide: 5,
  blockSize: 54,
  roadWidth: 12,
  sidewalkWidth: 3,
  dayLengthSeconds: 720,
  startHour: 9,
};

export const PLAYER = {
  walkSpeed: 3.4,
  runSpeed: 7.4,
  jumpSpeed: 6.6,
  gravity: -18,
  radius: 0.4,
  cameraDistance: 5.6,
};

export const ASSET_URL = 'models/character.glb';

const STORAGE_KEY = 'darius_cole_quality';

export function detectDefaultQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  return cores <= 4 || memory <= 3 ? 'LOW' : 'MEDIUM';
}

export function getSavedQuality() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && QUALITY_PRESETS[saved]) return saved;
  } catch (e) { /* storage blocked: fall through */ }
  return detectDefaultQuality();
}

export function saveQuality(name) {
  try { localStorage.setItem(STORAGE_KEY, name); } catch (e) { /* ignore */ }
}
