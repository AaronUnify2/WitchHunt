// Hatchets to throw (Dec 25, Aaron: "add a hatchet to the game that can be thrown, which stealth kills enemy and doesn't
// alert them"). config.hatchets; data/hatchets.json says where they're found.
//
//  - Found about the map, one here and one there: hold X, and it's in his hand. He carries cfg.carry at most (3): with
//    that many he leaves it where it is.
//  - In his hands like the flare gun, in the RB / LB rotation next to the rifle, while he has any (config.weapons.hatchet).
//    LT draws it back and steadies the look; RT throws it where the crosshair is (combat/hatchetFlight.js). The last one
//    thrown, he's back to what he held before.
//  - "I think totally silent ... it's your ninja kill": any ordinary zombie that hasn't noticed him goes down to one,
//    from any side, and nobody near turns round; nor to one that misses. The limit is three. Whatever it's wearing or
//    holding (Dec 25: "police in the armor, military with the helmets, whatever"). It's how things stood as he threw that
//    counts, as the eye by the crosshair had it. One that has noticed him, or one of the big ones, takes it as it would
//    the shovel (and knows where it came from), and then a riot shield stops it.
//  - Thrown, it stays where it struck: in a trunk or a wall, in the ground, or by whoever it put down. He walks over it to
//    have it back. After cfg.life seconds it's lost for good ("once you throw it, if you lose it, it's gone").
//
// Saved: how many he carries (one lying about counts as carried), and which have been taken.
// Events: 'hatchet:found' { id }, 'hatchet:thrown', 'hatchet:back', 'stealth:takedown' { target, thrown }, 'weapon:hit'.

import * as THREE from 'three';
import data from '../data/hatchets.json';
import { throwTarget, throwAt, stepHatchet } from './hatchetFlight.js';
import { throwEye, unsuspecting } from './stealth.js';
import { rayBlockers, surfaceAlong, shieldStops, helmetPart, partMultiplier } from './hitscan.js';
import { HoldAction } from '../player/HoldAction.js';
import { hatchetPose } from '../render/hatchetModel.js';
import { HatchetRenderer } from '../render/HatchetRenderer.js';
import { DEBUG } from '../debug/DebugMenu.js';

export class Hatchets {
  constructor(cfg, bus, spots = data.spots) {
    this.cfg = cfg.hatchets;
    this.stealth = cfg.stealth;
    this.drain = cfg.station.hold.releaseDrain;
    this.bus = bus;
    this.data = spots;
  }

  // ctx: { combat, player, ground, colliders, place(spot) => { x, y (the floor), z, yaw } or null (not in this map),
  // floorAt(x, z), trunkRadius(tree, up), torch() => is Tom's lit }.
  init(scene, ctx) {
    Object.assign(this, ctx);
    this.weapons = this.combat.weapons;
    this.inventory = this.combat.inventory;
    this.inventory.hatchets ??= 0;
    this.weapons.throwHatchet = () => this.throwIt();
    this.combat.throwEye = (watching, dt) => this.eyeNow(watching, dt);
    this.eyeT = 0;
    this.hud = { prompt: '', progress: 0 };
    this.hold = new HoldAction(this.drain);
    this.hold.init();
    this.taken = new Set();
    this.out = []; // thrown: { state: 'flying' | 'lying', pos, quat, spin, age, y (the floor there), ...hatchetFlight's }
    this.spots = this.data.map((s) => this.stand(s)).filter(Boolean);
    this.before = null; // what he held before it (as combat/Flares.js)
    this.heldId = null;
    this.held = 0;
    this.blockers = [];
    this.world = { targets: [], stop: (o, d, len) => this.stop(o, d, len) };
    this.eye = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.point = new THREE.Vector3();
    this.weapon = { id: 'hatchet', stagger: this.cfg.stagger, knockback: this.cfg.knockback };
    this.renderer = scene ? new HatchetRenderer(this.cfg) : null;
    this.renderer?.init(scene, this.spots.length + this.cfg.most);
  }

  // One of data/hatchets.json's, where it is in this map.
  stand(s) {
    const at = this.place(s);
    if (!at) return null;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    hatchetPose(s.pose, new THREE.Vector3(at.x, at.y + s.y, at.z), at.yaw, pos, quat);
    return { id: s.id, x: at.x, y: at.y, z: at.z, pos, quat };
  }

