// Where something built lies over the ground: a floor, a roof, a slab, a
// wreck (Dec 22). Every set is built by its own module and none of them say
// where their floors are, so this reads it off the drawn triangles once, at
// the end of loading: each one that's roughly level, big enough and close
// above the ground marks the half-metre squares under it. The forest floor's
// grass (render/GroundCover.js) and the bloodstains (render/GroundStains.js)
// keep off them. markTriangles() is pure (tested); survey() walks the scene.

import * as THREE from 'three';

const STRIDE = 65536;

export class CoveredGround {
  // cfg: config.groundCover.covered.
  constructor(cfg) {
    this.cfg = cfg;
    this.cells = new Map(); // square -> the floor's height over the ground there (metres), or -1: covered, but no floor
  }

  key(i, j) {
    return (i + STRIDE / 2) * STRIDE + (j + STRIDE / 2);
  }

  has(x, z) {
    const c = this.cfg.cell;
    return this.cells.has(this.key(Math.floor(x / c), Math.floor(z / c)));
  }

  // The floor's height over the ground at (x, z): 0 on open ground, null where it's covered but no floor's known.
  floorAt(x, z) {
    const c = this.cfg.cell;
    const f = this.cells.get(this.key(Math.floor(x / c), Math.floor(z / c)));
    return f === undefined ? 0 : f < 0 ? null : f;
  }

  // positions: xyz per vertex, already in the world. index: or null.
  markTriangles(positions, index, heightAt) {
    const c = this.cfg;
    const n = index ? index.length : positions.length / 3;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = (index ? index[t] : t) * 3;
      const b = (index ? index[t + 1] : t + 1) * 3;
      const d = (index ? index[t + 2] : t + 2) * 3;
      const ax = positions[a];
      const ay = positions[a + 1];
      const az = positions[a + 2];
      const ux = positions[b] - ax;
      const uy = positions[b + 1] - ay;
      const uz = positions[b + 2] - az;
      const vx = positions[d] - ax;
      const vy = positions[d + 1] - ay;
      const vz = positions[d + 2] - az;
      const ny = uz * vx - ux * vz; // twice the triangle's area as seen from above
      if (Math.abs(ny) < c.minArea * 2) continue;
      const nx = uy * vz - uz * vy;
      const nz = ux * vy - uy * vx;
      if (Math.abs(ny) < c.level * Math.hypot(nx, ny, nz)) continue;
      const mx = ax + (ux + vx) / 3;
      const mz = az + (uz + vz) / 3;
      const up = ay + (uy + vy) / 3 - heightAt(mx, mz);
      if (up < c.above[0] || up > c.above[1]) continue;
      const floor = up >= -0.05 && up <= c.floorTop && Math.abs(ny) > c.floorArea * 2 ? Math.max(0, up) : -1;
      this.fill(ax, az, ax + ux, az + uz, ax + vx, az + vz, floor);
    }
  }

  // The squares whose centres are inside the triangle (seen from above).
  fill(ax, az, bx, bz, cx, cz, floor = -1) {
    const s = this.cfg.cell;
    const i0 = Math.floor(Math.min(ax, bx, cx) / s);
    const i1 = Math.floor(Math.max(ax, bx, cx) / s);
    const j0 = Math.floor(Math.min(az, bz, cz) / s);
    const j1 = Math.floor(Math.max(az, bz, cz) / s);
    if ((i1 - i0) * (j1 - j0) > this.cfg.maxCells) return; // not a building: a set's backdrop, a lake of fog
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) * s;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * s;
        const e0 = (bx - ax) * (z - az) - (bz - az) * (x - ax);
        const e1 = (cx - bx) * (z - bz) - (cz - bz) * (x - bx);
        const e2 = (ax - cx) * (z - cz) - (az - cz) * (x - cx);
        if (!((e0 >= 0 && e1 >= 0 && e2 >= 0) || (e0 <= 0 && e1 <= 0 && e2 <= 0))) continue;
        const key = this.key(i, j);
        this.cells.set(key, Math.max(this.cells.get(key) ?? -1, floor));
      }
    }
  }

  // Every solid mesh standing in the scene. skip: groups to leave out (the ground itself, the sky).
  survey(scene, heightAt, skip = []) {
    const out = new Set(skip);
    const v = new THREE.Vector3();
    const box = new THREE.Box3();
    const visit = (o) => {
      if (out.has(o)) return;
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry?.getAttribute('position') && !o.material?.isShaderMaterial && !o.material?.transparent) {
        const pos = o.geometry.getAttribute('position');
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        o.updateWorldMatrix(true, false);
        box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        const wide = (box.max.x - box.min.x) * (box.max.z - box.min.z) > this.cfg.minArea * 2;
        const near = wide && box.min.y - heightAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2) < 12;
        if (near) {
          const world = new Float32Array(pos.count * 3);
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
            world[i * 3] = v.x;
            world[i * 3 + 1] = v.y;
            world[i * 3 + 2] = v.z;
          }
          this.markTriangles(world, o.geometry.index?.array ?? null, heightAt);
        }
      }
      for (const k of o.children) visit(k);
    };
    for (const o of scene.children) visit(o);
  }
}
