// The worm people (Dec 26; Aaron: when the witch plants a sigil, "instead of zombies that come up, it's worms in people's clothing...
// they could collapse into a pile of worms, which wriggle underground"; docs/WORM_PEOPLE_PLAN.md). How they fight is a zombie's own
// (ai/Zombie.js), as he asked; EnemyManager.becomeWorm says which of the dead are one (z.worm). Drawn here: somebody's clothes, made
// ahead of time (tools/people/worms.py), with worms in them (wormBody.js), and no bones to speak of in how they go about.
//
// They come up as a heap of clothes that fills. Killed, it stops holding (Dec 27, Aaron: "it doesn't explode. It just
// collapses"): it sags, its head sinks into its collar, and it comes down where it stood, what was in it slipping out at the hem
// and the cuffs, to writhe in a heap and go to ground.
//
// At most config.wormPeople.drawn at once, the nearest. One there's no figure for (or before their files have come) has z.wormShown
// false, and ZombieRenderer draws it as one of the ordinary dead: there's never one that can't be seen.

import * as THREE from 'three';
import { buildPerson, hasPerson } from './people.js';
import { softTorch } from './torchSoft.js';
import { WORM_CLOTHES } from '../core/gameFiles.js';
import { BONES, buildWormBody, sagging, WormPile, wormBodyMaterial } from './wormBody.js';

const DOWN = new Set(['dying', 'corpse', 'burrow']);
const HOLDS = { skull: ['head', 0, 0.082, 0.004], throat: ['chest', 0, 0.115, -0.018], handR: ['wristR', 0, 0.03, 0], handL: ['wristL', 0, 0.03, 0], ankleR: ['ankleR', 0, 0.02, 0.01], ankleL: ['ankleL', 0, 0.02, 0.01] };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, v) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;

export class WormRenderer {
  constructor(look) {
    this.look = look; // config.wormPeople
    this.figures = [];
    this.time = 0;
  }

  // heightAt(x, z): the ground, for the pile to lie on.
  init(scene, heightAt = null) {
    this.scene = scene;
    this.heightAt = heightAt;
    this.bodies = null; // [near, far]: the worms, shared
    this.piles = [];
    this.nextPile = 0;
    this.near = [];
  }

  // The clothes are here (all of them: they come one after another).
  get ready() {
    this.come ||= WORM_CLOTHES.every(hasPerson);
    return this.come;
  }

