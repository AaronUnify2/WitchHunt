// The mothership's elite, drawn (encounters/shipElite.js has the fight; render/eliteModel.js its body). All in the
// ship's frame, in one group. No lights: everything that glows is unlit and additive.
//  - its body: one skinned mesh; its seams go with its shield (dark when it's bare), and blaze as it winds up;
//  - its shield: the greys' lattice drawn tall round it, brightest at its edge, in the colour of Tom's own. White as it winds up;
//  - its run: a lane of light along the floor, following him, dead still once it's fixed; what it leaves behind it;
//  - bolts, the muzzle, bursts, and the light that leaves it for Tom: one instanced mesh, one draw call.

import * as THREE from 'three';
import { PosedFigure } from './PosedFigure.js';
import { eliteSpec, elitePose, MUZZLE } from './eliteModel.js';
import { buildPerson, hasPerson } from './people.js';
import { greyMaterial } from './greyBody.js';

const GLOWS = 220;
const MOTES = 130; // of the light that leaves it
const TRAIL = 6; // puffs behind a bolt
const HAND = { right: -0.24, up: -0.3, ahead: 0.5 }; // Tom's left wrist, from his eyes

const clamp = (k) => Math.max(0, Math.min(1, k));

// Its shield: light gathered at the edge of it, thin in the middle, so what's inside is seen through it.
const RIM = {
  vertexShader: `
    varying vec3 vN;
    varying vec3 vP;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vP = p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uMiddle;
    uniform float uEdge;
    varying vec3 vN;
    varying vec3 vP;
    void main() {
      float rim = 1.0 - abs(dot(normalize(vN), normalize(vP)));
      gl_FragColor = vec4(uColor * (uMiddle + (uEdge - uMiddle) * rim * rim * rim), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// The small glows: soft balls, brightest in the middle, gone at the edge (stretched ones too).
const SOFT = {
  vertexShader: `
    varying vec3 vN;
    varying vec3 vP;
    varying vec3 vColor;
    void main() {
      mat3 m = mat3(instanceMatrix);
      vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * (m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))));
      vP = p.xyz;
      vColor = instanceColor;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying vec3 vN;
    varying vec3 vP;
    varying vec3 vColor;
    void main() {
      float k = abs(dot(normalize(vN), normalize(vP)));
      gl_FragColor = vec4(vColor * k * k, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// Dec 23: the one sculpted ahead of time (tools/people/elite.py) put on `figure`, once its file's here; till then the
// kit's stands in. Returns where its muzzle is, from its wrist (metres), or null.
export function wearElite(figure, ec) {
  if (!hasPerson('elite')) return null;
  const body = buildPerson('elite', { height: ec.height });
  figure.wear(body, greyMaterial(body, { top: 0.4, glow: figure.uniforms.uGlow, albedo: ec.albedo }));
  return new THREE.Vector3(...body.header.muzzle).multiplyScalar(ec.height / 1.7).sub(body.joints.wristR.p);
}

export class EliteRenderer {
  // ec: config.mothership.elite; color: config.alienShield.color.
  constructor(ec, color) {
    this.ec = ec;
    this.color = new THREE.Color(color);
    this.white = new THREE.Color(1, 1, 1);
    this.core = this.color.clone().lerp(this.white, 0.3); // the middle of a bolt: paler, still blue
    this.group = new THREE.Group();
    this.group.name = 'elite';
  }

  init(scene) {
    const { ec, color } = this;
    this.body = new PosedFigure({ spec: eliteSpec(ec), pose: elitePose, albedo: ec.albedo, poseRate: 14, hitFlash: [1.8, 1.5, 1.4], hitFlashSeconds: 0.15 });
    this.body.init(this.group);
    this.k = ec.height / 1.7;
    this.off = wearElite(this.body, ec); // its muzzle, once it's the sculpted one
    const light = (color, opacity, more = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...more });
    // The shield.
    this.orb = new THREE.Group();
    const rim = (wireframe) => new THREE.ShaderMaterial({ ...RIM, uniforms: { uColor: { value: new THREE.Color(color) }, uMiddle: { value: 0 }, uEdge: { value: 0 } }, wireframe, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.skin = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), rim(false));
    this.lattice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.01, 2), rim(true));
    this.orb.add(this.skin, this.lattice);
    this.orb.visible = false;
    // The lane: bright down its middle, fading to its sides and to its far end.
    const lane = new THREE.PlaneGeometry(1, 1, 2, 8).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const p = lane.getAttribute('position');
    const tone = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v = (Math.abs(p.getX(i)) < 0.1 ? 1 : 0) * (1 - 0.75 * p.getZ(i));
      tone.fill(v, i * 3, i * 3 + 3);
    }
    lane.setAttribute('color', new THREE.BufferAttribute(tone, 3));
    this.lane = new THREE.Mesh(lane, light(0xffffff, 1, { vertexColors: true }));
    this.lane.visible = false;
    // The ring where it lands.
    this.landed = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), light(this.color, 1, { side: THREE.DoubleSide }));
    this.landed.visible = false;
    // Everything small that glows.
    this.glows = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial({ ...SOFT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), GLOWS);
    this.glows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GLOWS * 3), 3); // (there from the start: its shader asks for it)
    this.glows.count = 0;
    for (const m of [this.skin, this.lattice, this.lane, this.landed, this.glows]) {
      m.frustumCulled = false;
      m.renderOrder = 4;
    }
    this.group.add(this.orb, this.lane, this.landed, this.glows);
    scene.add(this.group);
    this.ghosts = Array.from({ length: 28 }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
    this.splashes = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
    this.motes = Array.from({ length: MOTES }, (_, i) => ({ at: i / MOTES, a: i * 2.399, r: 0.08 + 0.22 * ((i * 0.618) % 1), size: 0.03 + 0.035 * ((i * 0.755) % 1), up: ((i * 0.382) % 1) - 0.5 }));
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.c = new THREE.Color();
    this.hand = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.clear();
  }

  // The ship's frame in the world.
  place(x, y, z) {
    this.group.position.set(x, y, z);
  }

  clear() {
    this.flash = 0;
    this.popT = 0;
    this.ringT = 0;
    this.streamT = 0;
    this.streamFor = 0;
    this.time = 0;
    this.nextGhost = 0;
    this.nextSplash = 0;
    this.kick = 0;
    for (const g of this.ghosts) g.t = 0;
    for (const s of this.splashes) s.t = 0;
    this.body.mesh.visible = false;
    this.body.current = null;
    this.orb.visible = this.lane.visible = this.landed.visible = false;
    this.glows.count = 0;
  }

  // ---- what happens to it ----

  struck() {
    this.flash = 1;
  }

  pop(m) {
    this.popT = 1;
    this.popAt = { x: m.x, y: m.y, z: m.z };
  }

  ring(x, y, z) {
    this.ringT = 1;
    this.landed.position.set(x, y + 0.05, z);
  }

  splash(x, y, z) {
    const s = this.splashes[this.nextSplash++ % this.splashes.length];
    Object.assign(s, { x, y, z, t: 1 });
  }

  stream(seconds) {
    this.streamT = 0;
    this.streamFor = seconds;
  }

  // ---- each frame ----

  // mind: the fight (EliteMind); look: its body (state, timer...); camera: Tom's.
  update(mind, look, dt, camera) {
    this.time += dt;
    this.off ??= wearElite(this.body, this.ec);
    this.flash = Math.max(0, this.flash - dt * 4);
    const wind = mind.state === 'wind';
    look.wind = mind.windFor;
    look.kick = Math.max(0, (look.kick ?? 0) - dt * 7);
    this.body.update(look, dt, look.state === 'drop');
    this.body.uniforms.uGlow.value = this.seams(mind);
    this.drawShield(mind, dt);
    this.drawLane(mind, wind);
    this.drawRing(dt);
    this.n = 0;
    this.drawBolts(mind);
    this.drawMuzzle(mind, look);
    this.drawGhosts(mind, dt);
    this.drawSplashes(dt);
    this.drawStream(mind, look, dt, camera);
    this.glows.count = this.n;
    if (this.n) {
      this.glows.instanceMatrix.needsUpdate = true;
      this.glows.instanceColor.needsUpdate = true;
    }
  }

  // How bright its seams are: with its shield; dark, bare; blazing as it winds up; draining away as it dies.
  seams(m) {
    if (m.state === 'dying') return 3.2 * (1 - clamp(m.t / this.ec.death.stand)) ** 1.5 + 0.15;
    if (m.health <= 0) return 0;
    if (m.out || m.state === 'land') return 0.5;
    const steady = m.bare ? 0.1 : 0.7 + 0.5 * (m.shield / this.ec.shield.max);
    return steady * (m.quick ? 0.75 + 0.45 * Math.sin(this.time * 17) : 1) + 1.2 * this.flash + 3 * m.white;
  }

  drawShield(m, dt) {
    const S = this.ec.shield;
    const popped = this.popT > 0;
    if (popped) this.popT = Math.max(0, this.popT - dt * 3.6);
    const share = m.live && m.state !== 'land' ? m.shield / S.max : 0;
    this.orb.visible = share > 0.001 || popped;
    if (!this.orb.visible) return;
    const grow = popped ? 1 + (1 - this.popT) * 0.7 : (0.55 + 0.45 * m.bloom) * (0.94 + 0.06 * share) * (1 - 0.1 * m.white);
    const at = popped ? this.popAt : m;
    this.orb.position.set(at.x, at.y + S.tall * 0.82 - (m.white * 0.25), at.z);
    this.orb.scale.set(S.radius * grow, S.tall * grow * (1 - 0.18 * m.white), S.radius * grow);
    this.lattice.rotation.y += dt * (0.5 + 5 * m.white);
    const flare = Math.max(this.flash, m.white * (0.85 + 0.15 * Math.sin(this.time * 50)));
    const skin = this.skin.material.uniforms;
    const net = this.lattice.material.uniforms;
    skin.uColor.value.copy(this.color).lerp(this.white, m.white * 0.9);
    net.uColor.value.copy(skin.uColor.value);
    skin.uMiddle.value = popped ? 0.35 * this.popT : (0.015 + 0.045 * flare) * m.bloom;
    skin.uEdge.value = popped ? this.popT : (0.25 + 0.3 * share + 0.9 * flare) * m.bloom;
    net.uMiddle.value = popped ? 0.6 * this.popT : (0.012 + 0.02 * share + 0.09 * flare) * m.bloom;
    net.uEdge.value = popped ? this.popT : (0.1 + 0.15 * share + 0.5 * flare) * m.bloom;
  }

  drawLane(m, wind) {
    this.lane.visible = wind;
    if (!wind) return;
    const l = m.line;
    this.lane.position.set(l.x, m.y + 0.045, l.z);
    this.lane.rotation.y = Math.atan2(l.dx, l.dz);
    this.lane.scale.set(l.locked ? 1.15 : 0.55 + 0.35 * m.white, 1, l.length);
    this.lane.material.color.copy(this.color).lerp(this.white, l.locked ? 0.85 : 0).multiplyScalar(l.locked ? 1.5 : 0.22 + 0.5 * m.white * m.white);
  }

  drawRing(dt) {
    this.landed.visible = this.ringT > 0;
    if (!this.landed.visible) return;
    this.ringT = Math.max(0, this.ringT - dt * 1.9);
    const k = 1 - this.ringT;
    this.landed.scale.setScalar(0.5 + 4.2 * (1 - (1 - k) * (1 - k)));
    this.landed.material.color.copy(this.color).multiplyScalar(1.8 * this.ringT * this.ringT);
  }

  glow(x, y, z, r, color, bright, tall = 1) {
    if (this.n >= GLOWS) return;
    this.s.set(r, r * tall, r);
    this.m.compose(this.v.set(x, y, z), this.q, this.s);
    this.glows.setMatrixAt(this.n, this.m);
    this.glows.setColorAt(this.n, this.c.copy(color).multiplyScalar(bright));
    this.n++;
  }

  drawBolts(m) {
    for (const b of m.bolts) {
      if (!b.on) continue;
      const f = 0.88 + 0.12 * Math.sin(b.age * 60);
      this.glow(b.x, b.y, b.z, b.r * 1.15 * f, this.core, 1.5);
      this.glow(b.x, b.y, b.z, b.r * 2.3 * f, this.color, 0.5);
      for (let i = 1; i <= TRAIL; i++) {
        const back = i * 0.17;
        if (back > b.age * b.speed) break;
        const k = 1 - i / (TRAIL + 1);
        this.glow(b.x - b.dx * back, b.y - b.dy * back, b.z - b.dz * back, b.r * (0.35 + 0.75 * k), this.color, 0.7 * k * k);
      }
    }
  }

  // Where its muzzle is: the carbine's end, off its right hand.
  muzzle() {
    const hand = this.body.bones.wristR;
    hand.updateWorldMatrix(true, false);
    if (this.off) return this.hand.copy(this.off).applyMatrix4(hand.matrixWorld).sub(this.group.position);
    return this.hand.set(0, -0.035 * this.k, MUZZLE * this.k).applyMatrix4(hand.matrixWorld).sub(this.group.position);
  }

  // Light gathering at the muzzle as it aims.
  drawMuzzle(m, look) {
    const aiming = m.state === 'aim';
    if (!aiming && !(look.kick > 0)) return;
    const at = this.muzzle();
    const k = aiming ? clamp(m.t / m.aimFor) : look.kick;
    this.glow(at.x, at.y, at.z, 0.03 + 0.06 * k, this.core, 0.4 + 1.3 * k);
    this.glow(at.x, at.y, at.z, 0.1 + 0.17 * k * (0.9 + 0.1 * Math.sin(this.time * 44)), this.color, 0.7 * k);
    if (!aiming) return;
    // Drawn in from round it.
    for (let i = 0; i < 6; i++) {
      const p = (this.time * 2.4 + i / 6) % 1;
      const a = i * 2.4 + this.time;
      const r = 0.42 * (1 - p);
      this.glow(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, at.z + Math.sin(a * 1.7) * r * 0.5, 0.012 + 0.016 * p, this.color, 1.6 * p * k);
    }
  }

  // What it leaves behind it as it goes.
  drawGhosts(m, dt) {
    if (m.state === 'flit' || m.state === 'drop') {
      const last = this.ghosts[(this.nextGhost + this.ghosts.length - 1) % this.ghosts.length];
      const fresh = last.t <= 0;
      const dx = m.x - last.x;
      const dy = m.y - last.y;
      const dz = m.z - last.z;
      const d = fresh ? 0 : Math.hypot(dx, dy, dz);
      const n = fresh || d > 8 ? 1 : Math.floor(d / 0.6);
      for (let i = 1; i <= n; i++) Object.assign(this.ghosts[this.nextGhost++ % this.ghosts.length], { x: m.x - dx * (fresh ? 0 : 1 - i / n), y: m.y - dy * (fresh ? 0 : 1 - i / n), z: m.z - dz * (fresh ? 0 : 1 - i / n), t: 1 });
    }
    for (const g of this.ghosts) {
      if (g.t <= 0) continue;
      this.glow(g.x, g.y + 0.95, g.z, 0.36 * (0.5 + 0.5 * g.t), this.color, 0.55 * g.t * g.t, 2.5);
      g.t = Math.max(0, g.t - dt * 2.6);
    }
  }

  drawSplashes(dt) {
    for (const s of this.splashes) {
      if (s.t <= 0) continue;
      this.glow(s.x, s.y, s.z, 0.12 + 0.42 * (1 - s.t), this.color, 1.1 * s.t * s.t);
      s.t = Math.max(0, s.t - dt * 4.5);
    }
  }

  // What it had, going to the band on Tom's wrist: out of its chest, round, and in.
  drawStream(m, look, dt, camera) {
    if (!this.streamFor || !camera) return;
    this.streamT += dt;
    const flight = 0.75;
    if (this.streamT > this.streamFor + flight) {
      this.streamFor = 0;
      return;
    }
    camera.matrixWorld.extractBasis(this.right, this.up, this.ahead);
    const h = this.hand.copy(camera.position).addScaledVector(this.right, HAND.right).addScaledVector(this.up, HAND.up).addScaledVector(this.ahead, -HAND.ahead).sub(this.group.position);
    const cy = m.y + (m.state === 'dying' ? 1.35 : Math.max(0.25, 1.1 - m.t));
    const dx = h.x - m.x;
    const dz = h.z - m.z;
    const d = Math.hypot(dx, dz) || 1;
    for (const k of this.motes) {
      const t = (this.streamT - k.at * this.streamFor) / flight;
      if (t <= 0 || t >= 1) continue;
      const u = t * t * (3 - 2 * t);
      const swirl = Math.sin(Math.PI * u) * k.r * Math.min(1.6, d * 0.22);
      const a = k.a + u * 4;
      const across = Math.cos(a) * swirl;
      const x = m.x + dx * u + (dz / d) * across;
      const z = m.z + dz * u - (dx / d) * across;
      const y = cy + k.up * 0.35 * (1 - u) + (h.y - cy) * u + Math.sin(a) * swirl + Math.sin(Math.PI * u) * 0.35;
      this.glow(x, y, z, k.size * (1 - 0.6 * u), this.color, 0.8);
    }
    // Its chest open, till it's all gone.
    const left = 1 - clamp(this.streamT / this.streamFor);
    this.glow(m.x, cy, m.z, 0.16 + 0.12 * left, this.color, 0.9 * left);
  }

  dispose() {
    this.group.removeFromParent();
    this.body.dispose();
    for (const m of [this.skin, this.lattice, this.lane, this.landed, this.glows]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.glows.dispose();
  }
}
