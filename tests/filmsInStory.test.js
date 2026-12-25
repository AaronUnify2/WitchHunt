// The three films where they are in the story (Dec 25; docs/MEDIA_PLAN.md): the training film before the opening, Earl's
// tape on his set in the farmhouse, and the Unlit Room on the set in the road.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { config, makeGround, makeMap } from './mapFixture.js';
import { FirstDay } from '../src/story/FirstDay.js';
import { OldSet } from '../src/encounters/OldSet.js';
import { PruittFarm } from '../src/encounters/PruittFarm.js';
import { RoadSet, roadSetPlace } from '../src/encounters/RoadSet.js';
import { WatchQueue } from '../src/story/WatchQueue.js';
import { FARM } from '../src/render/pruittFarmModel.js';
import { addRoom, readRoom } from '../src/render/rooms.js';
import { flickerAt } from '../src/render/oldScreens.js';
import { roadFrame } from '../src/world/road.js';
import { validateCutscenes, cutsceneLength } from '../src/story/cutsceneTimeline.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import cluster from '../src/data/openingCluster.json';

const scene = (id) => cutsceneData.cutscenes.find((c) => c.id === id);
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const flags = (...on) => {
  const set = new Set(on);
  return { has: (f) => set.has(f), setFlag: (f, v = true) => (v ? set.add(f) : set.delete(f)) };
};
const fakeSfx = () => {
  const held = [];
  return { held, loop: (name) => (held.push({ name, on: true, at: 0, level(v) { this.at = v; }, stop() { this.on = false; } }), held.at(-1)) };
};
const read = (path) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
beforeAll(() => {
  globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
  addRoom('roadset', readRoom(read('public/rooms/roadset.bin')), new THREE.Texture());
});

describe('the training film opens a New Run', () => {
  it('plays the film, then Site GZ, then Tom waking; each carries on if one of them is skipped', () => {
    const played = [];
    const day = Object.create(FirstDay.prototype);
    Object.assign(day, { cutscenes: { play: (id, { onDone }) => (played.push(id), onDone(true), true) }, placeForWaking() {}, openingDone: () => played.push('done') });
    day.playOpening();
    expect(played).toEqual(['opening.training', 'opening.coldOpen', 'opening.wake', 'done']);
  });

  it('cuts from the scissors straight to the ring: no black, no fade in, the first line at once', () => {
    const cold = scene('opening.coldOpen');
    expect(cold.startBlack).toBeFalsy();
    expect(cold.tracks.filter((e) => e.do === 'fade' && e.at < 1)).toEqual([]);
    expect(Math.min(...cold.tracks.filter((e) => e.do === 'line').map((e) => e.at))).toBeLessThan(0.5);
    expect(cutsceneLength(cold)).toBeLessThan(25);
  });

  it('has no line of the cold open talked over by the next', () => {
    const said = scene('opening.coldOpen').tracks.filter((e) => e.do === 'line').sort((a, b) => a.at - b.at);
    for (let i = 1; i < said.length; i++) {
      const l = lines[said[i - 1].line];
      expect(said[i - 1].at + l.text.length / (l.rate ?? config.subtitles.lettersPerSecond)).toBeLessThanOrEqual(said[i].at + 0.05);
    }
  });
});

