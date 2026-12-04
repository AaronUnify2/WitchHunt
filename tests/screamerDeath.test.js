// Dec 3 (Aaron): Night 2's Screamer walks in sooner (3 screams), and its death is a cutscene: the killing blow is
// held (Zombie.lastStand), it changes (sprite only), Wyatt's shot from the tower does the kill, the witch watches.
import { describe, it, expect } from 'vitest';
import { Zombie } from '../src/ai/Zombie.js';
import { NightTwo } from '../src/encounters/NightTwo.js';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import { config } from '../src/config.js';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';

const zcfg = { health: 60, hitRadius: 0.3, height: 1.8, headBottom: 1.42, headRadius: 0.16, turnRate: 100, attackReach: 1.25, attackWindup: 0.45, attackRecover: 0.75, maxKnockback: 1.6, knockbackSpeed: 8, deathSeconds: 0.8, corpseSeconds: 20, corpseSinkSeconds: 2, hitFlashSeconds: 0.15, walkFrameRate: 1.6 };
const zombie = () => {
  const z = new Zombie(zcfg);
  z.spawn(0, 10, Math.PI, 3);
  return z;
};

describe('Zombie.lastStand', () => {
  it('takes the killing blow once if it says so', () => {
    const z = zombie();
    let asked = 0;
    z.lastStand = () => (asked++, true);
    expect(z.hit(999, 0, 0, { x: 0, z: 0 })).toBe(false);
    expect(z.alive).toBe(true);
    expect(z.health).toBe(1);
    expect(asked).toBe(1);
    expect(z.hit(999, 0, 0, { x: 0, z: 0 })).toBe(true); // once only
  });
  it('lets it die if it declines', () => {
    const z = zombie();
    z.lastStand = () => false;
    expect(z.hit(999, 0, 0, { x: 0, z: 0 })).toBe(true);
  });
});

describe("Night 2's Screamer (Dec 3)", () => {
  it('walks in after 3 screams', () => {
    expect(config.night2.screamer.maxCalls).toBe(3);
  });

  const rig = () => {
    const n = Object.create(NightTwo.prototype);
    const played = [];
    const damaged = [];
    const shots = [];
    const z = { x: 0, z: 100, y: 0, alive: true, health: 1, headBottom: 1.6, mode: 'linger' };
    Object.assign(n, {
      cfg: config, nc: config.night2, bus: { emit() {} },
      screamer: { z, held: false },
      sniper: { posted: true, spot: () => ({ x: 4, y: 7, z: 0 }), aimAt: () => true, shootAt: (t, y) => (shots.push(y), { from: { x: 4, y: 8, z: 0 }, to: { x: t.x, y, z: t.z } }) },
      station: { layout: { centre: { x: 0, z: 0 }, radius: 28 } },
      world: { ground: { heightAt: () => 0 }, map: { clearings: [{ key: 'home', x: 0, z: 0, radius: 42 }] } },
      cutscenes: { active: false, play: (id, o) => (played.push({ id, o }), true) },
      enemies: { damage: (zz, amount) => { damaged.push(amount); zz.alive = false; return true; } },
      demo: null,
    });
    return { n, z, played, damaged, shots };
  };

  it('the killing blow plays the scene: held, out of the trees onto open ground outside the fence, three anchors', () => {
    const { n, z, played } = rig();
    expect(n.killScene()).toBe(true);
    expect(played[0].id).toBe('night2.screamerDeath');
    expect(Object.keys(played[0].o.anchors).sort()).toEqual(['screamer', 'wyatt']); // Dec 4: no witch at the end
    const d = Math.hypot(z.x, z.z);
    expect(d).toBeGreaterThan(28); // outside the fence
    expect(d).toBeLessThanOrEqual(42); // inside home's clearing (out of the trees)
    expect(z.mode).toBe('held');
    expect(n.screamer.held).toBe(true);
    expect(played[0].o.anchors.wyatt.dy).toBe(7);
  });

  it("it changes (taller, thinner) and Wyatt's shot kills it", () => {
    const { n, z, damaged, shots } = rig();
    n.killScene();
    n.scene.transform = 0;
    for (let i = 0; i < 60; i++) n.updateKillScene(0.05);
    expect(z.stretch).toBeGreaterThan(1.2);
    expect(z.stretchW).toBeLessThan(0.95);
    n.wyattShot();
    expect(shots).toHaveLength(1);
    expect(damaged).toHaveLength(1);
    expect(z.alive).toBe(false);
  });

  it('skipped before the shot, it still dies; no scene without Wyatt on the tower', () => {
    const a = rig();
    a.n.killScene();
    a.n.endKillScene();
    expect(a.z.alive).toBe(false);
    expect(a.n.screamer.held).toBe(false);
    const b = rig();
    b.n.sniper.posted = false;
    expect(b.n.killScene()).toBe(false);
  });
});

describe('night2.screamerDeath (Dec 3)', () => {
  const c = cutscenes.cutscenes.find((x) => x.id === 'night2.screamerDeath');
  const tr = (p) => c.tracks.filter(p);
  it('validates', () => {
    expect(validateCutscenes([c], { looks: config.postFX.looks, lineIds: new Set(dialogue.lines.map((l) => l.id)) })).toEqual([]);
  });
  // Dec 4: Aaron's beats: the change on her pentagram, the sweep up to Wyatt, the scope, the red flash, back to Tom.
  it('changes it on her pentagram, sweeps up to Wyatt, into the scope, a red flash with the shot; silent, no witch', () => {
    const transform = tr((t) => t.event === 'night2:transform')[0];
    const sigilBurn = tr((t) => t.do === 'burn' && t.actor === 'sigil' && t.to === 1)[0];
    const scope = tr((t) => t.do === 'osd' && t.look === 'scope')[0];
    const shot = tr((t) => t.event === 'night2:wyattShot')[0];
    const flash = tr((t) => t.do === 'flash')[0];
    expect(c.actors.find((a) => a.id === 'sigil').kind).toBe('sigil');
    expect(sigilBurn.at).toBe(transform.at);
    const sweep = c.camera.find((k) => k.across);
    expect(sweep.anchor).toBe('wyatt');
    expect(sweep.at).toBeLessThan(scope.at);
    expect(scope.at).toBeLessThan(shot.at);
    expect(flash.at).toBe(shot.at);
    expect(flash.color).toMatch(/^#f/i);
    expect(c.duration - shot.at).toBeLessThan(1.6); // straight back to Tom
    expect(c.actors.some((a) => a.look === 'witch')).toBe(false);
    expect(tr((t) => t.do === 'line')).toEqual([]);
    expect(c.camera.some((k) => k.anchor === 'wyatt' && k.fov <= 10)).toBe(true);
  });
});

// Dec 4: a camera key marked across glides from another anchor's key (the sweep up to the tower).
import { keysAt } from '../src/story/cutsceneTimeline.js';
describe('camera keys across anchors (Dec 4)', () => {
  it('blend only when the new key says across', () => {
    const a = { at: 0, anchor: 'one', pos: [0, 1, 0] };
    expect(keysAt([a, { at: 2, anchor: 'two', pos: [0, 1, 0] }], 1).b).toBe(a); // a jump, as ever
    const b = { at: 2, anchor: 'two', pos: [0, 1, 0], across: true };
    const f = keysAt([a, b], 1);
    expect(f.b).toBe(b);
    expect(f.k).toBeCloseTo(0.5, 6);
  });
});
