// Dec 22 (Aaron): the greys' shield and flit for Tom: one battery, charged by driving the alien quad.
import { describe, it, expect } from 'vitest';
import { config } from './mapFixture.js';
import { AlienShield, shieldButton, pushingForward } from '../src/combat/AlienShield.js';
import { Combat } from '../src/combat/Combat.js';
import { Health } from '../src/player/Health.js';
import { Armour } from '../src/player/Armour.js';
import { Player } from '../src/player/Player.js';
import { Weapons } from '../src/player/Weapons.js';
import { Traps } from '../src/ai/witchTraps.js';
import { EventBus } from '../src/core/EventBus.js';
import { SpatialGrid } from '../src/world/SpatialGrid.js';
import { segmentCollider } from '../src/world/collision.js';

const C = config.alienShield;
const F = C.flit;
const input = (move = { x: 0, y: 0 }, ...on) => ({ activeDevice: 'gamepad', wasPressed: (a) => on.includes(a), isDown: () => false, wasReleased: () => false, getMove: () => move, getLook: () => ({ x: 0, y: 0 }) });
const IDLE = input();
const AHEAD = { x: 0, y: 1 };

// Tom at (0, 0) facing -z, on flat ground. colliders: circles and wall pieces; dead: zombies (or anything to hit).
function setup({ colliders = [], dead = [] } = {}) {
  const bus = new EventBus();
  bus.init();
  const grid = new SpatialGrid(config.world.colliderCellSize);
  for (const c of colliders) grid.insert(c);
  const ground = { heightAt: () => 0, undergrowthAt: () => 0, clamp: () => {}, rayDistance: (o, d, max) => max };
  const player = new Player(config.player, config.render, config.feedback, grid, ground);
  player.init();
  player.setSpawn(0, 0, 0);
  player.reset();
  const combat = Object.create(Combat.prototype);
  const armour = new Armour(config.armour);
  armour.init();
  const health = new Health(config.health, armour);
  health.init();
  const heard = [];
  const played = [];
  const enemies = {
    living: dead,
    alert: (x, z, r) => heard.push(r),
    damage: (z, amount, part, weapon) => {
      z.health -= amount;
      z.weapon = weapon;
      return z.health <= 0;
    },
  };
  const weapons = Object.assign(Object.create(Weapons.prototype), { enemies, extraTargets: [], targetList: [], player });
  Object.assign(combat, { cfg: config, bus, player, armour, health, enemies, weapons, alive: true, godMode: false, sfx: { play: (n) => played.push(n) }, hud: { hurt: () => (combat.reddened = true) } });
  const quad = { riding: false, speed: 0 };
  const shield = new AlienShield(config, bus);
  shield.init({ player, combat, alienQuad: quad });
  shield.give();
  const step = (seconds, i = IDLE, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      shield.update(dt, i, { playing: true });
      player.update(dt, i);
    }
  };
  return { bus, player, combat, quad, shield, step, heard, played, enemies, weapons, health };
}
const zombie = (x, z, more = {}) => ({ x, y: 0, z, radius: 0.35, height: 1.75, alive: true, kind: 'zombie', health: 60, ...more });

describe('the button', () => {
  it('forward it is a flit; standing, backing up or sidestepping, the shield', () => {
    expect(pushingForward({ x: 0, y: 1 }, F.stick)).toBe(true);
    for (const m of [{ x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0.2 }, { x: 0.8, y: 0.6 }]) expect(pushingForward(m, F.stick)).toBe(false);
    const at = (s) => shieldButton({ forward: false, canDash: true, up: false, charge: 100, ...s }, C);
    expect(at({ forward: true })).toBe('flit');
    expect(at({})).toBe('raise');
    expect(at({ up: true })).toBe('lower');
    // Too little for a flit: never the shield dropped by mistake.
    expect(at({ forward: true, charge: F.cost - 1 })).toBe('raise');
    expect(at({ forward: true, up: true, charge: F.cost - 1 })).toBe(null);
    expect(at({ forward: true, canDash: false })).toBe('raise');
    expect(at({ charge: 1 })).toBe(null);
  });

  it('LB is the shield only while he has it, and the wheel still rolls the guns back', () => {
    const { shield, weapons } = setup();
    let back = 0;
    Object.assign(weapons, { rotate: () => back++, switchTimer: 0, order: [] });
    weapons.updateSwitching(input(AHEAD, 'weaponPrev', 'shield'), 0.1);
    expect(back).toBe(0);
    weapons.updateSwitching({ ...input(AHEAD, 'weaponPrev'), activeDevice: 'keyboardMouse' }, 0.1);
    expect(back).toBe(1);
    shield.give(false);
    weapons.updateSwitching(input(AHEAD, 'weaponPrev', 'shield'), 0.1);
    expect(back).toBe(2);
    expect(config.input.gamepadBindings.shield).toEqual(['LB']);
  });
});

