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
      this.ropeMeshes = this.hearts.map((r) => {
        const m = new THREE.Mesh(this.ropeGeo, this.ropeMat);
        m.position.set(r.x, r.y, r.z);
        scene.add(m);
        return m;
      });
      this.heartGeo = new THREE.SphereGeometry(this.pc.hanged.hearts.hitRadius, 12, 9);
      this.heartMeshes = this.hearts.map((r) => {
        const m = new THREE.Mesh(this.heartGeo, new THREE.MeshLambertMaterial({ color: k.heart, emissive: k.heartOpen, emissiveIntensity: 0 }));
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
    this.ready = true;
  }

  hangThem() {
    this.hanged?.hang(this.hearts, { x: this.plot.x, z: this.plot.z }, LOOKS, [...this.dead]);
  }

  update(dt, playing) {
    if (!this.ready || this.demo?.active) return;
    const p = this.player.position;
    const d = Math.hypot(p.x - this.plot.x, p.z - this.plot.z);
    const near = d < (this.drawDistance?.() ?? 400) + this.plot.radius;
    if (this.model) this.model.group.visible = near;
    for (const h of this.hanged.list) if (h.body) h.body.mesh.visible = near;
    // Nov 24 (Aaron: sweep the ground, the sigil, the moths and the Hanged): once, as he first comes near.
    if (playing && !this.swept && d < this.pc.sweepAt && this.hanged.list.some((h) => h.state === 'hang') && this.frame && this.cutscenes && !this.cutscenes.active) {
      this.swept = true;
      this.cutscenes.play('sweep.plot', { anchors: { familyPlot: frameAnchor(this.frame) } });
    }
    if (playing && d < 90) this.hanged.update(dt);
    this.placeRopes(near);
    this.placeHearts(near);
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
      } else {
        m.scale.set(1, 0.85, 1); // the frayed end it fell from, hanging
        m.quaternion.identity();
      }
    });
  }

  // The hearts: shut and dark, pulsing in time with their Hanged (faster as it's hurt); open, swollen and glowing;
  // dead, shrivelled and black.
  placeHearts(near) {
    if (!this.heartMeshes) return;
    const k = this.pc.look.colors;
    const H = this.pc.hanged.hearts;
    const t = performance.now() / 1000;
    this.heartMeshes.forEach((m, i) => {
      m.visible = near;
      const h = this.hanged.list.find((x) => x.i === i);
      const heart = h?.heart;
      if (!heart || !heart.alive) {
        m.scale.setScalar(0.55);
        m.material.color.setHex(k.heartDead);
        m.material.emissiveIntensity = 0;
        return;
      }
      const hurt = Math.min(1, h.wound / this.pc.hanged.woundAt);
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * H.pulse * (1 + hurt) + i)), 6);
      m.material.color.setHex(heart.open ? k.heartOpen : k.heart);
      m.material.emissiveIntensity = heart.open ? 0.6 + beat * 0.8 : beat * 0.35;
      m.scale.setScalar((heart.open ? 1.35 : 1) * (1 + beat * 0.12));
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
    for (const m of this.ropeMeshes ?? []) m.removeFromParent();
    this.ropeGeo?.dispose();
    this.ropeMat?.dispose();
    for (const m of [...(this.heartMeshes ?? []), ...(this.debrisMeshes ?? [])]) m.removeFromParent();
    for (const m of this.heartMeshes ?? []) m.material.dispose();
    this.heartGeo?.dispose();
    this.debrisGeo?.dispose();
    this.debrisMat?.dispose();
    this.model?.dispose();
    this.model?.group.removeFromParent();
  }
}
