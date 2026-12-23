// The grey alien (Session 13; DESIGN.md "Aliens", "Crashed plane"): the
// crashed plane's lone survivor, and the body every Martian is built on
// (the ship's cowboy kit is added to it later). Built with the figure kit,
// on its own skeleton: about 1.4 m, a huge swept-back cranium on a stalk
// of a neck, a narrow chest, long spindly limbs (the arms reach its
// knees), big black almond eyes with a wet glint, two nose slits, a slit of
// a mouth, three long fingers and a thumb. Smooth grey with a blue-green
// cast, darker down its back. It carries an Earth pump shotgun (the first,
// quiet hint of the cowboy drift: Aaron, Session 13).
//
// The cowboy drift (DESIGN.md "Aliens"; Aaron, Session 13: see the full
// gear now): KIT_STAGES, from the plain grey with its shotgun, through a hat
// and bandana and a gun belt, to the full saloon gunslinger (vest, boots
// and spurs, two holsters). The ship dresses each by how deep it stands.
//
// Built at 1.7 m like every figure-kit spec and scaled to config height.
// Model space: faces +z, feet at y = 0, its right hand on -x.

// The skeleton: [name, parent, x, y, z] (the rest pose: arms hanging).
export const ALIEN_JOINTS = [
  ['root', null, 0, 0, 0],
  ['hips', 'root', 0, 0.9, 0],
  ['spine', 'hips', 0, 1.08, 0],
  ['chest', 'spine', 0, 1.26, 0],
  ['neck', 'chest', 0, 1.36, 0.01],
  ['head', 'neck', 0, 1.44, 0.02],
  ['shoulderR', 'chest', -0.14, 1.32, 0],
  ['elbowR', 'shoulderR', -0.18, 0.98, 0.02],
  ['wristR', 'elbowR', -0.2, 0.64, 0.04],
  ['shoulderL', 'chest', 0.14, 1.32, 0],
  ['elbowL', 'shoulderL', 0.18, 0.98, 0.02],
  ['wristL', 'elbowL', 0.2, 0.64, 0.04],
  ['hipR', 'hips', -0.075, 0.88, 0],
  ['kneeR', 'hipR', -0.08, 0.48, 0.02],
  ['ankleR', 'kneeR', -0.08, 0.07, -0.02],
  ['hipL', 'hips', 0.075, 0.88, 0],
  ['kneeL', 'hipL', 0.08, 0.48, 0.02],
  ['ankleL', 'kneeL', 0.08, 0.07, -0.02],
];

// A hand's fingers: three long ones and a thumb, from its wrist (x mirrored by side).
function hand(side, bone, wx, wy, wz) {
  const tubes = [];
  const masses = [[bone, null, wx, wy - 0.03, wz, 0.022, 0.035, 0.014, 'skin']];
  for (const [dx, len, dz] of [
    [-0.018, 0.16, 0.006],
    [0, 0.18, 0.01],
    [0.018, 0.15, 0.006],
  ]) {
    const x = wx + side * dx;
    tubes.push([bone, x, wy - 0.05, wz, x + side * dx * 0.6, wy - 0.05 - len, wz + dz, 0.008, 0.005, 'skin']);
    masses.push([bone, null, x + side * dx * 0.6, wy - 0.05 - len, wz + dz, 0.009, 0.011, 0.009, 'skin']); // the fingertip's pad
    masses.push([bone, null, x + side * dx * 0.3, wy - 0.05 - len * 0.5, wz + dz * 0.5, 0.0095, 0.012, 0.0095, 'skin']); // a knuckle
  }
  // The thumb, toward the front.
  tubes.push([bone, wx - side * 0.012, wy - 0.035, wz + 0.012, wx - side * 0.03, wy - 0.12, wz + 0.05, 0.008, 0.005, 'skin']);
  return { tubes, masses };
}

