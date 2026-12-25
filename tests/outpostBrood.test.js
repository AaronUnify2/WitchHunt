// The outpost's soldiers and its cocoons (Dec 25, docs/OUTPOST_PLAN.md): encounters/OutpostGarrison.js and Brood.js,
// what the machine gun does to the dead (EnemyManager.setDin, ZombieBrain), the brush to the truck, and the moths that
// climb out (ai/Moths.js).
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import outpost from '../src/data/outpost.json';
import { EventBus } from '../src/core/EventBus.js';
import { Garrison } from '../src/encounters/OutpostGarrison.js';
import { Brood, hatchGap, goesToLamp } from '../src/encounters/Brood.js';
import { broodLayout } from '../src/world/broodLayout.js';
import { Outpost } from '../src/encounters/Outpost.js';
import { frameToWorld } from '../src/world/clearingFrame.js';
import * as THREE from 'three';
import { Moths } from '../src/ai/Moths.js';
import { Rng } from '../src/core/Rng.js';
import { makeMap, makeGround } from './mapFixture.js';

const gc = config.outpost.garrison;
const bc = config.outpost.brood;
const map = makeMap(1234);
const frame = Outpost.frame(map);

function men() {
  const g = new Garrison(gc, outpost);
  const out = [];
  const sent = [];
  g.init({
    frame,
    enemies: {
      spawnZombie: (x, z, o) => (out.push({ x, z, alive: true, mode: o.mode, authored: o.authored, linger: o.linger, heard: null }), out.at(-1)),
      brain: { chase: (z, x, zz) => ((z.mode = 'chase'), sent.push({ z, x, zz })) },
    },
  });
  return { g, out, sent };
}
const at = (x, z) => frameToWorld(frame, x, z);

describe('the soldiers at their posts', () => {
  it('stand clear of the barricade, the cocoons and the gun, and their eyes are duller till one goes for him', () => {
    const { g, out } = men();
    g.send();
    expect(out).toHaveLength(outpost.garrison.posts.length);
    expect(out.length).toBeGreaterThanOrEqual(20);
    expect(out[0].linger.unaware).toBeLessThan(1);
    const pit = outpost.staging.gunPit;
    const c9 = outpost.compound.containers.find((c) => c.kind === 'brood');
    for (const [x, z] of outpost.garrison.posts) {
      expect(Math.abs(z - outpost.barricade.z)).toBeGreaterThan(1.5);
      expect(Math.hypot(x - pit.x, z - pit.z)).toBeGreaterThan(pit.r + 0.8);
      expect(Math.hypot(x - (c9.x - 5), z - c9.z)).toBeGreaterThan(5);
    }
  });

  it('come on in lots after a noise from far off, the nearest first; and the last few come looking for him', () => {
    const { g, out, sent } = men();
    g.send();
    const p = at(-30, -20);
    for (const z of out) z.heard = { ...p };
    g.update(0.1, p, 36, false);
    expect(sent).toHaveLength(gc.lot.size);
    const d = (z) => Math.hypot(z.x - p.x, z.z - p.z);
    const far = Math.max(...sent.map((s) => d(s.z)));
    expect(out.filter((z) => z.mode !== 'chase').every((z) => d(z) >= far)).toBe(true);
    g.update(gc.lot.every + 0.1, p, 36, false);
    expect(sent).toHaveLength(gc.lot.size * 2);
    // Down to the last few: they come to him.
    for (const z of out.slice(gc.last.count)) g.onKilled(z);
    out.forEach((z) => ((z.mode = 'linger'), (z.heard = null)));
    sent.length = 0;
    g.update(0.1, p, 36, false);
    expect(sent).toHaveLength(gc.last.count);
  });

  it('a silent round trip: none of them stirs, however few are left', () => {
    const { g, out, sent } = men();
    g.send();
    for (const z of out.slice(2)) g.onKilled(z);
    for (let t = 0; t < 200; t++) g.update(1, at(-20, -18), 27, false);
    expect(sent).toHaveLength(0);
    expect(g.left).toBe(2);
  });

  it('the ones behind the barricade go round to the gun by a gap in it', () => {
    const { g } = men();
    const gun = at(outpost.staging.gunPit.x, outpost.staging.gunPit.z);
    const z = { ...at(2, 14) };
    const line = outpost.barricade.z;
    let through = false;
    for (let t = 0; t < 400; t++) {
      const to = g.via(z, gun);
      if (!to) {
        through = true;
        break;
      }
      const d = Math.hypot(to.x - z.x, to.z - z.z);
      z.x += ((to.x - z.x) / d) * 0.1;
      z.z += ((to.z - z.z) / d) * 0.1;
      const lx = (z.x - frame.x) * frame.rx + (z.z - frame.z) * frame.rz;
      const lz = (z.x - frame.x) * frame.fx + (z.z - frame.z) * frame.fz;
      if (Math.abs(lz - line) < 0.4) expect(outpost.garrison.gaps.some((x) => Math.abs(x - lx) < 1.2)).toBe(true);
    }
    expect(through).toBe(true);
    expect(g.via(at(-3, -10), gun)).toBeNull();
  });
});

