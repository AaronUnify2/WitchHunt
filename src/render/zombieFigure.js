// One of the dead, drawn (Dec 22: the redraw, after Aaron's concept art: docs/concept-art/zombie-1, zombie-2-police,
// zombie-3-police, zombies-crowd). A body of rounded shapes on the joints zombiePoses.js gives (figurePainter.js draws
// them), dressed in what its look says: a creased shirt torn at the hem and over the ribs, trousers bunched on worn
// boots, a gaunt head hung forward with its eyes deep in their sockets, hands like claws. The kit (the deputy's star and
// belt, the army's webbing and helmet, the Men in Black's suit, caps, bandages) is fitted to the same body, and each
// hairstyle has its own build, so a crowd isn't one person over and over. The Screamer has her own (drawScreamer).

import { FIXED, SHIRT, TROUSERS, HAIR, SKIN, FOREARM, cross, norm } from './figurePainter.js';
import { bow, fallen, headAxes, skeleton, zombiePose } from './zombiePoses.js';
import { ZOMBIE_FRAMES } from '../ai/Zombie.js';

// Body lengths, in atlas texels (about 66 to the metre). shoulder and hip: half the distance between the joints.
// chest, waist, hips, depth: how the torso's outline's scaled; belly: how far it hangs forward.
const BASE = { torso: 36, shoulder: 11.6, hip: 5.4, thigh: 28.5, shin: 27, upperArm: 19.5, foreArm: 17.5, neck: 8.2, limb: 1, chest: 1, waist: 1, hips: 1, depth: 1, belly: 0, head: 1 };

// By hairstyle (the citizens) or variant: its build, how it carries its arms, and its clothes. open: an open collar
// showing the throat; placket: buttons down the front; tee: neither.
const BUILDS = {
  short: { arms: 'left', placket: true },
  long: { arms: 'hang', shoulder: 10.6, chest: 0.9, waist: 0.88, limb: 0.9, tee: true },
  balding: { arms: 'both', waist: 1.12, belly: 3.2, depth: 1.08, limb: 1.05, open: true, placket: true },
  ponytail: { arms: 'left', shoulder: 9.8, chest: 0.86, waist: 0.8, hips: 1.02, limb: 0.86, tee: true },
  trucker: { arms: 'left', shoulder: 12.4, chest: 1.08, waist: 1.06, belly: 1.4, limb: 1.1, open: true, placket: true },
  bandaged: { arms: 'hang', chest: 0.96, tee: true },
  police: { arms: 'hang', shoulder: 12, chest: 1.02, collar: true, placket: true },
  army: { arms: 'left', shoulder: 12.2, chest: 1.05, limb: 1.06, collar: true, placket: true, tucked: true },
  mib: { arms: 'both', chest: 0.98, collar: true },
  riot: { arms: 'brace', shoulder: 13, chest: 1.14, waist: 1.1, depth: 1.1, limb: 1.14, collar: true, tucked: true }, // Dec 22: padded out in its armour
  thrower: { arms: 'cast', shoulder: 9.6, hip: 4.6, chest: 0.8, waist: 0.74, hips: 0.9, limb: 0.74, depth: 0.86, tee: true },
  earl: { arms: 'hang', waist: 1.1, belly: 3, limb: 1.02, open: true, collar: true, placket: true },
};

// The torso's outline from below the hem (v -0.4) to the neck: [v, half width, half depth].
const TORSO = [
  [-0.4, 14.2, 11.6],
  [-0.2, 13.6, 10.8],
  [0, 11.6, 8.9],
  [0.22, 10.5, 7.7],
  [0.45, 11.6, 8.4],
  [0.65, 12.9, 8.9],
  [0.76, 13.2, 8.6],
  [0.85, 11.8, 7.6],
  [0.93, 8.6, 6.4],
  [1, 6, 5.4],
  [1.06, 5, 4.8],
];
const SPAN = 1.46; // from v -0.4 to 1.06
const STEPS = 72;

// ---- noise --------------------------------------------------------------------------------------------------

const LATTICE = (() => {
  const t = new Float32Array(4096);
  let h = 20031;
  for (let i = 0; i < t.length; i++) {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
    h ^= h >>> 12;
    t[i] = (h >>> 0) / 4294967296;
  }
  return t;
})();

// Smooth noise, 0..1.
function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let fx = x - xi;
  let fy = y - yi;
  fx *= fx * (3 - 2 * fx);
  fy *= fy * (3 - 2 * fy);
  const a = LATTICE[(xi & 63) + (yi & 63) * 64];
  const b = LATTICE[((xi + 1) & 63) + (yi & 63) * 64];
  const c = LATTICE[(xi & 63) + ((yi + 1) & 63) * 64];
  const d = LATTICE[((xi + 1) & 63) + ((yi + 1) & 63) * 64];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// A crease: a thin dark valley beside a lit ridge, along the noise's contours (-1..1).
function crease(x, y) {
  const n = noise(x, y) - 0.5;
  return n < 0 ? Math.max(-1, n * 5) : Math.min(1, n * 3);
}

// ---- materials ----------------------------------------------------------------------------------------------

const rgbOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

function fixed(s, c, tone = 1) {
  s.part = FIXED;
  s.r = c[0];
  s.g = c[1];
  s.b = c[2];
  s.tone = tone;
}

