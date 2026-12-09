// Nov 24 (Aaron: the Hanged at the Pruitts' plot). Dec 9 (the Act One rework, his picks): the tree is the enemy:
// each swings on a rope from its own heart in the willow; shots wound it, its heart kills it.
import { describe, it, expect } from 'vitest';
import { Hanged, turnToward } from '../src/ai/Hanged.js';
import { buildFamilyCemetery } from '../src/render/familyCemeteryModel.js';
import { hasPlaceholder } from '../src/audio/Sfx.js';
import { config } from '../src/config.js';

const cfg = config.familyPlot.hanged;
const W = config.familyPlot.willow;
const flat = { heightAt: () => 0 };
const DEG = Math.PI / 180;

function rig() {
  const player = { position: { x: 0, z: -30 }, yaw: 0, velocity: { x: 0, z: 0 } };
  const hurt = [];
  const events = [];
  const sounds = [];
  const combat = { weapons: { extraTargets: [] }, hurtPlayer: (a) => hurt.push(a) };
  const H = new Hanged(cfg, { player, combat, colliders: null, ground: flat, bus: { emit: (e, d) => events.push([e, d]) }, rng: { next: () => 0.5 }, makeBody: null, sfx: (n) => sounds.push(n) });
  const hearts = W.limbs.map((L) => ({ x: Math.sin(L.yaw * DEG) * L.reach, y: L.y, z: Math.cos(L.yaw * DEG) * L.reach }));
  H.hang(hearts, { x: 0, z: 0 }, ['hangedA', 'hangedB', 'hangedC', 'hangedD']);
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
  it('four hang under their hearts in the willow, feet off the ground; bodies and hearts are targets, the ropes are not', () => {
    const { H, combat } = rig();
    expect(H.list).toHaveLength(4);
    for (const h of H.list) {
      expect(h.state).toBe('hang');
      expect(h.y).toBeCloseTo(cfg.feetUp);
      expect(h.heart.y).toBeGreaterThan(h.end.y);
      expect(h.rope).toBeUndefined(); // can't be cut: bullets pass through
    }
    expect(combat.weapons.extraTargets).toEqual([H.target, H.heartTarget]);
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

  it('shots never kill it: at woundAt it goes up to its heart, which opens while it heals; then it shuts', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -40 };
    const h = H.list[1];
    h.takeHit(cfg.woundAt + 500, 'head');
    expect(h.alive).toBe(true);
    expect(h.state).toBe('heal');
    expect(h.targetable).toBe(false);
    step(cfg.rope.perch / cfg.rope.reel + 0.4);
    expect(h.heart.open).toBe(true);
    expect(named('hanged:heartOpen')).toHaveLength(1);
    step(cfg.heal.seconds + 0.1);
    expect(h.heart.open).toBe(false);
    expect(h.wound).toBe(0);
    expect(h.targetable).toBe(true);
  });

  it('its heart: no use from outside the canopy; from under it, an open heart shot through kills its Hanged', () => {
    const { H, player, named, step } = awake();
    const h = H.list[2];
    h.takeHit(cfg.woundAt, 'body');
    step(cfg.rope.perch / cfg.rope.reel + 0.4);
    expect(h.heart.open).toBe(true);
    // From outside: not a target, and a hit does nothing.
    player.position = { x: 0, z: -(cfg.hearts.canopy + 3) };
    step(0.05);
    expect(h.heart.targetable).toBe(false);
    expect(h.heart.takeHit(999)).toBe(false);
    expect(h.alive).toBe(true);
    // Under the canopy.
    player.position = { x: 0, z: -2 };
    step(0.05);
    expect(h.heart.targetable).toBe(true);
    expect(h.heart.takeHit(cfg.hearts.hp)).toBe(true);
    expect(h.alive).toBe(false);
    expect(h.heart.alive).toBe(false);
    expect(named('hanged:killed')).toHaveLength(1);
    step(2);
    expect(h.state).toBe('dead');
  });

  it('the second way: heavy fire on a shut heart from under the canopy cracks it open for good', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -2 };
    step(0.05);
    const h = H.list[3];
    expect(h.heart.open).toBe(false);
    h.heart.takeHit(cfg.hearts.shell - 1);
    expect(h.heart.open).toBe(false);
    h.heart.takeHit(2);
    expect(h.heart.open).toBe(true);
    expect(named('hanged:heartOpen')[0][1].forced).toBe(true);
    // It stays open through a heal.
    h.takeHit(cfg.woundAt, 'body');
    step(cfg.rope.perch / cfg.rope.reel + cfg.heal.seconds + 0.6);
    expect(h.heart.open).toBe(true);
    h.heart.takeHit(cfg.hearts.hp);
    expect(h.alive).toBe(false);
  });

  it('out of every rope\'s reach: they throw debris down at him, and their wounds heal', () => {
    const { H, player, hurt, named, step } = awake();
    player.position = { x: 0, z: -20 };
    const h = H.list[0];
    h.wound = 100;
    step(cfg.debris.every[1] + cfg.debris.flight + 0.5);
    expect(named('hanged:throw').length).toBeGreaterThan(0);
    expect(hurt).toContain(cfg.debris.damage);
    expect(h.wound).toBeLessThan(100);
  });

  it('all four dead: allDead, and the save knows which', () => {
    const { H, player, named, step } = awake();
    player.position = { x: 0, z: -1 };
    step(0.05);
    for (const h of H.list) {
      h.heart.takeHit(cfg.hearts.shell);
      h.heart.takeHit(cfg.hearts.hp);
    }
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

describe('the family plot (Dec 9: the willow)', () => {
  it('builds: the willow with a heart\'s nest for each Hanged, six headstones, colliders', () => {
    const m = buildFamilyCemetery(config.familyPlot);
    expect(m.hearts).toHaveLength(W.limbs.length);
    expect(m.hearts.length).toBeGreaterThanOrEqual(cfg.count);
    expect(m.canopy).toBe(W.curtain[1]);
    expect(m.colliders).toHaveLength(1 + config.familyPlot.stones.length);
    // The hearts sit within the canopy, high up; the sigil goes in at (2.5, 1.5): clear of the stones.
    for (const h of m.hearts) {
      expect(Math.hypot(h.x, h.z)).toBeLessThan(cfg.hearts.canopy);
      expect(h.y).toBeGreaterThan(5);
    }
    for (const s of config.familyPlot.stones) expect(Math.hypot(s[0] - 2.5, s[1] - 1.5)).toBeGreaterThan(1.5);
    m.dispose();
  });
});
