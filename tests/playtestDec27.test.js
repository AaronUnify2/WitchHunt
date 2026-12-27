// Aaron's playtest notes, Dec 27, late (PLAYTEST round 169): the shovel's own shape, Tom's hands off the quad with him, and
// Junie and Wyatt in the lounge till dark. (The Pile's charges: pile.test.js.)
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config, makeMap, makeGround } from './mapFixture.js';
import dialogueData from '../src/data/dialogue.json';
import { shovelGeometry, SHOVEL, SHOVEL_LONG } from '../src/render/shovelModel.js';
import { FamilyStations, inLounge } from '../src/story/FamilyStations.js';
import { Station } from '../src/base/Station.js';
import { stationLayout } from '../src/base/stationLayout.js';
import { Quad } from '../src/world/Quad.js';

describe('the shovel', () => {
  const look = config.viewModel.shovel.look;
  const box = (o) => new THREE.Box3().setFromBufferAttribute(shovelGeometry({ look, ...o }).attributes.position);

  it('is a shovel in his hands: the blade ahead of him, the grip behind, the blade the widest part', () => {
    const b = box({});
    expect(b.min.z).toBeCloseTo(SHOVEL.point, 2);
    expect(b.max.z - b.min.z).toBeCloseTo(SHOVEL_LONG, 1);
    expect(b.max.x).toBeCloseTo(SHOVEL.half, 1);
  });

  it('stands on its point out in the world, and costs a third as much there', () => {
    const b = box({ upright: true, fine: false });
    expect(b.min.y).toBeCloseTo(0, 2);
    expect(b.max.y).toBeCloseTo(SHOVEL_LONG, 1);
    const tris = (o) => {
      const g = shovelGeometry({ look, ...o });
      return (g.index?.count ?? g.attributes.position.count) / 3;
    };
    expect(tris({})).toBeLessThan(8000);
    expect(tris({ fine: false })).toBeLessThan(2500);
  });
});

describe("Tom's hands on the quad", () => {
  it('are told he has got off, once it is parked', () => {
    const told = [];
    const quad = Object.create(Quad.prototype);
    Object.assign(quad, { riding: false, ghost: null, qc: config.quad, made: { update: (...a) => told.push(a) } });
    try {
      quad.update(1 / 60, {}, false, false, 1); // (the rest of it needs a world)
    } catch {
      /* far enough */
    }
    expect(told).toHaveLength(1);
    expect(told[0].at(-1)).toBe(false);
  });
});

describe('the campground', () => {
  it("Wyatt doesn't talk as if anybody's hurt before they've found a thing", () => {
    const line = JSON.stringify(dialogueData).match(/"id":"day1\.05".*?"text":"([^"]*)"/)[1];
    expect(line).toBe("Their car's still there, Dad. Check their shelters.");
  });
});

describe('Day 1, till dark', () => {
  const has = (...flags) => (f) => flags.includes(f);

  it('has Junie and Wyatt in the lounge from the battery till night, on Day 1 only', () => {
    expect(inLounge({ day: 1, phase: 'day' }, has())).toBe(false);
    for (const f of ['campsiteBattery', 'day1Home', 'day1Battery']) expect(inLounge({ day: 1, phase: 'day' }, has(f)), f).toBe(true);
    expect(inLounge({ day: 1, phase: 'dusk' }, has('day1Home'))).toBe(false);
    expect(inLounge({ day: 1, phase: 'night' }, has('day1Home'))).toBe(false);
    expect(inLounge({ day: 2, phase: 'day' }, has('day1Home'))).toBe(false);
  });

  const map = makeMap(1);
  const layout = stationLayout(map.clearings[map.homeIndex], makeGround(1), config.station.layout);

  // The family as the station keeps them, with nothing drawn.
  function rig({ zone = 0 } = {}) {
    const person = () => ({ mesh: { position: new THREE.Vector3(), rotation: {}, visible: true } });
    const people = [person(), person(), person()];
    const station = Object.create(Station.prototype);
    const poses = [];
    Object.assign(station, { layout, floorY: 1, renderer: { familyRenderer: { people } }, familyColliders: [{}, {}, {}], stationColliders: [{}, null, {}], bus: { emit() {} }, poseFamily: (i, p) => (poses[i] = p) });
    const fs = Object.create(FamilyStations.prototype);
    const flags = new Set(['day1Home']);
    Object.assign(fs, { station, layout, clock: { day: 1, phase: 'day' }, progress: { has: (f) => flags.has(f) }, junieAt: layout.cabin.junieSpot, lounging: null, zone: () => zone });
    return { fs, station, people, poses };
  }
  it('sits them down, Junie on the couch and Wyatt in the armchair, and stands them back up in the comms room at night', () => {
    const { fs, people, poses } = rig();
    fs.placeLounge();
    const { junie, wyatt } = layout.cabin.lounge;
    expect(people[2].mesh.position.x).toBeCloseTo(junie.x);
    expect(people[2].mesh.position.z).toBeCloseTo(junie.z);
    expect(people[1].mesh.position.x).toBeCloseTo(wyatt.x);
    expect(poses[1]).toBe('couch');
    expect(poses[2]).toBe('couch');
    expect(fs.junieSpot).toBe(junie);
    fs.clock.phase = 'night';
    fs.placeLounge();
    expect(poses[1]).toBe('stand');
    expect(people[1].mesh.position.x).toBeCloseTo(layout.cabin.family[1].x);
    expect(fs.junieSpot).toBe(layout.cabin.junieSpot);
  });

  it("doesn't move them while he's in the room looking at them, and leaves Wyatt at his barricade till he's done there", () => {
    const { fs, station, people } = rig({ zone: 2 });
    fs.lounging = false;
    fs.placeLounge();
    expect(fs.lounging).toBe(false);
    fs.zone = () => 0;
    station.familyAway = [false, true, false];
    people[1].mesh.position.set(50, 0, 50);
    fs.placeLounge();
    expect(fs.lounging).toBe(true);
    expect(people[1].mesh.position.x).toBe(50);
    expect(station.homePose(1)).toBe('couch'); // where he goes after
  });
});
