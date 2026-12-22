// The mega night (encounters/MegaNight.js; docs/PART_TWO_PLAN.md): eight waves, straight after the ship's core goes in.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { MegaNight, waveCount, megaTotal, nextWave, megaOver, bearingOf, MEGA_FLAGS } from '../src/encounters/MegaNight.js';
import { laterFlags } from '../src/debug/storyStart.js';
import dialogue from '../src/data/dialogue.json';
import progress from '../src/data/progress.json';
import cutscenes from '../src/data/cutscenes.json';

const M = config.megaNight;

describe('the plan', () => {
  it('is eight waves, over 200 of the dead, each new kind on its own before they mix, and the Pile last', () => {
    expect(M.waves.length).toBe(8);
    expect(megaTotal(M.waves)).toBeGreaterThan(200);
    const first = (k) => M.waves.findIndex((w) => w[k]);
    const kinds = ['riot', 'throwers', 'hollows', 'screamers'];
    const at = kinds.map(first);
    expect(new Set(at).size).toBe(kinds.length); // never two new things at once
    expect(first('riot')).toBeGreaterThan(0); // and it opens with ones he knows
    expect(M.waves.findIndex((w) => w.pile)).toBe(M.waves.length - 1);
    expect(M.waves.filter((w) => w.breath).length).toBe(1);
    expect(waveCount(M.waves[0])).toBe(35);
  });

  it('sends the next when few are left, never straight away, or when it has been long enough', () => {
    expect(nextWave({ t: 20, left: 3, m: M })).toBe(true);
    expect(nextWave({ t: 2, left: 0, m: M })).toBe(false);
    expect(nextWave({ t: 20, left: 25, m: M })).toBe(false);
    expect(nextWave({ t: M.most, left: 25, m: M })).toBe(true);
  });

  it('ends only when the Pile and the last of them are down', () => {
    const base = { sent: 8, waves: 8, pile: false, left: 2, endLeft: 3 };
    expect(megaOver(base)).toBe(true);
    expect(megaOver({ ...base, pile: true })).toBe(false);
    expect(megaOver({ ...base, left: 9 })).toBe(false);
    expect(megaOver({ ...base, sent: 7 })).toBe(false);
  });

  it("knows the side of the station he isn't on", () => {
    const ctx = { gate: 0.5, tom: 1, rng: () => 0.5 };
    expect(bearingOf('gate', ctx)).toBe(0.5);
    expect(Math.cos(bearingOf('far', ctx) - 1)).toBeCloseTo(-1);
    expect(Math.sin(bearingOf('left', ctx) - 1)).toBeCloseTo(1);
    expect(Math.sin(bearingOf('right', ctx) - 1)).toBeCloseTo(-1);
  });
});

function rig(flags = ['quadReturned']) {
  const set = new Set(flags);
  const lines = [];
  const played = [];
  const events = [];
  const handlers = {};
  const bus = { on: (e, fn) => { (handlers[e] ??= []).push(fn); }, emit: (e, p) => { events.push(e); for (const fn of handlers[e] ?? []) fn(p); } };
  const enemies = { living: [], spawnPlanned: (plan, x, z, o) => { const zb = { x: x + o.ringMin, z, alive: true, mode: o.mode }; enemies.living.push(zb); return 1; } };
  const siege = [];
  const add = (kind, x, z) => { const zb = { siege: kind, x, z, alive: true, mode: 'chase' }; siege.push(zb); enemies.living.push(zb); return zb; };
  const siegeDead = { spawn: add, clear() {} };
  const screams = [];
  const screamers = { spawn: (x, z, o) => { screams.push({ x, z, o }); return add('screamer', x, z); } };
  const siegePile = { alive: false, lastStanding: 0, started: null, start(x, z, facing, o) { this.started = { x, z, facing, o }; this.alive = true; }, stop() { this.alive = false; } };
  const clock = { phase: 'dusk', phaseElapsed: 0, currentPhase: { seconds: 100 } };
  let nights = 0;
  let dawns = 0;
  const cutscenesFake = { active: false, namedAnchors: new Map(), play: (id, o) => { played.push(id); cutscenesFake.onDone = o.onDone; return true; } };
  const player = { position: { x: 0, y: 0, z: 10 } };
  const m = new MegaNight(config, bus);
  m.init({ player, station: { layout: { centre: { x: 0, z: 0 }, radius: 28, gate: { mid: { x: 0, z: 28 } } } }, enemies, world: { variantMixAt: () => ({}) }, clock, cutscenes: cutscenesFake, screamers, siegeDead, siegePile, dialogue: { play: (id) => lines.push(id) }, progress: { has: (f) => set.has(f), setFlag: (f, on = true) => (on === false ? set.delete(f) : set.add(f)) }, skipToNight: () => { nights++; clock.phase = 'night'; clock.phaseElapsed = 0; }, skipToDawn: () => dawns++, rng: () => 0.5 });
  const tick = (s, dt = 0.25) => { for (let t = 0; t < s; t += dt) m.update(dt, true); };
  const clear = () => { enemies.living.length = 0; };
  return { m, set, lines, played, events, enemies, siege, screams, siegePile, clock, cutscenes: cutscenesFake, bus, tick, clear, player, nights: () => nights, dawns: () => dawns };
}

