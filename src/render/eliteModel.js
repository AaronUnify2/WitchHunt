// The elite (encounters/shipElite.js): the mothership's soldier. A grey, but not one of the small ones: a head and a
// half taller, straight-backed, in plate from the neck down, its long skull in a helmet with two lit eyes. Thin
// seams of light run between the plates in the shield's own colour, and go dark when the shield's down. A carbine
// in both hands, and on its left wrist the same band Tom took off a guard.
//
// Of the ship's Western drift (render/alienModel.js KIT_STAGES) it has one thing: an old leather gun belt over the
// plate, one holster. No hat, no bandana.
//
// Built at 1.7 m like every figure-kit spec, scaled to config height. Model space: faces +z, its right hand on -x.
//
// Dec 23: this one only stands in till the sculpted one's come (tools/people/elite.py, public/people/elite.*, on the same
// skeleton; render/EliteRenderer.js puts it on). The poses are both's.

export const ELITE_JOINTS = [
  ['root', null, 0, 0, 0],
  ['hips', 'root', 0, 0.9, 0],
  ['spine', 'hips', 0, 1.04, 0],
  ['chest', 'spine', 0, 1.2, 0],
  ['neck', 'chest', 0, 1.36, 0],
  ['head', 'neck', 0, 1.43, 0.01],
  ['shoulderR', 'chest', -0.185, 1.315, 0],
  ['elbowR', 'shoulderR', -0.235, 1.03, 0],
  ['wristR', 'elbowR', -0.245, 0.76, 0.02],
  ['shoulderL', 'chest', 0.185, 1.315, 0],
  ['elbowL', 'shoulderL', 0.235, 1.03, 0],
  ['wristL', 'elbowL', 0.245, 0.76, 0.02],
  ['hipR', 'hips', -0.09, 0.88, 0],
  ['kneeR', 'hipR', -0.095, 0.48, 0.015],
  ['ankleR', 'kneeR', -0.095, 0.08, -0.02],
  ['hipL', 'hips', 0.09, 0.88, 0],
  ['kneeL', 'hipL', 0.095, 0.48, 0.015],
  ['ankleL', 'kneeL', 0.095, 0.08, -0.02],
];

// The carbine, off its right wrist: along +z at rest; its muzzle's this far ahead of the wrist (the built scale).
export const MUZZLE = 0.62;