describe('the shield', () => {
  it('takes what would have hurt him, a point for a point, and still breaks off what he was holding X at', () => {
    const { shield, combat, step, health, bus } = setup();
    let broke = 0;
    bus.on('player:hurt', () => broke++);
    step(1 / 60, input(undefined, 'shield'));
    expect(shield.up).toBe(true);
    const before = shield.charge;
    combat.hurtPlayer(30, 1, { x: 0, z: -3 });
    expect(health.value).toBe(config.health.max);
    expect(combat.reddened).toBeUndefined();
    expect(before - shield.charge).toBeCloseTo(10);
    expect(broke).toBe(1);
    expect(shield.view).toMatchObject({ up: true, flash: 1, from: { x: 0, z: -3 } });
    step(1 / 60, input(undefined, 'shield'));
    combat.hurtPlayer(30);
    expect(health.value).toBe(config.health.max - 30);
  });

  it('bursts on the hit that empties it, and that hit goes no further', () => {
    const { shield, combat, step, health, played } = setup();
    step(1 / 60, input(undefined, 'shield'));
    combat.hurtPlayer(310);
    expect(shield.up).toBe(false);
    expect(shield.charge).toBe(0);
    expect(health.value).toBe(config.health.max);
    expect(played).toContain('shieldBurst');
    step(1 / 60, input(undefined, 'shield'));
    expect(shield.up).toBe(false); // nothing left to put it up with
    combat.hurtPlayer(10);
    expect(health.value).toBe(config.health.max - 10);
  });

  it('drains by itself while it is up, and never fills on foot', () => {
    const { shield, step } = setup();
    step(1 / 60, input(undefined, 'shield'));
    step(C.shield.lastsSeconds / 2);
    expect(shield.charge).toBeCloseTo(50, 0);
    step(C.shield.lastsSeconds / 2 + 0.5);
    expect(shield.up).toBe(false);
    step(60);
    expect(shield.charge).toBe(0);
  });

  it('glows: he cannot hide with it up', () => {
    const { shield, combat, player, step } = setup();
    combat.senses = {};
    combat.flashlight = { on: false };
    player.camera ??= { position: { y: 1.7 } };
    expect(combat.updateSenses(0).torchOn).toBe(false);
    step(1 / 60, input(undefined, 'shield'));
    expect(shield.up).toBe(true);
    expect(combat.updateSenses(0).torchOn).toBe(true);
  });
});

describe('the battery', () => {
  it('driving the alien quad fills it; sitting on it parked does not', () => {
    const { shield, quad, step, played, player } = setup();
    shield.spend(100);
    player.update = () => {};
    quad.riding = true;
    player.riding = quad;
    step(20);
    expect(shield.charge).toBe(0);
    quad.speed = 12;
    step(C.battery.fillSeconds / 2);
    expect(shield.charge).toBeCloseTo(50, 0);
    step(C.battery.fillSeconds / 2 + 5);
    expect(shield.charge).toBe(100);
    expect(played.filter((n) => n === 'boostReady')).toHaveLength(1);
  });

  it('getting on drops the shield', () => {
    const { shield, quad, step, player } = setup();
    step(1 / 60, input(undefined, 'shield'));
    player.update = () => {};
    player.riding = quad;
    step(0.1);
    expect(shield.up).toBe(false);
  });

  it('is saved with him, and goes with a new start', () => {
    const { shield, bus, weapons } = setup();
    shield.spend(35);
    const d = JSON.parse(JSON.stringify({ s: shield.save() })).s;
    bus.emit('player:respawned');
    expect(shield.has).toBe(false);
    expect(shield.view).toBeNull();
    expect(shield.save()).toBeUndefined();
    shield.load(d);
    expect(shield.has && shield.charge === 65 && weapons.prevTaken).toBe(true);
    shield.load(undefined); // an older save
    expect(shield.has || weapons.prevTaken).toBe(false);
  });
});

