// The weapon in hand (Dec 22; docs/PART_ONE_AUDIT.md G2, M4, W10, W11): Tom's hands on every weapon
// (player/hands.js, Arms.js), the sprint, the trail, the bolt and pump (gunMotion.js), spent cases.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { buildHand, buildSleeve, heldDistance, wrapFinger, wrapThumb, handFrame } from '../src/player/hands.js';
import { Arms, reloadReach, shaftTurn } from '../src/player/Arms.js';
import { stepLower, gunCanDrop, GunLag, boltPose, pumpBack } from '../src/player/gunMotion.js';
import { SpentCases, stepCase } from '../src/player/SpentCases.js';

const vm = config.viewModel;
const look = vm.hands;
const still = { zoom: 0, drop: 0, pump: 0, bolt: null, reload: null };

function arms() {
  const root = new THREE.Group();
  return { root, arms: new Arms(look, root, new THREE.MeshBasicMaterial()) };
}

describe('hands', () => {
  it('has a hold for every weapon he can have in hand', () => {
    const held = Object.entries(config.weapons).filter(([, w]) => w && typeof w === 'object' && w.kind && w.kind !== 'none').map(([id]) => id);
    for (const id of held) expect(look.holds[id], id).toBeTruthy();
  });

  it('builds clean geometry, the wrist at the origin', () => {
    for (const side of ['right', 'left']) {
      const { geometry } = buildHand({ ...look.holds.rifle[side], side }, look);
      for (const name of ['position', 'normal', 'color']) expect([...geometry.attributes[name].array].every(Number.isFinite), name).toBe(true);
      geometry.computeBoundingSphere();
      expect(geometry.boundingSphere.radius).toBeLessThan(0.13); // a hand, not an explosion
      expect(geometry.index.count / 3).toBeLessThan(3000);
      geometry.dispose();
    }
    expect([...buildSleeve(look, 'left').attributes.position.array].every(Number.isFinite)).toBe(true);
  });

  it('curls a finger round something, and further round nothing', () => {
    const f = { at: [0, 0, -0.09], bones: [0.045, 0.03, 0.022], r: 0.011, splay: 0 };
    const rod = [{ rod: [-1, -0.032, -0.07, 1, -0.032, -0.07, 0.016] }];
    const sum = (c) => c[0] + c[1] + c[2];
    const round = wrapFinger(f, (x, y, z) => heldDistance(rod, x, y, z));
    expect(sum(round)).toBeGreaterThan(1.5);
    expect(sum(round)).toBeLessThan(sum(wrapFinger(f, () => 1)));
  });

  it('closes the thumb on what it holds, backs it out of it, and can be told to leave it be', () => {
    const at = new THREE.Vector3(-0.03, 0, -0.03);
    const dirs = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)];
    const rod = (y) => [{ rod: [-1, y, -0.12, 1, y, -0.12, 0.016] }];
    const free = (y) => (px, py, pz) => heldDistance(rod(y), px, py, pz);
    const tip = (y, limit) => wrapThumb(at, dirs, free(y), limit)[3];
    const straight = tip(-0.045, 0);
    expect(straight.y).toBeCloseTo(0);
    const closed = tip(-0.045);
    expect(closed.y).toBeLessThan(-0.008); // down toward the rod below it
    expect(heldDistance(rod(-0.045), closed.x, closed.y, closed.z)).toBeLessThan(0.02); // and on it, near enough
    const inside = heldDistance(rod(-0.012), straight.x, straight.y, straight.z);
    const out = tip(-0.012);
    expect(heldDistance(rod(-0.012), out.x, out.y, out.z)).toBeGreaterThan(inside);
  });

  // A wrist bent far over is what looked out of proportion (Dec 22): held or aimed, no hold asks it of him.
  it('never bends a wrist further than a wrist goes', () => {
    const { arms: a } = arms();
    const fore = new THREE.Vector3();
    for (const id of Object.keys(look.holds)) {
      for (const zoom of [0, 1]) {
        const at = (zoom ? vm.offsets[id]?.aim ?? vm.aim : vm.offsets[id]?.hip) ?? vm.hip;
        const group = new THREE.Group();
        if (at) group.position.set(at.x, at.y, at.z);
        a.update(0.016, id, group, { ...still, zoom });
        for (const side of ['right', 'left']) {
          let hold = look.holds[id][side];
          if (Array.isArray(hold)) hold = look.holds[hold[0]][side];
          const arm = a.arms[side];
          if (!hold || !arm.hand.visible) continue;
          const { ez } = handFrame({ ...hold, side });
          fore.subVectors(arm.elbow, arm.hand.position);
          expect(ez.applyQuaternion(arm.hand.quaternion).angleTo(fore) * THREE.MathUtils.RAD2DEG, `${id} ${side} ${zoom}`).toBeLessThan(60);
        }
      }
    }
    a.dispose();
  });

  it("a left hand's axes mirror a right's", () => {
    const h = { at: [0, 0, 0], palm: [0, 1, 0], fingers: [0, 0, -1] };
    const r = handFrame({ ...h, side: 'right' });
    const l = handFrame({ ...h, side: 'left' });
    expect(l.ex.x).toBeCloseTo(-r.ex.x);
    expect(l.ez.z).toBeCloseTo(r.ez.z);
  });

  // Aiming: nothing of his hands or sleeves on or above the line to the target.
  it('stays under the sights when aiming', () => {
    const { arms: a } = arms();
    const p = new THREE.Vector3();
    for (const id of ['rifle', 'shotgun', 'pistol', 'smg', 'autoShotgun']) {
      const aim = vm.offsets[id]?.aim ?? vm.aim;
      const group = new THREE.Group();
      group.position.set(aim.x, aim.y, aim.z);
      a.update(0.016, id, group, { ...still, zoom: 1 });
      for (const { hand, sleeve } of Object.values(a.arms)) {
        for (const m of [hand, sleeve]) {
          m.updateMatrix();
          const pos = m.geometry.attributes.position;
          let top = -Infinity;
          for (let i = 0; i < pos.count; i++) {
            p.fromBufferAttribute(pos, i).applyMatrix4(m.matrix);
            if (p.z < -0.05) top = Math.max(top, p.y / -p.z);
          }
          expect(top, id).toBeLessThan(-0.03); // about 2 degrees under the crosshair, at least
        }
      }
    }
    a.dispose();
  });

  it('hides with the weapon, and with nothing in hand', () => {
    const { arms: a } = arms();
    const g = new THREE.Group();
    a.update(0.016, 'rifle', g, still);
    expect(a.arms.left.hand.visible).toBe(true);
    g.visible = false;
    a.update(0.016, 'rifle', g, still);
    expect(a.arms.left.hand.visible || a.arms.right.sleeve.visible).toBe(false);
    g.visible = true;
    a.update(0.016, 'hands', g, still);
    expect(a.arms.left.hand.visible).toBe(false);
    a.dispose();
  });

  it('the left hand slides with the pump, and goes for a magazine and comes back', () => {
    const { arms: a } = arms();
    const g = new THREE.Group();
    a.update(0.016, 'shotgun', g, still);
    const z = a.arms.left.hand.position.z;
    a.update(0.016, 'shotgun', g, { ...still, pump: 0.08 });
    expect(a.arms.left.hand.position.z).toBeCloseTo(z + 0.08);
    const there = reloadReach(0.45, 'magazine');
    expect(there.belt).toBeGreaterThan(0.95);
    for (const p of [0, 1]) expect(reloadReach(p, 'magazine')).toMatchObject({ load: 0, belt: 0 });
    a.dispose();
  });

  it('a fist turns round a shaft the short way, so far and no further', () => {
    expect(shaftTurn(1, 0, 0, 1, 0, 0, 2)).toBeCloseTo(Math.PI / 2);
    expect(shaftTurn(-1, 0.1, -1, -0.1, 0, 0, 2)).toBeCloseTo(0.2, 1);
    expect(shaftTurn(1, 0, -1, 0.01, 0, 0, 1.5)).toBeCloseTo(1.5);
  });
});

