// What's drawn round the Mothman in his two fights (encounters/BugZapper.js, encounters/BigfootCave.js). All of it glow:
// additive, unlit, no lights of its own.
//  - MothGaze: his wind-up. The halo at his eyes as they flare, and where he's coming down lit red on the ground: it
//    follows Tom, stops dead when he's picked his line, and burns brighter till he goes.
//  - LureFlares: the three flares hung over the yard. The flares' own one light (render/FlareRenderer.js) is lent to them.
//  - GreenStream: her green going into him where he lies. WitchFire: what she leaves burning in the cave's hearth.

import * as THREE from 'three';
import { makeCanvas, toTexture } from './proceduralTextures.js';

function radial(stops, size = 64) {
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { srgb: false });
}

const GRID = 6; // the mark's cells a side: it lies on the slope

export class MothGaze {
  // color: his eyes' (config.mothman.colours.eyes).
  constructor(color) {
    this.soft = radial([[0, 1], [0.12, 0.8], [0.4, 0.22], [1, 0]]);
    this.pool = radial([[0, 0.5], [0.55, 0.42], [0.78, 1], [0.88, 0.55], [1, 0]], 128); // a rim: how far he reaches
    const glow = { color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false };
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft, ...glow }));
    this.geometry = new THREE.PlaneGeometry(1, 1, GRID, GRID).rotateX(-Math.PI / 2);
    this.flat = Float32Array.from(this.geometry.getAttribute('position').array);
    this.mark = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ map: this.pool, ...glow, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }));
    this.mark.frustumCulled = false;
    this.halo.visible = this.mark.visible = false;
  }

  init(scene) {
    this.scene = scene;
    scene.add(this.halo, this.mark);
  }

  // k: 0 (dark) to 1 (about to go), at his eyes; off: metres from Tom (it's never too small to see).
  eyes(k, x, y, z, off = 0) {
    this.halo.visible = k > 0.02;
    if (!this.halo.visible) return;
    this.halo.position.set(x, y, z);
    this.halo.scale.setScalar(Math.max(0.5 + 2.6 * k, off * (0.02 + 0.1 * k)));
    this.halo.material.opacity = 0.25 + 0.75 * k;
  }

  // Where he's coming down: radius metres; locked: he's picked it. groundAt(x, z), or null on a flat floor at y.
  spot(k, x, y, z, radius, locked, groundAt = null) {
    this.mark.visible = k > 0.02;
    if (!this.mark.visible) return;
    this.mark.position.set(x, y + 0.13, z); // (the drawn ground's a coarser mesh than the one that's walked on: it can stand a little over it)
    const p = this.geometry.getAttribute('position');
    // It draws in as he winds up, onto what he'll hit.
    const size = radius * 2 * (1.12 + 0.9 * (1 - k)); // (the rim's drawn a little inside its edge)
    for (let i = 0; i < p.count; i++) {
      const lx = this.flat[i * 3] * size;
      const lz = this.flat[i * 3 + 2] * size;
      p.array[i * 3] = lx;
      p.array[i * 3 + 1] = groundAt ? groundAt(x + lx, z + lz) - y : 0;
      p.array[i * 3 + 2] = lz;
    }
    p.needsUpdate = true;
    this.mark.material.opacity = locked ? 1 : 0.16 + 0.4 * k;
  }

  off() {
    this.halo.visible = this.mark.visible = false;
  }

  dispose() {
    this.halo.removeFromParent();
    this.mark.removeFromParent();
    this.geometry.dispose();
    this.mark.material.dispose();
    this.halo.material.dispose();
    this.soft.dispose();
    this.pool.dispose();
  }
}

