// Dec 23: Aaron's notes from replaying Part One: the flare gun in the rotation, sneaking and the flashlight, Earl's
// note, and how the family talk.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { Weapons } from '../src/player/Weapons.js';
import { Flares } from '../src/combat/Flares.js';
import { Flashlight } from '../src/player/Flashlight.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import { FamilyTalk } from '../src/story/FamilyTalk.js';
import papers from '../src/data/papers.json';
import dialogue from '../src/data/dialogue.json';

const gunsAnd = (flares, ...ids) => {
  const w = new Weapons(config.weapons, config.aiming, config.aimAssist, config.player, null, { emit() {} });
  w.init({}, {}, {}, null);
  for (const id of ids) w.take(id);
  const f = Object.create(Flares.prototype);
  Object.assign(f, { cfg: config.flares, weapons: w, inventory: { flares }, before: null, heldId: null, held: 0 });
  const wait = (s) => {
    for (let t = 0; t < s; t += 0.1) {
      w.shotTime += 0.1;
      f.updateSlot(0.1);
    }
  };
  return { w, f, wait };
};

describe('the flare gun is one of his guns ("add the flare gun into the gun rotation like normal")', () => {
  it('is in the RB / LB rotation while he has flares, and only then', () => {
    expect(config.weapons.rotation.some((r) => r.weapons.includes('flareGun'))).toBe(true);
    const { w, f, wait } = gunsAnd(0, 'rifle', 'shotgun');
    wait(0.2);
    expect(w.order).not.toContain('flareGun');
    f.inventory.flares = 2;
    wait(0.2);
    expect(w.order).toContain('flareGun');
  });

  it('the last one fired, it comes down after a moment and what he really held comes back up', () => {
    const { w, f, wait } = gunsAnd(1, 'rifle', 'shotgun');
    w.selectId('shotgun');
    wait(1);
    w.selectId('rifle'); // passed on the way round
    wait(0.2);
    w.selectId('flareGun');
    wait(0.5);
    expect(w.id).toBe('flareGun');
    f.inventory.flares = 0;
    w.shotTime = 0;
    f.updateSlot(0.01);
    expect(w.id).toBe('flareGun'); // the shot settles first
    wait(config.flares.lowerAfter + 0.2);
    expect(w.id).toBe('shotgun');
    expect(w.order).not.toContain('flareGun');
  });

  it('Y is the flashlight now, and nothing fires a flare but the trigger', () => {
    for (const line of [config.input.gamepadBindings, config.input.keyBindings]) expect(line).not.toHaveProperty('flare');
    expect(config.input.gamepadBindings.flashlight).toContain('Y');
    expect(config.weapons.flareGun.kind).toBe('flare');
  });
});

describe('sneaking turns the flashlight off', () => {
  const torch = () => Object.assign(Object.create(Flashlight.prototype), { on: true, light: {}, spill: {}, bus: { emit() {} }, sneaking: false });

  it('as he goes down; it is his to turn back on, and standing up leaves it as it is', () => {
    const f = torch();
    f.setOn = function (on) { this.on = on; };
    f.sneak(false);
    expect(f.on).toBe(true);
    f.sneak(true);
    expect(f.on).toBe(false);
    f.setOn(true); // Y
    f.sneak(true);
    expect(f.on).toBe(true);
    f.setOn(false);
    f.sneak(false);
    expect(f.on).toBe(false);
  });
});

describe("Earl's note", () => {
  it('is a note to his wife: the shelter, not the tunnel; nothing about the rounds he never found', () => {
    const text = JSON.stringify(papers);
    expect(text).toMatch(/Marcy/);
    expect(text).toMatch(/get out through the tunnel/);
    const gas = dialogue.lines.find((l) => l.id === 'gas.note').text;
    expect(gas).toMatch(/get the shelter ready/);
    expect(gas).toMatch(/through the tunnel/);
    expect(gas).not.toMatch(/round|rifle/i);
  });
});

describe('talking (they "kind of bounce up and down")', () => {
  const family = () => {
    const r = new FamilyRenderer(config.family, config.story.family);
    r.init(new THREE.Group(), config.story.family.map((_, i) => ({ x: i, z: 0 })), 0, 0);
    return r;
  };
  const headBone = (p) => p.names.indexOf('head') * 3;

  it('nobody leaves the floor, and only the one talking moves with it', () => {
    const quiet = family();
    const r = family();
    r.setTalking(1, true);
    let moved = [0, 0, 0];
    for (let t = 0; t < 6; t += 1 / 30) {
      r.update(1 / 30);
      quiet.update(1 / 30);
      r.people.forEach((p, i) => {
        expect(p.mesh.position.y).toBe(0);
        expect(p.cur[p.list.length * 3]).toBeCloseTo(quiet.people[i].cur[p.list.length * 3], 6); // the hips' height
        moved[i] = Math.max(moved[i], Math.abs(p.cur[headBone(p)] - quiet.people[i].cur[headBone(p)]));
      });
    }
    expect(moved[0]).toBe(0);
    expect(moved[2]).toBe(0);
    expect(moved[1]).toBeGreaterThan(0.02);
    expect(moved[1]).toBeLessThan(0.15); // radians: a nod
  });

  it('eases out when the line ends, the mouth shut at once', () => {
    const r = family();
    r.setTalking(0, true);
    let open = 0;
    for (let t = 0; t < 4; t += 1 / 30) {
      r.update(1 / 30);
      open = Math.max(open, r.people[0].open.value);
    }
    expect(open).toBeGreaterThan(0.5);
    expect(open).toBeLessThanOrEqual(1);
    r.setTalking(0, false);
    r.update(1 / 30);
    expect(r.people[0].open.value).toBe(0);
    expect(r.people[0].talk).toBeGreaterThan(0.5);
    for (let t = 0; t < 2; t += 1 / 30) r.update(1 / 30);
    expect(r.people[0].talk).toBeLessThan(0.01);
  });

  it("is whoever's line is typing on, face to face and not on the radio", () => {
    const talk = Object.create(FamilyTalk.prototype);
    const on = [];
    Object.assign(talk, { ids: config.story.family, setTalking: (i, v) => (on[i] = v), subtitles: { talking: 'wyatt', current: {} } });
    talk.updateTalking();
    expect(on).toEqual(config.story.family.map((id) => id === 'wyatt'));
    talk.subtitles.current.radio = true;
    talk.updateTalking();
    expect(on.some(Boolean)).toBe(false);
  });
});
