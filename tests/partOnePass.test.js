// Dec 22: the Part One pass (docs/PART_ONE_AUDIT.md): the bugs it fixed and the feel it changed.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { Rng } from '../src/core/Rng.js';
import { Rumble } from '../src/core/Rumble.js';
import { SpatialGrid } from '../src/world/SpatialGrid.js';
import { EnemyManager } from '../src/ai/EnemyManager.js';
import { Zombie } from '../src/ai/Zombie.js';
import { FirstDay } from '../src/story/FirstDay.js';
import { NightTwo } from '../src/encounters/NightTwo.js';
import { Weapons } from '../src/player/Weapons.js';
import { weaponBob, cameraDip, footfall, STRIDE_LOOP } from '../src/player/stride.js';
import { surfaceAt } from '../src/player/footing.js';
import { bearingFrom, ammoLevel, crosshairGap } from '../src/ui/Hud.js';
import { inSwingHeight } from '../src/combat/hitscan.js';
import { plainName } from '../src/base/stationLayout.js';
import { makeMap, makeGround } from './mapFixture.js';

const flat = { heightAt: () => 0, rayDistance: (o, d, max) => max, undergrowthAt: () => 0 };

function enemies(ground = makeGround(3)) {
  const bus = new EventBus();
  const map = makeMap(3);
  const em = new EnemyManager(config, new Rng(1), bus, { map, ground, variantMixAt: () => ({ citizen: 1 }) });
  const grid = new SpatialGrid(config.world.colliderCellSize);
  em.init(grid);
  const c = map.clearings.find((cl) => cl.band === 'middle');
  return { em, bus, c, grid, ground };
}

function armed(id, { others = [], colliders = [] } = {}) {
  const events = [];
  const player = {
    position: { x: 0, y: 0, z: 0 }, sprinting: false, space: null, kicks: 0,
    kick() { this.kicks++; }, shake() {}, lookScale: 1, fovMultiplier: 1, scopeLookScale: 1, moveMultiplier: 1,
  };
  const grid = new SpatialGrid(8);
  for (const c of colliders) grid.insert ? grid.insert(c) : grid.add(c);
  const w = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, new Rng(4), { emit: (n, d) => events.push([n, d]) });
  w.init(player, { living: others, damage: () => false }, grid, flat);
  w.take?.(id);
  w.selectId(id);
  w.switchTimer = 0;
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld();
  const input = { down: new Set(), pressed: new Set(), activeDevice: 'gamepad', isDown: (a) => input.down.has(a), wasPressed: (a) => input.pressed.has(a) };
  const frame = (dt = 1 / 60, press = [], hold = []) => {
    input.pressed = new Set(press);
    input.down = new Set([...press, ...hold]);
    w.update(dt, input, camera);
  };
  frame();
  return { w, player, events, frame };
}

const body = (x, y, z) => ({ x, y, z, hitRadius: 0.4, height: 1.8, headBottom: 1.5, headRadius: 0.2 });

describe('Night 1 picked up from a save', () => {
  const day = (flags) => {
    const fd = Object.create(FirstDay.prototype);
    Object.assign(fd, { cfg: config, fc: config.firstDay, night: null, progress: { has: (f) => flags.has(f) }, bus: { emit() {} }, clock: { day: 1, phase: 'night' } });
    return fd;
  };

  it('starts its waves over', () => {
    const fd = day(new Set());
    fd.startNight1(true);
    expect(fd.night.planted).toBe(false);
    expect(fd.night.waves).toBe(0);
  });

  it('with the sigil already in the ground, only the fade to dawn is left', () => {
    const fd = day(new Set(['night1Planted']));
    fd.startNight1();
    expect(fd.night).toBe(null); // a night falling again: nothing
    fd.startNight1(true);
    expect(fd.night.planted).toBe(true);
    expect(fd.night.waves).toBe(config.firstDay.night1.waves.count + config.firstDay.night1.more.sides.length);
    expect(fd.night.dawnIn).toBeGreaterThanOrEqual(0);
  });

  it('with the first of them held off, it picks up at the news', () => {
    const fd = day(new Set(['night1Held']));
    fd.startNight1(true);
    expect(fd.newsNext).toBe(true);
    expect(fd.night.waves).toBe(config.firstDay.night1.waves.count);
  });

  it('is told by the save that loads into the night', () => {
    const src = readFileSync(new URL('../src/core/Game.js', import.meta.url), 'utf8');
    expect(src).toMatch(/clock\.phase === 'night'\) this\.bus\.emit\('phase:night', \{ day: this\.clock\.day, resumed: true \}\)/);
  });
});

