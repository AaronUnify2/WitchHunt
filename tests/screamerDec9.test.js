// Dec 9 (the Act One rework, Aaron's picks; DESIGN.md "Act One enemy rework"): the Screamer's dead rise where Tom
// is, never inside the fence, and hits from mid range no longer put its scream back.
import { describe, it, expect } from 'vitest';
import { Screamers } from '../src/ai/Screamers.js';
import { EventBus } from '../src/core/EventBus.js';
import { config } from '../src/config.js';

const R = 28;
const centre = { x: 0, z: 0 };

function setup(px, pz, { sx = 0, sz = 80, platform = null, cfg = config } = {}) {
  const bus = new EventBus();
  const z = { alive: true, x: sx, z: sz, health: 800 };
  const raised = [];
  const chased = [];
  let marched = 0;
  const enemies = {
    living: [],
    spawnZombie: () => z,
    spawnPlanned: (plan, x, zz, o) => {
      const q = { alive: true, x, z: zz, mode: o.mode };
      raised.push(q);
      o.out.push(q);
      return 1;
    },
    formMarch: (list) => (marched += list.length),
    brain: { chase: (q) => chased.push(q), reset() {} },
  };
  const s = new Screamers(cfg, bus);
  const player = { position: { x: px, y: 0, z: pz }, platform, push() {}, shake() {} };
  s.init({ enemies, world: { variantMixAt: () => ({ citizen: 1 }) }, station: { layout: { centre, radius: R } }, player, sfx: null });
  const e = s.spawn(sx, sz);
  return { s, e, z, bus, raised, chased, marched: () => marched };
}

const scream = (t) => t.s.update(config.screamer.first + 0.1, true);

describe('the Screamer, Dec 9: where its dead rise', () => {
  it('outside the fence: in a ring round Tom, to his sides and behind him, and they come for him', () => {
    const t = setup(0, 50); // Tom 30 m from it (at 0, 80), outside the fence
    for (let i = 0; i < 6; i++) {
      t.e.t = 0;
      t.e.calls = 0;
      t.s.update(0.01, true);
    }
    const { ring, front } = config.screamer.rise;
    expect(t.raised.length).toBeGreaterThan(0);
    for (const q of t.raised) {
      const d = Math.hypot(q.x - 0, q.z - 50);
      expect(d).toBeGreaterThanOrEqual(ring[0] - 0.01);
      expect(d).toBeLessThanOrEqual(ring[1] + 0.01);
      // Never in front of him (between him and it): the angle off the line to it is past `front`.
      const toIt = Math.atan2(0, 80 - 50);
      const toQ = Math.atan2(q.x, q.z - 50);
      const off = Math.abs(Math.atan2(Math.sin(toQ - toIt), Math.cos(toQ - toIt)));
      expect(off).toBeGreaterThanOrEqual((front * Math.PI) / 180 - 0.01);
      expect(q.mode).toBe('chase');
      // ...and never inside the fence.
      expect(Math.hypot(q.x, q.z)).toBeGreaterThanOrEqual(R);
    }
    expect(t.chased.length).toBe(t.raised.length);
  });

  it('Tom just outside the wire: points that would land inside the fence are pushed out past it', () => {
    const t = setup(0, R + 1, { sz: R + 40 }); // behind him is the fence
    for (let i = 0; i < 8; i++) {
      t.e.t = 0;
      t.e.calls = 0;
      t.s.update(0.01, true);
    }
    for (const q of t.raised) expect(Math.hypot(q.x, q.z)).toBeGreaterThanOrEqual(R + config.screamer.rise.fenceMargin - 0.01);
  });

  it('inside the fence (or up the tower): outside the wire nearest him, marching on the station', () => {
    for (const at of [
      [0, 10],
      [11, 0], // the tower's spot
    ]) {
      const t = setup(at[0], at[1], { sz: 70, platform: at[0] === 11 ? { x: 11, z: 0, y: 9, half: 1.7 } : null });
      scream(t);
      const { out, spread } = config.screamer.rise.wire;
      const a0 = Math.atan2(at[0], at[1]);
      expect(t.raised.length).toBe(config.screamer.calls);
      for (const q of t.raised) {
        const m = Math.hypot(q.x, q.z);
        expect(m).toBeGreaterThanOrEqual(R + out[0] - 0.01);
        expect(m).toBeLessThanOrEqual(R + out[1] + 0.01);
        const a = Math.atan2(q.x, q.z);
        expect(Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0)))).toBeLessThanOrEqual((spread * Math.PI) / 180 + 0.01);
        expect(q.mode).toBe('march');
      }
      expect(t.chased).toHaveLength(0);
      expect(t.marched()).toBe(config.screamer.calls);
    }
  });
});

describe('the Screamer, Dec 9: hits and its scream', () => {
  it('hits from mid range no longer put its scream back', () => {
    const t = setup(0, 50);
    const before = t.e.t;
    t.bus.emit('enemy:hit', { zombie: t.z });
    expect(t.e.t).toBe(before);
  });

  it('with hitDelayWithin set, only close hits do', () => {
    const cfg = { ...config, screamer: { ...config.screamer, hitDelayWithin: 15 } };
    const far = setup(0, 50, { cfg }); // 30 m off
    const b1 = far.e.t;
    far.bus.emit('enemy:hit', { zombie: far.z });
    expect(far.e.t).toBe(b1);
    const close = setup(0, 68, { cfg }); // 12 m off (outside wakeAt, so it's still screaming)
    const b2 = close.e.t;
    close.bus.emit('enemy:hit', { zombie: close.z });
    expect(close.e.t).toBeGreaterThan(b2);
  });
});