describe('a set with a film on it (OldSet)', () => {
  const make = () => {
    const sfx = fakeSfx();
    const watch = new WatchQueue(null);
    const play = vi.fn();
    const screen = { mode: 'paused', level: 0.5, update: vi.fn() };
    const set = new OldSet({ id: 'x', words: 'play it', files: {}, cfg: { reach: 2, from: 50, till: 90, light: { intensity: 4 } }, sound: { name: 'tapeHum', gain: 1, hears: 5 }, screen, watch, sfx, play });
    set.film = { near: vi.fn(), ready: true };
    set.lamp = { intensity: 0 };
    return { set, sfx, watch, play, screen };
  };
  const at = (d, more) => ({ d, live: true, free: true, playing: true, ...more });

  it('offers its button only at it, on foot, unwatched, and takes it back', () => {
    const { set, watch, play } = make();
    set.update(0.1, at(3));
    expect(watch.has('x')).toBe(false);
    set.update(0.1, at(1.5));
    set.update(0.1, at(1.5));
    expect(watch.queue.length).toBe(1);
    expect(watch.queue[0].pad).toBe('D-pad down: play it');
    set.update(0.1, at(1.5, { free: false }));
    expect(watch.has('x')).toBe(false);
    set.update(0.1, at(1.5));
    set.update(0.1, at(4));
    expect(watch.has('x')).toBe(false);
    set.update(0.1, at(1, { live: false }));
    expect(watch.has('x')).toBe(false);
    set.film.ready = false; // (its files still coming)
    set.update(0.1, at(1));
    expect(watch.has('x')).toBe(false);
    set.film.ready = true;
    set.update(0.1, at(1));
    watch.queue[0].play();
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('is heard nearby only, quieter further off, and not while a film has the world stopped', () => {
    const { set, sfx } = make();
    set.update(0.1, at(8));
    expect(sfx.held.length).toBe(0);
    set.update(0.1, at(4));
    const far = sfx.held[0].at;
    set.update(0.1, at(1));
    expect(sfx.held[0].at).toBeGreaterThan(far);
    set.update(0.1, at(1, { playing: false }));
    expect(sfx.held[0].on).toBe(false);
  });

  it('lights the room by its picture, and is off when dead or a long way off', () => {
    const { set, screen } = make();
    set.update(0.1, at(10));
    expect(set.on).toBe(true);
    expect(set.lamp.intensity).toBe(2);
    set.update(0.1, at(60));
    expect(set.on).toBe(false);
    screen.mode = 'dead';
    set.update(0.1, at(1));
    expect(set.on).toBe(false);
  });

  it('flickers between dim and bright, never out and never past full', () => {
    const all = Array.from({ length: 2000 }, (_, i) => flickerAt(i / 40));
    expect(Math.min(...all)).toBeGreaterThan(0.05);
    expect(Math.max(...all)).toBeLessThanOrEqual(1.3);
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(0.2);
  });
});

describe("Earl's tape in the farmhouse", () => {
  it('stands where the room was made with it, with room to get by', () => {
    const { earlTv } = readRoom(read('public/rooms/farmhouse.bin')).header;
    expect(Math.hypot(Math.abs(earlTv[0]) - Math.abs(FARM.tv.x), earlTv[2] - FARM.tv.z)).toBeLessThan(0.35);
    expect(earlTv[3]).toBe(FARM.tv.yaw);
  });

  it('switches the stereo off, plays, and is snow after', () => {
    const farm = Object.create(PruittFarm.prototype);
    const got = [];
    const set = new Set();
    Object.assign(farm, {
      stereoOn: true, applyGenerator() { got.push(['stereo', this.stereoOn]); }, model: { screen: { set: (m) => got.push(['screen', m]) } },
      set: (f) => set.add(f), has: (f) => set.has(f), cutscenes: { play: (id, { onDone }) => (got.push(['film', id]), onDone(false), true) },
    });
    farm.playTape();
    expect(got).toEqual([['stereo', false], ['film', 'bigfoot.tape'], ['screen', 'snow']]);
    expect(set.has('earlTapeSeen')).toBe(true);
  });

  it("can be seen again from the ledger's Monitors page", () => {
    expect(scene('bigfoot.tape').rewatch).toBeTruthy();
  });
});

describe('the set in the road', () => {
  const map = makeMap();
  const place = roadSetPlace(map, config.roadSet.past);

  it('is on the centre line just past the tunnel turning, facing it, clear of the wrecks', () => {
    const along = cluster.roadNorth.branchAlong - config.roadSet.past;
    const f = roadFrame(map.road, along);
    expect(Math.hypot(place.x - f.x, place.z - f.z)).toBeLessThan(0.01);
    const turning = roadFrame(map.road, cluster.roadNorth.branchAlong);
    const [dx, dz] = [turning.x - place.x, turning.z - place.z];
    expect((Math.sin(place.yaw) * dx + Math.cos(place.yaw) * dz) / Math.hypot(dx, dz)).toBeGreaterThan(0.9);
    for (const w of cluster.road.wrecks) expect(Math.abs(w.along - along)).toBeGreaterThan(20);
    expect(roadSetPlace(null, 40)).toBe(null);
  });

  const make = (...on) => {
    const progress = flags(...on);
    const player = { position: { x: place.x + 60, z: place.z }, riding: false };
    const inserted = [];
    const films = [];
    const cutscenes = { active: false, liveTargets: new Map(), missed: false, play(id, { onDone }) { films.push(id); onDone(Boolean(this.missed), Boolean(this.missed)); return true; } };
    const set = new RoadSet(config, null);
    const group = new THREE.Scene();
    set.init(group, { world: { map, ground: makeGround() }, player, progress, cutscenes, watch: new WatchQueue(null), colliders: { insert: (c) => inserted.push(c) }, placeLights: null, sfx: fakeSfx() });
    set.set.film = { near: vi.fn(), wanted: false, ready: true };
    return { set, progress, player, inserted, films, cutscenes, group };
  };
  const stand = (g, d) => {
    g.player.position.x = g.set.glass.x + Math.sin(place.yaw) * d;
    g.player.position.z = g.set.glass.z + Math.cos(place.yaw) * d;
    g.set.update(0.1, true);
  };

  it("isn't there till Ellen's call to the tunnel, nor once Part One's done with the road", () => {
    const g = make();
    stand(g, 5);
    expect(g.set.model).toBe(null);
    g.progress.setFlag('tunnelCall');
    stand(g, 5);
    stand(g, 5);
    expect(g.set.set.screen.mode).toBe('flicker');
    expect(g.inserted.length).toBe(4); // the cabinet, a chair, a chair
    const [x, y, z] = g.set.model.header.screen;
    expect(Math.hypot(place.x + Math.sin(place.yaw) * z + Math.cos(place.yaw) * x - g.set.glass.x, place.z + Math.cos(place.yaw) * z - Math.sin(place.yaw) * x - g.set.glass.z)).toBeLessThan(0.1);
    expect(g.set.y + y).toBeCloseTo(g.set.glass.y, 2);
    // Room to walk up between the chairs, to where the button is.
    const [a, b] = g.inserted.slice(2);
    expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r).toBeGreaterThan(2 * config.player.radius + 0.2);
    expect(config.roadSet.reach).toBeGreaterThan(Math.hypot(a.x - g.set.glass.x, a.z - g.set.glass.z) + a.r);
    g.progress.setFlag('planeSeen');
    stand(g, 5);
    expect(g.set.model).toBe(null);
    expect(g.inserted.every((c) => c.off)).toBe(true);
    expect(g.group.children.length).toBe(0);
  });

  it('is gone in through, then dead, then not there once he has left', () => {
    const g = make('tunnelCall');
    stand(g, 1.5);
    stand(g, 1.5);
    g.set.watch.queue[0].play();
    expect(g.films).toEqual(['unlit.in', 'unlit.room']);
    expect(g.progress.has('unlitSeen')).toBe(true);
    g.set.watch.clear();
    stand(g, 1.5);
    expect(g.set.set.screen.mode).toBe('dead');
    expect(g.set.watch.has('roadSet')).toBe(false);
    stand(g, config.roadSet.gone - 5);
    expect(g.set.model).not.toBe(null);
    stand(g, config.roadSet.gone + 5);
    expect(g.set.model).toBe(null);
    stand(g, 5);
    expect(g.set.model).toBe(null);
  });

  it('is still to be watched if its film never came', () => {
    const g = make('tunnelCall');
    stand(g, 1.5);
    stand(g, 1.5);
    g.cutscenes.missed = true;
    g.set.goIn();
    expect(g.progress.has('unlitSeen')).toBe(false);
    g.set.set.film.ready = false;
    stand(g, 1.5);
    expect(g.set.set.screen.mode).toBe('snow');
  });

  it("doesn't offer itself to somebody riding past", () => {
    const g = make('tunnelCall');
    g.player.riding = true;
    stand(g, 1.5);
    stand(g, 1.5);
    expect(g.set.watch.has('roadSet')).toBe(false);
  });

  it('has a short way in through its glass', () => {
    const cs = scene('unlit.in');
    expect(validateCutscenes([cs], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(cutsceneLength(cs)).toBeLessThan(4);
    expect(cs.tracks.filter((e) => e.do === 'line')).toEqual([]);
  });
});