describe('Night 2 won', () => {
  it("stays won: the comms room's guard is up till the end of the talk, and what's left in the yard goes under", () => {
    const n = Object.create(NightTwo.prototype);
    const near = { authored: 'night2', kind: 'zombie', x: 1, z: 1, burrowed: 0, burrow() { this.burrowed++; } };
    const far = { ...near, x: 90 };
    const other = { ...near, authored: 'outpost' };
    Object.assign(n, {
      state: 'night', nc: config.night2, heldOut: true, bus: { emit() {} }, set() {}, sniper: null, cutscenes: null,
      station: { overrunEnabled: false, layout: { centre: { x: 0, z: 0 }, radius: 30 } }, enemies: { living: [near, far, other] },
    });
    n.over();
    expect(n.station.overrunEnabled).toBe(false);
    expect([near.burrowed, far.burrowed, other.burrowed]).toEqual([1, 0, 0]);
    expect([near.authored, far.authored, other.authored]).toEqual([null, null, 'outpost']);
    n.finish();
    expect(n.station.overrunEnabled).toBe(true);
  });
});

describe('the dead', () => {
  it("one that uses a stretched Screamer's place comes out its own shape", () => {
    const { em, c } = enemies();
    const a = em.spawnZombie(c.x, c.z, { mode: 'wander', rise: false });
    Object.assign(a, { stretch: 1.6, stretchW: 0.7, sceneLit: 1 });
    em.clear();
    for (let i = 0; i < em.pool.length; i++) {
      const z = em.spawnZombie(c.x, c.z, { mode: 'wander', rise: false });
      if (z === a) break;
    }
    expect([a.stretch, a.stretchW, a.sceneLit]).toEqual([1, 1, 0]);
  });

  it('turns on Tom when he hits it from far off, but not one held at the fence', () => {
    const { em, c } = enemies();
    const z = em.spawnZombie(c.x, c.z, { mode: 'wander', rise: false });
    em.provoke(z, c.x + 90, c.z);
    expect(z.mode).toBe('chase');
    expect(z.lastX).toBe(c.x + 90);
    const held = em.spawnZombie(c.x + 3, c.z, { mode: 'held', rise: false });
    em.provoke(held, c.x + 90, c.z);
    expect(held.mode).toBe('held');
  });

  it("goes for the family when Tom's up the tower", () => {
    const { em, c } = enemies();
    const z = em.spawnZombie(c.x, c.z, { mode: 'chase', rise: false });
    const st = { x: c.x + 20, z: c.z, baseRadius: 70 };
    const senses = { x: c.x + 15, z: c.z, eyeY: 8, sight: 60, hearing: 60, touch: 2, aloft: true };
    em.brain.think(z, senses, st, 0.25);
    expect([z.mode, z.goalX]).toEqual(['siege', st.x]);
    em.brain.think(z, { ...senses, aloft: false }, null, 0.25);
    expect(z.mode === 'chase' || z.mode === 'siege').toBe(true);
  });

  it("winds up where it can be heard, leans in, and can't swipe through a wall", () => {
    const { em, bus, c, grid } = enemies({ ...makeGround(3), heightAt: () => 0, undergrowthAt: () => 0, clamp() {}, rayDistance: (o, d, m) => m });
    const heard = [];
    const hits = [];
    bus.on('enemy:swing', () => heard.push(1));
    bus.on('enemy:strike', () => hits.push(1));
    const z = em.spawnZombie(c.x, c.z, { mode: 'chase', rise: false, facing: 0 });
    const player = { x: z.x, z: z.z + 1.2, eyeY: 1.7 };
    em.playerAt = { ...player, y: 0 };
    const swing = () => {
      z.state = 'walk';
      for (let i = 0; i < 40; i++) em.step(z, 1 / 60, player, { x: player.x, z: player.z, sight: 0, hearing: 0, touch: 0 }, false);
    };
    const gap = Math.hypot(player.x - z.x, player.z - z.z);
    swing();
    expect(heard.length).toBe(1);
    expect(hits.length).toBe(1);
    expect(Math.hypot(player.x - z.x, player.z - z.z)).toBeLessThan(gap);
    const trunk = { x: (z.x + player.x) / 2, z: (z.z + player.z) / 2, r: 0.2, base: 0, top: 4 };
    em.colliders = { query: () => [trunk] };
    expect(em.canReach(z)).toBe(false);
    void grid;
  });

  it('a swipe closes no nearer than its reach', () => {
    const z = new Zombie(config.zombies);
    expect(config.zombies.attackStep * config.zombies.attackWindup).toBeLessThan(1);
    expect(z.swingStarted).toBeFalsy();
  });
});