// ec: config.mothership.elite.
export function eliteSpec(ec) {
  const masses = [
    // The helmet: a long skull swept back, a narrow jaw, a ridge along the top.
    ['head', null, 0, 1.565, -0.045, 0.098, 0.112, 0.155, 'plate', [-0.18, 0, 0]],
    ['head', null, 0, 1.52, 0.045, 0.078, 0.082, 0.078, 'plate'],
    ['head', null, 0, 1.46, 0.075, 0.042, 0.045, 0.045, 'plateDark'],
    ['head', null, 0, 1.655, -0.07, 0.014, 0.035, 0.135, 'plateDark', [-0.24, 0, 0]],
    ['head', null, -0.074, 1.5, 0.012, 0.02, 0.055, 0.055, 'plateDark'],
    ['head', null, 0.074, 1.5, 0.012, 0.02, 0.055, 0.055, 'plateDark'],
    // Its eyes: the greys' own almonds, in glass, lit.
    ['head', null, -0.043, 1.538, 0.1, 0.034, 0.0155, 0.022, 'visor', [0, -0.42, -0.4]],
    ['head', null, 0.043, 1.538, 0.1, 0.034, 0.0155, 0.022, 'visor', [0, 0.42, 0.4]],
    // The chest: one broad breastplate over another, a lit line down the top one, a broad back.
    ['chest', null, 0, 1.275, 0.045, 0.165, 0.07, 0.07, 'plate', [0.1, 0, 0]],
    ['chest', null, 0, 1.19, 0.05, 0.135, 0.06, 0.06, 'plateDark', [-0.08, 0, 0]],
    ['chest', null, 0, 1.155, 0.056, 0.11, 0.04, 0.05, 'plate', [-0.15, 0, 0]],
    ['chest', null, 0, 1.278, 0.115, 0.007, 0.05, 0.008, 'seam', [0.1, 0, 0]],
    ['chest', null, -0.052, 1.234, 0.107, 0.05, 0.0055, 0.008, 'seam', [0, -0.2, 0.18]],
    ['chest', null, 0.052, 1.234, 0.107, 0.05, 0.0055, 0.008, 'seam', [0, 0.2, -0.18]],
    ['chest', null, 0, 1.255, -0.05, 0.165, 0.115, 0.065, 'plate', [-0.05, 0, 0]],
    ['chest', null, 0, 1.24, -0.108, 0.022, 0.1, 0.018, 'plateDark'],
    ['chest', null, 0, 1.24, -0.124, 0.005, 0.08, 0.006, 'seam'],
    ['chest', null, 0, 1.24, 0, 0.142, 0.12, 0.08, 'under'],
    // The waist in bands.
    ['spine', null, 0, 1.115, 0.012, 0.106, 0.034, 0.078, 'plateDark'],
    ['spine', null, 0, 1.06, 0.012, 0.098, 0.034, 0.074, 'plate'],
    ['hips', null, 0, 1.005, 0.01, 0.098, 0.034, 0.074, 'plateDark'],
    ['hips', null, 0, 0.9, 0, 0.11, 0.07, 0.082, 'under'],
    // Skirts of plate at the hips, front, back and sides.
    ['hips', 'hipR', -0.115, 0.85, 0.01, 0.022, 0.09, 0.068, 'plate', [0, 0, -0.16]],
    ['hips', 'hipL', 0.115, 0.85, 0.01, 0.022, 0.09, 0.068, 'plate', [0, 0, 0.16]],
    ['hips', null, 0, 0.855, 0.075, 0.045, 0.075, 0.018, 'plate', [-0.16, 0, 0]],
    ['hips', null, 0, 0.86, -0.075, 0.075, 0.08, 0.02, 'plateDark', [0.16, 0, 0]],
  ];
  const limbs = [
    ['hips', 'spine', 0.09, 0.09, 'under', 0.02, 0.74],
    ['spine', 'neck', 0.09, 0.05, 'under', 0.3, 0.74],
    ['neck', 'head', 0.036, 0.036, 'under', 0, 1],
  ];
  const tubes = [];
  const flat = [Math.PI / 2, 0, 0];
  const rings = [
    ['neck', 0, 1.372, 0.004, 0.058, 0.02, 'plateDark', flat], // the collar
    ['neck', 0, 1.392, 0.004, 0.049, 0.005, 'seam', flat],
    // The one thing it's kept of theirs: the belt.
    ['hips', 0, 0.945, 0, 0.099, 0.017, 'leather', flat],
  ];
  masses.push(['hips', null, 0, 0.945, 0.1, 0.026, 0.019, 0.008, 'buckle']);
  masses.push(['hips', 'hipR', -0.142, 0.8, -0.018, 0.022, 0.078, 0.034, 'leather', [0.1, 0, 0]]);
  masses.push(['hips', null, -0.148, 0.885, -0.034, 0.013, 0.034, 0.02, 'gunWood', [-0.45, 0, 0]]);
  for (const side of [-1, 1]) {
    const n = side < 0 ? 'R' : 'L';
    const J = Object.fromEntries(ELITE_JOINTS.map(([name, , x, y, z]) => [name, [x, y, z]]));
    const [ex, ey] = J[`elbow${n}`];
    const [wx, wy, wz] = J[`wrist${n}`];
    // Arms: the dark suit, and plate over it: three lames at the shoulder, the forearm's guard.
    limbs.push([`shoulder${n}`, `elbow${n}`, 0.042, 0.034, 'under', 0.1], [`elbow${n}`, `wrist${n}`, 0.033, 0.025, 'under', 0.1]);
    masses.push([`shoulder${n}`, 'chest', side * 0.205, 1.35, 0, 0.078, 0.044, 0.085, 'plate', [0, 0, -side * 0.32]]);
    masses.push([`shoulder${n}`, null, side * 0.222, 1.3, 0, 0.066, 0.036, 0.074, 'plateDark', [0, 0, -side * 0.42]]);
    masses.push([`shoulder${n}`, null, side * 0.232, 1.252, 0, 0.055, 0.036, 0.064, 'plate', [0, 0, -side * 0.46]]);
    rings.push([`shoulder${n}`, side * 0.224, 1.16, 0, 0.042, 0.005, 'seam', flat]);
    masses.push([`elbow${n}`, `shoulder${n}`, ex, ey, -0.018, 0.04, 0.046, 0.036, 'plateDark']);
    tubes.push([`elbow${n}`, ex + side * 0.004, ey - 0.045, 0.002, wx + side * 0.002, wy + 0.035, wz, 0.045, 0.034, 'plate', 1, 0.08]);
    // The hand: closed round what it holds.
    masses.push([`wrist${n}`, null, wx, wy - 0.045, wz + 0.004, 0.026, 0.042, 0.03, 'under']);
    for (const dz of [-0.012, 0.006, 0.024]) masses.push([`wrist${n}`, null, wx - side * 0.012, wy - 0.075, wz + dz, 0.022, 0.018, 0.009, 'under', null, true]);
    // Legs: thigh plate, knee, greave, a heavy boot.
    limbs.push([`hip${n}`, `knee${n}`, 0.062, 0.045, 'under', 0.1], [`knee${n}`, `ankle${n}`, 0.043, 0.032, 'under', 0.15]);
    masses.push([`hip${n}`, null, side * 0.099, 0.69, 0.014, 0.069, 0.12, 0.066, 'plate']);
    rings.push([`hip${n}`, side * 0.094, 0.555, 0.012, 0.05, 0.005, 'seam', flat]);
    masses.push([`knee${n}`, `hip${n}`, side * 0.095, 0.485, 0.05, 0.04, 0.05, 0.026, 'plateDark']);
    tubes.push([`knee${n}`, side * 0.095, 0.43, 0.012, side * 0.095, 0.12, -0.012, 0.055, 0.042, 'plate', 1, 0.14]);
    masses.push([`knee${n}`, null, side * 0.095, 0.29, 0.052, 0.012, 0.13, 0.012, 'plateDark']);
    masses.push([`ankle${n}`, null, side * 0.095, 0.045, 0.035, 0.05, 0.046, 0.115, 'plateDark']);
    masses.push([`ankle${n}`, null, side * 0.095, 0.085, -0.012, 0.048, 0.045, 0.055, 'plate']);
  }
  // The band on its left wrist.
  {
    const [, , x, y, z] = ELITE_JOINTS[11];
    rings.push(['elbowL', x, y + 0.03, z, 0.037, 0.011, 'band', flat]);
  }
  // The carbine in its right hand: a slab of a body, a lit coil, a short barrel, the stock back under its arm.
  {
    const [, , x, wy, z] = ELITE_JOINTS[8];
    const y = wy - 0.07;
    masses.push(['wristR', null, x, y + 0.03, z + 0.13, 0.021, 0.036, 0.17, 'gunMetal']);
    masses.push(['wristR', null, x, y + 0.02, z - 0.13, 0.017, 0.032, 0.12, 'plateDark', [-0.12, 0, 0]]);
    masses.push(['wristR', null, x, y + 0.072, z + 0.1, 0.008, 0.012, 0.1, 'plateDark']);
    masses.push(['wristR', null, x, y - 0.03, z + 0.2, 0.015, 0.04, 0.024, 'gunMetal', [0.2, 0, 0]]);
    tubes.push(['wristR', x, y + 0.036, z + 0.24, x, y + 0.036, z + MUZZLE, 0.02, 0.015, 'gunMetal']);
    for (const k of [0.34, 0.41, 0.48]) rings.push(['wristR', x, y + 0.036, z + k, 0.024, 0.006, 'seam']);
    rings.push(['wristR', x, y + 0.036, z + MUZZLE, 0.018, 0.007, 'plateDark']);
    masses.push(['wristR', null, x - 0.022, y + 0.034, z + 0.1, 0.004, 0.006, 0.09, 'seam']);
    masses.push(['wristR', null, x + 0.022, y + 0.034, z + 0.1, 0.004, 0.006, 0.09, 'seam']);
  }
  return {
    joints: ELITE_JOINTS,
    masses,
    limbs,
    tubes,
    rings,
    height: ec.height,
    colours: { skin: ec.colours.under, ...ec.colours },
    glow: { seam: 1, visor: 1.5, band: 1.3 },
    // Worn plate: scuffed paler at the edges, darker low down.
    paint(key, q, out) {
      if (key !== 'plate' && key !== 'plateDark') return;
      const m = Math.sin(q.x * 73 + q.y * 41) * Math.sin(q.y * 59 - q.z * 47);
      out.multiplyScalar(0.9 + 0.1 * m);
      if (m > 0.72) out.multiplyScalar(1.25);
      out.multiplyScalar(0.78 + 0.22 * Math.min(1, q.y / 1.1));
    },
  };
}

