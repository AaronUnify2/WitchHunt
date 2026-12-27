// Dec 25 (Aaron): hatchets to find and throw (combat/Hatchets.js, hatchetFlight.js, data/hatchets.json).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { Rng } from '../src/core/Rng.js';
import { Hatchets } from '../src/combat/Hatchets.js';
import { throwTarget, throwAt, stepHatchet } from '../src/combat/hatchetFlight.js';
import { throwEye, unsuspecting, canTakeDown } from '../src/combat/stealth.js';
import { inBeam } from '../src/render/HatchetRenderer.js';
import { hatchetGeometry, hatchetPose, HATCHET } from '../src/render/hatchetModel.js';
import { Weapons } from '../src/player/Weapons.js';
import data from '../src/data/hatchets.json';
import campsite from '../src/data/campsite.json';
import outpost from '../src/data/outpost.json';
import shelter from '../src/data/stormShelter.json';
import { FARM } from '../src/render/pruittFarmModel.js';

const H = config.hatchets;
const zombie = (x, z, more = {}) => ({
  x, z, y: 0, alive: true, targetable: true, health: 90, maxHealth: 90, type: 'citizen', mode: 'wander', state: 'walk', facing: 0,
  hitRadius: 0.35, height: 1.8, headBottom: 1.5, headRadius: 0.16, ...more,
});
const open = (o, d, len) => { // flat ground at 0, nothing on it
  const t = d.y < 0 ? o.y / -d.y : Infinity;
  return Math.min(t, len);
};

describe('its flight', () => {
  const eye = { x: 0, y: 1.6, z: 0 };
  const from = { x: 0.16, y: 1.52, z: 0 };
  const look = (x, y, z) => new THREE.Vector3(x - eye.x, y - eye.y, z - eye.z).normalize();
  const fly = (h, world) => {
    for (let i = 0; i < 400; i++) {
      const hit = stepHatchet(h, 1 / 60, H, world);
      if (hit) return hit;
    }
    return null;
  };

  it('lands where the crosshair is, drop and all', () => {
    const goal = { x: 0, y: 0, z: 14 };
    const hit = fly(throwAt(from, goal, H), { targets: [], stop: open });
    expect(hit.kind).toBe('solid');
    expect(Math.hypot(hit.x - goal.x, hit.z - goal.z)).toBeLessThan(0.4);
  });

  it('has one the crosshair is near enough to, the nearest of two, and not one well off it or out of range', () => {
    const near = zombie(0.5, 10);
    expect(throwTarget(eye, look(0, 1.2, 10), [near], H)?.target).toBe(near);
    expect(throwTarget(eye, look(0, 1.2, 10), [zombie(2, 10)], H)).toBeNull();
    expect(throwTarget(eye, look(0, 1.2, 40), [zombie(0, 40)], H)).toBeNull();
    expect(throwTarget(eye, look(0, 1.2, -10), [near], H)).toBeNull();
    const far = zombie(0, 16);
    const close = zombie(0, 8);
    expect(throwTarget(eye, look(0, 1.4, 16), [far, close], H).target).toBe(close);
    expect(throwTarget(eye, look(0, 1.2, 10), [near], H, () => false)).toBeNull(); // a trunk in the way
  });

  it('hits one that keeps walking, and misses one that leaps away', () => {
    for (const [speed, struck] of [[1.2, true], [9, false]]) {
      const z = zombie(0, 16);
      const a = throwTarget(eye, look(0, 1.3, 16), [z], H);
      const h = throwAt(from, { x: z.x, y: a.up, z: z.z }, H);
      h.target = z;
      h.up = a.up;
      let hit = null;
      for (let i = 0; i < 400 && !hit; i++) {
        z.x += speed / 60;
        hit = stepHatchet(h, 1 / 60, H, { targets: [z], stop: open });
      }
      expect(hit.kind === 'target').toBe(struck);
    }
  });

  it('is there quickly enough to be worth it, across a clearing', () => {
    const h = throwAt(from, { x: 0, y: 1, z: 20 }, H);
    expect(h.left).toBeLessThan(1);
  });
});

