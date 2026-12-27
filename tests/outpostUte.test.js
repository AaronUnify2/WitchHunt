// Dec 27: the ute at the outpost (encounters/OutpostUte.js), the engines dying near the plane (world/DyingEngines.js)
// and the one headlamp between the vehicles (world/VehicleLamp.js).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { OutpostUte } from '../src/encounters/OutpostUte.js';
import { DyingEngines } from '../src/world/DyingEngines.js';
import { VehicleLamp } from '../src/world/VehicleLamp.js';
import outpostData from '../src/data/outpost.json';
import progressData from '../src/data/progress.json';
import { clearingFrame, frameToWorld } from '../src/world/clearingFrame.js';
import { makeMap } from './mapFixture.js';

const frame = clearingFrame(makeMap(1), 'outpost', 'home');

function rig(flags = ['outpostCleared']) {
  const bus = new EventBus();
  bus.init();
  const set = new Set(flags);
  const progress = { has: (f) => set.has(f), setFlag: (f, v = true) => (v ? set.add(f) : set.delete(f)) };
  const ute = {
    stored: true, riding: false, locked: false, engineOff: false, seat: null, x: 0, z: 0, heading: 0,
    place(x, z, heading) { Object.assign(this, { x, z, heading, stored: false }); },
    reset() { Object.assign(this, { stored: true, riding: false, seat: null }); },
    swapSeat() { this.seat = this.seat === 'cab' ? 'gun' : 'cab'; },
    mount() { if (this.locked) return; this.riding = true; this.seat = 'cab'; bus.emit('ute:mounted', { seat: 'cab' }); },
    leave() { this.riding = false; this.seat = null; },
  };
  const sounds = [];
  const zombies = [];
  const enemies = { spawnZombie(x, z, o) { const zb = { x, z, alive: true, ...o }; zombies.push(zb); return zb; }, brain: { chase() {} }, alert() {} };
  const player = { position: { x: 0, z: 0 }, shake() {} };
  bus.on('player:respawned', () => ute.reset()); // (the Ute's own)
  const o = new OutpostUte(config, bus);
  o.init({ frame, ute, player, enemies, progress, sfx: { play: (n) => sounds.push(n) } });
  const run = (s, each) => {
    for (let i = 0; i < s * 20; i++) {
      o.update(0.05, true);
      each?.();
    }
  };
  return { bus, set, ute, o, sounds, zombies, run };
}
const secs = config.outpostUte.start.at(-1)[0] + 0.2;

describe('the ute at the outpost', () => {
  it('stands in the compound from the start, and is no use till the outpost is clear', () => {
    const r = rig([]);
    expect(r.ute.stored).toBe(false);
    const at = frameToWorld(frame, outpostData.ute.x, outpostData.ute.z);
    expect([r.ute.x, r.ute.z]).toEqual([at.x, at.z]);
    expect(r.ute.locked).toBe(true);
    r.set.add('outpostCleared');
    r.run(0.1);
    expect(r.ute.locked).toBe(false);
    expect(r.ute.engineOff).toBe(true);
  });

  it('is behind the barricade, clear of every post and of what else is solid there', () => {
    const { x, z } = outpostData.ute;
    expect(z).toBeGreaterThan(outpostData.barricade.z + 5);
    for (const [px, pz] of outpostData.garrison.posts) expect(Math.hypot(px - x, pz - z)).toBeGreaterThan(3);
    for (const t of outpostData.trucks) expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(6);
    for (const c of outpostData.compound.containers) expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(8);
  });

  it('turns over, catches and dies before it goes; then he is on the gun and the last wave comes', () => {
    const r = rig();
    r.ute.mount();
    expect(r.o.busy).toBe(true);
    const ran = [];
    r.run(secs, () => ran.push(!r.ute.engineOff));
    expect(r.sounds.filter((n) => n === 'uteCrank').length).toBe(3);
    expect(ran.filter((on, i) => on !== ran[i - 1] && i).length).toBe(3); // on, off, on
    expect(r.ute.engineOff).toBe(false);
    expect(r.ute.seat).toBe('gun');
    expect(r.zombies.length).toBe(config.outpostUte.rushes[0].count);
    expect(r.set.has('outpostUte')).toBe(false);
  });

  it('is his once they are all down, and stays where he leaves it', () => {
    const r = rig();
    r.ute.mount();
    r.run(60, () => r.zombies.forEach((z) => (z.alive = false)));
    expect(r.zombies.length).toBe(config.outpostUte.rushes.reduce((n, w) => n + w.count, 0));
    expect(r.set.has('outpostUte')).toBe(true);
    expect(r.o.busy).toBe(false);
    r.ute.place(70, 80, 1);
    r.run(0.1);
    r.bus.emit('player:respawned');
    expect([r.ute.x, r.ute.z, r.ute.heading, r.ute.locked, r.ute.engineOff]).toEqual([70, 80, 1, false, false]);
  });

  it('goes back, not started, if he dies or gets out before it runs', () => {
    const r = rig();
    r.ute.mount();
    r.run(secs + 2);
    r.bus.emit('player:respawned');
    expect(r.o.state).toBe('away');
    expect([r.ute.x, r.ute.engineOff]).toEqual([r.o.stand.x, true]);
    r.ute.mount();
    r.run(3);
    r.ute.leave();
    r.run(0.1);
    expect(r.o.state).toBe('away');
    expect(r.ute.engineOff).toBe(true);
  });

  it('is over with if he drives off through them, or if one is stuck somewhere', () => {
    const r = rig();
    r.ute.mount();
    r.run(secs + 1);
    r.ute.x += config.outpostUte.leaves + 5;
    r.run(0.1);
    expect(r.set.has('outpostUte')).toBe(true);
    const q = rig();
    q.ute.mount();
    q.run(secs + config.outpostUte.rushes.at(-1).at + config.outpostUte.gaveUp + 2);
    expect(q.set.has('outpostUte')).toBe(true);
  });

  it("is left alone from Part Two on, and its engine's its own", () => {
    const r = rig(['outpostCleared', 'planeDone']);
    expect(r.ute.stored).toBe(true);
    r.ute.engineOff = true;
    r.run(0.1);
    expect(r.ute.stored).toBe(true);
    expect(r.ute.engineOff).toBe(false);
    expect(progressData.flags.some((f) => f.id === 'outpostUte')).toBe(true);
  });
});

