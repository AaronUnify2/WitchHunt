// Nov 24 (Aaron: the Hanged at the Pruitts' plot). Dec 9 (the Act One rework): the tree is the enemy: each swings on a
// rope from its own limb. Dec 22 (his pick): shoot the rope and it drops; finish it on the ground before it's back up.
import { describe, it, expect } from 'vitest';
import { Hanged, turnToward } from '../src/ai/Hanged.js';
import { buildFamilyCemetery } from '../src/render/familyCemeteryModel.js';
import { hasPlaceholder } from '../src/audio/Sfx.js';
import { config } from '../src/config.js';

const cfg = config.familyPlot.hanged;
const W = config.familyPlot.tree;
const flat = { heightAt: () => 0 };
const DEG = Math.PI / 180;

function rig() {
  const player = { position: { x: 0, z: -30 }, yaw: 0, velocity: { x: 0, z: 0 } };
  const hurt = [];
  const events = [];
  const sounds = [];
  const combat = { weapons: { extraTargets: [] }, hurtPlayer: (a) => hurt.push(a) };
  const H = new Hanged(cfg, { player, combat, colliders: null, ground: flat, bus: { emit: (e, d) => events.push([e, d]) }, rng: { next: () => 0.5 }, makeBody: null, sfx: (n) => sounds.push(n) });
  const knots = W.limbs.map((L) => ({ x: Math.sin(L.yaw * DEG) * L.reach, y: L.y, z: Math.cos(L.yaw * DEG) * L.reach }));
  H.hang(knots, { x: 0, z: 0 }, ['hangedA', 'hangedB', 'hangedC', 'hangedD']);
  const step = (s) => {
    for (let t = 0; t < s; t += 1 / 30) H.update(1 / 30);
  };
  const named = (e) => events.filter(([n]) => n === e);
  return { H, player, hurt, events, named, sounds, combat, step };
}

// Wake them all and let them get up to their perches.
function awake() {
  const r = rig();
  r.player.position = { x: 0, z: -(cfg.wakeAt + 20) };
  r.H.wake();
  r.step(cfg.dropEvery * 4 + cfg.snapSeconds + 2.5);
  return r;
}

