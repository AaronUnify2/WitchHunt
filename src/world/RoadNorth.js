// The end of the road north, in play (Session 21, M10.2; the layout and
// the story: world/roadNorth.js; drawn by render/RoadNorthProps.js).
//  - The ROAD CLOSED barrier stops everyone (nobody in or out). Walking
//    into it says so; the tunnel behind has fallen in anyway.
//  - What's shoved up against the cave's mouth (Dec 27: rock and trees)
//    stops Tom (not the dozer). The dozer's blade, driven into it, rolls it
//    away a piece at a time (Aaron), each as the blade reaches it, to one
//    side or the other, where it stays (and can be shoved again); once
//    most of it's gone the rest comes down too: the mouth shows, a black
//    hole into the rock, the story flag caveFound is set (the map stops
//    calling the place Road's end), and it's saved, piece by piece.
//  - Once it's clear: the cave (encounters/BigfootCave.js).
//  - Dec 22 (Aaron: "put some ammunition in them for me? I ran out of bullets
//    around there"): the army's loose ammo crates (the layout's `crates`):
//    hold X by one and its lid comes off: rounds for a gun he carries. Once
//    each, and saved.
// Events: 'roadNorth:crate' { index, item, amount }, 'roadNorth:brushPiece' { index }, 'roadNorth:brushCleared' { by }.

import { roadNorthColliders } from './roadNorth.js';
import { distanceToSegment } from './gates.js';
import { HoldAction } from '../player/HoldAction.js';
import { DEBUG } from '../debug/DebugMenu.js';