// The cowboy drift's stages, each adding to the last.
export const KIT_STAGES = [
  // Session 32 (Aaron: "he's holding the shotgun, so we need him to be holding the pistol"): at the plane it's
  // the pilot's own sidearm, which is what it drops.
  { id: 'plain', name: "Plain, with the pilot's pistol (the crashed plane)", pistol: true },
  { id: 'hat', name: 'Hat and bandana', shotgun: true, hat: true, bandana: true },
  // Session 25 (Aaron: "a bit weird to wear a belt without pants; just make sure they're not skin tight"): trousers from the belt on.
  { id: 'belt', name: 'Gun belt, holster and trousers', shotgun: true, hat: true, bandana: true, belt: true, holsters: 1, trousers: true },
  { id: 'gunslinger', name: 'Full saloon gunslinger', shotgun: true, hat: true, bandana: true, belt: true, holsters: 2, vest: true, boots: true, trousers: true },
  // Nov 26 (the mothership's workshop, Aaron's concept art): the mechanics, unarmed, in a work vest, a wrench in hand.
  { id: 'mechanic', name: 'Mechanic (the mothership)', harness: true, wrench: true },
  // Nov 26 (the concept art's crew at their consoles): a purple suit, the pilot's kind of pistol.
  { id: 'crew', name: 'Crew suit (the mothership)', pistol: true, suit: true },
  // Dec 23 (his pick): Sheriff, at the Car Armory: the gunslinger, in a white hat and a tin star (render/greyBody.js; this old model has neither).
  { id: 'sheriff', name: 'Sheriff (white hat, tin star)', shotgun: true, hat: true, bandana: true, belt: true, holsters: 2, vest: true, boots: true, trousers: true },
];