  make() {
    if (!this.bodies) {
      this.bodies = [buildWormBody(), buildWormBody({ segs: 5, sides: 3 })];
      this.lots = WORM_CLOTHES.map((id, i) => {
        const body = buildPerson(id, { height: this.look.height });
        const cloth = new THREE.MeshLambertMaterial({ map: body.map, color: this.look.cloth[i] });
        cloth.onBeforeCompile = (shader) => softTorch(shader, { knee: 0.10, top: 0.33 });
        cloth.customProgramCacheKey = () => 'worm-clothes';
        return { body, cloth, worms: wormBodyMaterial(this.look, i * 17.3) };
      });
      if (this.thermal) this.setThermal(...this.thermal);
    }
    const { joints } = this.lots[0].body; // (the same bones in all three)
    const bones = {};
    for (const name of Object.keys(joints)) bones[name] = Object.assign(new THREE.Bone(), { name });
    for (const [name, { parent, p }] of Object.entries(joints)) {
      bones[name].position.copy(p);
      if (parent) bones[parent].add(bones[name]).children.at(-1).position.sub(joints[parent].p);
    }
    const k = this.look.height / 1.7;
    const holds = BONES.map((name) => {
      const [on, x, y, z] = HOLDS[name];
      const b = Object.assign(new THREE.Bone(), { name });
      b.position.set(x * k, y * k, z * k);
      bones[on].add(b);
      bones[name] = b;
      return b;
    });
    const root = new THREE.Group();
    root.name = 'worm person';
    root.add(bones.root);
    const list = Object.keys(joints).map((name) => bones[name]);
    const around = () => new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
    const clothes = new THREE.SkinnedMesh(this.lots[0].body.geometry, this.lots[0].cloth);
    clothes.bind(new THREE.Skeleton(list, this.lots[0].body.inverses), new THREE.Matrix4());
    clothes.castShadow = true;
    const worms = new THREE.SkinnedMesh(this.bodies[0], this.lots[0].worms);
    worms.bind(new THREE.Skeleton(holds, holds.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    for (const m of [clothes, worms]) {
      m.boundingSphere = around();
      root.add(m);
    }
    return { root, bones, clothes, worms, hipsY: joints.hips.p.y, headY: bones.head.position.y };
  }

  // zombies: the whole pool. eye: { x, z }, where it's seen from; reach: how far off they're drawn.
  update(zombies, dt, eye = { x: 0, z: 0 }, reach = Infinity) {
    this.time += dt;
    for (const p of this.piles) p.update(dt);
    const near = this.near;
    near.length = 0;
    for (const z of zombies) {
      if (!z.active || !z.worm) continue;
      z.wormShown = false;
      z.wormFar = Math.hypot(z.x - eye.x, z.z - eye.z);
      if (z.wormFar <= reach && z.tier !== 'abstract') near.push(z);
      if (DOWN.has(z.state)) this.spill(z, reach);
    }
    let used = 0;
    if (near.length && this.ready) {
      // Those on their feet first, the nearest first; then the clothes the others left.
      near.sort((a, b) => DOWN.has(a.state) - DOWN.has(b.state) || a.wormFar - b.wormFar);
      for (const lot of this.lots ?? []) lot.worms.userData.uniforms.uTime.value = lot.worms.userData.phase + this.time;
      for (const z of near) {
        if (used >= this.look.drawn) break;
        const one = (this.figures[used] ??= this.make());
        used++;
        this.dress(one, z);
        this.pose(one, z, dt);
        z.wormShown = true;
      }
    }
    for (let i = used; i < this.figures.length; i++) if (this.figures[i].root.parent) this.figures[i].root.removeFromParent();
    // (Clothes there's no figure left for just aren't there: not one of the ordinary dead lying where it popped.)
    if (this.ready) for (const z of near) if (DOWN.has(z.state)) z.wormShown = true;
  }

  // What was in it, coming out: once.
  spill(z, reach) {
    if (z.wormSpilt === z.life) return;
    z.wormSpilt = z.life;
    if (z.state === 'corpse' || z.wormFar > reach) return;
    let pile = this.piles.find((p) => p.age === Infinity);
    if (!pile && this.piles.length < this.look.piles) {
      pile = new WormPile(this.look);
      this.piles.push(pile);
      this.scene.add(pile.mesh);
    }
    pile ??= this.piles[(this.nextPile = (this.nextPile + 1) % this.piles.length)];
    const h = z.space ? null : this.heightAt;
    pile.scatter(z.x, z.y + (z.space ? 0 : this.look.pileLift), z.z, this.look.height * (1 - 0.7 * (z.sink ?? 0)), z.life, h ? (h(z.x + 0.5, z.z) - h(z.x - 0.5, z.z)) : 0, h ? (h(z.x, z.z + 0.5) - h(z.x, z.z - 0.5)) : 0);
  }

  dress(one, z) {
    one.lot = (z.lookSeed ?? 0) % this.lots.length;
    const lot = this.lots[one.lot];
    one.clothes.geometry = lot.body.geometry;
    one.clothes.material = lot.cloth;
    one.worms.material = lot.worms;
    one.worms.geometry = this.bodies[(z.wormFar ?? 0) > this.look.farMetres ? 1 : 0];
    if (!one.root.parent) this.scene.add(one.root);
  }

  // full: 0 clothes in a heap on the ground, 1 somebody stood in them.
  pose(one, z, dt) {
    const b = one.bones;
    const t = this.time + (z.life ?? 0) * 1.7;
    const down = DOWN.has(z.state);
    const rising = z.state === 'rise';
    const u = down ? (z.state === 'corpse' ? 1 : (z.state === 'burrow' ? z.sink * 2.5 : z.timer) / this.look.dropSeconds) : 0; // how far through it's coming down
    const slack = ease(0, 0.42, u) * (1 - ease(0.55, 1, u)); // its head and its arms go first
    const full = down ? 1 - sagging(u) : rising ? ease(0.75, 0.08, z.sink) : 1;
    const heap = 1 - full;
    // Up through the ground as a heap first; and at the last the heap goes under.
    const under = rising ? Math.max(0, z.sink - 0.75) * 1.4 : down ? (z.state === 'dying' ? 0 : z.sink * 0.34) : 0;
    one.root.position.set(z.x, z.y - under, z.z);
    one.root.rotation.y = z.facing;

    // How fast it's going, smoothed, to walk by.
    const went = Math.max(0, (z.walked ?? 0) - (z.wormWalked ?? z.walked ?? 0));
    z.wormWalked = z.walked ?? 0;
    z.wormPace = lerp(z.wormPace ?? 0, dt > 0 ? clamp01(went / dt / 0.9) : 0, 1 - Math.exp(-dt * 8));
    const pace = z.wormPace;
    const step = ((z.walked ?? 0) / 1.25) * Math.PI * 2;
    const s = Math.sin(step) * pace;
    const c = Math.cos(step);
    const set = (name, x, y = 0, zz = 0) => b[name].rotation.set(x, y, zz);
    const wave = (i, k) => Math.sin(t * 2.3 - i * 0.95) * k; // it goes up them from the hips, always

    // The swipe: drawn back over the shoulder, then across and down, the hand running out long at the end of the arm.
    let back = 0;
    let hit = 0;
    if (z.state === 'attack') {
      back = z.struck ? 0 : ease(0, z.attackWindup * 0.85, z.timer);
      hit = z.struck ? 1 - ease(0.12, 0.6, z.timer - z.attackWindup) : 0;
    }
    const reel = z.state === 'stagger' ? clamp01((z.timer ?? 0) / 0.35) : 0;

    const which = (z.lookSeed ?? 0) % 2 ? 1 : -1; // (which way it goes down)
    const fold = heap * (one.lot === 0 ? 0.45 : 1); // (the long coat's legs stay under its skirts)
    const drop = lerp(1, 0.13, heap);
    b.hips.position.y = one.hipsY * drop + 0.02 * heap - 0.018 * Math.abs(c) * pace * full;
    b.hips.scale.set(1 + 0.12 * heap, lerp(1, 0.30, heap), 1 + 0.18 * heap);
    set('hips', -0.10 * reel, 0.10 * s + 0.35 * heap * which, 0.05 * s + wave(0, 0.05) * full);
    set('spine', 0.10 + 0.05 * pace - 0.16 * back + 0.30 * hit - 0.34 * reel + 0.95 * heap, -0.25 * back + 0.35 * hit + 0.7 * heap * which, wave(1, 0.085) * full + 0.25 * heap * which);
    set('chest', 0.06 - 0.10 * back + 0.20 * hit - 0.25 * reel + 0.55 * heap, -0.30 * back + 0.35 * hit - 0.10 * s + 0.4 * heap * which, wave(2, 0.10) * full);
    set('neck', 0.08 - 0.30 * hit + 0.40 * reel + 0.45 * slack, 0, wave(3, 0.13) * full);
    set('head', -0.10 + 0.05 * Math.sin(t * 1.3), 0.12 * Math.sin(t * 0.9), wave(4, 0.14) * full + 0.25 * heap);
    b.head.position.y = one.headY + 0.05 * heap - 0.07 * slack;
    // Arms with no bones in them: hung forward a little, swinging late.
    const late = Math.sin(step - 0.9) * pace;
    set('shoulderR', lerp(-0.16 + 0.34 * late + wave(2, 0.07), which > 0 ? -1.5 : 0.7, heap) - 2.45 * back - 0.75 * hit - 0.9 * reel, 0, -0.07 - 0.35 * back - 0.75 * heap - 0.30 * reel);
    set('elbowR', -0.22 - 0.95 * back - 0.05 * hit + 0.12 * Math.sin(t * 2.1) * full - 1.1 * heap, 0, 0.45 * hit);
    set('shoulderL', lerp(-0.16 - 0.34 * late + wave(3, 0.07), which > 0 ? 0.7 : -1.5, heap) - 0.55 * back - 0.35 * hit - 0.9 * reel, 0, 0.07 + 0.75 * heap + 0.30 * reel);
    set('elbowL', -0.22 - 0.30 * back + 0.12 * Math.sin(t * 2.1 + 2) * full - 0.8 * heap, 0, 0);
    b.handR.scale.set(1, 1 + 1.7 * hit + 0.25 * back + 1.1 * slack, 1); // (killed, they run out of its sleeves)
    b.handL.scale.set(1, 1 + 0.4 * hit + 0.9 * slack, 1);
    set('hipR', -0.52 * s - 1.35 * fold, 0, -0.40 * fold);
    set('kneeR', Math.max(0, Math.cos(step)) * 0.70 * pace + 2.2 * fold, 0, 0);
    set('hipL', 0.52 * s - 0.95 * fold, 0, 0.30 * fold);
    set('kneeL', Math.max(0, -Math.cos(step)) * 0.70 * pace + 2.2 * fold, 0, 0);
    // Coming down, they're in it till it's nearly flat, less and less of them; coming up, they're the last to show.
    one.worms.visible = full > 0.25;
    if (rising || down) b.skull.scale.setScalar(ease(0.25, 1, full));
    else b.skull.scale.setScalar(1);
  }

  // Through the heat scope: the worms burn white, the clothes round them hardly (t: config.viewModel.thermal).
  setThermal(on, t) {
    this.thermal = [on, t];
    for (const lot of this.lots ?? []) {
      lot.worms.emissive.setScalar(on ? t.glow : 0);
      lot.cloth.emissive.setScalar(on ? t.glow * 0.25 : 0);
    }
  }

  dispose() {
    for (const one of this.figures) {
      one.root.removeFromParent();
      one.clothes.skeleton.dispose();
      one.worms.skeleton.dispose();
    }
    for (const g of this.bodies ?? []) g.dispose();
    for (const lot of this.lots ?? []) {
      lot.cloth.dispose();
      lot.worms.dispose();
    }
    for (const p of this.piles) p.dispose();
    this.figures = [];
    this.piles = [];
  }
}