  get count() {
    return this.inventory.hatchets;
  }

  set count(n) {
    this.inventory.hatchets = Math.max(0, Math.min(this.cfg.carry, n));
  }

  get full() {
    return this.count >= this.cfg.carry;
  }

  // free: his hands are free and nothing else has a prompt up.
  update(dt, input, playing, free) {
    this.updateSlot(dt);
    this.hud.prompt = '';
    this.hud.progress = 0;
    if (playing) {
      for (const h of [...this.out]) (h.state === 'flying' ? this.fly(h, dt) : this.lie(h, dt));
      this.updateFinds(dt, input, free && this.combat.alive);
    }
    this.renderer?.update(dt, this.shown(), this.player.camera, Boolean(this.torch?.()));
  }

  // In the rotation while he has one (and until the last throw's settled).
  updateSlot(dt) {
    const w = this.weapons;
    const inHand = w.id === 'hatchet';
    this.held = w.id === this.heldId ? this.held + dt : 0;
    this.heldId = w.id;
    if (!inHand && this.held > 0.8) this.before = w.id; // (what he really held: not what he passed on the way)
    const settling = inHand && w.shotTime < this.cfg.settle;
    if (inHand && this.count <= 0 && !settling && this.before && w.order.includes(this.before)) w.selectId(this.before);
    w.setSlot('hatchet', this.count > 0 || settling);
    w.moreHatchets = this.count > 0; // (there's one to bring up: player/ViewModel.js)
  }

  // ---- finding them --------------------------------------------------------------------------

