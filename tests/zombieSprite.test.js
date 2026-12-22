import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { ZOMBIE_FRAMES } from '../src/ai/Zombie.js';
import { ATLAS_ROWS, paintZombieAtlas } from '../src/render/zombieSprite.js';
import { bend, zombiePose } from '../src/render/zombiePoses.js';
import { FigurePainter, SHIRT, SKIN } from '../src/render/figurePainter.js';

const t = config.zombies.texture;
const W = t.frameWidth;
const H = t.frameHeight;
const F = ZOMBIE_FRAMES;
const atlas = paintZombieAtlas(t);

// One frame of a block: at(x, row) gives its texel's place in the atlas's arrays (row 0 the top).
function frame(block, row, col) {
  const { layout } = atlas;
  const ox = (block % layout.cols) * W * F.count + col * W;
  const oy = Math.floor(block / layout.cols) * H * ATLAS_ROWS + row * H;
  const at = (x, y) => ((layout.height - 1 - (oy + y)) * layout.width + ox + x) * 4;
  const solid = (x, y) => atlas.picture[at(x, y) + 3] > 127;
  let top = H;
  let bottom = -1;
  let left = W;
  let right = -1;
  let count = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!solid(x, y)) continue;
      count++;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  const width = (y) => {
    let n = 0;
    for (let x = 0; x < W; x++) if (solid(x, y)) n++;
    return n;
  };
  return { at, solid, top, bottom, left, right, count, width };
}
const blockOf = (variant, hair, bare = false) => atlas.blocks.findIndex((b) => b.variant === variant && b.bare === bare && (!hair || b.hair === hair));
const perMetre = H / (config.zombies.height * config.zombies.spriteHeightRatio);

describe('the zombie atlas', () => {
  it('fills every frame of every block, inside its cell', () => {
    atlas.blocks.forEach((_, b) => {
      for (let row = 0; row < ATLAS_ROWS; row++) {
        for (let col = 0; col < F.count; col++) {
          const f = frame(b, row, col);
          expect(f.count).toBeGreaterThan(700);
          expect(f.bottom).toBeGreaterThan(H - 10); // on the ground
        }
      }
    });
  });

  it('keeps the head where the head shots land, at every angle of the walk', () => {
    const c = config.zombies;
    const chin = H - c.headBottom * perMetre;
    const crown = H - c.height * perMetre;
    for (const [variant, hair] of [['citizen', 'short'], ['citizen', 'balding'], ['police'], ['army'], ['mib'], ['earl']]) {
      for (let row = 0; row < ATLAS_ROWS; row++) {
        for (const col of F.walk) {
          const f = frame(blockOf(variant, hair), row, col);
          expect(f.top).toBeGreaterThan(crown - 5);
          expect(f.top).toBeLessThan(crown + 10); // the top of it well above the chin line
          // And its middle within a few texels of the middle of the box the shots hit.
          let n = 0;
          let sum = 0;
          for (let y = f.top + 2; y < chin - 6; y++) {
            for (let x = W / 2 - 18; x < W / 2 + 18; x++) {
              if (!f.solid(x, y)) continue;
              n++;
              sum += x + 0.5 - W / 2;
            }
          }
          expect(Math.abs(sum / n)).toBeLessThan(0.7 * c.headRadius * perMetre);
        }
      }
    }
  });

  it('has a neck between the head and wider shoulders', () => {
    const f = frame(blockOf('citizen', 'short'), 0, F.walk[0]);
    const rows = Array.from({ length: 24 }, (_, i) => f.width(f.top + 12 + i));
    const neck = Math.min(...rows);
    const at = rows.indexOf(neck);
    expect(neck).toBeLessThan(f.width(f.top + 8)); // narrower than the head
    expect(Math.max(...rows.slice(at))).toBeGreaterThan(neck * 2.2); // and the shoulders much wider
  });

  it('rears its hands up over its head to strike, and falls to lie along the ground', () => {
    const b = blockOf('citizen', 'short');
    for (let row = 0; row < ATLAS_ROWS; row++) {
      const walk = frame(b, row, F.walk[0]);
      expect(frame(b, row, F.attackWindup).top).toBeLessThan(walk.top - 3);
      expect(frame(b, row, F.attackStrike).top).toBeGreaterThan(walk.top + 5);
      const tops = F.dying.map((col) => frame(b, row, col).top);
      for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]);
      const corpse = frame(b, row, F.corpse);
      expect(corpse.right - corpse.left).toBeGreaterThan(2 * (corpse.bottom - corpse.top));
    }
  });

  it('masks each part, greys what it masks, and leaves the kit its own colour', () => {
    const { picture, mask } = atlas;
    const seen = [0, 0, 0, 0];
    let both = 0;
    let own = 0;
    for (let i = 0; i < picture.length; i += 4) {
      if (picture[i + 3] < 128) continue;
      for (let q = 0; q < 4; q++) if (mask[i + q]) seen[q]++;
      if (mask[i] && mask[i + 3]) both++; // a forearm: sleeved or bare
      if (mask[i] || mask[i + 1] || mask[i + 2] || mask[i + 3]) {
        if (picture[i] !== picture[i + 1] || picture[i + 1] !== picture[i + 2]) own = NaN;
      } else own++;
    }
    for (const n of seen) expect(n).toBeGreaterThan(10000);
    expect(both).toBeGreaterThan(10000);
    expect(own).toBeGreaterThan(10000);
  });

  it('only changes what differs: the bare-headed soldier is the same body without the helmet', () => {
    const a = frame(blockOf('army'), 0, F.walk[0]);
    const b = frame(blockOf('army', 'short', true), 0, F.walk[0]);
    expect(Math.abs(a.bottom - b.bottom)).toBeLessThanOrEqual(1);
    expect(a.solid(W / 2, 60) && b.solid(W / 2, 60)).toBe(true);
  });
});