describe('the engines near the crashed plane', () => {
  const car = (x) => ({ x, z: 0, riding: true, stored: false, lampOn: true, lit: [], setLamp(on) { this.lampOn = on; this.lit.push(on); } });
  const make = (v, flags = []) => {
    const set = new Set(flags);
    const heard = [];
    const d = new DyingEngines(config);
    d.init({ site: { x: 0, z: 0 }, vehicles: [v], progress: { has: (f) => set.has(f) }, sfx: { play: (n) => heard.push(n) }, rng: () => 0.5 });
    return { d, set, heard, run: (s) => { for (let i = 0; i < s * 20; i++) d.update(0.05, true); } };
  };
  const { falters, dies } = config.dyingEngines;

  it('miss as he comes near, the lamps with them, then die for good', () => {
    const v = car(falters + 5);
    const r = make(v);
    r.run(3);
    expect(v.lit).toEqual([]);
    v.x = (falters + dies) / 2;
    r.run(6);
    expect(v.lit).toContain(false);
    expect(v.lit).toContain(true);
    v.x = dies - 1;
    r.run(0.1);
    expect([v.stalled, v.lampOn]).toEqual([true, false]);
    expect(r.heard.at(-1)).toBe('engineDies');
    v.x = dies + 3;
    r.run(1);
    expect(v.stalled).toBe(true);
  });

  it('die far enough out that he walks up to the plane, and not at the checkpoint', () => {
    expect(dies).toBeGreaterThan(config.crashedPlane.encounter.sweepDistance + 20);
    const map = makeMap(1);
    const at = (k) => map.clearings.find((c) => c.key === k);
    const gate = { x: at('outpost').x, z: at('outpost').z + at('outpost').radius };
    expect(Math.hypot(at('crashedPlane').x - gate.x, at('crashedPlane').z - gate.z)).toBeGreaterThan(falters + 15);
  });

  it('run anywhere from Part Two on', () => {
    const v = car(5);
    const r = make(v);
    r.run(0.1);
    r.set.add('planeDone');
    r.run(0.1);
    expect([v.stalled, v.missing]).toEqual([false, false]);
  });
});

describe('the one headlamp between them', () => {
  it("goes to the one he's on, the gun's before the headlamps, else to one left lit", () => {
    const scene = new THREE.Scene();
    const lamps = new VehicleLamp();
    lamps.init(scene);
    const h = { color: 0xffffff, distance: 50, angle: 30, penumbra: 0.5, decay: 1.4 };
    const lend = (x, vehicle, first) => {
      const parent = new THREE.Group();
      parent.position.x = x;
      scene.add(parent);
      return lamps.lend({ parent, h, at: [0, 1, 0], aim: [0, 0, -10], vehicle, first });
    };
    const quad = { riding: false };
    const ute = { riding: false };
    const [a, b, c] = [lend(10, quad), lend(20, ute), lend(20.5, ute, true)];
    lamps.update();
    expect(lamps.light.intensity).toBe(0);
    a.intensity = 5;
    lamps.update();
    expect([lamps.light.intensity, lamps.light.position.x]).toEqual([5, 10]);
    b.intensity = 7;
    ute.riding = true;
    lamps.update();
    expect([lamps.light.intensity, lamps.light.position.x]).toEqual([7, 20]);
    c.intensity = 3;
    lamps.update();
    expect([lamps.light.intensity, lamps.light.position.x]).toEqual([3, 20.5]);
    let lights = 0;
    scene.traverse((o) => (lights += o.isLight ? 1 : 0));
    expect(lights).toBe(1);
  });
});
