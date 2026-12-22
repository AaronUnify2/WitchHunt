// What grows and lies on the forest floor (Dec 22), as pure rules: for each
// small square of the ground, from its place alone, which piece stands there
// (grass, a fern, dead stalks, fallen leaves, twigs), how big and which way
// round; or nothing. So a square always holds the same piece however often
// Tom comes back to it. Drawn by render/GroundCover.js.
//
// Where: thick grass where the ground's moss is, leaves, ferns and twigs
// where it's leaf litter; a tall rough edge where the trees stop; a few dry
// tufts out on a clearing's dirt; none on a pathway, the road, the railway's
// bed, or the yard at home. `on` says what's under it (GroundField's masks,
// the ground texture's own noise, the clearing it's in).

import { smoothstep } from './noise.js';

// The pieces, by their place in the atlas (render/groundCoverSprites.js).
export const PIECES = ['tall', 'grass', 'dry', 'fern', 'stalks', 'plant', 'leaves', 'twigs'];
export const PIECE = Object.fromEntries(PIECES.map((name, i) => [name, i]));

// A number in 0..1 from a square and a stream k.
export function cellHash(i, j, k) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function pick(weights, r) {
  let total = 0;
  for (const name in weights) total += weights[name];
  let left = r * total;
  for (const name in weights) {
    left -= weights[name];
    if (left < 0) return PIECE[name];
  }
  return 0;
}

// How likely a piece is here, and from which mix: { chance, mix, scale }, or null.
// on: { open, dirt, moss, clearing } (0..1, 0..1, 0..1, 'yard' | 'clearing' | null).
export function coverHere(cfg, on) {
  const { open, dirt, moss, clearing } = on;
  if (dirt > cfg.maxDirt) {
    // Bare ground: only out in a clearing, and hardly any.
    if (clearing !== 'clearing') return null;
    return { chance: cfg.dirtChance, mix: cfg.mixes.dirt, scale: cfg.dirtScale };
  }
  const bare = smoothstep(cfg.maxDirt * 0.35, cfg.maxDirt, dirt); // thinning toward the dirt
  if (open < cfg.forestOpen) {
    const mix = moss > 0.5 ? cfg.mixes.moss : cfg.mixes.litter;
    return { chance: (cfg.litterChance + (cfg.mossChance - cfg.litterChance) * moss) * (1 - bare * 0.7), mix, scale: 1 };
  }
  // Open but not bare: the grass round a clearing and along a pathway; tallest where the trees start.
  const edge = 1 - smoothstep(cfg.forestOpen, 0.95, open);
  const yard = clearing === 'yard';
  return {
    chance: cfg.vergeChance * (1 - bare * 0.85) * (yard ? cfg.yardKeep : 1),
    mix: edge > 0.35 && !yard ? cfg.mixes.edge : cfg.mixes.verge,
    scale: (yard ? cfg.yardScale : cfg.vergeScale) * (1 - bare * 0.35) + edge * cfg.edgeTaller,
  };
}

// Square (i, j)'s piece, into out: { x, z, piece, height, width, yaw, hash }, or null.
// size: metres across a square. groundAt(x, z): what's under it (coverHere's `on`), or null for none.
export function coverAt(cfg, i, j, size, groundAt, out) {
  const x = (i + 0.5 + (cellHash(i, j, 0) - 0.5) * cfg.jitter) * size;
  const z = (j + 0.5 + (cellHash(i, j, 1) - 0.5) * cfg.jitter) * size;
  const on = groundAt(x, z);
  if (!on) return null;
  const here = coverHere(cfg, on);
  if (!here || cellHash(i, j, 2) >= here.chance) return null;
  out.piece = pick(here.mix, cellHash(i, j, 3));
  const p = cfg.pieces[PIECES[out.piece]];
  const r = cellHash(i, j, 4);
  out.x = x;
  out.z = z;
  out.height = (p.height[0] + (p.height[1] - p.height[0]) * r) * (p.flat ? 1 : here.scale);
  out.width = out.height * p.aspect * (0.85 + 0.3 * cellHash(i, j, 5));
  out.yaw = cellHash(i, j, 6) * Math.PI;
  out.hash = cellHash(i, j, 7);
  return out;
}
