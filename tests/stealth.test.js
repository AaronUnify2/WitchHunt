// Dec 22 (Aaron: "I wanted to make stealth an element of the game"): silent kills, "What was that?", the eye.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { canTakeDown, eyeState, isBehind } from '../src/combat/stealth.js';
import { ZombieBrain } from '../src/ai/ZombieBrain.js';
import { PathRoutes } from '../src/ai/pathRoutes.js';
import { notices, playerSenses } from '../src/ai/detection.js';
import { EnemyManager } from '../src/ai/EnemyManager.js';
import { Weapons } from '../src/player/Weapons.js';
import { EventBus } from '../src/core/EventBus.js';
import { Rng } from '../src/core/Rng.js';
import { SpatialGrid } from '../src/world/SpatialGrid.js';
import { FLAT_GROUND } from '../src/world/collision.js';
import { makeMap, config } from './mapFixture.js';
import shelter from '../src/data/stormShelter.json';
import gas from '../src/data/gasStation.json';
import outpost from '../src/data/outpost.json';

const det = config.detection;
const S = config.stealth;
const sus = det.suspicion;
const tom = (over = {}) => ({ x: 0, z: 0, eyeY: 1.7, daylight: 1, torchOn: false, crouched: false, sprinting: false, speed: 0, undergrowth: 0, ...over });

describe('who a silent kill works on', () => {
  const eye = { x: 0, y: 1.6, z: 0 };
  const z = (over = {}) => ({ x: 0, z: 1.8, facing: 0, alive: true, state: 'walk', mode: 'wander', kind: 'zombie', variant: 'citizen', ...over });
  it('an ordinary one, from behind, that has not noticed him', () => {
    for (const variant of ['citizen', 'police', 'army']) expect(canTakeDown(eye, z({ variant }), S)).toBe(true);
    for (const mode of ['march', 'linger', 'siege', 'lured', 'search']) expect(canTakeDown(eye, z({ mode }), S)).toBe(true);
  });
  it('not one after him, not from in front, and never the big ones', () => {
    expect(canTakeDown(eye, z({ mode: 'chase' }), S)).toBe(false);
    expect(canTakeDown(eye, z({ facing: Math.PI }), S)).toBe(false);
    expect(canTakeDown(eye, z({ kind: 'mutant' }), S)).toBe(false);
    for (const variant of ['screamer', 'earl']) expect(canTakeDown(eye, z({ variant }), S)).toBe(false);
    expect(canTakeDown(eye, z({ state: 'rise' }), S)).toBe(false);
  });
  it('the witch only in her ritual, from any side', () => {
    expect(canTakeDown(eye, { takeHit() {}, entranced: true, x: 0, z: 1, facing: Math.PI }, S)).toBe(true);
    expect(canTakeDown(eye, { takeHit() {}, entranced: false, x: 0, z: 1, facing: 0 }, S)).toBe(false);
  });
  it('isBehind is an arc round straight behind', () => {
    expect(isBehind({ x: 0, z: 0, facing: 0 }, 0, -1, 70)).toBe(true);
    expect(isBehind({ x: 0, z: 0, facing: 0 }, 1, 0, 70)).toBe(false);
  });
});

