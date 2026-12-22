// The mega night (Part Two's end; docs/PART_TWO_PLAN.md; Aaron: "Move it before the cave... essentially way more
// difficult than it has been"; "complex new types of zombies and combinations").
//
//  1. Tom fits the ship's core (base/Station.js fitShipCore; it's saved first, with the core still in his hands).
//     The wire lights the whole valley, and the light finds the witch at the trees: she turns, and her arms go up
//     (cutscene mega.lit). Night.
//  2. Eight waves (config.megaNight.waves), each new kind on its own before they come together: ordinary dead; riot
//     dead at the gate; throwers at the treeline; a Hollow on the side he isn't; a breath; then all of it mixed; last,
//     the Pile through the fence with no charges in it (ai/SiegePile.js). The next comes when few of the last are
//     left, or it's been long enough.
//  3. The station can fall: a retry goes back to the core in his hands, at dusk.
//  4. The Pile down, and the last of its bodies: dawn (megaNightDone), Ellen's ask. Part Two ends.
//
// He comes down from the ship at dusk, and dusk waits for him to fit the core (a while). The night waits too: no dawn
// till it's done, and nothing saves in the middle of it (holdsSaves). A run picked up in it starts it again from the
// first wave. Off in Demo mode.
//
// The kinds themselves: ai/SiegeDead.js (riot, thrower, hollow), ai/Screamers.js.
//
// Saved through story flags: megaNightStarted, megaNightDone.
// Events: 'mega:started', 'mega:wave' { index, count }, 'mega:done'.

import { DEBUG } from '../debug/DebugMenu.js';

export const MEGA_FLAGS = ['megaNightStarted', 'megaNightDone'];

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- the pure parts (tested) ----------------------------------------------------------------

// Everything one wave sends, counted (not what a Screamer calls or the Pile sheds).
export function waveCount(w) {
  return (w.dead ?? 0) + (w.riot ?? 0) + (w.throwers ?? 0) + (w.hollows ?? 0) + (w.screamers ?? 0);
}

export function megaTotal(waves) {
  return waves.reduce((n, w) => n + waveCount(w), 0);
}

// Is it time for the next wave: few enough of what's been sent are left (after `least` seconds), or it's been long
// enough. breath: seconds more he's given first, once they're down.
export function nextWave({ t, left, m }) {
  return (t >= m.least && left <= m.nextLeft) || t >= m.most;
}

// The night's over: every wave sent, the Pile and what stood up out of it down, and few enough left near home.
export function megaOver({ sent, waves, pile, left, endLeft }) {
  return sent >= waves && !pile && left <= endLeft;
}

// The bearing (radians round home's centre) `where` means. ctx: { gate, tom (his bearing), rng }.
export function bearingOf(where, { gate, tom, rng }) {
  if (where === 'gate') return gate;
  if (where === 'far') return tom + Math.PI + (rng() - 0.5) * 0.9; // the side he isn't
  if (where === 'left') return tom + Math.PI / 2 + (rng() - 0.5) * 0.4;
  if (where === 'right') return tom - Math.PI / 2 + (rng() - 0.5) * 0.4;
  return rng() * TAU;
}

