// Blood on the ground (Dec 22; there was none): a dark stain spreading under
// each of the dead as it falls, and spots thrown on the ground behind a hit.
// One pooled instanced mesh of flat cards, laid on the ground's slope (each
// corner at the ground's own height) or on a building's floor. A stain is
// written once, when it lands, and the shader does the rest from its age:
// soaking outward from the middle, and fading at the end (it outlasts the
// body, which sinks at 20 s). Lit like the ground, fogged and misted like it.
//
// The shapes are drawn in code as a height field (a heap of soft blobs): the
// stain is wherever the field is over a level that drops as it spreads, so it
// creeps out unevenly rather than growing like a disc.

import * as THREE from 'three';
import { makeCanvas, toTexture } from './proceduralTextures.js';
import { Rng } from '../core/Rng.js';

const SHAPES = 4; // of each: pools along the atlas's top row, spots along the bottom
const GONE = -1e6;

const VERTEX_COMMON = /* glsl */ `
  attribute vec4 aPlace; // x, y, z, metres across
  attribute vec4 aCorners; // the ground at each corner, from its middle
  attribute vec4 aLook; // shape, yaw, born, seconds it lasts
  attribute vec2 aSpread; // delay, seconds to spread
  uniform float uStainTime;
  uniform float uStainFade;
  uniform float uStainLift;
  varying vec2 vStain; // the field's level, how much of it's left
`;
const VERTEX_UV = /* glsl */ `
  vMapUv = vec2((mod(aLook.x, ${SHAPES}.0) + uv.x) / ${SHAPES}.0, (uv.y + (aLook.x < ${SHAPES - 1}.5 ? 1.0 : 0.0)) / 2.0);
`;
const VERTEX_PLACE = /* glsl */ `
  float stainAge = uStainTime - aLook.z;
  float stainSpread = clamp((stainAge - aSpread.x) / max(0.01, aSpread.y), 0.0, 1.0);
  stainSpread = 1.0 - (1.0 - stainSpread) * (1.0 - stainSpread);
  vStain = vec2(mix(0.98, 0.3, stainSpread), step(aSpread.x, stainAge) * clamp((aLook.w - stainAge) / uStainFade, 0.0, 1.0));
  float stainC = cos(aLook.y);
  float stainS = sin(aLook.y);
  vec2 stainAt = vec2(position.x * stainC - position.z * stainS, position.x * stainS + position.z * stainC) * aPlace.w;
  float stainY = position.z < 0.0 ? (position.x < 0.0 ? aCorners.x : aCorners.y) : (position.x < 0.0 ? aCorners.z : aCorners.w);
  vec3 transformed = aPlace.xyz + vec3(stainAt.x, stainY + uStainLift, stainAt.y);
  if (vStain.y <= 0.0) transformed = aPlace.xyz;
`;
const FRAGMENT_COMMON = /* glsl */ `
  varying vec2 vStain;
  uniform vec3 uStainCore;
  uniform vec3 uStainEdge;
`;
const FRAGMENT_MAP = /* glsl */ `
  float stainField = texture2D(map, vMapUv).r;
  float stainIn = stainField - vStain.x;
  diffuseColor.rgb = mix(uStainEdge, uStainCore, smoothstep(0.02, 0.3, stainIn));
  diffuseColor.a *= smoothstep(0.0, 0.07, stainIn) * vStain.y;
  if (diffuseColor.a < 0.01) discard;
`;

export class GroundStains {
  // cfg: config.groundStains. presets: config.quality.presets.
  constructor(cfg, presets, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.most = Math.max(2, ...Object.values(presets).map((q) => q.groundStains ?? 0));
    this.count = 0;
    this.time = 0;
    this.lastSpot = new WeakMap();
    this.rng = new Rng('stains'); // cosmetic: its own stream
  }