// The materials one block wears. seed moves the creases and the holes, so no two blocks are torn alike.
function materials(t, kit, b, seed) {
  const blood = rgbOf(t.blood);
  const flesh = rgbOf(t.flesh);
  const boot = rgbOf(t.boots);
  const sole = rgbOf(t.soles);
  const belt = kit.belt !== undefined ? rgbOf(kit.belt) : null;
  const badge = kit.badge !== undefined ? rgbOf(kit.badge).map((x) => x * 0.72) : null; // (tarnished: the torch blooms on anything brighter)
  const band = rgbOf(t.bandage);
  const webbing = kit.webbing !== undefined ? rgbOf(kit.webbing) : null;
  const jacket = kit.jacket !== undefined ? rgbOf(kit.jacket) : null;
  const tie = kit.tie !== undefined ? rgbOf(kit.tie) : null;
  const plate = kit.plate !== undefined ? rgbOf(kit.plate) : null;
  const wraps = kit.hair === 'bandaged';
  const half = 12 * b.chest; // the chest's half width, to turn u into texels
  const M = {};

  // Skin: mottled, darker in the hollows.
  const skin = (s, grime = 0.24) => {
    s.part = SKIN;
    s.tone *= 0.98 + (noise(s.x * 0.45 + seed, s.y * 0.45) - 0.5) * grime;
  };
  // Strips of dirty bandage wound round a limb (v along it, turns of them).
  const wrap = (s, turns) => {
    const k = s.v * turns + s.u * 0.32 + noise(s.v * 9 + seed, 3) * 0.5;
    const f = k - Math.floor(k);
    fixed(s, band, f < 0.2 ? 0.5 : 0.82 + noise(s.x * 0.6, s.y * 0.6) * 0.3);
  };

  // Tears in the shirt, wherever the seed puts them: [across it (-1..1, + its left), v, size, 1 in front, -1 behind].
  const holes = [
    [0.2 + noise(seed, 1.5) * 0.6, 0.18 + noise(seed, 2.5) * 0.3, 0.17, 1],
    [-0.35 - noise(seed, 5.5) * 0.5, 0.4 + noise(seed, 7.5) * 0.35, 0.12, 1],
    [noise(seed, 9.5) * 1.6 - 0.8, 0.25 + noise(seed, 3.5) * 0.5, 0.18, -1],
  ];
  M.shirt = (s) => {
    s.part = SHIRT;
    const across = s.u * half;
    const q = s.u * 1.7 + (s.w < 0 ? 9 : 0) + seed; // (the change from front to back's down its sides)
    // Creases hanging from the shoulders, pulled across the ribs, bunched where it's belted or tucked.
    let k = 0.98 + crease(q + s.v * 2.6 * Math.sign(s.u + 0.15), s.v * 4.6 + seed) * 0.19;
    if (s.v < 0.34) k += crease(q * 0.8, s.v * 17) * 0.13;
    k -= 0.26 * Math.max(0, noise(q, s.v * 3.4 + 9) - 0.35); // dirt
    if (s.v < -0.12) k *= 0.86;
    const front = s.w > 0;
    if (webbing) {
      // Two straps down from the shoulders to a belt.
      const strap = Math.abs(across) - (3.6 + s.v * 3);
      if (s.v > 0.1 && strap > -1.3 && strap < 1.3) return fixed(s, webbing, strap < 0.4 ? 0.95 : 0.55);
    }
    if (front && !jacket) {
      if (b.open && s.v > 0.72 && Math.abs(across) < (s.v - 0.72) * 17) {
        skin(s);
        s.tone *= 0.82;
        return undefined;
      }
      if (b.placket && s.v < 0.86) {
        if (across > 0.3 && across < 1.4) k *= 0.66; // the shirt front's edge
        else if (across > -1 && across <= 0.3) k *= 1.08;
      }
      if (kit.pockets && s.v > 0.5 && s.v < 0.7) {
        const px = Math.abs(across) - 6;
        if (Math.abs(px) < 3.1) {
          if (s.v > 0.655) k *= 0.6; // the flap's shadow
          else if (s.v < 0.525 || Math.abs(px) > 2.3) k *= 0.74;
        }
      }
      if (s.v > 0.62 && Math.abs(across + 1) < 5 * noise(s.v * 9, seed) + 1.5) k *= 0.8; // what's run down from its mouth
    }
    if (!jacket) {
      for (const h of holes) {
        if (s.w * h[3] < 0) continue;
        // (long slashes, on a slant)
        const du = (s.u - h[0]) * 0.52 + (s.v - h[1]) * 0.5;
        const dv = (s.v - h[1]) * 0.85 - (s.u - h[0]) * 0.12;
        if (du * du + dv * dv > 0.06) continue;
        const d = Math.sqrt(du * du + dv * dv) + (noise(s.x * 0.8, s.y * 0.8) - 0.5) * 0.13;
        if (d < h[2] * 0.6) {
          if (d < h[2] * 0.42 && noise(s.x * 0.7 + seed, s.y * 0.7) > 0.52) return fixed(s, flesh, 1.1);
          skin(s, 0.4);
          s.tone *= 0.72;
          return undefined;
        }
        if (d < h[2] * 0.86) k *= 0.5; // the torn edge's shade
      }
    }
    if (wraps) {
      // A strip across the chest and one round the ribs.
      const d = s.v - 0.62 - across * 0.026;
      const e = s.v - 0.3 + across * 0.008;
      if (Math.abs(d) < 0.075 || Math.abs(e) < 0.055) {
        const edge = Math.abs(d) < 0.075 ? Math.abs(d) > 0.05 : Math.abs(e) > 0.032;
        return fixed(s, band, edge ? 0.5 : 0.85 + noise(s.x * 0.6, s.y * 0.6) * 0.25);
      }
    }
    s.tone = k;
    return undefined;
  };
  // Torn into points at the hem (cut away: true).
  M.hem = (u, v, w) => {
    if (v > 0.9) return w > 0 && v > 0.955 + u * u * 0.12; // the neck of it, scooped at the front
    if (kit.belt !== undefined) return v < 0.03; // tucked in
    if (v > (b.tucked || jacket ? -0.08 : -0.12)) return false;
    if (b.tucked) return true;
    const q = u * 2.6 + (w < 0 ? 9 : 0) + seed;
    return v < -0.2 - noise(q, seed * 1.7) * 0.16 + (noise(q * 2.7, 4) - 0.5) * 0.07;
  };

  M.sleeve = (s) => {
    s.part = SHIRT;
    s.tone = 0.96 + crease(s.u * 1.2 + s.v * 2 + seed, s.v * 6.5 + seed) * 0.2;
    if (s.v > 0.9) s.tone *= 0.7; // the cuff of a short one, or the elbow's fold
  };
  M.forearm = (s) => {
    if (wraps) return wrap(s, 4.2);
    s.part = FOREARM;
    s.tone = 0.96 + crease(s.u * 1.4 + 3 + seed, s.v * 6) * 0.09 + (noise(s.x * 0.5, s.y * 0.5) - 0.5) * 0.12;
    // Torn through at the elbow, whatever it's wearing.
    if (s.v < 0.34 && s.w < 0.2 && noise(s.u * 2 + seed, s.v * 7 + 2) > 0.52) {
      s.part = SKIN;
      s.tone *= 0.66;
    }
    if (s.v > 0.9) s.tone *= 0.72;
    return undefined;
  };
  M.hand = (s) => {
    if (wraps && s.v < 0.55 && s.v > -0.6) return wrap(s, 2);
    skin(s, 0.16);
    s.tone *= 1.02;
    return undefined;
  };
  M.finger = (s) => {
    skin(s, 0.1);
    if (s.v > 0.75) s.tone *= 0.62; // black nails
  };

  M.trousers = (s) => {
    s.part = TROUSERS;
    s.tone = 0.97 + crease(s.u * 1.6 + s.v * 1.5 + seed, s.v * 3.6 + seed) * 0.19;
  };
  // The thigh and the shin: worn at the knee (the left one's out), stacked on the boot, filthy at the hem.
  M.thigh = (s) => {
    M.trousers(s);
    if (s.v > 0.82) s.tone *= 0.9;
  };
  const shin = (left) => (s) => {
    M.trousers(s);
    if (s.v > 0.62) s.tone += Math.sin(s.v * 46 + s.u * 2) * 0.1;
    if (s.w < -0.3 && s.v < 0.25) s.tone *= 0.82; // behind the knee
    s.tone *= 1 - 0.34 * Math.max(0, s.v - 0.3) - 0.2 * Math.max(0, noise(s.u * 2 + seed, s.v * 5) - 0.55); // mud
    if (left && !kit.belt && !jacket && s.w > 0.2 && s.v < 0.26) {
      const d = Math.hypot(s.u * 0.8, (s.v - 0.08) * 4.2) + (noise(s.x * 0.8, s.y * 0.8) - 0.5) * 0.5;
      if (d < 0.5) {
        skin(s, 0.4);
        s.tone = d < 0.16 ? 0.5 : 0.74;
      } else if (d < 0.75) s.tone *= 0.55;
    }
  };
  M.shinR = shin(false);
  M.shinL = shin(true);
  M.cuffs = (s) => {
    s.part = TROUSERS;
    s.tone = 0.68 + crease(s.u * 2 + seed, s.v * 5) * 0.16;
  };
  // Boots: scuffed, the sole a line under them (v heel to toe, w up).
  M.boot = (s) => {
    if (s.w < -0.5) return fixed(s, sole, 0.9);
    fixed(s, boot, 0.85 + noise(s.v * 6 + seed, s.u * 3) * 0.5 + (s.v > 0.78 ? 0.25 : 0));
    return undefined;
  };

  M.neck = (s) => {
    skin(s, 0.3);
    s.tone *= 0.8 + 0.2 * Math.abs(s.u); // the cords of it
  };
  M.collar = (s) => {
    s.part = SHIRT;
    s.tone = 1.04;
  };

  // The head: the skull, and the jaw hung under it. Gaunt: hollows under the cheekbones and at the temples.
  M.skull = (s) => {
    skin(s, 0.26);
    s.tone *= 1.12; // (a pale face, so it's the face you see first far off)
    if (s.w > 0.1 && s.v < -0.35) s.tone *= 0.8;
    if (Math.abs(s.u) > 0.72 && s.w > 0) s.tone *= 0.8;
    if (s.w > 0.5 && s.v > 0.2 && Math.abs(s.v - 0.42) < 0.07) s.tone *= 0.86; // the brow's furrow
  };
  M.jaw = (open) => (s) => {
    const wide = 0.46 + open * 0.1;
    const top = 0.3;
    const bottom = 0.08 - open * 0.6;
    if (s.w > 0.2 && Math.abs(s.u) < wide && s.v < top && s.v > bottom) {
      // The mouth: a hole, a few teeth at the top and bottom of it.
      const teeth = open > 0.3 && (s.v > top - 0.16 || s.v < bottom + 0.12) && Math.floor(s.u * 6 + 20) % 2 === 0;
      return fixed(s, teeth ? [96, 88, 66] : MOUTH, teeth ? 1 : 1.2);
    }
    if (s.w > 0.1 && s.v <= bottom && Math.abs(s.u + 0.1) < 0.12 + noise(s.v * 5 + seed, 2) * 0.4) return fixed(s, blood, 1.2);
    skin(s, 0.26);
    s.tone *= 1.08;
    if (Math.abs(s.u) > 0.55 && s.v > -0.3) s.tone *= 0.66; // the hollow cheek
    return undefined;
  };
  M.bone = (s) => {
    skin(s, 0.12);
    s.tone *= 1.18;
  };
  M.hair = (s) => {
    s.part = HAIR;
    s.tone = 0.72 + noise(s.u * 7 + seed, s.v * 1.8) * 0.5;
  };
  M.stubble = kit.stubble !== undefined ? rgbOf(kit.stubble) : null;
  M.bandage = (s) => {
    const k = s.v * 2.1 + s.u * (s.v > 0.35 ? 0.7 : -0.35) + 0.15;
    const f = k - Math.floor(k);
    fixed(s, band, f < 0.24 ? 0.5 : 0.78 + f * 0.25 + noise(s.x * 0.5, s.y * 0.5) * 0.12);
  };
  const mask = rgbOf(t.bandageMask);
  M.mask = (s) => fixed(s, mask, 0.8 + crease(s.u * 2, s.v * 4) * 0.2);

  // The suit jacket (its lapels, a rip across its back showing the shirt) and what's in its gap: the white shirt, the
  // tie, the armour's plate.
  M.jacket = (s) => {
    const across = Math.abs(s.u * half);
    let k = 1 + crease(s.u * 1.8 + (s.w < 0 ? 9 : 0) + s.v * 2 + seed, s.v * 4.4) * 0.26;
    if (s.w > 0 && s.v > 0.3) {
      const lapel = across - gap(s.v) * half;
      if (lapel < 2.6) k *= lapel > 1.9 ? 0.5 : 1.7;
    }
    if (s.w < 0) {
      const d = Math.abs(s.v - 0.5 - s.u * 0.2) + (noise(s.x * 0.7, s.y * 0.7) - 0.5) * 0.05;
      if (d < 0.05 && Math.abs(s.u) < 0.55) {
        s.part = SHIRT;
        s.tone = 0.8;
        return undefined;
      }
      if (Math.abs(s.u) < 0.05 && s.v < 0.05) k *= 0.4; // the vent
    }
    return fixed(s, jacket, k * 1.35);
  };
  const gap = (v) => (v < 0.3 ? 0.2 : 0.2 + Math.min(0.24, (v - 0.3) * 0.5));
  M.jacketCut = (u, v, w) => {
    if (w > 0 && Math.abs(u) < gap(v)) return true;
    return v < -0.28 && v < -0.36 + noise(u * 4 + seed, w < 0 ? 5 : 2) * 0.12;
  };
  M.jacketSleeve = (s) => fixed(s, jacket, 1.3 * (1 + crease(s.u * 1.5 + seed, s.v * 6) * 0.25));
  M.cuff = (s) => {
    s.part = SHIRT;
    s.tone = 0.95;
  };
  M.shirtFront = (s) => {
    const across = s.u * half;
    if (s.w > 0 && plate && s.v < 0.42) return fixed(s, plate, 0.8 + (Math.floor(s.v * 12) % 3 === 0 ? 0.3 : 0));
    M.shirt(s);
    if (s.w > 0 && tie && Math.abs(across - 0.4) < 1.1 + Math.max(0, 0.7 - s.v) * 2.4 && s.v < 0.93) return fixed(s, tie, s.v > 0.86 ? 2.6 : 1.8);
    return undefined;
  };

  M.belt = belt ? (s) => fixed(s, belt, s.w > 0.6 && Math.abs(s.u) < 0.16 ? 3 : 1.1) : null;
  M.pouch = webbing ? (s) => fixed(s, webbing, s.v > 0.35 ? 1 : 0.7) : null;
  M.badge = badge;
  M.strap = kit.hat === 'helmet' ? (s) => fixed(s, rgbOf(kit.webbing ?? kit.hatColor), 0.8) : null;
  M.hat = kit.hatColor !== undefined ? rgbOf(kit.hatColor) : null;
  M.vest = kit.vest !== undefined ? rgbOf(kit.vest) : null;
  M.visor = kit.visor !== undefined ? rgbOf(kit.visor) : null;
  M.pads = kit.pads !== undefined ? rgbOf(kit.pads) : null;
  // The thrower's robe: long folds, black with dirt at its torn hem.
  M.robe = (s) => {
    s.part = SHIRT;
    s.tone = 1 + crease(s.u * 3.4 + (s.w < 0 ? 9 : 0) + seed, s.v * 1.6 + seed) * 0.3 - 0.42 * Math.max(0, s.v - 0.62);
  };
  M.robeHem = (u, v, w) => v > 0.99 || v > 0.8 + noise(u * 4.2 + (w < 0 ? 9 : 0) + seed, seed) * 0.24;
  M.truckerFront = rgbOf(t.truckerFront);
  M.blood = blood;
  return M;
}

