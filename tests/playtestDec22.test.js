// Dec 22: the first notes from Aaron's big play-test (PLAYTEST round 131).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import cutscenes from '../src/data/cutscenes.json';
import { config } from '../src/config.js';
import { buildAlienQuad } from '../src/render/alienQuadModel.js';
import { GENERATOR } from '../src/render/siteGZ.js';
import { Quad } from '../src/world/Quad.js';
import { Flashlight } from '../src/player/Flashlight.js';

const by = Object.fromEntries(cutscenes.cutscenes.map((c) => [c.id, c]));
const casting = (root) => {
  let n = 0;
  root.traverse((o) => o.isMesh && o.castShadow && n++);
  return n;
};

describe('the first notes of the play-test (Dec 22)', () => {
  it('the man at the breaker faces its box', () => {
    const man = by['opening.coldOpen'].actors.find((a) => a.id === 'gen');
    expect(Math.sign(Math.sin((man.yaw * Math.PI) / 180))).toBe(Math.sign(GENERATOR.x - man.pos[0]));
  });

  it("neither quad casts a shadow (the torch threw the handlebars' ahead of him)", () => {
    const q = Object.create(Quad.prototype);
    Object.assign(q, { cfg: config, qc: config.quad, scene: new THREE.Scene(), x: 0, y: 0, z: 0, heading: 0 });
    q.buildMesh();
    let meshes = 0;
    q.mesh.traverse((o) => o.isMesh && meshes++);
    expect(meshes).toBeGreaterThan(0);
    expect(casting(q.mesh)).toBe(0);
    expect(casting(buildAlienQuad(config.alienQuad).root)).toBe(0);
  });

  it("the Screamer's reveal is lit from its first moment, by a brighter torch held from the camera", () => {
    const lit = by['day2.screamer'].tracks.find((t) => t.event === 'sweep:torch');
    expect(lit.at).toBeLessThan(0.2);
    expect(lit.payload.bright).toBeGreaterThan(1);
    const f = Object.create(Flashlight.prototype);
    Object.assign(f, { light: { intensity: 100 }, spill: { intensity: 10 } });
    f.brighten(lit.payload.bright);
    expect(f.light.intensity).toBeCloseTo(100 * lit.payload.bright);
    expect(f.spill.intensity).toBeCloseTo(10 * lit.payload.bright);
  });

  it('boards and road are half as loud underfoot; dirt and grass as they were', () => {
    const g = config.sfx.recipeGain;
    expect([g.stepWood, g.stepRoad, g.stepDirt, g.stepGrass]).toEqual([0.5, 0.5, 1, 1]);
  });
});