describe('sprinting', () => {
  const player = { sprinting: true, onGround: true, speed: config.player.walkSpeed * config.player.sprintMultiplier, cfg: config.player };
  const weapons = { aiming: false, zoom: 0, state: { reloading: false }, shotTime: Infinity, swingTime: Infinity };
  const sp = vm.sprintPose;

  it('lowers the gun in about 0.15 s and brings it back faster', () => {
    let k = 0;
    let t = 0;
    for (; k < 1; t += 1 / 60) k = stepLower(k, true, 1 / 60, sp);
    expect(t).toBeLessThan(0.2);
    let up = 0;
    for (; k > 0; up += 1 / 60) k = stepLower(k, false, 1 / 60, sp);
    expect(up).toBeLessThan(t);
  });

  it('only when nothing needs it', () => {
    expect(gunCanDrop(player, weapons, sp)).toBe(true);
    expect(gunCanDrop({ ...player, sprinting: false }, weapons, sp)).toBe(false);
    expect(gunCanDrop({ ...player, speed: 0 }, weapons, sp)).toBe(false); // against a wall
    expect(gunCanDrop(player, { ...weapons, aiming: true }, sp)).toBe(false);
    expect(gunCanDrop(player, { ...weapons, shotTime: 0 }, sp)).toBe(false);
    expect(gunCanDrop(player, { ...weapons, swingTime: 0.1 }, sp)).toBe(false);
    expect(gunCanDrop(player, { ...weapons, state: { reloading: true } }, sp)).toBe(false);
  });
});

