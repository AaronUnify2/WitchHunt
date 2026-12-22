// The Pruitts' family plot (Nov 24, Aaron: "just a few headstones, no fences ... a big dead tree in the center ...
// one of those hanged mutants ... 3 at once"). Down the track from the farm, before the tear in the army's fence:
// the sigil ground 'familyCemetery'. What's here:
//  - the plot itself (render/familyCemeteryModel.js): six old headstones and (Dec 9, the Act One rework) a weeping
//    willow, four hearts' nests high in its crown;
//  - the Hanged (ai/Hanged.js): four bodies, each on a rope from its own heart, who swing at Tom from the tree; the
//    hearts (drawn here: shut, pulsing in time with their Hanged; open, glowing; dead, shrivelled), the ropes (each
//    from its heart down to its Hanged) and the debris they throw are drawn here too;
//  - the witch's sigil, buried on Night 2 (NightTwo.ensurePlot), dug up as any (the director's). (Its moths are gone,
//    Nov 25, Aaron: too busy with the Hanged.)
// Saved: which of the Hanged are dead. Off in Demo mode.

import { buildFamilyCemetery } from '../render/familyCemeteryModel.js';
import { FamilyRenderer } from '../render/FamilyRenderer.js';
import { weatherFor } from '../render/propKit.js';
import { Hanged } from '../ai/Hanged.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { clearingFrame, frameAnchor } from '../world/clearingFrame.js';
import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0);
const LOOKS = ['hangedA', 'hangedB', 'hangedC', 'hangedD']; // Nov 25: the four campers (Dan, Jess, Marcus, Kyle)