export class RoadNorth {
  // cfg: the whole config (config.map.roadNorth inside).
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.rc = cfg.map.roadNorth;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 };
  }

  // ctx: { world (map.roadNorth, roadNorthProps, ground), colliders, player, progress,
  // notify(text), sfx, fx, clearing (LandClearing: the bare earth left), dozer, combat (the crates' rounds) }.
  init(ctx) {
    Object.assign(this, ctx);
    this.grid = ctx.colliders;
    this.layout = ctx.world.map.roadNorth;
    this.props = ctx.world.roadNorthProps ?? null;
    this.brushCleared = false;
    this.popped = new Set(); // pieces of the brush knocked away
    this.settled = new Map(); // piece -> { x, z, collider }: where each has come to rest
    this.bumpTimers = { barrier: 0 };
    this.colliders = [];
    this.opened = new Set(); // the ammo crates emptied
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    if (!this.layout) return;
    for (const c of roadNorthColliders(this.layout, this.rc)) {
      const y = ctx.world.ground.heightAt(c.x, c.z);
      if (c.what === 'rock') c.top = y + 12;
      else if (c.top !== undefined) c.top += y;
      ctx.colliders?.insert(c);
      this.colliders.push(c);
    }
  }

  get brushColliders() {
    return this.colliders.filter((c) => c.what === 'brush');
  }

  // input, free: for the crates (free: nothing else wants the button).
  update(dt, playing, input = null, free = true) {
    this.hud.prompt = '';
    this.hud.progress = 0;
    if (!this.layout) return;
    for (const k of Object.keys(this.bumpTimers)) this.bumpTimers[k] = Math.max(0, this.bumpTimers[k] - dt);
    if (!playing) return;
    // The dozer's blade, driven into the brush, knocks it away a piece at a time.
    const d = this.dozer;
    if (d?.riding && Math.abs(d.speed ?? 0) > 0.3) {
      if (!this.brushCleared) this.bladeHits(d);
      this.shoveSettled(d);
    }
    if (this.player.riding || this.player.platform) return; // (indoors: the cave lies under this same ground)
    const pos = this.player.position;
    const near = this.rc.bumpDistance;
    // Walking into the barrier.
    const bar = this.colliders.find((c) => c.what === 'barrier');
    if (bar && distanceToSegment(bar, pos.x, pos.z) < bar.t + near) this.bump('barrier'); // (its own sign says ROAD CLOSED)
    if (input) this.updateCrates(dt, input, free);
  }

  // ---- the army's ammo crates (Dec 22) -----------------------------------------------------------------

  // The nearest unopened crate in reach, or -1.
  crateNear(x, z) {
    let best = -1;
    let bestD = this.rc.crates.reach;
    this.layout.crates.forEach((c, i) => {
      const d = Math.hypot(x - c.x, z - c.z);
      if (this.opened.has(i) || d > bestD) return;
      best = i;
      bestD = d;
    });
    return best;
  }

  updateCrates(dt, input, free) {
    const pos = this.player.position;
    const i = free ? this.crateNear(pos.x, pos.z) : -1;
    const done = this.hold.update(dt, i < 0 ? null : i, input.isDown('interact'), this.rc.crates.hold);
    if (i < 0) return;
    if (done) return this.openCrate(i);
    this.hud.prompt = this.hold.active ? 'Opening…' : `Hold ${input.activeDevice === 'gamepad' ? 'X' : 'E'}: open the ammo crate`;
    this.hud.progress = this.hold.progress;
  }

  openCrate(i) {
    const c = this.layout.crates[i];
    if (!c || this.opened.has(i)) return;
    this.opened.add(i);
    this.props?.setCrateOpen?.(i, true);
    const type = this.combat?.items?.[c.item]?.ammo;
    const item = type && this.combat.weapons?.has?.(type) === false ? 'rifleAmmo' : c.item;
    const amount = this.rc.crates.rounds[item];
    this.combat?.takePickup?.(item, amount);
    this.bus?.emit('roadNorth:crate', { index: i, item, amount });
  }

  // The pieces the blade reaches (points across its width), knocked away the way it's driving.
  bladeHits(d) {
    const front = d.qc.bladeFront;
    const c = d.toWorld(0, front);
    const back = d.toWorld(0, 0);
    let fx = c.x - back.x;
    let fz = c.z - back.z;
    if ((d.speed ?? 0) < 0) {
      fx = -fx;
      fz = -fz;
    }
    const half = this.rc.bladeHalf;
    const pts = [-1, -0.5, 0, 0.5, 1].map((k) => d.toWorld(k * half, front));
    this.layout.brush.pieces.forEach((p, i) => {
      if (this.popped.has(i)) return;
      if (pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < p.r + this.rc.bladeReach)) this.popPiece(i, fx, fz);
    });
  }

  popPiece(i, dx = 0, dz = 1, quiet = false) {
    if (this.popped.has(i)) return;
    this.popped.add(i);
    const col = this.colliders.find((c) => c.what === 'brush' && c.piece === i);
    if (col) col.off = true;
    this.props?.popPiece(i, dx, dz, quiet);
    this.settle(i);
    if (!quiet) {
      const p = this.layout.brush.pieces[i];
      this.clearing?.carve?.(p.x, p.z, p.r + 0.4);
      this.sfx?.play('scrape', { x: p.x, z: p.z });
      this.sfx?.play(p.kind === 'tree' || p.kind === 'boughs' ? 'treeCrack' : 'bodyThud', { x: p.x, z: p.z });
      this.fx?.dust?.(p.x, this.world.ground.heightAt(p.x, p.z) + 0.5, p.z);
      this.player?.shake?.(0.18);
      this.bus?.emit('roadNorth:brushPiece', { index: i });
      // Most of it gone: the rest comes down with it.
      const total = this.layout.brush.pieces.length;
      if (this.popped.size >= Math.ceil(total * this.rc.brushClearAt)) this.clearBrush('dozer', dx, dz);
    }
  }

  // Where piece i's come to rest: solid there (to Tom).
  settle(i) {
    const p = this.layout.brush.pieces[i];
    if (this.settled.has(i) || p.kind === 'boughs') return;
    this.settled.set(i, { x: p.rest.x, z: p.rest.z, collider: null });
    this.moveSettled(i, p.rest.x, p.rest.z);
  }

  moveSettled(i, x, z) {
    const s = this.settled.get(i);
    const p = this.layout.brush.pieces[i];
    if (s.collider) {
      const grid = this.grid;
      s.collider.off = true;
      const cell = grid?.cells?.get(grid.key(Math.floor(s.collider.x / grid.cellSize), Math.floor(s.collider.z / grid.cellSize)));
      const at = cell ? cell.indexOf(s.collider) : -1;
      if (at >= 0) cell.splice(at, 1);
    }
    s.x = x;
    s.z = z;
    s.collider = { x, z, r: p.kind === 'tree' ? 0.45 : p.r * 0.85, top: this.world.ground.heightAt(x, z) + p.r * 1.2, playerOnly: true, what: 'rubble', rubble: i };
    this.grid?.insert(s.collider);
  }

  // The dozer meets one again: out of the way of its blade and its sides, but never back over the mouth.
  shoveSettled(d) {
    const m = this.layout.mouth;
    for (const [i, s] of this.settled) {
      if (Math.hypot(s.x - d.x, s.z - d.z) > 6) continue;
      const r = this.layout.brush.pieces[i].r * 0.75;
      const { lx, lz } = d.toLocal(s.x, s.z);
      const half = this.rc.bladeHalf + r;
      const front = d.qc.bladeFront - r;
      const back = 2 + r;
      if (Math.abs(lx) >= half || lz <= front || lz >= back) continue;
      const ahead = lz - front;
      const beside = half - Math.abs(lx);
      const to = ahead < beside && d.speed > 0 ? d.toWorld(lx, front) : d.toWorld(Math.sign(lx || 1) * half, lz);
      if (to.z < m.z + 1.2 || (Math.abs(to.x - m.x) < m.width / 2 + r + 0.4 && to.z < m.z + 4)) continue;
      this.moveSettled(i, to.x, to.z);
      this.props?.movePiece?.(i, to.x, to.z);
    }
  }

  bump(key) {
    if (this.bumpTimers[key] > 0) return;
    this.bumpTimers[key] = this.rc.bumpCooldown;
    this.sfx?.play('fenceHit', this.player.position);
  }

  // The brush gone: the mouth shows, the flag's set, bare earth where it was.
  // dx, dz: the way the last of it is shoved (the dozer's heading).
  clearBrush(by = 'dozer', dx = 0, dz = 1) {
    if (this.brushCleared || !this.layout) return false;
    this.brushCleared = true;
    const quiet = by === 'load';
    this.layout.brush.pieces.forEach((_, i) => {
      if (this.popped.has(i)) return;
      this.popped.add(i);
      const col = this.colliders.find((c) => c.what === 'brush' && c.piece === i);
      if (col) col.off = true;
      this.props?.popPiece(i, dx, dz, quiet);
      this.settle(i);
    });
    for (const c of this.brushColliders) c.off = true;
    this.props?.showCleared?.();
    const b = this.layout.brush;
    if (!quiet) {
      for (let x = b.x - b.hx; x <= b.x + b.hx; x += 2) for (let z = b.z - b.hz; z <= b.z + b.hz; z += 2) this.clearing?.carve?.(x, z, 1.6);
      this.sfx?.play('scrape', { x: b.x, z: b.z });
      this.fx?.dust?.(b.x, this.world.ground.heightAt(b.x, b.z) + 0.6, b.z);
      this.player?.shake?.(0.5);
    }
    this.progress?.setFlag('caveFound');
    this.bus?.emit('roadNorth:brushCleared', { by });
    return true;
  }

  // ---- saving ----------------------------------------------------------------------------------------

  saveState() {
    return { brushCleared: this.brushCleared, popped: [...this.popped], crates: [...this.opened] };
  }

  loadState(d) {
    if (!d) return;
    // (A save from before Dec 27 counted the bushes that stood here.)
    for (const i of d.popped ?? []) if (Number.isInteger(i) && i < (this.layout?.brush.pieces.length ?? 0)) this.popPiece(i, 0, 1, true);
    if (d.brushCleared) this.clearBrush('load');
    this.opened = new Set((d.crates ?? []).filter((i) => Number.isInteger(i))); // (none in a save from before Dec 22)
    this.layout?.crates.forEach((_, i) => this.props?.setCrateOpen?.(i, this.opened.has(i)));
  }

  // ---- debug -----------------------------------------------------------------------------------------

  addDebugItems(menu) {
    if (!this.layout) return;
    const cat = menu.category(DEBUG.teleport);
    const l = this.layout;
    const tp = (x, z, yaw, text) => () => {
      this.player.teleport(x, z, yaw);
      this.notify?.(text);
    };
    cat.addItem('Road north: teleport to the ROAD CLOSED barrier', tp(l.barrier.x - 1.5, l.barrier.z + 8, 0, 'At the end of the road north'));
    cat.addItem("Road north: teleport to the brush (the cave's mouth)", tp(l.brush.x - 2, l.brush.z + l.brush.hz + 5, 0.3, 'By the brush on the spur of rock'));
    cat.addItem('Road north: bring the dozer here (facing the brush)', () => {
      const d = this.dozer;
      if (!d?.place) return this.notify?.('No dozer');
      if (d.riding) return this.notify?.('Get off the dozer first');
      d.unpark?.();
      d.clearMotion?.();
      d.place(l.brush.x, l.brush.z + l.brush.hz + 6, 0); // heading 0: facing north, into the brush
      this.player.teleport(l.brush.x + 3, l.brush.z + l.brush.hz + 7, 0);
      this.notify?.('The dozer, facing the brush: hold X to climb on, blade into it');
    });
    cat.addItem('Road north: clear the brush (as the dozer would)', () => {
      if (!this.clearBrush('debug')) this.notify?.('Already cleared');
    });
  }

  overlayLine() {
    if (!this.layout) return '';
    return `road north: brush ${this.brushCleared ? 'cleared' : `${this.popped.size}/${this.layout.brush.pieces.length} down`}`;
  }
}