const MOUTH = [10, 3, 4];

// ---- the figure ---------------------------------------------------------------------------------------------

// Everything that's worked out once per atlas block: its build, its torso's outline, its materials. kit: the variant's look,
// its hairstyle and whether it's bare-headed (zombieSprite.js).
export function blockFigure(t, kit, variant, index) {
  const own = kit.screamer ? SCREAMER : (BUILDS[variant] ?? BUILDS[kit.hair] ?? {});
  const b = { ...BASE, ...own };
  const seed = 3.7 + index * 11.3;
  const mats = materials(t, kit, b, seed);
  const over = kit.jacket !== undefined || kit.vest !== undefined; // (a coat's a little bigger than what's under it)
  return { t, kit, b, seed, mats, outline: outline(b), jacketLine: over ? outline(b, 1.1) : null };
}

// The torso's half width, half depth and belly at STEPS heights, scaled to a build.
function outline(b, swell = 0) {
  const table = b.outline ?? TORSO;
  const out = new Float32Array((STEPS + 2) * 3);
  for (let i = 0; i <= STEPS + 1; i++) {
    const v = -0.4 + (Math.min(i, STEPS) / STEPS) * SPAN;
    let j = 1;
    while (j < table.length - 1 && table[j][0] < v) j++;
    const p = table[j - 1];
    const q = table[j];
    let k = Math.min(1, Math.max(0, (v - p[0]) / (q[0] - p[0])));
    k = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
    const part = v < 0.1 ? b.hips + (b.waist - b.hips) * Math.max(0, v / 0.1) : v < 0.5 ? b.waist + (b.chest - b.waist) * ((v - 0.1) / 0.4) : b.chest;
    const neck = v > 0.9 ? 1 + (1 / part - 1) * Math.min(1, (v - 0.9) / 0.1) : 1;
    out[i * 3] = (p[1] + (q[1] - p[1]) * k) * part * neck + swell;
    out[i * 3 + 1] = (p[2] + (q[2] - p[2]) * k) * b.depth * (1 + (part - 1) * 0.6) * neck + swell;
    out[i * 3 + 2] = b.belly * Math.exp(-(((v - 0.14) / 0.24) ** 2));
  }
  return out;
}