describe('"What was that?"', () => {
  const setup = () => {
    const b = new ZombieBrain(det, config.zombies.wander, new PathRoutes(makeMap(2)), FLAT_GROUND, new Rng(1));
    b.stealth = S;
    b.heard = 0;
    b.onSuspicious = () => b.heard++;
    return b;
  };
  const run = (b, z, s, seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 0.1) {
      b.tick(0.1);
      b.update(z, 0.1, s);
      each(t);
    }
  };
  const at = (d, over = {}) => ({ x: 0, y: 0, z: d, facing: Math.PI, alive: true, kind: 'zombie', variant: 'citizen', ...over });
  const seen = () => playerSenses(tom(), det, 1);
  const gone = () => playerSenses(tom({ x: 300 }), det, 1);

  it('from a distance it stops and looks, then comes if it still sees him', () => {
    const b = setup();
    const z = at(25);
    b.reset(z, 'wander');
    let stopped = null;
    let came = null;
    run(b, z, seen(), 5, (t) => {
      if (stopped === null && z.mode === 'suspicious') stopped = t;
      if (came === null && z.mode === 'chase') came = t;
    });
    expect(b.heard).toBe(1);
    expect(came - stopped).toBeGreaterThan(1);
    expect(came - stopped).toBeLessThan(sus.seconds[1] + 1);
  });

  it('close by it comes at once, and so does a mutant from anywhere', () => {
    for (const z of [at(sus.near - 1), at(25, { kind: 'mutant' }), at(25, { variant: 'screamer' })]) {
      const b = setup();
      b.reset(z, 'wander');
      run(b, z, seen(), 0.7);
      expect(z.mode).toBe('chase');
      expect(b.heard).toBe(0);
    }
  });

  it('losing him, it walks over to look, slowly, and goes back to what it was doing', () => {
    const b = setup();
    const z = at(25);
    b.reset(z, 'linger');
    z.lingerX = 0;
    z.lingerZ = 25;
    z.lingerRadius = 3;
    run(b, z, seen(), 0.8);
    expect(z.mode).toBe('suspicious');
    run(b, z, gone(), sus.doubt + 0.8);
    expect(z.mode).toBe('search');
    expect(z.pace).toBeLessThan(1);
    expect([z.goalX, z.goalZ]).toEqual([0, 0]);
    run(b, z, gone(), sus.look + 1);
    expect(z.mode).toBe('linger');
  });

  it('crouched, he can be nearer before one comes at once, and it takes longer to be sure', () => {
    const low = playerSenses(tom({ crouched: true, eyeY: 1.1 }), det, 1);
    const b = setup();
    const z = at(6);
    b.reset(z, 'wander');
    run(b, z, low, 0.8);
    expect(z.mode).toBe('suspicious');
    const near = at(sus.low.near - 0.3);
    b.reset(near, 'wander');
    run(b, near, low, 0.8);
    expect(near.mode).toBe('chase');
  });

  it("the shelter's and the outpost's crowds see less far till one of them goes for him; so does one staring at a radio", () => {
    const low = playerSenses(tom({ crouched: true, eyeY: 1.1 }), det, 1);
    const far = low.sight * 0.7;
    expect(notices(at(far), low, det)).toBe(true);
    expect(notices(at(far, { unaware: S.unaware }), low, det)).toBe(false);
    expect(notices(at(far, { unaware: S.unaware }), low, det, true)).toBe(true);
    expect(notices(at(far, { rapt: true }), low, det)).toBe(false);
    const b = setup();
    const z = at(20, { unaware: S.unaware });
    b.reset(z, 'linger');
    b.chase(z, 0, 0, 5);
    expect(z.unaware).toBe(1);
  });

  it('a pack is only told once one of them is sure', () => {
    const b = setup();
    const pack = { leader: null, radius: 3 };
    const z = at(25, { horde: pack });
    b.reset(z, 'wander');
    run(b, z, seen(), 0.8);
    expect(z.mode).toBe('suspicious');
    expect(pack.alertTime).toBeUndefined();
  });

  it('a body falling beside one turns it round, even off the station fence; a mutant just comes', () => {
    const b = setup();
    const z = at(3, { state: 'attack', attackBarrier: {} });
    b.reset(z, 'siege');
    b.startle(z, 0, 0);
    expect(z.mode).toBe('suspicious');
    expect(z.attackBarrier).toBeNull();
    const m = at(3, { kind: 'mutant' });
    b.reset(m, 'wander');
    b.startle(m, 0, 0);
    expect(m.mode).toBe('chase');
  });

  it('one with a post stands at it, looking its way', () => {
    const b = setup();
    const z = at(100, { facing: 0, postFacing: 2, lingerX: 0, lingerZ: 100, lingerRadius: 0.5 });
    b.reset(z, 'linger');
    run(b, z, gone(), 6);
    expect(z.hasGoal).toBe(false);
    expect(Math.abs(z.facing - 2)).toBeLessThan(0.6);
  });
});

