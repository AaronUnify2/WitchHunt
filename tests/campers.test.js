// Dec 23 (docs/HANGED_PLAN.md; Aaron: "take a look at the model for the hanged now. I think it's our weakest model"): the
// four campers made ahead of time, alive on the camcorder's tape and dead on the Pruitts' tree.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { Hanged } from '../src/ai/Hanged.js';
import { rayEnemies } from '../src/combat/hitscan.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import { addPerson, CAMPERS, HANGED, readPerson } from '../src/render/people.js';
import { LATER, WORM_CLOTHES } from '../src/core/gameFiles.js';
import { HUMAN_JOINTS } from '../src/render/figureKit.js';
import cutscenes from '../src/data/cutscenes.json';

const read = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const people = { ...config.family.people, ...config.people };
const figure = (id) => {
  const r = new FamilyRenderer({ ...config.family, people }, [id]);
  r.init(new THREE.Group(), [{ x: 0, z: 0 }], 0, 0);
  return r;
};
const pose = (r, name, seconds = 2) => {
  r.setPose(0, name);
  for (let t = 0; t < seconds; t += 0.05) r.update(0.05);
};
const bone = (r, name) => {
  r.meshes[0].updateWorldMatrix(true, true);
  return r.people[0].bones[name].getWorldPosition(new THREE.Vector3());
};

describe('the four campers, alive and hanged', () => {
  const files = {};
  const standIn = figure('hangedB'); // (made before the files come)
  beforeAll(() => {
    for (const id of [...CAMPERS, ...HANGED]) addPerson(id, (files[id] = read(id)), new THREE.Texture());
  });

  it('come while he plays, the campers first (their tape is on Day 1); the old figures stand in till then', () => {
    expect(LATER.flatMap((l) => l.person ?? []).filter((p) => p !== 'prickle' && p !== 'witch' && !WORM_CLOTHES.includes(p)).slice(0, 7)).toEqual([...CAMPERS, ...HANGED]);
    expect(standIn.people[0].material.map).toBeFalsy();
    expect(standIn.knotOf(0, new THREE.Vector3())).toBe(null);
  });

  it('sound files, on the game\'s own bones, light enough for four at once', () => {
    let all = 0;
    for (const [id, p] of Object.entries(files)) {
      expect(p.header.joints.map((j) => j[0]).sort(), id).toEqual(HUMAN_JOINTS.map((j) => j[0] ?? j.name).sort());
      expect(p.index.length / 3, id).toBeLessThan(HANGED.includes(id) ? 19000 : 11500);
      if (HANGED.includes(id)) all += p.index.length / 3;
      for (const i of p.index) if (i >= p.header.vertices) throw new Error(`${id}: a triangle off the end`);
    }
    expect(all).toBeLessThan(74000);
  });

  it('dead, they are stretched: taller, the neck and the arms longer than they were', () => {
    for (const [alive, dead] of [['camperDan', 'hangedA'], ['camperJess', 'hangedB'], ['camperMarcus', 'hangedC']]) {
      const at = (id, name) => new THREE.Vector3(...files[id].header.joints.find((j) => j[0] === name).slice(2));
      const long = (id, a, b) => at(id, a).distanceTo(at(id, b));
      expect(long(dead, 'neck', 'head')).toBeGreaterThan(long(alive, 'neck', 'head') * 2);
      expect(long(dead, 'elbowL', 'wristL')).toBeGreaterThan(long(alive, 'elbowL', 'wristL') * 1.25);
    }
  });

  it('the rope is tied on under an ear, and the head falls away from it: not all the same way', () => {
    const ways = HANGED.map((id) => {
      const r = figure(id);
      pose(r, 'hang');
      const knot = r.knotOf(0, new THREE.Vector3());
      const head = bone(r, 'head');
      const chest = bone(r, 'chest');
      expect(knot.y).toBeGreaterThan(chest.y);
      expect(Math.hypot(knot.x, knot.z), id).toBeLessThan(0.3);
      expect(Math.sign(head.x - chest.x), id).toBe(-Math.sign(files[id].header.knot[0]));
      return Math.sign(head.x - chest.x);
    });
    expect(new Set(ways).size).toBe(2);
  });

  it('on the tape nobody has hung them yet: no noose', () => {
    const tape = cutscenes.cutscenes.find((c) => c.id === 'clip.camcorder');
    const dead = tape.actors.filter((a) => HANGED.includes(a.look));
    expect(dead).toHaveLength(4);
    expect(dead.every((a) => a.noose === false)).toBe(true);
    const r = figure('hangedA');
    const [first, count] = files.hangedA.header.parts.noose;
    expect(first + count).toBe(files.hangedA.header.indices); // (the last piece of it)
    r.untie(0);
    expect(r.meshes[0].geometry.drawRange.count).toBe(first);
    expect(figure('hangedA').meshes[0].geometry.drawRange.count).toBe(Infinity); // (only that one)
  });

  it('lying or crawling, a shot at the head or the shoulders lands (they are well ahead of where it stands)', () => {
    for (const id of HANGED) {
      for (const [name, state] of [['down', 'stun'], ['crawl', 'crawl']]) {
        const r = figure(id);
        pose(r, name);
        const at = config.familyPlot.hanged.ground.headAt[state];
        for (const b of ['head', 'neck', 'chest']) {
          const q = bone(r, b);
          // (straight down on it, and level with it from the side)
          const e = { x: 0, y: 0, z: 0, facing: 0, hitRadius: 0.5, headRadius: config.familyPlot.hanged.ground.headWide, headAt: at };
          expect(rayEnemies({ x: q.x, y: 3, z: q.z }, { x: 0, y: -1, z: 0 }, [e], 9), `${id} ${name} ${b}`).toBeTruthy();
          expect(rayEnemies({ x: 4, y: q.y, z: q.z }, { x: -1, y: 0, z: 0 }, [e], 9), `${id} ${name} ${b}`).toBeTruthy();
        }
      }
    }
  });

  it('the family still blink; the Hanged never do: their eyes are what they are told', () => {
    const r = figure('hangedC');
    const p = r.people[0];
    r.setEyes(0, 1, 0, true);
    expect([p.shut.value, p.lit.value]).toEqual([1, 0]);
    r.setEyes(0, 0, 1);
    pose(r, 'wake', 1);
    expect(p.shut.value).toBeLessThan(0.02);
    expect(p.lit.value).toBeGreaterThan(0.98);
    expect(figure('ellen').people[0].eyes).toBe(null);
  });
});

