// The Pile's look (ai/Pile.js). Rebuilt Dec 22 to Aaron's concept art (docs/concept-art/pile-eyes.jpg; docs/PILE_PLAN.md):
// "we got close too but didn't quite reach. Want to take a shot at achieving the vision?" His picks: no great legs, the
// people under it carry it; five yellow-green eyes, and the red one only when a charge has torn it open.
//  - Its people: solid, one for each of its bodies (render/pileBodies.js), standing on it, clinging, sitting, hanging,
//    carrying it. Their places are found when the heap's sculpted (`seats`); as it loses them the heap shrinks and its
//    meat shows. They're solid while they're on it or in the air: once one's down and up again it's a sprite like the rest.
//  - The heap and its wound, the eyes and the tendrils: render/pileParts.js.
//  - Its tendrils: four planted, hauling it along; some waving; and the working ones (reaching for the fallen, the lash,
//    the grab, the fling).
//  - The army charge on its surface, blinking; the tells' rings on the ground; its green (and its red) on the road.
//  - The mega night's (ai/SiegePile.js; look.heart): no light of its own; its heart opens, swells and shines red as the
//    bodies come off (pile.bare), and the meat with it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hasPerson, PILE_FILES } from './people.js';
import { PileBodies, STANDING } from './pileBodies.js';
import { PileEyes, PileHeap, PileShade, PileTendrils } from './pileParts.js';

const TOP = 4.1; // metres: the heap's own height, at its full size
const frac = (x) => x - Math.floor(x);
const ease = (k) => k * k * (3 - 2 * k);

// Dec 27: a satchel charge, its face to +z, its middle at the origin: a canvas pack, buckled shut, the yellow band the army
// marks explosives with, and the firing box on top with its two wires running in under the flap.
function satchelGeometry(c) {
  const parts = [];
  const add = (g, hex, x, y, z, rx = 0, rz = 0) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    n.rotateX(rx).rotateZ(rz).translate(x, y, z);
    const col = new THREE.Color(hex);
    const nor = n.attributes.normal;
    const pos = n.attributes.position;
    const out = new Float32Array(nor.count * 3);
    for (let i = 0; i < nor.count; i++) col.clone().multiplyScalar((0.78 + 0.22 * nor.getY(i)) * (0.8 + 0.5 * (pos.getY(i) + 0.2))).toArray(out, i * 3); // (darker low down)
    n.setAttribute('color', new THREE.BufferAttribute(out, 3));
    parts.push(n);
  };
  const box = (w, h, d, hex, x, y, z, rx, rz) => add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, rz);
  // The pack: soft-cornered, fuller at the bottom.
  const body = new THREE.SphereGeometry(1, 16, 10);
  const p = body.attributes.position;
  const sq = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < p.count; i++) {
    const y = sq(p.getY(i), 0.42);
    const k = 1 - 0.05 * (y + 1);
    p.setXYZ(i, sq(p.getX(i), 0.4) * 0.28 * k, y * 0.19, sq(p.getZ(i), 0.45) * 0.135 * k);
  }
  body.computeVertexNormals();
  add(body, c.canvas, 0, 0, 0);
  box(0.555, 0.17, 0.02, c.flap, 0, 0.1, 0.135, -0.05); // the flap down its front
  box(0.555, 0.02, 0.27, c.flap, 0, 0.19, 0);
  box(0.558, 0.035, 0.012, c.band, 0, -0.045, 0.134); // the yellow band
  for (const s of [-1, 1]) {
    box(0.042, 0.33, 0.016, c.strap, s * 0.15, 0.01, 0.15); // web straps, buckled
    box(0.06, 0.045, 0.014, c.metal, s * 0.15, 0.02, 0.16);
    box(0.024, 0.02, 0.018, c.strap, s * 0.15, 0.02, 0.164);
  }
  box(0.19, 0.09, 0.13, c.box, 0, 0.245, 0.04); // the firing box, its dial, its aerial
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10).rotateX(Math.PI / 2), c.metal, 0.055, 0.245, 0.11);
  add(new THREE.CylinderGeometry(0.004, 0.005, 0.2, 5), c.metal, -0.075, 0.385, 0.0, 0, 0.18);
  for (const [s, hex] of [[-1, c.wire], [1, c.wire2]]) {
    const curve = new THREE.CatmullRomCurve3([[s * 0.07, 0.255, 0.1], [s * 0.13, 0.27, 0.16], [s * 0.2, 0.2, 0.19], [s * 0.21, 0.09, 0.165]].map((v) => new THREE.Vector3(...v)));
    add(new THREE.TubeGeometry(curve, 8, 0.0085, 5), hex, 0, 0, 0);
  }
  const g = mergeGeometries(parts);
  parts.forEach((n) => n.dispose());
  return g;
}

