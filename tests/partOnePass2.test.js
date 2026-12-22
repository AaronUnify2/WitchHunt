import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { config } from './mapFixture.js';
import { buttonWords } from '../src/ui/buttonWords.js';
import { retrySave, retryAmmo } from '../src/core/checkpoints.js';
import { pauseRows } from '../src/ui/PauseMenu.js';
import { StartScreen } from '../src/ui/StartScreen.js';
import { clusterBounds } from '../src/ui/MapScreen.js';
import { signText } from '../src/render/Landmarks.js';
import { HurtLines } from '../src/story/HurtLines.js';
import { Combat } from '../src/combat/Combat.js';
import { Quad } from '../src/world/Quad.js';
import dialogue from '../src/data/dialogue.json';

// Dec 22: the Part One pass, batch 2 (the quad, places and saving, the words, the seven lines).

describe('button names in what is in his hands', () => {
  it('are left alone on the controller and turned into keys on the keyboard', () => {
    const t = "Watch Earl's tape (D-pad down).";
    expect(buttonWords(t, 'gamepad')).toBe(t);
    expect(buttonWords(t, 'keyboardMouse')).toBe("Watch Earl's tape (V).");
    expect(buttonWords('LB / RB: tab · D-pad: move · A or tap: do it · B: close', 'keyboardMouse')).toBe('Q / R: tab · Arrows: move · Enter or click: do it · Esc: close');
    expect(buttonWords('Turret installed. Hold X at it to load ammo', 'keyboardMouse')).toBe('Turret installed. Hold E at it to load ammo');
    expect(buttonWords('Take a C-4 charge to the A frame', 'keyboardMouse')).toBe('Take a C-4 charge to the A frame');
  });
});

describe('a retry', () => {
  it('starts with a few rounds for the guns he carries, and never takes any away', () => {
    const floors = retryAmmo(config);
    const cp = { player: { health: 80, weapons: { rifle: { mag: 4 } }, pools: { rifle: 0, shotgun: 0 } }, checkpoint: {} };
    const d = retrySave(cp, {}, 50, floors);
    expect(d.player.pools.rifle + d.player.weapons.rifle.mag).toBe(config.save.retryAmmo.rifle);
    expect(d.player.pools.shotgun).toBe(0); // no shotgun yet: no shells
    expect(cp.player.pools.rifle).toBe(0);
    cp.player.pools.rifle = 60;
    expect(retrySave(cp, {}, 50, floors).player.pools.rifle).toBe(60);
  });
});

describe('leaving', () => {
  it('the pause menu says where Continue goes back to when it cannot save here', () => {
    const rows = pauseRows('saving starts at dawn after night 1', 'the campground');
    expect(rows.map((r) => r.id)).toEqual(['resume', 'settings', 'controls', 'quit']);
    expect(rows[3].note).toContain('the campground');
    expect(rows[3].enabled).toBe(true);
    expect(pauseRows('no saving after the hut is destroyed', null)[3]).toMatchObject({ id: 'saveQuit', enabled: false });
  });

  it('a new run over a saved one takes a second press', () => {
    const got = [];
    const s = Object.create(StartScreen.prototype);
    const button = { querySelector: () => ({}), classList: { add() {}, toggle() {} } };
    Object.assign(s, { visible: true, mode: 'menu', items: [{ choice: 'continue' }, { choice: 'new', erases: true }], buttons: [button, button], armed: null, focus: 0, onActivate: (c) => got.push(c), hide() {} });
    s.activate('new');
    expect(got).toEqual([]);
    s.activate('new');
    expect(got).toEqual(['new']);
    s.activate('continue');
    expect(got).toEqual(['new', 'continue']);
  });
});

describe('the map before the cordon', () => {
  it("shows the opening's places and a margin, inside the map", () => {
    const geo = { xMin: -500, xMax: 500, zMin: -900, zMax: 900 };
    const b = clusterBounds([{ cluster: true, x: 0, z: -800, radius: 40 }, { cluster: true, x: 200, z: -600, radius: 20 }, { x: 0, z: 800, radius: 50 }], geo, 60);
    expect(b).toEqual({ xMin: -100, xMax: 280, zMin: -900, zMax: -520 });
    expect(clusterBounds([], geo, 60)).toBe(geo);
  });
});

