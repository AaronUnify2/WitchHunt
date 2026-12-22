// The Men in Black, armed (Session 13; DESIGN.md "Men in Black"): their
// weapons. Most carry a pistol; some an SMG, some a scoped sniper rifle
// (Aaron). Dec 22: the men are the ones made ahead of time (render/people.js
// agent1..3: he asked for them "a little bit more realistic"), so a weapon's
// a mesh of its own in the right hand, squared off, and the hands take hold
// of it: the grip in the fist, the finger on the trigger.
//
// A weapon's frame: x to the man's left, y up, z along the barrel, in the
// figure kit's built space (1.7 m; scaled with the man).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// How each weapon is held and where it fires from, in its own frame, metres built:
//  - sight: how far up its sight line runs (the eye goes there);
//  - reach: how far ahead of the eye its origin sits, aiming (a pistol at
//    arm's length; a long gun's butt in the shoulder);
//  - grip: the middle of the grip, in the right fist; rake: how far the
//    hand's turned down from the barrel, radians;
//  - left: where the left hand takes it: [x, y, z], and 'cup' (a pistol:
//    over the right's fingers) or 'under' (a long gun: the fore-end in the palm);
//  - muzzle: where its shots and flash come from;
//  - rifle: shouldered, under the right eye (a pistol: centred, both eyes).
export const WEAPONS = {
  pistol: { sight: 0.012, reach: 0.52, grip: [0, -0.06, 0], rake: 0.24, left: [0.012, -0.074, 0.02], hand: 'cup', muzzle: [0, -0.008, 0.172], rifle: false },
  smg: { sight: 0.052, reach: 0.27, grip: [0, -0.068, -0.004], rake: 0.3, left: [0, -0.024, 0.175], hand: 'under', muzzle: [0, 0.006, 0.33], rifle: true },
  sniper: { sight: 0.066, reach: 0.31, grip: [0, -0.052, -0.02], rake: 0.5, left: [0, -0.03, 0.15], hand: 'under', muzzle: [0, 0.012, 0.77], rifle: true },
};

export const WEAPON_IDS = Object.keys(WEAPONS);

const built = new Map(); // weapon id -> its geometry, shared

