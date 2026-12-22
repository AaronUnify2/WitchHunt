// Build queue item 2: the bug-zapper night at the station (encounters/BugZapper.js), scaffolding.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { BugZapper, zapperBlocked, wyattShotDue, herSpotFrom, ZAPPER_FLAGS } from '../src/encounters/BugZapper.js';
import dialogue from '../src/data/dialogue.json';
import progress from '../src/data/progress.json';
import cutscenes from '../src/data/cutscenes.json';

const Z = config.bugZapper;
const lineById = new Map(dialogue.lines.map((l) => [l.id, l]));

describe('calling the night', () => {
  it('needs the dozer home and the fence holding enough', () => {
    const base = { dozerHome: true, charge: 1000, capacity: 1000, need: Z.needCharge, started: false };
    expect(zapperBlocked(base)).toBeNull();
    expect(zapperBlocked({ ...base, dozerHome: false })).toBe('dozer');
    expect(zapperBlocked({ ...base, charge: 1000 * Z.needCharge - 1 })).toBe('charge');
    expect(zapperBlocked({ ...base, started: true })).toBe('started');
  });

  it("Wyatt's shots come every few seconds", () => {
    expect(wyattShotDue(Z.wyattEvery[0] - 0.1, Z.wyattEvery, 0)).toBe(false);
    expect(wyattShotDue(Z.wyattEvery[0], Z.wyattEvery, 0)).toBe(true);
    expect(wyattShotDue(Z.wyattEvery[1] - 0.1, Z.wyattEvery, 1)).toBe(false);
    // unhelped by Tom, his rifle alone ends it in the end
    const shots = Math.ceil(Z.hookedHealth / Z.wyattDamage);
    expect((shots * (Z.wyattEvery[0] + Z.wyattEvery[1])) / 2).toBeLessThan(120);
  });
});

describe('where she stands', () => {
  const L = { centre: { x: 0, z: 0 }, radius: 28 };
  const tom = { x: 6, y: 0, z: 4 };
  const flat = () => 0;

  it('past the fence, the way he is looking', () => {
    for (const yaw of [0, 1.3, -2.4]) {
      const at = herSpotFrom(tom, yaw, L, Z.her, flat, () => true);
      expect(Math.hypot(at.x, at.z)).toBeCloseTo(28 + Z.her.past);
      expect(Math.atan2(-(at.x - tom.x), -(at.z - tom.z))).toBeCloseTo(yaw);
    }
  });

  it('round from that when something is in the way, or the ground falls off', () => {
    const north = (at) => at.z < -20; // the cabin's side
    const at = herSpotFrom(tom, Math.PI * 0.75, L, Z.her, flat, north);
    expect(north(at)).toBe(true);
    const level = herSpotFrom(tom, 0, L, Z.her, (x) => (x > 0 ? 0 : -20), () => true);
    expect(level.x).toBeGreaterThan(0);
    // nowhere at all: she's still somewhere
    expect(herSpotFrom(tom, 0, L, Z.her, flat, () => false)).toBeTruthy();
  });
});

function rig(flags = ['dozerHome']) {
  const set = new Set(flags);
  const lines = [];
  const scenes = [];
  const events = [];
  const state = { charge: 800, capacity: 1000 };
  const flyer = {
    active: false, p: { x: 5, y: 9, z: 5 }, look: { x: 0, y: 0, z: 0 }, health: 0, sent: 0, taken: 0, move: 'circle',
    send(o) { this.sent++; this.active = true; this.opts = o; },
    tether(at, o) { this.tethered = o; this.health = o.health; },
    untether(taken) { this.tethered = null; this.loose = taken; },
    hit(n) { this.health -= n; if (this.health <= 0) { const d = this.tethered.onDown; this.tethered.onDown = null; d?.(); } },
    stop() { this.active = false; },
  };
  const dozer = { winchExtras: [], winch: {}, x: 0, y: 0, z: 20 };
  const player = { position: { x: 1, y: 0, z: 0 }, riding: null, yaw: 0.5 };
  const z = new BugZapper(config, { on() {}, emit: (e, p) => events.push([e, p]) });
  let nights = 0;
  z.init({ player, combat: {}, station: { state, layout: { fenceBox: { x: -6, z: 0 }, cabin: { x: 6, z: -4, halfW: 4, halfD: 3, frontDoor: { x: 6, z: 0 } }, centre: { x: 0, z: 10 }, radius: 28, tower: { x: 8, z: 12 } }, renderer: { pulseWire() {} } }, dozer, flyer, clock: { phase: 'day' }, cutscenes: { active: false, namedAnchors: new Map(), liveTargets: new Map(), play: (id, o) => { scenes.push(id); o.onDone(); return true; } }, dialogue: { play: (id) => lines.push(id) }, progress: { has: (f) => set.has(f), setFlag: (f, on = true) => (on ? set.add(f) : set.delete(f)) }, sfx: { play() {} }, skipToNight: () => nights++, rng: () => 0.5 });
  const input = { activeDevice: 'gamepad', down: false, isDown() { return this.down; } };
  const tick = (s) => { for (let t = 0; t < s; t += 0.05) z.update(0.05, input, true, true); };
  return { z, set, lines, scenes, events, state, flyer, dozer, player, input, tick, nights: () => nights };
}