// The figure-kit spec. alien: config.aliens.grey; kit: one of KIT_STAGES.
export function alienSpec(alien, kit = KIT_STAGES[0]) {
  const armed = kit.shotgun;
  const masses = [
    // The body: one thin, smooth form (the trunk below carries it; these
    // only shape it: hips, a narrow ribcage, small shoulders).
    // Nov 25 (the concept art): knobbly knees and elbows on its thin limbs.
    ['kneeR', null, -0.08, 0.48, 0.035, 0.034, 0.036, 0.032, 'skin'],
    ['kneeL', null, 0.08, 0.48, 0.035, 0.034, 0.036, 0.032, 'skin'],
    ['hips', null, 0, 0.9, 0, 0.088, 0.07, 0.064, 'skin'],
    ['chest', 'spine', 0, 1.21, 0.004, 0.092, 0.11, 0.066, 'skin'],
    // Small shoulders, bridged to the neck by a collarbone's slope (Aaron:
    // the arms read as floating off the chest).
    ['chest', 'shoulderR', -0.128, 1.312, 0, 0.034, 0.03, 0.032, 'skin'],
    ['chest', 'shoulderL', 0.128, 1.312, 0, 0.034, 0.03, 0.032, 'skin'],
    ['chest', null, -0.07, 1.315, -0.004, 0.072, 0.024, 0.04, 'skin', [0, 0, 0.3]],
    ['chest', null, 0.07, 1.315, -0.004, 0.072, 0.024, 0.04, 'skin', [0, 0, -0.3]],
    // The head: a huge cranium swept back, the face narrowing to a small chin.
    ['head', null, 0, 1.6, -0.03, 0.155, 0.15, 0.18, 'skin'],
    ['head', null, 0, 1.52, 0.06, 0.1, 0.1, 0.1, 'skin'],
    ['head', null, 0, 1.445, 0.1, 0.04, 0.04, 0.04, 'skin'],
    // Eyes: big black almonds slanting up and out, a wet glint in each.
    ['head', null, -0.058, 1.535, 0.14, 0.052, 0.026, 0.024, 'eyes', [0, -0.35, -0.42]],
    ['head', null, 0.058, 1.535, 0.14, 0.052, 0.026, 0.024, 'eyes', [0, 0.35, 0.42]],
    ['head', null, -0.07, 1.548, 0.161, 0.008, 0.006, 0.004, 'shine'],
    ['head', null, 0.046, 1.548, 0.163, 0.008, 0.006, 0.004, 'shine'],
    // Two nose slits and a lipless mouth.
    ['head', null, -0.009, 1.477, 0.134, 0.003, 0.008, 0.004, 'slit'],
    ['head', null, 0.009, 1.477, 0.134, 0.003, 0.008, 0.004, 'slit'],
    ['head', null, 0, 1.45, 0.134, 0.022, 0.003, 0.006, 'slit'],
    // Feet: long, thin.
    ['ankleR', null, -0.08, 0.03, 0.05, 0.035, 0.028, 0.085, 'skin'],
    ['ankleL', null, 0.08, 0.03, 0.05, 0.035, 0.028, 0.085, 'skin'],
  ];
  const limbs = [
    // A thin trunk, so the shapes on it blend.
    ['hips', 'spine', 0.085, 0.072, 'skin', 0.05, 0.78],
    ['spine', 'neck', 0.072, 0.045, 'skin', 0.3, 0.78],
    ['neck', 'head', 0.027, 0.03, 'skin', 0, 1],
    // Spindly limbs, knobbly at the joints.
    ['shoulderR', 'elbowR', 0.027, 0.02, 'skin', 0.1],
    ['elbowR', 'wristR', 0.022, 0.016, 'skin', 0.1],
    ['shoulderL', 'elbowL', 0.027, 0.02, 'skin', 0.1],
    ['elbowL', 'wristL', 0.022, 0.016, 'skin', 0.1],
    ['hipR', 'kneeR', 0.04, 0.028, 'skin', 0.15],
    ['kneeR', 'ankleR', 0.03, 0.02, 'skin', 0.2],
    ['hipL', 'kneeL', 0.04, 0.028, 'skin', 0.15],
    ['kneeL', 'ankleL', 0.03, 0.02, 'skin', 0.2],
  ];
  const tubes = [];
  for (const [side, bone, w] of [
    [-1, 'wristR', ALIEN_JOINTS[8]],
    [1, 'wristL', ALIEN_JOINTS[11]],
  ]) {
    const h = hand(side, bone, w[2], w[3], w[4]);
    masses.push(...h.masses);
    tubes.push(...h.tubes);
  }
  if (armed) {
    // The shotgun in its right hand, held low, the barrel pointing ahead
    // (the poses raise it to aim). Barrel, magazine tube, pump, stock.
    const [, , x, y, z] = ALIEN_JOINTS[8];
    const gy = y - 0.09;
    tubes.push(['wristR', x, gy + 0.02, z - 0.05, x, gy + 0.03, z + 0.62, 0.012, 0.012, 'gunMetal']);
    tubes.push(['wristR', x, gy, z, x, gy + 0.008, z + 0.5, 0.011, 0.011, 'gunMetal']);
    masses.push(['wristR', null, x, gy + 0.004, z + 0.3, 0.02, 0.022, 0.06, 'gunWood']); // the pump
    masses.push(['wristR', null, x, gy + 0.012, z - 0.04, 0.022, 0.035, 0.06, 'gunMetal']); // the receiver
    masses.push(['wristR', null, x, gy - 0.012, z - 0.16, 0.017, 0.032, 0.11, 'gunWood', [0.2, 0, 0]]); // the stock
  }
  if (kit.pistol) {
    // The pilot's pistol in its right hand, too big for it: slide, barrel, grip, trigger guard.
    const [, , x, y, z] = ALIEN_JOINTS[8];
    const gy = y - 0.075;
    masses.push(['wristR', null, x, gy + 0.03, z + 0.08, 0.014, 0.02, 0.085, 'gunMetal']); // the slide
    tubes.push(['wristR', x, gy + 0.03, z + 0.12, x, gy + 0.03, z + 0.2, 0.008, 0.008, 'gunMetal']); // the barrel's end
    masses.push(['wristR', null, x, gy - 0.015, z + 0.02, 0.013, 0.04, 0.022, 'gunWood', [0.3, 0, 0]]); // the grip
    masses.push(['wristR', null, x, gy + 0.005, z + 0.07, 0.006, 0.012, 0.022, 'gunMetal']); // the guard
  }
  const rings = [];
  const flat = [Math.PI / 2, 0, 0]; // a ring lying level
  if (kit.hat) {
    // A cowboy hat perched on the huge cranium, tipped back: far too small for it.
    masses.push(['head', null, 0, 1.745, -0.01, 0.15, 0.01, 0.16, 'hat', [-0.22, 0, 0]]); // the brim
    masses.push(['head', null, 0, 1.79, -0.02, 0.075, 0.05, 0.085, 'hat', [-0.22, 0, 0]]); // the crown
    masses.push(['head', null, 0, 1.83, -0.03, 0.03, 0.012, 0.06, 'hatBand', [-0.22, 0, 0]]); // the crease
    rings.push(['head', 0, 1.765, -0.015, 0.076, 0.009, 'hatBand', [Math.PI / 2 - 0.22, 0, 0]]);
  }
  if (kit.bandana) {
    // A red bandana knotted at the neck, its point hanging down the chest.
    rings.push(['neck', 0, 1.37, 0.012, 0.038, 0.016, 'bandana', flat]);
    masses.push(['chest', null, 0, 1.325, 0.05, 0.045, 0.045, 0.012, 'bandana', [0.25, 0, Math.PI / 4]]);
  }
  if (kit.trousers) {
    // Session 25: loose trousers, standing well off its spindly legs (wide straight tubes), the seat
    // round its narrow hips, cuffs above the ankle (the gunslinger's boots go over them).
    masses.push(['hips', null, 0, 0.88, -0.004, 0.105, 0.085, 0.082, 'trousers']);
    for (const side of [-1, 1]) {
      const n = side < 0 ? 'R' : 'L';
      limbs.push([`hip${n}`, `knee${n}`, 0.062, 0.058, 'trousers', 0.05]);
      tubes.push([`knee${n}`, side * 0.08, 0.48, 0.02, side * 0.08, 0.11, -0.015, 0.058, 0.056, 'trousers', 1, 0.02]);
    }
  }
  if (kit.belt) {
    // A gun belt with a buckle, a holstered revolver on each hip it wears one.
    rings.push(['hips', 0, 0.905, 0, 0.082, 0.016, 'leather', flat]);
    masses.push(['hips', null, 0, 0.905, 0.082, 0.022, 0.016, 0.007, 'buckle']);
    for (const side of kit.holsters === 2 ? [-1, 1] : [-1]) {
      masses.push(['hips', null, side * 0.1, 0.83, 0, 0.022, 0.065, 0.032, 'leather']);
      masses.push(['hips', null, side * 0.1, 0.9, -0.012, 0.012, 0.03, 0.018, 'gunWood', [-0.4, 0, 0]]); // the revolver's grip
    }
  }
  if (kit.vest) {
    // A leather vest worn loose (Aaron: not skin-tight): a shell hanging
    // straight from a yoke over the shoulders, standing off the body, open
    // in a V down the front (painted), the shoulders bare through its armholes.
    tubes.push(['spine', 0, 0.96, 0.004, 0, 1.24, 0.004, 0.108, 0.104, 'vest', 0.8, 0.05]);
    masses.push(['chest', 'spine', 0, 1.235, 0.004, 0.106, 0.1, 0.082, 'vest']);
  }
  if (kit.suit) {
    // A close-fitting suit (the concept art's crew): legs, a body standing a little off the ribs, sleeves to the elbow.
    masses.push(['hips', null, 0, 0.89, -0.004, 0.095, 0.078, 0.074, 'suit']);
    tubes.push(['spine', 0, 0.94, 0.004, 0, 1.25, 0.004, 0.098, 0.096, 'suit', 0.8, 0.04]);
    masses.push(['chest', 'spine', 0, 1.23, 0.004, 0.098, 0.105, 0.074, 'suit']);
    for (const side of [-1, 1]) {
      const n = side < 0 ? 'R' : 'L';
      limbs.push([`hip${n}`, `knee${n}`, 0.05, 0.042, 'suit', 0.05]);
      limbs.push([`knee${n}`, `ankle${n}`, 0.038, 0.03, 'suit', 0.1]);
      limbs.push([`shoulder${n}`, `elbow${n}`, 0.036, 0.03, 'suit', 0.05]);
    }
    rings.push(['neck', 0, 1.36, 0.004, 0.034, 0.012, 'suitTrim', flat]);
    rings.push(['hips', 0, 0.905, 0, 0.08, 0.01, 'suitTrim', flat]);
  }
  if (kit.harness) {
    // A mechanic's work vest (the concept art's workshop): dark, padded, a glowing trim.
    tubes.push(['spine', 0, 0.98, 0.004, 0, 1.25, 0.004, 0.104, 0.1, 'harness', 0.8, 0.05]);
    masses.push(['chest', 'spine', 0, 1.23, 0.004, 0.1, 0.1, 0.08, 'harness']);
    rings.push(['spine', 0, 1.0, 0.004, 0.1, 0.01, 'suitTrim', flat]);
    masses.push(['chest', null, -0.05, 1.18, 0.085, 0.03, 0.04, 0.01, 'suitTrim']);
  }
  if (kit.wrench) {
    // A long wrench in its right hand.
    const [, , x, y, z] = ALIEN_JOINTS[8];
    const gy = y - 0.08;
    tubes.push(['wristR', x, gy + 0.02, z - 0.04, x, gy + 0.02, z + 0.3, 0.01, 0.01, 'gunMetal']);
    masses.push(['wristR', null, x, gy + 0.02, z + 0.32, 0.03, 0.012, 0.03, 'gunMetal']);
  }
  if (kit.boots) {
    // Cowboy boots, too big for its spindly legs: wide shafts to mid-shin,
    // a boot round each foot with a heel, spurs.
    for (const side of [-1, 1]) {
      const knee = side < 0 ? 'kneeR' : 'kneeL';
      const ankle = side < 0 ? 'ankleR' : 'ankleL';
      tubes.push([knee, side * 0.08, 0.06, -0.01, side * 0.08, 0.3, 0.012, 0.045, 0.048, 'boots', 1, 0.05]);
      masses.push([ankle, null, side * 0.08, 0.035, 0.045, 0.044, 0.036, 0.1, 'boots']);
      masses.push([ankle, null, side * 0.08, 0.018, -0.035, 0.03, 0.02, 0.028, 'boots']); // the heel
      rings.push([ankle, side * 0.08, 0.045, -0.06, 0.02, 0.004, 'spur', [0, Math.PI / 2, 0]]);
    }
  }
  return {
    joints: ALIEN_JOINTS,
    masses,
    limbs,
    tubes,
    rings,
    height: alien.height,
    width: 1,
    head: 1,
    colours: alien.colours,
    // Darker down its back; faintly mottled. The vest's opening down the
    // front: its skin showing.
    paint(key, q, out, c) {
      if (key === 'vest' && q.z > 0.03 && Math.abs(q.x) < 0.02 + Math.max(0, q.y - 1.08) * 0.36) out.copy(c.skin).multiplyScalar(0.85); // the lapels open to a V, hanging just apart below
      if (key !== 'skin') return;
      if (q.z < -0.02) out.lerp(c.back, Math.min(1, (-0.02 - q.z) * 8));
      // Nov 25 (Aaron's concept art): its ribcage showing through the skin of its narrow chest, and the hollow under it.
      if (q.z > 0.03 && q.y > 1.11 && q.y < 1.3 && Math.abs(q.x) < 0.085) {
        const rib = Math.abs(q.x) > 0.012 && ((q.y - 1.11) * 34 + Math.abs(q.x) * 6) % 1 < 0.32;
        if (rib) out.multiplyScalar(0.78);
      }
      if (q.z > 0.02 && q.y > 0.98 && q.y < 1.08 && Math.abs(q.x) < 0.05) out.multiplyScalar(0.88);
      const m = Math.sin(q.x * 61 + q.y * 37) * Math.sin(q.y * 53 - q.z * 41);
      out.multiplyScalar(0.93 + 0.07 * m);
    },
  };
}
