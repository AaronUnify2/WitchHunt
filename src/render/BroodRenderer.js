// The brood at C-9, drawn (Dec 25; encounters/Brood.js says what each is doing). The whole cocoons one instanced mesh, the
// torn ones another, the web a third: three draw calls, no lights. The next to hatch shakes and brightens; a burst one
// throws bits; burnt, the lot's black, glowing along its edges for a while with fire on it (VehicleFire's puffs).

import * as THREE from 'three';
import { cocoonGeometry, webGeometry } from './broodModel.js';
import { CONTAINER } from './OutpostProps.js';
import { VehicleFire } from './VehicleFire.js';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const BITS = 90;

export class BroodRenderer {
  // look: config.outpost.brood.look. layout: broodLayout(). place: { x, z, floorY (the ground under it), yaw (the group's
  // rotation) }. fireCfg: config.vehicles.damage.fx.
  constructor(look, layout, fireCfg, rng) {
    this.look = look;
    this.layout = layout;
    this.fireCfg = fireCfg;
    this.rng = rng;
    this.time = 0;
    this.fired = false;
    this.pops = [];
  }

  init(scene, place, spawnFire = null) {
    const L = this.look;
    this.scene = scene;
    this.spawnFire = spawnFire; // (x, y, z, scale): a fireball (Explosives.spawnFx)
    const deck = CONTAINER.deck + 0.08;
    this.group = new THREE.Group();
    this.group.name = 'brood';
    this.group.position.set(place.x, place.y, place.z);
    this.group.rotation.y = place.yaw;
    this.uniforms = { uGlow: { value: new THREE.Color(L.glow) }, uEmber: { value: new THREE.Color(L.ember) }, uTime: { value: 0 } };
    const n = this.layout.length;
    this.mats = [];
    const mesh = (geo, key) => {
      const live = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      live.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aLive', live);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
      mat.color.setScalar(L.albedo);
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, this.uniforms);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute vec2 aLive;\nvarying vec3 vBrood;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrood = vec3(aGlow * aLive.x, aLive.y, position.y * 9.0 + position.x * 13.0 + instanceMatrix[3].x * 9.0 + instanceMatrix[3].z * 5.0);');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vBrood;\nuniform vec3 uGlow;\nuniform vec3 uEmber;\nuniform float uTime;')
          // The glow comes through the silk; burnt, the black's cracked with red that crawls and dies.
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * vBrood.x;\ntotalEmissiveRadiance += uEmber * vBrood.y * pow(0.5 + 0.5 * sin(vBrood.z + sin(vBrood.z * 2.7 + uTime * 1.7)), 5.0);')
          // It's seen from the grass before the silk is: only half fogged.
          .replace('#include <fog_fragment>', 'vec3 broodClear = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, broodClear, clamp(vBrood.x * 0.55, 0.0, 0.6));');
      };
      mat.customProgramCacheKey = () => 'brood';
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = true;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.2, 3.6), 7.5); // (the whole heap: they move, it doesn't)
      m.name = key;
      for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
      m.count = 0;
      this.group.add(m);
      this.mats.push(mat);
      return m;
    };
    this.wholeMesh = mesh(cocoonGeometry(L.colours, 0), 'cocoons');
    this.tornMesh = mesh(cocoonGeometry(L.colours, 1), 'cocoonsTorn');
    this.webMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.webMat.color.setScalar(L.albedo);
    this.web = new THREE.Mesh(webGeometry(L.colours, this.layout, deck, CONTAINER.deck + CONTAINER.height), this.webMat);
    this.web.castShadow = false;
    this.group.add(this.web);
    // Bits of silk and what was in it, thrown when one bursts.
    this.bits = Array.from({ length: BITS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, size: 1 }));
    this.nextBit = 0;
    this.bitGeo = new THREE.PlaneGeometry(0.09, 0.05);
    this.bitMat = new THREE.MeshLambertMaterial({ color: L.bits, side: THREE.DoubleSide });
    this.bitMesh = new THREE.InstancedMesh(this.bitGeo, this.bitMat, BITS);
    this.bitMesh.frustumCulled = false;
    this.bitMesh.visible = false;
    scene.add(this.bitMesh);
    scene.add(this.group);
    this.at = this.layout.map((c) => {
      const y = c.y + (c.base === 'floor' ? deck : 0);
      return { x: c.x, y, z: c.z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(c.leanX, (c.x * 0.35 + c.z) % 0.7, c.leanZ, 'YXZ')), size: c.size };
    });
    this.group.updateMatrixWorld(true);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.colour = new THREE.Color();
  }

  // Where cocoon i's middle is in the world, and which way its front faces.
  spot(i) {
    const a = this.at[i];
    return this.group.localToWorld(new THREE.Vector3(a.x, a.y, a.z));
  }

  reset() {
    this.fired = false;
    this.pops = [];
    if (this.webMat) this.webMat.color.setScalar(this.look.albedo);
  }

  update(dt, brood) {
    if (!this.group) return;
    const L = this.look;
    // Too far off to be seen (the fog): not drawn, nor worked out.
    const p = brood.player?.position;
    this.group.visible = !p || Math.hypot(p.x - this.group.position.x, p.z - this.group.position.z) < L.seen;
    if (!this.group.visible) return;
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    const live = this.wholeMesh.geometry.getAttribute('aLive');
    const awake = brood.state === 'awake';
    const n = { whole: 0, torn: 0 };
    brood.cocoons.forEach((c, i) => {
      const a = this.at[i];
      const whole = c.state === 'whole' || c.state === 'burnt';
      // Shaking: hard as it's about to go.
      const shake = c.state === 'whole' ? c.stir * c.stir : 0;
      const t = this.time * 23 + i * 5;
      this.e.set(Math.sin(t) * 0.1 * shake, Math.sin(t * 0.61) * 0.12 * shake, Math.sin(t * 1.37) * 0.13 * shake);
      this.q.setFromEuler(this.e).premultiply(a.q);
      this.v.set(a.x + Math.sin(t * 1.9) * 0.016 * shake, a.y, a.z + Math.cos(t * 1.3) * 0.016 * shake);
      const swell = 1 + 0.05 * shake * Math.sin(this.time * 9 + i);
      let sy = 1;
      if (c.state === 'burnt') sy = 1 - 0.35 * Math.min(1, c.t / 1.5); // shrivelled
      if (c.state === 'burst') sy = 0.8;
      this.s.set(a.size * swell, a.size * swell * sy, a.size * swell);
      this.m.compose(this.v, this.q, this.s);
      const m = whole ? this.wholeMesh : this.tornMesh;
      const k = whole ? n.whole++ : n.torn++;
      m.setMatrixAt(k, this.m);
      // Asleep they breathe, slowly, out of time with each other.
      const breath = 0.72 + 0.28 * Math.sin(this.time * (awake ? 2.1 : 0.9) + i * 1.7);
      const pulse = c.stir > 0.02 ? c.stir * (0.75 + 0.25 * Math.sin(this.time * 17 + i)) : 0;
      const g = c.state === 'whole' ? L.asleep * breath * (awake ? 1.4 : 1) + L.stirring * pulse : 0;
      if (whole) live.setXY(k, g, c.state === 'burnt' ? Math.max(0, 1 - c.t / L.emberSeconds) * L.emberGlow : 0);
      const black = c.state === 'burnt' ? 0.9 * Math.min(1, c.t / 0.5) : 0;
      m.setColorAt(k, this.colour.setScalar(whole ? 1 - black : brood.burned ? 0.12 : c.state === 'burst' ? 0.7 : 1));
    });
    this.wholeMesh.count = n.whole;
    this.tornMesh.count = n.torn;
    for (const m of [this.wholeMesh, this.tornMesh]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    live.needsUpdate = true;
    this.updateBits(dt);
    this.updateFire(dt, brood);
  }

  // One's burst at p (world).
  splash(p, n = 14) {
    for (let k = 0; k < n; k++) {
      const b = this.bits[this.nextBit];
      this.nextBit = (this.nextBit + 1) % BITS;
      const r = this.rng;
      b.life = 1.1 + r.range(0, 0.5);
      b.p.set(p.x + r.range(-0.15, 0.15), p.y + r.range(-0.3, 0.3), p.z + r.range(-0.15, 0.15));
      b.v.set(r.range(-2.2, 2.2), r.range(0.4, 3), r.range(-2.2, 2.2));
      b.spin = r.range(-9, 9);
      b.size = r.range(0.6, 1.9);
    }
  }

  updateBits(dt) {
    let any = false;
    this.bits.forEach((b, i) => {
      if (b.life <= 0) {
        this.bitMesh.setMatrixAt(i, HIDDEN);
        return;
      }
      any = true;
      b.life -= dt;
      b.v.y -= 7 * dt;
      b.v.multiplyScalar(1 - Math.min(1, dt * 1.6));
      b.p.addScaledVector(b.v, dt);
      this.e.set(b.spin * b.life, b.spin * 0.7 * b.life, 0);
      this.m.compose(b.p, this.q.setFromEuler(this.e), this.s.setScalar(b.size * Math.min(1, b.life * 3)));
      this.bitMesh.setMatrixAt(i, this.m);
    });
    if (any || this.bitMesh.visible) this.bitMesh.instanceMatrix.needsUpdate = true;
    this.bitMesh.visible = any;
  }

  // The heap going up. long ago: just what's left of it.
  burn(middle, longAgo = false) {
    this.webMat?.color.setScalar(this.look.albedo * 0.12);
    if (longAgo) return;
    this.fired = true;
    // It catches from one to the next: fireballs through the heap and into the container.
    this.pops = [0, 3, 6, 9, 13, 16, 20].filter((i) => i < this.layout.length).map((i, k) => ({ i, in: 0.12 + k * 0.17 }));
    for (let i = 0; i < this.layout.length; i += 2) this.splash(this.spot(i), 6);
    if (!this.fire && this.scene) {
      this.fire = new VehicleFire(this.fireCfg, this.rng);
      this.fire.init(this.scene);
    }
  }

  updateFire(dt, brood) {
    if (!this.fired) return;
    for (const p of this.pops) {
      p.in -= dt;
      if (p.in > 0 || p.done) continue;
      p.done = true;
      const s = this.spot(p.i);
      this.spawnFire?.(s.x, s.y - 1, s.z, 0.32);
      this.splash(s, 8);
    }
    const left = Math.max(0, 1 - brood.burning / this.look.burnSeconds);
    const burning = [];
    if (left > 0) {
      for (const i of [1, 4, 7, 10, 13, 17]) {
        const s = this.spot(i);
        burning.push({ x: s.x, y: s.y - 0.2, z: s.z, fire: left * 0.55, smoke: 0.25 + left * 0.3 });
      }
    }
    this.fire?.update(dt, burning);
    if (left <= 0 && brood.burning > this.look.burnSeconds + 6) this.fired = false;
  }

  dispose() {
    this.group?.removeFromParent();
    this.bitMesh?.removeFromParent();
    for (const m of [this.wholeMesh, this.tornMesh, this.bitMesh]) {
      m?.geometry.dispose();
      m?.dispose();
    }
    this.web?.geometry.dispose();
    for (const m of [...(this.mats ?? []), this.webMat, this.bitMat]) m?.dispose();
    this.fire?.dispose();
  }
}