describe('the poses', () => {
  it('drags the right foot: the heel stays up behind it, and the two sides never match', () => {
    for (const col of F.walk) {
      const p = zombiePose(col);
      expect(p.feet).toHaveLength(2);
      expect(Math.abs(p.feet[0].at[2] + p.feet[1].at[2])).toBeGreaterThan(1);
    }
    expect(zombiePose(F.walk[1]).feet[0].at[2]).toBeLessThan(0);
  });

  it('bends a limb to its lengths, and never reaches further than it can', () => {
    const { mid, end } = bend([0, 0, 0], [10, 0, 0], 8, 7, [0, -1, 0]);
    expect(Math.hypot(...mid)).toBeCloseTo(8, 5);
    expect(Math.hypot(mid[0] - end[0], mid[1] - end[1], mid[2] - end[2])).toBeCloseTo(7, 5);
    expect(mid[1]).toBeLessThan(0); // bent the way it was told
    expect(Math.hypot(...bend([0, 0, 0], [100, 0, 0], 8, 7, [0, -1, 0]).end)).toBeLessThanOrEqual(15);
  });
});

describe('the painter', () => {
  it('puts what is nearer in front, in the picture and the mask alike', () => {
    const p = new FigurePainter(20, 20, 18);
    const as = (part) => (s) => {
      s.part = part;
    };
    const far = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    p.begin();
    p.ball([10, 9, 0], ...far, 6, 6, 6, as(SHIRT));
    p.limb([10, 9, 9], 2, [10, 9, 12], 2, [0, 1, 0], as(SKIN));
    p.paint();
    const map = new Uint8Array(20 * 20 * 4);
    const mask = new Uint8Array(20 * 20 * 4);
    p.write(map, mask, 20, 20, 0, 0);
    const middle = ((20 - 1 - 9) * 20 + 10) * 4;
    expect([...mask.slice(middle, middle + 4)]).toEqual([0, 0, 0, 255]);
    expect(map[middle + 3]).toBe(255);
    const side = middle - 4 * 4;
    expect([...mask.slice(side, side + 4)]).toEqual([255, 0, 0, 0]);
    // Past the outline: clear, but the colour carried out for the mipmaps.
    const past = middle + 7 * 4;
    expect(map[past + 3]).toBe(0);
    expect(map[past]).toBeGreaterThan(0);
  });
});
