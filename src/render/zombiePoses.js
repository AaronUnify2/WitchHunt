// How the dead stand, walk, strike and fall, one pose per atlas column (Dec 22: the redraw; zombieFigure.js draws them).
// Pure numbers: where the hips, the feet and the wrists are, and how the back bends; the elbows and knees follow.
//
// Figure space, in atlas texels (about 66 to the metre): X to its left, Y up from the ground, Z the way it faces.
// Pairs are [its right, its left]. The right side is the one rows 1-3 show, so that's the leg that drags and the arm
// that hangs; the left arm comes up and reaches past the body, where every angle can see it.

import { ZOMBIE_FRAMES } from '../ai/Zombie.js';
import { cross, norm } from './figurePainter.js';

const F = ZOMBIE_FRAMES;

// A wrist: where it is, which way the elbow points, which way the hand points, how curled and how spread the fingers.
const hand = (at, pole, dir, curl = 0.5, spread = 0.5) => ({ at, pole, dir, curl, spread });
// An ankle: where it is, the foot turned out by yaw, heel up by pitch.
const foot = (at, yaw = 0, pitch = 0) => ({ at, yaw, pitch });

const hangR = (y, z) => hand([-17, y, z], [-0.7, 0, -1], [0.12, -1, 0.3], 0.55, 0.55);
const hangL = (y, z) => hand([17.5, y, z], [0.7, 0, -1], [-0.12, -1, 0.3], 0.55, 0.55);
const reachR = (y, z) => hand([-15, y, z], [-0.75, -1, -0.3], [0.05, -0.35, 1], 0.7, 0.7);
const reachL = (y, z) => hand([15.5, y, z], [0.75, -1, -0.3], [-0.05, -0.35, 1], 0.7, 0.7);

// Dec 22: the riot dead: braced behind a shield, low, both hands up to it (the shield's drawn over them:
// render/SiegeDeadRenderer.js). push: how far out they're holding it.
const grip = (push) => [hand([-8, 64, 19 + push], [-1, -0.7, -0.4], [0.35, 0.3, 1], 0.9, 0.3), hand([9.5, 79, 19 + push], [1, -0.6, -0.4], [-0.35, 0.2, 1], 0.9, 0.3)];

function braced(col, p) {
  const step = F.walk.indexOf(col);
  const push = step >= 0 ? 0 : col === F.attackWindup ? -11 : 9;
  if (step < 0) Object.assign(p, zombiePose(F.walk[1], 'hang'));
  p.pelvis = [0, step >= 0 ? p.pelvis[1] - 3.4 : col === F.attackWindup ? 52 : 54, push > 0 ? 3 : -4];
  p.lean = push > 0 ? 0.36 : push < 0 ? -0.02 : 0.16;
  p.side = 0;
  p.twist = push < 0 ? -0.35 : 0;
  p.hunch = 2.4;
  p.neck = 0.35;
  p.head = { pitch: 0.12, yaw: 0, roll: 0.04 };
  p.jaw = 0.2;
  p.raise = [0, 0];
  p.hands = grip(push);
  if (step < 0) p.feet = [foot([-8, 5, -13], -0.4, 0.1), foot([7, 5, push > 0 ? 14 : 5], 0.15)];
  return p;
}

// Dec 22: the thrower: drawn up tall and thin, its hands cupped in front of it as it walks; both arms thrown up to the
// sky as the fire gathers (its wind-up), and flung out over its head.
function casting(col, p) {
  const step = F.walk.indexOf(col);
  const open = (at, pole, dir, curl = 0.3) => hand(at, pole, dir, curl, 1.3);
  if (step >= 0) {
    p.lean = 0.1;
    p.hunch = 3;
    p.neck = 0.5;
    p.hands = [open([-7, 74, 20], [-1, -0.8, 0], [0.4, 0.6, 0.6], 0.6), open([7.5, 75, 20], [1, -0.8, 0], [-0.4, 0.6, 0.6], 0.6)];
  } else if (col === F.attackWindup) {
    Object.assign(p, { pelvis: [0, 60, -2], back: 1, lean: -0.12, side: 0, twist: 0, hunch: -1.5, neck: -0.1, jaw: 0.9, raise: [5, 5] });
    p.head = { pitch: -0.4, yaw: 0, roll: 0 };
    p.hands = [open([-15, 115, 3], [-1, 0.1, -0.1], [0.15, 1, 0.1]), open([15, 115, 3], [1, 0.1, -0.1], [-0.15, 1, 0.1])];
    p.feet = [foot([-6, 5, -5], -0.2), foot([6, 5, 4], 0.2)];
  } else if (col === F.attackStrike) {
    p.lean = 0.42;
    p.hands = [open([-12, 92, 34], [-1, -0.3, 0], [0.1, 0.1, 1]), open([12, 95, 34], [1, -0.3, 0], [-0.1, 0.1, 1])];
  }
  return p;
}

