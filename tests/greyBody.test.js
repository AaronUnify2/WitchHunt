// Dec 23: the greys and their elite, sculpted ahead of time (tools/people/grey.py, elite.py; render/greyBody.js).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { AlienRenderer } from '../src/render/AlienRenderer.js';
import { ALIEN_JOINTS, KIT_STAGES } from '../src/render/alienModel.js';
import { ELITE_JOINTS, elitePose, eliteSpec } from '../src/render/eliteModel.js';
import { wearElite } from '../src/render/EliteRenderer.js';
import { blink, blinkAt, greyBody, greyMaterial, HOLDS, holds, oneOf, stillGrey, WEAR } from '../src/render/greyBody.js';
import { addPerson, readPerson, whenPerson } from '../src/render/people.js';
import { PosedFigure } from '../src/render/PosedFigure.js';

const file = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const gc = config.aliens.grey;
const ec = config.mothership.elite;
const grey = file('grey');
const elite = file('elite');
const one = (more = {}) => ({ active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, flash: 0, stage: 0, ...more });
const tris = (g) => g.index.count / 3;

// In this order: what stands in first, then the files come.
describe('the sculpted greys', () => {
  const renderer = new AlienRenderer(gc);
  renderer.init(new THREE.Group(), 2);
  const figure = new PosedFigure({ spec: eliteSpec(ec), pose: elitePose, albedo: ec.albedo });
  figure.init(new THREE.Group());
  const come = vi.fn();

  it('stands the old ones in till the files are here', () => {
    renderer.update([one()], 0.1);
    expect(renderer.sculpted).toBe(false);
    expect(renderer.meshes[0].material.vertexColors).toBe(true);
    expect(greyBody('plain', 1.4)).toBe(null);
    expect(stillGrey('none', 1.4, {})).toBe(null);
    expect(wearElite(figure, ec)).toBe(null);
    whenPerson('grey', come);
    expect(come).not.toHaveBeenCalled();
  });

  it.each([['grey', grey, ALIEN_JOINTS, 27000], ['elite', elite, ELITE_JOINTS, 15000]])('%s: a sound file, on the bones the game poses', (_, p, joints, most) => {
    expect(p.index.length / 3).toBeLessThan(most);
    expect(p.header.joints.map((j) => j[0])).toEqual(joints.map((j) => j[0]));
    p.header.joints.forEach((j, i) => {
      const [name, parent, x, y, z] = joints[i];
      const hang = name.startsWith('elbow') || name.startsWith('wrist'); // (sculpted with its arms held out)
      expect(j[1] ?? null, name).toBe(parent);
      if (!hang) [x, y, z].forEach((v, k) => expect(j[2 + k], name).toBeCloseTo(v, 3));
    });
    for (const i of p.index) if (i >= p.header.vertices) throw new Error('a triangle off the end');
    for (let v = 0; v < p.header.vertices; v++) {
      const sum = p.skinWeight[v * 4] + p.skinWeight[v * 4 + 1] + p.skinWeight[v * 4 + 2] + p.skinWeight[v * 4 + 3];
      if (Math.abs(sum - 255) > 2) throw new Error(`vertex ${v} weighs ${sum}`);
    }
  });

  it('changes the ones already drawn over the moment the file comes', () => {
    addPerson('grey', grey, new THREE.Texture());
    expect(come).toHaveBeenCalledTimes(1);
    const a = one({ seed: 1.7 });
    renderer.update([a], 0.1);
    expect(renderer.sculpted).toBe(true);
    for (const m of renderer.meshes) expect(m.material.map).toBeTruthy();
    const box = new THREE.Box3(); // (what's drawn: the file has the hats in it too)
    const { mesh } = renderer.pool[0];
    mesh.updateMatrixWorld(true);
    for (const i of mesh.geometry.index.array) box.expandByPoint(mesh.getVertexPosition(i, new THREE.Vector3()));
    expect(Math.abs(box.max.y - gc.height)).toBeLessThan(0.1);
    expect(Math.abs(box.min.y)).toBeLessThan(0.06);
    expect(box.max.x - box.min.x).toBeLessThan(0.75); // its arms hang: they aren't still held out as sculpted
  });

  it('dresses every stage from the one file, lighter than the old, and never draws what clothes hide', () => {
    for (const { id } of KIT_STAGES) {
      expect(WEAR[id], id).toBeTruthy();
      const n = tris(greyBody(id, gc.height).geometry);
      expect(n, id).toBeGreaterThan(7000);
      expect(n, id).toBeLessThan(15000);
      expect(holds(id), id).toBeTruthy();
    }
    const whole = (id) => ['head', 'trunk', 'legs', 'armL', 'armR', 'handL', ...WEAR[id]].reduce((n, piece) => n + grey.header.kit[piece].reduce((s, k) => s + k[2] / 3, 0), 0);
    expect(tris(greyBody('crew', gc.height).geometry)).toBeLessThan(whole('crew') - 1500); // (the body in its suit)
    expect(tris(greyBody('none', gc.height).geometry)).toBe(whole('none'));
    expect(greyBody('crew', gc.height).geometry.attributes.position).toBe(greyBody('plain', gc.height).geometry.attributes.position);
  });

  it("gives the crew their hands back at a console, and the Sheriff his white hat", () => {
    const crew = KIT_STAGES.findIndex((k) => k.id === 'crew');
    const a = one({ stage: crew });
    const drawn = () => {
      renderer.update([a], 0.1);
      return renderer.meshes[0].geometry;
    };
    expect(drawn()).toBe(greyBody('crew', gc.height).geometry);
    a.state = 'work';
    expect(drawn()).toBe(greyBody('crewOff', gc.height).geometry);
    a.state = 'sit';
    expect(drawn()).toBe(greyBody('crewOff', gc.height).geometry);
    expect(KIT_STAGES[6].id).toBe('sheriff');
    expect(WEAR.sheriff).toContain('star');
    expect(WEAR.sheriff).toContain('white');
    expect(WEAR.sheriff).not.toContain('hat');
    Object.assign(a, { stage: 6, state: 'idle', unarmed: true }); // (in his cell: no guns)
    expect(drawn()).toBe(greyBody('sheriffOff', gc.height).geometry);
    expect(holds('sheriffOff')).toBe(null);
    a.unarmed = false;
    expect(drawn()).toBe(greyBody('sheriff', gc.height).geometry);
  });

  it('puts both hands on what it aims', () => {
    const at = {};
    for (const [stage, gun] of [[0, 'pistol'], [3, 'shotgun']]) {
      const a = one({ stage, state: 'aim' });
      for (let i = 0; i < 40; i++) renderer.update([a], 0.1);
      const { mesh, list } = renderer.pool[0];
      mesh.updateMatrixWorld(true);
      const p = Object.fromEntries(['wristR', 'wristL', 'chest'].map((n) => [n, list[ALIEN_JOINTS.findIndex((j) => j[0] === n)].getWorldPosition(new THREE.Vector3())]));
      at[gun] = p;
      expect(p.wristR.z, gun).toBeGreaterThan(0);
      expect(p.wristL.z, gun).toBeGreaterThan(p.chest.z + 0.1);
    }
    expect(at.pistol.wristR.distanceTo(at.pistol.wristL)).toBeLessThan(0.14); // round the one grip
    expect(at.shotgun.wristL.distanceTo(at.shotgun.wristR)).toBeGreaterThan(0.12); // the pump and the stock
    for (const pose of Object.values(HOLDS)) for (const r of Object.values(pose)) expect(r).toHaveLength(3);
  });

  it('blinks, seldom and not together, and shuts its eyes when it is hit', () => {
    const m = greyMaterial(greyBody('plain', gc.height), { albedo: gc.albedo });
    blink(m, 0.5);
    expect(m.userData.shut.value).toBe(0.5);
    let shut = 0;
    for (let t = 0; t < 120; t += 0.05) if (blinkAt(t, 3) > 0) shut++;
    expect(shut / 2400).toBeGreaterThan(0.02);
    expect(shut / 2400).toBeLessThan(0.15);
    expect(renderer.lids(one({ flash: 0.1 }))).toBeGreaterThan(0.8);
    expect(renderer.lids(one({ state: 'corpse' }))).toBeGreaterThan(0.5);
  });

  it('makes no two alike, the same one always the same, and the first the plain one', () => {
    expect(oneOf(0)).toEqual({ tint: [1, 1, 1], head: [1, 1, 1] });
    expect(oneOf(1.7)).toEqual(oneOf(1.7));
    expect(oneOf(1.7)).not.toEqual(oneOf(3.4));
    for (let s = 1; s < 40; s++) for (const v of [...oneOf(s).tint, ...oneOf(s).head]) expect(Math.abs(v - 1)).toBeLessThan(0.21);
  });

  it('holds one still for the resin, in one plain mesh', () => {
    const straight = stillGrey('none', gc.height, {});
    const curled = stillGrey('none', gc.height, { hipL: [-1.4, 0, 0], hipR: [-1.4, 0, 0], kneeL: [1.8, 0, 0], kneeR: [1.8, 0, 0] });
    straight.geometry.computeBoundingBox();
    const low = (g) => {
      let y = 9;
      for (const i of g.index.array) y = Math.min(y, g.attributes.position.getY(i));
      return y;
    };
    expect(low(straight.geometry)).toBeLessThan(0.05);
    expect(low(curled.geometry)).toBeGreaterThan(0.2);
    expect(curled.geometry.attributes.skinIndex).toBeUndefined();
  });

  it('puts the elite in its sculpted armour on the bones it has, its seams still following its shield', () => {
    addPerson('elite', elite, new THREE.Texture());
    const bones = figure.bones.wristR;
    const muzzle = wearElite(figure, ec);
    expect(muzzle).toBeTruthy();
    expect(figure.mesh.geometry.index.count / 3).toBeLessThan(15000);
    expect(figure.bones.wristR).toBe(bones);
    const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'aim', timer: 0, walked: 0 };
    figure.update(m, 0.1, true);
    figure.mesh.updateMatrixWorld(true);
    const tip = muzzle.clone().applyMatrix4(figure.bones.wristR.matrixWorld);
    expect(tip.z).toBeGreaterThan(0.55); // out ahead of it, at its chest: where its bolts leave from
    expect(tip.y).toBeGreaterThan(1.1);
    expect(tip.y).toBeLessThan(1.5);
    expect(Math.abs(tip.x)).toBeLessThan(0.25);
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>' };
    figure.material.onBeforeCompile(shader);
    expect(shader.uniforms.uGlow).toBe(figure.uniforms.uGlow);
    expect(shader.fragmentShader).not.toContain('vEyeAt'); // (a helmet: no wet eyes)
    for (const state of ['drop', 'land', 'rise', 'go', 'crouch', 'burst', 'wind', 'flit', 'open', 'stagger', 'dying', 'fall', 'corpse']) {
      figure.update({ ...m, state, timer: 0.5 }, 0.1, true);
      for (const b of Object.values(figure.bones)) expect(Number.isFinite(b.quaternion.x + b.quaternion.w), state).toBe(true);
    }
    figure.dispose();
    renderer.dispose();
  });
});