export class LureFlares {
  // cfg: config.bugZapper.flares. flares: the flare pool's renderer (its light's lent), or null.
  constructor(cfg, flares) {
    this.cfg = cfg;
    this.lender = flares;
    this.map = radial([[0, 1], [0.08, 1], [0.2, 0.4], [1, 0]]);
    const glow = { map: this.map, color: cfg.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false };
    this.list = [0, 1, 2].map(() => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial(glow));
      sprite.visible = false;
      return sprite;
    });
    this.t = Infinity;
    this.at = { x: 0, y: 0, z: 0 };
    this.shine = { x: 0, y: 0, z: 0 };
  }

  init(scene) {
    scene.add(...this.list);
  }

  // Up from (x, y, z), one after another.
  fire(x, y, z) {
    this.t = 0;
    this.at.x = x;
    this.at.y = y;
    this.at.z = z;
    this.lightAt(x, y + this.cfg.light.up, z);
  }

  // What their light falls on (her scene has it at the treeline for a moment), k strong.
  lightAt(x, y, z, k = 1) {
    this.strong = k;
    this.shine.x = x;
    this.shine.y = y;
    this.shine.z = z;
  }

  lightHome() {
    this.lightAt(this.at.x, this.at.y + this.cfg.light.up, this.at.z);
  }

  get burning() {
    return this.t < this.cfg.burn;
  }

  stop() {
    this.t = Infinity;
    this.update(0);
  }

  update(dt) {
    const c = this.cfg;
    if (this.t === Infinity && !this.lit) return;
    this.t += dt;
    const left = this.burning ? Math.min(1, (c.burn - this.t) / 6) : 0;
    let up = 0;
    for (let i = 0; i < this.list.length; i++) {
      const s = this.list[i];
      const t = this.t - i * 0.32;
      s.visible = t > 0 && left > 0;
      if (!s.visible) continue;
      const rise = 1 - (1 - Math.min(1, t / 1.7)) ** 3;
      const a = i * 2.2 + 0.6;
      const flick = 0.88 + 0.12 * Math.sin(this.t * (19 + i * 5)) * Math.sin(this.t * 7.7 + i);
      s.position.set(this.at.x + Math.sin(a) * c.spread * rise, this.at.y + 1.6 + (c.up + i * 2.5) * rise - Math.max(0, t - 1.7) * c.sink, this.at.z + Math.cos(a) * c.spread * rise);
      s.scale.setScalar(c.size * (0.25 + 0.75 * rise) * flick * left);
      up = Math.max(up, rise * flick * left);
    }
    this.lit = up > 0;
    this.lender?.lend?.(this.lit ? this.shine : null, c.light, up * this.strong);
  }

  dispose() {
    this.lender?.lend?.(null);
    for (const s of this.list) {
      s.removeFromParent();
      s.material.dispose();
    }
    this.map.dispose();
  }
}

const MOTES = 110;

export class GreenStream {
  constructor(color, seconds) {
    this.seconds = seconds;
    this.map = radial([[0, 1], [0.3, 0.5], [1, 0]]);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
    const glow = { map: this.map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false };
    this.points = new THREE.Points(this.geometry, new THREE.PointsMaterial({ ...glow, size: 0.17 }));
    this.points.frustumCulled = false;
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...glow, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.points.visible = this.under.visible = false;
    this.t = Infinity;
    this.to = { x: 0, y: 0, z: 0 };
    this.from = { x: 0, y: 0, z: 0 };
    this.held = 0;
    this.lit = false; // the floor round him, once it's been lit
  }

  init(scene) {
    scene.add(this.points, this.under);
  }

  // The floor round him lit green, k strong (her arms going up).
  glow(k, x, y, z) {
    this.held = k;
    this.lit = true;
    this.under.position.set(x, y + 0.04, z);
  }

  // Off where she stood and out of the ground, into (x, y, z).
  pour(from, to) {
    this.t = 0;
    Object.assign(this.from, from);
    Object.assign(this.to, to);
  }

  get running() {
    return this.t < this.seconds;
  }