// Tom, the real weapons and hatchets, no scene.
function scene(zombies = [], spots = []) {
  const bus = new EventBus();
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 1.6, 0);
  cam.lookAt(0, 1.3, 10);
  cam.updateMatrixWorld();
  const player = { camera: cam, position: new THREE.Vector3(), rng: null, sprinting: false, state: 'ground', addRecoil() {}, addShake() {}, slowFor() {}, crouched: true };
  const calls = { startle: 0, alert: 0, provoke: [], sounds: [] };
  const enemies = {
    living: zombies,
    damage(z, amount) {
      z.health -= amount;
      if (z.health <= 0) z.alive = false;
      return !z.alive;
    },
    provoke: (z) => calls.provoke.push(z),
    startle: () => calls.startle++,
    alert: () => calls.alert++,
  };
  const colliders = { query: (x, z, r, out) => { out.length = 0; return out; } };
  const ground = { heightAt: () => 0, rayDistance: open };
  const weapons = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, new Rng(2), bus);
  weapons.init(player, enemies, colliders, ground);
  weapons.stealth = config.stealth;
  const inventory = { hatchets: 0 };
  const combat = { weapons, inventory, alive: true, sfx: { play: (n) => calls.sounds.push(n) }, hud: { pickup() {} } };
  const h = new Hatchets(config, bus, spots);
  h.init(null, { combat, player, ground, colliders, floorAt: () => 0, place: (s) => ({ x: s.x, y: 0, z: s.z, yaw: 0 }) });
  let held = false;
  const input = { isDown: () => held, activeDevice: 'gamepad' };
  const run = (seconds, holding = false, free = true) => {
    held = holding;
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      weapons.shotTime += 1 / 60;
      h.update(1 / 60, input, true, free);
    }
  };
  return { h, weapons, inventory, player, combat, bus, calls, run };
}