  // covered: world/coveredGround.js (floors). player: the shooter, near enough.
  init(scene, { ground, covered, player }) {
    this.ground = ground;
    this.covered = covered;
    this.player = player;
    const c = this.cfg;
    const n = this.most;
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5], 3));
    this.geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
    this.geometry.setIndex([0, 2, 1, 1, 2, 3]);
    const attribute = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      return a;
    };
    this.place = attribute('aPlace', 4);
    this.corners = attribute('aCorners', 4);
    this.look = attribute('aLook', 4);
    this.spread = attribute('aSpread', 2);
    this.geometry.instanceCount = 0;
    this.map = drawShapes(c.cell, new Rng('stain-shapes'));
    this.uniforms = {
      uStainTime: { value: 0 },
      uStainFade: { value: c.fade },
      uStainLift: { value: c.lift },
      uStainCore: { value: new THREE.Color(c.core) },
      uStainEdge: { value: new THREE.Color(c.edge) },
    };
    this.material = new THREE.MeshLambertMaterial({ map: this.map, transparent: true, opacity: c.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_COMMON}`)
        .replace('#include <uv_vertex>', VERTEX_UV)
        .replace('#include <begin_vertex>', VERTEX_PLACE);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${FRAGMENT_COMMON}`).replace('#include <map_fragment>', FRAGMENT_MAP);
    };
    this.material.customProgramCacheKey = () => 'ground-stains';
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'groundStains';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.clear();
    this.offs = [
      this.bus.on('enemy:killed', ({ zombie }) => this.killed(zombie)),
      this.bus.on('enemy:hit', (hit) => this.hit(hit)),
      this.bus.on('player:respawned', () => this.clear()),
    ];
  }

  // From the Quality preset: how many lie at once (the first part of the pool for spots, the rest for stains).
  setQuality(count) {
    this.count = Math.min(count, this.most);
    this.spots = Math.round(this.count * this.cfg.spotShare);
    this.nextSpot = 0;
    this.nextPool = 0;
    this.geometry.instanceCount = this.count;
    this.clear();
  }

  killed(z) {
    const size = this.cfg.kinds[z?.kind];
    if (!size || z.worm || this.count === 0) return; // (no blood in a worm person)
    const p = this.cfg.pool;
    const i = this.spots + this.nextPool;
    this.nextPool = (this.nextPool + 1) % Math.max(1, this.count - this.spots);
    this.lay(i, this.rng.int(0, SHAPES - 1), z.x, z.z, this.rng.range(p.size[0], p.size[1]) * size, p.delay, p.spread, p.seconds, z.space ? z.y : null);
  }

  hit({ part, zombie }) {
    const s = this.cfg.spots;
    if (!this.cfg.kinds[zombie?.kind] || part === 'helmet' || zombie.space || zombie.worm || this.spots === 0) return;
    const p = this.player.position;
    const dx = zombie.x - p.x;
    const dz = zombie.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > s.range || this.time - (this.lastSpot.get(zombie) ?? GONE) < s.every) return;
    this.lastSpot.set(zombie, this.time);
    const out = this.rng.range(s.behind[0], s.behind[1]);
    const side = this.rng.range(-s.aside, s.aside);
    const ux = d > 0.01 ? dx / d : 0;
    const uz = d > 0.01 ? dz / d : 1;
    const x = zombie.x + ux * out - uz * side;
    const z = zombie.z + uz * out + ux * side;
    const i = this.nextSpot;
    this.nextSpot = (this.nextSpot + 1) % this.spots;
    // The streaks run away from the shot: the shape's foot (its v = 0 edge, local +z) toward Tom.
    this.lay(i, SHAPES + this.rng.int(0, SHAPES - 1), x, z, this.rng.range(s.size[0], s.size[1]), 0.12, 0.2, s.seconds, null, Math.atan2(ux, -uz));
  }

  // Stain i down at (x, z): on the ground's slope, a building's floor, or an interior's (floorY).
  lay(i, shape, x, z, size, delay, spread, seconds, floorY = null, yaw = this.rng.range(0, Math.PI * 2)) {
    const g = this.ground;
    const up = floorY === null ? this.covered?.floorAt(x, z) ?? 0 : 0;
    const flat = floorY !== null || up > 0;
    const y = floorY ?? g.heightAt(x, z) + up;
    this.place.setXYZW(i, x, y, z, size);
    const h = size / 2;
    const c = Math.cos(yaw) * h;
    const s = Math.sin(yaw) * h;
    const corner = (px, pz) => (flat ? 0 : g.heightAt(x + px * c - pz * s, z + px * s + pz * c) - y);
    this.corners.setXYZW(i, corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1));
    this.look.setXYZW(i, shape, yaw, this.time, seconds);
    this.spread.setXY(i, delay, spread);
    this.touch();
    this.until = Math.max(this.until, this.time + seconds);
  }

  touch() {
    for (const a of [this.place, this.corners, this.look, this.spread]) a.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;
    this.uniforms.uStainTime.value = this.time;
    this.mesh.visible = this.count > 0 && this.time < this.until;
  }

  clear() {
    for (let i = 0; i < this.most; i++) this.look.setXYZW(i, 0, 0, GONE, 0);
    this.until = 0;
    this.touch();
  }

  dispose() {
    for (const off of this.offs) off();
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.map.dispose();
  }
}

// The shapes' fields: pools (lumpy, with a runnel or two) over spots (drops
// thrown one way, small and close at the foot, longer further out).
function drawShapes(s, rng) {
  const { canvas, ctx } = makeCanvas(s * SHAPES, s * 2);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'lighter';
  const blob = (x, y, r, k, long = 1, angle = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(long, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(255,255,255,${k})`);
    g.addColorStop(0.5, `rgba(255,255,255,${k * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  };
  for (let v = 0; v < SHAPES; v++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(v * s, 0, s, s);
    ctx.clip();
    const cx = (v + 0.5) * s;
    const cy = s * 0.5;
    blob(cx, cy, s * 0.36, 0.85);
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = s * rng.range(0.1, 0.26);
      blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s * rng.range(0.1, 0.2), rng.range(0.3, 0.6));
    }
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, Math.PI * 2);
      blob(cx + Math.cos(a) * s * 0.27, cy + Math.sin(a) * s * 0.27, s * 0.075, 0.6, 2, a);
    }
    for (let i = 0; i < 7; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = s * rng.range(0.32, 0.44);
      blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s * rng.range(0.02, 0.04), 0.9);
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(v * s, s, s, s);
    ctx.clip();
    for (let i = 0; i < 30; i++) {
      const t = Math.sqrt(rng.next()); // 0 at the foot
      const spread = rng.range(-0.5, 0.5) * (0.3 + t * 0.9);
      const x = (v + 0.5 + spread * 0.8) * s;
      const y = s * (1.93 - t * 0.85);
      const r = s * rng.range(0.018, 0.062) * (1.15 - t * 0.6);
      blob(x, y, r, 1, 1 + t * 1.8, Math.PI / 2 + spread * 1.2);
    }
    blob((v + 0.5) * s, s * 1.72, s * 0.12, 0.9, 1.5, Math.PI / 2);
    ctx.restore();
  }
  const texture = toTexture(canvas, { srgb: false });
  texture.anisotropy = 4;
  return texture;
}
