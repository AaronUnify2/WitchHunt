// The bug-zapper night at the station (build queue item 2; story spine, beat
// 7, stage 1; DESIGN.md "Bigfoot cave and the Mothman fight"). Draft lines.
//
//  1. Ready: with the dozer home and the fence holding enough (config
//     needCharge; the wire burns brighter the more there is in it), the
//     flares can be fired from the yard (spot). Till then it isn't offered.
//     If it isn't night yet the clock goes to night. A checkpoint, and the
//     lure flares go up (zapper.flares). Flag zapperStarted.
//  2. Her (Dec 22, the owner's idea: he's a beast, not hers to command, and
//     she drives him at Tom). In the flares' light, at the treeline past the
//     fence: her arms go up, she looks at Tom, she's gone, and he drops in
//     out of the dark.
//  3. The Mothman (ai/Flyer.js, unbeatable on the wing; config tune): he
//     hangs, his eyes flare, where he'll strike lights red on the ground, and
//     he comes straight down that line. A flit or a run off it clears it. The
//     alien shield stops him dead: he's thrown off it and down for a few
//     seconds. Without it he hurts, and carries Tom off his feet, or out of
//     the dozer's seat. Wyatt fires from the tower now and then (it does
//     nothing to him yet).
//  4. The hook: on the dozer, B at him inside the winch's reach
//     (world/Dozer.js winchExtras): easy while he's down, a fine shot as he
//     comes. Hooked (mothmanHooked), he thrashes round the dozer on the cable
//     (Flyer.tether) and can be brought down: Tom's guns (he has to get down
//     to shoot), and Wyatt's rifle from the tower every few seconds, so it
//     always ends. What Tom did to him before counts.
//  5. Down: he falls on the fence (zapper.fence): the fence's charge goes to
//     zero, he tears free and flies north. Ellen puts his path on Earl's
//     maps: the cave. Flag mothmanZapped.
//
// Nothing holds Tom's health up: a death goes back to the checkpoint, the
// flares still in his hand.
//
// Saved through story flags (zapperStarted, mothmanHooked, mothmanZapped). A
// fight under way when the run's saved starts again from the flares. Off in
// Demo mode.
//
// Events: 'zapper:started', 'zapper:hooked', 'zapper:zapped'; from the scene: 'zapper:fire' (the flares go up),
// 'zapper:light' { at: 'her' | 'yard' } (what they light), 'zapper:comes' (he drops in).

import { HoldAction } from '../player/HoldAction.js';
import { rayBlockers } from '../combat/hitscan.js';
import { LureFlares } from '../render/mothmanFx.js';
import { zoneOf } from '../base/stationLayout.js';
import { DEBUG } from '../debug/DebugMenu.js';

// ---- the pure parts (tested) ----------------------------------------------------------------

// Can the night be called: the dozer home, the fence holding `need` of its capacity, not done already.
// Returns null (yes) or what's in the way: 'started', 'dozer', 'charge'.
export function zapperBlocked({ dozerHome, charge, capacity, need, started }) {
  if (started) return 'started';
  if (!dozerHome) return 'dozer';
  return charge < Math.round(capacity * need) ? 'charge' : null;
}

// A spot in the yard: `out` metres from the cabin's door toward the fence box (or halfway, if they're close).
export function yardSpot(door, box, out) {
  const dx = box.x - door.x;
  const dz = box.z - door.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = Math.min(out, d / 2) / d;
  return { x: door.x + dx * k, z: door.z + dz * k };
}

// Wyatt's rifle: is a shot due? t: seconds since the last. every: [a, b]; r: 0..1.
export function wyattShotDue(t, every, r) {
  return t >= every[0] + (every[1] - every[0]) * r;
}

// Where she stands: `past` metres outside the fence, on ground about level with Tom's, as near the way he's looking as
// there's a clear(at) sight of her. heightAt(x, z).
export function herSpotFrom(tom, yaw, L, cfg, heightAt, clear) {
  const y = heightAt(tom.x, tom.z);
  const r = L.radius + cfg.past;
  const cx = tom.x - L.centre.x;
  const cz = tom.z - L.centre.z;
  let best = null;
  for (let i = 0; i < 72; i++) {
    // Turning away from his bearing a step at a time, one side then the other.
    const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36);
    const dx = -Math.sin(a);
    const dz = -Math.cos(a);
    // Out along it to the ring she stands on.
    const b = cx * dx + cz * dz;
    const t = -b + Math.sqrt(Math.max(0, b * b - (cx * cx + cz * cz - r * r)));
    const at = { x: tom.x + dx * t, z: tom.z + dz * t };
    best ??= at;
    if (Math.abs(heightAt(at.x, at.z) - y) <= cfg.level && clear(at)) return at;
  }
  return best;
}