describe('the kill', () => {
  it('puts down one that hasn\'t noticed him, whichever way it faces, and nobody near so much as turns', () => {
    for (const facing of [0, Math.PI]) {
      const z = zombie(0, 10, { facing });
      const other = zombie(1.5, 10.5);
      const s = scene([z, other]);
      const heard = [];
      for (const e of ['weapon:fired', 'weapon:impact', 'weapon:swing']) s.bus.on(e, () => heard.push(e));
      s.h.count = 1;
      expect(s.h.throwIt()).toBe(true);
      s.run(1.2);
      expect(z.alive).toBe(false);
      expect(z.silenced).toBe(true); // (the gas station's pack stays put: encounters/GasStation.js)
      expect(other.alive).toBe(true);
      expect(other.mode).toBe('wander');
      expect(s.calls.startle + s.calls.alert + s.calls.provoke.length).toBe(0);
      expect(heard).toEqual([]);
    }
  });

  it('a miss is as quiet', () => {
    const z = zombie(3, 10);
    const s = scene([z]);
    s.h.count = 1;
    s.h.throwIt();
    s.run(2);
    expect(z.alive).toBe(true);
    expect(s.calls.startle + s.calls.alert + s.calls.provoke.length).toBe(0);
  });

  it('one after him, and the big ones, take it as a hit and know where it came from', () => {
    for (const more of [{ mode: 'chase' }, { variant: 'screamer', health: 600 }]) {
      const z = zombie(0, 10, { health: 200, ...more });
      const was = z.health;
      const s = scene([z]);
      s.h.count = 1;
      s.h.throwIt();
      s.run(1.2);
      expect(z.alive).toBe(true);
      expect(z.health).toBeLessThan(was);
      expect(z.silenced).toBeUndefined();
      expect(s.calls.provoke).toEqual([z]);
    }
  });

  // Dec 25 (Aaron, his playtest).
  it('puts it down whatever it is wearing or holding, if it has not seen him', () => {
    const shield = { up: true, aside: 0, cos: Math.cos(1), ahead: 0.4, bottom: 0.2, top: 1.9, rockFor: 0.3 };
    for (const more of [{ variant: 'police', health: 400 }, { variant: 'army', helmet: 60 }, { variant: 'riot', shield: { ...shield }, health: 500 }]) {
      const z = zombie(0, 10, { facing: Math.PI, ...more });
      const s = scene([z]);
      s.h.count = 1;
      s.h.throwIt();
      s.run(1.2);
      expect(z.alive, more.variant).toBe(false);
      expect(s.calls.provoke).toEqual([]);
    }
  });

  it('once seen, is worth a hit from the shovel, the head no more, and a riot shield stops it', () => {
    expect(H.damage).toBe(config.weapons.shovel.damage);
    for (const at of [1.6, 1.0]) {
      const z = zombie(0, 10, { mode: 'chase' });
      const s = scene([z]);
      s.player.camera.lookAt(0, at, 10);
      s.player.camera.updateMatrixWorld();
      s.h.count = 1;
      s.h.throwIt();
      s.run(1.2);
      expect(z.health).toBe(90 - config.weapons.shovel.damage);
    }
    const z = zombie(0, 10, { mode: 'chase', facing: Math.PI, shield: { up: true, aside: 0, cos: Math.cos(1), ahead: 0.4, bottom: 0.2, top: 1.9, rockFor: 0.3 } });
    const s = scene([z]);
    s.h.count = 1;
    s.h.throwIt();
    s.run(1.2);
    expect(z.health).toBe(90);
  });

  it('goes by how things stood as he threw: one that notices with it in the air still goes down', () => {
    const z = zombie(0, 16);
    const s = scene([z]);
    s.player.camera.lookAt(0, 1.2, 16);
    s.player.camera.updateMatrixWorld();
    s.h.count = 1;
    s.h.throwIt();
    s.run(0.2);
    z.mode = 'chase';
    s.run(1);
    expect(z.alive).toBe(false);
  });

  it('the eye by the crosshair says what a throw would do, crouched or not, only with one in his hand', () => {
    const calm = { chasing: false, wary: false };
    const z = zombie(0, 10);
    const s = scene([z]);
    s.weapons.setSlot('rifle', true);
    s.weapons.selectId('rifle');
    s.h.count = 1;
    s.run(0.1);
    const eye = (w = calm) => s.combat.throwEye(w, 1);
    expect(eye()).toBeUndefined();
    s.weapons.selectId('hatchet');
    s.player.crouched = false;
    expect(eye()).toBe('hidden');
    z.mode = 'suspicious';
    expect(eye()).toBe('wary');
    z.mode = 'chase';
    expect(eye()).toBe('seen');
    // One after him, but it's another he's looking at.
    z.mode = 'wander';
    expect(eye({ chasing: true, wary: false })).toBe('hidden');
    z.x = 30;
    expect(eye({ chasing: true, wary: false })).toBe('seen');
    expect(eye()).toBe('hidden');
    s.h.count = 0;
    expect(eye()).toBeUndefined();
    // It never says a throw will do what it won't.
    for (const more of [{}, { mode: 'suspicious' }, { mode: 'chase' }, { variant: 'screamer' }, { variant: 'earl' }, { kind: 'mutant' }, { kind: 'mutant', mode: 'chase' }, { state: 'rise' }]) {
      const e = zombie(0, 5, more);
      expect(['hidden', 'wary'].includes(throwEye(e, config.stealth, calm)), JSON.stringify(more)).toBe(unsuspecting(e, config.stealth));
    }
  });

  it('from any side; the shovel still needs its back', () => {
    const z = zombie(0, 1.6, { facing: Math.PI });
    expect(unsuspecting(z, config.stealth)).toBe(true);
    expect(canTakeDown({ x: 0, z: 0 }, z, config.stealth)).toBe(false);
    for (const more of [{ mode: 'chase' }, { alive: false }, { state: 'rise' }, { variant: 'screamer' }, { variant: 'earl' }, { kind: 'mutant' }]) expect(unsuspecting(zombie(0, 5, more), config.stealth), JSON.stringify(more)).toBe(false);
  });
});

