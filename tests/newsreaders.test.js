// Dec 26: Dale Whitcomb and Linda Price, made ahead of time (tools/people/news.py), talking on the words of Aaron's takes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import cutscenes from '../src/data/cutscenes.json';
import words from '../src/data/newsWords.json';
import { LATER, NEWS_PEOPLE } from '../src/core/gameFiles.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import { addPerson, readPerson } from '../src/render/people.js';

const people = { ...config.family.people, ...config.people };
const figure = (id) => {
  const r = new FamilyRenderer({ ...config.family, people }, [id]);
  r.init(new THREE.Group(), [{ x: 0, z: 0 }], 0, 0);
  return r;
};
const read = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const old = NEWS_PEOPLE.map(figure);
const files = Object.fromEntries(NEWS_PEOPLE.map((id) => [id, read(id)]));
for (const id of NEWS_PEOPLE) addPerson(id, files[id], new THREE.Texture());

const all = Array.isArray(cutscenes.cutscenes) ? cutscenes.cutscenes : Object.values(cutscenes.cutscenes ?? cutscenes).flat();
const scene = (id) => all.find((c) => c.id === id);

describe('the newsreaders', () => {
  it('the old figures stand in till their files come; Dale comes first of all, Linda before the farmhouse', () => {
    expect(old.every((r) => r.people[0].material.vertexColors)).toBe(true);
    expect(LATER.find((l) => l.person)).toEqual({ person: 'newsAnchor' }); // (only the quad's before him: it's in the yard)
    const at = (f) => LATER.findIndex(f);
    expect(at((l) => l.person === 'lindaPrice')).toBeLessThan(at((l) => l.room === 'farmhouse'));
  });

  it.each(NEWS_PEOPLE)('%s: light enough, with eyelids and a mouth', (id) => {
    expect(files[id].index.length / 3).toBeLessThan(21000);
    expect(files[id].header.lids).toHaveLength(2);
    expect(files[id].header.mouth).toHaveLength(4);
    expect(people[id].studio.lamps.length).toBeGreaterThan(0);
  });

  it.each(NEWS_PEOPLE)('%s sits with both hands on the desk, together', (id) => {
    const r = figure(id);
    r.setPose(0, 'anchor');
    for (let i = 0; i < 240; i++) r.update(1 / 60);
    r.meshes[0].updateMatrixWorld(true);
    const hand = (s) => r.people[0].bones[`wrist${s}`].localToWorld(new THREE.Vector3(0, -0.09, 0));
    const [l, right] = [hand('L'), hand('R')];
    for (const h of [l, right]) {
      expect(h.y).toBeGreaterThan(0.9); // (the desk's top: render/newsStudio.js)
      expect(h.y).toBeLessThan(1.02);
    }
    expect(l.distanceTo(right)).toBeLessThan(0.16);
  });

  it('their mouths go only while their recordings do, and never past a report', () => {
    for (const [id, who] of [['news.report1', 'newsAnchor'], ['news.report2', 'lindaPrice']]) {
      const c = scene(id);
      const spans = words[id][who];
      const lines = c.tracks.filter((t) => t.do === 'line' && /\.(dale|linda)\./.test(t.line)).map((t) => t.at);
      for (let i = 0; i < spans.length; i++) {
        expect(spans[i][1]).toBeGreaterThan(spans[i][0]);
        if (i) expect(spans[i][0]).toBeGreaterThanOrEqual(spans[i - 1][1]);
      }
      expect(spans[0][0]).toBeGreaterThan(lines[0] - 0.5);
      expect(spans.at(-1)[1]).toBeLessThan(c.duration);
      // Every one of the lines has some of it said while it's the one up.
      lines.forEach((at, i) => expect(spans.some(([a, b]) => b > at && a < (lines[i + 1] ?? c.duration)), `${id} at ${at}`).toBe(true));
    }
    const r = figure('newsAnchor');
    r.setPose(0, 'anchor');
    r.setMouth(0, 0.6);
    r.update(1 / 60);
    expect(r.people[0].open.value).toBe(0.6);
    r.setMouth(0, null);
    r.update(1 / 60);
    expect(r.people[0].open.value).toBe(0);
  });
});
