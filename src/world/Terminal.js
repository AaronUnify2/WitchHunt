// The alien terminal (Part Two, Aaron: "an alien terminal on a trailer behind the quad, set up at home, to buy
// upgrades"; docs/PART_TWO_PLAN.md). It comes down the runway behind the quad the greys rebuilt, and home behind it.
// In the yard, on foot, hold X: its legs drop, its mast goes up, and that's where it stays (flag terminalHome).
//  - Its screen is three pictures (render/terminalModel.js): the hook, the better shield, the better flit. Each fills
//    with light as what he kills adds up (combat/AlienShield.js xp); look at a full one and hold X to take it.
//  - Towed, it's only drawn (no collider); stood up, it's solid.
//
// Pure: towStep() (the trailer drawn along behind its hitch), tested.
// Events: 'terminal:home' { x, z }.

import { HoldAction } from '../player/HoldAction.js';
import { buildTerminal } from '../render/terminalModel.js';
import { DEBUG } from '../debug/DebugMenu.js';

export const TERMINAL_FLAG = 'terminalHome';

// The trailer's axle t ({ x, z, yaw }) one step after its hitch is at (hx, hz): pulled (or pushed) so it stays
// `length` behind, turning as it goes. heading: the vehicle's, for a hitch that's jumped (a teleport): straight behind.
export function towStep(t, hx, hz, heading, length) {
  let dx = hx - t.x;
  let dz = hz - t.z;
  let d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || d > length * 2.5 || d < 1e-3) {
    dx = -Math.sin(heading);
    dz = -Math.cos(heading);
    d = 1;
    t.moved = 0;
  } else t.moved = d - length;
  const ux = dx / d;
  const uz = dz / d;
  t.x = hx - ux * length;
  t.z = hz - uz * length;
  t.yaw = Math.atan2(-ux, -uz);
  return t;
}

