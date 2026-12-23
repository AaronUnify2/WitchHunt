// Dec 23: the prickle zombie (docs/PRICKLE_PLAN.md): its prickles thrown, stuck, shot off; its sculpted body.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { Zombie } from '../src/ai/Zombie.js';
import { maybeStartMove, startMove } from '../src/ai/mutantMoves.js';
import { canThrow, snapPrickles, volleySize } from '../src/ai/prickles.js';
import { rayEnemies } from '../src/combat/hitscan.js';
import { FlyingPrickles } from '../src/combat/FlyingPrickles.js';
import { MutantRenderer } from '../src/render/MutantRenderer.js';
import { JOINTS } from '../src/render/mutantModel.js';
import { addPerson, readPerson } from '../src/render/people.js';

const mc = config.mutant;
const th = mc.moves.throw;
const DT = 1 / 60;
const mutant = () => {
  const z = new Zombie(config.zombies);
  z.spawn(0, 0, 0, 3, { kind: 'mutant', body: mc, health: mc.health });
  return z;
};
// It throws at a man at (0, away), who then moves at vx m/s. trunk: a tree on the line between them.
function throwAt(away, { vx = 0, trunk = null, snapped = 0 } = {}) {
  const z = mutant();
  z.prickles.snapped = snapped;
  const tom = { x: 0, y: 0, z: away, eyeY: 1.7, up: true };
  const hurt = [];
  const flights = new FlyingPrickles({ ...mc.prickles, throw: th }, { colliders: { query: (x, zz, r, out) => ((out.length = 0), trunk && out.push(trunk), out) }, tom: () => tom, onHit: (d) => hurt.push(d), rand: () => 0.5 });
  startMove(z, mc.moves, 'throw', tom);
  let seen = 0;
  for (let t = 0; t < 4; t += DT) {
    z.update(DT, { x: tom.x, z: tom.z, vx, vz: 0 }, () => hurt.push('blow'));
    if (z.volley) {
      flights.throw(z, z.volley);
      z.volley = null;
      seen = flights.list.length;
    }
    if (seen) tom.x += vx * DT;
    flights.update(DT);
    if (seen && z.state === 'walk') break;
  }
  return { z, hurt, seen, flights, tom };
}

describe('its prickles, thrown', () => {
  it('rattles for the best part of a second first, and only at a distance', () => {
    expect(th.windup).toBeGreaterThanOrEqual(0.9);
    const started = new Set();
    for (let i = 0; i < 60; i++) {
      const z = mutant();
      z.rngState = i * 7919 + 1;
      if (maybeStartMove(z, mc.moves, { x: 0, z: 9, vx: 3, vz: 0 }, DT)) started.add(z.move.kind);
      const near = mutant();
      near.rngState = i * 7919 + 1;
      maybeStartMove(near, mc.moves, { x: 0, z: 2, vx: 3, vz: 0 }, DT);
      expect(near.move.kind).not.toBe('throw');
    }
    expect(started.has('throw')).toBe(true);
    expect(started.has('leap')).toBe(true);
  });

  it('hits a man who stands there, once or twice, never a killing blow', () => {
    for (const away of [6, 9, 13, 16]) {
      const { hurt, seen } = throwAt(away);
      expect(seen).toBe(th.count);
      expect(hurt.length).toBeGreaterThanOrEqual(1);
      expect(hurt.reduce((a, b) => a + b, 0)).toBeLessThan(40);
    }
  });

  it('misses a man who runs aside, and one behind a tree: they stick in that', () => {
    expect(throwAt(12, { vx: 7 }).hurt.length).toBeLessThanOrEqual(1);
    const { hurt, flights } = throwAt(10, { trunk: { x: 0, z: 8.6, r: 0.55 } });
    expect(hurt).toEqual([]);
    const stuck = flights.list.filter((p) => p.state === 'stuck' && Math.hypot(p.x, p.z - 8.6) < 0.6);
    expect(stuck.length).toBeGreaterThanOrEqual(1);
    for (let t = 0; t < mc.prickles.stuckSeconds + 1; t += 0.1) flights.update(0.1);
    expect(flights.list).toHaveLength(0);
  });

  it('is bare after, and cannot throw again till they have grown back', () => {
    const { z } = throwAt(9);
    expect(z.prickles.grown).toBeLessThan(0.3);
    expect(canThrow(z)).toBe(false);
    for (let t = 0; t < th.regrow; t += 0.1) z.update(0.1, { x: 0, z: 80 }, () => {});
    expect(canThrow(z)).toBe(true);
  });

  it('never throws in the shop, in a cave, or at a man up the tower', () => {
    const z = mutant();
    z.noThrow = true;
    expect(canThrow(z)).toBe(false);
    z.noThrow = false;
    z.space = 'mine';
    expect(canThrow(z)).toBe(false);
    for (let i = 0; i < 40; i++) {
      const up = mutant();
      up.rngState = i * 7919 + 1;
      maybeStartMove(up, mc.moves, { x: 0, z: 9, vx: 3, vz: 0, aloft: true }, DT);
      expect(up.move?.kind).not.toBe('throw');
    }
  });

  it('has fewer to throw the more are shot off it, but never none', () => {
    const z = mutant();
    snapPrickles(z, mc.prickles.snap, 44, { x: 0, y: 1, z: 0 });
    expect(z.prickles.snapped).toBe(2);
    z.prickles.snapped = th.lostPer * 2;
    expect(volleySize(z, th)).toBe(th.count - 2);
    for (let i = 0; i < 60; i++) snapPrickles(z, mc.prickles.snap, 200, { x: 0, y: 1, z: 0 });
    expect(z.prickles.snapped).toBe(mc.prickles.snap.most);
    expect(volleySize(z, th)).toBe(th.fewest);
  });
});

