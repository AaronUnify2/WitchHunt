// The Pruitts' family plot (Nov 24, Aaron: "just a few headstones, no fences ... a big dead tree in the center ...
// one of those hanged mutants ... 3 at once"). Down the track from the farm, before the tear in the army's fence:
// the sigil ground 'familyCemetery'. What's here:
//  - the plot itself (render/familyCemeteryModel.js): six old headstones and (Dec 22, Aaron) a big, tall, dead tree;
//  - the Hanged (ai/Hanged.js): four bodies, each on a rope from its own limb, who swing at Tom from the tree. Shoot the
//    rope and it drops; finish it on the ground before it climbs back up. The ropes (each from its knot down to its
//    Hanged; cut, a frayed end; the new noose coming down for one on the ground) and the debris they throw are drawn here;
//  - the witch's sigil, buried on Night 2 (NightTwo.ensurePlot), dug up as any (the director's). (Its moths are gone,
//    Nov 25, Aaron: too busy with the Hanged.)
// Saved: which of the Hanged are dead. Off in Demo mode.

import { buildFamilyCemetery } from '../render/familyCemeteryModel.js';
import { FamilyRenderer } from '../render/FamilyRenderer.js';
import { buildPerson, HANGED, hasPerson, whenPerson } from '../render/people.js';
import { ropeTexture } from '../render/ropeTexture.js';
import { weatherFor } from '../render/propKit.js';
import { Hanged } from '../ai/Hanged.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { clearingFrame, frameAnchor } from '../world/clearingFrame.js';
import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0);
const LOOKS = HANGED; // Nov 25: the four campers (Dan, Jess, Marcus, Kyle)
const at = new THREE.Vector3();
const ROPE_TURN = 0.16; // metres of rope to one turn of its strands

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
    this.knots = this.model.knots.map((r) => ({ x: p.x + r.x, y: this.y + r.y, z: p.z + r.z }));
    const peopleCfg = { ...this.cfg.family, people: { ...this.cfg.family.people, ...this.cfg.people } };
    const makeBody = scene
      ? (look) => {
          const mesh = new THREE.Group();
          const r = new FamilyRenderer(peopleCfg, [look]);
          r.init(mesh, [{ x: 0, z: 0 }], 0, 0);
          scene.add(mesh);
          r.people[0].material.emissive.setScalar(this.cfg.family.hung.fill);
          // Dec 23: as tall as it's made, the rope tied where its noose is (they've been stretched).
          const made = buildPerson(look, this.cfg.people[look]);
          const k = this.cfg.people[look].height / 1.7;
          const height = made ? made.header.tall * k : this.cfg.people[look].height;
          return {
            mesh,
            height,
            neck: made ? (made.header.noose * k) / height : undefined,
            knot: () => r.knotOf(0, at),
            tieTo: (k) => (r.people[0].ropeTo = new THREE.Vector3(k.x, k.y, k.z)),
            eyes: (shut, lit, now) => r.setEyes(0, shut, lit, now),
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
    // The ropes, the nooses at their ends, and the bead of her green that runs up one that's been shot at (Dec 22:
    // where to look, and what to shoot).
    if (scene) {
      const k = this.pc.look.colors;
      this.ropeGeo = new THREE.CylinderGeometry(0.026, 0.026, 1, 8, 1, true).translate(0, -0.5, 0);
      this.ropeMap = ropeTexture();
      this.ropeMat = new THREE.MeshLambertMaterial({ color: k.rope, map: this.ropeMap });
      this.nooseMat = new THREE.MeshLambertMaterial({ color: k.rope, map: ropeTexture(9) });
      this.nooseGeo = new THREE.TorusGeometry(0.17, 0.028, 6, 14).scale(0.8, 1.25, 1).translate(0, -0.2, 0);
      this.beadGeo = new THREE.SphereGeometry(0.075, 6, 5);
      this.beadMat = new THREE.MeshLambertMaterial({ color: k.ropeGlow, emissive: k.ropeGlow, emissiveIntensity: 1.4 });
      const put = (geo, make) => this.knots.map(() => {
        const m = new THREE.Mesh(geo, make());
        m.visible = false;
        scene.add(m);
        return m;
      });
      this.beadMeshes = put(this.beadGeo, () => this.beadMat);
      this.nooseMeshes = put(this.nooseGeo, () => this.nooseMat);
      this.ropeMeshes = put(this.ropeGeo, () => {
        const m = this.ropeMat.clone();
        m.map = this.ropeMap.clone(); // (its own, to run on down its own length: strung)
        m.emissive.setHex(k.ropeGlow);
        m.emissiveIntensity = 0;
        return m;
      });
      this.ropeMeshes.forEach((m, i) => m.position.set(this.knots[i].x, this.knots[i].y, this.knots[i].z));
      this.debrisGeo = new THREE.BoxGeometry(0.09, 0.09, 0.8);
      this.debrisMat = new THREE.MeshLambertMaterial({ color: k.debris });
      this.debrisMeshes = [];
    }
    this.hangThem();
    // Dec 23: the four as they're made now, once they've all come (hung again, if he's not woken them yet).
    let coming = scene ? LOOKS.length : 0;
    if (coming && !LOOKS.every(hasPerson)) for (const id of LOOKS) whenPerson(id, () => !--coming && !this.hanged.woken && this.hangThem());
    this.bus?.on?.('hanged:killed', ({ body }) => this.dead.add(body.i));
    // What a shot does to them, shown: a body on its rope only sheds dust; the rope's fibres fly; on the ground they bleed.
    const fx = this.combat?.fx;
    const FIBRE = new THREE.Color(this.pc.look.colors.rope);
    this.bus?.on?.('hanged:shrugged', ({ x, y, z }) => {
      fx?.dust(x, y, z);
      this.combat?.sfx?.play('shovelClank', { x, z }, { surface: 'wood' });
    });
    this.bus?.on?.('hanged:frayed', ({ x, y, z }) => fx?.emit?.(x, y, z, 5, FIBRE, 2));
    this.bus?.on?.('hanged:cut', ({ x, y, z }) => fx?.emit?.(x, y, z, 22, FIBRE, 4));
    this.bus?.on?.('hanged:landed', ({ body }) => {
      for (const s of [-0.4, 0, 0.4]) fx?.dust(body.x + s, body.y + 0.1, body.z - s);
    });
    this.bus?.on?.('hanged:hit', ({ x, y, z }) => {
      fx?.blood(x, y, z, false);
      this.combat?.sfx?.play('flesh', { x, z });
    });
    this.bus?.on?.('plot:twitch', () => this.hanged.twitch(0)); // sweep.plot's last shot
    // Dec 22 (clip.plot): where she buried hers here: the one in the ground, else where Night 2 puts it (NightTwo).
    this.cutscenes?.namedAnchors?.set('familyPlotSigil', () => {
      const s = this.director?.sigils?.list.find((k) => Math.hypot(k.x - this.plot.x, k.z - this.plot.z) < this.plot.radius + 6);
      return { x: s?.x ?? this.plot.x + 2.5, z: s?.z ?? this.plot.z + 1.5, yaw: 0 };
    });
    this.ready = true;
  }

  hangThem() {
    this.hanged?.hang(this.knots, { x: this.plot.x, z: this.plot.z }, LOOKS, [...this.dead]);
  }

  // seenFrom: the camera that's looking (Dec 22: camera seven's clip, watched from home, showed an empty field: the
  // tree and its dead were drawn by how far off Tom was).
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
    this.placeDebris(near);
  }

  placeRopes(near) {
    if (!this.ropeMeshes) return;
    this.ropeMeshes.forEach((m, i) => {
      m.visible = near;
      const h = this.hanged.list.find((x) => x.i === i);
      const r = this.knots[i];
      const bead = this.beadMeshes[i];
      const noose = this.nooseMeshes[i];
      const tied = h && this.hanged.onRope(h);
      noose.visible = false;
      bead.visible = false;
      m.material.emissiveIntensity = 0;
      if (!tied) {
        // The frayed end it fell from; with it on the ground, the new noose coming down out of the tree for it.
        const k = h?.alive ? h.noose : 0;
        const down = r.y - (this.ground.heightAt(r.x, r.z) + 1.75);
        const len = 0.9 + (down - 0.9) * k;
        const swing = Math.sin(performance.now() / 700 + i) * 0.05;
        this.strung(m, len);
        m.quaternion.setFromUnitVectors(DOWN, new THREE.Vector3(swing, -1, 0).normalize());
        if (k > 0) {
          m.material.emissiveIntensity = 0.12;
          noose.visible = near;
          noose.position.set(r.x + swing * len, r.y - len, r.z);
          noose.rotation.y = i + 0.7;
        }
        return;
      }
      // Down to the neck: swinging with the body as it hangs (Hanged.place); to its rope's end once it's awake.
      const pos = h.body?.mesh.position ?? { x: h.x, y: h.y, z: h.z };
      // (Dec 23: to the knot under its ear, wherever its head's fallen.)
      const neck = h.body?.knot() ?? (h.state === 'hang' || h.state === 'wake' ? { x: pos.x, y: h.y + h.neck, z: pos.z } : h.end);
      const dx = neck.x - r.x;
      const dy = neck.y - r.y;
      const dz = neck.z - r.z;
      const len = Math.max(0.05, Math.hypot(dx, dy, dz));
      this.strung(m, len);
      // The cylinder hangs down -y from the knot: turn -y onto the way to the neck.
      m.quaternion.setFromUnitVectors(DOWN, new THREE.Vector3(dx / len, dy / len, dz / len));
      if (h.pulse < 0 || !near) return;
      const climb = 1 - h.pulse / this.pc.hanged.rope.pulse; // 1 at its neck, 0 at the knot
      m.material.emissiveIntensity = 0.5 * Math.sin(climb * Math.PI);
      bead.visible = true;
      bead.position.set(r.x + dx * climb, r.y + dy * climb, r.z + dz * climb);
    });
  }

  // A rope `len` metres long, its strands the same size however long it is.
  strung(m, len) {
    m.scale.set(1, len, 1);
    m.material.map.repeat.y = len / ROPE_TURN;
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

  // A new run: all four back on their ropes.
  reset() {
    this.dead.clear();
    this.swept = false;
    if (this.ready) this.hangThem();
  }

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem('Family plot: take me there (the Hanged in the dead tree)', () => {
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
      m.material.map.dispose();
      m.material.dispose();
    }
    this.nooseMat?.map.dispose();
    this.nooseMat?.dispose();
    this.ropeMap?.dispose();
    this.beadGeo?.dispose();
    this.beadMat?.dispose();
    this.ropeGeo?.dispose();
    this.ropeMat?.dispose();
    for (const m of [...(this.nooseMeshes ?? []), ...(this.debrisMeshes ?? []), ...(this.beadMeshes ?? [])]) m.removeFromParent();
    this.nooseGeo?.dispose();
    this.debrisGeo?.dispose();
    this.debrisMat?.dispose();
    this.model?.dispose();
    this.model?.group.removeFromParent();
  }
}