export class Terminal {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.tc = cfg.terminal;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 };
  }

  // ctx: { scene, ground, colliders, player, station, alienQuad, mothership, shield (the band), progress, demo, sfx }.
  init(ctx) {
    Object.assign(this, ctx);
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    this.model = buildTerminal(this.tc, this.cfg.alienQuad.look);
    this.model.root.visible = false;
    this.scene?.add(this.model.root);
    this.unsub = [this.bus.on('player:respawned', () => this.reset())];
    this.reset();
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  get home() {
    return this.has(TERMINAL_FLAG) && Boolean(this.at);
  }

  reset() {
    this.at = null; // stood up: { x, z, yaw, turn }
    this.t = { x: NaN, z: NaN, yaw: 0 };
    this.k = 0;
    this.trail = [];
    if (this.collider) this.collider.off = true;
  }

  saveState() {
    return this.home ? { x: this.at.x, z: this.at.z, yaw: this.at.yaw, turn: this.at.turn } : null;
  }

  loadState(d) {
    this.reset();
    if (!d || !this.has(TERMINAL_FLAG) || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return;
    this.stand({ x: d.x, z: d.z, yaw: d.yaw ?? 0, turn: d.turn ?? 0 });
    this.k = 1;
  }

  // What it's hitched to now: { x, y, z, heading, ship } or null.
  towedBy() {
    if (this.has(TERMINAL_FLAG)) return null;
    const ship = this.mothership;
    const show = ship?.inside ? ship.quadShow : null;
    if (show) return { x: show.root.position.x, y: show.root.position.y, z: show.root.position.z, heading: show.root.rotation.y, ship: true, lift: !ship.ride.riding };
    const q = this.alienQuad;
    if (!this.has('quadReturned') || !q || q.stored) return null;
    return { x: q.x, y: q.y, z: q.z, heading: q.heading, ship: false };
  }

  update(dt, input, playing, canInteract) {
    if (this.demo?.active) return;
    const root = this.model.root;
    if (this.at) {
      this.k = Math.min(1, this.k + dt / this.tc.setUpSeconds);
      this.model.setUp(this.k);
      root.position.set(this.at.x, this.ground.heightAt(this.at.x, this.at.z), this.at.z);
      root.rotation.set(0, this.at.yaw, 0);
      root.visible = true;
    } else this.tow(this.towedBy());
    const p = this.player.position;
    const near = root.visible && Math.hypot(p.x - root.position.x, p.z - root.position.z) < this.tc.drawWithin;
    const on = this.at ? Math.max(0, this.k * 2 - 1) : 0;
    const looked = near && on >= 1 ? this.lookedAt() : -1;
    if (near) this.model.draw(dt, this.view(looked, on));
    const best = canInteract && input && playing && near ? this.pick(input.activeDevice === 'gamepad' ? 'X' : 'E', looked) : null;
    const done = this.hold.update(dt, best?.key ?? null, Boolean(input?.isDown('interact')) && Boolean(best), best?.seconds ?? 1);
    if (done) best?.act();
    this.hud.prompt = best?.prompt ?? '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  // Along behind the quad: its axle a drawbar's length back, on the ground (on the runway, at the height the quad
  // was at as it passed there).
  tow(q) {
    const root = this.model.root;
    root.visible = Boolean(q);
    if (!q) return;
    const c = this.tc;
    const hx = q.x + Math.sin(q.heading) * c.hitch;
    const hz = q.z + Math.cos(q.heading) * c.hitch;
    const t = towStep(this.t, hx, hz, q.heading, c.length);
    let y;
    if (q.lift) y = this.mothership.floorY + this.mothership.topY;
    else if (q.ship) {
      this.trail.push({ x: hx, y: q.y, z: hz });
      if (this.trail.length > 90) this.trail.shift();
      let best = this.trail[0];
      let bd = Infinity;
      for (const s of this.trail) {
        const d = Math.hypot(s.x - t.x, s.z - t.z);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      y = best.y;
    } else {
      this.trail.length = 0;
      y = this.ground.heightAt(t.x, t.z);
    }
    root.position.set(t.x, y, t.z);
    root.rotation.set(Math.atan2(y - q.y, c.length) * -1, t.yaw, 0, 'YXZ');
    this.model.roll(-(t.moved ?? 0));
    this.model.setUp(0);
  }

  inYard() {
    const L = this.station?.layout;
    return Boolean(L) && Math.hypot(this.t.x - L.centre.x, this.t.z - L.centre.z) < L.radius - this.tc.yardInside;
  }

  // The picture he's looking at, near enough to it (0..2), or -1.
  lookedAt() {
    const cam = this.player.camera;
    const p = this.player.position;
    if (!cam || Math.hypot(p.x - this.at.x, p.z - this.at.z) > this.tc.range) return -1;
    const y = this.player.yaw;
    const cp = Math.cos(this.player.pitch);
    return this.model.pick(cam.position, { x: -Math.sin(y) * cp, y: Math.sin(this.player.pitch), z: -Math.cos(y) * cp });
  }

  view(at, on) {
    const ids = this.cfg.alienShield.upgrades;
    const s = this.shield;
    const f = s?.has && s.price !== null ? Math.min(1, s.xp / s.price) : 0;
    return { fills: ids.map(() => f), owned: ids.map((id) => Boolean(s?.upgrades?.has(id))), at, on };
  }

  pick(X, looked) {
    if (this.player.riding) return null;
    const p = this.player.position;
    if (!this.at) {
      const q = this.alienQuad;
      if (!this.has('quadReturned') || q?.riding || this.mothership?.inside || !this.inYard()) return null;
      if (Math.hypot(p.x - this.t.x, p.z - this.t.z) > this.tc.range) return null;
      return { key: 'set-up', prompt: `Hold ${X}: set it up`, seconds: 0.8, act: () => this.setUp() };
    }
    if (this.k < 1 || looked < 0) return null;
    const id = this.cfg.alienShield.upgrades[looked];
    const s = this.shield;
    if (!s?.has || !s.canBuy || s.upgrades.has(id)) return null;
    return { key: `take-${id}`, prompt: `Hold ${X}: take it`, seconds: this.tc.takeSeconds, act: () => this.take(id) };
  }

  setUp() {
    const p = this.player.position;
    const { x, z, yaw } = this.t;
    this.progress?.setFlag(TERMINAL_FLAG);
    this.stand({ x, z, yaw, turn: Math.atan2(p.x - x, p.z - z) - yaw });
    this.k = 0;
    this.sfx?.play('carDoor', { x, z });
    this.sfx?.play('plasmaCharge', { x, z });
    this.bus.emit('terminal:home', { x, z });
  }

  stand(at) {
    this.at = at;
    this.model.turn(at.turn);
    if (this.collider) this.collider.off = true;
    const y = this.ground.heightAt(at.x, at.z);
    this.collider = { x: at.x, z: at.z, r: this.tc.radius, top: y + 1.2, metal: true };
    this.colliders?.insert(this.collider);
  }

  take(id) {
    if (!this.shield.buy(id)) return;
    this.sfx?.play('boostReady');
    this.sfx?.play('shieldUp');
    this.player.shake?.(0.25);
    this.shield.puff?.(24);
  }

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `The alien terminal: stand it up in the yard, in front of me (${this.home ? 'up' : this.towedBy() ? 'towed' : 'not yet'})`, () => {
      const p = this.player;
      this.t = { x: p.position.x - Math.sin(p.yaw) * 2.2, z: p.position.z - Math.cos(p.yaw) * 2.2, yaw: p.yaw };
      this.setUp();
    });
  }

  dispose() {
    this.unsub?.forEach((u) => u?.());
    this.model?.dispose();
  }
}
