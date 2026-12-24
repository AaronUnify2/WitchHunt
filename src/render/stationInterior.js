// The ranger station's rooms. What's in them is made ahead of time (Dec 24: tools/rooms/station.py, read by
// render/rooms.js); here is what the game itself stands on it, hangs on it or lights: in the world, from the cabin's
// middle (x east, z south).

import * as THREE from 'three';

// The two bunks' frames, metres above the floor (their mattresses' tops: BUNK_TOP above that).
export const BUNKS = [0.24, 1.22];
export const BUNK_TOP = 0.19;

// cabin: the layout's cabin; fy: the floor's height. Returns { screens: the three monitors' pictures, rack: where the guns
// stand on the rack (on its shelf, against peg i: render/rackGuns.js), lamps: [{ x, y, z }], where each room's light hangs }.
export function stationSpots(cabin, fy) {
  const c = cabin;
  const inset = 0.115; // the walls' inner faces, from their centre lines
  const screens = [0, 1, 2].map((i) => new THREE.PlaneGeometry(0.4, 0.31).translate(c.desk.x - 0.56 + i * 0.56, fy + 1.45, c.z - c.halfD + inset + 0.4));
  return {
    screens,
    rack: { x: c.x + c.halfW - inset - 0.11, z0: c.z - 2.2 - 0.6, dz: 0.3, y: fy + 0.6 },
    lamps: [
      { x: c.x, y: fy + c.wallHeight - 0.9, z: c.z + 1.6 }, // the main room's, in its tin shade
      { x: c.desk.x + 0.64, y: fy + 1.05, z: c.desk.z + 0.16 }, // the desk lamp
    ],
  };
}