// The torso's rings for one pose: the outline, bowed back by hunch, the shirt tail hanging straight down (hang) however far
// it leans. (One pair of buffers, filled again each frame.)
const RINGS = [0, 1].map(() => ({ data: new Float32Array((STEPS + 2) * 3), from: -0.4, span: SPAN, steps: STEPS }));
function ring(table, hunch, hang, scale, which = 0) {
  const out = RINGS[which];
  for (let i = 0; i <= STEPS + 1; i++) {
    const j = i * 3;
    out.data[j] = table[j] * scale;
    const tail = hang * BELOW[i] * 0.5; // (the front of it hangs forward; the back stays over the seat)
    out.data[j + 1] = (table[j + 1] + tail) * scale;
    out.data[j + 2] = (table[j + 2] - hunch * BOW[i] + tail) * scale;
  }
  return out;
}
const BELOW = Float32Array.from({ length: STEPS + 2 }, (_, i) => Math.max(0, 0.05 - (-0.4 + (Math.min(i, STEPS) / STEPS) * SPAN)));
const BOW = Float32Array.from({ length: STEPS + 2 }, (_, i) => bow(-0.4 + (Math.min(i, STEPS) / STEPS) * SPAN));

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// Shapes of one group don't outline each other.
const G = { body: 1, head: 2, arm: [3, 4], leg: [5, 6], kit: 7 };

// Draw one frame: fig: blockFigure(); turn: the row's angle (0 faces the viewer, pi/2 image right, pi away).
export function drawZombie(P, fig, turn, col) {
  const { b, kit } = fig;
  const lying = col === ZOMBIE_FRAMES.dying[2] || col === ZOMBIE_FRAMES.corpse;
  const pose = lying ? null : kit.screamer ? screamerPose(col) : zombiePose(col, b.arms);
  const sk = lying ? fallen(col, turn, b) : skeleton(pose, b);
  const view = viewOf(P, lying ? 0 : turn, pose?.tilt ?? 0, pose?.back ?? 2.5);
  P.begin();
  const to = project(sk, view);
  drawLegs(P, fig, to);
  drawTorso(P, fig, to);
  if (kit.robe) drawRobe(P, fig, to, lying);
  if (fig.mats.pads && !lying) drawPads(P, fig, to);
  for (const arm of to.arms) (kit.screamer ? scaledArm : drawArm)(P, fig, arm);
  if (kit.screamer) return drawSnakeHead(P, fig, to, pose);
  drawHead(P, fig, to);
  P.paint();
  drawFace(P, fig, to, col === ZOMBIE_FRAMES.corpse ? 0.3 : 1);
  if (fig.mats.badge) drawBadge(P, fig, to);
  return undefined;
}

// Figure space to view space: turned to the row's angle, tipped over by tilt (radians, toward image left), and a little
// perspective, so what's held out at the viewer looms and what's behind shrinks.
function viewOf(P, turn, tilt, back) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const dir = (v) => {
    const x = v[0] * c + v[2] * s;
    const z = -v[0] * s + v[2] * c;
    return [x * ct - v[1] * st, v[1] * ct + x * st, z];
  };
  const mid = P.w / 2 - back * s; // (stood a little back, so its hung-forward head's over the middle, where shots land)
  return {
    dir,
    at(p) {
      const q = dir(p);
      const k = 1 + q[2] * 0.0055;
      return [mid + q[0] * k, 52 + (q[1] - 52) * (1 + q[2] * 0.0022), q[2], k];
    },
  };
}

// A skeleton's joints and axes in view space (each point's fourth number is its perspective scale).
function project(sk, view) {
  const { at, dir } = view;
  return {
    pelvis: at(sk.pelvis),
    V: dir(sk.V),
    U: dir(sk.U),
    W: dir(sk.W),
    neck: at(sk.neck),
    slope: sk.slope,
    hunch: sk.hunch,
    hang: sk.hang,
    jaw: sk.jaw,
    head: { c: at(sk.head.c), U: dir(sk.head.U), V: dir(sk.head.V), W: dir(sk.head.W) },
    arms: sk.arms.map((a) => ({ ...a, shoulder: at(a.shoulder), elbow: at(a.elbow), wrist: at(a.wrist), dir: dir(a.dir) })),
    legs: sk.legs.map((l) => ({ ...l, hip: at(l.hip), knee: at(l.knee), ankle: at(l.ankle), toe: dir(l.toe) })),
  };
}

function drawLegs(P, fig, to) {
  const { b, mats: M } = fig;
  const f = b.limb;
  const front = to.W;
  // The seat of the trousers.
  const seat = add(to.pelvis, to.V, -3);
  P.ball(seat, to.U, to.V, to.W, 10.2 * b.hips, 7.6, 7.2 * b.depth, M.trousers, G.body);
  if (M.belt) {
    const c = add(to.pelvis, to.V, 1);
    P.ball(c, to.U, to.V, to.W, 13 * b.hips, 3.4, 10 * b.depth + b.belly * 0.6, M.belt, G.body, (u, v) => Math.abs(v) > 0.62);
  }
  for (const leg of to.legs) {
    const g = G.leg[leg.side > 0 ? 1 : 0];
    const { hip, knee, ankle } = leg;
    P.limb(hip, 5.2 * f * hip[3], knee, 4.3 * f * knee[3], front, M.thigh, g);
    const cuff = mix(knee, ankle, 0.86);
    const shin = leg.side > 0 ? M.shinL : M.shinR;
    const calf = mix(knee, ankle, 0.3);
    P.limb(knee, 4.2 * f * knee[3], calf, 4.1 * f * ankle[3], front, shin, g);
    P.limb(calf, 4.1 * f * ankle[3], cuff, 3.5 * f * ankle[3], front, shin, g);
    P.limb(mix(knee, ankle, 0.74), 3.5 * f * ankle[3], mix(knee, ankle, 1), 4.3 * f * ankle[3], front, M.cuffs, g);
    // The boot: heel to toe along the foot, flat underneath.
    const along = leg.toe;
    const up = norm(add([0, 1, 0], along, -along[1]));
    const across = cross(up, along);
    const c = add(add(ankle, along, 3.6), up, -1.4);
    P.ball(c, across, along, up, 3.3 * ankle[3], 8.4 * ankle[3], 3.5 * ankle[3], M.boot, g);
  }
}