describe('its body', () => {
  const b = readFileSync(new URL('../public/people/prickle.bin', import.meta.url));
  const file = readPerson(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

  it('is on the mutant\'s own skeleton, and light enough for four at once', () => {
    expect(file.header.joints.map(([n, p]) => [n, p])).toEqual(JOINTS.map(([n, p]) => [n, p]));
    file.header.joints.forEach(([, , ...at], i) => at.forEach((v, k) => expect(v).toBeCloseTo(JOINTS[i][k + 2], 3)));
    expect(file.index.length / 3).toBeLessThan(17000);
    expect(b.length).toBeLessThan(400 * 1024);
  });

  it('grows prickles all over its bad side, and none on the sore on its back', () => {
    const [x, y, z] = file.header.sore;
    const all = file.header.prickles;
    expect(all.length).toBeGreaterThan(50);
    expect(all.filter((p) => p[9] === 'arm').length).toBeGreaterThan(15);
    for (const p of all) expect(Math.hypot(p[1] - x, p[2] - y, p[3] - z)).toBeGreaterThan(0.17);
  });

  it('is put on whenever its file comes; and the prickles nearest a hit are the ones that go', () => {
    const r = new MutantRenderer(mc, config.zombies);
    r.init(new THREE.Scene());
    const z = Object.assign(mutant(), { tier: 'active' });
    const flights = new FlyingPrickles({ ...mc.prickles, throw: th }, { tom: () => ({ up: false }) });
    r.update([z], DT, flights);
    expect(r.prickles.mesh.count).toBe(0);
    addPerson('prickle', file, new THREE.Texture());
    r.update([z], DT, flights);
    expect(r.prickles.mesh.count).toBe(file.header.prickles.length);
    snapPrickles(z, mc.prickles.snap, 66, { x: -0.8, y: 1.1, z: 0.3 });
    r.update([z], DT, flights);
    expect(flights.list.filter((p) => p.state === 'chip')).toHaveLength(3);
    for (const p of flights.list) expect(Math.hypot(p.x + 0.8, p.y - 1.1, p.z - 0.3)).toBeLessThan(0.6);
    z.prickles.grown = 0;
    r.update([z], DT, flights);
    const arm = file.header.prickles.filter((p) => p[9] === 'arm').length;
    expect(r.prickles.mesh.count).toBeLessThan(file.header.prickles.length - arm + 7);
    r.dispose();
  });

  it('is hit where it is drawn, stooped as it is: its face, its sore back', () => {
    addPerson('prickle', file, new THREE.Texture());
    const r = new MutantRenderer(mc, config.zombies);
    r.init(new THREE.Scene());
    const zb = Object.assign(mutant(), { tier: 'active', mode: 'chase' });
    const { mesh, bones } = r.pool[0];
    const drawn = (bone, [px, py, pz]) => {
      mesh.updateMatrixWorld(true);
      const i = bones.findIndex((b) => b.name === bone);
      return new THREE.Vector3(px, py, pz).applyMatrix4(new THREE.Matrix4().multiplyMatrices(bones[i].matrixWorld, mesh.skeleton.boneInverses[i]));
    };
    for (const walked of [0, 0.5, 1]) {
      zb.walked = walked;
      for (let i = 0; i < 40; i++) r.update([zb], 0.03);
      const part = (at, from) => rayEnemies(from, at.clone().sub(from).normalize(), [zb], 50).part;
      for (const [facing, away] of [[1, 3], [1, 12]]) {
        const eye = new THREE.Vector3(0.2, 1.7, facing * away);
        for (const e of r.eyes) expect(part(drawn('head', [e.x, e.y, e.z]), eye)).toBe('head');
        expect(part(drawn('head', [0, r.eyes[0].y - 0.17, r.eyes[0].z]), eye)).toBe('head'); // its teeth
        expect(part(drawn('chest', [0.1, 1.45, 0.3]), eye)).toBe('body');
        expect(part(drawn('chest', [r.sore.x, r.sore.y, r.sore.z]), new THREE.Vector3(0.2, 1.7, -away))).toBe('weak');
      }
    }
    r.dispose();
  });
});