describe('the Hanged (Dec 9: the tree is the enemy)', () => {
  it('four hang on their ropes, feet off the ground; the bodies and the ropes are targets', () => {
    const { H, combat } = rig();
    expect(H.list).toHaveLength(4);
    for (const h of H.list) {
      expect(h.state).toBe('hang');
      expect(h.y).toBeCloseTo(cfg.feetUp);
      expect(h.rope).toHaveLength(cfg.rope.pieces);
      expect(h.rope.every((q) => q.targetable)).toBe(true);
      // Its pieces run the whole way, from its knot down to over its head.
      const top = Math.max(...h.rope.map((q) => q.y + q.height));
      const foot = Math.min(...h.rope.map((q) => q.y));
      expect(top).toBeGreaterThan(h.knot.y - 0.2);
      expect(foot).toBeGreaterThan(h.end.y);
      expect(foot).toBeLessThan(h.end.y + 0.6);
    }
    expect(combat.weapons.extraTargets).toEqual([H.target, H.ropeTarget]);
  });

  it('wake one by one when Tom comes within wakeAt, and go up their ropes into the tree (they never drop)', () => {
    const { H, player, step } = rig();
    step(1);
    expect(H.woken).toBe(false);
    player.position.z = -(cfg.wakeAt - 1);
    step(0.1);
    expect(H.woken).toBe(true);
    expect(H.list.filter((h) => h.state !== 'hang')).toHaveLength(1);
    // (Tom backs well off so they stay up there.)
    player.position.z = -40;
    step(cfg.dropEvery * 4 + cfg.snapSeconds + 2.5);
    for (const h of H.list) {
      expect(h.state).toBe('perch');
      expect(h.end.y).toBeCloseTo(h.knot.y - cfg.rope.perch, 0);
    }
  });

  it('swoops at him within its rope\'s reach, dangles by him and claws', () => {
    const { H, player, hurt, named, step } = awake();
    const h = H.list[0];
    player.position = { x: h.knot.x * 2.2, z: h.knot.z * 2.2 }; // out past its heart, well within reach
    expect(H.inReach(h)).toBe(true);
    H.debris.length = 0; // (what they threw while he was out of reach)
    hurt.length = 0;
    // (Each waits its own while on its perch first.)
    let dangled = false;
    for (let t = 0; t < 8 && !(dangled && hurt.length); t += 0.1) {
      step(0.1);
      dangled ||= H.list.some((x) => x.state === 'dangle');
    }
    expect(named('hanged:swoop').length).toBeGreaterThan(0);
    expect(dangled).toBe(true);
    expect(hurt.length).toBeGreaterThan(0);
    expect(hurt.every((d) => d === cfg.damage || d === cfg.swoop.damage)).toBe(true);
    // Never further from its heart than its rope.
    for (const x of H.list) expect(Math.hypot(x.end.x - x.knot.x, x.end.y - x.knot.y, x.end.z - x.knot.z)).toBeLessThanOrEqual(cfg.rope.max + 1e-6);
  });

  it('he backs off past the rope\'s reach as it dangles: it is yanked back up', () => {
    const { H, player, step } = awake();
    const h = H.list[0];
    player.position = { x: h.knot.x * 2.2, z: h.knot.z * 2.2 };
    for (let t = 0; t < 8 && h.state !== 'dangle'; t += 0.05) step(0.05);
    expect(h.state).toBe('dangle');
    const n = Math.hypot(h.knot.x, h.knot.z);
    player.position = { x: (h.knot.x / n) * 30, z: (h.knot.z / n) * 30 };
    step(0.1);
    expect(h.state).toBe('reel');
    expect(h.yanked).toBe(true);
  });

  it('on its rope nothing hurts it: it shrugs a shot off, and the green runs up its rope', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -40 };
    const h = H.list[1];
    expect(h.shrugs).toBe(true); // no hit marker
    h.takeHit(10, 'head', null, { x: h.x, y: h.y + 1.6, z: h.z }, { x: 0, y: 1.7, z: -40 });
    expect(h.alive).toBe(true);
    expect(h.hp).toBe(cfg.ground.hp);
    expect(h.pulse).toBe(0);
    expect(named('hanged:shrugged')).toHaveLength(1);
    expect(Math.hypot(h.kick.x, h.kick.z)).toBeGreaterThan(0); // it swings
    step(cfg.rope.pulse + 0.1);
    expect(h.pulse).toBe(-1);
    // Enough of them fray the rope through anyway.
    for (let i = 0; i < 6; i++) h.takeHit(50, 'body');
    expect(h.state).toBe('drop');
  });

  it('its rope shot through: it drops, and lies there; hurt on the ground, it dies there', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -40 };
    const h = H.list[2];
    h.rope[4].takeHit(cfg.rope.hp - 1);
    expect(h.state).toBe('perch');
    h.rope[4].takeHit(2);
    expect(h.state).toBe('drop');
    expect(h.rope.every((q) => q.owner === h)).toBe(true);
    step(1.6);
    expect(h.state).toBe('stun');
    expect(h.y).toBeCloseTo(0);
    expect(h.height).toBeLessThan(1);
    expect(h.shrugs).toBe(false);
    expect(h.rope.some((q) => q.targetable)).toBe(false);
    expect(named('hanged:cut')).toHaveLength(1);
    expect(named('hanged:landed')).toHaveLength(1);
    expect(h.takeHit(cfg.ground.hp - 1, 'body')).toBe(false);
    expect(h.takeHit(2, 'body')).toBe(true);
    expect(h.alive).toBe(false);
    expect(named('hanged:killed')).toHaveLength(1);
    step(1);
    expect(h.state).toBe('dead');
  });

  it('left on the ground it crawls back under its limb, to the noose come down for it, and goes up again, as hurt as it was', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -40 };
    const h = H.list[0];
    h.end.x = -h.knot.x; // cut down on the far side of the trunk: it goes round
    h.end.z = -h.knot.z;
    h.rope[0].takeHit(cfg.rope.hp);
    step(1.6);
    h.takeHit(10, 'body');
    let near = Infinity;
    let t = 0;
    for (; t < 15 && !named('hanged:retied').length; t += 0.1) {
      step(0.1);
      near = Math.min(near, Math.hypot(h.end.x, h.end.z));
    }
    expect(named('hanged:retied')).toHaveLength(1);
    expect(near).toBeGreaterThan(W.trunk[0]);
    expect(t).toBeGreaterThan(cfg.ground.stun + cfg.ground.tie); // time to finish it
    step(2);
    expect(H.onRope(h)).toBe(true);
    expect(h.end.y).toBeGreaterThan(4);
    expect(h.hp).toBe(cfg.ground.hp - 10);
    expect(h.ropeHp).toBe(cfg.rope.hp); // a new rope
  });

  // Dec 23 (Aaron: "a little too hard. I think these things need about 1/5 of the amount of health that they have").
  it('any one hit parts a rope, two rifle rounds to the body do, and one on the ground finishes it', () => {
    const rifle = config.weapons.rifle.damage;
    expect(cfg.rope.hp).toBeLessThanOrEqual(config.weapons.pistol.damage);
    expect(Math.ceil(cfg.rope.hp / (rifle * cfg.rope.bodyShare))).toBeLessThanOrEqual(2);
    expect(cfg.ground.hp).toBeLessThanOrEqual(rifle);
    expect(cfg.ground.hp).toBe(110 / 5);
  });

  it('straight under its limb there are still seconds enough to finish it', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -40 };
    const h = H.list[3];
    h.rope[0].takeHit(cfg.rope.hp);
    let down = 0;
    for (let t = 0; t < 15 && !named('hanged:retied').length; t += 0.05) {
      step(0.05);
      if (!h.shrugs) down += 0.05;
    }
    expect(down).toBeGreaterThan(3);
  });

  it('out of every rope\'s reach: they throw debris down at him', () => {
    const { H, player, hurt, named, step } = awake();
    player.position = { x: 0, z: -20 };
    step(cfg.debris.every[1] + cfg.debris.flight + 0.5);
    expect(named('hanged:throw').length).toBeGreaterThan(0);
    expect(hurt).toContain(cfg.debris.damage);
  });

  it('all four dead: allDead, and the save knows which', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -1 };
    step(0.05);
    for (const h of H.list) h.rope[0].takeHit(cfg.rope.hp);
    step(1.6);
    for (const h of H.list) h.takeHit(cfg.ground.hp, 'body');
    expect(named('hanged:allDead')).toHaveLength(1);
    expect(H.deadIndices().sort()).toEqual([0, 1, 2, 3]);
    H.hang(H.list.map((h) => h.knot), { x: 0, z: 0 }, ['hangedA'], [0, 2]);
    expect(H.list.map((h) => h.i)).toEqual([1, 3]);
  });

  it('turns the short way', () => {
    expect(Math.cos(turnToward(3, -3, 10))).toBeCloseTo(Math.cos(-3)); // the same heading (a full turn on)
    expect(turnToward(3, -3, 10) - 3).toBeCloseTo(2 * Math.PI - 6); // the short way: across the wrap
    expect(turnToward(0, 1, 0.2)).toBeCloseTo(0.2);
  });

  it('every sound it makes has a placeholder', () => {
    for (const n of ['ropeCreak', 'ropeSnap', 'bodyThud', 'hangedSnarl', 'branchThrash']) expect(hasPlaceholder(n), n).toBe(true);
  });
});

