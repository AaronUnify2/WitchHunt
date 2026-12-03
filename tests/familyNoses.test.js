// Dec 3 (Aaron, a fresh play-through: "the noses on Junie, Wyatt and Ellen look odd"; his picks: subtle and blended,
// each their own): sculpted out of the head (the kit's deform), not stuck-on pieces.
import { describe, it, expect } from 'vitest';
import { familySpec, noseHeight } from '../src/render/familyLooks.js';
import { config } from '../src/config.js';

const ids = ['ellen', 'wyatt', 'junie'];


describe('the family noses (Dec 3)', () => {
  for (const id of ids) {
    const spec = familySpec(id, config.family.people[id]);
    it(`${id}: no stuck-on nose pieces, a finer head, and a deform`, () => {
      const pieces = spec.masses.filter((m) => m[0] === 'head' && m[8] === 'skin' && m[5] < 0.02 && Math.abs(m[2]) < 0.015 && m[3] > 1.56 && m[3] < 1.61);
      expect(pieces).toEqual([]);
      const head = spec.masses.find((m) => m[0] === 'head' && m[8] === 'skin' && m[5] > 0.08);
      expect(head[11][0]).toBeGreaterThanOrEqual(64);
      expect(typeof spec.deform).toBe('function');
    });
    it(`${id}: the face stands out at the nose, not at the eyes or the mouth`, () => {
      const front = { x: 0, y: 0, z: 1 };
      const at = (x, y) => spec.deform({ x, y, z: 0.11 }, front, 'head');
      expect(at(0, 1.576)).toBeGreaterThan(0.006);
      expect(at(0.033, 1.607)).toBeLessThan(1e-6); // an eye
      expect(at(0, 1.548)).toBeLessThan(1e-6); // the mouth
      expect(at(0, 1.576) - spec.deform({ x: 0, y: 1.576, z: -0.08 }, { x: 0, y: 0, z: -1 }, 'head')).toBeGreaterThan(0.006); // the back of the head untouched
    });
  }
  it('each their own: Wyatt longest, Junie smallest', () => {
    const peak = (id) => Math.max(...Array.from({ length: 80 }, (_, i) => {
      const spec = familySpec(id, config.family.people[id]);
      return spec.deform({ x: 0, y: 1.55 + i * 0.001, z: 0.11 }, { x: 0, y: 0, z: 1 }, 'head');
    }));
    expect(peak('wyatt')).toBeGreaterThan(peak('ellen'));
    expect(peak('ellen')).toBeGreaterThan(peak('junie'));
  });
  it('the field is smooth and ends at its edges', () => {
    const np = { top: 1.618, tip: 1.579, base: 1.5675, height: 0.016, wTop: 0.0055, wBase: 0.0125, wing: 0.003, up: 0 };
    expect(noseHeight(np, 0, np.top + 0.01)).toBe(0);
    expect(noseHeight(np, 0, np.base - 0.001)).toBe(0);
    expect(noseHeight(np, 0.03, 1.59)).toBeLessThan(1e-6);
    let last = noseHeight(np, 0, 1.6);
    for (let y = 1.599; y > np.tip; y -= 0.001) {
      const h = noseHeight(np, 0, y);
      expect(Math.abs(h - last)).toBeLessThan(0.0015);
      last = h;
    }
  });
});
