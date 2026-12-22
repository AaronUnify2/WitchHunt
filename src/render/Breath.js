// Tom's breath in the cold (Dec 22): at night and at dawn, a faint puff before
// his face every few seconds, quicker while he's winded from a sprint. A
// handful of soft points, one draw call; barely there, the mist's own colour.
// It hangs where he breathed it, so walking on takes him through it.

import * as THREE from 'three';

const PUFFS = 9;

const VERTEX = /* glsl */ `
  attribute vec3 aPuff; // metres across, how thick, which bit of the noise
  uniform float uPixels;
  varying float vThick;
  varying float vSeed;
  void main() {
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // Gone before it's in his eyes (and the point's too big to draw).
    vThick = aPuff.y * smoothstep(0.16, 0.34, -mv.z);
    vSeed = aPuff.z;
    gl_PointSize = vThick > 0.001 ? min(512.0, aPuff.x * uPixels / max(0.1, -mv.z)) : 0.0;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform sampler2D uNoise;
  varying float vThick;
  varying float vSeed;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    // Torn into wisps by the mist's own noise, so it's vapour and not a ball.
    float n = texture2D(uNoise, gl_PointCoord * 0.55 + vSeed).r * 0.65 + texture2D(uNoise, gl_PointCoord * 1.3 - vSeed).r * 0.35;
    float a = max(0.0, 1.0 - dot(p, p) - (1.0 - n) * 0.55);
    a = a * smoothstep(0.34, 0.68, n) * vThick;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// How cold it is for breath to show, 0..1: all night (night, the sky's 0..1), and on into the morning
// until it warms (cfg.dawn: full until the first hour, gone by the second). Exported for the tests.
export function coldAt(hour, night, cfg) {
  const [a, b] = cfg.dawn;
  const dawn = hour >= 4 && hour < b ? Math.min(1, (b - hour) / (b - a)) : 0;
  return Math.max(Math.min(1, night), dawn);
}

// Seconds between breaths: effort 0 (rested) to 1 (spent).
export function breathEvery(effort, cfg) {
  return cfg.every[0] + (cfg.every[1] - cfg.every[0]) * Math.min(1, Math.max(0, effort));
}

export class Breath {
  // cfg: config.fog.breath.
  constructor(cfg, rng) {
    this.cfg = cfg;
    this.rng = rng;
    this.enabled = true;
    this.on = false; // from the Quality preset
    this.next = 2;
    this.puffsLeft = 0;
    this.puffIn = 0;
    this.cursor = 0;
    this.last = new THREE.Vector3();
    this.forward = new THREE.Vector3();
  }

  // noise: the mist billboards' noise texture (GroundMist's; it disposes of it).
  init(scene, noise) {
    this.puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, thick: 0, seed: 0 }));
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.looks = new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aPuff', this.looks);
    this.uniforms = { uPixels: { value: 500 }, uNoise: { value: noise }, uColor: { value: new THREE.Color() } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, fog: false });
    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'breath';
    this.points.frustumCulled = false;
    this.points.renderOrder = 3; // over the mist
    this.points.visible = false;
    scene.add(this.points);
  }

  // cold: coldAt(). effort: 0..1. breathing: false in a cutscene, by the fire, through a scope...
  update(dt, camera, sky, cold, effort, breathing, torchOn, pixels) {
    const c = this.cfg;
    const p = camera.position;
    const moved = this.last.distanceTo(p);
    if (!this.enabled || !this.on || !breathing || cold < 0.05 || moved > 3) {
      for (const puff of this.puffs) puff.life = 0;
      this.puffsLeft = 0;
      this.last.copy(p);
      this.points.visible = false;
      return;
    }
    if (dt > 0) {
      this.next -= dt;
      if (this.next <= 0) {
        this.next = breathEvery(effort, c) * this.rng.range(0.85, 1.15);
        this.puffsLeft = 3;
        this.puffIn = 0;
      }
      if (this.puffsLeft > 0 && (this.puffIn -= dt) <= 0) {
        this.puffsLeft--;
        this.puffIn = c.breathOut / 3;
        this.puff(camera, dt, cold, effort);
      }
    }
    this.last.copy(p);
    let shown = false;
    const pos = this.positions.array;
    const look = this.looks.array;
    this.puffs.forEach((q, i) => {
      q.age += dt;
      const k = q.life > 0 ? q.age / q.life : 1;
      if (k < 1) {
        shown = true;
        const slow = Math.exp(-dt * 2.2);
        q.vx *= slow;
        q.vz *= slow;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
      }
      pos[i * 3] = q.x;
      pos[i * 3 + 1] = q.y;
      pos[i * 3 + 2] = q.z;
      look[i * 3] = q.size * (c.size[0] + (c.size[1] - c.size[0]) * Math.sqrt(Math.min(1, k)));
      look[i * 3 + 1] = k < 1 ? q.thick * Math.min(1, k * 8) * (1 - k) * (1 - k) : 0;
      look[i * 3 + 2] = q.seed + q.age * 0.03;
    });
    this.points.visible = shown;
    if (!shown) return;
    this.positions.needsUpdate = true;
    this.looks.needsUpdate = true;
    this.uniforms.uPixels.value = pixels;
    this.uniforms.uColor.value.copy(sky.mistColor).multiplyScalar(torchOn ? c.torchLit : c.bright);
  }

  puff(camera, dt, cold, effort) {
    const c = this.cfg;
    const r = this.rng;
    const q = this.puffs[this.cursor];
    this.cursor = (this.cursor + 1) % PUFFS;
    const f = camera.getWorldDirection(this.forward);
    const p = camera.position;
    q.x = p.x + f.x * c.ahead + r.range(-0.02, 0.02);
    q.y = p.y + f.y * c.ahead - c.below;
    q.z = p.z + f.z * c.ahead + r.range(-0.02, 0.02);
    const push = c.push * (1 + effort * 0.6) * r.range(0.8, 1.2);
    // It keeps most of his own walking pace, so it doesn't snap back into his face.
    q.vx = f.x * push + r.range(-0.07, 0.07) + ((p.x - this.last.x) / dt) * 0.8;
    q.vy = f.y * push * 0.5 + c.rise * r.range(0.6, 1.8);
    q.vz = f.z * push + r.range(-0.07, 0.07) + ((p.z - this.last.z) / dt) * 0.8;
    q.age = 0;
    q.seed = r.next();
    q.life = c.seconds * r.range(0.8, 1.2);
    q.size = r.range(0.8, 1.2);
    q.thick = c.opacity * cold * (1 + effort * 0.4);
  }

  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
