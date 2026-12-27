// The ute at the outpost (Dec 27, Aaron: "could you put the ute with the turret in the outpost area as something the
// player can find and interact with there?"; docs/PART_ONE_MACHINES_PLAN.md, his picks all A). Somebody's farm ute, in
// the compound where the soldiers were working on it (data/outpost.json `ute`; what's round it: tools/rooms/utework.py).
//
//  1. It's there from the start, seen from the tower. It can't be got into till the outpost's clear (outpostCleared).
//  2. He gets in: it turns over and dies, turns over, catches, dies; turns over, and goes. Every one of the dead for
//     half a mile hears that: they're heard, all round. He's up at the gun (he can get down again; it's his choice).
//  3. One last wave, out of the trees on three sides and by the road (config.outpostUte.rushes).
//  4. They're down: it's his (flag outpostUte) till Part Two, left where he leaves it. Near the plane its engine dies
//     (world/DyingEngines.js).
//
// Nothing's written or said: the starter, the dead, the gun. A death before 4 puts it back, unstarted. `lent`: from
// planeDone it's the Car Armory's (encounters/UteChase.js).
//
// Off in Demo mode. Events: 'outpostUte:started', 'outpostUte:done'.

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
    this.state = 'away'; // 'away' (not started) | 'starting' | 'wave' | 'done'
    this.sent = [];
  }

  // ctx: { frame (the outpost's clearing), ute, player, enemies, progress, demo, sfx, scene, ground, colliders }.
  init(ctx) {
    Object.assign(this, ctx);
    if (this.frame) {
      const at = frameToWorld(this.frame, this.data.x, this.data.z);
      this.stand = { x: at.x, z: at.z, heading: frameYaw(this.frame, this.data.yaw) + Math.PI };
      this.setOut();
    }
    this.bus.on('ute:mounted', () => this.onMounted());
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

  // It's under way: the outpost's own beats wait.
  get busy() {
    return this.state === 'starting' || this.state === 'wave';
  }

  // As the flags say (a new run, a load, a respawn).
  reset() {
    this.sent.length = 0;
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
    if (!playing) return;
    if (this.state === 'starting') this.start(dt);
    else this.wave(dt);
  }

  onMounted() {
    if (!this.lent || this.state !== 'away' || this.demo?.active) return;
    this.state = 'starting';
    this.t = 0;
    this.step = 0;
  }

  // The starter: what happens when (config.outpostUte.start: [seconds, what, how long]).
  start(dt) {
    const u = this.ute;
    if (!u.riding) {
      // (He's got out again before it went.)
      this.state = 'away';
      u.engineOff = true;
      return;
    }
    this.t += dt;
    const steps = this.oc.start;
    while (this.step < steps.length && this.t >= steps[this.step][0]) {
      const [, what, seconds] = steps[this.step++];
      if (what === 'miss') this.sfx?.play('engineMiss', u);
      else if (what === 'crank') {
        this.sfx?.play('uteCrank', u, { seconds });
        this.player.shake?.(0.12);
      } else if (what === 'cough') this.run(false);
      else if (what === 'catch') this.run(true);
      else if (what === 'heard') this.heard();
      else if (what === 'gun') this.toGun();
    }
  }

  run(on) {
    const u = this.ute;
    u.engineOff = !on;
    this.player.shake?.(on ? 0.35 : 0.25);
    this.sfx?.play(on ? 'dozerStart' : 'engineDies', u);
  }

  // All round him, near and a long way off.
  heard() {
    const { count, near, far, over } = this.oc.heard;
    for (let i = 0; i < count; i++) {
      const a = (i * 2.4) % (Math.PI * 2);
      const d = near + ((far - near) * ((i * 3) % count)) / count;
      setTimeout(() => this.busy && this.sfx?.play('groan', { x: this.ute.x + Math.sin(a) * d, z: this.ute.z + Math.cos(a) * d, range: far * 1.6 }), (i / count) * over * 1000);
    }
    this.enemies?.alert?.(this.ute.x, this.ute.z, this.oc.alert);
  }

  toGun() {
    const u = this.ute;
    if (u.seat === 'cab' && !u.climb) u.swapSeat();
    this.state = 'wave';
    this.t = 0;
    this.step = 0;
    this.bus.emit('outpostUte:started');
  }

  wave(dt) {
    this.t += dt;
    const { rushes, speed, mix, spread, leaves, gaveUp } = this.oc;
    const u = this.ute;
    const off = Math.hypot(u.x - this.stand.x, u.z - this.stand.z) > leaves; // (he's driven off through them)
    this.sent = this.sent.filter((z) => z.alive);
    while (!off && this.step < rushes.length) {
      const r = rushes[this.step];
      // The next lot comes when it's due, or once there are few enough of the last.
      if (this.t < r.at && !(this.step > 0 && this.sent.length <= r.left && this.t > rushes[this.step - 1].at + 2)) break;
      this.t = Math.max(this.t, r.at);
      this.step++;
      for (let i = 0; i < r.count; i++) {
        const [x, z] = r.from[i % r.from.length];
        const a = i * 2.4;
        const w = frameToWorld(this.frame, x + Math.sin(a) * spread * (i / r.count), z + Math.cos(a) * spread * (i / r.count));
        const zb = this.enemies.spawnZombie(w.x, w.z, { mode: 'chase', variant: mix[(i * 7 + this.step) % mix.length], speedRange: speed, facing: Math.atan2(u.x - w.x, u.z - w.z) });
        if (!zb) break;
        this.enemies.brain?.chase?.(zb, u.x, u.z, 60);
        this.sent.push(zb);
      }
    }
    const allSent = this.step >= rushes.length;
    if ((allSent && !this.sent.length) || off || (allSent && this.t > rushes.at(-1).at + gaveUp)) this.finish();
  }

  finish() {
    this.state = 'done';
    this.sent = [];
    this.progress?.setFlag('outpostUte');
    this.bus.emit('outpostUte:done');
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