describe('the silent kill itself', () => {
  function scene() {
    const bus = new EventBus();
    bus.init();
    const ground = { ...FLAT_GROUND, heightAt: () => 0, undergrowthAt: () => 0, clamp: () => {}, rayDistance: (o, d, max) => max };
    const world = { map: makeMap(2), ground, variantMixAt: () => ({ citizen: 1 }) };
    const em = new EnemyManager(config, new Rng(1), bus, world);
    const grid = new SpatialGrid(config.world.colliderCellSize);
    em.init(grid);
    const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 500);
    camera.position.set(0, 1.1, 0);
    camera.lookAt(0, 1.1, 10);
    camera.updateMatrixWorld();
    const player = { position: new THREE.Vector3(), velocity: { x: 0, z: 0 }, crouched: true, sprinting: false, space: null, camera, shake() {}, kick() {} };
    const w = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, new Rng(2), bus);
    w.init(player, em, grid, ground);
    w.stealth = S;
    w.setSlot('shovel', true);
    w.select(w.order.indexOf('shovel'));
    bus.on('weapon:swing', ({ quiet }) => !quiet && em.startle(0, 0, config.weapons.shovel.noise)); // (as ZombieDirector's own listener)
    const senses = tom({ crouched: true, daylight: 0, eyeY: 1.1 });
    const step = (seconds, attack) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        const down = attack && t < 0.05;
        w.update(1 / 60, { isDown: (a) => a === 'attack' && down, wasPressed: (a) => a === 'attack' && down && t === 0, wasReleased: () => false, getLook: () => ({ x: 0, y: 0 }), activeDevice: 'gamepad' }, camera);
        em.update(1 / 60, senses);
      }
    };
    const post = (x, z, facing, over = {}) => em.spawnZombie(x, z, { mode: 'linger', rise: false, facing, linger: { x, z, r: 0.5, facing }, ...over });
    return { em, w, step, post };
  }

  it('one blow puts down one that never knew, police or army too', () => {
    for (const variant of ['citizen', 'police', 'army']) {
      const { step, post, w } = scene();
      const z = post(0, 1.9, 0, { variant });
      step(1, false);
      expect(z.mode).toBe('linger');
      expect(w.id).toBe('shovel');
      step(0.4, true);
      expect(z.alive).toBe(false);
      expect(z.silenced).toBe(true);
    }
  });

  it('the one beside it turns round; one further off never knows', () => {
    const { step, post } = scene();
    const z = post(0, 1.9, 0);
    const near = post(0.5, 1.9 + S.startle - 0.8, 0);
    const far = post(0, 1.9 + S.startle + 4, 0);
    step(0.5, false);
    step(0.4, true);
    expect(z.alive).toBe(false);
    expect(['suspicious', 'chase']).toContain(near.mode);
    expect(far.mode).toBe('linger');
  });

  it('a radio playing over it covers some of that', () => {
    const { em, step, post } = scene();
    em.hush = () => 0.5;
    post(0, 1.9, 0);
    const near = post(0.5, 1.9 + S.startle - 0.8, 0);
    step(0.5, false);
    step(0.4, true);
    expect(near.mode).toBe('linger');
  });

  it('from in front it is an ordinary hit, and it comes for him', () => {
    const { step, post } = scene();
    const z = post(0, 1.9, Math.PI);
    step(0.5, false);
    step(0.4, true);
    expect(z.alive).toBe(true);
    expect(z.health).toBeLessThan(z.maxHealth);
    step(0.6, false);
    expect(z.mode).toBe('chase');
  });
});

describe('the eye', () => {
  it('is closed when hidden, half open as one looks, wide when seen', () => {
    expect(eyeState({ hidden: true })).toBe('hidden');
    expect(eyeState({ hidden: true, wary: true })).toBe('wary');
    expect(eyeState({ hidden: true, wary: true, chasing: true, crouched: true })).toBe('seen');
    expect(eyeState({ chasing: true, justSeen: true })).toBe('seen');
    expect(eyeState({ chasing: true })).toBeNull(); // an open fight: no need to say
    expect(eyeState({})).toBeNull();
  });
});

describe('somewhere to use it', () => {
  it('some of the dead at the gas station, the shelter and the outpost have their backs to him', () => {
    const pack = gas.pack.slice(0, config.gasStation.pack.count);
    expect(pack.filter((p) => p.yaw !== undefined).length).toBeGreaterThanOrEqual(2);
    expect(pack.filter((p) => p.yaw === undefined).length).toBeGreaterThanOrEqual(2);
    expect(shelter.horde.filter((h) => h[2] === 'post').length).toBeGreaterThanOrEqual(5);
    // Dec 25: the outpost's stand where they died. Two of the ones at the gun have their backs to him, coming by the grass.
    const pit = outpost.staging.gunPit;
    const byGun = outpost.garrison.posts.filter(([x, z]) => Math.hypot(x - pit.x, z - pit.z) < 5);
    expect(byGun).toHaveLength(2);
    for (const [x, z, yaw] of byGun) {
      const a = (yaw * Math.PI) / 180;
      const [tx, tz] = [outpost.trucks[1].x - x, outpost.trucks[1].z - z]; // the truck he creeps to
      expect(Math.sin(a) * tx + Math.cos(a) * tz).toBeLessThan(0);
    }
  });
});