export const ZAPPER_FLAGS = ['zapperStarted', 'mothmanHooked', 'mothmanZapped'];

export class BugZapper {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.ec = cfg.bugZapper;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 };
  }

  // ctx: { scene, player, combat, station, dozer, flyer, ground, clock, cutscenes, dialogue, subtitles, progress, demo,
  // sfx, skipToNight(), rng() }.
  init(ctx) {
    Object.assign(this, ctx);
    this.rng ??= Math.random;
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    // What the dozer's hook can take while the fight's on.
    this.hookable = { active: false, name: 'the Mothman', x: 0, y: 0, z: 0, slack: this.ec.hookSlack, onHook: () => this.hooked() };
    this.dozer?.winchExtras?.push(this.hookable);
    if (this.scene) {
      this.lure = new LureFlares(this.ec.flares, this.combat.flares?.renderer);
      this.lure.init(this.scene);
    }
    this.bus.on('player:respawned', () => this.reset());
    this.bus.on('zapper:fire', () => this.fire());
    this.bus.on('zapper:light', ({ at }) => (at === 'her' ? this.lightHer() : this.lightHome()));
    this.bus.on('zapper:comes', () => this.comes());
    this.cutscenes?.liveTargets?.set('zapperMoth', () => (this.flyer.active ? this.flyer.p : this.flyer.look));
    this.reset();
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  // As the flags say. A fight that was on starts over from the flares.
  reset() {
    if (this.state && this.state !== 'idle' && this.state !== 'done') {
      if (this.flyer?.active) this.flyer.stop();
      this.flyer?.unperch?.();
    }
    this.lure?.stop();
    if (this.station?.renderer) this.station.renderer.wireHushed = false;
    this.fall = null;
    this.state = this.has('mothmanZapped') ? 'done' : 'idle';
    this.timer = 0;
    this.shotTimer = 0;
    this.shotGap = 0.5;
    this.hookable.active = false;
    if (!this.has('mothmanZapped')) {
      this.progress?.setFlag('zapperStarted', false);
      this.progress?.setFlag('mothmanHooked', false);
    }
  }

  // Where the flares are fired from: open yard between the cabin's door and the fence box, clear of both
  // (the station's own prompts live at each). A placeholder: nothing marks it but the goal's star.
  get spot() {
    const L = this.station.layout;
    return yardSpot(L.cabin.frontDoor, L.fenceBox, this.ec.spotFromDoor);
  }

  get blocked() {
    const s = this.station.state;
    return zapperBlocked({ dozerHome: this.has('dozerHome'), charge: s.charge, capacity: s.capacity, need: this.ec.needCharge, started: this.state !== 'idle' });
  }

  // ---- each frame ---------------------------------------------------------------------------

  update(dt, input, playing, canInteract) {
    if (this.demo?.active || !this.station) return;
    if (playing) {
      this.updateFight(dt);
      this.updateFall(dt);
      this.lure?.update(dt);
    }
    const at = this.spot;
    const p = this.player.position;
    const near = Math.hypot(p.x - at.x, p.z - at.z) < this.ec.promptRange;
    if (canInteract && input && playing && near && !this.blocked && !this.player.riding) {
      if (this.hold.update(dt, 'zapper', input.isDown('interact'), 1.2)) this.start();
      this.hud.prompt = `Hold ${input.activeDevice === 'gamepad' ? 'X' : 'E'}: fire the lure flares`;
      this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
    } else {
      this.hud.prompt = '';
      this.hud.progress = 0;
      this.hold.update(dt, null, false, 1);
    }
  }

  // 1: the flares. Night first, then the checkpoint: a death's back here with them still to fire.
  start() {
    if (this.state !== 'idle') return;
    if (this.clock?.phase !== 'night') this.skipToNight?.();
    const tom = this.player.position;
    this.bus.emit('checkpoint:here', { label: 'the lure flares', x: tom.x, z: tom.z, yaw: this.player.yaw ?? 0 });
    this.state = 'flares';
    this.set('zapperStarted');
    this.bus.emit('zapper:started');
    this.yard = { x: tom.x, y: tom.y ?? 0, z: tom.z };
    const her = this.herSpot();
    this.her = her;
    const yard = this.yard;
    const named = this.cutscenes?.namedAnchors;
    named?.set('zapperYard', () => ({ x: yard.x, z: yard.z, yaw: 0 }));
    named?.set('zapperHer', () => ({ x: her.x, z: her.z, yaw: Math.atan2(yard.x - her.x, yard.z - her.z) })); // facing him
    const go = () => this.arrive();
    if (!this.cutscenes?.play('zapper.flares', { onDone: go })) go();
  }

  heightAt(x, z) {
    return this.ground?.heightAt(x, z) ?? 0;
  }

  herSpot() {
    return herSpotFrom(this.player.position, this.player.yaw ?? 0, this.station.layout, this.ec.her, (x, z) => this.heightAt(x, z), (at) => this.seesAll(at));
  }

  // The whole of her in sight from where Tom stands: nothing solid (the cabin, a sign, the dozer, a trunk) before her
  // middle or either side of it. The wire doesn't count: it's seen through.
  seesAll(at) {
    const grid = this.combat.weapons?.colliders;
    if (!grid) return true;
    const p = this.player.position;
    const eye = { x: p.x, y: (p.y ?? 0) + 1.65, z: p.z };
    const dx = at.x - p.x;
    const dz = at.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    // (Something low and wide for its post, the ranger station's sign, is in the way as far as it reaches.)
    const near = grid.query(p.x + dx / 2, p.z + dz / 2, d / 2 + 2, []).map((c) => (!c.seg && c.vr > c.r && c.top < (p.y ?? 0) + 5 ? { ...c, r: c.vr } : c));
    const wide = Math.tan(this.ec.her.clear) * d;
    for (const s of [0, -wide, -wide / 2, wide / 2, wide]) {
      for (const up of [0.6, 1.8]) {
        const v = { x: dx - (dz / d) * s, y: this.heightAt(at.x, at.z) + up - eye.y, z: dz + (dx / d) * s };
        const len = Math.hypot(v.x, v.y, v.z);
        v.x /= len;
        v.y /= len;
        v.z /= len;
        if (rayBlockers(eye, v, near, len, this.ground) < len - 0.3) return false;
      }
    }
    return true;
  }

  // Up over the yard, on her side of it.
  fire() {
    const y = this.yard ?? this.player.position;
    const d = Math.hypot(this.her.x - y.x, this.her.z - y.z) || 1;
    const k = 18 / d;
    this.lure?.fire(y.x + (this.her.x - y.x) * k, y.y, y.z + (this.her.z - y.z) * k);
  }

  // Their light behind her and over her: she's black against the trees. The wire dies down while she's there.
  lightHer() {
    if (this.station.renderer) this.station.renderer.wireHushed = true;
    const y = this.yard;
    const h = this.her;
    const d = Math.hypot(h.x - y.x, h.z - y.z) || 1;
    this.lure?.lightAt(h.x + ((h.x - y.x) / d) * 3.5, this.heightAt(h.x, h.z) + 4.5, h.z + ((h.z - y.z) / d) * 3.5, this.ec.flares.light.her);
  }

  lightHome() {
    this.lure?.lightHome();
    if (this.station.renderer) this.station.renderer.wireHushed = false;
  }

  // 2: he drops in, from up over where she stood, low over Tom's head.
  comes() {
    this.lightHome();
    if (this.flyer.active) return;
    const h = this.her ?? this.herSpot();
    this.flyer.send({
      script: this.ec.script,
      tune: this.ec.tune,
      story: true,
      unbeatable: true,
      at: this.fromPast(h),
      first: 'flyover',
      canDive: () => zoneOf(this.station.layout, this.player.position.x, this.player.position.z) < 2,
      settle: (at) => this.settle(at),
    });
  }

  // Out of the dark behind where she stood, over the trees, coming down at him.
  fromPast(h) {
    const c = this.ec.comes;
    const t = this.player.position;
    const d = Math.hypot(h.x - t.x, h.z - t.z) || 1;
    return { x: h.x + ((h.x - t.x) / d) * c.past, y: this.heightAt(h.x, h.z) + c.up, z: h.z + ((h.z - t.z) / d) * c.past };
  }

  arrive() {
    if (this.lure && !this.lure.burning) this.fire(); // (skipped before they went up)
    this.comes();
    this.state = 'fight';
    this.timer = 0;
    this.hookable.active = true;
    this.dialogue?.play('zapper.come.junie');
  }

  // Thrown off the shield: somewhere he can be got at, not in the cabin's roof or under the dozer. Round from where he
  // was going to land, about Tom, till it's clear.
  settle(at) {
    const t = this.player.position;
    const c = this.station.layout.cabin;
    const clear = (p) => (Math.abs(p.x - c.x) > c.halfW + 1.3 || Math.abs(p.z - c.z) > c.halfD + 1.3) && !(this.dozer?.boxDistance && !this.dozer.stored && this.dozer.boxDistance(p.x, p.z) < 1.4);
    const a = Math.atan2(at.x - t.x, at.z - t.z);
    const d = Math.max(2.6, Math.hypot(at.x - t.x, at.z - t.z));
    for (let i = 0; i < 12; i++) {
      const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
      const p = { x: t.x + Math.sin(b) * d, z: t.z + Math.cos(b) * d };
      if (clear(p)) return p;
    }
    return at;
  }

  updateFight(dt) {
    if (this.state !== 'fight' && this.state !== 'hooked') return;
    if (this.cutscenes?.active) return;
    this.timer += dt;
    const f = this.flyer;
    this.hookable.x = f.p.x;
    const down = f.move === 'stunned' || f.move === 'thrown';
    this.hookable.y = f.p.y + (down ? 0.9 : 0);
    this.hookable.z = f.p.z;
    if (this.state === 'fight') this.hookable.slack = down ? this.ec.stunSlack : this.ec.hookSlack;
    // It left by itself (it shouldn't: it's unbeatable): bring it back.
    if (!f.active && this.state === 'fight') {
      this.comes();
      return;
    }
    // The cable let go (B again): he's loose, as hurt as he was.
    if (this.state === 'hooked' && this.dozer && !this.dozer.winch) {
      this.state = 'fight';
      f.untether(this.ec.hookedHealth - f.health);
    }
    // Wyatt, from the tower.
    this.shotTimer += dt;
    if (wyattShotDue(this.shotTimer, this.ec.wyattEvery, this.shotGap)) {
      this.shotTimer = 0;
      this.shotGap = this.rng();
      const t = this.station.layout.tower;
      this.sfx?.play('greyShot', { x: t.x, z: t.z });
      if (this.state === 'hooked') f.hit(this.ec.wyattDamage);
    }
  }

  // 3: on the cable.
  hooked() {
    if (this.state !== 'fight') return;
    this.state = 'hooked';
    this.timer = 0;
    this.set('mothmanHooked');
    this.hookable.slack = Math.PI; // the cable stays on it wherever it thrashes
    const d = this.dozer;
    const T = this.ec.tether;
    this.flyer.tether({ x: d.x, y: d.y, z: d.z }, { radius: T.radius, height: T.height, speed: T.speed, health: Math.max(this.ec.hookedLeast, this.ec.hookedHealth - (this.flyer.taken ?? 0)), onDown: () => this.down() });
    this.dialogue?.play('zapper.hooked.wyatt');
    this.bus.emit('zapper:hooked');
  }

  // 5: onto the fence.
  down() {
    if (this.state !== 'hooked') return;
    this.state = 'zap';
    this.hookable.active = false;
    const f = this.flyer;
    const at = { x: f.p.x, y: f.p.y, z: f.p.z };
    f.stop();
    if (this.dozer) this.dozer.winch = null;
    const L = this.station.layout;
    // The fence nearest where he was, that Tom can see: he falls there, and the scene looks there. Tom's on his feet
    // for it (there's a roof over the seat), on that side of the machine.
    if (this.dozer && this.player.riding === this.dozer) this.dozer.dismount?.(at);
    const { a, wire } = this.wireNear(at);
    this.fall = { t: 0, spark: 0, from: at, to: { ...wire, y: this.heightAt(wire.x, wire.z) + 0.7 }, facing: a };
    f.perch?.({ ...at, facing: a }, 'flinch');
    this.cutscenes?.namedAnchors?.set('zapperFence', () => ({ x: wire.x, z: wire.z, yaw: 0, dy: 0.6 }));
    const after = () => this.zapped();
    if (!this.cutscenes?.play('zapper.fence', { onDone: after })) after();
  }

  wireNear(at) {
    const L = this.station.layout;
    const a0 = Math.atan2(at.x - L.centre.x, at.z - L.centre.z);
    let best = null;
    for (let i = 0; i < 24; i++) {
      const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.13;
      const wire = { x: L.centre.x + Math.sin(a) * (L.radius - 0.35), z: L.centre.z + Math.cos(a) * (L.radius - 0.35) };
      best ??= { a, wire };
      if (this.seesAll(wire)) return { a, wire };
    }
    return best;
  }

  // Off the cable, onto the wire; it holds him there, every volt of it; he tears off it and goes north.
  updateFall(dt) {
    const F = this.fall;
    const k = this.flyer.look;
    if (!F || !k) return;
    F.t += dt;
    const { from, to } = F;
    if (F.t < 0.6) {
      const e = F.t / 0.6;
      k.x = from.x + (to.x - from.x) * e;
      k.z = from.z + (to.z - from.z) * e;
      k.y = from.y + (to.y - from.y) * e * e;
      return;
    }
    if (F.t < 3) {
      k.state = 'cling'; // spread on the wire
      k.x = to.x + (this.rng() - 0.5) * 0.12;
      k.y = to.y + (this.rng() - 0.5) * 0.1;
      k.z = to.z;
      k.flash = this.rng() < 0.5 ? this.cfg.mothman.hitFlashSeconds : 0;
      k.eyes = 1 + this.rng() * 4;
      F.spark -= dt;
      if (F.spark > 0) return;
      F.spark = 0.07;
      this.station.renderer?.pulseWire?.();
      this.combat.fx?.sparks?.(to.x + (this.rng() - 0.5) * 2.4, to.y + this.rng() * 2.2, to.z + (this.rng() - 0.5) * 2.4);
      return;
    }
    // North (-z), dragging a wing.
    k.state = 'fly';
    k.flash = 0;
    k.eyes = 1;
    k.facing = Math.PI;
    k.roll = 0.5 * Math.sin(F.t * 5);
    k.flap = F.t * 19;
    const g = F.t - 3;
    k.x = to.x + Math.sin(F.t * 2) * 1.5;
    k.y = to.y + 1.4 + g * 3.4 + g * g * 0.8; // low over the yard, in the flares' light, and away
    k.z = to.z - g * g * 3 - g * 6;
    if (g < 5) return;
    this.flyer.unperch?.();
    this.fall = null;
  }

  zapped() {
    if (this.has('mothmanZapped')) return;
    const s = this.station.state;
    s.charge = 0; // every volt of it, through the Mothman
    this.station.renderer?.pulseWire?.();
    this.set('mothmanZapped');
    this.state = 'done';
    this.dialogue?.play('zapper.after.ellen');
    this.bus.emit('zapper:zapped');
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `The bug-zapper night: ${this.state} (select: fill the fence and start it now)`, () => {
      this.progress?.setFlag('dozerHome');
      const s = this.station.state;
      s.charge = s.capacity;
      this.start();
    });
    cat.addItem('The bug-zapper night: the Mothman, no scene (fence filled)', () => {
      this.progress?.setFlag('dozerHome');
      this.station.state.charge = this.station.state.capacity;
      if (this.state !== 'idle') return;
      if (this.clock?.phase !== 'night') this.skipToNight?.();
      this.set('zapperStarted');
      this.yard = { ...this.player.position };
      this.her = this.herSpot();
      this.arrive();
    });
    cat.addItem('The bug-zapper night: hook it now', () => this.hooked());
    cat.addItem('The bug-zapper night: bring it down now', () => {
      if (this.state === 'fight') this.hooked();
      this.down();
    });
    cat.addItem('The bug-zapper night: start it again (flags cleared)', () => {
      for (const f of ZAPPER_FLAGS) this.progress?.setFlag(f, false);
      this.flyer?.active && this.flyer.stop();
      this.reset();
    });
  }

  overlayLine() {
    return `zapper ${this.state}${this.state === 'hooked' ? ` ${Math.max(0, Math.round(this.flyer.health))}` : ''}`;
  }

  dispose() {
    this.lure?.dispose();
  }
}
