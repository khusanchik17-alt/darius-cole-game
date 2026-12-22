// Procedural open-world city: roads, sidewalks, blocks, buildings, shops,
// parks, trees and street lights. Geometry is merged per block and material,
// so the whole city costs only a few dozen draw calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD } from './config.js';

const PITCH = WORLD.blockSize + WORLD.roadWidth;
const GRID = WORLD.blocksPerSide;
const HALF = ((GRID - 1) * PITCH) / 2;
const EXTENT_MIN = -HALF - PITCH / 2;
const EXTENT_MAX = HALF + PITCH / 2;
const TILE_U = 6;      // metres per window tile, horizontal
const TILE_V = 7.2;    // metres per window tile, vertical
const ROAD_DASH = 12;  // metres per dashed-line tile

const BUILDING_COLORS = ['#c9b79c', '#a7b3bf', '#d9d2c5', '#8c9bab', '#b5846a', '#e0dcd3', '#6f7f8f', '#c2a57c', '#9fb5a4'];
const AWNING_COLORS = ['#b3343a', '#2f6f9f', '#e0a030', '#3f8f5a', '#7a4aa0'];
const SIDEWALK = '#b9bcc2';
const GRASS = '#4d7a3a';
const TRUNK = '#5a3d28';
const LEAF_A = '#2f6b34';
const LEAF_B = '#3a7d3d';
const POLE = '#2d3238';
const LAMP = '#fff2d0';

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Collects geometries that share one material; each gets a vertex colour.
class Bucket {
  constructor() { this.geos = []; }
  add(geo, color) {
    const n = geo.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geos.push(geo);
  }
  build() {
    if (!this.geos.length) return null;
    const merged = mergeGeometries(this.geos, false);
    this.geos.forEach((g) => g.dispose());
    return merged;
  }
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cylinder = (rt, rb, h, seg, x, y, z) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const cone = (r, h, seg, x, y, z) => new THREE.ConeGeometry(r, h, seg).translate(x, y, z);
const sphere = (r, x, y, z) => new THREE.SphereGeometry(r, 6, 4).translate(x, y, z);

function remapUV(geo, fn) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = fn(uv.getX(i), uv.getY(i));
    uv.setXY(i, a, b);
  }
  return geo;
}

function makeWindowTextures(rand) {
  const size = 256;
  const dc = document.createElement('canvas');
  const ec = document.createElement('canvas');
  dc.width = dc.height = ec.width = ec.height = size;
  const d = dc.getContext('2d');
  const e = ec.getContext('2d');
  d.fillStyle = '#ffffff'; d.fillRect(0, 0, size, size);
  e.fillStyle = '#000000'; e.fillRect(0, 0, size, size);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const x = c * 128 + 28, y = r * 128 + 24, w = 72, h = 80;
      d.fillStyle = '#3b4759'; d.fillRect(x, y, w, h);
      d.fillStyle = '#56667f'; d.fillRect(x + 6, y + 6, w - 12, h - 12);
      const lit = rand() < 0.55;
      e.fillStyle = lit ? (rand() < 0.5 ? '#ffd58a' : '#ffbf6b') : '#000000';
      e.fillRect(x + 6, y + 6, w - 12, h - 12);
    }
  }
  const map = new THREE.CanvasTexture(dc);
  const emissive = new THREE.CanvasTexture(ec);
  map.colorSpace = THREE.SRGBColorSpace;
  emissive.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, emissive]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  return { map, emissive };
}