// The walk: the left leg steps, the right one's dragged after it, stiff and turned out, the body lurching over
// whichever is down. arms: how this one carries them ('left' up and reaching, 'both', or 'hang').
function walk(i, arms) {
  const sway = [0.4, 1.2, -0.3, -1.4][i]; // (small: the head has to stay where the head shots land)
  const p = {
    pelvis: [sway, [58.3, 60, 58.6, 59.4][i], -3],
    lean: [0.24, 0.17, 0.22, 0.2][i],
    side: [0, 0.03, -0.02, -0.05][i],
    twist: [-0.12, -0.02, 0.12, 0.04][i],
    hunch: 3.4,
    neck: 0.7,
    head: { pitch: [0.16, 0.08, 0.18, 0.12][i], yaw: 0.05, roll: [0.13, 0.17, 0.08, 0.02][i] },
    jaw: 0.35,
    back: 5,
    raise: [-1.6, 0.8],
    feet: [
      [foot([-7, 9, -14], -0.5, 0.75), foot([5.5, 5, 10], 0.1)],
      [foot([-8, 6.4, -8], -0.6, 0.35), foot([5, 5, -1], 0.1)],
      [foot([-7.5, 5, 6], -0.5), foot([5.5, 9.5, -13], 0.12, 0.8)],
      [foot([-7, 5, -2], -0.5), foot([6, 10, -1], 0.1, 0.45)],
    ][i],
  };
  const s = [3, 1, -3, -1][i]; // the arms swing against the legs
  p.hands = [arms === 'both' ? reachR(80 - s * 0.6, 23 + s * 0.5) : hangR(56.5 + Math.abs(s) * 0.4, 5 + s * 1.5), arms === 'hang' ? hangL(56.5 + Math.abs(s) * 0.4, 5 - s * 1.5) : reachL(85 + s * 0.7, 23 - s * 0.5)];
  return p;
}

