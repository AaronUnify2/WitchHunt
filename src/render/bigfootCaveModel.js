// The Bigfoot cave's set (build queue item 3; world/bigfootCaveShape.js).
// Dec 27: as far in as the throat it's made in the rooms' workshop
// (tools/rooms/cave.py; render/rooms.js 'cave'): the rock, his hands on the
// wall, the eggs with something in them, what's been hung up in there. The
// last chamber's still SCAFFOLDING: rough rock boxed round the shape and a few
// of Bigfoot's things, one baked vertex-coloured mesh; and so is the rest of
// it till the file's in.
//
// buildBigfootCave(look) returns { group, eggs: [{ x, z }], update(dt, daylight), dispose }.
// Model space is the cave's frame, the floor at y = 0.

import * as THREE from 'three';
import { bakeParts } from './propKit.js';
import { SetBuilder } from './setBuilder.js';
import { CAVE_SECTIONS, CAVE } from '../world/bigfootCaveShape.js';
import { buildRoom, hasRoom, windowLight } from './rooms.js';

// The clutches ([x, z, how many]); tools/rooms/cave.py has all but the last two.
const CLUTCHES = [[-4.2, 25, 7], [4.4, 27.5, 8], [-3.6, 31.5, 6], [3.8, 33.5, 7], [0.4, 29.5, 5], [1.5, 14, 3], [-1.5, 40, 3], [6.5, 47, 5], [-7, 58, 4]];
const GLOW = { least: 0.16, swell: 0.12, seconds: 5.2 }; // the eggs' own light: how much, how far it swells, how slowly

