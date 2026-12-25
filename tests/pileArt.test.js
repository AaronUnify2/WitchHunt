// Dec 22 (Aaron, of his concept art: "we got close too but didn't quite reach. Want to take a shot at achieving the
// vision?"; docs/PILE_PLAN.md): the Pile's people, its heap, its eyes, and the dark that comes up with it.
import { downloads } from '../src/core/downloads.js';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Pile } from '../src/ai/Pile.js';
import { config } from '../src/config.js';
import { Tunnel } from '../src/encounters/Tunnel.js';
import { Gloom } from '../src/render/gloom.js';
import { PileRenderer } from '../src/render/PileRenderer.js';
import { addPerson, loadPeople, PEOPLE, PILE_FILES, PILE_PEOPLE, readPerson } from '../src/render/people.js';

const file = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const C = config.pile;
const makePile = (over = {}) => {
  const player = { position: { x: 0, y: 0, z: 30 }, shake() {} };
  const pile = new Pile({ ...C, ...over }, { emit() {}, on: () => () => {} }, {
    ground: { heightAt: () => 0, clamp() {} },
    player,
    combat: { enemies: { spawnZombie: () => ({ alive: true, active: true }), brain: { chase() {} }, alert() {} }, weapons: { extraTargets: [] }, hurtPlayer() {}, sfx: null },
    explosives: { ec: {}, blast() {} },
    rng: () => 0.5,
  });
  return { pile, player, run: (s) => { for (let t = 0; t < s; t += 0.05) pile.update(0.05, true); } };
};
const shown = (view) => view.bodies.meshes.reduce((n, m) => n + m.mesh.geometry.instanceCount, 0);

describe('what the Pile is made of', () => {
  const heap = file('pileheap');

  it('has its eyes where they were sculpted', () => {
    expect(heap.header.eyes).toHaveLength(C.seams.count);
    heap.header.eyes.forEach((e, i) => e.forEach((v, k) => expect(C.seams.at[i][k]).toBeCloseTo(v, 3)));
    expect(C.seams.heart.index).toBe(C.seams.count - 1);
  });

  it('has a place on it for every one of its bodies, all round it', () => {
    const { seats } = heap.header;
    expect(seats).toHaveLength(C.bodies);
    const count = (pose) => seats.filter((s) => s[0] === pose).length;
    expect(count('stand')).toBeGreaterThanOrEqual(8);
    expect(count('carry')).toBeGreaterThanOrEqual(8);
    expect(new Set(seats.map((s) => s[0]))).toEqual(new Set(['stand', 'sit', 'cling', 'hang', 'carry']));
  });

  it('is light enough for the tablet: thirty people and the heap under 110,000 triangles', () => {
    expect(heap.index.length / 3).toBeLessThan(21000);
    const people = PILE_PEOPLE.map(file);
    for (const p of people) {
      expect(p.index.length / 3).toBeLessThan(3000);
      for (const i of p.index) if (i >= p.header.vertices) throw new Error('a triangle off the end');
    }
    expect(heap.index.length / 3 + 30 * Math.max(...people.map((p) => p.index.length / 3))).toBeLessThan(110000);
  });

  it("its people are on the family's own skeleton", () => {
    const names = file(PEOPLE[0]).header.joints.map((j) => j[0]).sort();
    for (const id of PILE_PEOPLE) expect(file(id).header.joints.map((j) => j[0]).sort()).toEqual(names);
  });
});