// The pose of one column (back: how far it stands behind the middle of its frame), for a zombie that carries its arms like so.
export function zombiePose(col, arms = 'left') {
  if (arms === 'brace') return F.walk.includes(col) || col === F.attackWindup || col === F.attackStrike ? braced(col, zombiePose(col, 'hang')) : zombiePose(col, 'both');
  if (arms === 'cast') return casting(col, zombiePose(col, 'both'));
  const step = F.walk.indexOf(col);
  if (step >= 0) return walk(step, arms);
  if (col === F.attackWindup) {
    // The tell: reared back, both arms flung up over its head, claws open, the mouth wide.
    return {
      pelvis: [0, 58.5, -4], back: 0, lean: -0.17, side: 0.05, twist: -0.18, hunch: 0.5, neck: 0.25,
      head: { pitch: -0.22, yaw: 0.1, roll: 0.12 }, jaw: 1, raise: [4, 3],
      hands: [hand([-22, 113, 2], [-1, 0.05, -0.25], [0.3, 0.75, 0.6], 0.45, 1.1), hand([24, 106, 6], [1, -0.15, -0.25], [-0.15, 0.75, 0.7], 0.45, 1.1)],
      feet: [foot([-8, 5, -9], -0.4), foot([7, 5, 8], 0.2)],
    };
  }
  if (col === F.attackStrike) {
    // Thrown forward and down, both arms raking across in front of it.
    return {
      pelvis: [0, 55, -8], back: 4, lean: 0.6, side: -0.05, twist: 0.22, hunch: 4.5, neck: 0.95,
      head: { pitch: 0.02, yaw: -0.05, roll: -0.18 }, jaw: 0.9, raise: [2, 0],
      hands: [hand([-9, 60, 27], [-1, -0.2, -0.2], [0.15, -0.55, 0.9], 0.4, 1), hand([14, 67, 27], [1, -0.3, -0.2], [-0.25, -0.45, 0.9], 0.4, 1)],
      feet: [foot([-8, 9.5, -19], -0.4, 0.8), foot([7, 5, 10], 0.1)],
    };
  }
  if (col === F.stagger) {
    // Hit: the chest punched back and round, the head snapping, arms flung loose, a foot off the ground.
    return {
      pelvis: [-1, 57, -1], back: 0, lean: -0.36, side: -0.16, twist: -0.5, hunch: -1, neck: -0.1,
      head: { pitch: -0.42, yaw: 0.35, roll: -0.4 }, jaw: 0.8, raise: [0, 4],
      hands: [hand([-31, 74, -6], [-0.2, -1, -0.4], [-0.8, -0.5, 0.2], 0.4, 0.8), hand([20, 92, 16], [0.8, -0.8, 0], [0.35, 0.6, 0.7], 0.6, 0.8)],
      feet: [foot([-9, 5, -14], -0.5), foot([7, 9, 9], 0.2, -0.5)],
    };
  }
  if (col === F.strikeRear) {
    return {
      pelvis: [0, 58, -2], lean: -0.3, side: 0.08, twist: 0.2, hunch: -0.5, neck: 0,
      head: { pitch: -0.5, yaw: -0.2, roll: 0.2 }, jaw: 1, raise: [2, 3],
      hands: [hand([-29, 90, 4], [-0.4, -1, -0.4], [-0.3, 0.6, 0.6], 0.6, 1), hand([28, 96, 2], [0.4, -1, -0.4], [0.3, 0.7, 0.5], 0.6, 1)],
      feet: [foot([-8, 5, -8], -0.4), foot([8, 5, 7], 0.2)],
    };
  }
  if (col === F.strikeLunge) {
    return {
      pelvis: [0, 56, -9], lean: 0.5, side: 0.04, twist: -0.1, hunch: 4, neck: 0.9,
      head: { pitch: -0.1, yaw: 0, roll: 0.1 }, jaw: 1, raise: [3, 3],
      hands: [hand([-13, 84, 34], [-1, -0.6, 0], [0.05, -0.1, 1], 0.5, 1), hand([12, 80, 34], [1, -0.6, 0], [-0.05, -0.1, 1], 0.5, 1)],
      feet: [foot([-8, 9, -20], -0.4, 0.8), foot([7, 5, 9], 0.1)],
    };
  }
  const fall = F.dying.indexOf(col);
  if (fall <= 0) {
    // Its knees go: they knock together, the back folds, the head drops.
    return {
      pelvis: [1, 49, -5], lean: 0.34, side: 0.14, twist: 0.2, hunch: 5, neck: 0.9, tilt: 0.06,
      head: { pitch: 0.75, yaw: 0.2, roll: 0.45 }, jaw: 0.5, raise: [-2, -1],
      hands: [hand([-15, 42, 12], [-0.7, 0, -1], [0.1, -1, 0.1], 0.35, 0.3), hand([17, 47, 13], [0.7, 0, -1], [0, -1, 0.2], 0.35, 0.3)],
      feet: [foot([-10, 5, -8], -0.7, 0.2), foot([9, 5, 3], 0.5)],
      kneesIn: 0.5,
    };
  }
  // Down on them, sagging over to one side (image left, at every angle: the way it's about to go).
  return {
    pelvis: [0, 31, -6], lean: 0.5, side: 0.12, twist: 0.25, hunch: 7, neck: 1.1, tilt: 0.26,
    head: { pitch: 1.05, yaw: 0.3, roll: 0.5 }, jaw: 0.4, raise: [-3, -2],
    hands: [hand([-15, 10, 17], [-1, 0, -0.6], [0, -0.7, 0.7], 0.3, 0.4), hand([17, 13, 13], [1, 0, -0.6], [0.2, -0.8, 0.5], 0.3, 0.4)],
    feet: [foot([-9, 4, -19], -0.3, 1.5), foot([9, 4, -17], 0.3, 1.5)],
    knees: [[-8, 4.6, 7], [7, 4.6, 9]],
  };
}

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The elbow or knee between two joints: l1 and l2 long, bent toward pole. The end's pulled in if it's out of reach.
export function bend(from, to, l1, l2, pole) {
  let d = sub(to, from);
  let dist = Math.hypot(d[0], d[1], d[2]) || 1e-3;
  const dir = [d[0] / dist, d[1] / dist, d[2] / dist];
  const far = (l1 + l2) * 0.995;
  const end = dist > far ? add(from, dir, far) : to;
  dist = Math.min(dist, far);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = norm(add(pole, dir, -dot(pole, dir)));
  return { mid: add(add(from, dir, a), side, h), end };
}

// Which way a foot points.
function toe(f) {
  const c = Math.cos(f.pitch);
  return [Math.sin(f.yaw) * c, -Math.sin(f.pitch), Math.cos(f.yaw) * c];
}

