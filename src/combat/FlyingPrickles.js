// The prickle zombie's prickles once they're off it (Dec 23; ai/prickles.js): thrown in a fan, they fly slowly enough to
// see, hurt Tom if they reach him, and otherwise stick in whatever's solid (a trunk, a wall, a rock, the ground) and stay a
// while; the ones shot off it tumble to the ground. Logic only: `list` is what's drawn (render/prickles.js).
//
// One: { x, y, z, vx, vy, vz (m/s), dx, dy, dz (the way it points), long, thick (metres), state: 'fly' | 'stuck' |
// 'chip', t (seconds in it), size (1, shrinking to 0 at the end) }.

import { rayBlockers } from './hitscan.js';
import { FLAT_GROUND } from '../world/collision.js';
import { fan } from '../ai/prickles.js';

export class FlyingPrickles {
  // colliders: { query(x, z, r, out) }; ground: { heightAt, rayDistance }; tom(): { x, y (his feet), z, eyeY, up (can he be
  // hit) }; onHit(damage, from): one's reached him; onStick(at): one's stuck in something.
  constructor(cfg, { colliders, ground = FLAT_GROUND, tom, onHit, onStick, rand = Math.random }) {
    Object.assign(this, { cfg, colliders, ground, tom, onHit, onStick, rand });
    this.list = [];
    this.near = [];
    this.origin = { x: 0, y: 0, z: 0 };
    this.dir = { x: 0, y: 0, z: 0 };
  }

  add(one) {
    if (this.list.length >= this.cfg.pool) this.list.splice(Math.max(0, this.list.findIndex((p) => p.state !== 'fly')), 1); // (the oldest that's landed makes room)
    this.list.push({ t: 0, size: 1, ...one });
  }

  // zombie's volley ({ count, x, z: where Tom was as it whipped its arm round }).
  throw(zombie, volley) {
    const c = this.cfg.throw;
    const s = Math.sin(zombie.facing);
    const k = Math.cos(zombie.facing);
    const from = { x: zombie.x + s * 0.8 - k * 0.5, y: zombie.y + 1.45, z: zombie.z + k * 0.8 + s * 0.5 };
    const tom = this.tom();
    const to = { x: volley.x, y: tom.y + (tom.eyeY - tom.y) * 0.72, z: volley.z };
    for (const v of fan(from, to, volley.count, c, this.rand)) {
      const n = Math.hypot(v.vx, v.vy, v.vz);
      this.add({ ...from, ...v, dx: v.vx / n, dy: v.vy / n, dz: v.vz / n, long: 0.3 + this.rand() * 0.08, thick: 0.036, state: 'fly', by: zombie });
    }
  }

  // One snapped off it: at, and the way it was pointing.
  chip(x, y, z, dx, dy, dz, long, thick) {
    const r = () => (this.rand() - 0.5) * 2;
    this.add({ x, y, z, vx: dx * 2.6 + r(), vy: dy * 1.5 + 2 + r() * 0.8, vz: dz * 2.6 + r(), dx, dy, dz, sx: r() * 9, sz: r() * 9, long, thick, state: 'chip' });
  }

  update(dt) {
    const c = this.cfg;
    let n = 0;
    for (const p of this.list) {
      p.t += dt;
      if (p.state === 'fly') this.fly(p, dt);
      else if (p.state === 'chip') this.tumble(p, dt);
      const life = p.state === 'stuck' ? c.stuckSeconds : p.state === 'chip' ? c.chipSeconds : c.throw.airSeconds;
      p.size = p.state === 'fly' ? 1 : Math.min(1, Math.max(0, (life - p.t) / 0.6));
      if (p.t < life && !p.gone) this.list[n++] = p;
    }
    this.list.length = n;
  }

  fly(p, dt) {
    const c = this.cfg.throw;
    p.vy -= c.gravity * dt;
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const step = speed * dt;
    const { origin, dir } = this;
    Object.assign(origin, { x: p.x, y: p.y, z: p.z });
    Object.assign(dir, { x: p.vx / speed, y: p.vy / speed, z: p.vz / speed });
    Object.assign(p, { dx: dir.x, dy: dir.y, dz: dir.z });
    const near = this.colliders?.query(p.x + (p.vx * dt) / 2, p.z + (p.vz * dt) / 2, step / 2 + 1, this.near) ?? [];
    const stop = rayBlockers(origin, dir, near, step, this.ground);
    // Tom's in the way first?
    const tom = this.tom();
    if (tom.up) {
      const ahead = Math.max(0, Math.min(stop, (tom.x - p.x) * dir.x + (tom.z - p.z) * dir.z));
      const y = p.y + dir.y * ahead;
      if (Math.hypot(p.x + dir.x * ahead - tom.x, p.z + dir.z * ahead - tom.z) < c.radius && y > tom.y && y < tom.eyeY + 0.15) {
        p.gone = true;
        this.onHit?.(c.damage * (p.by ? p.by.attackDamage / c.baseDamage : 1), p.by ?? p);
        return;
      }
    }
    p.x += dir.x * stop;
    p.y += dir.y * stop;
    p.z += dir.z * stop;
    if (stop >= step) return;
    // Stuck in it (not in a car: that drives off).
    if (near.some((b) => b.vehicle && !b.off && Math.hypot(b.x - p.x, b.z - p.z) < (b.r ?? 1) + 0.1)) {
      Object.assign(p, { state: 'chip', t: 0, vx: -p.vx * 0.1, vy: 1.5, vz: -p.vz * 0.1, sx: 6, sz: -5 });
      return;
    }
    p.state = 'stuck';
    p.t = 0;
    this.onStick?.(p);
  }

  // Broken off: end over end, then lying where it fell.
  tumble(p, dt) {
    const floor = this.ground.heightAt(p.x, p.z) + 0.015;
    if (p.y <= floor && p.vy <= 0) {
      p.y = floor;
      p.dy = 0;
      return;
    }
    p.vy -= 9.8 * dt;
    p.x += p.vx * dt;
    p.y = Math.max(floor, p.y + p.vy * dt);
    p.z += p.vz * dt;
    const a = (p.sx ?? 5) * dt;
    const [dx, dy] = [p.dx * Math.cos(a) - p.dy * Math.sin(a), p.dx * Math.sin(a) + p.dy * Math.cos(a)];
    const b = (p.sz ?? 5) * dt;
    p.dx = dx;
    p.dy = dy * Math.cos(b) - p.dz * Math.sin(b);
    p.dz = dy * Math.sin(b) + p.dz * Math.cos(b);
  }

  clear() {
    this.list.length = 0;
  }
}