describe('the night, start to end', () => {
  it("the flares aren't offered until the fence can take him", () => {
    const r = rig();
    r.state.charge = 1000 * Z.needCharge - 1;
    r.tick(0.1);
    expect(r.z.hud.prompt).toBe('');
    r.input.down = true;
    r.tick(3);
    expect(r.scenes).toEqual([]);
    r.input.down = false;
    r.state.charge = 1000 * Z.needCharge;
    r.tick(0.1);
    expect(r.z.hud.prompt).toBe('Hold X: fire the lure flares');
  });

  it('night, a checkpoint where he stands, the flares, the Mothman unbeatable, and the hook offered', () => {
    const r = rig();
    r.tick(0.1);
    r.input.down = true;
    r.tick(1.5);
    expect(r.scenes).toEqual(['zapper.flares']);
    expect(r.nights()).toBe(1);
    const saved = r.events.findIndex(([e]) => e === 'checkpoint:here');
    expect(r.events[saved][1]).toMatchObject({ x: 1, z: 0, yaw: 0.5 });
    expect(saved).toBeLessThan(r.events.findIndex(([e]) => e === 'zapper:started')); // he comes back with them still to fire
    expect(r.set.has('zapperStarted')).toBe(true);
    expect(r.flyer.opts.unbeatable).toBe(true);
    expect(r.flyer.opts.tune).toBe(Z.tune);
    expect(r.dozer.winchExtras.length).toBe(1);
    expect(r.dozer.winchExtras[0].active).toBe(true);
    r.tick(1);
    expect(r.dozer.winchExtras[0].y).toBe(9); // it follows the flyer
    expect(r.z.hud.prompt).toBe('');
    expect(r.lines).toEqual(['zapper.come.junie']);
    expect(lineById.get('zapper.come.junie').text.split(' ').length).toBeLessThan(8);
  });

  it("the hook's a fine shot on the wing and an easy one while he's down", () => {
    const r = rig();
    r.z.start();
    r.tick(0.1);
    const hook = r.dozer.winchExtras[0];
    expect(hook.slack).toBe(Z.hookSlack);
    r.flyer.move = 'stunned';
    r.tick(0.1);
    expect(hook.slack).toBe(Z.stunSlack);
    r.flyer.move = 'climb';
    r.tick(0.1);
    expect(hook.slack).toBe(Z.hookSlack);
  });

  it("hooked, it can be hurt; Wyatt's rifle alone brings it down onto the fence, and the fence is drained", () => {
    const r = rig();
    r.z.start();
    r.tick(6);
    r.dozer.winchExtras[0].onHook();
    expect(r.set.has('mothmanHooked')).toBe(true);
    expect(r.flyer.health).toBe(Z.hookedHealth);
    r.tick(150);
    expect(r.scenes).toEqual(['zapper.flares', 'zapper.fence']);
    expect(r.set.has('mothmanZapped')).toBe(true);
    expect(r.state.charge).toBe(0);
    expect(r.flyer.active).toBe(false);
    expect(r.dozer.winch).toBeNull();
    expect(r.lines.at(-1)).toBe('zapper.after.ellen');
    expect(r.dozer.winchExtras[0].active).toBe(false);
  });

  it("down, he's on a stretch of the fence Tom can see, Tom out of the seat for it", () => {
    const r = rig();
    r.z.start();
    r.dozer.winchExtras[0].onHook();
    let out = null;
    r.player.riding = r.dozer;
    r.dozer.dismount = (toward) => ((out = toward), (r.player.riding = null));
    r.flyer.p = { x: 12, y: 8, z: 22 };
    // A shed between Tom and the near stretch.
    r.z.combat.weapons = { colliders: { query: () => [{ x: 6, z: 11, r: 3.5, top: 6 }] } };
    r.flyer.look = { x: 0, y: 0, z: 0 };
    r.z.cutscenes.play = () => true; // still playing
    r.z.down();
    expect(out).toMatchObject({ x: 12, z: 22 });
    const { x, z } = r.z.fall.to;
    expect(Math.hypot(x - 0, z - 10)).toBeCloseTo(28 - 0.35);
    // clear of the shed on the way
    const k = Math.max(0, Math.min(1, ((6 - 1) * (x - 1) + 11 * z) / ((x - 1) ** 2 + z * z)));
    expect(Math.hypot(1 + (x - 1) * k - 6, z * k - 11)).toBeGreaterThan(3.5);
  });

  it('what Tom did to him before the hook counts, down to a point', () => {
    const r = rig();
    r.z.start();
    r.flyer.taken = 100;
    r.dozer.winchExtras[0].onHook();
    expect(r.flyer.health).toBe(Z.hookedHealth - 100);
    const all = rig();
    all.z.start();
    all.flyer.taken = 5000;
    all.dozer.winchExtras[0].onHook();
    expect(all.flyer.health).toBe(Z.hookedLeast);
  });

  it('the cable let go, he is loose again, as hurt as he was', () => {
    const r = rig();
    r.z.start();
    r.dozer.winchExtras[0].onHook();
    r.flyer.health -= 90;
    r.dozer.winch = null;
    r.tick(0.1);
    expect(r.z.state).toBe('fight');
    expect(r.flyer.loose).toBe(90);
    r.tick(0.1);
    expect(r.dozer.winchExtras[0].slack).toBe(Z.hookSlack);
  });

  it('thrown off the shield, he comes down clear of the cabin and the dozer', () => {
    const r = rig();
    const c = r.z.station.layout.cabin;
    r.dozer.boxDistance = (x, z) => Math.max(0, Math.hypot(x - 0, z - 5) - 2);
    for (const [x, z] of [[4, -2], [6, -4], [0, 5], [-3, 0]]) {
      const at = r.z.settle({ x, z });
      expect(Math.abs(at.x - c.x) > c.halfW + 1.2 || Math.abs(at.z - c.z) > c.halfD + 1.2).toBe(true);
      expect(r.dozer.boxDistance(at.x, at.z)).toBeGreaterThan(1.3);
    }
  });

  it('a fight left unfinished starts again from the flares; a finished one stays done', () => {
    const r = rig(['dozerHome', 'zapperStarted', 'mothmanHooked']);
    expect(r.z.state).toBe('idle');
    expect(r.set.has('zapperStarted')).toBe(false);
    const done = rig(['dozerHome', 'zapperStarted', 'mothmanHooked', 'mothmanZapped']);
    expect(done.z.state).toBe('done');
    done.tick(1);
    expect(done.z.hud.prompt).toBe('');
  });
});

describe('its data', () => {
  it('lines, flags and the two scenes', () => {
    for (const id of ['zapper.come.junie', 'zapper.hooked.wyatt', 'zapper.fence.wyatt', 'zapper.after.ellen', 'zapper.after.ellen2']) expect(lineById.get(id)?.draft).toBe(true);
    for (const l of dialogue.lines) if (l.next) expect(lineById.has(l.next)).toBe(true);
    const flags = progress.flags.map((f) => f.id);
    for (const f of ZAPPER_FLAGS) expect(flags).toContain(f);
    for (const id of ['zapper.flares', 'zapper.fence']) {
      const s = cutscenes.cutscenes.find((c) => c.id === id);
      expect(s.duration).toBeLessThan(9);
      for (const e of s.tracks) {
        expect(e.at).toBeLessThanOrEqual(s.duration);
        if (e.do === 'line') expect(lineById.has(e.line)).toBe(true);
      }
    }
  });
});
