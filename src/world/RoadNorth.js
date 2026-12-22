// The end of the road north, in play (Session 21, M10.2; the layout and
// the story: world/roadNorth.js; drawn by render/RoadNorthProps.js).
//  - The ROAD CLOSED barrier stops everyone (nobody in or out). Walking
//    into it says so; the tunnel behind has fallen in anyway.
//  - The brush packed in front of the cave stops Tom (not the dozer).
//    Walking into it says it's too thick to push through: it would take
//    a machine. The dozer's blade, driven into it, knocks it away a piece
//    at a time (Aaron), each bush and trunk as the blade reaches it; once
//    most of it's gone the rest comes down too: the mouth shows, a black
//    hole into the rock, the story flag caveFound is set (the map stops
//    calling the place Road's end), and it's saved, piece by piece.
//  - Once it's clear, standing at the mouth: what's there (the cave
//    itself is built with its story beat, M12; Session 21's interior
//    system is how it will load).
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
    this.layout = ctx.world.map.roadNorth;
    this.props = ctx.world.roadNorthProps ?? null;
    this.brushCleared = false;
    this.popped = new Set(); // pieces of the brush knocked away
    this.bumpTimers = { barrier: 0, brush: 0 };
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
    if (!this.brushCleared && d?.riding && Math.abs(d.speed ?? 0) > 0.3) this.bladeHits(d);
    if (this.player.riding) return;
    const pos = this.player.position;
    const near = this.rc.bumpDistance;
    // Walking into the barrier, or the brush.
    const bar = this.colliders.find((c) => c.what === 'barrier');
    if (bar && distanceToSegment(bar, pos.x, pos.z) < bar.t + near) this.bump('barrier'); // (its own sign says ROAD CLOSED)
    if (!this.brushCleared && this.nearBrush(pos.x, pos.z, near)) this.bump('brush', 'Briars and deadfall, packed solid against the rock. Too thick to push through. It would take a machine to shift this.');
    // At the cave's mouth, once it shows.
    if (this.brushCleared) {
      const m = this.layout.mouth;
      if (!this.caveBuilt && Math.hypot(pos.x - m.x, pos.z - m.z) < this.rc.mouthRange) this.hud.prompt = 'A cave, going deep into the rock. It smells of wet fur. (Built with its story: M12)';
    }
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

  // Is (x, z) within `pad` of a piece of brush still standing?
  nearBrush(x, z, pad) {
    const pieces = this.layout.brush.pieces;
    return pieces.some((p, i) => !this.popped.has(i) && Math.hypot(x - p.x, z - p.z) < p.r + pad);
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
    if (!quiet) {
      const p = this.layout.brush.pieces[i];
      this.clearing?.carve?.(p.x, p.z, p.r + 0.4);
      this.sfx?.play('scrape', { x: p.x, z: p.z });
      this.fx?.dust?.(p.x, this.world.ground.heightAt(p.x, p.z) + 0.5, p.z);
      this.bus?.emit('roadNorth:brushPiece', { index: i });
      // Most of it gone: the rest comes down with it.
      const total = this.layout.brush.pieces.length;
      if (this.popped.size >= Math.ceil(total * this.rc.brushClearAt)) this.clearBrush('dozer', dx, dz);
    }
  }

  bump(key, text) {
    if (this.bumpTimers[key] > 0) return;
    this.bumpTimers[key] = this.rc.bumpCooldown;
    if (text) this.notify?.(text);
    else this.sfx?.play('fenceHit', this.player.position);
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
    });
    for (const c of this.brushColliders) c.off = true;
    this.props?.showCleared?.();
    const b = this.layout.brush;
    if (!quiet) {
      for (let x = b.x - b.hx; x <= b.x + b.hx; x += 2) for (let z = b.z - b.hz; z <= b.z + b.hz; z += 2) this.clearing?.carve?.(x, z, 1.6);
      this.sfx?.play('scrape', { x: b.x, z: b.z });
      this.fx?.dust?.(b.x, this.world.ground.heightAt(b.x, b.z) + 0.6, b.z);
      this.notify?.('The last of the brush comes away. Behind it, a black opening in the rock: a cave.');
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
    for (const i of d.popped ?? []) if (Number.isInteger(i)) this.popPiece(i, 0, 1, true);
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
