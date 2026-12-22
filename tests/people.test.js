// Dec 22: the people made ahead of time (tools/people → public/people; render/people.js).
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import { addPerson, buildPerson, hasPerson, PEOPLE, readPerson } from '../src/render/people.js';

const file = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const people = { ...config.family.people, ...config.people };
const figure = (id) => {
  const parent = new THREE.Group();
  const r = new FamilyRenderer({ ...config.family, people }, [id]);
  r.init(parent, [{ x: 0, z: 0 }], 0, 0);
  return r;
};
const at = (r, bone) => {
  r.meshes[0].updateWorldMatrix(true, true);
  return r.people[0].bones[bone].getWorldPosition(new THREE.Vector3());
};

describe('people made ahead of time', () => {
  const old = Object.fromEntries(PEOPLE.map((id) => [id, figure(id)])); // (nothing loaded yet: the old figures stand in)
  afterAll(() => Object.values(old).forEach((r) => r.dispose()));

  it('stands the old figure in until they are loaded', () => {
    for (const id of PEOPLE) {
      expect(hasPerson(id)).toBe(false);
      expect(buildPerson(id)).toBe(null);
      expect(old[id].people[0].material.vertexColors).toBe(true);
    }
  });

  it.each(PEOPLE)('%s: a sound file, on the same skeleton, light enough for the tablet', (id) => {
    const p = readPerson(file(id));
    const { header } = p;
    expect(p.index.length / 3).toBeLessThan(21000);
    expect(header.joints.map((j) => j[0]).sort()).toEqual([...old[id].people[0].names].sort());
    for (const i of p.index) if (i >= header.vertices) throw new Error('a triangle off the end');
    for (let v = 0; v < header.vertices; v++) {
      const sum = p.skinWeight[v * 4] + p.skinWeight[v * 4 + 1] + p.skinWeight[v * 4 + 2] + p.skinWeight[v * 4 + 3];
      if (Math.abs(sum - 255) > 2) throw new Error(`vertex ${v} weighs ${sum}`);
      for (let k = 0; k < 4; k++) if (p.skinIndex[v * 4 + k] >= header.joints.length) throw new Error(`vertex ${v} has no such bone`);
    }
  });

  it('is not fooled by some other file', () => {
    expect(() => readPerson(new ArrayBuffer(64))).toThrow('not a person');
  });

  it.each(PEOPLE)('%s: the same height, and the bones where they were, in every pose', (id) => {
    addPerson(id, readPerson(file(id)), new THREE.Texture());
    const now = figure(id);
    expect(now.people[0].material.map).toBeTruthy();
    const box = now.meshes[0].geometry.boundingBox;
    expect(Math.abs(box.max.y - people[id].height)).toBeLessThan(0.08);
    expect(Math.abs(box.min.y)).toBeLessThan(0.03);
    for (const pose of ['stand', 'walk', 'chair', 'kneel', 'down']) {
      for (const r of [now, old[id]]) {
        r.setPose(0, pose);
        for (let i = 0; i < 20; i++) r.update(0.1);
      }
      for (const bone of ['head', 'wristL', 'wristR', 'kneeL', 'ankleR']) expect(at(now, bone).distanceTo(at(old[id], bone))).toBeLessThan(0.12);
    }
    now.dispose();
  });

  it('glows one colour through the heat scope, in its own by a lamp', () => {
    const r = figure(PEOPLE[0]);
    const p = r.people[0];
    expect(p.own.value).toBe(1);
    r.setThermal(true, { glow: 1 });
    expect(p.own.value).toBe(0);
    expect(p.material.emissive.r).toBeGreaterThan(0);
    r.setThermal(false, { glow: 1 });
    expect(p.own.value).toBe(1);
    r.dispose();
  });
});
