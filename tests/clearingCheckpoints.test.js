// Dec 1 (Aaron): a save as Tom comes into a clearing, a death back to it (the run's save and the checkpoint; a boss's
// cutscene plays again; silent); the tunnel saving like a clearing; and Day 3's generator call on the ride home.
import { describe, it, expect } from 'vitest';
import { ClearingWatch } from '../src/core/clearingCheckpoints.js';
import { Tunnel } from '../src/encounters/Tunnel.js';
import { PruittFarm } from '../src/encounters/PruittFarm.js';
import { config } from '../src/config.js';

const A = { id: 1, key: 'gasStation', name: 'Roadside gas station', x: 0, z: 0, radius: 20 };
const B = { id: 2, key: 'sawmill', name: 'Sawmill', x: 200, z: 0, radius: 25 };
const C = { id: 3, key: 'newPlace', name: 'Somewhere new', x: 0, z: 300, radius: 10 };

describe('clearing checkpoints (Dec 1)', () => {
  it('saves once as Tom comes into a clearing, not again till he has been well away', () => {
    const w = new ClearingWatch(config.save.clearings);
    expect(w.update(0, 40, [A, B])).toBe(null); // outside
    expect(w.update(0, 19, [A, B])).toBe(A); // in
    expect(w.update(0, 10, [A, B])).toBe(null); // still in
    expect(w.update(0, 25, [A, B])).toBe(null); // just out (within rearm)
    expect(w.update(0, 19, [A, B])).toBe(null); // back in: not again
    expect(w.update(0, 20 + config.save.clearings.rearm + 1, [A, B])).toBe(null); // well away: re-armed
    expect(w.update(0, 19, [A, B])).toBe(A); // and again
  });

  it('a different clearing saves straight away', () => {
    const w = new ClearingWatch(config.save.clearings);
    w.update(0, 0, [A, B]);
    expect(w.update(190, 0, [A, B])).toBe(B);
  });

  it('a run starting inside a clearing does not save again at once', () => {
    const w = new ClearingWatch(config.save.clearings);
    w.seed(0, 5, [A, B]);
    expect(w.update(0, 6, [A, B])).toBe(null);
  });

  it('names a clearing for the death screen, its own name when not listed', () => {
    const w = new ClearingWatch(config.save.clearings);
    expect(w.label(A)).toBe('the gas station');
    expect(w.label(C)).toBe('Somewhere new');
  });

  it('puts Tom where he came in, facing the middle', () => {
    const s = ClearingWatch.spot(A, 0, 19); // south of it, so facing north (-z): yaw 0
    expect(s.x).toBe(0);
    expect(s.z).toBe(19);
    expect(Math.abs(s.yaw)).toBeLessThan(1e-9);
    const e = ClearingWatch.spot(A, 19, 0); // east of it, facing west: ahead is (-sin yaw, -cos yaw) = (-1, 0)
    expect(-Math.sin(e.yaw)).toBeCloseTo(-1, 6);
  });

  it('can be switched off', () => {
    const w = new ClearingWatch({ ...config.save.clearings, on: false });
    expect(w.update(0, 0, [A])).toBe(null);
  });
});

describe('the tunnel saves like a clearing, short of the cutscene (Dec 1)', () => {
  it('asks once, between checkpointAt and seeAt, facing the barrier', () => {
    const events = [];
    const flags = new Set(['night2Done', 'tunnelCall']);
    const t = new Tunnel(config, { emit: (e, p) => events.push([e, p]), on: () => () => {} });
    t.init({
      world: { map: { roadNorth: { barrier: { x: 0, z: 0 } } } },
      player: { position: { x: 0, z: 200 } },
      progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) },
      dialogue: { play() {}, pending: [], heard: new Set() },
      subtitles: { busy: false, clear() {} },
      cutscenes: { active: false },
      clock: { phase: 'day' },
    });
    const asks = () => events.filter(([e]) => e === 'checkpoint:here');
    t.update(0.1, true);
    expect(asks()).toHaveLength(0);
    expect(config.tunnel.checkpointAt).toBeGreaterThan(config.tunnel.seeAt);
    t.player.position = { x: 0, z: config.tunnel.checkpointAt - 1 };
    t.update(0.1, true);
    t.update(0.1, true);
    expect(asks()).toHaveLength(1);
    const p = asks()[0][1];
    expect(p.label).toBe('the Laurel Gap tunnel');
    expect(-Math.cos(p.yaw)).toBeCloseTo(-1, 6); // facing north, up the road to the barrier
    expect(flags.has('tunnelSeen')).toBe(false); // before the cutscene: a retry sees it again (Aaron's pick)
    // ...and no clearing's save near it while its beat is on (the Bigfoot cave's clearing reaches over the road's end).
    expect(t.holdsSaves(0, 20)).toBe(true);
    expect(t.holdsSaves(0, config.tunnel.checkpointAt + 31)).toBe(false);
    flags.add('tunnelCleared');
    expect(t.holdsSaves(0, 20)).toBe(false);
  });
});

describe("Day 3: the generator heard on the ride home (Dec 1)", () => {
  const farm = (flags, clock) => {
    const f = Object.create(PruittFarm.prototype);
    const said = [];
    Object.assign(f, {
      fc: config.pruittFarm, bus: { emit() {} }, clock,
      progress: { has: (k) => flags.has(k), setFlag: (k) => flags.add(k) },
      dialogue: { play: (id) => said.push(id), pending: [] }, subtitles: { busy: false }, cutscenes: { active: false },
    });
    return { f, said };
  };

  it('comes afterPile seconds after the Pile is down, whatever the hour', () => {
    const flags = new Set(['night2Done', 'tunnelCall', 'tunnelSeen', 'tunnelCleared']);
    const clock = { phase: 'day', phaseElapsed: 120, currentPhase: { seconds: 480 } };
    const { f, said } = farm(flags, clock);
    f.updateCall(config.pruittFarm.clock.afterPile - 1);
    expect(said).toEqual([]);
    f.updateCall(1.5);
    expect(said).toEqual(['farm.call.wyatt']);
  });

  it('waits while the news is on for Tom (Dec 22: he missed it), however late in the day', () => {
    const flags = new Set(['night2Done', 'tunnelCall', 'tunnelSeen', 'tunnelCleared']);
    const clock = { phase: 'day', phaseElapsed: 470, currentPhase: { seconds: 480 } };
    const { f, said } = farm(flags, clock);
    let on = true;
    f.newsOn = () => on;
    f.updateCall(60);
    expect(said).toEqual([]);
    on = false;
    f.updateCall(0.1);
    expect(said).toEqual(['farm.call.wyatt']);
  });

  it('then races the day to where the call used to come, and no further', () => {
    const flags = new Set(['night2Done', 'tunnelCleared', 'farmCall']);
    const clock = { phase: 'day', phaseElapsed: 120, currentPhase: { seconds: 480 } };
    const { f } = farm(flags, clock);
    f.updateRace(1);
    expect(clock.phaseElapsed).toBeCloseTo(120 + config.pruittFarm.clock.raceRate - 1, 6);
    for (let i = 0; i < 200; i++) f.updateRace(1);
    expect(clock.phaseElapsed).toBe(480 - config.pruittFarm.clock.dayLeft);
    flags.add('farmVisited'); // at the farm: the race is over
    clock.phaseElapsed = 200;
    f.updateRace(1);
    expect(clock.phaseElapsed).toBe(200);
  });
});