export class FamilyPlot {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.pc = cfg.familyPlot;
    this.bus = bus;
    this.dead = new Set();
    this.swept = false;
  }

  // ctx: { world, player, combat, colliders, rng, cutscenes, demo, notify, drawDistance }.
  init(scene, ctx) {
    Object.assign(this, ctx);
    this.scene = scene;
    this.ground = ctx.world.ground;
    this.plot = ctx.world.map.clearings.find((c) => c.cluster && c.key === 'familyCemetery') ?? null;
    if (!this.plot) return;
    const p = this.plot;
    this.y = this.ground.heightAt(p.x, p.z);
    // Its frame for the sweep: walking in from the farm, x right, z ahead (the tree at its centre).
    this.frame = clearingFrame(ctx.world.map, 'familyCemetery', 'pruittFarm');
    this.model = buildFamilyCemetery(this.pc, { weather: scene ? weatherFor(this.cfg.props.weather, this.pc.look.weather) : null });
    this.model.group.position.set(p.x, this.y, p.z);
    if (scene) scene.add(this.model.group);
    this.colliderList = this.model.colliders.map((c) => ({ x: p.x + c.x, z: p.z + c.z, r: c.r }));
    for (const c of this.colliderList) this.colliders?.insert(c);
    this.hearts = this.model.hearts.map((r) => ({ x: p.x + r.x, y: this.y + r.y, z: p.z + r.z }));
    const peopleCfg = { ...this.cfg.family, people: { ...this.cfg.family.people, ...this.cfg.people } };
    const makeBody = scene
      ? (look) => {
          const mesh = new THREE.Group();
          const r = new FamilyRenderer(peopleCfg, [look]);
          r.init(mesh, [{ x: 0, z: 0 }], 0, 0);
          scene.add(mesh);
          return {
            mesh,
            height: this.cfg.people[look].height,
            pose: (name, rate = null) => r.setPose(0, name, rate),
            update: (dt) => r.update(dt, null),
            dispose: () => {
              r.dispose();
              mesh.removeFromParent();
            },
          };
        }
      : null;
    this.hanged = new Hanged(this.pc.hanged, {
      player: this.player,
      combat: this.combat,
      colliders: this.colliders,
      ground: this.ground,
      bus: this.bus,
      rng: this.rng,
      makeBody,
      sfx: (name, at) => this.combat?.sfx?.play(name, at),
    });
    // Dec 9: the ropes (each from its heart down to its Hanged's neck; a frayed end once it's dead), the hearts and
    // the debris they throw.
    if (scene) {
      const k = this.pc.look.colors;
      this.ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true).translate(0, -0.5, 0);
      this.ropeMat = new THREE.MeshLambertMaterial({ color: k.rope });
      // Dec 22: as one heals, its rope glows and a bead of her green climbs it to the heart: where to look, and what to shoot.
      this.beadGeo = new THREE.SphereGeometry(0.075, 6, 5);
      this.beadMat = new THREE.MeshLambertMaterial({ color: k.heartOpen, emissive: k.heartOpen, emissiveIntensity: 1.4 });
      this.beadMeshes = this.hearts.map(() => {
        const m = new THREE.Mesh(this.beadGeo, this.beadMat);
        m.visible = false;
        scene.add(m);
        return m;
      });
      this.ropeMeshes = this.hearts.map((r) => {
        const m = new THREE.Mesh(this.ropeGeo, this.ropeMat.clone());
        m.material.emissive.setHex(k.heartOpen);
        m.material.emissiveIntensity = 0;
        m.position.set(r.x, r.y, r.z);
        scene.add(m);
        return m;
      });
      this.heartMeshes = this.hearts.map((r, i) => {
        const m = buildHeart(this.pc.hanged.hearts.hitRadius, k, i);
        m.position.set(r.x, r.y, r.z);
        scene.add(m);
        return m;
      });
      this.debrisGeo = new THREE.BoxGeometry(0.09, 0.09, 0.8);
      this.debrisMat = new THREE.MeshLambertMaterial({ color: k.debris });
      this.debrisMeshes = [];
    }
    this.hangThem();
    this.bus?.on?.('hanged:killed', ({ body }) => this.dead.add(body.i));
    this.bus?.on?.('plot:twitch', () => this.hanged.twitch(0)); // sweep.plot's last shot
    // Dec 22 (clip.plot): where she buried hers here: the one in the ground, else where Night 2 puts it (NightTwo).
    this.cutscenes?.namedAnchors?.set('familyPlotSigil', () => {
      const s = this.director?.sigils?.list.find((k) => Math.hypot(k.x - this.plot.x, k.z - this.plot.z) < this.plot.radius + 6);
      return { x: s?.x ?? this.plot.x + 2.5, z: s?.z ?? this.plot.z + 1.5, yaw: 0 };
    });
    this.ready = true;
  }

  hangThem() {
    this.hanged?.hang(this.hearts, { x: this.plot.x, z: this.plot.z }, LOOKS, [...this.dead]);
  }

  // seenFrom: the camera that's looking (Dec 22: camera seven's clip, watched from home, showed an empty field: the
  // willow and its dead were drawn by how far off Tom was).
  update(dt, playing, seenFrom = null) {
    if (!this.ready || this.demo?.active) return;
    const p = this.player.position;
    const d = Math.hypot(p.x - this.plot.x, p.z - this.plot.z);
    const eye = seenFrom ?? p;
    const near = Math.hypot(eye.x - this.plot.x, eye.z - this.plot.z) < (this.drawDistance?.() ?? 400) + this.plot.radius;
    if (this.model) this.model.group.visible = near;
    for (const h of this.hanged.list) if (h.body) h.body.mesh.visible = near;
    // Nov 24 (Aaron: sweep the ground, the sigil, the moths and the Hanged): once, as he first comes near.
    if (playing && !this.swept && d < this.pc.sweepAt && this.hanged.list.some((h) => h.state === 'hang') && this.frame && this.cutscenes && !this.cutscenes.active) {
      this.swept = true;
      this.cutscenes.play('sweep.plot', { anchors: { familyPlot: frameAnchor(this.frame) } });
    }
    if (playing && d < 90) this.hanged.update(dt);
    this.placeRopes(near);
    this.placeHearts(near, dt);
    this.model?.update?.(performance.now() / 1000);
    this.placeDebris(near);
  }

  placeRopes(near) {
    if (!this.ropeMeshes) return;
    this.ropeMeshes.forEach((m, i) => {
      m.visible = near;
      const h = this.hanged.list.find((x) => x.i === i);
      const r = this.hearts[i];
      if (h && h.state !== 'fall' && h.state !== 'dead') {
        // Down to the neck: swinging with the body as it hangs (Hanged.place); to its rope's end once it's awake.
        const pos = h.body?.mesh.position ?? { x: h.x, y: h.y, z: h.z };
        const neck = h.state === 'hang' || h.state === 'wake' ? { x: pos.x, y: h.y + h.fullHeight * 0.865, z: pos.z } : h.end;
        const dx = neck.x - r.x;
        const dy = neck.y - r.y;
        const dz = neck.z - r.z;
        const len = Math.max(0.05, Math.hypot(dx, dy, dz));
        m.scale.set(1, len, 1);
        // The cylinder hangs down -y from the heart: turn -y onto the way to the neck.
        m.quaternion.setFromUnitVectors(DOWN, new THREE.Vector3(dx / len, dy / len, dz / len));
        const healing = near && h.state === 'heal' && h.healing;
        const climb = (h.t * this.pc.hanged.hearts.climb) % 1; // 0 at its neck, 1 at the heart
        m.material.emissiveIntensity = healing ? 0.3 + 0.25 * Math.sin(climb * Math.PI) : 0;
        const bead = this.beadMeshes[i];
        bead.visible = healing;
        if (healing) bead.position.set(neck.x - dx * climb, neck.y - dy * climb, neck.z - dz * climb);
      } else {
        m.material.emissiveIntensity = 0;
        this.beadMeshes[i].visible = false;
        m.scale.set(1, 0.85, 1); // the frayed end it fell from, hanging
        m.quaternion.identity();
      }
    });
  }

  // The hearts (pass 2): a lumpy heart, her green in its veins, in a husk of bark. Shut: the husk closed round it, a
  // dull beat showing between its leaves in time with its Hanged (faster as it's hurt). Open: the leaves peeled back,
  // the heart swollen and glowing. Dead: shrivelled and black, the husk hanging open.
  placeHearts(near, dt) {
    if (!this.heartMeshes) return;
    const k = this.pc.look.colors;
    const H = this.pc.hanged.hearts;
    const t = performance.now() / 1000;
    const under = this.hanged.underCanopy();
    this.heartMeshes.forEach((m, i) => {
      m.visible = near;
      const { core, veins, petals } = m.userData;
      const h = this.hanged.list.find((x) => x.i === i);
      const heart = h?.heart;
      const dead = !heart || !heart.alive;
      const open = !dead && heart.open;
      // The husk eases open or shut.
      const want = dead ? 0.85 : open ? 1 : 0;
      m.userData.openK += (want - m.userData.openK) * Math.min(1, (dt ?? 0.016) * 5);
      const ok = m.userData.openK;
      petals.forEach((pt, j) => {
        pt.rotation.set(-0.15 - ok * (dead ? 0.7 : 1.15), (j / petals.length) * Math.PI * 2, 0);
      });
      if (dead) {
        core.scale.setScalar(0.5);
        core.material.color.setHex(k.heartDead);
        core.material.emissiveIntensity = 0;
        veins.material.emissiveIntensity = 0;
        veins.visible = false;
        return;
      }
      veins.visible = true;
      const hurt = Math.min(1, h.wound / this.pc.hanged.woundAt);
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * H.pulse * (1 + hurt) + i)), 6);
      core.material.color.setHex(open ? k.heartOpen : k.heart);
      // Dec 22: a shut heart only glows from under the canopy, which is the only place it can be hit from.
      const lit = open || under ? 1 : 0.12;
      core.material.emissiveIntensity = open ? 0.55 + beat * 0.9 : beat * 0.4 * lit;
      veins.material.emissiveIntensity = ((open ? 0.8 : 0.3) + beat * 0.8) * lit;
      // And an open one can be heard.
      if (open && near && beat > 0.5 && !m.userData.beating) this.combat?.sfx?.play?.('heartbeat', { x: m.position.x, z: m.position.z });
      m.userData.beating = beat > 0.5;
      core.scale.setScalar((open ? 1.3 : 0.95) * (1 + beat * 0.14));
    });
  }

  placeDebris(near) {
    if (!this.debrisMeshes) return;
    const list = this.hanged.debris;
    while (this.debrisMeshes.length < list.length) {
      const m = new THREE.Mesh(this.debrisGeo, this.debrisMat);
      this.scene.add(m);
      this.debrisMeshes.push(m);
    }
    this.debrisMeshes.forEach((m, i) => {
      const d = list[i];
      m.visible = near && Boolean(d);
      if (!d) return;
      m.position.set(d.x, d.y, d.z);
      m.rotation.set(d.t * 7 + d.spin, Math.atan2(d.vx, d.vz), 0);
    });
  }

  saveState() {
    return { dead: [...this.dead], swept: this.swept };
  }

  loadState(d) {
    this.dead = new Set(d?.dead ?? []);
    this.swept = Boolean(d?.swept);
    if (this.ready) this.hangThem();
  }

  // A new run: all four back on their ropes, their hearts whole.
  reset() {
    this.dead.clear();
    this.swept = false;
    if (this.ready) this.hangThem();
  }

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem('Family plot: take me there (the Hanged in the willow)', () => {
      if (!this.ready) return;
      const p = this.plot;
      this.player.teleport(p.x, p.z - 22, 0);
      this.notify?.('The Pruitts\' family plot, ahead');
    });
    cat.addItem('Family plot: hang them again', () => this.reset());
  }

  dispose() {
    this.hanged?.dispose();
    for (const m of this.ropeMeshes ?? []) {
      m.removeFromParent();
      m.material.dispose();
    }
    this.beadGeo?.dispose();
    this.beadMat?.dispose();
    this.ropeGeo?.dispose();
    this.ropeMat?.dispose();
    for (const m of [...(this.heartMeshes ?? []), ...(this.debrisMeshes ?? []), ...(this.beadMeshes ?? [])]) m.removeFromParent();
    for (const m of this.heartMeshes ?? []) m.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.debrisGeo?.dispose();
    this.debrisMat?.dispose();
    this.model?.dispose();
    this.model?.group.removeFromParent();
  }
}