describe('the brush from the tear to the truck', () => {
  it('hides him all the way from the wood to the truck by the gun, and not at the gun', () => {
    const ground = makeGround(1234);
    const brush = map.clearings.find((c) => c.brush)?.brush;
    expect(brush?.length).toBeGreaterThanOrEqual(3);
    for (const [x, z] of [[-26, -21.5], [-23, -20.5], [-20.5, -18.5], [-18.6, -17.4]]) {
      const w = at(x, z);
      expect(ground.undergrowthAt(w.x, w.z), `${x},${z}`).toBeGreaterThan(0.4);
    }
    // And on, to where he can watch the gun past the truck's nose, well out of its blast.
    const seat = at(-14.6, -25.6);
    expect(ground.undergrowthAt(seat.x, seat.z)).toBeGreaterThan(0.4);
    const pit = outpost.staging.gunPit;
    expect(Math.hypot(pit.x + 14.6, pit.z + 25.6)).toBeGreaterThan(config.outpost.turret.blast.radius + 6);
    const gun = at(-8.5, -13);
    expect(ground.brushAt(gun.x, gun.z)).toBe(0);
  });
});

// ---- the brood ----

function heap({ lamps = [], torch = false } = {}) {
  const bus = new EventBus();
  const player = { position: { x: 0, y: 0, z: -12 } };
  const moths = {
    list: [],
    pace: null,
    lampFor: null,
    of: () => moths.list,
    hatch(pt, group) {
      const m = { i: moths.list.length, group, target: { takeHit: () => (moths.list = moths.list.filter((q) => q !== m)) } };
      moths.list.push(m);
      return m;
    },
    setLamps(fn) {
      moths.lampFor = fn;
    },
  };
  const b = new Brood(bc, bus);
  const extraTargets = [];
  const spots = broodLayout().map((c) => ({ x: c.x, y: c.y + 1, z: c.z, out: { x: 0, z: 1 }, exit: null }));
  b.init(spots, { moths, player, combat: { weapons: { extraTargets } }, noiseOf: (id) => config.weapons[id]?.noise ?? 0, lamps: () => lamps, flashlight: () => torch });
  const step = (s, each) => {
    for (let t = 0; t < s; t += 0.1) {
      b.update(0.1);
      each?.();
    }
  };
  return { b, bus, moths, player, extraTargets, step };
}

