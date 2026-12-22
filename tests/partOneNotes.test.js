// Dec 22: Aaron's Part One playtest notes (PLAYTEST.md round 139).
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';
import { Zombie, holdOn, stillUp } from '../src/ai/Zombie.js';
import { NightTwo, secondDue, act2Due, act3Due, edgeAlong } from '../src/encounters/NightTwo.js';

const scene = (id) => cutscenes.cutscenes.find((c) => c.id === id);
const line = (id) => dialogue.lines.find((l) => l.id === id);
const sound = (c) => validateCutscenes([c], { looks: config.postFX.looks, lineIds: new Set(dialogue.lines.map((l) => l.id)) });

describe('Night 2: the Screamer dropped fast', () => {
  it("a zombie's place in the pool coming back as another isn't the one held on to", () => {
    const z = new Zombie(config.zombies);
    z.spawn(0, 0, 0, 1);
    const held = holdOn(z);
    expect(stillUp(held)).toBe(true);
    z.spawn(300, 100, 0, 1); // dead and gone, and its place taken by one at the outpost
    expect(z.alive).toBe(true);
    expect(stillUp(held)).toBe(false);
    expect(stillUp(null)).toBe(false);
  });

  it('its marker goes with it, and the night does not wait for whoever has its place', () => {
    const n = Object.create(NightTwo.prototype);
    const z = new Zombie(config.zombies);
    z.spawn(5, 6, 0, 1);
    n.screamer = { z, life: z.life };
    expect(n.screamerAt).toEqual({ x: 5, z: 6 });
    z.spawn(300, 100, 0, 1);
    expect(n.screamerAt).toBe(null);
    expect(n.screamerUp).toBe(false);
  });

  it('each part comes once the last is nearly down, however early', () => {
    const n = config.night2;
    expect(secondDue(n.mutants.whenLeft, 1, n)).toBe(true);
    expect(secondDue(9, n.horde.secondAfter, n)).toBe(true);
    expect(secondDue(9, 1, n)).toBe(false);
    expect(act2Due(n.mutants.whenLeft, 0, n)).toBe(true);
    expect(act3Due(0, 0, n)).toBe(true);
    // The longest he can wait for it, from the night's start (it was 6 + 22 + 75 + 22 + 80 s).
    expect(n.horde.first + n.horde.secondAfter + n.mutants.after + n.mutants.gap + n.screamer.after).toBeLessThan(130);
  });
});

describe('Night 2: the witch raises the Screamer', () => {
  const rig = (tom = { x: 0, z: 0 }) => {
    const n = Object.create(NightTwo.prototype);
    const spawned = [];
    const played = [];
    Object.assign(n, {
      cfg: config, nc: config.night2, state: 'night', bus: { emit() {} }, screamerSent: false,
      player: { position: tom },
      station: { layout: { centre: { x: 0, z: 0 }, radius: 28 } },
      world: { ground: { clamp: (q) => q, heightAt: () => 0 }, map: { clearings: [{ key: 'home', x: 0, z: 16, radius: 42 }] } },
      cutscenes: { active: false, play: (id, o) => (played.push({ id, o }), true) },
      screamers: { spawn: (x, z, o) => (spawned.push({ x, z, o }), { z: { x, z, alive: true, life: 1, maxHealth: 800, health: 800 }, life: 1 }) },
    });
    return { n, spawned, played };
  };

  it('in the open at the edge of the trees, out of the ground, facing the station; once', () => {
    const { n, spawned, played } = rig();
    n.callScreamer();
    expect(played[0].id).toBe('night2.witchCalls');
    expect(spawned).toHaveLength(0); // hers to raise, in the scene
    n.raiseScreamer();
    played[0].o.onDone();
    expect(spawned).toHaveLength(1);
    const s = spawned[0];
    expect(s.o).toMatchObject({ rise: true, faceX: 0, faceZ: 0, authored: 'night2' });
    expect(Math.hypot(s.x, s.z)).toBeGreaterThan(28); // outside the fence
    expect(Math.hypot(s.x, s.z - 16)).toBeLessThan(42); // inside home's clearing: nothing between it and his gun
  });

  it('skipped before she has raised it, it comes up all the same; and not on top of Tom', () => {
    const { n, played, spawned } = rig();
    n.callScreamer();
    played[0].o.onDone();
    expect(spawned).toHaveLength(1);
    const there = spawned[0];
    const b = rig({ x: there.x, z: there.z });
    const at = b.n.screamerSpot();
    expect(Math.hypot(at.x - there.x, at.z - there.z)).toBeGreaterThan(config.night2.screamer.clearOfTom - 1);
  });

  it('the scene: her, her sigil, the raising, no words', () => {
    const c = scene('night2.witchCalls');
    expect(sound(c)).toEqual([]);
    expect(c.actors.map((a) => a.look ?? a.kind)).toEqual(['witch', 'sigil']);
    expect(c.tracks.filter((t) => t.do === 'line')).toEqual([]);
    expect(c.tracks.find((t) => t.event === 'night2:raise').at).toBeLessThan(c.duration - 3);
  });

  it('how far to the edge of a clearing', () => {
    expect(edgeAlong({ x: 0, z: 0 }, 0, { x: 0, z: 16, radius: 42 })).toBeCloseTo(58, 6);
    expect(edgeAlong({ x: 0, z: 0 }, Math.PI, { x: 0, z: 16, radius: 42 })).toBeCloseTo(26, 6);
  });
});