// The weapon's geometry, coloured by config.mibAgents.colours.
export function weaponGeometry(id, colours) {
  if (built.has(id)) return built.get(id);
  const parts = [];
  const finish = (g, key, x, y, z, turn = 0) => {
    const f = g.index ? g.toNonIndexed() : g;
    if (turn) f.rotateX(turn);
    f.translate(x, y, z);
    f.deleteAttribute('uv');
    f.computeVertexNormals();
    const c = new THREE.Color(colours[key]);
    f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    parts.push(f);
  };
  // A box w x h x l (across, up, along) at its middle; a tube along the barrel, z0 to z1.
  const box = (key, x, y, z, w, h, l, turn) => finish(new THREE.BoxGeometry(w, h, l), key, x, y, z, turn);
  const tube = (key, x, y, z0, z1, r0, r1 = r0) => finish(new THREE.CylinderGeometry(r1, r0, z1 - z0, 10).rotateX(Math.PI / 2), key, x, y, (z0 + z1) / 2);
  if (id === 'smg') {
    // A compact SMG: a receiver, a short barrel, a curved magazine, a fore-end, a pistol grip, a folding wire stock.
    box('gun', 0, 0.012, 0.075, 0.034, 0.044, 0.27);
    box('gun', 0, -0.018, 0.045, 0.026, 0.02, 0.17);
    box('gunGrip', 0, -0.016, 0.2, 0.036, 0.036, 0.11);
    box('gunGrip', 0, -0.066, -0.006, 0.026, 0.085, 0.034, 0.28);
    box('gun', 0, -0.07, 0.112, 0.02, 0.09, 0.036, -0.1);
    box('gun', 0, -0.142, 0.126, 0.02, 0.07, 0.036, -0.28);
    box('gun', 0, -0.05, 0.047, 0.006, 0.004, 0.066); // the trigger's guard
    box('gun', 0, -0.04, 0.034, 0.005, 0.022, 0.006, -0.2); // the trigger
    tube('gun', 0, 0.006, 0.21, 0.33, 0.0095);
    for (const s of [-1, 1]) box('gun', s * 0.013, 0.008, -0.16, 0.005, 0.009, 0.22);
    box('gunGrip', 0, -0.014, -0.272, 0.034, 0.1, 0.014);
    box('gun', 0, 0.043, -0.03, 0.014, 0.02, 0.012);
    box('gun', 0, 0.043, 0.2, 0.005, 0.02, 0.008);
  } else if (id === 'sniper') {
    // A bolt-action rifle: a long dark stock, a heavy barrel, a big scope on mounts, the bolt on the right, a bipod folded.
    box('gunGrip', 0, -0.02, 0.17, 0.04, 0.042, 0.36);
    box('gunGrip', 0, -0.03, -0.08, 0.034, 0.05, 0.16, -0.12);
    box('gunGrip', 0, -0.052, -0.255, 0.034, 0.1, 0.22, -0.05);
    box('gun', 0, -0.052, -0.37, 0.036, 0.115, 0.014);
    box('gunGrip', 0, -0.06, -0.03, 0.03, 0.075, 0.042, 0.5);
    box('gun', 0, 0.014, 0.03, 0.03, 0.032, 0.24);
    box('gun', 0, -0.052, 0.07, 0.024, 0.036, 0.08); // the magazine
    box('gun', -0.032, 0.008, -0.05, 0.036, 0.008, 0.008);
    box('gun', -0.05, -0.002, -0.05, 0.013, 0.02, 0.013);
    box('gun', 0, -0.066, 0.012, 0.006, 0.004, 0.06);
    tube('gun', 0, 0.012, 0.15, 0.72, 0.013, 0.0095);
    tube('gun', 0, 0.012, 0.71, 0.77, 0.0145);
    for (const z of [-0.03, 0.1]) box('gun', 0, 0.042, z, 0.024, 0.03, 0.016);
    tube('scope', 0, 0.066, -0.12, 0.2, 0.0155);
    tube('scope', 0, 0.066, -0.15, -0.08, 0.021);
    tube('scope', 0, 0.066, 0.16, 0.25, 0.018, 0.028);
    tube('lens', 0, 0.066, 0.247, 0.252, 0.024);
    box('scope', 0, 0.089, 0.035, 0.018, 0.016, 0.022);
    for (const s of [-1, 1]) box('gun', s * 0.014, -0.046, 0.25, 0.008, 0.008, 0.2);
  } else {
    // A service pistol: slide, frame, the grip in the fist, the trigger and its guard.
    box('gun', 0, -0.008, 0.075, 0.025, 0.029, 0.192);
    box('gunGrip', 0, -0.03, 0.068, 0.023, 0.016, 0.158);
    box('gunGrip', 0, -0.066, -0.006, 0.026, 0.084, 0.044, 0.24);
    box('gun', 0, -0.058, 0.055, 0.007, 0.004, 0.05);
    box('gun', 0, -0.046, 0.082, 0.007, 0.026, 0.004);
    box('gun', 0, -0.046, 0.05, 0.006, 0.02, 0.006, -0.25);
    box('gun', 0, 0.01, -0.012, 0.018, 0.008, 0.008);
    box('gun', 0, 0.01, 0.16, 0.004, 0.008, 0.008);
  }
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  built.set(id, g);
  return g;
}

// ---- the hands on it -------------------------------------------------------------------------
//
// A hand hangs from its wrist: the fingers down (-y), the thumb ahead (+z), the palm in to the thigh. FIST: the middle
// of what it holds, from the wrist, for the right hand (the left's mirrored).
const FIST = new THREE.Vector3(0.027, -0.097, 0.014);
const FIST_UNDER = new THREE.Vector3(-0.034, -0.078, 0.0); // the left, laid under a fore-end

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// Each hand's wrist in the weapon's frame, holding it: { R, L } matrices (built space).
export function holdOf(id) {
  const w = WEAPONS[id];
  const wrist = (turn, at, fist) => turn.clone().setPosition(at.clone().sub(fist.clone().applyMatrix4(turn)));
  const ahead = new THREE.Matrix4().makeRotationX(-(Math.PI / 2 - w.rake)); // the fingers along the barrel, the thumb up
  const R = wrist(ahead, new THREE.Vector3(...w.grip), FIST);
  const at = new THREE.Vector3(...w.left);
  const mirrored = FIST.clone().multiply(new THREE.Vector3(-1, 1, 1));
  const L =
    w.hand === 'cup'
      ? wrist(new THREE.Matrix4().makeRotationY(-0.3).multiply(ahead), at, mirrored)
      : wrist(new THREE.Matrix4().makeRotationY(0.75).multiply(new THREE.Matrix4().makeBasis(Y.clone().negate(), X, Z)), at, FIST_UNDER);
  return { R, L };
}
