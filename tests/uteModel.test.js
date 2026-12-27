// The ute made ahead of time (Dec 27, docs/VEHICLES_PLAN.md): it takes the plain one's place without moving anything the game uses.
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { buildUte, UTE } from '../src/render/uteModel.js';
import { LATER } from '../src/core/gameFiles.js';
import { Flashlight } from '../src/player/Flashlight.js';

const file = readFileSync('public/rooms/ute.bin');
const room = readRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const names = (o) => {
  const out = [];
  o.traverse((x) => x.isMesh && out.push(x.name));
  return out;
};
const make = () => buildUte(config.ute, { cfg: config.viewModel.hands, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });

const plain = make(); // (built before its file's in)
const before = names(plain.root);
addRoom('ute', room);

describe('the ute', () => {
  it('has every piece the game moves, comes with what loads later, and is no heavier than it was made to be', () => {
    for (const g of ['room', 'cab', 'glass', 'wheel', 'mount', 'gun', 'barrel']) expect(Object.keys(room.header.groups), g).toContain(g);
    expect(LATER).toContainEqual({ room: 'ute' });
    expect(room.header.indices / 3).toBeLessThan(28e3);
    expect(statSync('public/rooms/ute.bin').size + statSync('public/rooms/ute.webp').size).toBeLessThan(1000e3);
  });

  it("takes the plain one's place when its file comes, and leaves the dash, the lamps and the hands", () => {
    for (const n of ['shell', 'tray', 'turret cradle']) expect(before).toContain(n);
    const now = names(plain.root);
    for (const n of ['shell', 'tray', 'turret cradle']) expect(now).not.toContain(n);
    for (const n of ['room', 'mount', 'headlamps', 'spots', 'tails', 'brakes', 'reverse', 'steering wheel', 'cluster face']) expect(now, n).toContain(n);
    expect(now.filter((n) => n === 'wheel')).toHaveLength(4);
    expect(now.filter((n) => n === 'barrel')).toHaveLength(1);
  });

  it('stands on its wheels, each on its axle, and its muzzle is where the shots come out', () => {
    const m = make();
    m.root.updateMatrixWorld(true);
    for (const w of m.wheels) {
      const box = new THREE.Box3().setFromObject(w.group, true);
      expect(Math.abs(box.min.y)).toBeLessThan(0.03);
      expect((box.min.z + box.max.z) / 2).toBeCloseTo(w.front ? UTE.axles[0] : UTE.axles[1], 1);
    }
    const at = m.turret.muzzle.getWorldPosition(new THREE.Vector3());
    let tip = null;
    m.root.traverse((o) => {
      if (o.name === 'barrel') tip = new THREE.Box3().setFromObject(o, true);
    });
    expect(Math.abs(tip.min.z - at.z)).toBeLessThan(0.05);
    expect(Math.abs((tip.min.x + tip.max.x) / 2 - at.x)).toBeLessThan(0.02);
    m.dispose();
  });

  it("the barrel heats by itself: its glow isn't the gun's or the shield's", () => {
    const m = make();
    const mats = {};
    m.root.traverse((o) => o.isMesh && (mats[o.name] = o.material));
    expect(mats.barrel).toBe(m.turret.barrel);
    expect(mats.gun).not.toBe(m.turret.barrel);
    expect(mats.mount).not.toBe(m.turret.barrel);
    m.dispose();
  });

  it("from the driver's seat it's the game's own dash, with no glass in the way; from outside, its seats through the windows", () => {
    const m = make();
    const seen = () => {
      const out = {};
      m.root.traverse((o) => ['cab', 'glass'].includes(o.name) && o.parent === m.body && (out[o.name] = o.visible));
      return { ...out, dash: m.interior.group.visible };
    };
    expect(seen()).toEqual({ cab: true, glass: true, dash: false });
    m.showCab(true);
    expect(seen()).toEqual({ cab: false, glass: false, dash: true });
    m.showCab(false);
    expect(seen()).toEqual({ cab: true, glass: true, dash: false });
    m.dispose();
  });

  it("Tom's hands are on the grips, in the gun's own space", () => {
    const m = make();
    expect(m.turret.hands.children).toHaveLength(4); // a hand and a sleeve each side
    const box = new THREE.Box3().setFromObject(m.turret.hands.children[0], true);
    const p = new THREE.Vector3(0.15, 2.32, UTE.pedestal.z + 0.49); // the right grip
    m.root.updateMatrixWorld(true);
    expect(new THREE.Box3().setFromObject(m.turret.hands, true).containsPoint(p)).toBe(true);
    expect(box.isEmpty()).toBe(false);
    m.dispose();
  });

  it('puts his torch away while he is in it: no beam, a little of the spill', () => {
    const light = () => ({ intensity: 100, position: new THREE.Vector3(), target: { position: new THREE.Vector3() } });
    const f = Object.assign(Object.create(Flashlight.prototype), {
      cfg: config.flashlight, on: true, light: light(), spill: light(), offset: new THREE.Vector3(), aim: new THREE.Vector3(0, 0, -1), forward: new THREE.Vector3(), outFor: 0,
      updateGlare() {
        this.light.intensity = this.spill.intensity = 100;
      },
    });
    const camera = new THREE.PerspectiveCamera();
    const input = { wasPressed: () => false };
    for (const [stowed, beam, spill] of [[false, 100, 100], [true, 0, 0], [config.ute.torchLeft.gun, 0, 5], [config.ute.torchLeft.cab, 0, 16]]) {
      f.stowed = stowed;
      f.update(0.016, input, camera, []);
      expect(f.light.intensity).toBe(beam);
      expect(f.spill.intensity).toBeCloseTo(spill, 5);
    }
  });
});