  update(dt) {
    this.t += dt;
    const on = this.running;
    const fade = on ? Math.min(1, (this.seconds - this.t) / (this.seconds * 0.4)) : this.held;
    this.under.visible = this.lit && fade > 0.01;
    this.under.scale.setScalar(5.5);
    this.under.material.opacity = 0.55 * fade;
    this.points.visible = on;
    if (!on) return;
    const p = this.geometry.getAttribute('position').array;
    for (let i = 0; i < MOTES; i++) {
      // Each its own start (a third off her, the rest out of the ground round him), its own moment.
      const a = i * 2.39996;
      const start = (i / MOTES) * this.seconds * 0.55;
      const k = (this.t - start) / (this.seconds * 0.42);
      const j = i * 3;
      if (k <= 0 || k >= 1) {
        p[j + 1] = -1e4;
        continue;
      }
      const hers = i % 3 === 0;
      const r = hers ? 0.35 : 1.1 + (i % 7) * 0.28;
      const x0 = (hers ? this.from.x : this.to.x) + Math.sin(a) * r;
      const y0 = hers ? this.from.y + 0.5 + (i % 5) * 0.4 : this.from.y;
      const z0 = (hers ? this.from.z : this.to.z) + Math.cos(a) * r;
      const e = k * k;
      const swirl = Math.sin(k * Math.PI) * 0.5;
      p[j] = x0 + (this.to.x - x0) * e + Math.sin(a + k * 4) * swirl;
      p[j + 1] = y0 + (this.to.y - y0) * e + Math.sin(k * Math.PI) * 0.7;
      p[j + 2] = z0 + (this.to.z - z0) * e + Math.cos(a + k * 4) * swirl;
    }
    this.geometry.getAttribute('position').needsUpdate = true;
  }

  dispose() {
    for (const o of [this.points, this.under]) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
    this.map.dispose();
  }
}

export class WitchFire {
  constructor(color) {
    this.map = radial([[0, 1], [0.25, 0.55], [0.6, 0.12], [1, 0]]);
    const glow = { map: this.map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false };
    this.tongues = [0, 1, 2, 3].map(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(glow));
      s.visible = false;
      return s;
    });
    this.t = 0;
    this.k = 0; // how high it's burning, eased to:
    this.to = 0;
    this.sink = 3;
    this.at = { x: 0, y: 0, z: 0 };
  }

  init(scene) {
    scene.add(...this.tongues);
  }

  // Burning at (x, y, z), k high (0: out).
  // sink: how fast it dies down (share a second).
  burn(k, x, y, z, sink = 3) {
    this.to = k;
    this.sink = sink;
    if (x === undefined) return;
    this.at.x = x;
    this.at.y = y;
    this.at.z = z;
  }

  // Out at once (blown out, or put away); it takes again by itself if it's still to burn.
  snuff() {
    this.k = 0;
  }

  // Its light's strength just now.
  get flicker() {
    return this.k * (0.84 + 0.1 * Math.sin(this.t * 17) * Math.sin(this.t * 5.3) + 0.06 * Math.sin(this.t * 31));
  }

  update(dt) {
    this.t += dt;
    this.k += Math.max(-dt * this.sink, Math.min(dt * 1.6, this.to - this.k));
    for (let i = 0; i < this.tongues.length; i++) {
      const s = this.tongues[i];
      s.visible = this.k > 0.02;
      if (!s.visible) continue;
      const rise = (this.t * (0.9 + i * 0.13) + i * 0.27) % 1;
      s.position.set(this.at.x + Math.sin(this.t * 3 + i * 1.9) * 0.14, this.at.y + 0.25 + rise * 0.8 * this.k, this.at.z + Math.cos(this.t * 2.6 + i * 2.3) * 0.14);
      const w = (1 - rise * 0.75) * this.k;
      s.scale.set(0.75 * w, 1.25 * w, 1);
    }
  }

  dispose() {
    for (const s of this.tongues) {
      s.removeFromParent();
      s.material.dispose();
    }
    this.map.dispose();
  }
}
