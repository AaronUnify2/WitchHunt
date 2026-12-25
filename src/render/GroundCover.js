// The forest floor round Tom (Dec 22): tufts of grass, ferns, dead stalks,
// low plants, fallen leaves and twigs, close enough to matter and no
// further. One draw call: every piece is two crossed cards (or two flat ones,
// for the leaves and twigs) from one atlas (groundCoverSprites.js), placed in
// the world by world/groundCover.js's rules, so nothing swims as he walks.
//
// The ground is cut into tiles. As he moves the tiles coming into reach are
// worked out a few a frame, then the lot is packed into one buffer; a jump
// (a teleport, a cutscene's cut) does them all at once. In the vertex shader
// each piece shrinks away at its own distance, so they thin out with no edge.
//
// They're lit as the ground is (their normals are the ground's, a touch
// toward you, both sides the same), so a tuft is about as dark as the dirt it
// stands in and never glows under the torch; the fog, the mist and the torch's shadows are on them too.
// They sway with the trees: the wind's uniforms are the forest's.

import * as THREE from 'three';
import { makeCoverAtlas, COVER_COLUMNS, COVER_ROWS } from './groundCoverSprites.js';
import { coverAt, PIECES } from '../world/groundCover.js';
import { CoveredGround } from '../world/coveredGround.js';
import { smoothstep } from '../world/noise.js';

const STRIDE = 10; // floats per piece: x, y, z, height; piece, yaw, width, hash; the ground's slope x, z

const VERTEX_COMMON = /* glsl */ `
  attribute vec4 aPlace;
  attribute vec4 aLook;
  attribute vec2 aSlope;
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindSpeed;
  uniform float uWindSpatialScale;
  uniform float uGust;
  uniform vec4 uCoverFade; // metres: the nearest and furthest a piece goes, over how far; the near limit
  uniform vec4 uCoverWind; // sway, flutter, flutter speed, lean in a gust
  uniform float uCoverFlat; // the first piece that lies flat
  uniform float uCoverFace;
  uniform float uCoverFlatEnd; // how far out the flat ones go, as a share of the rest
  uniform vec2 uTintBrightness;
  uniform vec3 uTintWarm;
  uniform vec3 uTintCool;
  varying vec3 vCoverTint;
`;

// The atlas cell. (Rows run down the canvas; v runs up.)
const VERTEX_UV = /* glsl */ `
  vec2 coverCell = vec2(mod(aLook.x, ${COVER_COLUMNS}.0), ${COVER_ROWS - 1}.0 - floor(aLook.x / ${COVER_COLUMNS}.0 + 0.001));
  vMapUv = (coverCell + clamp(uv, 0.006, 0.994)) / vec2(${COVER_COLUMNS}.0, ${COVER_ROWS}.0);
`;

const VERTEX_NORMAL = /* glsl */ `
  vec2 coverTo = cameraPosition.xz - aPlace.xz;
  // The ground's normal, the standing ones turned a little toward you (the torch finds them, as it does the bushes).
  vec3 objectNormal = normalize(vec3(-aSlope.x, 1.0, -aSlope.y) + (aLook.x > uCoverFlat - 0.5 ? 0.0 : uCoverFace) * vec3(coverTo.x, 0.0, coverTo.y) / max(0.5, length(coverTo)));
`;

const VERTEX_PLACE = /* glsl */ `
  float coverDist = distance(cameraPosition.xz, aPlace.xz);
  float coverEnd = mix(uCoverFade.x, uCoverFade.y, aLook.w) * (aLook.x > uCoverFlat - 0.5 ? uCoverFlatEnd : 1.0);
  float coverSize = 1.0 - smoothstep(coverEnd - uCoverFade.z, coverEnd, coverDist);
  // Nor right against the lens (a low camera in the grass).
  coverSize *= smoothstep(uCoverFade.w * 0.5, uCoverFade.w, distance(cameraPosition, aPlace.xyz + vec3(0.0, aPlace.w * 0.5, 0.0)));
  float coverTurn = aLook.y + position.z * 1.7;
  vec2 coverDir = vec2(cos(coverTurn), sin(coverTurn));
  vec2 coverOut; // across the ground from its foot
  float coverUp;
  if (aLook.x > uCoverFlat - 0.5) {
    vec2 flat2 = vec2(position.x, position.y - 0.5) * aLook.z * coverSize * (1.0 - position.z * 0.25);
    coverOut = vec2(flat2.x * coverDir.x - flat2.y * coverDir.y, flat2.x * coverDir.y + flat2.y * coverDir.x);
    coverUp = 0.018 + position.z * 0.02 + 0.03 * abs(position.x);
  } else {
    float tall = aPlace.w * coverSize;
    coverOut = coverDir * position.x * aLook.z * coverSize;
    // The two cards lean apart, so there's something to see from above.
    coverOut += vec2(-coverDir.y, coverDir.x) * (position.z * 2.0 - 1.0) * position.y * tall * 0.28;
    coverUp = position.y * tall - 0.02;
    float bend = position.y * position.y * tall;
    float sway = sin(uTime * uWindSpeed + (aPlace.x + aPlace.z) * uWindSpatialScale) * uCoverWind.x;
    float flutter = sin(uTime * uCoverWind.z + aLook.w * 40.0 + aPlace.x) * uCoverWind.y;
    coverOut += vec2(sway + flutter, flutter * 0.6) * uWindStrength * bend;
    float lean = uGust * uCoverWind.w * (0.65 + 0.35 * sin(uTime * 5.0 - aPlace.x * 0.55 + aLook.w * 3.0));
    coverOut += vec2(0.92, 0.38) * lean * bend;
    coverUp -= lean * bend * 0.35;
  }
  vec3 transformed = aPlace.xyz + vec3(coverOut.x, coverUp + dot(aSlope, coverOut), coverOut.y);
  if (coverSize < 0.02) transformed = aPlace.xyz; // gone: no area, nothing drawn
  float coverTintA = fract(aLook.w * 17.31);
  float coverTintB = fract(aLook.w * 53.77);
  vCoverTint = mix(uTintBrightness.x, uTintBrightness.y, coverTintA) * mix(uTintCool, uTintWarm, coverTintB);
`;

