// The Men in Black, armed (render/MibRenderer.js; Dec 22: the men made ahead of time, their weapons in their hands).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { MibRenderer } from '../src/render/MibRenderer.js';
import { WEAPONS, WEAPON_IDS } from '../src/render/mibModel.js';
import { addPerson, readPerson } from '../src/render/people.js';

const men = config.mibAgents.men;
const agent = (o) => ({ active: true, x: 0, y: 0, z: 0, facing: 0, state: 'aim', timer: 5, walked: 0, flash: 0, weapon: 'pistol', aimPitch: 0, ...o });
const make = () => {
  const r = new MibRenderer(config.mibAgents, config.people);
  r.init(new THREE.Group(), 3);
  return r;
};
const settle = (r, agents) => {
  for (let i = 0; i < 20; i++) r.update(agents, 0.1);
  for (const o of r.pool) o.mesh.updateMatrixWorld(true);
};
const at = (one, bone) => one.bones[bone].getWorldPosition(new THREE.Vector3());

describe('the Men in Black, armed', () => {
  it('stands the old figure in without their files', () => {
    const r = make();
    settle(r, [agent()]);
    expect(r.pool[0].mesh.visible).toBe(true);
    expect(r.pool[1].mesh.visible).toBe(false);
    expect(r.muzzleOf(0).z).toBeGreaterThan(0.6);
    r.dispose();
  });

  describe('made ahead of time', () => {
    beforeAll(() => {
      for (const id of men) {
        const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
        addPerson(id, readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new THREE.Texture());
      }
    });

    it('no two side by side alike', () => {
      const r = make();
      expect(new Set(r.pool.map((o) => o.mesh.geometry)).size).toBe(3);
      r.dispose();
    });

    it.each(WEAPON_IDS)('%s: aimed level, ahead of him at his eyes, both hands on it', (weapon) => {
      const r = make();
      settle(r, men.map((_, i) => agent({ weapon, x: i * 3 })));
      r.pool.forEach((one, i) => {
        const muzzle = r.muzzleOf(i).sub(one.mesh.position);
        const eye = at(one, 'head').y + 0.08 * one.body.k;
        expect(muzzle.z).toBeGreaterThan(0.6);
        expect(Math.abs(muzzle.y - eye)).toBeLessThan(0.14);
        expect(Math.abs(muzzle.x)).toBeLessThan(0.16); // (a long gun beside his cheek)
        const barrel = new THREE.Vector3(0, 0, 1).transformDirection(one.gun.matrixWorld);
        expect(barrel.z).toBeGreaterThan(0.99);
        // Each wrist's within a hand of where it takes hold.
        for (const [bone, hold] of [['wristR', WEAPONS[weapon].grip], ['wristL', WEAPONS[weapon].left]]) {
          expect(at(one, bone).distanceTo(new THREE.Vector3(...hold).applyMatrix4(one.gun.matrixWorld))).toBeLessThan(0.14);
        }
      });
      r.dispose();
    });

    it('changes weapon in his hand', () => {
      const r = make();
      settle(r, [agent()]);
      const was = r.pool[0].gun.geometry;
      settle(r, [agent({ weapon: 'sniper' })]);
      expect(r.pool[0].gun.geometry).not.toBe(was);
      expect(r.pool[0].weapon).toBe('sniper');
      r.dispose();
    });
  });
});
