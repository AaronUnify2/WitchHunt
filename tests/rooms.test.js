// Dec 24: the indoor places made ahead of time (tools/rooms/, public/rooms/): the files hold what the game looks for.
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { readRoom, addRoom, buildRoom, windowLight } from '../src/render/rooms.js';
import { LATER, ROOMS } from '../src/core/gameFiles.js';
import { stationLayout } from '../src/base/stationLayout.js';
import { buildPruittFarm, FARM } from '../src/render/pruittFarmModel.js';
import { lidOpen } from '../src/render/SearchLids.js';
import farmData from '../src/data/pruittFarm.json';

const path = (id, ext) => `public/rooms/${id}.${ext}`;
const read = (id) => {
  const b = readFileSync(path(id, 'bin'));
  return readRoom(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const files = Object.fromEntries([...ROOMS, ...LATER.flatMap((l) => l.room ?? [])].map((id) => [id, read(id)]));
const PARTS = { station: ['room', 'glow', 'pane', 'fire', 'seat'], store: ['room', 'glow', 'note'], farmhouse: ['room', 'glow', 'pane', 'dial', 'journal', 'shotgun'] };
// How big: triangles, and megabytes with the picture.
const MOST = { station: [45e3, 1.6], store: [80e3, 3], farmhouse: [50e3, 1.8] };

// The highest thing in the room's own mesh within r of (x, z), under `below`.
function topAt(id, x, z, r, below = 2.2) {
  const { header, position, index } = files[id];
  const [start, count] = header.groups.room;
  let top = -Infinity;
  for (let i = start; i < start + count; i++) {
    const k = index[i] * 3;
    if (Math.abs(position[k] - x) < r && Math.abs(position[k + 2] - z) < r && position[k + 1] < below) top = Math.max(top, position[k + 1]);
  }
  return top;
}

describe('the rooms made ahead of time', () => {
  it.each(Object.keys(PARTS))('%s: every part the game moves, lights or takes is there, and it is no heavier than it was made to be', (id) => {
    const f = files[id];
    expect(Object.keys(f.header.groups).sort()).toEqual([...PARTS[id]].sort());
    expect(f.header.indices / 3).toBeLessThan(MOST[id][0]);
    expect((statSync(path(id, 'bin')).size + statSync(path(id, 'webp')).size) / 1e6).toBeLessThan(MOST[id][1]);
    expect(f.position.every(Number.isFinite)).toBe(true);
    expect(f.index.every((i) => i < f.header.vertices)).toBe(true);
  });

  it('builds into meshes, each part its own; the windows go with the hour', () => {
    addRoom('station', files.station);
    const r = buildRoom('station', { pivots: { seat: files.station.header.seat } });
    expect(Object.keys(r.meshes).sort()).toEqual([...PARTS.station].sort());
    let n = 0;
    for (const m of Object.values(r.meshes)) n += m.geometry.index.count;
    expect(n).toBe(files.station.header.indices);
    windowLight(r.pane, 0);
    const night = r.pane.color.getHSL({}).l;
    windowLight(r.pane, 1);
    expect(r.pane.color.getHSL({}).l).toBeGreaterThan(night * 3);
    r.dispose();
  });

  it("the station's furniture stands where the game stops him walking", () => {
    const L = stationLayout({ x: 0, z: 0, radius: 40, key: 'home', cluster: true }, { heightAt: () => 0, cliffZ: () => -400, geo: { cliff: { walkMargin: 1 } } }, config.station.layout);
    const made = files.station.header.furniture;
    let held = 0;
    for (const f of L.cabin.furniture) {
      const m = made[f.id];
      if (!m) continue;
      held++;
      expect(Math.hypot(f.x - L.cabin.x - m[0], f.z - L.cabin.z - m[1]), f.id).toBeLessThan(0.45);
    }
    expect(held).toBeGreaterThanOrEqual(5);
  });

  it('what he can bump into in the farmhouse is there to see, as high as it stops him', () => {
    const m = buildPruittFarm(config.pruittFarm);
    const h = FARM.house;
    // (The model's x is the room's own.)
    const inside = m.colliders.filter((c) => !c.seg || Math.abs(c.t) >= 0.15).map((c) => (c.seg ? { x: (c.ax + c.bx) / 2, z: (c.az + c.bz) / 2, top: c.top } : { x: c.x, z: c.z, top: c.top })).filter((c) => c.x > -h.x1 + 0.1 && c.x < -h.x0 - 0.1 && c.z > h.z0 + 0.1 && c.z < h.z1 - 0.1);
    expect(inside.length).toBeGreaterThanOrEqual(12);
    for (const c of inside) expect(Math.abs(topAt('farmhouse', c.x, c.z, 0.3, c.top + 0.35) - c.top), JSON.stringify(c)).toBeLessThan(0.45);
    m.dispose();
  });

  it("the farmhouse: the journal and the gun are Tom's to take, the lamps and the stereo's dial go with the power", () => {
    addRoom('farmhouse', files.farmhouse);
    const m = buildPruittFarm(config.pruittFarm);
    expect(m.parts.journal.children.length).toBe(1);
    expect(m.parts.shotgun.children.length).toBe(1);
    const at = (g) => new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
    const near = (g, spot) => Math.hypot(at(g).x - m.spots[spot].x, at(g).z - m.spots[spot].z);
    expect(near(m.parts.journal, 'journal')).toBeLessThan(config.pruittFarm.interactRange);
    expect(near(m.parts.shotgun, 'shotgun')).toBeLessThan(config.pruittFarm.interactRange);
    let dial = null;
    m.group.traverse((o) => o.name === 'dial' && (dial = o));
    expect(dial.visible).toBe(true);
    m.setPower(true, false);
    expect(dial.visible).toBe(false);
    m.setPower(false, true);
    expect(dial.visible).toBe(false);
    expect(dial.material.color.r).toBeLessThan(0.2);
    m.setPower(true, true);
    expect(dial.visible).toBe(true);
    m.dispose();
  });

  it("the pantry's door waits open on its shelves; the rest a crack", () => {
    const door = farmData.searches.find((s) => s.id === 'pantry').ajar;
    expect(door.shelves).toBe(true);
    expect(lidOpen('door', 0, door.rest)).toBeGreaterThan(1);
    expect(lidOpen('door', 1, door.rest)).toBeGreaterThan(lidOpen('door', 0, door.rest));
    expect(lidOpen('door', 0)).toBeLessThan(0.5);
  });
});
