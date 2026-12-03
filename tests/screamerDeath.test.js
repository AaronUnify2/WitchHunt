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
      sniper: { posted: true, spot: () => ({ x: 4, y: 7, z: 0 }), shootAt: (t, y) => (shots.push(y), { from: { x: 4, y: 8, z: 0 }, to: { x: t.x, y, z: t.z } }) },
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
    expect(Object.keys(played[0].o.anchors).sort()).toEqual(['screamer', 'witch', 'wyatt']);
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
  it('changes it, then into the scope for the shot, then the witch and away; silent', () => {
    const transform = tr((t) => t.event === 'night2:transform')[0];
    const scope = tr((t) => t.do === 'osd' && t.look === 'scope')[0];
    const shot = tr((t) => t.event === 'night2:wyattShot')[0];
    const her = tr((t) => t.do === 'show' && t.actor === 'her')[0];
    const gone = tr((t) => t.do === 'hide' && t.actor === 'her')[0];
    expect(transform.at).toBeLessThan(scope.at);
    expect(scope.at).toBeLessThan(shot.at);
    expect(shot.at).toBeLessThan(her.at);
    expect(gone.at).toBeLessThan(c.duration);
    expect(tr((t) => t.do === 'line')).toEqual([]);
    expect(c.camera.some((k) => k.anchor === 'wyatt' && k.fov <= 10)).toBe(true);
  });
});