function drawTorso(P, fig, to) {
  const { b, kit, mats: M } = fig;
  const k = to.pelvis[3];
  const len = b.torso * k;
  const slope = to.slope / 36;
  const rings = ring(fig.outline, to.hunch, to.hang, k);
  if (kit.jacket !== undefined) {
    P.loft(to.pelvis, to.U, to.V, to.W, len, rings, -0.1, 1.02, slope, M.shirtFront, G.body);
    P.loft(to.pelvis, to.U, to.V, to.W, len, ring(fig.jacketLine, to.hunch, to.hang, k, 1), -0.4, 0.98, slope, M.jacket, G.body, M.jacketCut);
  } else P.loft(to.pelvis, to.U, to.V, to.W, len, rings, -0.4, 1, slope, M.shirt, G.body, M.hem);
  if (M.vest) {
    const vest = (s) => fixed(s, M.vest, s.v > 0.4 && s.v < 0.44 ? 0.6 : 1.1);
    P.loft(to.pelvis, to.U, to.V, to.W, len, ring(fig.jacketLine, to.hunch, to.hang, k, 1), 0.12, 0.84, slope, vest, G.body, (u, v, w) => v > 0.62 && Math.abs(u) > 0.78 && Math.abs(w) < 0.7);
  }
  const chest = (v, u, w) => add(add(add(to.pelvis, to.V, v * len), to.U, u), to.W, w - to.hunch * bow(v));
  if (b.collar || kit.jacket !== undefined) {
    // The two points of a collar, from the back of the neck round to the throat.
    for (const s of [-1, 1]) {
      P.limb(chest(1, s * 4.4, 0.5), 1.5, chest(0.9, s * 1.6, 6.4), 1.3, to.W, M.collar, G.body);
      P.limb(chest(1, s * 4.4, 0.5), 1.5, chest(1.02, s * 1.2, -4), 1.4, to.W, M.collar, G.body);
    }
  }
  if (M.pouch) {
    const c = add(to.pelvis, to.V, 1.4);
    P.ball(c, to.U, to.V, to.W, 12 * b.waist, 3.4, 9 * b.waist, M.pouch, G.body, (u, v) => Math.abs(v) > 0.6);
    for (const [u, w] of [[-7, 6.6], [7, 6.6], [-10.5, -1], [10.5, -1], [0, -8.4]]) P.ball(add(add(add(to.pelvis, to.V, 0.4), to.U, u), to.W, w), to.U, to.V, to.W, 2.6, 3.6, 2.4, M.pouch, G.kit);
  }
  P.limb(add(to.neck, to.V, -1), 5, add(add(to.head.c, to.head.V, -3), to.head.W, -1.8), 3.8, to.head.W, M.neck, G.head);
}

function drawArm(P, fig, arm) {
  const { b, kit, mats: M } = fig;
  const f = b.limb;
  const g = G.arm[arm.side > 0 ? 1 : 0];
  const { shoulder, elbow, wrist } = arm;
  const front = norm(cross(add(elbow, shoulder, -1), [0.3, 0, 1]));
  if (kit.jacket !== undefined) {
    P.limb(shoulder, 4.9 * f * shoulder[3], elbow, 3.9 * f * elbow[3], front, M.jacketSleeve, g);
    P.limb(elbow, 3.9 * f * elbow[3], mix(elbow, wrist, 0.86), 3.5 * f * wrist[3], front, M.jacketSleeve, g);
    P.limb(mix(elbow, wrist, 0.82), 2.9 * f * wrist[3], mix(elbow, wrist, 0.98), 2.8 * f * wrist[3], front, M.cuff, g);
  } else {
    P.limb(shoulder, 4.7 * f * shoulder[3], elbow, 3.7 * f * elbow[3], front, M.sleeve, g);
    P.limb(mix(elbow, shoulder, 0.04), 3.3 * f * elbow[3], wrist, 2.4 * f * wrist[3], front, M.forearm, g);
  }
  drawHand(P, arm, M, g, 1.02 + (f - 1) * 0.5, 4, 1);
}

// A hand: a bony palm, the fingers fanned from it and hooked, a thumb.
function drawHand(P, arm, M, g, size, fingers, claw) {
  const { wrist, dir } = arm;
  const k = wrist[3] * size;
  // The back of the hand's up or out; the fingers curl toward the palm.
  let across = cross(dir, Math.abs(dir[1]) > 0.75 ? [arm.side * 0.6, 0, 0.8] : [0, 1, 0]);
  across = norm(across);
  const back = cross(across, dir);
  const palm = add(wrist, dir, 3 * k);
  P.ball(palm, across, dir, back, 2.7 * k, 3.8 * k, 1.8 * k, M.hand, g);
  const n = fingers;
  for (let i = 0; i < n; i++) {
    const q = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const base = add(add(wrist, dir, 5.4 * k), across, q * 2.1 * k);
    const long = (3.7 - Math.abs(q) * 0.5) * k * claw;
    const d1 = norm(add(add(dir, across, q * 0.42 * arm.spread), back, 0.12 - arm.curl * 0.3));
    const mid = add(base, d1, long);
    const d2 = norm(add(add(dir, across, q * 0.3 * arm.spread), back, -arm.curl * 1.7));
    P.limb(base, 1.05 * k, mid, 0.95 * k, back, M.finger, g);
    P.limb(mid, 0.95 * k, add(mid, d2, long * 0.95), 0.6 * k, back, M.finger, g);
  }
  const t0 = add(add(wrist, dir, 1.8 * k), across, -arm.side * 2 * k);
  const t1 = add(add(t0, across, -arm.side * 2.2 * k), dir, 2.6 * k);
  P.limb(t0, 1.1 * k, t1, 0.8 * k, back, M.finger, g);
}

function drawHead(P, fig, to) {
  const { kit, mats: M } = fig;
  const { c, U, V, W } = to.head;
  const k = c[3];
  const at = (u, v, w) => add(add(add(c, U, u * k), V, v * k), W, w * k);
  const jaw = to.jaw;
  const wrapped = kit.hair === 'bandaged';
  P.ball(at(0, 0.6, -0.4), U, V, W, 6 * k, 7.2 * k, 7 * k, wrapped ? M.bandage : M.skull, G.head);
  // The jaw, hung open on its hinge.
  const jv = norm(add(V, W, 0.28 * jaw));
  const jw = cross(U, jv);
  P.ball(at(0, -4.4 - jaw * 1.9, 1.6 - jaw * 0.4), U, jv, jw, 4.5 * k, (5.2 + jaw * 0.7) * k, 5.1 * k, wrapped ? M.mask : M.jaw(jaw), G.head);
  if (!wrapped) {
    P.limb(at(-3.4, 0.9, 5.2), 1.4 * k, at(3.4, 0.9, 5.2), 1.4 * k, W, M.bone, G.head); // the brow
    P.limb(at(0, 0.2, 6.2), 0.9 * k, at(0, -2.7, 7.1), 1.25 * k, W, M.bone, G.head); // the nose
    for (const s of [-1, 1]) {
      P.ball(at(s * 3.7, -2, 4.3), U, V, W, 1.7 * k, 1.2 * k, 1.7 * k, M.bone, G.head); // a cheekbone
      if (kit.hair !== 'long' && kit.hat !== 'helmet') P.ball(at(s * 6, -1, -0.8), U, V, W, 0.9 * k, 1.9 * k, 1.4 * k, M.skull, G.head); // an ear
    }
  }
  drawHair(P, fig, to, at, k);
  drawHat(P, fig, to, at, k);
}

