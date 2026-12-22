import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { cellHash, coverAt, coverHere, PIECES } from '../src/world/groundCover.js';
import { CoveredGround } from '../src/world/coveredGround.js';
import { gustLevel } from '../src/render/Forest.js';

const c = config.groundCover;
const forest = { open: 0, dirt: 0, moss: 1, clearing: null };

describe('the forest floor (Dec 22)', () => {
  it('puts the same piece in the same square every time', () => {
    const a = coverAt(c, 41, -87, 0.66, () => forest, {});
    const b = coverAt(c, 41, -87, 0.66, () => forest, {});
    expect(a).toEqual(b);
    const { x, z } = coverAt(c, 7, 9, 1, () => forest, {}) ?? { x: 7.5, z: 9.5 };
    expect(x).toBeGreaterThanOrEqual(7);
    expect(x).toBeLessThan(8);
    expect(z).toBeGreaterThanOrEqual(9);
    expect(z).toBeLessThan(10);
  });

  it('grows thick in the woods, thin out on a clearing, and not at all on a pathway or in the yard', () => {
    const count = (on) => {
      let n = 0;
      for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) if (coverAt(c, i, j, 0.66, () => on, {})) n++;
      return n / 1600;
    };
    expect(count(forest)).toBeGreaterThan(0.85);
    expect(count({ ...forest, moss: 0 })).toBeGreaterThan(0.4);
    expect(count({ open: 1, dirt: 1, moss: 1, clearing: 'clearing' })).toBeLessThan(0.1);
    expect(count({ open: 1, dirt: 1, moss: 1, clearing: null })).toBe(0);
    expect(count({ open: 1, dirt: 1, moss: 1, clearing: 'yard' })).toBe(0);
    expect(coverHere(c, { open: 1, dirt: 0, moss: 1, clearing: 'yard' }).scale).toBeLessThan(coverHere(c, { open: 1, dirt: 0, moss: 1, clearing: null }).scale);
  });

  it('nothing where the ground says no', () => {
    expect(coverAt(c, 3, 4, 0.66, () => null, {})).toBe(null);
  });

  it('knows every piece it can pick, and the hash is even', () => {
    for (const mix of Object.values(c.mixes)) for (const name in mix) expect(PIECES).toContain(name);
    for (const name of PIECES) expect(c.pieces[name].height[0]).toBeLessThan(c.pieces[name].height[1]);
    let sum = 0;
    for (let i = 0; i < 2000; i++) sum += cellHash(i, i * 3 - 500, 2);
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });
});

describe('ground with something built over it', () => {
  const flat = () => 0;
  const floor = (y) => new Float32Array([0, y, 0, 0, y, 4, 6, y, 0]);
  it('marks under a floor or a roof, not a wall, a treetop or a pebble', () => {
    const g = new CoveredGround(c.covered);
    g.markTriangles(floor(0.2), null, flat);
    expect(g.has(1, 1)).toBe(true);
    expect(g.has(5.5, 3.5)).toBe(false); // outside the triangle
    const no = new CoveredGround(c.covered);
    no.markTriangles(floor(30), null, flat); // far over the ground
    no.markTriangles(new Float32Array([0, 0, 0, 6, 0, 0, 0, 4, 0]), null, flat); // standing up
    no.markTriangles(new Float32Array([0, 0, 0, 0, 0, 0.2, 0.2, 0, 0]), null, flat); // tiny
    expect(no.cells.size).toBe(0);
  });
});

describe('a gust', () => {
  it('rises, falls and is over', () => {
    expect(gustLevel(0, 5)).toBe(0);
    expect(gustLevel(5, 5)).toBe(0);
    expect(gustLevel(1.5, 5, 0.3)).toBeCloseTo(1);
    expect(gustLevel(0.5, 5, 0.3)).toBeLessThan(gustLevel(1, 5, 0.3));
    expect(gustLevel(4, 5, 0.3)).toBeLessThan(gustLevel(2, 5, 0.3));
  });
});