describe('the flit', () => {
  for (const fps of [20, 60]) {
    it(`throws him forward about ${F.metres} m with the shield up, fifteen to a battery (${fps} frames a second)`, () => {
      const { shield, player, step, heard } = setup();
      for (let i = 1; i <= 15; i++) {
        const z = player.position.z;
        step(1 / fps, input(AHEAD, 'shield'), 1 / fps);
        expect(shield.up).toBe(true);
        while (player.dashing) step(1 / fps, IDLE, 1 / fps);
        expect(z - player.position.z).toBeGreaterThan(F.metres - 0.5);
        expect(z - player.position.z).toBeLessThan(F.metres + 1);
        expect(shield.charge).toBeCloseTo(100 - i * F.cost);
        step(F.rest + F.seconds, IDLE, 1 / fps);
      }
      expect(heard).toEqual(Array(15).fill(F.noise));
      const z = player.position.z;
      step(1 / fps, input(AHEAD, 'shield'), 1 / fps);
      expect(player.dashing).toBeNull();
      expect(z - player.position.z).toBeLessThan(0.6);
    });
  }

  it('the shield drops by itself after, unless it was up already', () => {
    const { shield, step } = setup();
    step(1 / 60, input(AHEAD, 'shield'));
    step(F.seconds + F.shieldFor + 0.1);
    expect(shield.up).toBe(false);
    step(1 / 60, input(undefined, 'shield'));
    step(1 / 60, input(AHEAD, 'shield'));
    step(F.seconds + F.shieldFor + 0.1);
    expect(shield.up).toBe(true);
  });

  it('kills the dead in its path, once each, and leaves the ones beside it', () => {
    const dead = [zombie(0, -3), zombie(0.6, -6, { health: 140 }), zombie(3, -4), zombie(0, 3), zombie(0, -4, { y: -30 })];
    const { player, step } = setup({ dead });
    step(1 / 60, input(AHEAD, 'shield'));
    step(0.6);
    expect(dead.map((z) => z.health)).toEqual([60 - F.damage, 140 - F.damage, 60, 60, 60]);
    expect(player.position.z).toBeLessThan(-F.metres + 0.6);
  });

  it('a mutant loses about an eighth, is thrown back, and stops him', () => {
    const dead = [zombie(0, -5, { kind: 'mutant', radius: 0.7, height: 2.8, health: config.mutant.health })];
    const { player, step } = setup({ dead });
    step(1 / 60, input(AHEAD, 'shield'));
    step(0.4);
    const lost = config.mutant.health - dead[0].health;
    expect(lost / config.mutant.health).toBeCloseTo(1 / 8, 2);
    expect(dead[0].weapon.knockback).toBeGreaterThan(5);
    expect(player.position.z).toBeGreaterThan(-4);
  });

  it('anything thick, walls and a closed gate stop him: nothing is gone through, however slow the frames', () => {
    for (const c of [{ x: 0, z: -4, r: 1.2, top: 10 }, segmentCollider(-5, -4, 5, -4, 0.06, 0, 3, false), { ...segmentCollider(-5, -4, 5, -4, 0.06, 0, 3, false), playerOnly: true }]) {
      for (const dt of [1 / 60, 1 / 10]) {
        const { player, step, played } = setup({ colliders: [c] });
        step(dt, input(AHEAD, 'shield'), dt);
        step(0.6, IDLE, dt);
        expect(player.position.z).toBeGreaterThan(-4);
        expect(player.dashing).toBeNull();
        expect(played).toContain('impact');
      }
    }
  });

  it('hard off the mark, easing into the end', () => {
    const { player, step } = setup();
    step(1 / 60, input(AHEAD, 'shield'));
    const first = -player.position.z;
    step(F.seconds / 2 - 1 / 60);
    const half = -player.position.z;
    step(F.seconds / 2);
    expect(first).toBeGreaterThan((F.metres / F.seconds / 60) * 1.3);
    expect(half).toBeGreaterThan(F.metres * 0.6);
    expect(half).toBeLessThan(F.metres * 0.8);
    expect(player.dashing).toBeNull();
  });

  it('slips round a trunk, dead on or to one side, and never through it', () => {
    for (const x of [0, 0.3, -0.3, 0.6]) {
      for (const dt of [1 / 60, 1 / 10]) {
        const trunk = { x, z: -6, r: 0.35, top: 10 };
        const { player, step, played } = setup({ colliders: [trunk] });
        let nearest = Infinity;
        const query = player.ground.clamp;
        player.ground.clamp = (p) => {
          nearest = Math.min(nearest, Math.hypot(p.x - trunk.x, p.z - trunk.z));
          query(p);
        };
        step(dt, input(AHEAD, 'shield'), dt);
        step(0.5, IDLE, dt);
        expect(player.position.z).toBeLessThan(-F.metres + 2);
        expect(Math.abs(player.position.x)).toBeLessThan(1.2);
        expect(nearest).toBeGreaterThan(config.player.radius + trunk.r - 1e-6);
        expect(played).not.toContain('impact');
      }
    }
    // A wall of them: along it, not through it.
    const wall = Array.from({ length: 41 }, (_, i) => ({ x: (i - 20) * 0.6, z: -6, r: 0.35, top: 10 }));
    const { player, step } = setup({ colliders: wall });
    step(1 / 60, input(AHEAD, 'shield'));
    step(0.6);
    expect(player.position.z).toBeGreaterThan(-6);
    expect(player.dashing).toBeNull();
  });

  it('strikes the witch and throws her off, breaks a totem, and leaves dynamite and Milo alone', () => {
    const got = {};
    const extra = (name, z, more = {}) => ({ x: 0, y: 0, z, hitRadius: 0.35, height: 1.9, targetable: true, takeHit: (a) => void (got[name] = (got[name] ?? 0) + a), ...more });
    const { step, weapons } = setup();
    weapons.extraTargets.push(extra('totem', -2, { hitRadius: 0.2, height: 1 }), extra('milo', -2, { noRam: true }), extra('moth', -2, { y: 4 }), extra('witch', -5, { reel: (s) => (got.reel = s) }));
    step(1 / 60, input(AHEAD, 'shield'));
    step(0.5);
    expect(got).toEqual({ totem: F.other, witch: F.other, reel: F.reel });
  });

  it("tears him out of the witch's snare, and goes over the next", () => {
    const { player, shield, combat, step, bus } = setup();
    const traps = new Traps(config.witch.traps, bus);
    traps.init?.();
    combat.hud.prompt = '';
    shield.releases.push(() => traps.snare && traps.free(player));
    const flat = { heightAt: () => 0 };
    traps.add('snare', 0, 0, flat, true);
    traps.add('snare', 0, -5, flat, true);
    traps.update(1 / 60, player, IDLE, combat);
    expect(player.rooted).toBe(true);
    for (let i = 0; i < 40; i++) {
      step(1 / 60, i ? IDLE : input(AHEAD, 'shield'));
      traps.update(1 / 60, player, IDLE, combat);
    }
    expect(player.rooted).toBe(false);
    expect(player.position.z).toBeLessThan(-F.metres + 0.6);
  });

  it('not up the lookout tower, nor held by something that will not let go', () => {
    const { player, shield, step } = setup();
    player.platform = { x: 0, z: 0, y: 8, half: 2 };
    step(1 / 60, input(AHEAD, 'shield'));
    expect(player.dashing).toBeNull();
    expect(shield.up).toBe(true); // the shield instead
    player.platform = null;
    player.rooted = true;
    const was = shield.charge;
    step(1 / 60, input(AHEAD, 'shield'));
    expect(player.dashing).toBeNull();
    expect(was - shield.charge).toBeLessThan(1);
  });
});
