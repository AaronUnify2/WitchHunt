// The cars made ahead of time (render/carModels.js; tools/rooms/cars.py): each file has what the game moves, takes away and
// lights, they stand where the plain ones stood, and what's drawn follows what's happened to each car.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { CAR_FILES, WINDOWS, DASH, LEAVINGS, pickLeavings } from '../src/render/carModels.js';
import { VehicleRenderer, LIDS } from '../src/render/VehicleRenderer.js';
import { LATER } from '../src/core/gameFiles.js';
import { Rng } from '../src/core/Rng.js';
import data from '../src/data/vehicles.json';
import { config } from '../src/config.js';

const read = (id) => {
  const b = readFileSync(new URL(`../public/rooms/${id}.bin`, import.meta.url));
  return readRoom(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const files = Object.fromEntries([...CAR_FILES, 'leavings'].map((id) => [id, read(id)]));
for (const [id, f] of Object.entries(files)) addRoom(id, f);
const vc = config.vehicles;
const ground = { heightAt: () => 0 };
const car = (id, type, x, z, more = {}) => ({ id, type, x, z, yaw: 0, open: { door: 0, door2: 0, boot: 0, bonnet: 0 }, hasBattery: true, alarmArmed: false, ringing: false, wrecked: false, def: data.types[type], ...more });
const fleet = (list, eye = { x: 0, y: 1.6, z: 0 }) => {
  const r = new VehicleRenderer(vc, data, new Rng('t'));
  r.init(new THREE.Scene(), list, ground);
  r.update(0.016, eye);
  return r;
};
const count = (r, type, name) => r.made.fleets[type].meshes[name]?.count ?? 0;

describe('the files', () => {
  it('has one for every kind of vehicle, each with its lids, its glass, a wheel, a battery and a plain one for far off', () => {
    expect([...CAR_FILES].sort()).toEqual(Object.keys(data.types).sort());
    for (const id of CAR_FILES) {
      const h = files[id].header;
      for (const g of ['room', 'pane', 'wheel', 'battery', 'far', ...LIDS]) expect(h.groups[g], `${id} ${g}`).toBeTruthy();
      expect(h.groups.far[1] / 3, id).toBeLessThan(2400); // triangles
      for (const g of Object.keys(data.types[id].extras ?? {})) expect(h.groups[g], `${id} ${g}`).toBeTruthy();
      expect(WINDOWS[id].length).toBeGreaterThan(1);
      expect(DASH[id]).toHaveLength(3);
    }
  });

  it("is each vehicle's own size, on its wheels, its battery under its hood", () => {
    for (const id of CAR_FILES) {
      const { header, position, index } = files[id];
      const [length, width, height] = data.types[id].size;
      const lo = [9, 9, 9];
      const hi = [-9, -9, -9];
      for (const i of index.subarray(header.groups.room[0], header.groups.room[0] + header.groups.room[1])) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], position[i * 3 + k]);
          hi[k] = Math.max(hi[k], position[i * 3 + k]);
        }
      }
      expect(Math.abs(hi[2] - lo[2] - length), `${id} length`).toBeLessThan(0.35);
      expect(Math.abs(hi[0] - lo[0] - width), `${id} width`).toBeLessThan(0.55); // (its mirrors)
      if (id !== 'wagon') expect(hi[1], id).toBeLessThan(height + 0.75); // (its aerial)
      for (const [x, y, z] of header.wheels) {
        expect(Math.abs(x)).toBeLessThan(width / 2);
        expect(Math.abs(z)).toBeLessThan(length / 2);
        expect(y).toBeGreaterThan(0.25);
      }
      const b = data.types[id].lids.bonnet.box;
      expect(header.battery[1] + 0.2).toBeLessThan(b[4]);
      expect(Math.abs(header.battery[0] - b[3])).toBeLessThan(b[0] / 2);
      expect(Math.abs(header.battery[2] - b[5])).toBeLessThan(b[2] / 2);
    }
  });

  it('comes down after the quad and the news, before the store is reached', () => {
    const at = (room) => LATER.findIndex((l) => l.room === room);
    for (const id of [...CAR_FILES, 'leavings']) {
      expect(at(id), id).toBeGreaterThan(at('quad'));
      expect(at(id), id).toBeLessThan(at('store'));
    }
  });
});