describe('the beat, start to end', () => {
  it('holds dusk for him till the core is in', () => {
    const r = rig();
    r.clock.phaseElapsed = 99.9;
    r.tick(1);
    expect(r.clock.phaseElapsed).toBeLessThan(99);
    const other = rig([]);
    other.clock.phaseElapsed = 99.9;
    other.tick(1);
    expect(other.clock.phaseElapsed).toBe(99.9); // only on the way home from the ship
  });

  it('the core in: the scene, then night and the first wave', () => {
    const r = rig();
    r.set.add('shipCoreFitted');
    r.bus.emit('station:shipCore');
    expect(r.played).toEqual(['mega.lit']);
    expect(r.m.holdsSaves).toBe(true);
    r.bus.emit('mega:nightfall');
    expect(r.nights()).toBe(1);
    r.cutscenes.onDone();
    expect(r.nights()).toBe(1); // once
    expect(r.m.state).toBe('night');
    r.tick(M.first + 0.5);
    expect(r.m.sent).toBe(1);
    expect(r.enemies.living.length).toBe(35);
  });

  it('goes through all eight, never dawn before the Pile is down', () => {
    const r = rig(['quadReturned', 'shipCoreFitted']);
    r.tick(M.pickUpAfter + M.first + 1); // (picked up mid-night: no scene)
    expect(r.played).toEqual([]);
    expect(r.m.sent).toBe(1);
    for (let i = 2; i <= 8; i++) {
      r.clear();
      r.clock.phaseElapsed = 99;
      r.tick(M.least + (M.waves[i - 2].breath ?? 0) + 1);
      expect(r.m.sent, `wave ${i}`).toBe(i);
      expect(r.clock.phaseElapsed).toBeLessThanOrEqual(100 - M.holdBeforeDawn);
    }
    const n = (k) => r.siege.filter((z) => z.siege === k).length;
    const sum = (k) => M.waves.reduce((t, w) => t + (w[k] ?? 0), 0);
    expect([n('riot'), n('thrower'), n('hollow'), n('screamer')]).toEqual([sum('riot'), sum('throwers'), sum('hollows'), sum('screamers')]);
    expect(r.siegePile.started.o).toEqual({ from: 'trees' });
    expect(r.siegePile.started.z).toBeLessThan(0); // across the station from him
    r.clear();
    r.tick(M.least + 5);
    expect(r.m.state).toBe('night');
    r.siegePile.alive = false;
    r.siegePile.lastStanding = 3;
    r.tick(2);
    expect(r.m.state).toBe('night');
    r.siegePile.lastStanding = 0;
    r.tick(1);
    expect(r.m.state).toBe('done');
    expect(r.dawns()).toBe(1);
    expect(r.set.has('megaNightDone')).toBe(true);
    expect(r.lines).toEqual(['mega.after.ellen']);
    expect(r.m.holdsSaves).toBe(false);
  });

  it('gives him the breath after the Hollow', () => {
    const r = rig(['quadReturned', 'shipCoreFitted']);
    r.tick(M.pickUpAfter + M.first + 1);
    const at = M.waves.findIndex((w) => w.breath) + 1;
    while (r.m.sent < at) {
      r.clear();
      r.tick(1);
    }
    r.clear();
    r.tick(M.least + M.waves[at - 1].breath - 4);
    expect(r.m.sent).toBe(at);
    r.tick(6);
    expect(r.m.sent).toBe(at + 1);
  });

  it("stands the riot dead round the Screamer, between it and the station", () => {
    const r = rig(['quadReturned', 'shipCoreFitted']);
    r.m.start();
    r.m.sent = M.waves.findIndex((w) => w.riotAt === 'screamer');
    r.m.sendWave();
    const s = r.screams[0];
    const guard = r.siege.filter((z) => z.siege === 'riot');
    expect(guard.length).toBe(6);
    for (const g of guard) {
      expect(Math.hypot(g.x - s.x, g.z - s.z)).toBeCloseTo(M.screamer.guard);
      expect(Math.hypot(g.x, g.z)).toBeLessThan(Math.hypot(s.x, s.z) + 1);
    }
  });
});

describe('its data', () => {
  it('flags, lines, the scene, start points', () => {
    const flags = progress.flags.map((f) => f.id);
    for (const f of [...MEGA_FLAGS, 'quadReturned', 'shipCoreFitted']) expect(flags).toContain(f);
    const byId = new Map(dialogue.lines.map((l) => [l.id, l]));
    for (const id of ['ship.fitted.ellen', 'mega.after.ellen', 'mega.after.ellen2']) expect(byId.get(id)?.draft).toBe(true);
    for (const l of dialogue.lines) if (l.next) expect(byId.has(l.next)).toBe(true);
    const scene = cutscenes.cutscenes.find((c) => c.id === 'mega.lit');
    expect(scene.tracks.some((t) => t.event === 'mega:nightfall')).toBe(true);
    expect(laterFlags('plan')).toContain('megaNightDone');
    expect(laterFlags('megaNight')).toContain('quadReturned');
    expect(laterFlags('megaNight')).not.toContain('shipCoreFitted');
  });
});