// Hair: a matted cap with a ragged edge, and what hangs from it.
function drawHair(P, fig, to, at, k) {
  const { kit, mats: M, seed } = fig;
  const { U, V, W } = to.head;
  const style = kit.hair;
  if (style === 'bandaged') return;
  if (style === 'cowl') {
    // Dec 22, the thrower: a deep hood, black inside, falling to its shoulders.
    const cloth = (s) => {
      if (s.w > 0.1 && Math.abs(s.u) < 0.72 && s.v < 0.66) return fixed(s, MOUTH, 1);
      s.part = SHIRT;
      s.tone = 0.86 + crease(s.u * 2.4 + seed, s.v * 2) * 0.22;
      return undefined;
    };
    P.ball(at(0, 0.9, -0.8), U, V, W, 8.4 * k, 9.6 * k, 9 * k, cloth, G.kit, (u, v, w) => w > 0.36 && Math.abs(u) < 0.62 && v < 0.5);
    P.limb(at(0, 5.4, -3.4), 5.2 * k, at(0, 9.4, -9), 1.6 * k, W, cloth, G.kit);
    P.ball(at(0, -8.5, -2.4), U, V, W, 10.4 * k, 6 * k, 7.4 * k, cloth, G.kit, (u, v, w) => w > 0.36 && Math.abs(u) < 0.5);
    return;
  }
  const cropped = style === 'trucker' || kit.hat !== undefined;
  const bald = style === 'balding';
  const edge = (u, v, w) => {
    const jag = (noise(u * 5 + seed, w * 5 + seed) - 0.5) * 0.36;
    if (bald && v > 0.4 + jag * 0.5) return true;
    const line = w > 0.3 ? (bald ? 0.9 : 0.5) : w > -0.15 ? (style === 'long' ? -0.5 : bald ? 0.05 : -0.05) : -0.62;
    return v < line + jag;
  };
  const r = cropped ? 0.25 : style === 'long' ? 0.9 : 0.75;
  P.ball(at(0, 0.8, -0.7), U, V, W, (6 + r) * k, (7.2 + r) * k, (7 + r) * k, M.hair, G.head, edge);
  const strand = (a, ra, b, rb) => P.limb(at(...a), ra * k, at(...b), rb * k, W, M.hair, G.head);
  if (style === 'short' && !cropped) {
    // Stuck out in clumps.
    for (const [a, b] of [[[-2, 7, 3.4], [-4.6, 4.6, 6.2]], [[1.4, 7.2, 3.6], [-0.4, 4.2, 7.4]], [[3, 6.6, 2.4], [5.6, 2.6, 4.6]], [[0, 7.4, -1], [2.6, 8.6, -4]], [[-4.4, 5, -2], [-6.9, 2.6, -4.6]], [[2, 1, -7], [3.4, -5.4, -6.4]], [[-2, 1, -7], [-1.6, -6, -6.2]]]) strand(a, 1.9, b, 0.8);
  } else if (style === 'long') {
    // Lank, to the shoulders, a hank of it across the face.
    P.ball(at(0, -4.5, -3.2), U, V, W, 7 * k, 10.5 * k, 4.6 * k, M.hair, G.head, (u, v) => v < -0.62 + noise(u * 6 + seed, 1) * 0.4 || v > 0.7);
    for (const s of [-1, 1]) {
      strand([s * 5.6, 3, 1.6], 1.7, [s * 6.6, -7, 1.4], 1.4);
      strand([s * 6.6, -7, 1.4], 1.4, [s * 6, -14 + s * 2, 2.2], 0.6);
    }
    strand([-1, 7, 5], 1.5, [-4, 1.5, 6.6], 1.1);
    strand([-4, 1.5, 6.6], 1.1, [-4.6, -5, 5.6], 0.6);
  } else if (style === 'ponytail') {
    strand([0, 2, -7], 2, [0.6, -3, -10.5], 2.3);
    strand([0.6, -3, -10.5], 2.3, [1.4, -13, -8.4], 1);
    strand([3.4, 5, 4.6], 1, [5, -3.4, 5], 0.6); // come loose
  } else if (bald) strand([5, 0, 2], 1, [6.4, -3.5, 1.4], 0.5);
}

function drawHat(P, fig, to, at, k) {
  const { kit, mats: M } = fig;
  const { U, V, W } = to.head;
  if (kit.hat === 'helmet') {
    const hat = (s) => fixed(s, M.hat, s.v < 0.12 ? 0.62 : 0.95 + noise(s.u * 3, s.v * 3 + 5) * 0.4);
    P.ball(at(0, 1.6, -0.6), U, V, W, 8.2 * k, 8.4 * k, 9 * k, hat, G.kit, (u, v, w) => v < (w > 0.1 ? 0.02 : -0.28));
    for (const s of [-1, 1]) P.limb(at(s * 6, 0, 2), 0.7 * k, at(s * 3.4, -8.6, 3.8), 0.7 * k, W, M.strap, G.head);
    if (M.visor) {
      // Dec 22: the riot dead's face shield, down: dark and scuffed, a long glint down one side of it.
      const glass = (s) => fixed(s, M.visor, s.v > 0.62 ? 0.5 : Math.abs(s.u + 0.42 - s.v * 0.12) < 0.07 ? 4.2 : noise(s.u * 9, s.v * 9 + 3) > 0.74 ? 1.8 : 1);
      P.ball(at(0, -2.2, 0.8), U, V, W, 7.6 * k, 9.6 * k, 9.4 * k, glass, G.kit, (u, v, w) => w < 0.24 || v > 0.7 || v < -0.8);
    }
  } else if (kit.hat === 'cap') {
    const hat = (s) => fixed(s, M.hat, s.v < 0.25 ? 0.7 : 1);
    P.ball(at(0, 3.6, -0.4), U, V, W, 7.4 * k, 5.4 * k, 8 * k, hat, G.kit, (u, v) => v < 0);
    P.ball(at(0, 3.4, 6), U, V, W, 5.6 * k, 0.9 * k, 5 * k, (s) => fixed(s, M.hat, 0.6), G.kit);
  } else if (kit.hair === 'trucker') {
    // The crown and the peak in the hair's colour, a foam front, mesh behind with the strap's gap.
    const crown = (s) => {
      if (s.w > 0.3 && Math.abs(s.u) < 0.72 && s.v > 0.12) return fixed(s, M.truckerFront, 1.1);
      if (s.w < -0.6 && s.v < 0.3 && Math.abs(s.u) < 0.34) {
        s.part = SKIN;
        s.tone = 0.6;
        return undefined;
      }
      s.part = HAIR;
      s.tone = s.v < 0.14 ? 0.7 : s.w < 0 && (s.x + s.y) % 2 === 0 ? 0.72 : 0.95;
      return undefined;
    };
    P.ball(at(0, 2.4, -0.3), U, V, W, 6.9 * k, 7.4 * k, 7.7 * k, crown, G.kit, (u, v) => v < 0);
    const peak = (s) => {
      s.part = HAIR;
      s.tone = 0.85;
    };
    P.ball(at(0, 2.9, 7.4), U, V, norm(add(W, V, -0.22)), 5.6 * k, 1 * k, 5.6 * k, peak, G.kit, (u, v, w) => w < -0.4);
  }
}