export class MegaNight {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.mc = cfg.megaNight;
    this.bus = bus;
  }

  // ctx: { player, station, enemies, world, combat, clock, cutscenes, dialogue, subtitles, progress, demo, sfx,
  // sky, screamers, siegeDead, siegePile, skipToNight(), skipToDawn(), rng() }.
  init(ctx) {
    Object.assign(this, ctx);
    this.rng ??= Math.random;
    this.bus.on('station:shipCore', () => this.coreFitted());
    this.bus.on('mega:nightfall', () => this.nightfall());
    this.bus.on('mega:pulse', () => {
      this.station?.renderer?.pulseWire?.();
      this.glow = 1;
    });
    // (Wyatt sees the fence go, wherever it is.)
    this.bus.on('siege:panel', () => this.state === 'night' && !this.told && this.dialogue?.play((this.told = 'mega.hollow.wyatt')));
    this.bus.on('player:respawned', () => this.reset());
    this.cutscenes?.namedAnchors?.set('megaWitch', () => this.herSpot());
    this.reset();
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  reset() {
    this.state = this.has('megaNightDone') ? 'done' : 'idle';
    this.sent = 0;
    this.t = 0;
    this.breath = 0;
    this.held = 0;
    this.wait = 0;
    this.kin = []; // what's been sent
    this.told = null;
    if (this.station) this.station.zapScale = 1;
    this.siegeDead?.clear?.();
    this.siegePile?.stop?.();
    if (!this.has('megaNightDone')) this.progress?.setFlag('megaNightStarted', false);
  }

  get waves() {
    return this.mc.waves;
  }

  // Nothing saves in the middle of it: the retry is dusk, with the core in his hands.
  get holdsSaves() {
    return this.state === 'night' || this.state === 'lit';
  }

  // The wire's light over the valley (render/Sky.js `valley`): it flares as the core goes in, and all that night there's
  // as much of it as there's charge left. Each frame, cutscenes included.
  light(dt) {
    if (!this.sky) return;
    const v = this.mc.valley;
    const st = this.station?.state;
    const L = this.station?.layout;
    const p = this.player.position;
    const near = L && Math.hypot(p.x - L.centre.x, p.z - L.centre.z) < v.within;
    const rest = this.state === 'lit' ? v.scene : this.state === 'night' && near ? (v.night * (st?.charge ?? 0)) / (st?.capacity || 1) : 0;
    const now = this.glow ?? 0;
    this.glow = now > rest ? Math.max(rest, now - dt * v.fade) : Math.min(rest, now + dt * v.fade);
    this.sky.valley = this.glow > 0.004 ? Object.assign((this.valley ??= { ...v }), { k: this.glow }) : null;
  }

  // ---- each frame ---------------------------------------------------------------------------

  update(dt, playing) {
    if (this.demo?.active || !playing || !this.station) return;
    if (this.state === 'idle') {
      // Down from the ship, the core with him: dusk waits.
      if (this.has('quadReturned') && !this.has('shipCoreFitted') && this.held < this.mc.duskHold && this.holdPhase('dusk', 2)) this.held += dt;
      // A run picked up in the night: from the top, without the scene.
      if (this.has('shipCoreFitted') && !this.cutscenes?.active) {
        this.wait += dt;
        if (this.wait > this.mc.pickUpAfter) this.start();
      }
      return;
    }
    if (this.state === 'night') this.updateNight(dt);
  }

  holdPhase(phase, margin) {
    const c = this.clock;
    if (c?.phase !== phase) return false;
    const at = c.currentPhase.seconds - margin;
    if (c.phaseElapsed <= at) return false;
    c.phaseElapsed = at;
    return true;
  }

  // 1: the core's in. The valley lights up, and she sees it.
  coreFitted() {
    if (this.state !== 'idle' || this.demo?.active) return;
    this.state = 'lit';
    if (!this.cutscenes?.play('mega.lit', { onDone: () => this.start() })) this.start();
  }

  // Partway through the scene, behind its cut: it's night.
  nightfall() {
    if (this.state === 'lit' && this.clock?.phase !== 'night') this.skipToNight?.();
  }

  // Where she's standing for it: out at the trees, past the fence, facing home.
  herSpot() {
    const L = this.station.layout;
    const a = this.gateBearing() + this.mc.her.off;
    const r = L.radius + this.mc.her.out;
    return { x: L.centre.x + Math.sin(a) * r, z: L.centre.z + Math.cos(a) * r, yaw: a };
  }

  gateBearing() {
    const L = this.station.layout;
    const g = L.gate?.mid ?? { x: L.centre.x, z: L.centre.z + 1 };
    return Math.atan2(g.x - L.centre.x, g.z - L.centre.z);
  }

  start() {
    if (this.state === 'night' || this.state === 'done') return;
    this.state = 'night';
    this.t = this.mc.first === undefined ? 0 : -this.mc.first;
    this.sent = 0;
    this.breath = 0;
    this.kin = [];
    this.set('megaNightStarted');
    if (this.clock?.phase !== 'night') this.skipToNight?.();
    if (this.station) this.station.zapScale = this.mc.zapCost;
    this.bus.emit('mega:started');
  }

  // Of the dead near home, how many are left (whoever sent them).
  left() {
    const L = this.station.layout;
    const near = this.mc.nearHome;
    let n = 0;
    for (const z of this.enemies.living) if (Math.hypot(z.x - L.centre.x, z.z - L.centre.z) < near) n++;
    return n;
  }

  updateNight(dt) {
    const m = this.mc;
    this.t += dt;
    this.holdPhase('night', m.holdBeforeDawn);
    if (this.sent === 0) {
      if (this.t >= 0) this.sendWave();
      return;
    }
    const left = this.left();
    if (this.sent < this.waves.length) {
      if (this.breath > 0) {
        this.breath -= dt;
        if (this.breath <= 0) this.sendWave();
        return;
      }
      if (!nextWave({ t: this.t, left, m })) return;
      const w = this.waves[this.sent - 1];
      if (w.breath) {
        this.breath = w.breath;
        return;
      }
      this.sendWave();
      return;
    }
    const pile = Boolean(this.siegePile?.alive || this.siegePile?.lastStanding);
    if (!pile && this.t >= m.last && left > m.endLeft) this.strays();
    if (this.t >= m.least && megaOver({ sent: this.sent, waves: this.waves.length, pile, left, endLeft: m.endLeft })) this.finish();
  }

  // The Pile's down and it's been a long time: any that are stuck out there come straight in.
  strays() {
    const L = this.station.layout;
    for (const z of this.enemies.living) if (z.mode !== 'chase') this.enemies.brain?.chase?.(z, L.centre.x, L.centre.z, 30);
  }

  // ---- the waves ------------------------------------------------------------------------------

  sendWave() {
    const i = this.sent++;
    const w = this.waves[i];
    const m = this.mc;
    const L = this.station.layout;
    this.t = 0;
    this.breath = 0;
    const p = this.player.position;
    const ctx = { gate: this.gateBearing(), tom: Math.atan2(p.x - L.centre.x, p.z - L.centre.z), rng: this.rng };
    // The ordinary dead, all round, out of the trees.
    let count = this.spawnRing(w.dead ?? 0, L.centre.x, L.centre.z, L.radius + m.ringMin, L.radius + m.ringMax);
    const spot = (a, out) => ({ x: L.centre.x + Math.sin(a) * (L.radius + out), z: L.centre.z + Math.cos(a) * (L.radius + out), a: wrap(a) });
    // Spread side by side round one bearing, `gap` metres apart.
    const line = (n, where, out, gap) => {
      const a0 = bearingOf(where, ctx);
      const step = gap / (L.radius + out);
      return Array.from({ length: n }, (_, k) => spot(a0 + (k - (n - 1) / 2) * step, out));
    };
    const kind = (name, spots) => {
      for (const s of spots) {
        const z = this.siegeDead?.spawn?.(name, s.x, s.z, { facing: s.a + Math.PI, mode: name === 'riot' ? 'siege' : null });
        if (z) count++;
      }
    };
    // The Screamer first: its guard stands round it.
    for (let k = 0; k < (w.screamers ?? 0); k++) {
      const s = spot(bearingOf(w.screamerAt ?? 'far', ctx), m.screamer.out);
      if (this.screamers?.spawn(s.x, s.z, { faceX: L.centre.x, faceZ: L.centre.z, maxCalls: m.screamer.maxCalls })) count++;
      if (w.riotAt === 'screamer') kind('riot', this.guardSpots(s, w.riot ?? 0, m.screamer.guard));
    }
    if (w.riot && w.riotAt !== 'screamer') kind('riot', line(w.riot, w.riotAt ?? 'gate', m.riot.out, m.riot.gap));
    if (w.throwers) {
      // One side of him, or both.
      if (w.throwersAt) kind('thrower', line(w.throwers, w.throwersAt, m.thrower.out, m.thrower.gap));
      else for (let k = 0; k < w.throwers; k++) kind('thrower', [spot(ctx.tom + (k % 2 ? -1 : 1) * m.thrower.apart, m.thrower.out)]);
    }
    for (let k = 0; k < (w.hollows ?? 0); k++) kind('hollow', [spot(bearingOf(k ? 'right' : w.hollowAt ?? 'far', ctx), m.hollow.out)]);
    if (w.pile) this.sendPile(ctx);
    this.bus.emit('mega:wave', { index: i, count });
  }

  // In a half ring between a Screamer at s and the station.
  guardSpots(s, n, r) {
    const back = s.a + Math.PI;
    return Array.from({ length: n }, (_, k) => {
      const a = back + ((k - (n - 1) / 2) / Math.max(1, n - 1)) * Math.PI * 0.9;
      return { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r, a: a + Math.PI };
    });
  }

  // Out of the trees across from him, at the fence.
  sendPile(ctx) {
    const L = this.station.layout;
    const a = bearingOf('far', ctx);
    const r = L.radius + this.mc.pile.out;
    const s = this.siegePile?.treeline?.(a) ?? { x: L.centre.x + Math.sin(a) * r, z: L.centre.z + Math.cos(a) * r, facing: a + Math.PI };
    this.siegePile?.start?.(s.x, s.z, s.facing, { from: 'trees' });
  }

  spawnRing(n, cx, cz, min, max) {
    const L = this.station.layout;
    const opts = { ringMin: min, ringMax: max, mix: this.world.variantMixAt(L.centre.x, L.centre.z), mode: 'chase', faceX: L.centre.x, faceZ: L.centre.z, out: this.kin };
    let k = 0;
    for (let i = 0; i < n; i++) k += this.enemies.spawnPlanned({ type: 'single', count: 1 }, cx, cz, opts);
    return k;
  }

  // 4: dawn, and Ellen's ask.
  finish() {
    if (this.state !== 'night') return;
    this.state = 'done';
    this.station.zapScale = 1;
    this.set('megaNightDone');
    this.siegeDead?.clear?.();
    this.siegePile?.stop?.();
    this.skipToDawn?.();
    this.dialogue?.play('mega.after.ellen');
    this.bus.emit('mega:done');
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `The mega night: ${this.state}${this.state === 'night' ? ` wave ${this.sent}/${this.waves.length}` : ''} (select: start it now)`, () => {
      this.set('shipCoreFitted');
      this.progress?.setFlag('megaNightDone', false);
      this.reset();
      this.start();
    });
    cat.addItem('The mega night: the next wave now', () => this.state === 'night' && this.sent < this.waves.length && this.sendWave());
    for (const n of [5, 8]) {
      cat.addItem(`The mega night: from wave ${n}`, () => {
        this.set('shipCoreFitted');
        this.progress?.setFlag('megaNightDone', false);
        this.reset();
        this.start();
        this.sent = n - 1;
        this.sendWave();
      });
    }
    cat.addItem('The mega night: end it now (dawn)', () => this.finish());
    cat.addItem('The mega night: start it again (flags cleared)', () => {
      for (const f of MEGA_FLAGS) this.progress?.setFlag(f, false);
      this.reset();
    });
  }

  overlayLine() {
    return `mega ${this.state}${this.state === 'night' ? ` ${this.sent}/${this.waves.length} t${Math.round(this.t)}${this.breath > 0 ? ` breath ${Math.round(this.breath)}` : ''} left ${this.left()}` : ''}`;
  }

  dispose() {}
}