// ---- its poses (render/PosedFigure.js: + x swings a hanging limb back, a torso forward) ----------------------

const ease = (k) => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};

// Sculpted (tools/people/elite.py), its fist's round a real grip: worked out so both hands land on the carbine.
const LEVELLED = { chest: [0.06, -0.29, 0], shoulderR: [0.08, 1.0, -0.72], elbowR: [-1.97, 0, 0], wristR: [0.6, -0.9, -0.5], shoulderL: [-1.38, 0.22, -0.3], elbowL: [-0.1, 0, 0], wristL: [-0.01, 0.9, -0.1], head: [0.02, 0.26, 0.08] };
const PORTED = { shoulderR: [0.64, 0.53, -0.92], elbowR: [-1.9, 0, 0], wristR: [0.51, -0.47, 0.21], shoulderL: [-0.53, -0.05, -0.3], elbowL: [-0.66, 0, 0], wristL: [-0.05, 0.9, -0.39] };
const all = (h, pose) => Object.entries(pose).forEach(([bone, r]) => h.set(bone, ...r));

// The carbine to its shoulder, both hands on it. kick: 0..1.
function levelled(h, kick = 0) {
  if (h.sculpted) {
    all(h, LEVELLED);
    h.add('chest', -kick * 0.1);
    h.add('shoulderR', kick * 0.05);
    h.add('shoulderL', -kick * 0.05);
    return;
  }
  h.set('chest', 0.06 - kick * 0.1, -0.1, 0);
  h.set('shoulderR', -0.26 + kick * 0.06, 0.51, 0.14);
  h.set('elbowR', -2.05);
  h.set('wristR', 2.21 - kick * 0.16, -0.38, -0.04);
  h.set('shoulderL', -1.03 - kick * 0.05, -1.06, -0.17);
  h.set('elbowL', -0.99);
  h.set('head', 0.06, 0.08, 0.06);
}