const FRAGMENT_COMMON = /* glsl */ `
  varying vec3 vCoverTint;
  uniform vec2 uCoverAtlas;
`;

// Shrunk by distance, thin blades fade below the cut-out's threshold and
// vanish: lift the alpha by how far it's been shrunk.
const FRAGMENT_MAP = /* glsl */ `
  #include <map_fragment>
  vec2 coverTexel = vMapUv * uCoverAtlas;
  vec2 coverDx = dFdx(coverTexel);
  vec2 coverDy = dFdy(coverTexel);
  float coverLod = max(0.0, 0.5 * log2(max(dot(coverDx, coverDx), dot(coverDy, coverDy))));
  diffuseColor.a *= 1.0 + coverLod * 0.35;
  diffuseColor.rgb *= vCoverTint;
`;

const FRAGMENT_NORMAL = /* glsl */ `
  float faceDirection = 1.0;
  vec3 normal = normalize(vNormal);
  vec3 nonPerturbedNormal = normal;
`;

export class GroundCover {
  // cfg: config.groundCover. presets: config.quality.presets.
  constructor(cfg, presets) {
    this.cfg = cfg;
    this.most = Math.max(...Object.values(presets).map((q) => q.groundCover ?? 0));
    this.furthest = Math.max(...Object.values(presets).map((q) => q.groundCoverReach ?? 0));
    this.across = 0; // squares across a tile (the Quality preset; 0 = off)
    this.reach = 0;
    this.hidden = false; // inside an interior
    this.enabled = true; // debug
    this.covered = new CoveredGround(cfg.covered);
    this.tiles = new Map();
    this.free = [];
    this.wanted = [];
    this.count = 0;
    this.maskVersion = 0;
  }