describe('the words', () => {
  const said = dialogue.lines.filter((l) => !l.cut);
  it("nobody says torch, Mum or bonnet, and no sign says it's a placeholder", () => {
    const wrong = said.filter((l) => /\b(torch|mum|bonnet|petrol)\b/i.test(l.text)).map((l) => l.id);
    expect(wrong).toEqual([]);
    for (const kind of ['encounter', 'sigilGround', 'wild', 'hut']) {
      const t = signText({ kind, name: 'Old church', builtIn: 'M11', spine: true, beat: 3 }, 'Bog');
      expect([t.title, ...t.lines].join(' ')).not.toMatch(/placeholder|built in|M11|beat/i);
    }
  });

  it("the goals don't give away what he hasn't seen", () => {
    const src = fs.readFileSync(new URL('../src/story/Objectives.js', import.meta.url), 'utf8');
    expect(src).not.toContain("Something's in the dead oak");
  });

  it('the seven family lines are there as drafted', () => {
    const text = (id) => said.find((l) => l.id === id)?.text;
    expect(text('home.dead.ellen')).toBe('They were dead before you shot them, Tom. Remember that.');
    expect(text('home.rounds.wyatt')).toBe("I counted the rounds twice, Dad. It isn't enough.");
    expect(text('home.witch.junie')).toBe('She looked right at you, Dad. Does she know where we live?');
    expect(text('home.earl.ellen')).toBe("Every week I bought gas from Earl, and I never asked him what he'd seen.");
    expect(text('home.tags.wyatt')).toBe('I keep counting the ones I hit. Some of them had name tags.');
    expect(text('hurt.radio.junie')).toBe("Dad? You're breathing wrong.");
    expect(text('hurt.home.ellen')).toBe('Sit down, Tom. Let me see it.');
  });
});

describe("the family notice when he's hurt", () => {
  const build = () => {
    const said = [];
    const h = new HurtLines(config);
    const ctx = { combat: { alive: true, health: { value: 20, cfg: { max: 100 } } }, clock: { day: 2 }, home: false, withFamily: () => ctx.home, dialogue: { heard: new Set(), say: (id) => (said.push(id), ctx.dialogue.heard.add(id), true) } };
    h.init(ctx);
    return { h, ctx, said };
  };
  it('Junie once a run over the radio, Ellen once a day at home', () => {
    const { h, ctx, said } = build();
    for (let i = 0; i < 100; i++) h.update(0.1, true);
    expect(said).toEqual(['hurt.radio.junie']);
    ctx.home = true;
    for (let i = 0; i < 20; i++) h.update(0.1, true);
    expect(said).toEqual(['hurt.radio.junie', 'hurt.home.ellen']);
    const again = new HurtLines(config);
    again.init(Object.assign(h, {}));
    ctx.clock.day = 3;
    h.update(0.1, true);
    expect(said.length).toBe(3);
  });
  it('and say nothing when he is well, dead, or something else has the screen', () => {
    const { h, ctx, said } = build();
    h.update(5, false);
    ctx.combat.health.value = 90;
    h.update(5, true);
    ctx.combat.health.value = 5;
    ctx.combat.alive = false;
    h.update(5, true);
    expect(said).toEqual([]);
  });
});

describe('the quad on the triggers', () => {
  const ride = () => {
    const fx = [];
    const q = Object.create(Quad.prototype);
    Object.assign(q, { qc: config.quad, cfg: config, x: 0, z: 0, y: 0, heading: 0, speed: 0, riding: true, nearby: [], ground: { undergrowthAt: () => 0, heightAt: () => 0, clamp() {} }, colliders: { query: () => [] }, combat: { fx: { dust: () => fx.push(1) } }, ram() {}, pose() {} });
    const player = { position: { set() {} }, velocity: {}, yaw: 0, eyeHeight: 1.6, fovMultiplier: 1 };
    const go = (seconds, held, move = { x: 0, y: 0 }) => {
      for (let t = 0; t < seconds; t += 1 / 60) q.drive(1 / 60, { isDown: (a) => held.includes(a), getMove: () => move }, player);
    };
    return { q, player, fx, go };
  };

  it('RT is the gas, LT the brake and then reverse, and the stick still does both', () => {
    const { q, go } = ride();
    go(4, ['attack']);
    expect(q.speed).toBeCloseTo(config.quad.maxSpeed, 0);
    go(0.5, ['aim']);
    expect(q.speed).toBeLessThan(config.quad.maxSpeed * 0.7);
    go(3, ['aim']);
    expect(q.speed).toBeCloseTo(-config.quad.reverseSpeed, 1);
    const stick = ride();
    stick.go(4, [], { x: 0, y: 1 });
    expect(stick.q.speed).toBeCloseTo(config.quad.maxSpeed, 0);
  });

  it('opens the view, leans into the bend and throws up dirt at speed', () => {
    const { q, player, fx, go } = ride();
    go(4, ['attack'], { x: 1, y: 0 });
    expect(player.fovMultiplier).toBeGreaterThan(1.08);
    expect(q.lean).toBeLessThan(-0.02);
    expect(fx.length).toBeGreaterThan(5);
  });
});

describe('his heart when he is badly hurt (A3)', () => {
  const beats = (value, seconds) => {
    const got = [];
    const c = Object.create(Combat.prototype);
    Object.assign(c, { cfg: config, health: { value }, sfx: { play: (n, pos, o) => got.push(o.gain) } });
    for (let t = 0; t < seconds; t += 1 / 30) c.updateHeart(1 / 30);
    return got;
  };

  it('beats only when his health is low, quicker near the end, and settles', () => {
    expect(beats(config.hud.lowHealth + 1, 10)).toEqual([]);
    const low = beats(config.hud.lowHealth, 12);
    expect(beats(3, 12).length).toBeGreaterThan(low.length);
    expect(low[0]).toBeCloseTo(config.sfx.heart.loud, 1);
    expect(low.at(-1)).toBeCloseTo(config.sfx.heart.quiet, 5);
  });
});