export class PileRenderer {
  // ctx: { scene, ground }.
  constructor(pile, ctx) {
    this.pile = pile;
    this.ctx = ctx;
    const cfg = pile.cfg;
    const look = cfg.look;
    this.group = new THREE.Group();
    this.group.visible = false;
    ctx.scene.add(this.group);
    this.shade = new PileShade(look);
    this.build();
    this.eyes = new PileEyes(this.group, look, cfg.seams.count, this.shade);
    this.tendrils = new PileTendrils(this.group, look, this.shade);
    if (look.light !== false) {
      this.light = new THREE.PointLight(look.coreLight, look.coreIntensity, look.coreReach, 1.6);
      this.group.add(this.light);
    }
    this.buildPool(look);
    // The charge: an army satchel charge, a red light on it (Dec 27: its own shape). Dec 9: the bonus charge (close in, as it slams or grabs): another.
    this.charge = new THREE.Group();
    this.charge.add(new THREE.Mesh(satchelGeometry(look.charge), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.chargeLamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: look.chargeLight }));
    this.chargeLamp.position.set(0, 0.27, 0.13);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.pool.material.map, color: look.chargeLight, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.scale.setScalar(1.1); // (its red in the fog, so it's seen in the dark)
    glow.position.z = 0.1;
    this.chargeLamp.add(glow);
    this.charge.add(this.chargeLamp);
    this.bonusCharge = this.charge.clone();
    this.bonusLamp = this.bonusCharge.children[1];
    this.bonusCharge.visible = false;
    this.group.add(this.charge, this.bonusCharge);
    // Its tells: a ring on the ground growing out to the slam's reach; a ring where the lash will land; where its leap
    // will come down (red: get out from under it).
    const ring = (inner, hex) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.slamRing = ring(0.92, look.warn);
    this.lashRing = ring(0.75, look.warn);
    this.leapRing = ring(0.88, look.chargeLight);
    this.seated = new Float32Array(cfg.bodies); // each place on it: 0 empty .. 1 taken
    this.eyeOpen = new Float32Array(cfg.seams.count);
    this.eyeBright = new Float32Array(cfg.seams.count);
    this.walked = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
  }

  // Its heap and its people, from their files (render/people.js): a plain lump, and nobody, till they've all come.
  build() {
    this.heap?.dispose();
    this.bodies?.dispose();
    this.whole = PILE_FILES.every(hasPerson);
    const cfg = this.pile.cfg;
    this.heap = new PileHeap(this.group, cfg.look, this.shade);
    this.bodies = new PileBodies(this.group, cfg.bodies + cfg.lastGroup + 24, this.shade);
  }

  // The colour of its eyes on the road in front of it (unlit).
  buildPool(look) {
    const n = 64;
    const px = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const d = Math.hypot((i % n) - (n - 1) / 2, Math.floor(i / n) - (n - 1) / 2) / (n / 2);
      px.fill(Math.round(255 * Math.max(0, 1 - d) ** 2.2), i * 4, i * 4 + 4);
    }
    const map = new THREE.DataTexture(px, n, n);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.group.add(this.pool);
    this.poolGreen = new THREE.Color(look.pool.color);
    this.poolRed = new THREE.Color(look.pool.red);
    this.heartFlesh = new THREE.Color(look.heart?.flesh ?? 0x000000);
  }

  heightAt(x, z) {
    return this.ctx.ground?.heightAt?.(x, z) ?? 0;
  }

  // ---- each frame -------------------------------------------------------------------------------------------

  update(dt) {
    const p = this.pile;
    if (!this.whole && PILE_FILES.every(hasPerson)) this.build();
    const live = p.phase === 'intro' || p.phase === 'emerge' || p.phase === 'fight';
    const dying = p.phase === 'dead' && p.deadT < p.cfg.fx.deathSeconds;
    this.group.visible = live || dying || p.flying.length > 0;
    if (!this.group.visible) return;
    this.bodies.begin();
    this.tendrils.begin();
    this.heap.mesh.visible = live || dying;
    const U = this.shade.uniforms;
    U.uFlash.value = p.flash > 0 ? p.flash * 1.6 : 0;
    U.uLampLight.value = p.lamp ? p.lamp.k * p.cfg.look.lampLight : 0;
    U.uFill.value = p.cfg.look.fill * (p.lamp ? p.lamp.k : 1);
    if (p.lamp) U.uLampAt.value.set(p.lamp.x, p.lamp.y, p.lamp.z);
    if (live) this.drawLive(dt);
    else {
      for (const m of [this.charge, this.bonusCharge, this.slamRing, this.lashRing, this.leapRing]) m.visible = false;
      this.eyes.show(false);
      if (dying) this.drawDying();
      else {
        this.pool.visible = false;
        if (this.light) this.light.intensity = 0;
      }
    }
    // Bodies in the air (also after it's dead: the last group coming down).
    p.flying.forEach((f, i) => this.bodies.add(300 + i, 'tumble', 0.5 + 0.5 * Math.sin(f.t * 9 + i), f.x, f.y + 0.95, f.z, f.t * 5 + i * 1.7, { tilt: f.t * (6 + (i % 3)), about: 'spine' }));
    this.bodies.end();
    this.tendrils.end();
  }

  // Its death: the heap swells, bursts and sags away to nothing (dark and suggestive: Aaron).
  drawDying() {
    const p = this.pile;
    const k = p.deadT / p.cfg.fx.deathSeconds;
    const g = this.heightAt(p.x, p.z);
    const s = ((p.deathRadius ?? 1.5) / p.cfg.radius) * (1 + 0.35 * Math.sin(Math.min(1, k * 2) * Math.PI)) * (1 - k * 0.92);
    this.place(p.x, g - 0.1, p.z, p.face, s, s * (1 - k * 0.5), 0, 0);
    this.setHeap(1, 1 - k, 1, (1 - k) ** 2);
    if (this.light) this.light.intensity = p.cfg.look.coreIntensity * 2 * (1 - k);
    this.pool.visible = true;
    this.pool.material.opacity = (1 - k) * 0.5;
  }

  // The heap at (x, y, z), turned `yaw`, `s` its full size (`tall` up): this.m, that its places and its eyes go by.
  place(x, y, z, yaw, s, tall, tilt, roll) {
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(tilt, yaw, roll, 'YXZ')), this.s.set(s, tall, s));
    const h = this.heap.mesh;
    h.matrixAutoUpdate = false;
    h.matrix.copy(this.m);
    h.matrixWorldNeedsUpdate = true;
  }

  // bare: how much of its meat shows; glow: her green in its hollows; beat; red: its heart's in the meat (0..1 each).
  setHeap(bare, glow, beat, red) {
    const u = this.heap.uniforms;
    u.uTime.value = this.pile.t;
    u.uBeat.value = beat;
    u.uBare.value = bare;
    u.uGlow.value = this.pile.cfg.look.hollow * glow;
    u.uRed.value.copy(this.heartFlesh).multiplyScalar(red);
  }

  drawLive(dt) {
    const p = this.pile;
    const cfg = p.cfg;
    const look = cfg.look;
    const r = p.radius;
    const k = r / cfg.radius;
    const g = this.heightAt(p.x, p.z);
    const rise = p.risen;
    const sunk = (1 - ease(rise)) * (TOP * k + 2.2 + p.raise); // coming up out of the ground, its people and all
    const fight = p.phase === 'fight';
    const a = p.attack;
    const wind = a && a.state === 'windup' ? Math.min(1, a.t / cfg.attacks[a.kind].windup) : 0;
    const pp = p.player.position;
    const toTom = Math.atan2(pp.x - p.x, pp.z - p.z);
    const air = p.air;
    const reel = fight && p.cycle === 'reel';

    // Its tells. The lunge: it draws back away from him, low; the slam: it heaves up; the leap: it crouches, quivering.
    let ox = 0;
    let oz = 0;
    let lift = 0;
    let tilt = 0;
    if (a?.kind === 'lunge' && a.state === 'windup') {
      ox = -Math.sin(toTom) * wind * 0.9;
      oz = -Math.cos(toTom) * wind * 0.9;
      tilt = -wind * 0.16;
    } else if (a?.kind === 'slam' && a.state === 'windup') {
      lift = wind * wind * r * 0.45;
      tilt = -wind * 0.12;
    } else if (a?.kind === 'leap' && a.state === 'windup') lift = -wind * (p.raise + 0.35) + Math.sin(p.t * 40) * 0.04 * wind;
    // Its surges: a hard scuttling bob; and a sway as it's carried along.
    if (p.surge > 0) lift += Math.abs(Math.sin(p.t * 16)) * 0.22;
    const last = (this.last ??= { x: p.x, z: p.z, yaw: p.face });
    const moved = Math.min(0.5, Math.hypot(p.x - last.x, p.z - last.z) + Math.abs(Math.atan2(Math.sin(p.face - last.yaw), Math.cos(p.face - last.yaw))) * r * 0.6);
    this.walked += moved + dt * 0.12;
    this.pace = (this.pace ?? 0) + ((dt > 0 ? moved / dt : 0) - (this.pace ?? 0)) * Math.min(1, dt * 6);
    Object.assign(last, { x: p.x, z: p.z, yaw: p.face });
    // (Its eyes are only hit while it reels: then it's held where Pile.eyeSpots has them, twitching.)
    const loose = reel ? 0 : 1;
    const go = Math.min(1, this.pace / 3);
    const roll = loose * (Math.sin(this.walked * 2.6) * 0.045 * go + Math.sin(p.t * 1.1) * 0.012);
    tilt += loose * Math.sin(p.t * 0.8 + 1) * 0.012;
    lift += loose * Math.abs(Math.sin(this.walked * 2.6)) * 0.09 * go;
    if (reel) {
      ox += Math.sin(p.t * 53) * 0.04;
      oz += Math.cos(p.t * 41) * 0.04;
    }
    const cx = p.x + ox;
    const cz = p.z + oz;
    const y0 = g - sunk + p.raise + lift + air;
    this.place(cx, y0, cz, p.face, k, k, tilt, roll);

    this.drawRings(a, wind, r, g, pp);

    // Its heart beating (a quick double pulse, a rest): faster as it loses them, harder as it winds up or reels.
    const beatT = (p.t * (1.1 + (1 - p.bodies / cfg.bodies) * 0.9)) % 1;
    const beat = Math.exp(-((beatT - 0.1) ** 2) / 0.003) + 0.6 * Math.exp(-((beatT - 0.28) ** 2) / 0.003);
    const bare = look.heart ? p.bare * rise : 0; // (the mega night's: how far its heart shows)
    const spent = 1 - p.bodies / cfg.bodies;
    this.setHeap(spent, (0.6 + beat * 0.35 + wind * 0.7 + (reel ? 0.8 : 0)) * rise, beat + wind, bare * (0.75 + beat * 0.3));
    const red = this.drawEyes(dt, { reel, rise, wind, beat, bare, pp, g, k });

    // Its green on itself and on the road in front of it; and its red, once the heart's open.
    const out = this.v.set(0, 1.9, 3.1).applyMatrix4(this.m);
    const U = this.shade.uniforms;
    const lit = this.lit * (0.8 + beat * 0.25);
    U.uEyesAt.value.copy(out);
    U.uEyesColor.value.set(look.glow).lerp(this.poolRed, red * 0.6);
    U.uEyesLight.value = look.eyesLight * lit;
    this.pool.visible = lit > 0.02;
    const px = cx + Math.sin(p.face) * (r + 0.9);
    const pz = cz + Math.cos(p.face) * (r + 0.9);
    this.pool.position.set(px, this.heightAt(px, pz) + 0.14, pz);
    this.pool.scale.set(look.pool.size * k, 1, look.pool.size * k * 0.8);
    this.pool.rotation.y = p.face;
    this.pool.material.color.copy(this.poolGreen).lerp(this.poolRed, red);
    this.pool.material.opacity = look.pool.glow * lit * (1 + red * 0.5) * Math.max(0, 1 - air / 5);
    if (this.light) {
      this.light.position.set(px, g + 0.7, pz);
      this.light.color.set(look.coreLight).lerp(this.poolRed, red * 0.7);
      this.light.intensity = look.coreIntensity * lit;
    }

    this.drawCharges(fight);
    this.drawPeople(dt, { g, sunk, air, reel, k, y0 });
    this.drawTendrils(dt, { a, wind, r, k, g, rise, air, toTom, pp, fight, reel, sunk });
  }

  drawRings(a, wind, r, g, pp) {
    const p = this.pile;
    const leaping = a?.kind === 'leap';
    this.leapRing.visible = leaping && p.phase === 'fight';
    if (this.leapRing.visible) {
      const L = p.cfg.attacks.leap;
      const s = a.state === 'strike' ? Math.min(1, a.t / L.strike) : a.state === 'windup' ? 0 : 1;
      const at = a.state === 'windup' ? a.at : a.to ?? a.at;
      this.leapRing.position.set(at.x, this.heightAt(at.x, at.z) + 0.22, at.z);
      this.leapRing.scale.setScalar((r + L.reach) * (a.state === 'windup' ? 1.6 - 0.6 * wind : 1.6 - 0.6 * s));
      this.leapRing.material.opacity = a.state === 'recover' ? Math.max(0, 0.6 - a.t * 2) : 0.25 + 0.5 * (a.state === 'strike' ? s : wind * 0.5) + Math.sin(p.t * 22) * 0.1;
    }
    const slam = a?.kind === 'slam' && a.state === 'windup';
    this.slamRing.visible = slam;
    if (slam) {
      this.slamRing.position.set(p.x, g + 0.22, p.z); // (over the road's surface)
      this.slamRing.scale.setScalar((r + p.cfg.attacks.slam.reach) * (0.25 + 0.75 * wind));
      this.slamRing.material.opacity = 0.25 + 0.4 * wind + Math.sin(p.t * 20) * 0.1;
    }
    const lashing = a?.kind === 'lash' && a.state === 'windup';
    this.lashRing.visible = lashing;
    if (lashing) {
      this.lashRing.position.set(a.at.x, (p.tomUp ? pp.y : this.heightAt(a.at.x, a.at.z)) + 0.22, a.at.z); // (tomUp: the tower's platform)
      this.lashRing.scale.setScalar(p.cfg.attacks.lash.dodge * (1.4 - 0.4 * wind));
      this.lashRing.material.opacity = 0.3 + 0.4 * wind;
    }
  }

  drawCharges(fight) {
    const p = this.pile;
    const put = (mesh, at) => {
      mesh.position.set(at.x, at.y + 0.2, at.z); // (its middle, in what can be hit)
      const off = Math.atan2(at.x - p.x, at.z - p.z) - p.face;
      mesh.rotation.set(0, p.face + Math.atan2(Math.sin(off), Math.cos(off)) * 0.45, 0.16, 'YXZ'); // turned most of the way to him
    };
    this.charge.visible = fight && p.cycle === 'charge';
    if (this.charge.visible) {
      put(this.charge, p.charge);
      this.chargeLamp.visible = Math.sin(p.cycleT * (6 + p.cycleT * 2)) > 0;
    }
    this.bonusCharge.visible = fight && Boolean(p.bonus);
    if (this.bonusCharge.visible) {
      put(this.bonusCharge, p.bonusCharge);
      this.bonusLamp.visible = Math.sin(p.t * 22) > 0;
    }
  }

  // Five that glow, all on him, blinking one at a time; the red one shut till a charge tears it open (his pick: red means
  // shoot here), or, on the mega night, as it's stripped. In its cutscene they open one after another at pile:eye.
  // Returns how far the red one's open; this.lit: how bright they all are.
  drawEyes(dt, { reel, rise, wind, beat, bare, pp, g, k }) {
    const p = this.pile;
    const look = p.cfg.look;
    const intro = p.phase === 'intro';
    if (p.eyeTease > 0) this.woken = (this.woken ?? 0) + dt;
    else if (!intro || p.riseT < 0) this.woken = 0;
    const left = p.cfg.seams.seconds - p.cycleT;
    const to = { x: pp.x, y: (pp.y ?? g) + 1.6, z: pp.z };
    const grow = k ** 0.7;
    let red = 0;
    let lit = 0;
    p.cfg.seams.at.forEach(([x, y, z, size], i) => {
      const heart = p.seams[i].heart;
      let open;
      let bright;
      if (heart) {
        open = reel ? Math.min(1, p.cycleT / 0.25, left / 0.35) : look.heart ? (0.3 + 0.7 * bare) * rise : 0;
        bright = reel ? 0.8 + beat * 0.2 : bare * (0.8 + beat * 0.2);
      } else {
        open = intro ? (this.woken > i * 0.14 ? 0.9 : 0) : rise > 0.55 ? (reel ? 1 : look.eyeOpen) : 0;
        bright = Math.min(1, look.eyeBright + wind * 0.28 + (reel ? 0.4 : 0));
        const blink = frac(p.t * 0.11 + i * 0.37);
        if (!intro && !reel && blink < 0.022) open = 0;
      }
      this.eyeOpen[i] += (open - this.eyeOpen[i]) * Math.min(1, dt * 16);
      this.eyeBright[i] += (bright - this.eyeBright[i]) * Math.min(1, dt * 10);
      const o = this.eyeOpen[i];
      if (heart) red = o * this.eyeBright[i];
      else lit += (o * this.eyeBright[i]) / (p.cfg.seams.count - 1);
      const at = this.v.set(x, y, z).applyMatrix4(this.m);
      const swell = 1 + (heart ? 0.06 * beat + (look.heart?.grow ?? 0) * bare : 0.03 * beat);
      this.eyes.set(i, at.clone(), size * grow * swell * (heart ? 0.86 + 0.14 * o : 1), to, o, this.eyeBright[i], heart, Math.sin(i * 2.7) * 0.22);
    });
    this.lit = lit + red * 0.6;
    this.eyes.show(true);
    return red;
  }

  // Everybody on it. Each has their own place, and keeps it: one comes off, one's dragged back.
  drawPeople(dt, { g, sunk, air, reel, k, y0 }) {
    const p = this.pile;
    const seats = this.heap.seats;
    if (!seats || !this.bodies.ready) return;
    const speed = (reel ? 3.2 : 1) * (p.surge > 0 ? 1.7 : 1);
    this.stir = (this.stir ?? 0) + dt * speed;
    const v = new THREE.Vector3();
    for (let i = 0; i < this.seated.length && i < seats.length; i++) {
      const want = i < p.bodies ? 1 : 0;
      this.seated[i] = want ? Math.min(1, this.seated[i] + dt * (p.phase === 'fight' ? 2.5 : 100)) : 0; // (off it goes; back on, it climbs up out of the heap)
      const up = ease(this.seated[i]);
      if (up <= 0.02) continue;
      const [pose, x, y, z, way] = seats[i];
      const pace = 0.75 + frac(i * 0.618) * 1.1;
      const s = 0.5 + 0.5 * Math.sin(this.stir * pace + i * 2.1);
      const yaw = p.face + way;
      const gone = (1 - up) * 0.9;
      if (pose === 'carry') {
        // Under it, on their own feet; in the air with it, hanging from it.
        const reach = 1.06 - gone * 0.4;
        v.set(x * reach, 0, z * reach).applyMatrix4(this.m);
        const ground = this.heightAt(v.x, v.z);
        if (air > 0.25) {
          this.bodies.add(i, 'hang', s, v.x, y0 + 0.45 + 0.4 * Math.sin(i * 2.3), v.z, yaw + 0.6 * Math.sin(i * 1.7), { about: 'chest', roll: 0.35 * Math.sin(i * 3.1 + p.t * 2.4) });
          continue;
        }
        const flat = i % 9 === 3; // (one's down, holding on, dragged along the road)
        if (flat) {
          v.set(x * 1.35, 0, z * 1.35).applyMatrix4(this.m);
          this.bodies.add(i, 'dragged', s, v.x, this.heightAt(v.x, v.z) + 0.15 - sunk, v.z, yaw + Math.PI * 0.8, { tilt: Math.PI / 2 - 0.08, about: 'hips' });
        } else this.bodies.add(i, i % 2 ? 'heave' : 'stoop', s, v.x, ground - sunk, v.z, i % 2 ? yaw + Math.PI + 0.35 * Math.sin(i) : yaw + 0.5 * Math.sin(i * 3), { walk: this.walked * 0.55 + i * 0.37 });
        continue;
      }
      v.set(x * (1 - gone * 0.5), y - gone, z * (1 - gone * 0.5)).applyMatrix4(this.m);
      if (pose === 'stand') this.bodies.add(i, STANDING[(i + (i >> 2)) % STANDING.length], s, v.x, v.y - 0.12, v.z, yaw + 0.5 * Math.sin(i * 1.9), { tilt: 0.08 + 0.06 * Math.sin(this.stir * 0.7 + i), roll: 0.07 * Math.sin(this.stir * 0.9 + i * 2) });
      else if (pose === 'sit') this.bodies.add(i, 'sit', s, v.x + Math.sin(yaw) * 0.1, v.y + 0.12, v.z + Math.cos(yaw) * 0.1, yaw, { about: 'hips' });
      else {
        const inward = pose === 'cling';
        const off = inward ? 0.17 : 0.08;
        this.bodies.add(i, pose, s, v.x + Math.sin(yaw) * off, v.y, v.z + Math.cos(yaw) * off, inward ? yaw + Math.PI : yaw, { about: 'chest', tilt: inward ? (1.6 - y / 1.4) * 0.12 : 0, roll: 0.25 * Math.sin(i * 1.3) });
      }
    }
  }

  // ---- its tendrils -------------------------------------------------------------------------------------------

  drawTendrils(dt, { a, wind, r, k, g, rise, air, toTom, pp, fight, reel, sunk }) {
    const p = this.pile;
    const T = this.tendrils;
    const face = p.face;
    const v = new THREE.Vector3();
    // A point just inside the heap: `ang` round from its face, `h` metres up it (at its full size).
    const root = (ang, h, ring = 1.45) => {
      v.set(Math.sin(ang) * ring, h, Math.cos(ang) * ring).applyMatrix4(this.m);
      return { x: v.x, y: v.y, z: v.z };
    };
    const thick = 0.6 + 0.4 * k;
    this.drawHaul(dt, { root, k, rise, air, reel, thick, g });
    // Always out, arching up over it and away to its sides, the spears held level; in the fight they thrash, harder with
    // him close (Nov 26, Aaron: "get those tendrils lashing aggressively").
    const dTom = Math.hypot(pp.x - p.x, pp.z - p.z) - r;
    const near = fight ? Math.max(0, Math.min(1, 1 - (dTom - 2) / 8)) : 0;
    const tt = p.t * (fight ? (p.cfg.snap?.thrash ?? 1) * (1 + near * 0.5) : 1);
    if (rise > 0.3) for (let i = 0; i < p.cfg.look.idle; i++) {
      const side = i % 2 ? 1 : -1;
      const ang = side * (1.25 + (i >> 1) * 0.75 - near * 0.3) + Math.sin(tt * 0.35 + i) * (0.1 + near * 0.2);
      const from = root(ang, 2.5 + (i >> 1) * 0.5);
      const len = r * (1.45 + (i % 3) * 0.22) * Math.min(1, (rise - 0.3) / 0.5);
      const sway = Math.sin(tt * 0.9 + i * 1.7);
      const dx = Math.sin(face + ang);
      const dz = Math.cos(face + ang);
      const tip = { x: from.x + dx * len * 1.25, y: Math.max(g + 0.8, from.y + len * (-0.05 + (0.22 + near * 0.25) * sway)), z: from.z + dz * len * 1.25 };
      T.add(from, { x: from.x + dx * len * 0.35, y: from.y + len * (0.75 + 0.15 * sway), z: from.z + dz * len * 0.35 }, { x: tip.x - dx * len * 0.55, y: tip.y + len * (0.42 - 0.2 * sway), z: tip.z - dz * len * 0.55 }, tip, 0.115 * thick, tt * 1.4 + i * 1.3, 0.8 + near * 0.6);
    }
    // The cutscene's first beat: tendrils bursting up out of the rubble before anything else of it shows.
    if (p.phase === 'intro' && p.burst && rise < 0.7) {
      const grow = ease(Math.min(1, p.burstT / 0.5));
      for (let i = 0; i < 5; i++) {
        const ang = face + (i - 2) * 0.75 + 0.2;
        const o = { x: Math.sin(ang), z: Math.cos(ang) };
        const h = (1.7 + (i % 3) * 0.6) * grow;
        const bow = 0.9 * grow + 0.2 * Math.sin(p.t * 3 + i);
        T.add({ x: p.x + o.x * 0.5, y: g - 0.4, z: p.z + o.z * 0.5 }, { x: p.x + o.x * 0.5, y: g + h * 0.9, z: p.z + o.z * 0.5 }, { x: p.x + o.x * (0.6 + bow), y: g + h * 1.4, z: p.z + o.z * (0.6 + bow) }, { x: p.x + o.x * (0.9 + bow * 1.6), y: g + h * 0.95, z: p.z + o.z * (0.9 + bow * 1.6) }, 0.13, p.t * 4 + i, 0.8);
      }
    }
    // Working: reaching for and dragging the fallen.
    for (const [i, t] of p.tendrils.entries()) {
      const to = { x: t.head.x, y: this.heightAt(t.head.x, t.head.z) + (t.body ? 0.35 : 0.6), z: t.head.z };
      T.arc(root(Math.atan2(to.x - p.x, to.z - p.z) - face, 1.5), to, 0.13 * thick, 0.5, p.t * 6, !t.body, 0.8);
      if (t.body) this.bodies.add(200 + i, 'dragged', 0.5 + 0.5 * Math.sin(p.t * 5), t.body.x, this.heightAt(t.body.x, t.body.z) + 0.17, t.body.z, Math.atan2(p.x - t.body.x, p.z - t.body.z), { tilt: Math.PI / 2 - 0.1, about: 'hips' });
    }
    const top = root(0, 3.5, 0.3);
    // The fling: somebody held up over the top as it winds up.
    if (a?.kind === 'fling' && a.state === 'windup') {
      const held = { x: top.x, y: top.y + 1.2 + wind * 1.2, z: top.z };
      T.arc(top, held, 0.12, 0.2, p.t * 4, false, 0.6);
      this.bodies.add(400, 'tumble', 0.5 + 0.5 * Math.sin(p.t * 11), held.x, held.y + 0.2, held.z, p.t * 6, { tilt: 0.6, about: 'hips' });
    }
    // The lash: coiling up off its top before it strikes; then out at where he was.
    if (a?.kind === 'lash' && a.state === 'windup') {
      const s = p.t * 9;
      T.add(top, { x: top.x + Math.sin(s) * 0.9, y: top.y + 1.2, z: top.z + Math.cos(s) * 0.9 }, { x: top.x - Math.sin(s) * 1.1, y: top.y + 2.2 + wind, z: top.z - Math.cos(s) * 1.1 }, { x: top.x + Math.sin(face) * 0.9, y: top.y + 1.9 + wind, z: top.z + Math.cos(face) * 0.9 }, 0.14, p.t * 10, 1);
    }
    if (p.lash) {
      p.lash.t += dt;
      if (p.lash.t < 0.35) T.arc(top, { x: p.lash.to.x, y: (p.lash.to.y ?? this.heightAt(p.lash.to.x, p.lash.to.z)) + 1.0, z: p.lash.to.z }, 0.14, 0.25, p.t * 4, true, 0.5);
      else p.lash = null;
    }
    // Nov 26: an idle tendril snapping out at him, in close.
    if (p.snap) {
      const s = Math.min(1, p.snap.t / 0.08) * (p.snap.t < 0.15 ? 1 : Math.max(0, 1 - (p.snap.t - 0.15) / 0.1));
      const from = root(toTom - face + p.snap.side * 0.9, 2.2);
      const y = this.heightAt(p.snap.to.x, p.snap.to.z) + 1.1;
      T.arc(from, { x: from.x + (p.snap.to.x - from.x) * s, y: from.y + (y - from.y) * s, z: from.z + (p.snap.to.z - from.z) * s }, 0.1, 0.35, p.t * 12);
    }
    // The grab: rearing back before it's thrown; then out, or wrapped round him and reeling him in.
    if (a?.kind === 'grab' && a.state === 'windup') {
      const bx = Math.sin(toTom);
      const bz = Math.cos(toTom);
      T.add(top, { x: top.x - bx * 1.4, y: top.y + 0.9, z: top.z - bz * 1.4 }, { x: top.x - bx * 1.6, y: top.y + 2.2 + wind * 0.8, z: top.z - bz * 1.6 }, { x: top.x - bx * (0.2 + wind * 0.4), y: top.y + 2.3 + wind * 0.8, z: top.z - bz * (0.2 + wind * 0.4) }, 0.16, p.t * 8, 0.7);
    }
    if (p.grab) {
      const h = p.grab.head;
      const hold = p.grab.state === 'hold';
      T.arc(root(toTom - face, 1.2), { x: h.x, y: hold ? (pp.y ?? this.heightAt(h.x, h.z)) + 0.9 : this.heightAt(h.x, h.z) + 1.0, z: h.z }, 0.16, hold ? 0.12 : 0.4, p.t * 5, !hold, hold ? 0.4 : 1);
    }
  }

  // Four long ones planted in the road round it, hauling it along: each stays where it's driven in till it's left `stride`
  // behind, then pulls out, swings over and drives in again (never two in a row at once). Up in its leap they're drawn in
  // under it. (The great legs' feet, before his concept art lost them.)
  drawHaul(dt, { root, k, rise, air, reel, thick, g }) {
    const p = this.pile;
    const H = p.cfg.haul;
    if (rise < 0.55) {
      this.feet = null;
      return;
    }
    const rest = (i) => {
      const ang = p.face + H.angles[i];
      const reach = p.coreRadius + H.reach * p.radius * (i % 2 ? 1 : 0.86);
      return { x: p.x + Math.sin(ang) * reach, z: p.z + Math.cos(ang) * reach };
    };
    if (!this.feet || this.feetFor !== p.home) {
      this.feetFor = p.home;
      this.feet = H.angles.map((_, i) => ({ ...rest(i), from: null, t: 0, lift: 0 }));
    }
    const stride = H.stride * (0.6 + 0.4 * k) * (reel ? 0.5 : 1);
    const seconds = H.stepSeconds / (p.surge > 0 ? 1.7 : reel ? 2 : 1);
    this.feet.forEach((f, i) => {
      const to = rest(i);
      if (air > 0.05) {
        f.x = p.x + (to.x - p.x) * 0.75;
        f.z = p.z + (to.z - p.z) * 0.75;
        f.from = null;
        f.lift = Math.max(0, air - 0.8);
      } else if (f.from) {
        f.t += dt / seconds;
        const s = ease(Math.min(1, f.t));
        f.x = f.from.x + (f.to.x - f.from.x) * s;
        f.z = f.from.z + (f.to.z - f.from.z) * s;
        f.lift = Math.sin(s * Math.PI) * H.stepHeight * (0.6 + 0.4 * k);
        if (f.t >= 1) Object.assign(f, { from: null, lift: 0 });
      } else {
        f.lift = 0;
        const d = Math.hypot(to.x - f.x, to.z - f.z);
        if (d > stride && !this.feet[3 - i].from) {
          const ahead = (stride * 0.4) / d;
          f.from = { x: f.x, z: f.z };
          f.to = { x: to.x + (to.x - f.x) * ahead, z: to.z + (to.z - f.z) * ahead };
          f.t = 0;
        }
      }
      const from = root(H.angles[i], H.height + (i % 2) * 0.5);
      const foot = { x: f.x, y: this.heightAt(f.x, f.z) + f.lift - 0.08, z: f.z };
      const dx = foot.x - from.x;
      const dz = foot.z - from.z;
      const up = Math.max(0.3, from.y - g) * 0.35 + 0.5 * k;
      const come = Math.min(1, (rise - 0.55) / 0.35);
      const end = { x: from.x + dx * come, y: from.y + (foot.y - from.y) * come, z: from.z + dz * come };
      this.tendrils.add(from, { x: from.x + dx * 0.45 * come, y: from.y + up, z: from.z + dz * 0.45 * come }, { x: end.x - dx * 0.06, y: end.y + (from.y - g) * 0.85 * come + 0.3, z: end.z - dz * 0.06 }, end, H.thick * thick, p.t * 0.7 + i * 1.9, 0.35);
    });
  }

  dispose() {
    this.bodies.dispose();
    this.heap.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!o.isMesh && !o.isSprite) return;
      if (o.isMesh) o.geometry.dispose();
      o.material.dispose();
    });
  }
}