describe('their eyes say when they can be hurt', () => {
  const flat = { heightAt: () => 0 };
  const H = new Hanged(config.familyPlot.hanged, { player: { position: { x: 0, z: -40 }, velocity: { x: 0, z: 0 } }, ground: flat, bus: { emit() {} }, rng: { next: () => 0.5 }, makeBody: null });
  H.hang([{ x: 4, y: 9, z: 0 }], { x: 0, z: 0 }, HANGED);
  const [h] = H.list;
  const run = (until, most = 12) => {
    for (let t = 0; t < most && h.state !== until; t += 0.05) H.update(0.05);
    expect(h.state).toBe(until);
  };

  it('shut as it hangs dead, but for a moment as its head jerks up', () => {
    expect(H.eyesOf(h)).toEqual([1, 0]);
    H.twitch(0);
    expect(H.eyesOf(h)).toEqual([0, 1]);
    H.update(1);
    expect(H.eyesOf(h)).toEqual([1, 0]);
  });

  it('green on its rope, where nothing hurts it; out once it is cut down, where it can be; green again back in a noose', () => {
    H.wake(h);
    run('perch');
    expect(H.eyesOf(h)).toEqual([0, 1]);
    expect(h.hp).toBe(config.familyPlot.hanged.ground.hp);
    h.takeHit(5, 'body');
    expect(h.hp).toBe(config.familyPlot.hanged.ground.hp);
    h.rope[0].takeHit(99);
    for (const s of ['drop', 'stun', 'crawl', 'tie']) {
      run(s);
      expect(H.eyesOf(h), s).toEqual([0, 0]);
    }
    run('reel');
    expect(H.eyesOf(h)).toEqual([0, 1]);
    h.rope[0].takeHit(99);
    run('stun');
    h.takeHit(99, 'body');
    expect(h.alive).toBe(false);
    expect(H.eyesOf(h)[1]).toBe(0);
  });
});