// The eyes, straight onto the picture so they stay crisp: deep in dark sockets, two pale points that catch the torch (glow: how
// bright; they go out when it's dead for good).
function drawFace(P, fig, to, glow) {
  const { t, kit, mats: M } = fig;
  const { c, U, V, W } = to.head;
  if (W[2] < -0.3) return;
  const k = c[3];
  const at = (u, v, w) => add(add(add(c, U, u * k), V, v * k), W, w * k);
  const wrapped = kit.hair === 'bandaged';
  const eyes = [-1, 1].map((s) => at(s * 2.7, -0.7, 5.8));
  const facing = [-1, 1].map((s) => W[2] + s * U[2] * 0.45);
  if (kit.shades !== undefined) {
    // Sunglasses, still on: a lens over each socket, the bridge, an arm back to the ear.
    const lens = rgbOf(kit.shades);
    const e = eyes.map((p) => [Math.round(p[0]), Math.round(P.ground - p[1])]);
    eyes.forEach((p, i) => {
      if (facing[i] < 0.1) return;
      P.dab(e[i][0] - 2, e[i][1] - 1, 4, 3, lens);
      P.dab(e[i][0] - 1, e[i][1] - 1, 1, 1, [52, 54, 62]);
    });
    if (facing[0] > 0.1 && facing[1] > 0.1) for (let i = 0; i <= 3; i++) P.dab(Math.round(e[0][0] + ((e[1][0] - e[0][0]) * i) / 3), Math.round(e[0][1] + ((e[1][1] - e[0][1]) * i) / 3) - 1, 1, 1, lens);
    if (Math.abs(W[0]) > 0.3) {
      const s = facing[0] > facing[1] ? -1 : 1;
      for (let i = 0; i <= 6; i++) {
        const p = at(s * 5.6, -0.2, 5 - i);
        P.dab(Math.round(p[0]), Math.round(P.ground - p[1]), 1, 1, lens);
      }
    }
    return;
  }
  const eye = rgbOf(kit.eyes ?? (wrapped ? t.bandageEyes : t.eyes)).map((x) => x * glow);
  const dim = eye.map((x) => x * 0.78); // (the lower half, a little duller)
  eyes.forEach((p, i) => {
    if (facing[i] < 0.12 || !P.shows(p, 4)) return;
    const row = P.ground - p[1];
    P.smudge(p[0], row, 2.5, 2.5, wrapped ? 0.05 : 0.2);
  });
  eyes.forEach((p, i) => {
    if (facing[i] < 0.12 || !P.shows(p, 4)) return;
    const x = Math.round(p[0]) - 1;
    const row = Math.round(P.ground - p[1]) - 1;
    const wide = facing[i] < 0.35 ? 1 : 2;
    P.dab(x, row, wide, 1, eye);
    if (!wrapped) P.dab(x, row + 1, wide, 1, dim);
  });
  if (M.stubble) {
    // Earl's grey stubble: every other texel of the jaw.
    for (let v = -3; v >= -9; v -= 1) {
      for (let u = -4; u <= 4; u += 1) {
        const p = at(u, v, 4.6 - Math.abs(u) * 0.35);
        const x = Math.round(p[0]);
        const row = Math.round(P.ground - p[1]);
        if ((x + row) % 2 || !P.shows(p, 5) || (Math.abs(u) < 2 && v > -7 && v < -3.4)) continue;
        P.dab(x, row, 1, 1, M.stubble);
      }
    }
  }
}

// Dec 22, the thrower: the skirts of its robe, from the waist to the shins, and a cord round it.
function drawRobe(P, fig, to, lying) {
  const { b, mats: M } = fig;
  const feet = mix(to.legs[0].ankle, to.legs[1].ankle, 0.5);
  const k = to.pelvis[3];
  const hem = lying ? mix(to.legs[0].knee, to.legs[1].knee, 0.5) : mix(to.pelvis, feet, 0.9);
  P.limb(add(to.pelvis, to.V, 6), 10.5 * b.waist * k, hem, (lying ? 9 : 15.5) * k, to.W, M.robe, G.body, M.robeHem);
  const cord = rgbOf(fig.kit.robe);
  P.ball(add(to.pelvis, to.V, 7), to.U, to.V, to.W, 11.6 * b.waist * k, 3 * k, 9.4 * b.waist * k, (s) => fixed(s, cord, 1), G.body, (u, v) => Math.abs(v) > 0.5);
}

// Dec 22, the riot dead: hard pads on the shins, forearms and shoulders.
function drawPads(P, fig, to) {
  const { mats: M } = fig;
  const pad = (s) => fixed(s, M.pads, s.w > 0.75 ? 1.7 : 0.95 + (s.v > 0.86 || s.v < 0.12 ? -0.3 : 0.1));
  for (const leg of to.legs) {
    const g = G.leg[leg.side > 0 ? 1 : 0];
    P.limb(mix(leg.knee, leg.ankle, 0.02), 5.4 * leg.knee[3], mix(leg.knee, leg.ankle, 0.8), 4.3 * leg.ankle[3], to.W, pad, g, (u, v, w) => w < 0.05);
  }
  for (const arm of to.arms) {
    const g = G.arm[arm.side > 0 ? 1 : 0];
    P.ball(add(arm.shoulder, to.V, 0.6), to.U, to.V, to.W, 6.2 * arm.shoulder[3], 5.6 * arm.shoulder[3], 6 * arm.shoulder[3], pad, g, (u, v) => v < -0.25);
    P.limb(mix(arm.elbow, arm.wrist, 0.05), 4.7 * arm.elbow[3], mix(arm.elbow, arm.wrist, 0.82), 3.7 * arm.wrist[3], [0, 0.4, 1], pad, g);
  }
}

// The deputy's star, on the left breast.
function drawBadge(P, fig, to) {
  const len = fig.b.torso * to.pelvis[3];
  const p = add(add(add(to.pelvis, to.V, len * 0.71), to.U, 6), to.W, 8.4 - to.hunch * bow(0.71));
  if (to.W[2] < 0.35 || !P.shows(p, 3.4)) return;
  const x = Math.round(p[0]);
  const row = Math.round(P.ground - p[1]);
  const gold = fig.mats.badge;
  P.dab(x - 1, row - 2, 2, 1, gold);
  P.dab(x - 2, row - 1, 4, 1, gold);
  P.dab(x - 1, row, 2, 1, gold);
  P.dab(x - 2, row + 1, 1, 1, gold);
  P.dab(x + 1, row + 1, 1, 1, gold);
}

// ---- the Screamer -------------------------------------------------------------------------------------------

// The snake-woman (docs/concept-art/screamer.jpg): slender, in a dark fitted top and cargo trousers, her arms scaled and
// hanging to her knees, a cobra's hood spread behind a flat snake's head. Her wind-up column is her scream (ai/Screamers.js
// holds it), and she has two of her own: reared back with the neck drawn up long, and the strike, thrown out on it.
const SCREAMER = { torso: 36, shoulder: 9.4, hip: 4.6, thigh: 29, shin: 28, upperArm: 23, foreArm: 22, limb: 0.8, chest: 0.82, waist: 0.72, hips: 0.94, depth: 0.88, tee: true };

