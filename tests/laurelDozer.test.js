// Dec 27: the army's dozer at Laurel Gap (encounters/LaurelDozer.js), and who has it till Part Two.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { LaurelDozer } from '../src/encounters/LaurelDozer.js';
import { CordonDozer } from '../src/encounters/CordonDozer.js';
import progressData from '../src/data/progress.json';
import { roadNorthLayout } from '../src/world/roadNorth.js';
import { makeMap } from './mapFixture.js';

const layout = makeMap(1).roadNorth;

function rig(flags = []) {
  const bus = new EventBus();
  bus.init();
  const set = new Set(flags);
  const progress = { has: (f) => set.has(f), setFlag: (f, v = true) => (v ? set.add(f) : set.delete(f)) };
  const dozer = {
    stored: true, riding: false, locked: false, x: 0, z: 0, heading: 0, lamp: false, puffs: 0,
    place(x, z, heading) { Object.assign(this, { x, z, heading, stored: false }); },
    reset() { this.stored = true; this.riding = false; },
    setLamp(on) { this.lamp = on; },
    puff() { this.puffs++; },
    boxDistance: () => 99,
  };
  const heard = [];
  const player = { position: { x: 0, z: 0 } };
  const site = { place: { x: 500, z: 500, yaw: 0 }, spots: { dozer: { x: 510, z: 500 }, box: { x: 0, z: 0 }, battery: { x: 0, z: 0 } }, setBattery() {}, toWorld: (x, z) => ({ x, z }) };
  bus.on('player:respawned', () => dozer.reset()); // (the Dozer's own)
  const cordon = new CordonDozer(config, bus);
  cordon.init({ lent: () => !set.has('planeDone'), site, dozer, player, progress, sfx: { play() {} } });
  const laurel = new LaurelDozer(config, bus);
  laurel.init({ layout, dozer, player, progress, sfx: { parkedEngine: (v, k) => heard.push(k) } });
  const run = (s) => {
    for (let i = 0; i < s * 20; i++) {
      laurel.update(0.05, true);
      cordon.update(0.05, null, true, false);
    }
  };
  return { bus, set, dozer, cordon, laurel, player, heard, run };
}

describe("the army's dozer at Laurel Gap", () => {
  it('is not there till he is sent to the tunnel, nor at the cordon', () => {
    const r = rig();
    r.run(1);
    expect(r.dozer.stored).toBe(true);
    r.set.add('tunnelCall');
    r.run(0.1);
    expect(r.dozer.stored).toBe(false);
    expect([r.dozer.x, r.dozer.z]).toEqual([layout.dozer.x, layout.dozer.z]);
    expect(r.dozer.lamp).toBe(true);
  });

  it('stands there running, heard and smoking as he comes near; no use till the Pile is dead', () => {
    const r = rig(['tunnelCall']);
    Object.assign(r.player.position, { x: layout.dozer.x + 200, z: layout.dozer.z });
    r.run(1);
    expect(r.heard.at(-1)).toBe(0);
    expect(r.dozer.puffs).toBe(0);
    r.player.position.x = layout.dozer.x + 10;
    r.run(2);
    expect(r.heard.at(-1)).toBeGreaterThan(0.3);
    expect(r.dozer.puffs).toBeGreaterThan(2);
    expect(r.dozer.locked).toBe(true);
    r.set.add('tunnelCleared');
    r.run(0.1);
    expect(r.dozer.locked).toBe(false);
  });

  it('is his once he has driven it: where he left it, over a respawn, and quiet; the cordon has no say', () => {
    const r = rig(['tunnelCall', 'tunnelCleared']);
    r.dozer.riding = true;
    r.bus.emit('dozer:mounted');
    expect(r.set.has('laurelDozer')).toBe(true);
    expect(r.set.has('dozerTaken')).toBe(false);
    expect(r.heard.at(-1)).toBe(0);
    Object.assign(r.dozer, { x: 33, z: 44, heading: 1, riding: false });
    r.run(0.1);
    r.bus.emit('player:respawned');
    expect(r.dozer.stored).toBe(false);
    expect([r.dozer.x, r.dozer.z, r.dozer.heading]).toEqual([33, 44, 1]);
    expect(r.dozer.locked).toBe(false);
  });

  it("goes back to the cordon's camp, locked, as Part Two begins", () => {
    const r = rig(['tunnelCall', 'tunnelCleared', 'laurelDozer']);
    r.run(0.1);
    r.set.add('planeDone');
    r.run(0.1);
    expect([r.dozer.x, r.dozer.z]).toEqual([510, 500]);
    expect(r.dozer.locked).toBe(true);
    r.bus.emit('player:respawned');
    expect(r.dozer.x).toBe(510);
  });

  it('its flag is a story flag (saved)', () => {
    expect(progressData.flags.some((f) => f.id === 'laurelDozer')).toBe(true);
    expect(typeof roadNorthLayout).toBe('function');
  });
});
