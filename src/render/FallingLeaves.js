// Autumn leaves coming down off the trees by day and at dusk (Dec 22): a few
// at a time, rocking as they fall, lying a moment and gone; many more, blown
// along, while a gust's on (Forest's wind). One draw call of points round the
// camera. Each is a leaf drawn in the shader, turned over as it falls. They
// come down in the woods, and now and then blow out over open ground; never
// under a roof (world/coveredGround.js). No light: tinted by the sky's.

import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute vec4 aLeaf; // angle, how much of its face shows, how solid, which colour (0..1)
  uniform float uSize; // metres
  uniform float uPixels; // pixels per metre at 1 m away
  uniform vec2 uFade; // metres: full inside the first, gone beyond the second
  uniform vec3 uLight;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uFogColor;
  uniform vec2 uFogRange;
  varying vec3 vColor;
  varying vec3 vTurn;
  void main() {
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = length(mv.xyz);
    float solid = aLeaf.z * (1.0 - smoothstep(uFade.x, uFade.y, dist)) * smoothstep(0.5, 1.1, dist);
    gl_PointSize = solid > 0.01 ? max(3.0, uSize * (0.8 + 0.4 * fract(aLeaf.w * 7.0)) * uPixels / max(0.1, -mv.z)) : 0.0;
    vTurn = vec3(cos(aLeaf.x), sin(aLeaf.x), max(0.16, aLeaf.y));
    vColor = mix(uColorA, uColorB, aLeaf.w) * uLight * (0.65 + 0.35 * aLeaf.y);
    vColor = mix(vColor, uFogColor, smoothstep(uFogRange.x, uFogRange.y, -mv.z));
    if (solid < 0.99) gl_PointSize *= solid; // it shrinks out: no see-through leaves
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vTurn;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    p = vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x);
    p.y /= vTurn.z;
    // Broad toward the stalk, pointed at the tip.
    float w = 0.62 * (1.0 - p.x * p.x) * (1.0 - 0.35 * p.x);
    if (abs(p.x) > 1.0 || abs(p.y) > w) discard;
    gl_FragColor = vec4(vColor * (abs(p.y) < 0.07 ? 0.75 : 1.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// One leaf's fall over dt: it rocks from side to side, slowest at the ends of its swing, and a gust (0..1)
// carries it along (+x, the way the trees lean) and holds it up. Exported for the tests.
export function stepLeaf(leaf, dt, gust, cfg) {
  if (leaf.landed) {
    leaf.rest -= dt;
    return leaf;
  }
  leaf.t += dt;
  const swing = leaf.t * leaf.rate + leaf.phase;
  const side = Math.cos(swing) * cfg.sway * leaf.rate;
  leaf.x += (Math.cos(leaf.heading) * side + gust * cfg.gust.along * leaf.carry) * dt;
  leaf.z += (Math.sin(leaf.heading) * side + gust * cfg.gust.along * 0.2 * Math.sin(leaf.phase)) * dt;
  leaf.y -= leaf.fall * (0.55 + 0.45 * Math.abs(Math.cos(swing))) * (1 - gust * cfg.gust.hold) * dt;
  leaf.angle += (Math.cos(swing) * 1.6 + gust * 5 * leaf.carry) * dt;
  leaf.face = Math.abs(Math.sin(swing * 0.8 + leaf.phase)) * 0.85 + 0.15;
  if (leaf.y <= leaf.ground) {
    leaf.y = leaf.ground;
    leaf.landed = true;
    leaf.rest = cfg.rest;
    leaf.face = 0.45; // flat on the ground, seen from above at a slant
  }
  return leaf;
}

export class FallingLeaves {
  // cfg: config.fog.leaves. maxCount: the most any Quality preset asks for.
  constructor(cfg, maxCount, rng) {
    this.cfg = cfg;
    this.maxCount = maxCount;
    this.rng = rng;
    this.enabled = true;
    this.count = 0;
  }

  // ground: heightAt, openAt. covered: world/coveredGround.js, or null.
  init(scene, ground, covered) {
    const c = this.cfg;
    const n = Math.max(1, this.maxCount);
    this.ground = ground;
    this.covered = covered;
    this.leaves = Array.from({ length: n }, () => ({ live: false, wait: this.rng.range(0, 6), tint: this.rng.next(), x: 0, y: 0, z: 0, ground: 0, t: 0, phase: 0, rate: 1, heading: 0, fall: 1, carry: 1, angle: 0, face: 1, landed: false, rest: 0 }));
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.looks = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aLeaf', this.looks);
    geometry.setDrawRange(0, 0);
    this.uniforms = {
      uSize: { value: c.size },
      uPixels: { value: 500 },
      uFade: { value: new THREE.Vector2(c.reach - 4, c.reach) },
      uLight: { value: new THREE.Color() },
      uColorA: { value: new THREE.Color(c.colors[0]) },
      uColorB: { value: new THREE.Color(c.colors[1]) },
      uFogColor: { value: new THREE.Color() },
      uFogRange: { value: new THREE.Vector2(10, 100) },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: false });
    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'fallingLeaves';
    this.points.frustumCulled = false; // they surround the camera
    this.points.visible = false;
    scene.add(this.points);
  }

  setCount(count) {
    this.count = Math.min(count, this.maxCount);
    this.points.geometry.setDrawRange(0, this.count);
  }

  // Off a tree somewhere round the camera, if the ground there's right for it.
  start(leaf, camera, gust) {
    const c = this.cfg;
    const r = this.rng;
    const a = r.range(0, Math.PI * 2);
    const d = Math.sqrt(r.next()) * (c.reach - 2);
    const x = camera.x + Math.cos(a) * d - gust * c.gust.along * 1.5; // upwind in a gust, so it blows past you
    const z = camera.z + Math.sin(a) * d;
    if (this.ground.openAt(x, z) > c.maxOpen && r.next() > c.openChance + gust * c.gust.open) return false;
    if (this.covered?.has(x, z)) return false;
    leaf.x = x;
    leaf.z = z;
    leaf.ground = this.ground.heightAt(x, z) + 0.03;
    leaf.y = leaf.ground + r.range(c.height[0], c.height[1]);
    leaf.t = 0;
    leaf.phase = r.range(0, Math.PI * 2);
    leaf.rate = r.range(1.6, 2.8);
    leaf.heading = r.range(0, Math.PI * 2);
    leaf.fall = r.range(c.fall[0], c.fall[1]);
    leaf.carry = r.range(0.6, 1.2);
    leaf.angle = r.range(0, Math.PI * 2);
    leaf.landed = false;
    leaf.live = true;
    return true;
  }

  // amount: 0..1 (the daylight). gust: the gust blowing now, 0..1. pixels: pixels per metre at 1 m.
  update(dt, camera, sky, amount, gust, pixels) {
    const c = this.cfg;
    const visible = this.enabled && this.count > 0 && amount > 0.02;
    this.points.visible = visible;
    if (!visible) return;
    const p = camera.position;
    const share = amount * (c.calm + (1 - c.calm) * gust); // how many of them may be falling now
    const pos = this.positions.array;
    const look = this.looks.array;
    for (let i = 0; i < this.count; i++) {
      const leaf = this.leaves[i];
      if (leaf.live) {
        stepLeaf(leaf, dt, gust, c);
        const far = Math.abs(leaf.x - p.x) > c.reach + 4 || Math.abs(leaf.z - p.z) > c.reach + 4;
        if (far || (leaf.landed && leaf.rest <= 0) || this.covered?.has(leaf.x, leaf.z)) {
          leaf.live = false;
          leaf.wait = this.rng.range(0, 1.5);
        } else if (!leaf.landed) leaf.ground = this.ground.heightAt(leaf.x, leaf.z) + 0.03;
      } else {
        leaf.wait -= dt * (1 + gust * 4);
        if (leaf.wait <= 0) {
          leaf.wait = this.rng.range(0.2, 1);
          if (i < this.count * share) this.start(leaf, p, gust);
        }
      }
      pos[i * 3] = leaf.x;
      pos[i * 3 + 1] = leaf.y;
      pos[i * 3 + 2] = leaf.z;
      look[i * 4] = leaf.angle;
      look[i * 4 + 1] = leaf.face;
      look[i * 4 + 2] = !leaf.live ? 0 : leaf.landed ? Math.min(1, leaf.rest) : Math.min(1, leaf.t * 2);
      look[i * 4 + 3] = leaf.tint;
    }
    this.positions.needsUpdate = true;
    this.looks.needsUpdate = true;
    const u = this.uniforms;
    u.uPixels.value = pixels;
    u.uLight.value.copy(sky.ambient.color).multiplyScalar(sky.ambient.intensity * c.ambient);
    addScaled(u.uLight.value, sky.light.color, sky.light.intensity * c.sun);
    u.uFogColor.value.copy(sky.fog.color);
    u.uFogRange.value.set(sky.fog.near, sky.fog.far);
  }

  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.material.dispose();
  }
}

function addScaled(out, color, k) {
  out.r += color.r * k;
  out.g += color.g * k;
  out.b += color.b * k;
}