// The joints of a pose, in figure space, for a body of these lengths (zombieFigure.js BUILDS). head: { c, U, V, W }
// its middle and axes (its left, up, and its face).
export function skeleton(pose, b) {
  const { pelvis, lean, side, twist } = pose;
  const V = norm([Math.sin(side), Math.cos(lean) * Math.cos(side), Math.sin(lean)]);
  const U = norm(cross(V, [Math.sin(twist), 0, Math.cos(twist)]));
  const W = cross(U, V);
  const at = (v, u, w) => add(add(add(pelvis, V, v * b.torso), U, u), W, w - pose.hunch * bow(v));
  const shoulders = [at(0.845, -b.shoulder, 0.6), at(0.845, b.shoulder, 0.6)].map((p, i) => add(p, V, pose.raise[i]));
  const arms = [0, 1].map((i) => {
    const h = pose.hands[i];
    const { mid, end } = bend(shoulders[i], h.at, b.upperArm, b.foreArm, h.pole);
    return { shoulder: shoulders[i], elbow: mid, wrist: end, dir: norm(h.dir), curl: h.curl, spread: h.spread, side: i ? 1 : -1 };
  });
  const legs = [0, 1].map((i) => {
    const s = i ? 1 : -1;
    const hip = [pelvis[0] + s * b.hip, pelvis[1] - 2, pelvis[2]];
    const f = pose.feet[i];
    const knock = (pose.kneesIn ?? 0) * -s;
    const { mid, end } = pose.knees ? { mid: pose.knees[i], end: f.at } : bend(hip, f.at, b.thigh, b.shin, [Math.sin(f.yaw) * 0.7 + knock, 0, 1]);
    return { hip, knee: mid, ankle: end, toe: toe(f), side: s };
  });
  const neck = at(0.95, 0, 0);
  const nd = norm([V[0] * 0.6, Math.cos(pose.neck), Math.sin(pose.neck)]);
  const h = pose.head;
  const cp = Math.cos(h.pitch);
  const face = [Math.sin(h.yaw + twist * 0.5) * cp, -Math.sin(h.pitch), Math.cos(h.yaw + twist * 0.5) * cp];
  const head = headAxes(face, h.roll);
  head.c = add(add(add(neck, nd, b.neck), head.V, 5.5), head.W, 1.2);
  if (pose.shift) head.c = add(head.c, pose.shift); // the Screamer's, on a neck drawn out long
  return { pelvis, V, U, W, shoulders, arms, legs, neck, head, jaw: pose.jaw, hunch: pose.hunch, hang: Math.max(0, Math.tan(lean)) * b.torso, slope: (pose.raise[1] - pose.raise[0]) * 0.5 };
}

// How far back the spine bows at v (0 the hips, 1 the base of the neck).
export function bow(v) {
  return v <= 0 ? 0 : Math.sin(Math.min(1, v) * Math.PI * 0.92);
}

// A head's axes from the way it faces, leaned to one side by roll.
export function headAxes(face, roll, up = [0, 1, 0]) {
  const W = norm(face);
  let U = norm(cross(up, W));
  let V = cross(W, U);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  [U, V] = [add([U[0] * c, U[1] * c, U[2] * c], V, -s), add([V[0] * c, V[1] * c, V[2] * c], U, s)];
  return { U, V, W };
}

// The last two of the fall, in view space (x from the frame's middle): it goes over to image left at every angle, the
// row only turning which side of it is up. turn: the row's angle (0 facing the viewer, pi its back).
export function fallen(col, turn, b) {
  return col === F.corpse ? corpse(turn, b) : toppling(turn, b);
}

