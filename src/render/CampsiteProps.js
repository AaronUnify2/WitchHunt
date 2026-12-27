// The campers' camp, drawn (M9.2; DESIGN.md "Abandoned campsite"; Session 25, Aaron: a survival camp, "like Luke from
// Outdoor Boys", with the log wall round the fire; Nov 25, his concept art). Laid out in the campsite's frame
// (world/clearingFrame.js).
//
// Dec 27 (Aaron: "a lot of shapes that don't actually register as being anything ... it's kind of got this scattered feel ...
// the witch doesn't throw their stuff around"): made ahead of time now (tools/rooms/camp.py, public/rooms/camp.*), and an
// evening round the fire that stopped: supper on the seat logs, boots by the beds, the washing out, the wood stacked. All
// that's wrong is what the tape shows her do:
//  - one of them got up in a hurry: his chair's on its back, his mug's on its side;
//  - the middle shelter's canvas is cut through from top to hem, and one bed's gone out through it;
//  - blood where each of the four fell, and drawn off behind the middle shelter to the trees.
// The tape itself (clip.camcorder) is that night, before: asItWas(true) while it plays.
//  - X marks cut into a few dead trunks at the edge: easy to miss on the way in.
//  - The fire's coals, and a thin wisp of smoke above the canopy, seen from the lookout tower on Day 1 for Junie's line;
//    it's gone once Tom has been to the camp.
// What can be searched there is render/SearchLids.js's, in the same models. Until the file's here, plain shapes stand in:
// the shelters, the fire, the wall and the stump. Dull, dark colours: pale props glare under the torch (Aaron). No lights.

import * as THREE from 'three';
import { frameToWorld, frameYaw, frameEdge } from '../world/clearingFrame.js';
import { makeCanvas, toTexture } from './proceduralTextures.js';
import { bakeParts, noise3, weatherFor } from './propKit.js';
import { buildRoom, whenRoom } from './rooms.js';

export const CAMP = 'camp';
const LIFT = 0.03; // the blood, off the ground

// Where one of the trunks with her mark in it stands.
export const trunkAt = (frame, mark) => frameEdge(frame, mark.angle, mark.out);

const WET = new THREE.Color(0x440c0b).toArray(); // where the most of it soaked in
const DRY = new THREE.Color(0x6c2014).toArray(); // and at its edges

// How far into a stain (x, z) is, in the campsite's frame: over 0, in it. Pure.
function pooled(b, x, z) {
  const d = Math.hypot(x - b.x, z - b.z) / b.r;
  const pool = 0.72 - d + 0.75 * (noise3(x * 2.6, 2, z * 2.6) - 0.5) + 0.45 * (noise3(x * 8, 4, z * 8) - 0.5);
  const fleck = noise3(x * 11, 7, z * 11) - 0.6 - 0.14 * d;
  return Math.max(pool, d < 1.8 ? fleck : -1);
}
function dragged(line, width, x, z) {
  let near = 0;
  let best = Infinity;
  for (let i = 0; i < line.length; i++) {
    const d = (line[i].x - x) ** 2 + (line[i].z - z) ** 2;
    if (d < best) [best, near] = [d, i];
  }
  const p = line[near];
  const q = line[Math.min(line.length - 1, near + 1)];
  const o = line[Math.max(0, near - 1)];
  const len = Math.hypot(q.x - o.x, q.z - o.z) || 1;
  const across = (((x - p.x) * (q.z - o.z) - (z - p.z) * (q.x - o.x)) / len / width) * 2; // -1..1: side to side
  const along = near / (line.length - 1);
  return 0.5 - Math.abs(across) * 0.55 - 0.5 * along + 1.1 * (noise3(across * 3.4 + 20, 3, along * 9) - 0.5) + 0.7 * (noise3(x * 2, 5, z * 2) - 0.5);
}

export class CampsiteProps {
  // cfg: config.campsite.look. data: data/campsite.json. weather: config.props.weather (shared).
  constructor(cfg, data, weather = null) {
    this.cfg = cfg;
    this.data = data;
    this.weather = weather ? weatherFor(weather, cfg.weather) : null;
    this.keep = [];
    this.parts = new Map(); // colour -> [geometry in world space]
    this.seed = 41;
    this.before = false; // that night, before she came (the tape)
  }

