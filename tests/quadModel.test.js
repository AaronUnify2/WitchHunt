// The quad made ahead of time (Dec 27, docs/VEHICLES_PLAN.md): its pieces, and Tom's hands staying on its bars (his pick 3A).
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { QuadModel, AXLES } from '../src/render/quadModel.js';
import { LATER } from '../src/core/gameFiles.js';

const file = readFileSync('public/rooms/quad.bin');
const room = readRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
addRoom('quad', room);

const make = () => new QuadModel(config.quad.wheel, { cfg: config.viewModel.hands, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });

describe('the quad', () => {
  it('has every piece the game moves, comes first of what loads later, and is no heavier than it was made to be', () => {
    for (const g of ['room', 'bars', 'wheel', 'lamp', 'tail']) expect(Object.keys(room.header.groups), g).toContain(g);
    expect(LATER[0]).toEqual({ room: 'quad' });
    expect(room.header.indices / 3).toBeLessThan(27e3);
    expect(statSync('public/rooms/quad.bin').size + statSync('public/rooms/quad.webp').size).toBeLessThan(650e3);
  });

  it('stands on its wheels: each reaches the ground, and no lower', () => {
    const m = make();
    m.update(1, 0, 0, false);
    m.group.updateMatrixWorld(true);
    expect(m.wheels).toHaveLength(AXLES.length);
    for (const w of m.wheels) {
      const box = new THREE.Box3().setFromObject(w.steer, true);
      expect(box.min.y).toBeGreaterThan(-0.02);
      expect(box.min.y).toBeLessThan(0.02);
    }
    m.dispose();
  });

  it('rolls its wheels the way it goes, and turns the front two and the bars with the stick', () => {
    const m = make();
    for (let i = 0; i < 60; i++) m.update(1 / 60, 1, 0.01, true);
    expect(m.wheels[0].spin.rotation.x).toBeCloseTo(-0.6 / config.quad.wheel.radius, 3); // the top of it going ahead (-z)
    for (const w of m.wheels) expect(w.steer.rotation.y < -0.4).toBe(w.front); // right: clockwise from above
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(m.bars.quaternion);
    expect(ahead.x).toBeGreaterThan(0.3);
    m.dispose();
  });

  it("Tom's hands are on the grips however it's turned, only while he's riding, each sleeve starting where its hand ends", () => {
    const m = make();
    m.update(1, 0, 0, false);
    for (const a of m.arms) expect(a.hand.visible || a.sleeve.visible).toBe(false);
    const p = new THREE.Vector3();
    for (const steer of [-1, 0, 1]) {
      for (let i = 0; i < 90; i++) m.update(1 / 30, steer, 0, true);
      m.group.updateMatrixWorld(true);
      for (const a of m.arms) {
        expect(a.hand.visible && a.sleeve.visible).toBe(true);
        expect(a.hand.getWorldPosition(p).distanceTo(a.sleeve.getWorldPosition(new THREE.Vector3()))).toBeLessThan(1e-6);
      }
    }
    m.dispose();
  });
});