// Pitching over off its knees.
function toppling(turn, b) {
  const V = norm([-0.76, 0.65, 0.05]);
  const face = [Math.sin(turn), 0, Math.cos(turn)];
  const W = norm(add(face, V, -dot(face, V)));
  const U = cross(V, W);
  const pelvis = [12, 19, -2];
  const joint = (v, u, w) => add(add(add(pelvis, V, v * b.torso), U, u), W, w - 5 * bow(v));
  const shoulders = [joint(0.845, -b.shoulder, 0), joint(0.845, b.shoulder, 0)];
  const near = shoulders[0][2] > shoulders[1][2] + 1 ? 0 : 1;
  const arms = shoulders.map((s, i) => {
    // One arm out to where it'll land, the other trailing.
    const to = i === near ? [s[0] - 6, 7, s[2] + 12] : [s[0] + 18, 9, s[2] - 5];
    const { mid, end } = bend(s, to, b.upperArm, b.foreArm, i === near ? [0.6, 0.2, 0.6] : [0, -0.4, -1]);
    return { shoulder: s, elbow: lift(mid, 4), wrist: end, dir: i === near ? [-0.6, -0.7, 0.4] : [0.5, -0.8, 0], curl: 0.4, spread: 0.6, side: i ? 1 : -1 };
  });
  const legs = [0, 1].map((i) => {
    const s = i ? 1 : -1;
    const hip = add(add(pelvis, U, s * b.hip), V, -2);
    const knee = [18 + face[0] * 12 + U[0] * s * 6, 5.5 + (i === near ? 0 : 5), face[2] * 13 + U[2] * s * 6];
    const ankle = [31 + face[0] * 4 + (i === near ? 0 : 4), 5, knee[2] * 0.3 - 3 + s * 3];
    return { hip, knee, ankle, toe: norm([0.8, -0.3, 0.3 * face[2]]), side: s };
  });
  const neck = joint(0.95, 0, 0);
  const head = headAxes(add([0, -0.15, 0], face, 1), 0, norm([-0.85, 0.5, 0]));
  head.c = add(add(neck, [-0.85, 0.4, 0.1], b.neck + 4.5), head.W, 1.2);
  return { pelvis, V, U, W, shoulders, arms, legs, neck, head, jaw: 0.6, hunch: 5, hang: 0, slope: 0, view: true };
}

// Lying where it fell: on its side, its back or its face by the angle it's seen from, one knee drawn up, an arm flung
// out past the head and the other dropped in front.
function corpse(turn, b) {
  const row = Math.round(turn / (Math.PI / 4));
  const roll = [0.5, 0.95, 1.45, 2.25, 3.65][row]; // the way its chest points: 0 at the viewer, pi/2 up
  const V = norm([-1, -0.05, 0.03]);
  const lift0 = norm([-0.05, 1, 0]);
  const W = norm(add([0, 0, Math.cos(roll)], lift0, Math.sin(roll)));
  const U = cross(V, W);
  const high = (x) => Math.hypot(11 * U[1], 8 * W[1]) * x; // how far it's held off the ground by its own thickness
  const pelvis = [6, high(0.95), -3];
  const joint = (v, u, w) => add(add(add(pelvis, V, v * b.torso), U, u), W, w - 3 * bow(v));
  const shoulders = [joint(0.845, -b.shoulder * 0.9, 1), joint(0.845, b.shoulder * 0.9, 1)].map((p) => lift(p, 4));
  const score = (p) => p[2] + p[1] * 0.6;
  const near = score(shoulders[0]) > score(shoulders[1]) ? 0 : 1;
  const arms = shoulders.map((s, i) => {
    const to = i === near ? [s[0] + 9, 2.6, Math.max(s[2] + 13, 14)] : [s[0] - 25, 2.6, 4];
    const { mid, end } = bend(s, to, b.upperArm, b.foreArm, i === near ? [-0.7, 0.4, 0.5] : [0, 0.2, 1]);
    return { shoulder: s, elbow: lift(mid, 3.4), wrist: end, dir: i === near ? norm([0.75, -0.12, 0.6]) : norm([-0.9, -0.1, 0.4]), curl: 0.45, spread: 0.7, side: i ? 1 : -1, flat: true };
  });
  const legs = [0, 1].map((i) => {
    const s = i ? 1 : -1;
    const hip = add(add(pelvis, U, s * b.hip), V, -2);
    // The upper leg's drawn up and has fallen across the other.
    const up = i === near;
    const knee = lift(add(add(hip, V, up ? -17 : -21), W, up ? 20 : 8), 4.6);
    if (up && W[1] < -0.2) knee[2] += 8;
    const ankle = [knee[0] + (up ? 5 : 10), 4, up ? hip[2] + 3 : knee[2] - 14];
    return { hip, knee, ankle, toe: norm([up ? 0.7 : 0.5, up ? 0.1 : -0.1, up ? 0.7 : -0.6]), side: s };
  });
  const neck = lift(joint(0.95, 0, 0), 4.5);
  const faceRoll = [0.25, 0.55, 1.05, 2.5, 3.4][row];
  const head = headAxes([-0.1, Math.sin(faceRoll), Math.cos(faceRoll)], 0, norm([-1, -0.12, 0]));
  head.c = [neck[0] - 11.5, 7, neck[2] + 1.5];
  return { pelvis, V, U, W, shoulders, arms, legs, neck, head, jaw: 0.7, hunch: 3, hang: 0, slope: 0, view: true };
}

const lift = (p, y) => (p[1] < y ? [p[0], y, p[2]] : p);