// Held across it, low.
function ported(h) {
  if (h.sculpted) return all(h, PORTED);
  h.set('shoulderR', 0.36, 0.3, -0.15);
  h.set('elbowR', -1.58);
  h.set('wristR', 1.45, 0.45, 0.08);
  h.set('shoulderL', -0.67, -1.09, -0.36);
  h.set('elbowL', -0.62);
}

function crouched(h, k) {
  h.set('hipL', -1.55 * k, 0, 0.1 * k);
  h.set('kneeL', 1.75 * k);
  h.set('ankleL', -0.25 * k);
  h.set('hipR', -0.55 * k, 0, -0.12 * k);
  h.set('kneeR', 1.95 * k);
  h.set('ankleR', 0.5 * k);
  h.set('spine', 0.22 * k);
  h.set('chest', 0.12 * k);
  h.rise(-0.41 * k * h.k);
}

// m: { state, timer, walked, kick, wind (seconds of it), flash }.
export function elitePose(h, m, t) {
  pose(h, m, t);
  if (h.sculpted && LOOSE.has(m.state)) h.set('wristR', 0.08, 0, 0); // (one-handed: the carbine on along its arm)
}

const LOOSE = new Set(['drop', 'land', 'wind', 'flit', 'open', 'stagger', 'dying', 'fall', 'corpse']);