function screamerPose(col) {
  const F = ZOMBIE_FRAMES;
  const p = zombiePose(col, 'hang');
  const step = F.walk.indexOf(col);
  const claw = (at, pole, dir) => ({ at, pole, dir, curl: 0.45, spread: 1.1 });
  if (step >= 0) {
    const s = [4, 1, -4, -1][step];
    p.hunch = 2;
    p.head = { pitch: 0.05, yaw: 0, roll: [0.08, 0.02, -0.08, -0.02][step] };
    p.jaw = 0.15;
    p.hands = [claw([-19, 48, 8 + s], [-0.8, 0, -1], [0.1, -1, 0.35]), claw([19, 48, 8 - s], [0.8, 0, -1], [-0.1, -1, 0.35])];
  } else if (col === F.attackWindup) {
    p.lean = -0.14;
    p.head = { pitch: -0.42, yaw: 0, roll: 0 };
    p.jaw = 0.9;
    p.hands = [claw([-33, 84, -5], [-0.3, -1, -0.2], [-0.6, 0.7, 0.5]), claw([33, 84, -5], [0.3, -1, -0.2], [0.6, 0.7, 0.5])];
  } else if (col === F.strikeRear) {
    p.jaw = 1.2;
    p.head = { pitch: -0.1, yaw: 0, roll: 0 };
    p.shift = [0, 9, -2];
    p.hands = [claw([-27, 80, 8], [-0.6, -0.5, -1], [0.1, 0.6, 0.9]), claw([27, 80, 8], [0.6, -0.5, -1], [-0.1, 0.6, 0.9])];
  } else if (col === F.strikeLunge) {
    p.lean = 0.42;
    p.jaw = 1.9;
    p.head = { pitch: -0.12, yaw: 0, roll: 0 };
    p.shift = [0, 0, 11];
    p.hands = [claw([-24, 74, 28], [-1, 0, -0.3], [0.2, -0.2, 1]), claw([24, 74, 28], [1, 0, -0.3], [-0.2, -0.2, 1])];
  }
  return p;
}

// Her arm: scales from the shoulder to the claws, banded darker.
function scaledArm(P, fig, arm) {
  const { t, mats: M } = fig;
  const g = G.arm[arm.side > 0 ? 1 : 0];
  const { shoulder, elbow, wrist } = arm;
  const scale = rgbOf(t.scales);
  const front = norm(cross(add(elbow, shoulder, -1), [0.3, 0, 1]));
  const skin = (bands) => (s) => {
    const k = s.v * bands;
    fixed(s, scale, k - Math.floor(k) < 0.24 ? 0.62 : 1.15 + ((s.x + s.y) % 2) * 0.16);
  };
  P.limb(shoulder, 3.9 * shoulder[3], elbow, 2.7 * elbow[3], front, skin(5), g);
  P.limb(shoulder, 4.3 * shoulder[3], mix(shoulder, elbow, 0.34), 3.7 * elbow[3], front, M.sleeve, g);
  P.limb(elbow, 2.7 * elbow[3], wrist, 2 * wrist[3], front, skin(6), g);
  const claws = { ...M, hand: skin(2), finger: (s) => fixed(s, scale, s.v > 0.6 ? 0.4 : 1.1) };
  drawHand(P, arm, claws, g, 0.95, 3, 1.5);
}

function drawSnakeHead(P, fig, to, pose) {
  const { t, kit, mats: M } = fig;
  const { U, V, W } = to.head;
  const k = to.head.c[3];
  const jaw = to.jaw;
  const flare = jaw > 0.8 ? 1.16 : 1;
  const c = to.head.c;
  const at = (u, v, w) => add(add(add(c, U, u * k), V, v * k), W, w * k);
  // The neck, however long it's drawn out.
  P.limb(add(to.neck, to.V, -2), 4, at(0, -3, -2), 3.6 * k, W, M.neck, G.head);
  // The hood: a scaled back, a darker inside, narrowing to the shoulders.
  const inner = rgbOf(t.hoodInner);
  const hood = (s) => {
    if (s.w > 0 && Math.abs(s.u) < (s.v > 0.1 ? 0.84 : 0.8 + (s.v - 0.1) * 0.78) && s.v < 0.8) return fixed(s, inner, 0.8 + (Math.floor(s.v * 9 + 40) % 2) * 0.35);
    s.part = HAIR;
    s.tone = 0.86 + ((s.x + s.y) % 2) * 0.16;
    return undefined;
  };
  P.ball(at(0, -4.5, -4.8), U, V, W, 14.5 * flare * k, 14 * k, 3.4 * k, hood, G.kit, (u, v) => Math.abs(u) > (v > 0.1 ? 1 : 0.98 + (v - 0.1) * 0.78));
  // The head: flat and long, a blunt snout; the jaw swung down on its hinge, the cheeks stretched after it.
  const scaled = (s) => {
    s.part = SKIN;
    s.tone = 0.92 + ((s.x + s.y) % 2) * 0.14 - (s.v > 0.5 ? 0.12 : 0);
  };
  const mouth = (s) => fixed(s, MOUTH, 1.3);
  P.ball(at(0, 1.4, -0.4), U, V, W, 6 * k, 5 * k, 6.8 * k, scaled, G.head);
  P.ball(at(0, 0, 4.4), U, V, W, 4.3 * k, 3.1 * k, 5 * k, scaled, G.head);
  const drop = 2.4 + jaw * 5.4;
  P.ball(at(0, -2 - drop * 0.42, 2.4), U, V, W, 3.4 * k, (1.2 + drop * 0.5) * k, 4.4 * k, mouth, G.head);
  P.ball(at(0, -1.6 - drop, 3.2 - jaw * 0.8), U, V, W, 3.5 * k, 1.8 * k, 4.6 * k, scaled, G.head);
  for (const s of [-1, 1]) P.limb(at(s * 3.8, -0.6, 1.6), 1.1 * k, at(s * 3, -1.4 - drop, 1.8), 1 * k, W, scaled, G.head);
  P.paint();
  if (W[2] < -0.3) return;
  const px = (p) => [Math.round(p[0]), Math.round(P.ground - p[1])];
  const red = rgbOf(t.snakeEyes);
  for (const s of [-1, 1]) {
    const p = at(s * 3.5, 1.8, 5.4);
    if (W[2] + s * U[2] * 0.6 < 0.12 || !P.shows(p, 4)) continue;
    const [x, row] = px(p);
    P.smudge(p[0], P.ground - p[1], 2.6, 2.2, 0.12);
    P.dab(x - 1, row - 1, 2, 2, red);
  }
  if (jaw > 0.6) {
    for (const s of [-1, 1]) {
      const [x, row] = px(at(s * 2, -2.6, 7));
      P.dab(x - (s > 0 ? 1 : 0), row, 1, 3, [150, 142, 112]); // fangs
    }
  }
  if (!pose || pose.hands[0].at[1] !== 48 || jaw > 0.1) {
    // The tongue, forked.
    const tongue = rgbOf(t.tongue);
    const [x, row] = px(at(0, -2.4 - drop * 0.5, 8));
    P.paintOver(x, row, 1, 4, tongue);
    P.paintOver(x - 1, row + 4, 1, 2, tongue);
    P.paintOver(x + 1, row + 4, 1, 2, tongue);
  }
}
