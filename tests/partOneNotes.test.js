// Dec 22: Aaron's Part One playtest notes (PLAYTEST.md round 139).
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';
import { Zombie, holdOn, stillUp } from '../src/ai/Zombie.js';
import { FirstDay } from '../src/story/FirstDay.js';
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

describe('Night 1: nine, the news, six more, the plan', () => {
  const N = config.firstDay.night1;
  const night = () => {
    const flags = new Set();
    const said = [];
    const fd = Object.create(FirstDay.prototype);
    const tom = { x: 0, z: 0 };
    Object.assign(fd, {
      cfg: config, fc: config.firstDay, night: null, player: { position: tom }, prompts: null, did: new Set(), bus: { emit() {} },
      progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) },
      clock: { day: 1, phase: 'night', phaseElapsed: 0, currentPhase: { seconds: 360 }, skipPhase() {} },
      dialogue: { play: (id) => said.push(id), playLater: (id) => said.push(id) }, subtitles: { busy: false },
      cutscenes: { active: false, played: [], play(id) { this.played.push(id); return true; } },
      station: { layout: { centre: { x: 0, z: 0 }, radius: 28, cabin: { x: 0, z: 0, halfW: 4, halfD: 4 }, segments: [] } },
      plantShelterSigil: () => ({ known: false }),
      sent: [],
    });
    fd.sendWave = function () {
      const n = this.night;
      this.sent.push(n.waves < N.waves.count ? n.waves : N.more.sides[n.waves - N.waves.count]);
      n.waves++;
      n.nextIn = N.waves.gap;
      n.wave.push({ x: 100, z: 0 });
    };
    fd.startNight1();
    const run = (s) => {
      for (let t = 0; t < s; t += 0.25) fd.updateNight1(0.25);
    };
    return { fd, flags, said, run };
  };

  it('six of them, after the news', () => {
    expect(N.more.sides.length * N.waves.size).toBe(6);
  });

  it('holds the rest back till he has been in for it; then the plan, then dawn', () => {
    const { fd, flags, said, run } = night();
    run(60);
    expect(fd.sent).toEqual([0, 1, 2]);
    fd.night.wave.length = 0;
    run(1);
    expect(flags.has('night1Held')).toBe(true);
    expect(said).toContain('day1.night.clear');
    expect(fd.newsNext).toBe(true);
    run(30); // taking his time
    expect(fd.sent).toHaveLength(3);
    flags.add('news1Seen');
    run(N.more.sitsFor + 1);
    expect(fd.newsNext).toBe(false);
    run(N.waves.gap + 1);
    expect(fd.sent.slice(3)).toEqual(N.more.sides);
    expect(flags.has('night1Planted')).toBe(false);
    expect(said).not.toContain('day1.20');
    fd.night.wave.length = 0;
    run(1);
    expect(said.slice(-2)).toEqual(N.plan);
    expect(flags.has('night1Planted') && flags.has('night1')).toBe(true);
    run(12);
    expect(fd.cutscenes.played).toEqual(['day1.dawn']); // and no camera six
  });

  it('never going in for the news does not hold the night up for ever', () => {
    const { fd, run } = night();
    run(60);
    fd.night.wave.length = 0;
    run(N.more.newsWaits + 2);
    expect(fd.sent.length).toBeGreaterThan(3);
  });

  it('nothing said leans on camera six while it is out', () => {
    for (const l of dialogue.lines) if (!l.cut && !['day1.17', 'day1.18', 'day1.18b', 'day1.19'].includes(l.id)) expect(l.text, l.id).not.toMatch(/camera six/i);
  });
});