  // frame: the campsite's (clearingFrame). ground: heightAt(x, z). onMade(made): the made models are here (buildRoom's).
  init(scene, frame, ground, onMade = null) {
    this.onMade = onMade;
    this.frame = frame;
    this.ground = ground;
    this.group = new THREE.Group();
    this.group.name = 'campsite';
    const d = this.data;
    const c = this.cfg.colors;
    for (const t of d.tents) this.leanTo(t);
    this.fireRing(d.props.fire, c);
    this.reflector(d.props.reflector, c);
    this.stump(d.props.dressing.stump, c);
    const geo = bakeParts(this.parts, { weather: this.weather, baseAt: (x, y, z) => this.ground.heightAt(x, z), seed: 3 });
    this.parts.clear();
    if (geo) {
      const mesh = new THREE.Mesh(this.hold(geo), this.hold(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      this.plain = mesh;
      this.group.add(mesh);
    }
    this.coals(d.props.fire);
    this.blood = this.stains(d.props.blood);
    this.group.add(this.blood);
    this.initSmoke(d.smoke);
    scene.add(this.group);
    whenRoom(CAMP, () => !this.disposed && this.useMade());
  }

  // The made one, over the plain shapes. The ground there's all but level: each piece is let down (or up) to it.
  useMade() {
    const made = buildRoom(CAMP, { pivots: 'own' });
    this.made = made;
    made.material.color.setScalar(this.cfg.madeLift);
    const at = this.place(0, 0);
    const m = new THREE.Matrix4().makeRotationY(at.yaw).setPosition(at.x, at.y, at.z);
    const v = new THREE.Vector3();
    for (const name of ['room', 'before', 'after']) {
      const mesh = made.meshes[name];
      const p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m);
        p.setY(i, p.getY(i) + this.ground.heightAt(v.x, v.z) - at.y);
      }
      mesh.geometry.computeBoundingSphere();
      mesh.position.set(at.x, at.y, at.z);
      mesh.rotation.y = at.yaw;
      this.group.add(mesh);
    }
    for (const mark of this.data.props.marks) {
      const w = trunkAt(this.frame, mark);
      const tree = new THREE.Mesh(made.meshes.snag.geometry, made.material);
      tree.position.set(w.x, this.ground.heightAt(w.x, w.z), w.z);
      tree.rotation.y = frameYaw(this.frame, mark.angle + 180);
      tree.scale.setScalar(mark.size ?? 1);
      tree.castShadow = tree.receiveShadow = true;
      this.group.add(tree);
    }
    this.plain?.removeFromParent();
    this.asItWas(this.before);
    this.onMade?.(made);
  }

  // Before she came (the campers' tape), or as Tom finds it.
  asItWas(before) {
    this.before = before;
    if (this.blood) this.blood.visible = !before;
    if (!this.made) return;
    this.made.meshes.before.visible = before;
    this.made.meshes.after.visible = !before;
  }