describe('what is drawn', () => {
  it('draws near ones in full and far ones plainly, and puts the stand-ins away', () => {
    const r = fleet([car(0, 'sedan', 0, 10), car(1, 'sedan', 0, 90), car(2, 'sedan', 0, -400)]); // (the last one's lost in the fog)
    expect(count(r, 'sedan', 'room')).toBe(1);
    expect(count(r, 'sedan', 'far')).toBe(1);
    expect(count(r, 'sedan', 'wheel')).toBe(4);
    expect(r.models.sedan.meshes.body.visible).toBe(false);
    r.update(0.016, { x: 0, y: 1.6, z: 88 });
    expect(count(r, 'sedan', 'far')).toBe(1); // (they've changed over)
    expect(count(r, 'sedan', 'room')).toBe(1);
    r.dispose();
  });

  it('shows the battery only under an open hood, till it is pulled', () => {
    const v = car(0, 'pickup', 0, 5);
    const r = fleet([v]);
    const eye = { x: 0, y: 1.6, z: 0 };
    expect(count(r, 'pickup', 'battery')).toBe(0);
    v.open.bonnet = 1;
    r.refresh(v);
    r.update(0.016, eye);
    expect(count(r, 'pickup', 'battery')).toBe(1);
    v.hasBattery = false;
    r.refresh(v);
    r.update(0.016, eye);
    expect(count(r, 'pickup', 'battery')).toBe(0);
    r.dispose();
  });

  it('loses its windows when it burns, and keeps its lamps to itself', () => {
    const v = car(0, 'police', 0, 5);
    const r = fleet([v]);
    expect(count(r, 'police', 'pane')).toBe(1);
    r.setLamps(v, true);
    r.update(0.016, { x: 0, y: 1.6, z: 0 });
    expect(r.made.fleets.police.meshes.room.geometry.attributes.aOn.getX(0)).toBe(1);
    r.setBurnt(v, vc.damage.burnt);
    r.setLamps(v, false);
    r.update(0.016, { x: 0, y: 1.6, z: 0 });
    for (const name of ['pane', 'doorPane', 'door2Pane']) expect(count(r, 'police', name), name).toBe(0);
    expect(r.made.fleets.police.meshes.room.geometry.attributes.aWear2.getW(0)).toBe(3);
    r.dispose();
  });

  it('blinks a small red light on the dash while the alarm is armed, and only then', () => {
    const armed = car(0, 'sedan', 0, 5, { alarmArmed: true });
    const r = fleet([armed, car(1, 'sedan', 4, 5)]);
    const lit = () => {
      let n = 0;
      let most = 0;
      for (let i = 0; i < 280; i++) {
        r.update(0.01, { x: 0, y: 1.6, z: 0 });
        n += r.made.dash.count > 0;
        most = Math.max(most, r.made.dash.count);
      }
      return [n, most];
    };
    const [n, most] = lit();
    expect(most).toBe(1); // (the one with no alarm shows nothing)
    expect(n).toBeGreaterThan(15);
    expect(n).toBeLessThan(60);
    armed.alarmArmed = false; // it's gone off, or its battery's out
    expect(lit()[0]).toBe(0);
    r.dispose();
  });

  it('goes with a car the dozer pushes', () => {
    const v = car(0, 'army', 0, 5);
    const r = fleet([v]);
    Object.assign(v, { x: 7, z: 9, yaw: 1 });
    r.move(v, ground);
    r.update(0.016, { x: 0, y: 1.6, z: 0 });
    const m = new THREE.Matrix4();
    r.made.fleets.army.meshes.room.getMatrixAt(0, m);
    expect(m.elements[12]).toBeCloseTo(7);
    expect(m.elements[14]).toBeCloseTo(9);
    r.dispose();
  });
});

describe('what was left behind', () => {
  it('is never the same thing twice, only in a family car or a pickup, and never in the bloody one', () => {
    const list = Array.from({ length: 60 }, (_, i) => car(i, CAR_FILES[i % 5], 0, i * 9, { bloody: i === 0 }));
    const out = pickLeavings(list, new Rng('x'), 0.9);
    const things = Object.values(out).map(([t]) => t);
    expect(new Set(things).size).toBe(things.length);
    expect(things.length).toBeGreaterThan(7);
    expect(out[0]).toBeUndefined();
    for (const id of Object.keys(out)) expect(['sedan', 'wagon', 'pickup']).toContain(list[id].type);
  });

  it('has all of them in its file', () => {
    for (const t of Object.keys(LEAVINGS)) expect(files.leavings.header.groups[t], t).toBeTruthy();
  });
});