  updateFinds(dt, input, free) {
    const p = this.player.position;
    let best = null;
    if (free && !this.full && !this.player.riding) {
      let near = this.cfg.reach;
      for (const s of this.spots) {
        if (this.taken.has(s.id) || Math.abs(s.y - p.y) > 2) continue;
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < near) {
          near = d;
          best = s;
        }
      }
    }
    if (this.hold.update(dt, best?.id ?? null, Boolean(best) && input.isDown('interact'), this.cfg.takeSeconds)) this.find(best);
    else if (best) {
      this.hud.prompt = this.hold.active ? '…' : `Hold ${input.activeDevice === 'gamepad' ? 'X' : 'E'}: take the hatchet`;
      this.hud.progress = this.hold.progress;
    }
  }

  // Into his hand, as any weapon he finds is (Combat.giveWeapon).
  find(s) {
    this.taken.add(s.id);
    this.count += 1;
    this.combat.sfx?.play('pickup');
    this.weapons.setSlot('hatchet', true);
    this.weapons.selectId('hatchet');
    this.bus.emit('hatchet:found', { id: s.id });
  }

  // ---- throwing them -------------------------------------------------------------------------

  // Who a throw would go to now: throwTarget's answer.
  aim() {
    const w = this.weapons;
    this.player.camera.getWorldPosition(this.eye);
    this.player.camera.getWorldDirection(this.fwd);
    w.eye.copy(this.eye); // (clearWay and solidAlong look from it)
    return throwTarget(this.eye, this.fwd, w.targets(), this.cfg, (x, y, z, reach) => w.clearWay(x, y, z, reach));
  }

  // The eye by the crosshair (combat/stealth.js throwEye), looked at a few times a second; undefined: no hatchet in his hand.
  eyeNow(watching, dt = 0) {
    if (this.weapons.id !== 'hatchet' || this.count <= 0) {
      this.eyeT = 0;
      return undefined;
    }
    this.eyeT -= dt;
    if (this.eyeT <= 0) {
      this.eyeT = this.cfg.eyeEvery;
      this.eyeOn = this.aim()?.target ?? null;
    }
    return throwEye(this.eyeOn, this.stealth, watching);
  }

  // The trigger pulled: did one go?
  throwIt() {
    if (this.count <= 0) return false;
    const c = this.cfg;
    const w = this.weapons;
    const aimed = this.aim();
    const { eye, fwd } = this;
    this.right.crossVectors(fwd, this.player.camera.up).normalize();
    const from = { x: eye.x + this.right.x * c.hand.right, y: eye.y - c.hand.down, z: eye.z + this.right.z * c.hand.right };
    let goal;
    if (aimed) goal = { x: aimed.target.x, y: (aimed.target.y ?? 0) + aimed.up, z: aimed.target.z };
    else {
      const d = Math.max(1.5, w.solidAlong(fwd, c.range) + 0.2);
      goal = { x: eye.x + fwd.x * d, y: eye.y + fwd.y * d, z: eye.z + fwd.z * d };
    }
    const h = throwAt(from, goal, c);
    if (aimed) {
      h.target = aimed.target;
      h.up = aimed.up;
      if (unsuspecting(aimed.target, this.stealth)) h.sure = aimed.target; // it's as good as down
    }
    Object.assign(h, { state: 'flying', eye: { x: eye.x, y: eye.y, z: eye.z }, space: this.player.space ?? null, pos: new THREE.Vector3(h.x, h.y, h.z), quat: new THREE.Quaternion(), spin: 0 });
    while (this.out.length >= c.most) this.out.shift(); // the oldest's lost
    this.out.push(h);
    this.count -= 1;
    this.combat.sfx?.play('hatchetThrow');
    this.bus.emit('hatchet:thrown');
    return true;
  }

  // How far from o along d before something solid, up to len.
  stop(o, d, len) {
    const inRoom = this.flyingIn ? this.weapons.spaceRays.get(this.flyingIn) : null;
    if (inRoom) return inRoom(o, d, len);
    this.colliders.query(o.x + (d.x * len) / 2, o.z + (d.z * len) / 2, len / 2 + 1, this.blockers);
    return rayBlockers(o, d, this.blockers, len, this.ground);
  }

  fly(h, dt) {
    this.flyingIn = h.space;
    this.world.targets = this.weapons.targets();
    // Short steps, so nothing thin's jumped.
    const n = Math.max(1, Math.ceil(dt / 0.02));
    let hit = null;
    for (let i = 0; i < n && !hit; i++) hit = stepHatchet(h, dt / n, this.cfg, this.world);
    h.spin += dt * this.cfg.spin * Math.PI * 2;
    if (!hit) {
      h.pos.set(h.x, h.y, h.z);
      h.quat.setFromEuler(new THREE.Euler(-h.spin, Math.atan2(-h.vx, -h.vz), 0, 'YXZ'));
      return;
    }
    const yaw = Math.atan2(hit.dir.x, hit.dir.z);
    if (hit.kind === 'target') this.strike(h, hit, yaw);
    else if (hit.kind === 'solid') this.bite(h, hit, yaw);
    else this.drop(h, hit.x, hit.z, yaw);
  }

  // Into one of them.
  strike(h, hit, yaw) {
    const t = hit.target;
    const quiet = !t.takeHit && (h.sure === t || unsuspecting(t, this.stealth));
    const stopped = !quiet && shieldStops(t, hit, h.eye);
    let part = stopped ? 'shield' : helmetPart(t, hit.part, this.weapon);
    let killed;
    if (quiet) {
      part = 'weak';
      t.silenced = true;
      killed = this.weapons.applyHit(t, t.health, part, this.weapon, hit, { x: h.eye.x, z: h.eye.z }); // (no height to it: a shield's no help)
      this.bus.emit('stealth:takedown', { target: t, witch: false, thrown: true });
    } else killed = this.weapons.applyHit(t, stopped ? 0 : this.cfg.damage * (part === 'weak' ? partMultiplier(t, part, 1) : 1), part, this.weapon, hit, h.eye);
    if (!t.shrugs) this.bus.emit('weapon:hit', { killed, part, melee: false });
    if (!stopped) this.combat.sfx?.play('hatchetChop', hit);
    // Down beside it, on the side it came from.
    const back = (t.hitRadius ?? 0.4) + 0.25;
    this.drop(h, (t.x ?? hit.x) - hit.dir.x * back, (t.z ?? hit.z) - hit.dir.z * back, yaw, t.space || h.space ? t.y ?? hit.y : null, false);
  }

  // How far the bark of the tree it hit is from where the shot-stopping cylinder round it was met (they're all one
  // size; the trunks aren't, and they narrow).
  toBark(hit, high) {
    let tree = null;
    let off = 0.12;
    for (const b of this.blockers) {
      if (b.tree === undefined || b.r === undefined) continue;
      const d = Math.abs(Math.hypot(b.x - hit.x, b.z - hit.z) - b.r);
      if (d < off) {
        off = d;
        tree = b;
      }
    }
    return tree && this.trunkRadius ? tree.r - this.trunkRadius(tree.tree, high) : 0;
  }

  // Into something solid: it stays in wood; off stone and steel it falls.
  bite(h, hit, yaw) {
    const upright = hit.dir.y > -0.75;
    const floor = h.space ? this.player.position.y : this.floorAt(hit.x, hit.z);
    const what = h.space ? null : surfaceAlong({ x: hit.x - hit.dir.x * 0.3, y: hit.y - hit.dir.y * 0.3, z: hit.z - hit.dir.z * 0.3 }, hit.dir, this.blockers, 0.6);
    const high = hit.y - floor;
    if (h.space ? high > 0.25 && upright && high < this.cfg.arm : what === 'wood' && high < this.cfg.arm) {
      const bark = h.space ? 0 : this.toBark(hit, high);
      hatchetPose('wall', this.point.set(hit.x + Math.sin(yaw) * bark, hit.y, hit.z + Math.cos(yaw) * bark), yaw, h.pos, h.quat, ((h.spin * 7) % 1) * 0.3 - 0.15);
      this.rest(h, hit.x - hit.dir.x * 0.3, hit.z - hit.dir.z * 0.3, floor);
      this.combat.sfx?.play('hatchetIn', hit);
      return;
    }
    if (what === 'stone' || what === 'metal') this.combat.sfx?.play('shovelClank', hit, { surface: what });
    const back = what ? 0.35 : 0;
    this.drop(h, hit.x - hit.dir.x * back, hit.z - hit.dir.z * back, yaw, h.space ? floor : null, !what || what === 'wood');
  }

  // Into the ground at (x, z).
  drop(h, x, z, yaw, floor = null, sound = true) {
    const y = floor ?? this.floorAt(x, z);
    hatchetPose('stuck', this.point.set(x, y, z), yaw, h.pos, h.quat, ((h.spin * 5) % 1) * 0.4 - 0.2);
    this.rest(h, x, z, y);
    if (sound) this.combat.sfx?.play('hatchetDown', { x, z });
  }

  rest(h, x, z, y) {
    h.state = 'lying';
    h.age = 0;
    h.target = null;
    h.x = x;
    h.y = y;
    h.z = z;
  }

  // Lying there: his again if he walks over it; gone for good in the end (not from under his nose).
  lie(h, dt) {
    h.age += dt;
    const p = this.player.position;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (this.combat.alive && !this.player.riding && !this.full && d < this.cfg.pickup && Math.abs(h.y - p.y) < 2.2) {
      this.out.splice(this.out.indexOf(h), 1);
      this.count += 1;
      this.combat.sfx?.play('pickup');
      this.combat.hud?.pickup?.('+ hatchet');
      this.bus.emit('hatchet:back');
    } else if (h.age > this.cfg.life && d > this.cfg.keepNear) this.out.splice(this.out.indexOf(h), 1);
  }

  // What's drawn: the ones to be found, and the ones thrown.
  shown() {
    const list = (this.drawn ??= []);
    list.length = 0;
    for (const s of this.spots) if (!this.taken.has(s.id)) list.push(s);
    for (const h of this.out) list.push(h);
    return list;
  }

  // ---- saving, debug -------------------------------------------------------------------------

  saveState() {
    return { carried: Math.min(this.cfg.carry, this.count + this.out.length), taken: [...this.taken] };
  }

  loadState(d) {
    this.out = [];
    this.count = d?.carried ?? 0;
    this.taken = new Set(d?.taken ?? []);
  }

  reset() {
    this.loadState(null);
  }

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.player);
    cat.addItem(() => `Hatchets: carry ${this.cfg.carry} (${this.count} now), and put the found ones back`, () => {
      this.count = this.cfg.carry;
      this.taken.clear();
      return 'Three hatchets: RB / LB, next to the rifle';
    });
  }

  overlayLine() {
    return `hatchets ${this.count}/${this.cfg.carry}, out ${this.out.map((h) => (h.state === 'flying' ? 'flying' : `${Math.ceil(this.cfg.life - h.age)}s`)).join(' ') || '-'}, found ${this.taken.size}/${this.spots.length}`;
  }

  dispose() {
    this.renderer?.dispose();
  }
}
