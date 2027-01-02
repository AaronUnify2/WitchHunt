// The ute at the outpost (Dec 27, Aaron: "could you put the ute with the turret in the outpost area as something the
// player can find and interact with there?"; docs/PART_ONE_MACHINES_PLAN.md, his picks all A). Somebody's farm ute, in
// the compound where the soldiers were working on it (data/outpost.json `ute`; what's round it: tools/rooms/utework.py).
//
//  1. It's there from the start, seen from the tower. It can't be got into till the outpost's clear (outpostCleared).
//  2. He gets in, behind the wheel: it turns over and goes, and it's his (flag outpostUte) till Part Two, left where he
//     leaves it. By the plane its engine dies (world/DyingEngines.js).
//
// Jan 2 (Aaron: "let's just let the player play with the Ute"): it used to fail to start twice, then put him on the gun
// for one last wave. He takes the gun when he likes (Y, or climb up on the tray), before it's started too.
//
// Nothing's written or said. A death before it's started puts it back. `lent`: from planeDone it's the Car Armory's
// (encounters/UteChase.js).
//
// Off in Demo mode. Events: 'outpostUte:started'.

import outpostData from '../data/outpost.json';
import { frameToWorld, frameYaw } from '../world/clearingFrame.js';
import { buildRoom, whenRoom } from '../render/rooms.js';
import { DEBUG } from '../debug/DebugMenu.js';

// What's solid of what's round it: x, z (the ute's own frame: right, back) and how wide.
const SOLID = [[-3.35, 0.35, 0.42], [-3.05, -1.75, 0.34], [-2.5, -1.65, 0.3], [-3.9, 2.45, 0.42], [-3.1, 2.45, 0.42], [-0.95, 3.4, 0.28]];

export class OutpostUte {
  constructor(cfg, bus, data = outpostData) {
    this.cfg = cfg;
    this.oc = cfg.outpostUte;
    this.bus = bus;
    this.data = data.ute;
    this.state = 'away'; // 'away' (not started) | 'starting' | 'done'
  }

  // ctx: { frame (the outpost's clearing), ute, player, progress, demo, sfx, scene, ground, colliders }.
  init(ctx) {
    Object.assign(this, ctx);
    if (this.frame) {
      const at = frameToWorld(this.frame, this.data.x, this.data.z);
      this.stand = { x: at.x, z: at.z, heading: frameYaw(this.frame, this.data.yaw) + Math.PI };
      this.setOut();
    }
    this.bus.on('ute:mounted', (e) => this.onSeat(e));
    this.bus.on('ute:seat', (e) => this.onSeat(e));
    this.bus.on('player:respawned', () => this.reset());
    this.reset();
  }

  // What the soldiers had round it.
  setOut() {
    const s = this.stand;
    const cos = Math.cos(s.heading);
    const sin = Math.sin(s.heading);
    const y = this.ground?.heightAt(s.x, s.z) ?? 0;
    for (const [x, z, r] of SOLID) this.colliders?.insert({ x: s.x + cos * x + sin * z, z: s.z - sin * x + cos * z, r, top: y + 1 });
    if (this.scene) {
      whenRoom('utework', () => {
        this.work = buildRoom('utework');
        if (!this.work) return;
        this.work.group.position.set(s.x, y, s.z);
        this.work.group.rotation.y = s.heading;
        this.scene.add(this.work.group);
      });
    }
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  get lent() {
    return Boolean(this.stand && this.ute) && !this.has('planeDone');
  }

  // As the flags say (a new run, a load, a respawn).
  reset() {
    this.t = 0;
    this.state = this.has('outpostUte') ? 'done' : 'away';
    const u = this.ute;
    if (!this.lent) {
      if (u) u.engineOff = false;
      return;
    }
    if (u.riding) return;
    if (this.state === 'done') {
      u.engineOff = false;
      u.locked = false;
      const at = this.last ?? this.stand;
      if (u.stored) u.place(at.x, at.z, at.heading);
      return;
    }
    u.engineOff = true;
    u.locked = !this.has('outpostCleared');
    u.place(this.stand.x, this.stand.z, this.stand.heading);
  }

  update(dt, playing) {
    if (!this.stand || this.demo?.active) return;
    const u = this.ute;
    if (!this.lent) {
      u.engineOff = false; // (Part Four's runs)
      return;
    }
    if (this.state === 'done') {
      if (!u.stored) this.last = { x: u.x, z: u.z, heading: u.heading };
      return;
    }
    if (u.stored) return this.reset();
    if (this.state === 'away') {
      u.locked = !this.has('outpostCleared');
      return;
    }
    if (playing) this.start(dt);
  }

  // Behind the wheel for the first time: he turns the key.
  onSeat({ seat } = {}) {
    if (seat !== 'cab' || !this.lent || this.state !== 'away' || this.demo?.active) return;
    this.state = 'starting';
    this.t = 0;
    this.sfx?.play('uteCrank', this.ute, { seconds: this.oc.crank });
  }

  start(dt) {
    const u = this.ute;
    if (!u.riding) {
      this.state = 'away'; // (he's got out again before it went)
      return;
    }
    this.t += dt;
    if (this.t < this.oc.crank) return;
    u.engineOff = false;
    this.player.shake?.(0.15);
    this.sfx?.play('dozerStart', u);
    this.state = 'done';
    this.progress?.setFlag('outpostUte');
    this.bus.emit('outpostUte:started');
  }

  addDebugItems(menu) {
    menu.category(DEBUG.story).addItem(() => `The outpost's ute: ${this.state} (select: not started, take me to it)`, () => {
      this.progress.setFlag('outpostCleared');
      this.progress.setFlag('outpostUte', false);
      if (this.ute.riding) this.ute.leave();
      this.reset();
      const s = this.stand;
      this.player.teleport(s.x + Math.cos(s.heading) * 2, s.z - Math.sin(s.heading) * 2, s.heading + Math.PI / 2);
    });
  }

  dispose() {
    this.work?.dispose();
  }
}