function makeRoadTexture(rand) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2d3036'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = rand() < 0.5 ? '#383c44' : '#25282d';
    g.fillRect(rand() * 128, rand() * 128, 2, 2);
  }
  g.fillStyle = '#e8e2c0'; g.fillRect(0, 62, 64, 4);
  g.fillStyle = '#d9d9d6'; g.fillRect(0, 3, 128, 3); g.fillRect(0, 122, 128, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function buildRoads(bucket) {
  const len = EXTENT_MAX - EXTENT_MIN;
  const mid = (EXTENT_MAX + EXTENT_MIN) / 2;
  const lines = [];
  for (let k = 0; k <= GRID; k++) {
    const c = EXTENT_MIN + k * PITCH;
    lines.push(c);
    // Road running along Z
    const ns = new THREE.PlaneGeometry(WORLD.roadWidth, len).rotateX(-Math.PI / 2).translate(c, 0.03, mid);
    remapUV(ns, (u, v) => [v * len / ROAD_DASH, u]);
    bucket.add(ns, '#ffffff');
    // Road running along X
    const ew = new THREE.PlaneGeometry(len, WORLD.roadWidth).rotateX(-Math.PI / 2).translate(mid, 0.035, c);
    remapUV(ew, (u, v) => [u * len / ROAD_DASH, v]);
    bucket.add(ew, '#ffffff');
  }
  return lines;
}

function addTree(props, colliders, x, z) {
  const base = 0.16;
  props.add(cylinder(0.22, 0.32, 3.0, 6, x, base + 1.5, z), TRUNK);
  props.add(cone(2.2, 4.8, 7, x, base + 4.4, z), LEAF_A);
  props.add(cone(1.6, 3.6, 7, x, base + 6.7, z), LEAF_B);
  colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
}

function addLamp(props, lamps, x, z) {
  const base = 0.16;
  props.add(cylinder(0.12, 0.14, 6.4, 5, x, base + 3.2, z), POLE);
  lamps.add(sphere(0.45, x, base + 6.5, z), LAMP);
}

function addMesh(parent, geo, mat, ctx, cast) {
  if (!geo) return null;
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.castShadow = cast;
  parent.add(m);
  if (cast) ctx.shadowMeshes.push(m);
  return m;
}

function buildBlock(scene, ctx, mats, cx, cz, rand) {
  const s = WORLD.blockSize, sw = WORLD.sidewalkWidth, inner = s - sw * 2;
  const ground = new Bucket(), buildings = new Bucket(), props = new Bucket(), lamps = new Bucket();

  ground.add(box(s, 0.16, s, cx, 0.08, cz), SIDEWALK);

  if (rand() < 0.2) {
    // Park block
    ground.add(box(inner, 0.02, inner, cx, 0.17, cz), GRASS);
    for (let k = 0; k < 7; k++) {
      addTree(props, ctx.colliders, cx + (rand() - 0.5) * (inner - 6), cz + (rand() - 0.5) * (inner - 6));
    }
  } else {
    // Four building plots, one per quadrant
    const q = inner / 2;
    for (const qx of [-1, 1]) {
      for (const qz of [-1, 1]) {
        const qcx = cx + (qx * q) / 2, qcz = cz + (qz * q) / 2;
        if (rand() < 0.2) { addTree(props, ctx.colliders, qcx, qcz); continue; }
        const w = 12 + rand() * 6, d = 12 + rand() * 6;
        const h = (2 + Math.floor(rand() * 8)) * 3.6;
        const x = qcx + (rand() - 0.5) * 2, z = qcz + (rand() - 0.5) * 2;
        const color = BUILDING_COLORS[Math.floor(rand() * BUILDING_COLORS.length)];
        buildings.add(remapUV(box(w, h, d, x, h / 2 + 0.16, z), (u, v) => [u * (w + d) / (2 * TILE_U), v * h / TILE_V]), color);
        ctx.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
        if (rand() < 0.45) {
          // Shop awning on the road-facing side
          const ax = x + qx * (w / 2 + 0.7);
          props.add(box(1.4, 0.25, d * 0.7, ax, 3.4, z), AWNING_COLORS[Math.floor(rand() * AWNING_COLORS.length)]);
        }
      }
    }
  }

  // Street trees along the sidewalk edges
  const off = s / 2 - sw / 2;
  for (let t = -s / 2 + 8; t < s / 2 - 7; t += 12) {
    addTree(props, ctx.colliders, cx + t, cz - off);
    addTree(props, ctx.colliders, cx + t, cz + off);
    addTree(props, ctx.colliders, cx - off, cz + t);
    addTree(props, ctx.colliders, cx + off, cz + t);
  }

  // Street lights at the four corners
  const lo = s / 2 - 1.2;
  for (const [x, z] of [[cx - lo, cz - lo], [cx + lo, cz - lo], [cx - lo, cz + lo], [cx + lo, cz + lo]]) {
    addLamp(props, lamps, x, z);
  }

  // Core (always drawn within draw distance) and detail (LOD: props and lamps)
  const core = new THREE.Group();
  const detail = new THREE.Group();
  scene.add(core, detail);
  addMesh(core, ground.build(), mats.ground, ctx, false);
  addMesh(core, buildings.build(), mats.building, ctx, true);
  addMesh(detail, props.build(), mats.props, ctx, true);
  addMesh(detail, lamps.build(), mats.lamp, ctx, true);
  return { cx, cz, core, detail };
}

export function createWorld(scene) {
  const rand = mulberry32(20260615);
  const windows = makeWindowTextures(rand);
  const materials = {
    building: new THREE.MeshStandardMaterial({
      map: windows.map, emissiveMap: windows.emissive, emissive: 0xffffff,
      emissiveIntensity: 0, vertexColors: true, roughness: 0.85,
    }),
    ground: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    road: new THREE.MeshStandardMaterial({ map: makeRoadTexture(rand), vertexColors: true, roughness: 0.9 }),
    props: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    lamp: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe2a6, emissiveIntensity: 0, roughness: 0.4 }),
  };
  const ctx = { colliders: [], shadowMeshes: [] };

  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 1 })
  );
  base.position.y = -0.01;
  base.receiveShadow = true;
  scene.add(base);

  const roadBucket = new Bucket();
  const roadLines = buildRoads(roadBucket);
  addMesh(scene, roadBucket.build(), materials.road, ctx, false);

  const blocks = [];
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      blocks.push(buildBlock(scene, ctx, materials, -HALF + i * PITCH, -HALF + j * PITCH, rand));
    }
  }

  return {
    colliders: ctx.colliders,
    roadLines,
    extent: [EXTENT_MIN, EXTENT_MAX],
    bounds: { minX: EXTENT_MIN + 1, maxX: EXTENT_MAX - 1, minZ: EXTENT_MIN + 1, maxZ: EXTENT_MAX - 1 },
    materials,
    update(focus, quality) {
      for (const b of blocks) {
        const d = Math.hypot(b.cx - focus.x, b.cz - focus.z);
        b.core.visible = d < quality.drawDistance;
        b.detail.visible = d < quality.detailDistance;
      }
    },
    setShadows(on) {
      for (const m of ctx.shadowMeshes) m.castShadow = on;
    },
  };
}
