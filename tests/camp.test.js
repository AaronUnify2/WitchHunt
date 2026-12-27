// The campers' camp made ahead of time (Dec 27): Aaron: "a lot of shapes that don't actually register as being anything ... the
// witch doesn't throw their stuff around". Everything that opens has a model, and only the attack's own marks come and go.
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { CampsiteProps, CAMP } from '../src/render/CampsiteProps.js';
import { SearchLids, lidPlace, lidOpen } from '../src/render/SearchLids.js';
import { Campsite } from '../src/encounters/Campsite.js';
import { LATER } from '../src/core/gameFiles.js';
import data from '../src/data/campsite.json';
import { frameToWorld } from '../src/world/clearingFrame.js';

// (No canvas here: the smoke's puff is drawn on one.)
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) }) };

const file = readFileSync('public/rooms/camp.bin');
const room = readRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const frame = { x: 100, z: 50, radius: 20, yaw: 0, fx: 0, fz: 1, rx: -1, rz: 0 };
const ground = { heightAt: (x, z) => 7 + 0.02 * (x - 100) };
const scene = new THREE.Scene();
const lids = new SearchLids();
lids.init(scene, data.searches, lidPlace(frame, ground.heightAt));
const props = new CampsiteProps(config.campsite.look, data, config.props.weather);
props.init(scene, frame, ground, (made) => lids.dress(made));
const names = () => props.group.children.map((o) => o.name);
const plainStood = Boolean(props.plain.parent);
addRoom(CAMP, room);

describe("the campers' camp", () => {
  it('has a model for each thing that opens, comes after the store, and is no heavier than it was made to be', () => {
    for (const s of data.searches) for (const n of ['', 'Lid']) expect(Object.keys(room.header.groups), s.id).toContain(s.ajar.made + n);
    const at = (id) => LATER.findIndex((f) => f.room === id);
    expect(at(CAMP)).toBe(at('store') + 1);
    expect(room.header.indices / 3).toBeLessThan(50e3);
    expect(statSync('public/rooms/camp.bin').size + statSync('public/rooms/camp.webp').size).toBeLessThan(1600e3);
  });

  it("takes the plain shapes' place when its file comes, let down onto the ground", () => {
    expect(plainStood).toBe(true);
    expect(props.plain.parent).toBe(null);
    expect(names()).toEqual(expect.arrayContaining(['room', 'before', 'after']));
    const p = props.made.meshes.room.geometry.getAttribute('position');
    let low = Infinity;
    const v = new THREE.Vector3();
    props.made.meshes.room.updateMatrixWorld(true);
    for (let i = 0; i < p.count; i++) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(props.made.meshes.room.matrixWorld).y - ground.heightAt(v.x, v.z));
    expect(low).toBeGreaterThan(-0.2);
    expect(low).toBeLessThan(0.02);
  });

  it('is laid out where the rules say it is: the stump, the shelters, the cooler', () => {
    const p = props.made.meshes.room.geometry.getAttribute('position');
    const m = props.made.meshes.room.matrixWorld;
    const v = new THREE.Vector3();
    const top = (x, z, r) => {
      const w = frameToWorld(frame, x, z);
      let y = 0;
      for (let i = 0; i < p.count; i++) if (Math.hypot(v.fromBufferAttribute(p, i).applyMatrix4(m).x - w.x, v.z - w.z) < r) y = Math.max(y, v.y - ground.heightAt(v.x, v.z));
      return y;
    };
    const s = data.props.dressing;
    expect(top(s.stump.x, s.stump.z, 0.35)).toBeCloseTo(0.46, 1);
    for (const end of [s.clothesline.a, s.clothesline.b]) expect(top(end.x, end.z, 0.15)).toBeGreaterThan(1.6);
    for (const w of [s.woodstack, s.table]) expect(top((w.a.x + w.b.x) / 2, (w.a.z + w.b.z) / 2, 0.4)).toBeGreaterThan(0.5);
    for (const t of data.tents) expect(top(t.x, t.z, 1.7), t.id).toBeGreaterThan(1.4);
  });

  it("is whole, with no blood, on the tape; and as she left it when Tom's there", () => {
    const seen = () => [props.made.meshes.before.visible, props.made.meshes.after.visible, props.blood.visible];
    expect(seen()).toEqual([false, true, true]);
    props.asItWas(true);
    expect(seen()).toEqual([true, false, false]);
    props.asItWas(false);
    expect(seen()).toEqual([false, true, true]);
    expect(readFileSync('src/encounters/Campsite.js', 'utf8')).toMatch(/cutscene:started', \(\{ id \}\) => this\.props\.asItWas\(id === TAPE\)/);
  });

  it('the blood is where the four of them fell, and leads off to the trees', () => {
    const spots = data.props.blood.filter((b) => !b.path);
    expect(spots).toHaveLength(4);
    for (const [x, z] of data.fireGroup.spots.slice(1)) expect(Math.min(...spots.map((b) => Math.hypot(b.x - x, b.z - z)))).toBeLessThan(0.6);
    const { path } = data.props.blood.find((b) => b.path);
    expect(path.at(-1)[1]).toBeGreaterThan(path[0][1] + 6);
    const a = props.blood.geometry.getAttribute('color');
    expect(a.itemSize).toBe(4);
    for (const v of a.array) expect(v >= 0 && v <= 1).toBe(true);
  });

  it('its lids are the made ones and still open', () => {
    const lid = lids.lids.find((l) => l.id === 'pack1');
    expect(lid.hinge.children).toHaveLength(1);
    expect(lid.hinge.children[0].geometry).toBe(props.made.meshes.packLid.geometry);
    expect(lid.hinge.rotation.x).toBeCloseTo(-0.16);
    for (let i = 0; i < 10; i++) lids.update(0.1, (id) => id === 'pack1');
    expect(lid.hinge.rotation.x).toBeCloseTo(-lidOpen('box', 1));
    expect(lids.lids.map((l) => l.id)).toEqual(data.searches.map((s) => s.id));
  });

  it('stops you, but not the horde, at the wood, the table and the stump; and both at the dead trunks', () => {
    const inserted = [];
    const c = Object.create(Campsite.prototype);
    Object.assign(c, { data, frame, ground, cc: config.campsite });
    c.buildColliders({ insert: (x) => inserted.push(x) });
    const solid = inserted.filter((x) => !x.noBody);
    for (const { x, z } of [data.props.dressing.stump, data.props.dressing.woodstack.a, data.props.dressing.table.b]) {
      const w = frameToWorld(frame, x, z);
      expect(solid.some((s) => Math.hypot(s.x - w.x, s.z - w.z) < 1)).toBe(true);
    }
    expect(solid.filter((s) => s.playerOnly)).toHaveLength(3);
    expect(solid.filter((s) => !s.seg && !s.playerOnly)).toHaveLength(data.props.marks.length);
  });
});