describe('the gun and the shovel', () => {
  it('the shovel only reaches what stands at his height, with nothing solid between', () => {
    expect(inSwingHeight(1.7, body(0, 0, 0))).toBe(true);
    expect(inSwingHeight(1.7, body(0, 1.8, 0))).toBe(true); // up a slope
    expect(inSwingHeight(7.7, body(0, 0, 0))).toBe(false); // the foot of the tower
    const z = body(0, 0, -1.6);
    const open = armed('shovel', { others: [z] });
    expect(open.w.swingTargets(2.2)).toEqual([z]);
    const walled = armed('shovel', { others: [z], colliders: [{ x: 0, z: -0.8, r: 0.25, base: 0, top: 3 }] });
    expect(walled.w.swingTargets(2.2)).toEqual([]);
  });

  it('a miss into a trunk rings', () => {
    const { w, events, frame } = armed('shovel', { colliders: [{ x: 0, z: -1.2, r: 0.3, base: 0, top: 6 }] });
    w.requireRelease = false;
    for (let i = 0; i < 20; i++) frame(1 / 60, i === 0 ? ['attack'] : []);
    expect(events.find(([n]) => n === 'weapon:clank')[1].surface).toBe('wood');
  });

  it('is put by with its zoom and its slowed look', () => {
    const { w, player, frame } = armed('rifle');
    for (let i = 0; i < 60; i++) frame(1 / 60, [], ['aim']);
    expect(player.fovMultiplier).toBeLessThan(0.7);
    expect(player.scopeLookScale).toBeCloseTo(0.35 + 0.65 * config.weapons.rifle.aimFovMultiplier, 2);
    w.holster();
    expect([w.zoom, w.aiming, player.fovMultiplier, player.scopeLookScale, player.lookScale, player.moveMultiplier]).toEqual([0, false, 1, 1, 1, 1]);
  });

  it('fires on a pull a moment before it was ready, and not on one long gone', () => {
    const early = armed('rifle');
    early.w.requireRelease = false;
    early.w.switchTimer = 0.1;
    early.frame(1 / 60, ['attack']);
    expect(early.player.kicks).toBe(0);
    for (let i = 0; i < 12; i++) early.frame();
    expect(early.player.kicks).toBe(1);
    const late = armed('rifle');
    late.w.requireRelease = false;
    late.w.switchTimer = 0.5;
    late.frame(1 / 60, ['attack']);
    for (let i = 0; i < 60; i++) late.frame();
    expect(late.player.kicks).toBe(0);
  });

  it('aim help is for guns, off a sprint, and not through a wall', () => {
    const z = body(0, 0, -10);
    const gun = armed('rifle', { others: [z] });
    gun.frame();
    expect(gun.player.lookScale).toBeLessThan(1);
    gun.player.sprinting = true;
    gun.frame();
    expect(gun.player.lookScale).toBe(1);
    const shovel = armed('shovel', { others: [z] });
    shovel.frame();
    expect(shovel.player.lookScale).toBe(1);
    const hidden = armed('rifle', { others: [z], colliders: [{ x: 0, z: -5, r: 0.8, base: 0, top: 6 }] });
    hidden.frame();
    expect(hidden.player.lookScale).toBe(1);
  });
});