  hold(x) {
    this.keep.push(x);
    return x;
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  range(a, b) {
    return a + (b - a) * this.rand();
  }

  // ---- placing parts ---------------------------------------------------------------------

  // A spot in the frame: world x, z, ground y and the yaw.
  place(x, z, yawDeg = 0) {
    const w = frameToWorld(this.frame, x, z);
    return { x: w.x, z: w.z, y: this.ground.heightAt(w.x, w.z), yaw: frameYaw(this.frame, yawDeg) };
  }

  // Add a geometry (in the prop's own frame) at a spot, turned, raised by dy.
  add(geo, color, at, { dy = 0, rotX = 0, rotZ = 0, extraYaw = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, at.yaw + extraYaw, rotZ, 'YXZ'));
    m.compose(new THREE.Vector3(at.x, at.y + dy, at.z), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    if (!this.parts.has(color)) this.parts.set(color, []);
    this.parts.get(color).push(g);
  }

  // A box at an offset (ox, oy, oz) in the prop's own frame.
  boxAt(w, h, d, ox, oy, oz, color, at, opts = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (opts.tilt) g.rotateZ(opts.tilt);
    if (opts.pitch) g.rotateX(opts.pitch);
    if (opts.turn) g.rotateY(opts.turn);
    g.translate(ox, oy, oz);
    this.add(g, color, at, opts);
  }

  // A thin bar from a to b ([x, y, z] in the prop's own frame), r thick.
  barAt(a, b, r, color, at) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const len = from.distanceTo(to);
    const g = new THREE.BoxGeometry(r * 2, len, r * 2).translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(from, q, new THREE.Vector3(1, 1, 1)));
    this.add(g, color, at);
  }

  // A cylinder lying along the prop's local x (a log, a bedroll, a tin on its side).
  logAt(r, len, ox, oy, oz, color, at, { turn = 0, seg = 7, ends = null } = {}) {
    const g = new THREE.CylinderGeometry(r, r * 1.04, len, seg, 1, ends !== null).rotateZ(Math.PI / 2).rotateY(turn).translate(ox, oy, oz);
    this.add(g, color, at);
    if (ends !== null) {
      for (const s of [-1, 1]) {
        const cap = new THREE.CircleGeometry(r * 0.98, seg).rotateY((s * Math.PI) / 2).translate((s * len) / 2, 0, 0).rotateY(turn).translate(ox, oy, oz);
        this.add(cap, ends, at);
      }
    }
  }

  // ---- the tents -----------------------------------------------------------------------------

  // ---- the plain shapes, till the made ones are here --------------------------------------------------

  fireRing(f, c) {
    const at = this.place(f.x, f.z);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const g = new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.03, 0);
      g.scale(1, 0.7, 1);
      g.rotateY(i * 1.3);
      g.translate(Math.sin(a) * f.radius, 0.08, Math.cos(a) * f.radius);
      this.add(g, c.stone, at);
    }
    this.add(new THREE.CircleGeometry(f.radius * 0.85, 12).rotateX(-Math.PI / 2), c.ash, at, { dy: 0.03 });
    for (const [a, l] of [[0.4, 0.9], [2.1, 0.8], [3.9, 0.7], [5.2, 0.55]]) {
      const log = new THREE.CylinderGeometry(0.06, 0.07, l, 6).rotateZ(Math.PI / 2 - 0.12).rotateY(a);
      log.translate(Math.cos(a) * 0.1, 0.1, -Math.sin(a) * 0.1);
      this.add(log, c.char, at);
    }
  }

  stump(s, c) {
    const at = this.place(s.x, s.z, s.yaw);
    this.add(new THREE.CylinderGeometry(0.3, 0.36, 0.45, 9).translate(0, 0.22, 0), c.stump, at);
    this.add(new THREE.CircleGeometry(0.29, 9).rotateX(-Math.PI / 2).translate(0, 0.452, 0), c.woodEnd, at);
  }

  // Session 25: a lean-to: two poles at the front, a ridge pole lashed across
  // them, a tarp from the ridge back and down to the ground (pegged), sagging
  // a little; a bed of fir boughs under it; guy lines off the ridge's ends.
  // The open side faces the prop's -z (toward the fire). t.slashed: torn
  // open from inside, the bough bed dragged out and blood behind it.
  leanTo(t) {
    const at = this.place(t.x, t.z, t.yaw);
    const L = this.cfg.leanto;
    const c = this.cfg.colors;
    const W = L.width;
    const H = L.height;
    const D = L.depth;
    const half = W / 2;
    const zf = -D / 2; // the ridge (front)
    const zb = D / 2; // where the tarp meets the ground (back)
    // The poles and the ridge.
    for (const s of [-1, 1]) this.barAt([s * half, 0, zf], [s * half * 0.98, H + 0.12, zf], 0.04, c.lashPole, at);
    this.barAt([-half - 0.25, H, zf], [half + 0.25, H, zf], 0.045, c.lashPole, at);
    for (const s of [-1, 1]) this.boxAt(0.1, 0.06, 0.1, s * half, H, zf, c.cord, at); // the lashings
    // The tarp: a sagging sheet from the ridge to the ground.
    const segX = 6;
    const segZ = 4;
    const pt = (u, v) => {
      // u: 0..1 across; v: 0 at the ridge, 1 at the ground.
      const x = (u - 0.5) * (W + 0.3);
      const z = zf + v * D;
      const sag = 0.12 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      return [x, H * (1 - v) - sag + 0.02, z - sag * 0.6];
    };
    const verts = [];
    for (let i = 0; i < segX; i++) {
      for (let j = 0; j < segZ; j++) {
        if (t.slashed && i === 3 && j >= 1) continue; // the slash: a gap down the tarp
        const a = pt(i / segX, j / segZ);
        const b = pt((i + 1) / segX, j / segZ);
        const cc = pt((i + 1) / segX, (j + 1) / segZ);
        const d = pt(i / segX, (j + 1) / segZ);
        verts.push(...a, ...b, ...cc, ...a, ...cc, ...d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    this.add(g, t.color, at);
    // Pegs along the back hem, and guy lines off the ridge's ends.
    for (let i = 0; i <= 3; i++) this.boxAt(0.025, 0.16, 0.025, -half + (W * i) / 3, 0.05, zb + 0.08, c.peg, at, { tilt: 0.3 });
    const out = this.cfg.guyOut;
    for (const s of [-1, 1]) this.guy([s * (half + 0.2), H, zf], [s * (half + out), 0, zf - out * 0.7], at);
    // The bough bed: fir boughs laid thick under the tarp.
    const bed = t.slashed ? -0.55 : 0; // dragged half out of the slashed one
    for (let k = 0; k < 9; k++) {
      const u = (k % 3) / 2 - 0.5;
      const v = Math.floor(k / 3) / 2;
      const bough = new THREE.ConeGeometry(0.32, 0.9, 5, 1).rotateX(Math.PI / 2).scale(1, 0.22, 1);
      bough.rotateY(this.range(-0.4, 0.4));
      bough.translate(u * (W - 0.6), 0.07, zf + 0.35 + v * (D - 0.7) + bed);
      this.add(bough, k % 2 ? c.bough : c.boughDark, at);
    }
    if (t.slashed) {
      // Torn open from the inside: a dark slit where the gap is, the torn flaps hanging, a tatter on the ground.
      const slit = new THREE.BufferGeometry();
      const a = pt(3 / segX, 0.25);
      const b = pt(4 / segX, 0.25);
      const e = pt(3.5 / segX, 1);
      slit.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...e], 3));
      slit.computeVertexNormals();
      this.add(slit, c.slit, at, { dy: -0.03 });
      this.boxAt(0.36, 0.02, 0.5, 0.25, H * 0.45, 0.05, t.color, at, { tilt: 0.9, turn: 0.3 });
      this.boxAt(0.3, 0.02, 0.42, -0.2, H * 0.4, 0.15, t.color, at, { tilt: -1.0, turn: -0.2 });
      this.boxAt(0.5, 0.015, 0.3, 0.6, 0.01, zb + 0.5, t.color, at, { turn: 0.6 });
    }
  }

  // Session 25: the log reflector wall behind the fire (the survival camp's):
  // logs stacked between pairs of stakes, throwing the heat back to the camp.
  reflector(r, c) {
    const at = this.place(r.x, r.z, r.yaw ?? 0);
    const len = r.length;
    for (let i = 0; i < r.logs; i++) {
      const rad = 0.11 - (i % 2) * 0.012;
      this.logAt(rad, len - (i % 2) * 0.18, (i % 2) * 0.06, rad + i * 0.2, 0, c.bark, at, { ends: c.cut, turn: (i % 2 ? 0.02 : -0.015) });
    }
    const top = r.logs * 0.2 + 0.15;
    for (const s of [-1, 1]) {
      for (const f of [-1, 1]) this.barAt([s * (len / 2 - 0.12), 0, f * 0.16], [s * (len / 2 - 0.1), top, f * 0.17], 0.035, c.stick, at);
    }
  }

  // A guy line from a to b (prop-local) and its peg at b.
  guy(a, b, at) {
    const c = this.cfg.colors;
    this.barAt(a, [b[0], b[1] + 0.08, b[2]], 0.006, c.guy, at);
    this.boxAt(0.025, 0.16, 0.025, b[0], 0.05, b[2], c.peg, at, { tilt: 0.3 });
  }

  // ---- the fire's coals, and the blood ---------------------------------------------------------------

  // Still glowing (Nov 25): unlit, so they show in the dark.
  coals(f) {
    const at = this.place(f.x, f.z);
    const coal = this.hold(new THREE.MeshBasicMaterial({ color: this.cfg.coal }));
    const lump = this.hold(new THREE.DodecahedronGeometry(1, 0));
    const mesh = new THREE.InstancedMesh(lump, coal, 18);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 18; i++) {
      const a = this.rand() * Math.PI * 2;
      const r = this.rand() * f.radius * 0.5;
      const size = 0.022 + this.rand() * 0.026;
      m.makeScale(size, size * 0.7, size).setPosition(at.x + Math.sin(a) * r, at.y + 0.075 - r * 0.06, at.z + Math.cos(a) * r);
      mesh.setMatrixAt(i, m);
    }
    mesh.computeBoundingSphere();
    this.hold(mesh);
    this.group.add(mesh);
  }

  // Dried into the ground: ragged pools, their edges paler, flecks round them. One see-through mesh, a point every few
  // centimetres, dark wherever it's soaked in. Each: { x, z, r } where one of them fell, or { path: [[x, z], ...], width }:
  // dragged off, streaked the way he went and patchier as it goes.
  stains(list) {
    const position = [];
    const color = [];
    const index = [];
    const step = 0.055;
    for (const b of list) {
      const line = b.path ? new THREE.CatmullRomCurve3(b.path.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(60) : [new THREE.Vector3(b.x, 0, b.z)];
      const reach = b.path ? b.width * 0.8 : b.r * 1.9;
      const [x0, x1] = [Math.min(...line.map((p) => p.x)) - reach, Math.max(...line.map((p) => p.x)) + reach];
      const [z0, z1] = [Math.min(...line.map((p) => p.z)) - reach, Math.max(...line.map((p) => p.z)) + reach];
      const nx = Math.ceil((x1 - x0) / step) + 1;
      const nz = Math.ceil((z1 - z0) / step) + 1;
      const at = new Int32Array(nx * nz).fill(-1);
      for (let i = 0; i < nz; i++) {
        for (let j = 0; j < nx; j++) {
          const x = x0 + j * step;
          const z = z0 + i * step;
          const soaked = b.path ? dragged(line, b.width, x, z) : pooled(b, x, z);
          if (soaked < -0.12) continue;
          const w = frameToWorld(this.frame, x, z);
          at[i * nx + j] = position.length / 3;
          position.push(w.x, this.ground.heightAt(w.x, w.z) + LIFT, w.z);
          const k = Math.min(1, Math.max(0, soaked / 0.4));
          color.push(...DRY.map((v, n) => v + (WET[n] - v) * k), Math.min(0.82, Math.max(0, soaked * 6)));
        }
      }
      for (let i = 1; i < nz; i++) {
        for (let j = 1; j < nx; j++) {
          const [a, c, d, e] = [at[(i - 1) * nx + j - 1], at[(i - 1) * nx + j], at[i * nx + j - 1], at[i * nx + j]];
          if (a >= 0 && c >= 0 && d >= 0 && e >= 0) index.push(a, d, e, a, e, c);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
    g.setIndex(index);
    const mesh = new THREE.Mesh(this.hold(g), this.hold(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    mesh.receiveShadow = true;
    mesh.renderOrder = 1; // (on the ground, under the smoke)
    return mesh;
  }

  // ---- the smoke ------------------------------------------------------------------------------

  initSmoke(s) {
    const tex = this.hold(smokeTexture());
    const mat = this.hold(new THREE.SpriteMaterial({ map: tex, color: s.color, transparent: true, opacity: s.opacity, depthWrite: false }));
    const base = frameToWorld(this.frame, s.x, s.z);
    this.smokeBase = { x: base.x, y: this.ground.heightAt(base.x, base.z), z: base.z };
    this.smoke = [];
    this.smokeCfg = s;
    this.smokeGroup = new THREE.Group();
    for (let i = 0; i < s.puffs; i++) {
      const sprite = new THREE.Sprite(mat.clone());
      this.hold(sprite.material);
      this.smokeGroup.add(sprite);
      this.smoke.push({ sprite, t: i / s.puffs });
    }
    this.group.add(this.smokeGroup);
    this.smokeTime = 0;
  }

  setSmoke(on) {
    this.smokeGroup.visible = on;
  }

  // ---- each frame ----------------------------------------------------------------------------------

  update(dt) {
    if (!this.smokeGroup.visible) return;
    const s = this.smokeCfg;
    this.smokeTime += dt;
    for (const p of this.smoke) {
      p.t = (p.t + (dt * s.rise) / s.height * 1.5) % 1;
      const k = p.t;
      // Rising and leaning off with the breeze, widening, fading at both ends.
      const sway = Math.sin(this.smokeTime * 0.3 + k * 4) * 1.2 * k;
      p.sprite.position.set(this.smokeBase.x + k * k * 6 + sway, this.smokeBase.y + 1 + k * s.height, this.smokeBase.z + k * 2);
      const size = s.width * (0.6 + k * 2.2);
      p.sprite.scale.set(size, size, 1);
      p.sprite.material.opacity = s.opacity * Math.min(1, k * 6) * (1 - k);
    }
  }

  dispose() {
    this.disposed = true;
    this.made?.dispose();
    this.group?.removeFromParent();
    for (const x of this.keep) x.dispose?.();
  }
}

// A soft grey puff.
function smokeTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(canvas);
}