describe('the family plot (Dec 22: a big, tall, dead tree)', () => {
  it('builds: a knot for each Hanged, six headstones, colliders; tall, bare, and not too heavy', () => {
    const m = buildFamilyCemetery(config.familyPlot);
    expect(m.knots).toHaveLength(cfg.count);
    expect(m.colliders).toHaveLength(1 + config.familyPlot.stones.length);
    for (const h of m.knots) {
      expect(h.y).toBeGreaterThan(7);
      // Each rope lets its Hanged down to a man's height and well out past its limb.
      expect(cfg.rope.max).toBeGreaterThan(h.y - 1.5 + 3);
      // And under it, where it lands and is hoisted from, there's no headstone.
      for (const s of config.familyPlot.stones) expect(Math.hypot(s[0] - h.x, s[1] - h.z)).toBeGreaterThan(0.6);
    }
    const g = m.group.children[0].geometry;
    expect(g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).toBeTruthy();
    expect(g.boundingBox.max.y).toBeGreaterThan(15);
    expect(g.boundingBox.max.y).toBeLessThan(24);
    expect(g.getAttribute('position').count / 3).toBeLessThan(16000);
    for (const s of config.familyPlot.stones) expect(Math.hypot(s[0] - 2.5, s[1] - 1.5)).toBeGreaterThan(1.5);
    m.dispose();
  });
});