export function buildBigfootCave(look) {
  const b = new SetBuilder(look, null, 61);
  const c = look.colors;
  const eggs = [];
  const made = hasRoom('cave') ? buildRoom('cave') : null;
  const last = CAVE_SECTIONS.at(-1);
  const boxed = (s) => {
    const len = s.z1 - s.z0;
    const mid = (s.z0 + s.z1) / 2;
    b.box(s.half * 2 + 2, 0.4, len, c.floor, 0, -0.2, mid);
    b.box(s.half * 2 + 2, 0.6, len, c.roof, 0, s.roof + 0.3, mid);
    // Walls: slabs leaning in a little, broken into lengths so they read as rock, not a corridor.
    for (const side of [-1, 1]) {
      for (let z = s.z0; z < s.z1; z += 4) {
        const l = Math.min(4, s.z1 - z);
        const jut = b.rand() * 0.5;
        b.box(1.6, s.roof + 0.6, l + 0.3, b.rand() < 0.5 ? c.rock : c.rockDark, side * (s.half + 0.8 - jut), s.roof / 2, z + l / 2, (b.rand() - 0.5) * 0.12, 0, side * 0.06);
      }
    }
    // Lumps on the floor against the walls.
    for (let i = 0; i < Math.round(len / 3); i++) {
      const side = b.rand() < 0.5 ? -1 : 1;
      const r = 0.25 + b.rand() * 0.5;
      b.put(new THREE.DodecahedronGeometry(r, 0), c.rockDark, side * (s.half - r * 0.6), r * 0.4, s.z0 + b.rand() * len, b.rand() * 6);
    }
  };
  for (const s of CAVE_SECTIONS) {
    if (made && s !== last && s.z1 !== last.z0) continue;
    const only = made && s !== last; // (just the step up into the last chamber)
    if (!only) boxed(s);
    // The step where the cave opens out or closes in: rock across the difference.
    const next = CAVE_SECTIONS[CAVE_SECTIONS.indexOf(s) + 1];
    if (next) {
      const wide = Math.max(s.half, next.half);
      const narrow = Math.min(s.half, next.half);
      const roof = Math.max(s.roof, next.roof);
      for (const side of [-1, 1]) b.box(wide - narrow + 1.6, roof + 0.6, 1.2, c.rockDark, side * ((wide + narrow) / 2 + 0.8), roof / 2, s.z1);
      if (s.roof !== next.roof) b.box(narrow * 2, Math.abs(s.roof - next.roof), 1.0, c.rock, 0, (s.roof + next.roof) / 2 + 0.3, s.z1);
    }
  }
  b.box(CAVE.maxHalf * 2, 8, 1.2, c.rockDark, 0, 3.5, CAVE.length + 0.6); // the back wall
  // The Mothman's eggs: clutches in the egg chamber, a few in the tunnel and the throat.
  const clutch = (x, z, n) => {
    eggs.push({ x, z });
    if (made && z < last.z0) return;
    for (let i = 0; i < n; i++) {
      const ex = x + (b.rand() - 0.5) * 1.6;
      const ez = z + (b.rand() - 0.5) * 1.6;
      const r = 0.22 + b.rand() * 0.14;
      const g = new THREE.SphereGeometry(r, 8, 6);
      g.scale(1, 1.45, 1);
      b.put(g, b.rand() < 0.3 ? c.eggDark : c.egg, ex, r * 1.2, ez, 0, (b.rand() - 0.5) * 0.5, (b.rand() - 0.5) * 0.5);
    }
  };
  for (const [x, z, n] of CLUTCHES) clutch(x, z, n);
  // Bigfoot's home, what's left of it, in the last chamber: a hearth ring, carved posts, a woven mat, a rack of tools.
  const h = CAVE.hearth;
  for (let i = 0; i < 9; i++) b.put(new THREE.DodecahedronGeometry(0.2, 0), c.rockDark, h.x + Math.sin(i * 0.7) * 0.8, 0.12, h.z + Math.cos(i * 0.7) * 0.8, i);
  b.box(1.0, 0.06, 1.0, c.ash, h.x, 0.03, h.z, 0.4);
  b.box(2.6, 0.04, 1.7, c.mat, h.x - 0.4, 0.03, h.z + 3, 0.2);
  for (const [x, z, ht] of [[h.x - 2.4, h.z + 1.2, 2.4], [h.x - 2.6, h.z + 4.4, 1.9], [h.x + 1.8, h.z + 5.2, 2.7]]) {
    b.put(new THREE.CylinderGeometry(0.16, 0.2, ht, 7), c.wood, x, ht / 2, z);
    b.box(0.5, 0.14, 0.12, c.wood, x, ht * 0.75, z, 0.3);
    b.put(new THREE.DodecahedronGeometry(0.22, 0), c.woodPale, x, ht + 0.15, z, 1);
  }
  b.box(0.06, 1.5, 0.06, c.wood, h.x + 3.2, 0.75, h.z + 1.2);
  b.box(0.06, 1.5, 0.06, c.wood, h.x + 4.6, 0.75, h.z + 1.2);
  b.box(1.5, 0.05, 0.05, c.wood, h.x + 3.9, 1.4, h.z + 1.2);
  for (let i = 0; i < 4; i++) b.box(0.04, 0.5 + (i % 2) * 0.2, 0.04, c.woodPale, h.x + 3.4 + i * 0.35, 1.1, h.z + 1.2, 0, 0, 0.1);
  const geometry = bakeParts(b.parts, { weather: null, seed: 61 });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'bigfootCave';
  group.add(mesh);
  // Dec 27: black all round the outside of it. Without, the day outside showed as white specks where two rocks meet.
  const shell = new THREE.Mesh(new THREE.BoxGeometry(CAVE.maxHalf * 2 + 8, 16, CAVE.length + 10), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false }));
  shell.position.set(0, 4, CAVE.length / 2);
  shell.name = 'caveShell';
  group.add(shell);
  let glow = null;
  if (made) {
    const eggsMesh = made.meshes.eggs;
    if (eggsMesh) {
      glow = new THREE.MeshLambertMaterial({ map: made.material.map, vertexColors: true, emissive: 0xffffff, emissiveMap: made.material.map });
      eggsMesh.material = glow;
    }
    for (const m of Object.values(made.meshes)) m.castShadow = false;
    group.add(made.group);
  }
  let t = 0;
  return {
    group,
    eggs,
    // The eggs' light swells and falls, as if they breathed; the grey at the way in's the hour's.
    update(dt, daylight = 1) {
      t += dt;
      if (glow) glow.emissiveIntensity = GLOW.least + GLOW.swell * Math.sin((t / GLOW.seconds) * Math.PI * 2);
      if (made) windowLight(made.pane, daylight);
    },
    dispose() {
      made?.dispose();
      glow?.dispose();
      group.removeFromParent();
      geometry.dispose();
      material.dispose();
      shell.geometry.dispose();
      shell.material.dispose();
    },
  };
}