// Dec 9 (pass 2): one heart: a lumpy heart (its colour and glow set each frame), green veins over it, and a husk of
// five bark leaves round it that peel back as it opens (FamilyPlot.placeHearts). userData: { core, veins, petals,
// openK }.
function buildHeart(radius, k, seed) {
  const g = new THREE.Group();
  const coreGeo = new THREE.IcosahedronGeometry(radius, 2);
  const p = coreGeo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = 1 + 0.12 * Math.sin(x * 23 + seed) * Math.cos(y * 19 - seed) + 0.08 * Math.sin(z * 31 + seed * 2);
    p.setXYZ(i, x * n, y * n * 1.15, z * n);
  }
  coreGeo.computeVertexNormals();
  const core = new THREE.Mesh(coreGeo, new THREE.MeshLambertMaterial({ color: k.heart, emissive: k.heartOpen, emissiveIntensity: 0 }));
  g.add(core);
  // Her green in its veins: thin rings wound round it at angles.
  const veinGeo = new THREE.BufferGeometry();
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.TorusGeometry(radius * (0.98 + i * 0.02), radius * 0.05, 4, 18, Math.PI * (1.1 + i * 0.2));
    ring.rotateX(i * 1.1 + seed).rotateY(i * 0.8);
    parts.push(ring.toNonIndexed());
  }
  const count = parts.reduce((a, q) => a + q.getAttribute('position').count, 0);
  const arr = new Float32Array(count * 3);
  let o = 0;
  for (const q of parts) {
    arr.set(q.getAttribute('position').array, o);
    o += q.getAttribute('position').array.length;
    q.dispose();
  }
  veinGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  veinGeo.computeVertexNormals();
  const veins = new THREE.Mesh(veinGeo, new THREE.MeshLambertMaterial({ color: 0x1c3a14, emissive: 0x58ff60, emissiveIntensity: 0.3 }));
  core.add(veins);
  // The husk: five curved leaves of bark, hinged at its foot.
  const petalGeo = new THREE.SphereGeometry(radius * 1.35, 8, 6, 0, Math.PI * 0.46, 0, Math.PI * 0.62).translate(0, -radius * 0.5, 0);
  const petalMat = new THREE.MeshLambertMaterial({ color: k.barkDark, side: THREE.DoubleSide });
  const petals = [];
  for (let i = 0; i < 5; i++) {
    const hinge = new THREE.Group();
    hinge.position.y = -radius * 0.9;
    const leaf = new THREE.Mesh(petalGeo, petalMat);
    leaf.position.y = radius * 1.15;
    hinge.add(leaf);
    g.add(hinge);
    petals.push(hinge);
  }
  g.userData = { core, veins, petals, openK: 0 };
  return g;
}
