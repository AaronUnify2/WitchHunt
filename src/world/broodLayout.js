// Where the brood hangs at C-9 (Dec 25; encounters/Brood.js, render/BroodRenderer.js). Pure.
// In the container's own frame: x across it, z along it (the doors at +z, half its length), y from its floor (inside) or
// from the ground (outside). Two dozen: nine hung from its roof in rows, the rest stuck over the crates that came out of
// it and strung from its lintel. Each: [x, y (its top, hung; its foot, standing), z, how: 'hang' | 'stand', lean x,
// lean z (radians), size]. The ones outside come first: they're the ones he sees go.

export const BROOD_CRATES = [
  // x, z, yaw (degrees), up on another (metres)
  [-1.45, 4.5, 8, 0],
  [0.25, 4.75, -14, 0],
  [1.8, 4.35, 22, 0],
  [-0.75, 6.25, 38, 0],
  [1.15, 6.4, -32, 0],
  [0.1, 4.7, 30, 1.1],
];

const OUTSIDE = [
  [-0.6, 0.55, 7.1, 'stand', 0.3, 0.15, 1.08],
  [1.9, 0.3, 7.15, 'stand', 0.35, -0.35, 0.95],
  [0.25, 0.1, 6.9, 'stand', 0.2, 0.05, 1.15],
  [-1.7, 0.25, 6.6, 'stand', 0.1, 0.5, 1],
  [1.2, 1.05, 6.35, 'stand', 0.12, -0.15, 1.1],
  [-0.85, 1.05, 6.15, 'stand', -0.1, 0.2, 1],
  [2.3, 1.0, 4.5, 'stand', 0.15, -0.4, 1.02],
  [-1.7, 1.05, 4.6, 'stand', 0.2, 0.32, 1.12],
  [-1.0, 1.05, 4.25, 'stand', 0, -0.1, 0.92],
  [0.45, 2.15, 4.85, 'stand', 0.18, -0.12, 1.15],
  [-0.25, 2.15, 4.5, 'stand', -0.05, 0.22, 0.95],
  [-2.4, 0.05, 4.9, 'stand', 0.05, 0.45, 1.05],
  [-0.95, 3.75, 3.35, 'hang', 0.06, 0.04, 1.1],
  [0.05, 3.75, 3.45, 'hang', 0.1, -0.03, 1],
  [0.95, 3.75, 3.32, 'hang', 0.04, 0.05, 1.08],
];

const INSIDE = [
  [-0.75, 2.5, 2.2, 'hang', 0.05, 0.02, 1.1],
  [0.1, 2.5, 2.05, 'hang', -0.03, 0.05, 1],
  [0.8, 2.5, 2.3, 'hang', 0.02, -0.05, 1.12],
  [-0.4, 2.5, 1.1, 'hang', 0, 0.03, 1.05],
  [0.5, 2.5, 0.95, 'hang', 0.04, 0, 0.95],
  [-0.8, 2.5, 0, 'hang', 0, 0, 1.1],
  [0.05, 2.5, -0.2, 'hang', 0.03, 0.02, 1.1],
  [0.8, 2.5, -0.1, 'hang', 0, 0, 1],
  [0, 2.5, -1.3, 'hang', 0, 0, 1.05],
];

export const COCOON = { length: 1.05, radius: 0.3 }; // metres, at size 1

// Every cocoon: { x, y (its middle's height), z, base ('ground' | 'floor'), hang, leanX, leanZ, size, inside }.
export function broodLayout() {
  const make = (inside) => ([x, y, z, how, leanX, leanZ, size]) => {
    const h = (COCOON.length * size) / 2;
    return { x, z, y: how === 'hang' ? y - h - 0.12 : y + h * Math.cos(leanX) * Math.cos(leanZ), base: inside ? 'floor' : 'ground', hang: how === 'hang', leanX, leanZ, size, inside };
  };
  return [...OUTSIDE.map(make(false)), ...INSIDE.map(make(true))];
}