describe('the cocoons at C-9', () => {
  it('are two dozen, asleep till something makes a noise near them', () => {
    const { b, bus, player, step } = heap();
    expect(b.cocoons.length).toBe(24);
    step(120);
    expect(b.state).toBe('asleep');
    player.position.z = 60;
    bus.emit('weapon:fired', { id: 'rifle' });
    step(20);
    expect(b.state).toBe('asleep'); // a shot from the grass doesn't
    player.position.z = 12;
    bus.emit('weapon:fired', { id: 'rifle' });
    step(bc.quiet);
    expect(b.state).toBe('awake');
  });

  it('hatch one after another, quicker as it goes, never more than eight in the air, and none if he goes', () => {
    expect(hatchGap(0, bc)).toBe(bc.every[0]);
    expect(hatchGap(bc.over, bc)).toBe(bc.every[1]);
    expect(hatchGap(3, bc)).toBeLessThan(hatchGap(1, bc));
    const { b, moths, player, step } = heap();
    b.wake();
    step(bc.quiet - 0.3);
    expect(moths.list).toHaveLength(0);
    step(1);
    expect(moths.list).toHaveLength(1);
    // The next is already shaking before it goes.
    let before = 0;
    while (moths.list.length < 2) {
      before = b.next[0].stir;
      step(0.05);
    }
    expect(before).toBeGreaterThan(0.7);
    let most = 0;
    step(90, () => (most = Math.max(most, moths.list.length)));
    expect(most).toBe(bc.most);
    player.position.z = 400;
    moths.list = [];
    step(30);
    expect(moths.list).toHaveLength(0);
  });

  it('is over once every one has hatched or burst and nothing is left flying', () => {
    const { b, bus, moths, step } = heap();
    let done = null;
    bus.on('brood:done', (e) => (done = e));
    b.wake();
    step(bc.quiet + 24 * bc.every[0], () => (moths.list = []));
    expect(b.hatched).toBe(24);
    expect(b.done).toBe(true);
    expect(done.burned).toBe(false);
    expect(moths.pace).toBeNull();
    expect(moths.lampFor).toBeNull();
  });

  it('one bursts to a shot, and the rest know about it', () => {
    const { b, extraTargets, moths, step } = heap();
    const targets = extraTargets[0].group;
    expect(targets.filter((t) => t.targetable)).toHaveLength(24);
    targets[5].takeHit(config.weapons.rifle.damage);
    expect(b.whole).toBe(23);
    expect(targets[5].targetable).toBe(false);
    expect(moths.list).toHaveLength(0);
    step(bc.quiet);
    expect(b.state).toBe('awake');
  });

  it('a blast in the heap takes the lot, and the ones in the air with it; one far off does not', () => {
    const { b, bus, moths, step } = heap();
    b.wake();
    step(bc.quiet + 20);
    expect(moths.list.length).toBeGreaterThan(1);
    bus.emit('explosion', { x: b.middle.x + 40, z: b.middle.z, radius: 8 });
    expect(b.whole).toBeGreaterThan(10);
    const spot = b.spots[2];
    expect(b.near(spot.x + 1, spot.z + 1)).toBe(true);
    bus.emit('explosion', { x: spot.x + 1, z: spot.z + 1, radius: config.explosives.radius });
    expect(b.whole).toBe(0);
    expect(moths.list).toHaveLength(0);
    expect(b.done && b.burned).toBe(true);
    expect(b.near(spot.x, spot.z)).toBe(false);
  });

  it('can be burnt asleep, by a careful player', () => {
    const { b, bus } = heap();
    bus.emit('explosion', { x: b.middle.x, z: b.middle.z, radius: config.explosives.radius });
    expect(b.done).toBe(true);
    expect(b.hatched).toBe(0);
  });

  it('go to the light: most of them with his torch off, fewer with it on, none with the lamps dark', () => {
    const share = (lit, torch) => Array.from({ length: 200 }, (_, i) => goesToLamp(i, lit, torch, bc.lamps)).filter(Boolean).length / 200;
    expect(share(false, false)).toBe(0);
    expect(share(true, false)).toBeCloseTo(bc.lamps.share, 1);
    expect(share(true, true)).toBeCloseTo(bc.lamps.torchShare, 1);
    const lit = heap({ lamps: [{ x: 60, y: 5, z: 0 }, { x: 10, y: 5, z: 0 }] });
    expect(lit.b.lampOf({ i: 0, group: 'brood' })).toMatchObject({ x: 10 });
    expect(lit.b.lampOf({ i: 0, group: 'farm' })).toBeNull(); // (another swarm's no business of theirs)
  });

  it('saves what is left of them', () => {
    const { b, step } = heap();
    b.wake();
    step(bc.quiet + 8);
    const s = JSON.parse(JSON.stringify(b.saveState()));
    const q = heap();
    q.b.loadState(s);
    expect(q.b.whole).toBe(b.whole);
    q.step(bc.quiet + 0.5);
    expect(q.b.state).toBe('awake');
    q.b.burn();
    const r = heap();
    r.b.loadState(JSON.parse(JSON.stringify(q.b.saveState())));
    expect(r.b.done && r.b.burned).toBe(true);
  });
});

describe('a moth out of a cocoon', () => {
  it('climbs out, takes the air, and can be shot down; a lamp keeps it off him', () => {
    const player = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    let hurt = 0;
    const m = new Moths(config, new EventBus());
    m.init({ scene: new THREE.Scene(), player, combat: { hurtPlayer: (d) => (hurt += d), enemies: { living: [] }, weapons: { extraTargets: [] }, colliders: null }, ground: { heightAt: () => 0 }, sfx: { play() {} }, notify() {}, rng: new Rng('t') });
    m.setLamps(() => ({ x: 30, y: 5, z: 0 }));
    const one = m.hatch({ x: 12, y: 1.5, z: 0, facing: 0 }, 'brood');
    expect(one.state).toBe('hatch');
    expect(m.of('brood')).toHaveLength(1);
    const run = (s) => {
      for (let t = 0; t < s; t += 1 / 30) m.update(1 / 30, true);
    };
    run(config.spikes.moths.hatchSeconds + 0.2);
    expect(one.state).toBe('fly');
    run(25);
    expect(Math.hypot(one.x - 30, one.z)).toBeLessThan(8);
    expect(hurt).toBe(0);
    m.setLamps(null);
    run(40);
    expect(hurt).toBeGreaterThan(0);
    one.target.takeHit(1e6);
    run(1);
    expect(m.of('brood')).toHaveLength(0);
  });
});
