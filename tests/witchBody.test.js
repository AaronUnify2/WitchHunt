// The witch's sculpted body (Dec 26, docs/WITCH_PLAN.md): the file, how it follows her, her crown's warning, her strips.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { Rng } from '../src/core/Rng.js';
import { personFiles } from '../src/core/gameFiles.js';
import { addPerson, readPerson } from '../src/render/people.js';
import { WitchRenderer } from '../src/render/WitchRenderer.js';
import { Smear } from '../src/story/cutsceneSmear.js';

const bin = () => {
  const b = readFileSync(new URL('../public/people/witch.bin', import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const her = (over = {}) => ({ x: 0, y: 0, z: 0, facing: 0, state: 'roaming', tier: 'near', moved: 0, action: null, actionProgress: 0, struck: false, flinch: 0, wc: config.witch, deathTimer: 0, spot: null, plantProgress: 0, riseProgress: 1, ...over });
const make = () => {
  const r = new WitchRenderer(config.witch.look, new Rng(5));
  r.init(new THREE.Scene());
  return r;
};
const run = (r, w, seconds) => {
  for (let i = 0; i < seconds * 60; i++) r.update(w, 1 / 60, null, 8);
};
let early;

beforeAll(() => {
  early = make(); // (before her file's come: the stand-in)
  expect(early.body).toBeUndefined();
  addPerson('witch', readPerson(bin()), null);
});

describe("the witch's body", () => {
  it('is one file with no picture, sculpted at her height', () => {
    expect(personFiles('witch')).toEqual(['people/witch.bin']);
    const { mesh, bones } = make().body;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    expect(box.max.y).toBeGreaterThan(2.4);
    expect(box.max.y).toBeLessThan(3.1);
    expect(mesh.geometry.index.count / 3).toBeLessThan(45000);
    for (const n of ['chest', 'neck', 'head', 'crown0', 'crown4', 'wristL', 'f4bR', 'ankleL']) expect(bones[n], n).toBeTruthy();
  });

  it("takes the old figure's place when it comes, and stands in for nothing after", () => {
    expect(early.body).toBeTruthy();
    expect(early.standIn.length).toBeGreaterThan(5);
    expect(early.standIn.every((m) => !m.visible)).toBe(true);
    const r = make();
    expect(r.standIn).toHaveLength(0);
    let meshes = 0;
    r.root.traverse((n) => (meshes += n.isMesh && n.visible ? 1 : 0));
    expect(meshes).toBeLessThanOrEqual(4); // her, her strips, two eyes
  });

  it('is never bent over: her head stays high as she stands and glides', () => {
    const r = make();
    const p = new THREE.Vector3();
    for (const moved of [0, 0.08]) {
      run(r, her({ moved }), 2);
      r.root.updateMatrixWorld(true);
      r.body.bones.head.getWorldPosition(p);
      expect(p.y).toBeGreaterThan(1.8);
      expect(Math.hypot(p.x, p.z)).toBeLessThan(0.35);
    }
  });

  it('spreads her crown just before a hex, and folds it when she is hurt', () => {
    const r = make();
    run(r, her(), 1);
    const calm = r.body.crown;
    run(r, her({ state: 'attacking', action: 'hex', actionProgress: 0.45 }), 0.3);
    expect(r.body.crown).toBeGreaterThan(calm + 0.8);
    run(r, her({ flinch: 1 }), 0.3);
    expect(r.body.crown).toBeLessThan(calm - 0.7);
  });

  it('stays a shadow: the brightest her outline can be is dim, and it is gone from far off', () => {
    const e = config.witch.look.edge;
    expect(e.cap).toBeLessThanOrEqual(0.3);
    expect(e.far[1]).toBeLessThanOrEqual(30);
  });

  it("her strips never stretch, stay above the ground, and come with her when she's somewhere else at once", () => {
    const r = make();
    const s = r.body.strips;
    const w = her({ moved: 0.1 });
    const longest = () => {
      let most = 0;
      s.strips.forEach((q, k) => {
        for (let i = 1; i < 9; i++) {
          const j = (k * 9 + i) * 3;
          const l = Math.hypot(s.now[j] - s.now[j - 3], s.now[j + 1] - s.now[j - 2], s.now[j + 2] - s.now[j - 1]);
          most = Math.max(most, l / (q.len / 8));
        }
      });
      return most;
    };
    for (let i = 0; i < 90; i++) {
      w.x += 0.12;
      r.update(w, 1 / 60, null, 8);
      expect(longest()).toBeLessThan(1.15);
    }
    w.x = 40;
    w.facing = 3;
    r.update(w, 1 / 60, null, 8);
    for (let i = 0; i < s.now.length; i += 3) {
      expect(Math.hypot(s.now[i] - r.root.position.x, s.now[i + 2] - r.root.position.z)).toBeLessThan(2.2);
      expect(s.now[i + 1]).toBeGreaterThan(-0.05);
    }
    expect([...s.position.array].every(Number.isFinite)).toBe(true);
  });

  it('leaves whole ghosts of her behind in a film, each with its own bones and its own strips', () => {
    const r = make();
    const model = r.root;
    const smear = new Smear(new THREE.Scene(), model, { count: 2, every: 0 });
    const w = her();
    for (let i = 0; i < 4; i++) {
      w.x += 1;
      r.update(w, 1 / 60, null, 8);
      smear.update(1 / 60);
    }
    const parts = smear.ghosts.map((g) => ({ body: g.nodes.find((n) => n.isSkinnedMesh), strips: g.nodes.find((n) => n.isMesh && n.geometry.userData.bent) }));
    expect(parts[0].body.skeleton).not.toBe(parts[1].body.skeleton);
    expect(parts[0].body.skeleton).not.toBe(r.body.mesh.skeleton);
    expect(parts[0].strips.geometry).not.toBe(r.body.strips.mesh.geometry);
    smear.dispose();
    r.dispose();
  });
});