function pose(h, m, t) {
  const breath = Math.sin(t * 1.7);
  h.set('chest', 0.015 * breath);
  switch (m.state) {
    case 'drop': // coming down feet first, knees taking it up
      h.set('hipL', -0.7);
      h.set('kneeL', 0.9);
      h.set('hipR', -0.25);
      h.set('kneeR', 0.6);
      h.set('shoulderL', -0.5, 0, 0.9);
      h.set('elbowL', -0.5);
      h.set('shoulderR', -0.2, 0, -0.7);
      h.set('elbowR', -0.7);
      break;
    case 'land': // down on a knee and a fist
      crouched(h, 1);
      h.set('spine', 0.55);
      h.set('chest', 0.35);
      h.set('head', 0.35);
      h.set('shoulderL', -0.35, 0, 0.12);
      h.set('elbowL', -0.12);
      h.set('shoulderR', 0.55, 0, -0.5);
      h.set('elbowR', -0.5);
      h.set('wristR', 0.6);
      break;
    case 'rise': { // up, its head last
      const k = 1 - ease(m.timer / 0.7);
      crouched(h, k);
      h.set('spine', 0.22 * k);
      h.set('chest', 0.12 * k);
      h.set('head', 0.55 * (1 - ease((m.timer - 0.35) / 0.4)));
      ported(h);
      break;
    }
    case 'go': { // a low, even run
      const s = m.walked * 3.6;
      const sin = Math.sin(s);
      h.set('hipL', -sin * 0.75 - 0.2);
      h.set('hipR', sin * 0.75 - 0.2);
      h.set('kneeL', 0.25 + (0.5 + 0.5 * Math.sin(s - 1.2)) * 1.2);
      h.set('kneeR', 0.25 + (0.5 + 0.5 * Math.sin(s + Math.PI - 1.2)) * 1.2);
      h.set('spine', 0.26, sin * 0.06, 0);
      h.set('head', -0.2);
      ported(h);
      h.rise((-0.05 - Math.abs(Math.cos(s)) * 0.035) * h.k);
      break;
    }
    case 'crouch':
      crouched(h, 0.95);
      h.set('head', -0.25);
      ported(h);
      break;
    case 'aim':
    case 'burst':
      h.set('hipL', -0.28, 0, 0.06);
      h.set('kneeL', 0.3);
      h.set('hipR', 0.2, 0, -0.08);
      h.set('kneeR', 0.22);
      h.rise(-0.025 * h.k);
      levelled(h, m.kick ?? 0);
      break;
    case 'wind': { // down into it, further and further, one hand to the floor
      const k = ease(m.timer / (m.wind || 0.7));
      h.set('hipL', -1.35 * k - 0.1);
      h.set('kneeL', 1.35 * k);
      h.set('hipR', 0.55 * k);
      h.set('kneeR', 0.75 * k);
      h.set('ankleR', 0.4 * k);
      h.set('spine', 0.55 * k);
      h.set('chest', 0.3 * k);
      h.set('head', -0.7 * k);
      h.set('shoulderL', -0.5 * k, 0, 0.5 * k);
      h.set('elbowL', -0.35 * k);
      h.set('shoulderR', 1.05 * k, 0, -0.35 * k);
      h.set('elbowR', -0.5);
      h.set('wristR', 0.3);
      h.rise(-0.25 * k * h.k);
      break;
    }
    case 'flit':
      h.tip(0.5);
      h.set('hipL', -0.9);
      h.set('kneeL', 1.0);
      h.set('hipR', 0.7);
      h.set('kneeR', 0.5);
      h.set('spine', 0.35);
      h.set('head', -0.7);
      h.set('shoulderL', -1.5, 0, 0.3);
      h.set('elbowL', -0.9);
      h.set('shoulderR', 0.9, 0, -0.3);
      h.set('elbowR', -0.5);
      break;
    case 'open': { // skidding: low, a leg out, a hand on the deck; then getting its breath
      const up = ease((m.timer - 0.75) / 0.5);
      const k = 1 - up;
      h.set('hipL', -1.5 * k, 0, 0.7 * k);
      h.set('kneeL', 0.45 * k + 0.1);
      h.set('hipR', -1.0 * k, 0, -0.2 * k);
      h.set('kneeR', 1.9 * k + 0.1);
      h.set('ankleR', 0.2 * k);
      h.set('spine', 0.55 * k + 0.35 * up, -0.25 * k, 0);
      h.set('chest', 0.25 + 0.07 * breath);
      h.set('head', 0.15 - 0.4 * k + 0.35 * up);
      h.set('shoulderL', -0.6 * k - 0.15, 0, 0.5 * k + 0.12);
      h.set('elbowL', -0.25);
      h.set('shoulderR', 0.6 * k, 0, -0.7 * k - 0.1);
      h.set('elbowR', -0.4);
      h.set('wristR', 0.3);
      h.rise(-0.42 * k * h.k);
      break;
    }
    case 'stagger': { // rocked back, its arms thrown wide, then a step to stay up
      const k = Math.exp(-m.timer * 1.4);
      const w = Math.sin(m.timer * 9) * 0.12 * k;
      h.set('spine', -0.4 * k + 0.2 * (1 - k), w, w);
      h.set('chest', -0.3 * k);
      h.set('head', -0.45 * k + 0.35 * (1 - k), 0, w * 2);
      h.set('shoulderL', -0.2, 0, 1.15 * k + 0.1);
      h.set('elbowL', -0.7);
      h.set('shoulderR', -0.1, 0, -0.95 * k - 0.1);
      h.set('elbowR', -0.6);
      h.set('wristR', 0.6);
      h.set('hipL', -0.45 * k);
      h.set('kneeL', 0.7 * k + 0.15);
      h.set('hipR', 0.4 * k);
      h.set('kneeR', 0.35 * k + 0.15);
      h.rise(-0.05 * h.k);
      break;
    }
    case 'dying': { // on its feet: its chest pulled open toward him, its arms hanging, its head going down
      const k = ease(m.timer / 0.5);
      const sag = ease((m.timer - 0.9) / 0.9);
      h.set('spine', -0.2 * k + 0.3 * sag);
      h.set('chest', -0.26 * k + 0.4 * sag);
      h.set('head', -0.5 * k + 1.1 * sag, 0, 0.12 * sag);
      h.set('shoulderL', 0.3 * k - 0.35 * sag, 0, 0.5 * k - 0.35 * sag);
      h.set('elbowL', -0.3);
      h.set('shoulderR', 0.3 * k - 0.35 * sag, 0, -0.5 * k + 0.35 * sag);
      h.set('elbowR', -0.25);
      h.set('wristR', 0.7 + 0.5 * sag);
      h.set('kneeL', 0.12 + 0.2 * sag);
      h.set('hipL', -0.1 - 0.12 * sag);
      h.set('kneeR', 0.12 + 0.3 * sag);
      h.set('hipR', -0.05 - 0.15 * sag);
      h.rise(-0.03 * sag * h.k);
      break;
    }
    case 'fall':
    case 'corpse': { // its knees, then its face
      const x = m.state === 'corpse' ? 9 : m.timer;
      const a = ease(x / 0.5);
      const b = ease((x - 0.42) / 0.5);
      h.set('hipL', -0.35 * a * (1 - b));
      h.set('kneeL', 1.75 * a - 1.55 * b);
      h.set('hipR', -0.25 * a * (1 - b));
      h.set('kneeR', 1.7 * a - 1.4 * b);
      h.set('ankleL', 0.8 * b);
      h.set('ankleR', 0.7 * b);
      h.set('spine', 0.25 * (1 - b));
      h.set('chest', 0.35 * (1 - b) + 0.05);
      h.set('head', 0.6 * (1 - b) - 0.1 * b, 0.7 * b, 0);
      h.set('shoulderL', -0.2 - 1.9 * b, 0, 0.35 * b);
      h.set('elbowL', -0.3 - 0.5 * b);
      h.set('shoulderR', -0.1 + 0.1 * b, 0, -0.5 * b);
      h.set('elbowR', -0.2);
      h.tip((Math.PI / 2 - 0.02) * b);
      h.rise(-0.42 * a * (1 - b) * h.k + 0.0 * b);
      break;
    }
    default:
      ported(h);
      h.set('head', 0, Math.sin(t * 0.5) * 0.12, 0);
  }
}