describe('the Pile, drawn', () => {
  it('stands in as a plain heap without the files', () => {
    const { pile, run } = makePile();
    const view = new PileRenderer(pile, { scene: new THREE.Scene(), ground: { heightAt: () => 0 } });
    pile.start(0, 0, 0);
    run(C.emergeSeconds + 0.5);
    expect(() => view.update(0.05)).not.toThrow();
    expect(view.group.visible).toBe(true);
    view.dispose();
  });

  // Dec 22 (Aaron: "First time I loaded him, he was just a meatball. He was missing all the bodies"): a file came late.
  it('puts its people on the moment the last of its files comes, mid-fight or not', () => {
    const { pile, run } = makePile();
    const view = new PileRenderer(pile, { scene: new THREE.Scene(), ground: { heightAt: () => 0 } });
    pile.start(0, 0, 0);
    run(C.emergeSeconds + 0.1);
    for (const id of PILE_FILES.slice(0, -1)) addPerson(id, file(id), new THREE.Texture());
    view.update(0.05);
    expect(view.bodies.ready && view.heap.seats).toBeFalsy();
    addPerson(PILE_FILES.at(-1), file(PILE_FILES.at(-1)), new THREE.Texture());
    for (let i = 0; i < 60; i++) view.update(0.05);
    expect(view.heap.seats).toHaveLength(C.bodies);
    expect(shown(view)).toBe(pile.bodies + pile.flying.length);
    view.dispose();
  });

  it('asks again for a file that does not come', async () => {
    let asked = 0;
    const { get, waits } = downloads;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(downloads, { get: async () => { asked++; throw new Error('offline'); }, waits: [0, 0, 0] });
    await loadPeople(['nobody'], { base: '/' });
    // Each of its two files: once, and again three times.
    await vi.waitFor(() => expect(asked).toBe(8));
    Object.assign(downloads, { get, waits });
    warn.mockRestore();
  });

  it('shows one person for each of its bodies, and fewer as they are knocked off', () => {
    const { pile, run } = makePile();
    const view = new PileRenderer(pile, { scene: new THREE.Scene(), ground: { heightAt: () => 0 } });
    pile.start(0, 0, 0);
    run(C.emergeSeconds + 0.1);
    pile.attack = null;
    const settle = () => { for (let i = 0; i < 60; i++) view.update(0.05); };
    settle();
    expect(shown(view)).toBe(pile.bodies + pile.flying.length);
    pile.bodies = 9;
    pile.flying.length = 0;
    settle();
    expect(shown(view)).toBe(9);
    // Nothing it's told to draw is anywhere silly.
    for (const v of view.bodies.data) if (!Number.isFinite(v)) throw new Error('a bone that is not a number');
    view.dispose();
  });

  it('is held up by the people under it, and comes down when there are none', () => {
    const { pile, run } = makePile();
    pile.start(0, 0, 0);
    run(C.emergeSeconds + 0.1);
    expect(C.legs).toBeUndefined();
    expect(pile.raise).toBeGreaterThan(0.3);
    pile.bodies = 0;
    expect(pile.raise).toBe(0);
  });

  it('turns its face to him, no faster than it can', () => {
    const { pile, player, run } = makePile();
    pile.start(0, 0, 0);
    run(C.emergeSeconds + 0.1);
    player.position = { x: 40, y: 0, z: pile.z };
    const before = pile.face;
    pile.turnFace(0.1);
    expect(Math.abs(pile.face - before)).toBeLessThanOrEqual(C.turn * 0.1 + 1e-6);
    for (let i = 0; i < 60; i++) pile.turnFace(0.05);
    expect(pile.face).toBeCloseTo(Math.atan2(40 - pile.x, 0), 3);
  });
});

describe('the dark that comes up with it', () => {
  const rig = () => {
    const sky = {};
    const road = { lamps: 1 };
    const pile = { alive: true, phase: 'intro', burst: false, start() {}, stop() {}, beginFight() {} };
    const t = new Tunnel(config, { emit() {}, on: () => () => {} });
    t.init({
      world: { map: { roadNorth: { barrier: { x: 0, z: 0 }, portal: { face: -6 } } }, ground: { heightAt: () => 2 } },
      player: { position: { x: 0, y: 2, z: 20 } },
      progress: { has: () => false, setFlag() {} },
      pile,
      makeGloom: () => new Gloom(config.tunnel.gloom, { scene: new THREE.Scene(), sky, ground: { heightAt: () => 2 }, lamps: (on) => (road.lamps = on) }),
    });
    const run = (s) => { for (let i = 0; i < s * 20; i++) t.updateGloom(0.05); };
    return { t, sky, road, pile, run };
  };
  const [close, lift] = config.tunnel.gloom.seconds;

  it('waits till it breaks the ground, closes in, and lifts when it dies', () => {
    const { sky, road, pile, run } = rig();
    run(1);
    expect(sky.gloom ?? null).toBe(null);
    pile.burst = true;
    run(close + 0.5);
    expect(sky.gloom.k).toBe(1);
    expect(pile.lamp.k).toBeGreaterThan(0.3); // the lamp's lit behind it
    expect(road.lamps).toBe(0); // and it's the only one
    pile.alive = false;
    pile.phase = 'dead';
    run(lift / 2);
    expect(sky.gloom.k).toBeLessThan(1);
    run(lift);
    expect(sky.gloom).toBe(null);
    expect(road.lamps).toBe(1);
    expect(pile.lamp.k).toBe(0);
  });

  it('is gone at once on a load', () => {
    const { t, sky, road, pile, run } = rig();
    pile.burst = true;
    run(close);
    t.gloom.clear();
    expect(sky.gloom).toBe(null);
    expect(road.lamps).toBe(1);
    expect(t.gloom.group.visible).toBe(false);
  });
});