describe('carrying, losing and getting them back', () => {
  it('three at most; a fourth stays where it is', () => {
    const spots = [0, 1, 2, 3].map((i) => ({ id: `s${i}`, pose: 'stuck', x: i * 0.2, y: 0.4, z: 0 }));
    const s = scene([], spots);
    for (let i = 0; i < 6; i++) {
      s.run(0.5, true);
      s.run(0.1);
    }
    expect(s.h.count).toBe(H.carry);
    expect(H.carry).toBe(3);
    expect(s.h.taken.size).toBe(3);
    expect(s.h.hud.prompt).toBe('');
    expect(s.weapons.id).toBe('hatchet');
  });

  it('waits its turn while another prompt is up', () => {
    const s = scene([], [{ id: 'a', pose: 'hung', x: 0.5, y: 1, z: 0 }]);
    s.run(1, true, false);
    expect(s.h.count).toBe(0);
    expect(s.h.hud.prompt).toBe('');
  });

  it('lies where it fell, by the body, till he walks over it', () => {
    const z = zombie(0, 10);
    const s = scene([z]);
    s.h.count = 1;
    s.h.throwIt();
    s.run(3);
    const [lying] = s.h.out;
    expect(lying.state).toBe('lying');
    expect(Math.hypot(lying.x - z.x, lying.z - z.z)).toBeLessThan(1);
    expect(s.h.count).toBe(0);
    s.player.position.set(lying.x, 0, lying.z + 0.5);
    s.run(0.1);
    expect(s.h.count).toBe(1);
    expect(s.h.out.length).toBe(0);
  });

  it('stays in a trunk, at the bark as it is drawn; too high, it falls', () => {
    for (const [up, sticks] of [[1.5, true], [H.arm + 0.6, false]]) {
      const s = scene();
      s.h.colliders = { query: (x, z, r, out) => { out.length = 0; out.push({ x: 0, z: 5, r: 0.3, tree: 7 }); return out; } };
      s.weapons.colliders = s.h.colliders;
      s.h.trunkRadius = (i) => (i === 7 ? 0.2 : 9);
      s.player.camera.lookAt(0, up, 5);
      s.player.camera.updateMatrixWorld();
      s.h.count = 1;
      s.h.throwIt();
      s.run(0.6);
      const [h] = s.h.out;
      expect(h.state).toBe('lying');
      const edge = new THREE.Vector3(0, HATCHET.edge.y, HATCHET.edge.z).applyQuaternion(h.quat).add(h.pos);
      if (sticks) {
        expect(edge.y).toBeGreaterThan(1.2);
        expect(5 - edge.z).toBeGreaterThan(0.12); // in it, by a couple of centimetres
        expect(5 - edge.z).toBeLessThan(0.21);
      } else expect(edge.y).toBeLessThan(0.05);
    }
  });

  it('is gone for good after a while, but not from under his nose; and there are never many about', () => {
    const s = scene();
    s.h.count = 1;
    s.h.throwIt();
    s.run(2);
    s.h.out[0].age = H.life + 1;
    s.player.position.set(s.h.out[0].x + H.keepNear - 1, 0, s.h.out[0].z);
    s.run(0.1);
    expect(s.h.out.length).toBe(1);
    s.player.position.set(s.h.out[0].x + H.keepNear + 1, 0, s.h.out[0].z);
    s.run(0.1);
    expect(s.h.out.length).toBe(0);
    for (let i = 0; i < 20; i++) {
      s.h.count = 1;
      s.h.throwIt();
    }
    expect(s.h.out.length).toBeLessThanOrEqual(H.most);
  });

  it('is in the rotation while he has one, and the last one thrown he\'s back to what he held', () => {
    const s = scene();
    s.weapons.setSlot('rifle', true);
    s.weapons.selectId('rifle');
    s.run(1);
    expect(s.weapons.order).not.toContain('hatchet');
    s.h.count = 1;
    s.run(0.1);
    expect(s.weapons.order).toContain('hatchet');
    s.weapons.selectId('hatchet');
    s.run(0.5);
    s.weapons.shotTime = 0;
    s.h.throwIt();
    s.run(H.settle - 0.1);
    expect(s.weapons.id).toBe('hatchet'); // (the throw's seen through)
    s.run(0.3);
    expect(s.weapons.id).toBe('rifle');
    expect(s.weapons.order).not.toContain('hatchet');
  });

  it('one press past it is the rifle', () => {
    const ids = config.weapons.rotation.map((r) => r.id);
    expect(ids.indexOf('rifle') - ids.indexOf('hatchet')).toBe(1);
  });

  it('saves what he carries, with any lying about, and which are found; an old save has none', () => {
    const s = scene([], [{ id: 'a', pose: 'hung', x: 0.5, y: 1, z: 0 }]);
    s.run(0.6, true);
    s.h.throwIt();
    const saved = JSON.parse(JSON.stringify(s.h.saveState()));
    expect(saved).toEqual({ carried: 1, taken: ['a'] });
    const t = scene([], [{ id: 'a', pose: 'hung', x: 0.5, y: 1, z: 0 }]);
    t.h.loadState(saved);
    expect(t.h.count).toBe(1);
    expect(t.h.shown().length).toBe(0);
    t.h.loadState(undefined);
    expect(t.h.count).toBe(0);
    expect(t.h.shown().length).toBe(1);
  });
});