  // world: ground, terrain, map, forest (its wind). colliders: walls, trunks and rocks to keep out of.
  init(scene, { ground, terrain, map, forest, colliders }, rng) {
    const c = this.cfg;
    this.ground = ground;
    this.terrain = terrain;
    this.map = map;
    this.colliders = colliders;
    this.near = [];
    this.found = [];
    this.on = { open: 0, dirt: 0, moss: 0, clearing: null };
    this.piece = {};
    this.groundAt = this.groundAt.bind(this);

    const span = 2 * Math.ceil((this.furthest + (c.ahead ?? 0) + c.tile) / c.tile) + 1;
    this.capacity = Math.ceil(span * span * 0.85) * this.most * this.most;
    this.data = new Float32Array(this.capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geometry = new THREE.InstancedBufferGeometry();
    const quad = [-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1];
    const position = [];
    const uv = [];
    const index = [];
    for (let q = 0; q < 2; q++) {
      for (let v = 0; v < 4; v++) {
        position.push(quad[v * 2], quad[v * 2 + 1], q);
        uv.push(quad[v * 2] + 0.5, quad[v * 2 + 1]);
      }
      index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // (without one three.js shades it flat)
    this.geometry.setIndex(index);
    this.geometry.setAttribute('aPlace', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    this.geometry.setAttribute('aLook', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    this.geometry.setAttribute('aSlope', new THREE.InterleavedBufferAttribute(this.buffer, 2, 8));
    this.geometry.instanceCount = 0;

    this.atlas = makeCoverAtlas(c.look, rng);
    const w = forest.uniforms;
    this.uniforms = {
      uTime: w.uTime,
      uWindStrength: w.uWindStrength,
      uWindSpeed: w.uWindSpeed,
      uWindSpatialScale: w.uWindSpatialScale,
      uGust: w.uGust,
      uTintBrightness: { value: new THREE.Vector2(...c.look.brightness) },
      uTintWarm: w.uTintWarm,
      uTintCool: w.uTintCool,
      uCoverFade: { value: new THREE.Vector4(1, 2, c.fade.over, c.fade.lens) },
      uCoverWind: { value: new THREE.Vector4(c.wind.sway, c.wind.flutter, c.wind.flutterSpeed, c.wind.gustLean) },
      uCoverFlat: { value: PIECES.indexOf('leaves') },
      uCoverFace: { value: c.look.face },
      uCoverFlatEnd: { value: c.fade.flat ?? 1 },
      uCoverAtlas: { value: new THREE.Vector2(c.look.cell * COVER_COLUMNS, c.look.cell * COVER_ROWS) },
    };
    this.material = new THREE.MeshLambertMaterial({ map: this.atlas, alphaTest: c.alphaTest, side: THREE.DoubleSide });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_COMMON}`)
        .replace('#include <uv_vertex>', VERTEX_UV)
        .replace('#include <beginnormal_vertex>', VERTEX_NORMAL)
        .replace('#include <begin_vertex>', VERTEX_PLACE);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAGMENT_COMMON}`)
        .replace('#include <map_fragment>', FRAGMENT_MAP)
        .replace('#include <normal_fragment_begin>', FRAGMENT_NORMAL);
    };
    this.material.customProgramCacheKey = () => 'ground-cover';
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'groundCover';
    this.mesh.frustumCulled = false; // it's round the camera
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1; // after the trunks and walls in front of it
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  // Once everything's built: where the floors and roofs are.
  survey(scene, skip) {
    this.covered.survey(scene, (x, z) => this.ground.heightAt(x, z), skip);
    this.reset();
  }

  // From the Quality preset: squares across a tile (0 = off), and how far out they reach.
  setQuality(across, reach) {
    this.across = Math.min(across, this.most);
    this.reach = Math.min(reach, this.furthest);
    const f = this.cfg.fade;
    this.uniforms.uCoverFade.value.set(this.reach * f.nearest, this.reach, f.over, f.lens);
    this.reset();
  }

  reset() {
    for (const t of this.tiles.values()) this.free.push(t.data);
    this.tiles.clear();
    this.count = 0;
    this.geometry.instanceCount = 0;
  }

  // What's under (x, z), for the rules: null where nothing should grow at all.
  groundAt(x, z) {
    const g = this.ground;
    if (this.covered.has(x, z)) return null;
    if (z < g.cliffZ(x) + this.cfg.cliffGap) return null;
    for (const c of this.near) {
      if (c.seg) {
        const ex = c.bx - c.ax;
        const ez = c.bz - c.az;
        const t = Math.max(0, Math.min(1, ((x - c.ax) * ex + (z - c.az) * ez) / (ex * ex + ez * ez || 1)));
        if (Math.hypot(x - c.ax - ex * t, z - c.az - ez * t) < c.t + 0.12) return null;
      } else if (Math.hypot(x - c.x, z - c.z) < (c.r ?? 0) + 0.05) return null;
    }
    const on = this.on;
    on.open = g.openAt(x, z);
    on.dirt = g.dirtAt(x, z);
    on.moss = this.terrain.mossAt(x, z, on.open);
    on.clearing = null;
    // Dec 25: long grass come back into a clearing: as thick and tall as where the trees start.
    if ((g.brushAt?.(x, z) ?? 0) > 0.3) {
      on.open = this.cfg.forestOpen;
      on.dirt = 0;
      return on;
    }
    for (const c of this.tileClearings) if (Math.hypot(x - c.x, z - c.z) < c.radius) on.clearing = c.kind === 'home' ? 'yard' : 'clearing';
    return on;
  }

  // Work out tile (ti, tj)'s pieces.
  fillTile(ti, tj) {
    const c = this.cfg;
    const n = this.across;
    const size = c.tile / n;
    const g = this.ground;
    const mx = (ti + 0.5) * c.tile;
    const mz = (tj + 0.5) * c.tile;
    // Only what's in this tile (the grid gives everything within its widest collider's reach).
    const all = this.colliders.query(mx, mz, c.tile, this.found);
    this.near.length = 0;
    for (const k of all) if (!k.off && Math.hypot(k.x - mx, k.z - mz) < (k.r ?? 0) + c.tile) this.near.push(k);
    this.tileClearings = this.map.clearings.filter((k) => Math.hypot(k.x - mx, k.z - mz) < k.radius + c.tile);
    const data = this.free.pop() ?? new Float32Array(this.most * this.most * STRIDE);
    let k = 0;
    for (let j = tj * n; j < (tj + 1) * n; j++) {
      for (let i = ti * n; i < (ti + 1) * n; i++) {
        const p = coverAt(c, i, j, size, this.groundAt, this.piece);
        if (!p) continue;
        const o = k * STRIDE;
        data[o] = p.x;
        data[o + 1] = g.heightAt(p.x, p.z);
        data[o + 2] = p.z;
        data[o + 3] = p.height;
        data[o + 4] = p.piece;
        data[o + 5] = p.yaw;
        data[o + 6] = p.width;
        data[o + 7] = p.hash;
        data[o + 8] = (g.heightAt(p.x + 0.5, p.z) - g.heightAt(p.x - 0.5, p.z));
        data[o + 9] = (g.heightAt(p.x, p.z + 0.5) - g.heightAt(p.x, p.z - 0.5));
        k++;
      }
    }
    return { data, count: k };
  }

  // The dozer has cut the ground here: those tiles again (Terrain.updateMasks).
  cut() {
    const box = this.terrain.maskBox;
    this.maskVersion = this.terrain.maskVersion;
    const g = this.ground;
    const c = this.cfg;
    const x0 = Math.floor((g.geo.xMin + box[0] * g.maskCell) / c.tile);
    const z0 = Math.floor((g.geo.zMin + box[1] * g.maskCell) / c.tile);
    const x1 = Math.floor((g.geo.xMin + box[2] * g.maskCell) / c.tile);
    const z1 = Math.floor((g.geo.zMin + box[3] * g.maskCell) / c.tile);
    for (const t of this.tiles.values()) if (t.ti >= x0 && t.ti <= x1 && t.tj >= z0 && t.tj <= z1) t.stale = true;
  }

  update(cameraPosition) {
    const c = this.cfg;
    const { x, y, z } = cameraPosition;
    const high = y - this.ground.heightAt(x, z);
    const on = this.enabled && !this.hidden && this.across > 0 && high > -2 && high < c.maxHeight;
    this.mesh.visible = on;
    if (!on) return;
    if (this.terrain.maskVersion !== this.maskVersion) this.cut();
    const size = c.tile;
    const reach = this.reach + (c.ahead ?? 0); // Dec 22: a strip beyond it, ready before it's needed
    let changed = false;
    // Tiles left behind.
    for (const [key, t] of this.tiles) {
      if (tileDistance(t.ti, t.tj, size, x, z) > reach + size * 0.5) {
        this.free.push(t.data);
        this.tiles.delete(key);
        changed = true;
      }
    }
    // Tiles wanted: missing, or stale.
    const wanted = this.wanted;
    wanted.length = 0;
    const i0 = Math.floor((x - reach) / size);
    const i1 = Math.floor((x + reach) / size);
    const j0 = Math.floor((z - reach) / size);
    const j1 = Math.floor((z + reach) / size);
    let have = 0;
    for (let tj = j0; tj <= j1; tj++) {
      for (let ti = i0; ti <= i1; ti++) {
        if (tileDistance(ti, tj, size, x, z) > reach) continue;
        const t = this.tiles.get(tj * 65536 + ti);
        if (t && !t.stale) have++;
        else wanted.push({ ti, tj, d: t ? 0 : tileDistance(ti, tj, size, x, z) });
      }
    }
    if (wanted.length) {
      const all = wanted.length > have; // a jump: no time to grow
      wanted.sort(nearer); // Dec 22: the nearest first (they were filled in the map's order: in the ute, last where he was)
      for (let k = 0; k < wanted.length; k++) {
        const { ti, tj, d } = wanted[k];
        if (!all && k >= (d < this.reach ? c.tilesLate : c.tilesPerFrame)) break;
        const key = tj * 65536 + ti;
        const old = this.tiles.get(key);
        if (old) this.free.push(old.data);
        const t = this.fillTile(ti, tj);
        t.ti = ti;
        t.tj = tj;
        this.tiles.set(key, t);
      }
      changed = true;
    }
    if (changed) this.pack();
  }

  // Every tile's pieces into the one buffer.
  pack() {
    let n = 0;
    for (const t of this.tiles.values()) {
      const count = Math.min(t.count, this.capacity - n);
      for (let k = 0, o = n * STRIDE; k < count * STRIDE; k++, o++) this.data[o] = t.data[k];
      n += count;
    }
    this.count = n;
    this.geometry.instanceCount = n;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, n * STRIDE);
    this.buffer.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.atlas.dispose();
  }
}

const nearer = (a, b) => a.d - b.d;

// From (x, z) to the nearest point of tile (ti, tj).
function tileDistance(ti, tj, size, x, z) {
  const dx = Math.max(ti * size - x, 0, x - (ti + 1) * size);
  const dz = Math.max(tj * size - z, 0, z - (tj + 1) * size);
  return Math.hypot(dx, dz);
}