describe('the gun trailing the view', () => {
  const dt = 1 / 60;
  it('drags behind a turn, clamped, and springs back', () => {
    const lag = new GunLag(vm.lag);
    lag.step(0, 0, dt);
    for (let i = 1; i <= 12; i++) lag.step(i * 0.05, 0, dt);
    expect(lag.yaw).toBeLessThan(-0.02);
    expect(Math.abs(lag.yaw)).toBeLessThanOrEqual(vm.lag.maxYaw + 1e-6);
    for (let i = 0; i < 90; i++) lag.step(0.6, 0, dt);
    expect(Math.abs(lag.yaw)).toBeLessThan(0.001);
  });

  it('ignores a teleport, and a turn through due north', () => {
    const lag = new GunLag(vm.lag);
    lag.step(0, 0, dt);
    lag.step(2.5, 0, dt);
    expect(lag.yaw).toBe(0);
    lag.reset();
    lag.step(Math.PI - 0.01, 0, dt);
    lag.step(-Math.PI + 0.01, 0, dt); // 0.02 further on, not a whole turn back
    expect(lag.yaw).toBeLessThan(0);
    expect(lag.yaw).toBeGreaterThan(-0.01);
  });

  it('stays steady on slow frames', () => {
    const lag = new GunLag(vm.lag);
    for (let i = 0; i < 60; i++) lag.step(i * 0.3, 0, 0.1);
    expect(Math.abs(lag.yaw)).toBeLessThan(0.3);
  });
});

describe('the bolt and the pump', () => {
  it('lifts, draws back, shuts and is home before the next shot; his hand is on it throughout', () => {
    const out = {};
    for (let u = 0; u <= 1; u += 0.02) {
      const b = boltPose(u, 1, vm.bolt, out);
      if (b.back > 0) expect(b.lift).toBeCloseTo(1);
      if (b.lift > 0) expect(b.hand).toBeCloseTo(1);
    }
    expect(boltPose(vm.bolt.open, 1, vm.bolt, out).back).toBeCloseTo(1);
    for (const t of [0, 1, Infinity]) expect(boltPose(t, 1, vm.bolt, out)).toEqual({ hand: 0, lift: 0, back: 0 });
  });

  it('pumps once, inside the time between shots', () => {
    expect(pumpBack(0, vm.pump)).toBe(0);
    expect(pumpBack(vm.pump.back, vm.pump)).toBeCloseTo(1);
    expect(pumpBack(Infinity, vm.pump)).toBe(0);
    expect(vm.pump.home).toBeLessThan(config.weapons.shotgun.fireInterval);
  });
});

describe('spent cases', () => {
  it('fall, bounce once, lie there and go', () => {
    const c = vm.cases;
    const s = { life: c.seconds, x: 0, y: 1.4, z: 0, vx: 1.5, vy: 1.5, vz: 0, a: 0, spin: 10, floor: 0, bounced: false, resting: false };
    let bounces = 0;
    let rested = 0;
    for (let t = 0; s.life > 0; t += 1 / 60) {
      const down = s.vy < 0;
      stepCase(s, 1 / 60, c);
      if (down && s.vy > 0) bounces++;
      if (s.resting && !rested) rested = t;
      expect(s.y).toBeGreaterThanOrEqual(0);
    }
    expect(bounces).toBe(1);
    expect(rested).toBeGreaterThan(0.5);
    expect(rested).toBeLessThan(c.seconds);
  });

  it('is drawn only while some are about, no more than the preset allows', () => {
    const scene = new THREE.Scene();
    const cases = new SpentCases(vm.cases, scene, new THREE.Color());
    const x = new THREE.Vector3(1, 0, 0);
    const y = new THREE.Vector3(0, 1, 0);
    const z = new THREE.Vector3(0, 0, 1);
    cases.warm = 0;
    cases.cap = 3;
    for (let i = 0; i < 8; i++) cases.eject('brass', { x: 0, y: 1.4, z: 0 }, x, y, z, 0, 0, 0);
    cases.update(0.016);
    expect(cases.kinds.brass.mesh.visible).toBe(true);
    expect(cases.kinds.brass.live).toBe(3);
    expect(cases.kinds.shell.mesh.visible).toBe(false);
    for (let i = 0; i < 150; i++) cases.update(0.016);
    expect(cases.kinds.brass.mesh.visible).toBe(false);
    cases.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('every gun has a port, and low quality keeps a few', () => {
    for (const [id, w] of Object.entries(config.weapons)) if (w?.kind === 'hitscan') expect(vm.cases.ports[id], id).toBeTruthy();
    for (const q of Object.values(config.quality.presets)) expect(q.spentCases).toBeLessThanOrEqual(vm.cases.pool);
  });
});