describe('his stride', () => {
  const p = config.player;
  const sprint = p.walkSpeed * p.sprintMultiplier;

  it('the camera, the gun and his feet keep one pace', () => {
    for (const k of ['walkStepsPerSecond', 'sprintStepsPerSecond', 'minStepsPerSecond']) expect(p.headBob[k]).toBe(config.viewModel.bob[k]);
    for (const speed of [p.walkSpeed, sprint]) {
      const { stepsPerSecond } = weaponBob(speed, p.walkSpeed, sprint, p.headBob);
      let phase = 0;
      let feet = 0;
      for (let i = 0; i < 600; i++) {
        const to = phase + (stepsPerSecond * Math.PI * 2) / 60;
        if (footfall(phase, to)) feet++;
        phase = to % STRIDE_LOOP;
      }
      expect(Math.abs(feet - stepsPerSecond * 10)).toBeLessThanOrEqual(1);
    }
  });

  it('dips once a step, never above the eye, and not much more at a sprint', () => {
    const walk = weaponBob(p.walkSpeed, p.walkSpeed, sprint, p.headBob).amount;
    const run = weaponBob(sprint, p.walkSpeed, sprint, p.headBob).amount;
    expect(run / walk).toBeLessThanOrEqual(1.3 + 1e-9);
    expect(cameraDip(0, walk, 0.3).y).toBeCloseTo(0);
    expect(cameraDip(Math.PI, walk, 0.3).y).toBeCloseTo(-walk);
  });

  it("knows what's under him", () => {
    const at = (over = {}) => ({ position: { x: 0, z: 0 }, platform: null, undergrowth: 0, ground: { dirtAt: () => 1 }, ...over });
    expect(surfaceAt(at())).toBe('dirt');
    expect(surfaceAt(at({ undergrowth: 0.9 }))).toBe('grass');
    expect(surfaceAt(at({ platform: { half: 2 } }))).toBe('wood');
    expect(surfaceAt(at({ platform: { room: 'mineshaft' } }))).toBe('dirt');
    const line = { points: [{ x: -10, z: 0 }, { x: 10, z: 0 }], along: [0, 20] };
    expect(surfaceAt(at(), { roads: [{ line, half: 3 }] })).toBe('road');
  });
});

describe('the HUD', () => {
  it('points at what hit him', () => {
    const view = { x: 0, z: 0, yaw: 0 }; // facing -z
    expect(bearingFrom(view, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(bearingFrom(view, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
    expect(bearingFrom({ ...view, yaw: Math.PI / 2 }, { x: -5, z: 0 })).toBeCloseTo(0);
  });

  it('warns on the last quarter of a magazine', () => {
    expect([ammoLevel(0, 8, 0.25), ammoLevel(2, 8, 0.25), ammoLevel(3, 8, 0.25), ammoLevel(1, 1, 0.25)]).toEqual(['empty', 'low', '', '']);
  });

  it("opens the crosshair to the gun's spread", () => {
    const c = config.hud.crosshair;
    const gap = (id) => crosshairGap(config.weapons[id], 70, 800, c);
    expect(gap('shovel')).toBe(c.gap);
    expect(gap('shotgun')).toBeGreaterThan(gap('rifle'));
    expect(gap('shotgun')).toBeLessThanOrEqual(c.maxGap);
  });

  it("names a fence panel as he'd find it", () => {
    expect(plainName('west fence 2')).toBe('west fence');
    expect(plainName('gate')).toBe('gate');
  });
});

describe('the controller', () => {
  const pad = () => {
    const played = [];
    return { played, pad: { connected: true, vibrationActuator: { playEffect: (t, e) => { played.push(e); return Promise.resolve(); } } } };
  };

  it('buzzes with a blow, on the controller only, and not when switched off', () => {
    const { played, pad: p } = pad();
    const input = { activeDevice: 'gamepad' };
    const r = new Rumble(config.rumble, input, () => [null, p]);
    r.shook(0.35);
    expect(played.length).toBe(1);
    expect(played[0].strongMagnitude).toBeGreaterThan(0.1);
    input.activeDevice = 'keyboardMouse';
    r.until = 0;
    r.shook(1);
    input.activeDevice = 'gamepad';
    r.enabled = false;
    r.shook(1);
    expect(played.length).toBe(1);
  });

  it('is quiet where the browser has no motors', () => {
    const r = new Rumble(config.rumble, { activeDevice: 'gamepad' }, () => [{ connected: true }]);
    expect(r.pulse(1, 1, 0.1)).toBe(false);
  });
});

describe('what the player reads', () => {
  it('has no notes to ourselves in it', () => {
    for (const f of ['lore.json', 'papers.json']) {
      const text = readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8');
      expect(text).not.toMatch(/\(draft\)/);
    }
  });
});
