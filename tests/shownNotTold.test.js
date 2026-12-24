// Dec 22: the text audit's picks (docs/TEXT_AUDIT.md): what's shown now instead of written, and the mechanics it changed.
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { SearchLids, lidOpen, lidPlace, nearLids } from '../src/render/SearchLids.js';
import { BatteryTray } from '../src/render/batteryTray.js';
import { Vehicles } from '../src/world/Vehicles.js';
import { Witch } from '../src/ai/Witch.js';
import { Weapons } from '../src/player/Weapons.js';
import { Ambience, ambienceState } from '../src/audio/Ambience.js';
import { stationLayout } from '../src/base/stationLayout.js';
import campsite from '../src/data/campsite.json';
import gasStation from '../src/data/gasStation.json';
import pruittFarm from '../src/data/pruittFarm.json';
import outpost from '../src/data/outpost.json';

describe('what can be searched stands a little open', () => {
  const frame = { x: 100, z: 50, radius: 20, yaw: 0, fx: 0, fz: 1, rx: -1, rz: 0 };

  it('every lid in the data is by the search it belongs to, and a kind there is', () => {
    let n = 0;
    for (const place of [campsite, gasStation, pruittFarm, outpost]) {
      for (const s of place.searches) {
        if (!s.ajar) continue;
        n++;
        expect(['box', 'drawer', 'door'], s.id).toContain(s.ajar.kind);
        if (s.x !== undefined) expect(Math.hypot(s.ajar.x - s.x, s.ajar.z - s.z), s.id).toBeLessThan(2.2); // (the farm's go by its model's spots)
        for (const k of ['w', 'h', 'd']) expect(s.ajar[k], s.id).toBeGreaterThan(0);
      }
    }
    expect(n).toBeGreaterThan(14);
  });

  it('is ajar till searched, then left wide; one searched before a load is wide at once', () => {
    const scene = new THREE.Scene();
    const lids = new SearchLids();
    const list = ['a', 'b', 'c'].map((id, i) => ({ id, ajar: { kind: ['box', 'drawer', 'door'][i], x: i, y: 0, z: 0, yaw: 0, w: 0.5, h: 0.3, d: 0.4, color: 0x333333 } }));
    lids.init(scene, [...list, { id: 'none' }], lidPlace(frame, () => 7), (id) => id === 'c');
    expect(lids.lids.map((l) => l.t)).toEqual([0, 0, 1]);
    const searched = new Set(['c']);
    lids.update(0.1, (id) => searched.has(id));
    expect(lids.lids[0].hinge.rotation.x).toBeCloseTo(-lidOpen('box', 0));
    expect(lidOpen('box', 0)).toBeGreaterThan(0);
    searched.add('a');
    for (let i = 0; i < 10; i++) lids.update(0.1, (id) => searched.has(id));
    expect(lids.lids[0].hinge.rotation.x).toBeCloseTo(-lidOpen('box', 1));
    expect(lids.lids[1].hinge.position.z).toBeCloseTo(lidOpen('drawer', 0) * 0.4);
    expect(lidOpen('box', 1)).toBeGreaterThan(lidOpen('box', 0) * 3);
    lids.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('is only drawn near its place', () => {
    expect(nearLids({ x: 100, z: 60 }, frame)).toBe(true);
    expect(nearLids({ x: 400, z: 60 }, frame)).toBe(false);
  });

  it("a car's doors and boot too, unless it's a wreck", () => {
    const vs = Object.create(Vehicles.prototype);
    const refresh = vi.fn();
    Object.assign(vs, { vc: config.vehicles, renderer: { refresh } });
    const car = (o) => ({ opened: { door: false, door2: false, boot: false }, searched: { door: false, boot: false }, bonnetUp: false, wrecked: false, open: { door: 0, door2: 0, boot: 0, bonnet: 0 }, ...o });
    const run = (v) => {
      for (let i = 0; i < 30; i++) vs.animateLids(v, 0.1);
      return v.open;
    };
    expect(run(car())).toMatchObject({ door: config.vehicles.ajar, boot: config.vehicles.ajar, door2: 0, bonnet: 0 });
    expect(run(car({ opened: { door: true, door2: false, boot: false }, searched: { door: true, boot: false } }))).toMatchObject({ door: 1, boot: config.vehicles.ajar });
    expect(run(car({ wrecked: true }))).toMatchObject({ door: 0, boot: 0 });
  });
});

describe("a car's alarm", () => {
  it('springs the hood open on the battery that stops it, and says nothing', () => {
    const vs = Object.create(Vehicles.prototype);
    const notify = vi.fn();
    Object.assign(vs, { vc: config.vehicles, bus: new EventBus(), notify, combat: { sfx: { play: vi.fn() } } });
    const v = { alarmArmed: true, hasBattery: true, bonnetUp: false, opened: {}, def: { name: 'car' } };
    vs.tripAlarm(v);
    expect(v.ringing).toBe(true);
    expect(v.bonnetUp).toBe(true);
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('the empty battery tray', () => {
  it('hangs its clamps out till a battery is fitted', () => {
    const t = new BatteryTray({ x: 1, y: 2, z: 3 });
    expect([t.loose.visible, t.battery.visible]).toEqual([true, false]);
    t.setFitted(true);
    expect([t.loose.visible, t.battery.visible]).toEqual([false, true]);
    t.dispose();
  });
});

describe('the quad on Day 1', () => {
  it('stands out in the yard, clear of everything, between the tower and the gate', () => {
    const L = stationLayout({ x: 0, z: 0, radius: 40, key: 'home', cluster: true }, { heightAt: () => 0, cliffZ: () => -400, geo: { cliff: { walkMargin: 1 } } }, config.station.layout);
    const q = L.quadOut;
    expect(q.z).toBeGreaterThan(L.tower.z);
    expect(q.z).toBeLessThan(L.gate.mid.z);
    expect(Math.hypot(q.x - L.centre.x, q.z - L.centre.z)).toBeLessThan(L.radius - 4);
    expect(Math.hypot(q.x - L.tower.x, q.z - L.tower.z)).toBeGreaterThan(5);
    expect(Math.hypot(q.x - L.turretPad.x, q.z - L.turretPad.z)).toBeGreaterThan(3.5);
    expect(Math.hypot(q.x - L.tower.ladder.x, q.z - L.tower.ladder.z)).toBeLessThan(16);
    // Dec 24 (Aaron: "turned around so that you can drive out the gate"): straight ahead of it is the gate, and nothing's in the way.
    const far = Math.hypot(L.gate.mid.x - q.x, L.gate.mid.z - q.z);
    const ahead = { x: -Math.sin(q.heading), z: -Math.cos(q.heading) };
    expect(Math.hypot(q.x + ahead.x * far - L.gate.mid.x, q.z + ahead.z * far - L.gate.mid.z)).toBeLessThan(0.01);
    for (const o of [L.turretPad, L.fenceBox]) expect(Math.abs((o.x - q.x) * ahead.z - (o.z - q.z) * ahead.x)).toBeGreaterThan(config.quad.radius + 0.8);
  });
});

describe('the witch before the checkpoint', () => {
  const witch = (o = {}) => {
    const w = Object.create(Witch.prototype);
    const bus = new EventBus();
    const events = [];
    for (const e of ['enemy:hit', 'witch:hurt', 'witch:shrugged', 'witch:killed']) bus.on(e, () => events.push(e));
    Object.assign(w, { bus, final: false, health: 100, x: 3, y: 0, z: 0, state: 'attacking', mode: 'hex', action: null, player: { position: { x: 0, z: 0 } }, setMode(m) { this.mode = m; }, react: vi.fn(), unhurt: () => true, events, ...o });
    Object.defineProperty(w, 'targetable', { value: true });
    return w;
  };

  it('takes no harm, shows no wound, and comes at him', () => {
    const w = witch();
    expect(w.takeHit(60, 'head', 'rifle', { x: 3, y: 1, z: 0 }, { x: 0, z: 0 })).toBe(false);
    expect(w.health).toBe(100);
    expect(w.events).toEqual(['witch:shrugged']);
    expect(w.mode).toBe('rush');
  });

  it('is told where he is by it, if she was busy', () => {
    const w = witch({ state: 'ritual' });
    w.takeHit(60, 'head', 'rifle', { x: 3, y: 1, z: 0 });
    expect(w.react).toHaveBeenCalled();
  });

  it('comes on even from the middle of a casting: the first shot never looks as if it drove her back', () => {
    const w = witch({ mode: 'retreat', action: 'summon' });
    w.takeHit(60, 'head', 'rifle', { x: 3, y: 1, z: 0 }, { x: 0, z: 0 });
    expect(w.mode).toBe('rush');
    expect(w.action).toBe('summon');
  });

  it('can be hurt again past it, and always in the last fight', () => {
    expect(witch({ unhurt: () => false }).shrugs).toBe(false);
    expect(witch({ final: true }).shrugs).toBe(false);
    expect(witch().shrugs).toBe(true);
  });
});

describe('RB past an empty gun', () => {
  it('goes by it, and stops on it again once it has rounds', () => {
    const w = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, null, new EventBus());
    w.init({}, {}, {}, null);
    for (const id of ['shovel', 'rifle', 'shotgun']) w.take(id);
    const empty = (id, on) => {
      const s = w.states[id];
      s.mag = on ? 0 : 1;
      for (const p of Object.values(s.typePools)) p.rounds = 0;
    };
    w.selectId('shovel');
    empty('rifle', true);
    empty('shotgun', false);
    w.rotate(1);
    expect(w.id).toBe('shotgun');
    empty('rifle', false);
    w.selectId('shovel');
    w.rotate(1);
    expect(w.id).toBe('rifle');
  });
});

describe('by a sigil', () => {
  it('the background drops away, and comes back when it is gone', () => {
    const level = vi.fn();
    const a = new Ambience(config.ambience, { ready: true, files: { sfx: {} }, loop: () => ({ level, stop() {} }) }, null);
    const run = (hushed) => a.update(0.1, ambienceState({ running: true, clock: { phase: 'day', phaseProgress: 0.5 }, muffled: 1, quietStyles: [], listener: { x: 0, z: 0 }, hushed }));
    run(false);
    expect(level.mock.lastCall[0]).toBeCloseTo(config.ambience.bedVolume);
    run(true);
    expect(level.mock.lastCall[0]).toBeCloseTo(config.ambience.bedVolume * config.ambience.sigilHush.level);
    run(false);
    expect(level.mock.lastCall[0]).toBeCloseTo(config.ambience.bedVolume);
  });
});