describe('where they are, and how they look', () => {
  it('one at Earl\'s store, one at the campground, one in the garage (Aaron\'s three); Dec 27: three more, in the Pruitts\' house, the storm shelter and the outpost\'s supplies', () => {
    expect(data.spots.map((s) => s.at).sort()).toEqual(['campsite', 'farm', 'garage', 'gasStation', 'outpost', 'shelter']);
    expect(new Set(data.spots.map((s) => s.id)).size).toBe(data.spots.length);
  });

  it('the camp\'s is in the top of its stump', () => {
    const s = data.spots.find((h) => h.at === 'campsite');
    const stump = campsite.props.dressing.stump;
    expect([s.x, s.z]).toEqual([stump.x, stump.z]);
    expect(s.y).toBeCloseTo(0.45);
  });

  it('the outpost\'s is in the lid of its crate; the shelter\'s is on its nails, on the wall by the ladder; the house\'s is indoors', () => {
    const at = (k) => data.spots.find((h) => h.at === k);
    const crate = outpost.compound.supplies;
    expect(Math.hypot(at('outpost').x - crate.x, at('outpost').z - crate.z)).toBeLessThan(0.3);
    const nails = config.stormShelter.look.room.hatchetNails;
    const room = shelter.room;
    expect(at('shelter').x).toBe(nails.x);
    expect(at('shelter').y + HATCHET.hang).toBeCloseTo(nails.y, 1);
    expect(at('shelter').z).toBeGreaterThan(-room.hz);
    expect(at('shelter').z).toBeLessThan(-room.hz + 0.1);
    const h = FARM.house;
    expect(at('farm').x).toBeGreaterThan(h.part); // the big room
    expect(at('farm').x).toBeLessThan(h.x1);
    expect(at('farm').z).toBeGreaterThan(h.z0);
    expect(at('farm').z).toBeLessThan(h.z1);
  });

  it('stuck: its edge is just in, its handle up and out of it; hung: the handle down', () => {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const at = (y, z) => new THREE.Vector3(0, y, z).applyQuaternion(quat).add(pos);
    hatchetPose('stuck', new THREE.Vector3(0, 0.45, 0), 0.7, pos, quat);
    expect(at(HATCHET.edge.y, HATCHET.edge.z).y).toBeLessThan(0.45);
    expect(at(HATCHET.edge.y, HATCHET.edge.z).y).toBeGreaterThan(0.41);
    expect(at(HATCHET.butt, 0).y).toBeGreaterThan(0.6);
    hatchetPose('hung', new THREE.Vector3(0, 1.3, 0), 0, pos, quat);
    expect(at(HATCHET.butt, 0).y).toBeCloseTo(1.3 + HATCHET.butt);
    hatchetPose('wall', new THREE.Vector3(0, 1.3, 5), 0, pos, quat); // thrown toward +z
    expect(at(HATCHET.edge.y, HATCHET.edge.z).z).toBeGreaterThan(5);
    expect(at(HATCHET.butt, 0).z).toBeLessThan(5);
  });

  it('catches the torch: all of it in the middle of the beam, nothing off to the side or a long way off', () => {
    const t = H.look.torch;
    expect(inBeam(8, 0, t)).toBe(1);
    expect(inBeam(8, 0.3, t)).toBeGreaterThan(0);
    expect(inBeam(8, 0.3, t)).toBeLessThan(1);
    expect(inBeam(8, 0.6, t)).toBe(0);
    expect(inBeam(t.reach + 1, 0, t)).toBe(0);
  });

  it('is a small shape with every face the right way out', () => {
    const g = hatchetGeometry({ look: H.look.world });
    expect(g.attributes.position.count / 3).toBeLessThan(900);
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(0.35);
    expect(size.y).toBeLessThan(0.42);
    // The volume its faces enclose is positive when they face out.
    const p = g.attributes.position;
    let v = 0;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) v += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
    expect(v).toBeGreaterThan(0.00005);
  });
});
