// Dec 22 (Aaron): the radio on every vehicle, left on as a decoy; and jumping off the moving quad, which rolls on.
// Dec 24 (Aaron): off the quad; Earl Pruitt's stereo.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { readFileSync } from 'node:fs';
import { VehicleRadio, spotTimes } from '../src/world/VehicleRadio.js';
import { Subtitles } from '../src/ui/Subtitles.js';
import spotData from '../src/data/radioSpots.json';
import { Quad } from '../src/world/Quad.js';
import { Player } from '../src/player/Player.js';
import { ZombieBrain } from '../src/ai/ZombieBrain.js';
import { PathRoutes } from '../src/ai/pathRoutes.js';
import { playerSenses } from '../src/ai/detection.js';
import { EventBus } from '../src/core/EventBus.js';
import { Rng } from '../src/core/Rng.js';
import { SpatialGrid } from '../src/world/SpatialGrid.js';
import { FLAT_GROUND } from '../src/world/collision.js';
import { makeMap } from './mapFixture.js';

const R = config.vehicleRadio;
const B = config.quad.bail;
const press = (...on) => ({ activeDevice: 'gamepad', wasPressed: (a) => on.includes(a), isDown: () => false, wasReleased: () => false, getMove: () => ({ x: 0, y: 0 }), getLook: () => ({ x: 0, y: 0 }) });
const NONE = press();
const live = { playing: true };

function radio(songs = []) {
  const bus = new EventBus();
  bus.init();
  const player = { riding: null };
  const quad = { x: 50, z: 0, riding: false }; // it has none
  const dozer = { x: 0, z: 0, riding: false };
  const ute = { x: 100, z: 0, riding: false };
  const stereo = { x: 0, z: 200, playing: false, indoors: (x, z) => Math.hypot(x, z - 200) < 5 };
  const enemies = { setDecoy: (d) => (enemies.decoy = d) };
  const sfx = { ready: false, listener: { x: 0, z: 0, yaw: 0 }, files: { music: Object.fromEntries(songs.map((n) => [n, [`music/${n}.mp3`]])) }, play() {} };
  const r = new VehicleRadio(config, bus);
  r.init({ player, sfx, enemies, vehicles: [dozer, ute], rolls: [quad], sets: [stereo] });
  const board = (v) => {
    for (const o of [quad, dozer, ute]) o.riding = o === v;
    player.riding = v;
  };
  return { r, bus, player, quad, dozer, ute, stereo, enemies, sfx, board };
}

describe("the vehicles' radio", () => {
  it('LB or RB aboard: on, then off; one song after another', () => {
    const { r, quad, dozer, board } = radio(['radio2', 'radio1', 'night']);
    expect(r.songs).toEqual(['music/radio1.mp3', 'music/radio2.mp3']);
    r.update(0.1, press('radio'), live);
    expect(r.on).toBe(false); // nobody aboard
    board(quad);
    r.update(0.1, press('radio'), live);
    expect(r.on).toBe(false); // the quad hasn't one
    board(dozer);
    const seen = [];
    for (let i = 0; i < 4; i++) {
      r.update(0.1, press('radio'), live);
      seen.push(r.on ? 'on' : 'off');
    }
    expect(seen).toEqual(['on', 'off', 'on', 'off']);
    const played = [];
    for (let i = 0; i < 4; i++) {
      played.push(r.track);
      r.next(); // what's between them,
      r.next(); // and on
    }
    expect(played).toEqual(['music/radio1.mp3', 'music/radio2.mp3', 'music/radio1.mp3', 'music/radio2.mp3']);
    expect(config.input.gamepadBindings.radio).toEqual(['LB', 'RB']);
  });

  it('with a news bulletin and an advertisement in, they go between the songs in turn', () => {
    const { r } = radio(['radio1', 'radio2', 'spot2', 'spot1']);
    const played = [];
    for (let i = 0; i < 8; i++) {
      played.push(r.track?.slice(6, -4) ?? r.spots[r.spot].id);
      r.next();
    }
    // (The ones whose take isn't in yet have their turn too, in silence.)
    expect(played).toEqual(['radio1', 'spot1', 'radio2', 'spot2', 'radio1', 'hallorans', 'radio2', 'notice']);
  });

  it("an advertisement with no take yet: silence, its words read out one after another, then the next song", () => {
    const { r, dozer, board } = radio(['radio1', 'radio2']);
    board(dozer);
    r.update(0.1, press('radio'), live);
    expect(r.caption).toBeNull(); // a song's on
    r.next();
    expect(r.track).toBeNull();
    const read = [];
    let secs = 0;
    while (r.between && secs < 90) {
      r.update(0.1, NONE, live);
      secs += 0.1;
      if (r.caption && r.caption.text !== read.at(-1)) read.push(r.caption.text);
      if (r.caption) expect(r.caption.unnamed).toBe(false); // nothing else says it's the radio
    }
    expect(read).toEqual(spotData.spots[0].lines);
    expect(secs).toBeLessThan(35);
    expect(r.track).toBe('music/radio2.mp3');
    expect(r.caption).toBeNull();
    // It waits while the game's paused or a cutscene's up, and he can't make it out from far off.
    r.next();
    for (let i = 0; i < 20; i++) r.update(0.1, NONE, live);
    const at = r.spotT;
    r.update(5, NONE, { playing: false });
    r.update(5, NONE, { playing: true, quiet: true });
    expect(r.spotT).toBe(at);
    expect(r.caption).toBeNull();
  });

  it('he can only make out the words close to it; and it carries on without him', () => {
    const { r, dozer, sfx, board } = radio(['radio1', 'radio2']);
    board(dozer);
    r.update(0.1, press('radio'), live);
    r.next();
    board(null);
    const near = (x) => {
      sfx.listener.x = x;
      r.update(1, NONE, live);
      return r.caption !== null;
    };
    expect(near(5)).toBe(true);
    expect(near(45)).toBe(false);
    expect(near(20)).toBe(true);
    expect(r.spotT).toBeCloseTo(3);
  });

  it("once a take's in, the words go by its clock: shared out over its length, or on Aaron's own times", () => {
    const S = R.spots;
    const spot = spotData.spots[1];
    const mine = spotTimes(spot, S);
    const its = spotTimes(spot, S, 40);
    expect(its.end).toBe(40);
    its.at.forEach((v, i) => expect(v / 40).toBeCloseTo(mine.at[i] / mine.end));
    expect(spotTimes({ ...spot, at: [1, 2, 3, 4, 5, 6] }, S, 40).at).toEqual([1, 2, 3, 4, 5, 6]);
    const { r, dozer, board } = radio(['radio1', 'radio2', 'spot1']);
    board(dozer);
    r.update(0.1, press('radio'), live);
    r.next();
    const el = { currentTime: 0, duration: 24, pause() {} };
    r.players.set('music/spot1.mp3', { el, want: true });
    el.currentTime = 23.5;
    r.update(0.1, NONE, live);
    expect(r.caption).toMatchObject({ text: spotData.spots[0].lines.at(-1), unnamed: true });
    r.update(60, NONE, live);
    expect(r.between).toBe(true); // it's over when the take is
  });

  it("the debug menu's: the next one, wherever he is, and then the air's clear again", () => {
    const { r, player, sfx } = radio(['radio1', 'radio2']);
    sfx.listener.x = 900;
    expect(player.riding).toBeNull();
    expect(r.tryNext().id).toBe('pruitts');
    r.update(1, NONE, live);
    expect(r.caption.text).toBe(spotData.spots[0].lines[0]);
    expect(r.tryNext().id).toBe('news');
    expect(r.sets.length).toBe(2);
    for (let i = 0; i < 60; i++) r.update(1, NONE, live);
    expect(r.between).toBe(false);
    expect(r.sets.length).toBe(1);
    expect(r.source).toBeNull();
  });

  it('every word he is to record is what the game shows, and nothing in them is untrue here', () => {
    const script = readFileSync('docs/RADIO_SPOTS.md', 'utf8').split('```')[1].replace(/\s+/g, ' ');
    for (const s of spotData.spots) {
      expect(script, s.id).toContain(s.lines.join(' '));
      for (const l of s.lines) expect(l.length, l).toBeLessThan(105);
    }
    expect(script).not.toMatch(/radio on the rack|leave the music on/); // the quad has no radio
  });

  it("the words never hold up anybody who's talking to him: a line takes their place, and they come back after", () => {
    const el = () => ({ style: {}, textContent: '', className: '' });
    const s = new Subtitles(config.subtitles, config.story, null);
    Object.assign(s, { el: el(), nameEl: el(), tagEl: el(), textEl: el(), dirEl: el(), queue: [], current: null, gap: 0, time: 0, quietFor: 99, over: null });
    const ad = { speaker: 'radioHost', text: 'Hot coffee, night crawlers, propane, batteries.', t: 9, unnamed: false };
    s.update(0.1);
    s.overhear(ad);
    expect(s.textEl.textContent).toBe(ad.text);
    expect(s.nameEl.textContent).toBe('98.3 FM');
    expect(s.busy).toBe(false);
    const said = s.show({ speaker: 'ellen', text: 'Tom, behind you.' });
    s.update(0.1);
    s.overhear(ad);
    expect(s.current).toBe(said);
    expect(s.nameEl.textContent).toBe('ELLEN');
    while (!said.done) {
      s.update(0.1);
      s.overhear(ad);
    }
    expect(s.el.className).toContain('hidden');
    for (let i = 0; i < 12; i++) {
      s.update(0.1);
      s.overhear(ad);
    }
    expect(s.nameEl.textContent).toBe('98.3 FM');
    s.overhear(null);
    expect(s.el.className).toContain('hidden');
  });

  it('works on any of them, and before there is a song to play', () => {
    const { r, ute, board } = radio();
    board(ute);
    r.update(0.1, press('radio'), live);
    expect(r.on && r.at === ute).toBe(true);
    r.update(0.1, press('radio'), live);
    expect(r.on).toBe(false);
  });

  it('left on, it draws the dead for a while, then its battery goes; riding it again charges it', () => {
    const { r, dozer, enemies, board } = radio();
    board(dozer);
    r.update(0.1, press('radio'), live);
    expect(enemies.decoy).toBeNull(); // not while he's on it
    board(null);
    for (let t = 0; t < R.left / 2; t++) r.update(1, NONE, live);
    expect(enemies.decoy).toMatchObject({ x: 0, z: 0, radius: R.lure.radius, stand: true });
    expect(enemies.hush(2, 2)).toBeLessThan(1);
    expect(enemies.hush(R.hush.range + 5, 0)).toBe(1);
    board(dozer);
    r.update(1, NONE, live);
    board(null);
    for (let t = 0; t < R.left - 2; t++) r.update(1, NONE, live);
    expect(r.on).toBe(true);
    for (let t = 0; t < 3; t++) r.update(1, NONE, live);
    expect(r.on).toBe(false);
    expect(enemies.decoy).toBeNull();
    expect(enemies.hush(2, 2)).toBe(1);
  });

  it('is loudest aboard or beside it, fades with distance, dips under talk, and is silent in a cutscene', () => {
    const { r, dozer, board, sfx } = radio();
    board(dozer);
    r.update(0.1, press('radio'), live);
    const aboard = r.heard().gain;
    expect(r.heard(true).gain).toBeLessThan(aboard);
    board(null);
    expect(R.speaker.left).toBeLessThan(R.speaker.aboard * 0.65); // Aaron: about half as loud once he's off it
    const at = (x) => {
      sfx.listener.x = x;
      return r.heard();
    };
    expect(at(1).gain).toBeGreaterThan(at(20).gain);
    expect(at(20).gain).toBeGreaterThan(at(60).gain);
    expect(at(R.speaker.range + 1).gain).toBe(0);
    expect(at(20).pan).toBeLessThan(0); // off to his left
    r.update(0.1, NONE, { playing: true, quiet: true });
    expect(r.on).toBe(true); // and it carries on after
  });

  it("Earl's stereo: the same station from where it stands, softer out of doors; nothing comes to it; a vehicle's own wins", () => {
    const { r, stereo, quad, ute, enemies, sfx, board } = radio(['radio1', 'radio2']);
    const at = (z) => {
      sfx.listener.z = z;
      return r.heard();
    };
    r.update(0.1, NONE, live);
    expect(at(199).gain).toBe(0);
    stereo.playing = true;
    r.update(0.1, NONE, live);
    expect(r.on).toBe(false);
    expect(r.track).toBe('music/radio1.mp3');
    expect(enemies.decoy).toBeNull();
    expect(at(199).gain).toBeGreaterThan(at(196).gain);
    expect(at(194).gain).toBeLessThan(at(196).gain * 0.6); // out on the porch
    expect(at(194).top).toBeLessThan(at(196).top * 0.5);
    expect(at(200 - R.stereo.range - 1).gain).toBe(0);
    for (let t = 0; t < R.left + 5; t++) r.update(1, NONE, live);
    expect(at(199).gain).toBeGreaterThan(0); // it's on the mains
    board(ute);
    r.update(0.1, press('radio'), live);
    expect(r.source).toBe(ute);
    r.update(0.1, press('radio'), live);
    expect(r.source).toBe(stereo);
    board(null);
    quad.ghost = { speed: 5 };
    r.update(0.1, NONE, live);
    expect(enemies.decoy).toMatchObject({ x: 50, z: 0, radius: R.lure.rolling }); // the quad rolling on still draws them
  });
});

describe('what it does to the dead', () => {
  const brain = () => new ZombieBrain(config.detection, config.zombies.wander, new PathRoutes(makeMap(2)), FLAT_GROUND, new Rng(1));
  const senses = (over) => playerSenses({ x: 0, z: 0, eyeY: 1.1, daylight: 0, torchOn: false, crouched: true, sprinting: false, speed: 0, undergrowth: 1, ...over }, config.detection, 1);
  it('they come and stand round it with their backs to the wood', () => {
    const b = brain();
    b.decoy = { x: 0, z: 40, radius: R.lure.radius, mill: R.lure.ring, stand: true, breakDistance: Infinity };
    const z = { x: 3, y: 0, z: 66, facing: 0, alive: true, kind: 'zombie', variant: 'citizen' };
    b.reset(z, 'wander');
    const s = senses({ x: 0, z: 0 });
    for (let t = 0; t < 60; t += 0.1) {
      b.tick(0.1);
      b.update(z, 0.1, s);
      if (z.hasGoal) {
        const d = Math.hypot(z.goalX - z.x, z.goalZ - z.z);
        const go = Math.min(d, 0.15);
        z.facing = Math.atan2(z.goalX - z.x, z.goalZ - z.z);
        if (d > 0.01) {
          z.x += ((z.goalX - z.x) / d) * go;
          z.z += ((z.goalZ - z.z) / d) * go;
        }
      }
    }
    const d = Math.hypot(z.x, z.z - 40);
    expect(d).toBeLessThan(R.lure.ring + 2);
    const off = Math.atan2(0 - z.x, 40 - z.z) - z.facing;
    expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.7);
    b.decoy = null;
    b.update(z, 0.1, s);
    expect(z.mode).toBe('wander');
  });
  it('one that can see him close by comes for him all the same', () => {
    const b = brain();
    b.decoy = { x: 0, z: 10, radius: R.lure.radius, mill: R.lure.ring, stand: true, breakDistance: Infinity };
    const z = { x: 0, y: 0, z: 4, facing: Math.PI, alive: true, kind: 'zombie', variant: 'citizen' };
    b.reset(z, 'wander');
    const s = senses({ x: 0, z: 0, crouched: false, daylight: 1, undergrowth: 0 });
    for (let t = 0; t < 1; t += 0.1) {
      b.tick(0.1);
      b.update(z, 0.1, s);
    }
    expect(z.mode).toBe('chase');
  });
});

describe('jumping off the moving quad', () => {
  function ride({ trees = [], undergrowth = 0 } = {}) {
    const bus = new EventBus();
    bus.init();
    const grid = new SpatialGrid(config.world.colliderCellSize);
    for (const [x, z] of trees) grid.insert({ x, z, r: 0.5, top: 10 });
    const ground = { heightAt: () => 0, undergrowthAt: () => undergrowth, clamp: () => {}, rayDistance: (o, d, max) => max };
    const player = new Player(config.player, config.render, config.feedback, grid, ground);
    player.init();
    const enemies = { living: [], alert() {}, damage: () => true };
    const combat = { enemies, sfx: { play() {}, engine: (on) => (combat.engine = on) }, weapons: { holdFire: () => (combat.held = true) }, hud: {} };
    const quad = new Quad(config, bus);
    quad.init({ scene: new THREE.Scene(), ground, colliders: grid, player, combat, homeSpot: { x: 0, z: 0, heading: 0 }, progress: null });
    const step = (seconds, input) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        player.update(1 / 60, input);
        quad.update(1 / 60, input, true, true, 1);
      }
    };
    quad.mount();
    const gas = { ...NONE, getMove: () => ({ x: 0, y: 1 }) };
    return { quad, player, combat, bus, step, gas };
  }

  it('A at speed: he lands low beside it, clear of it, and it rolls on a good way without him and stops', () => {
    const { quad, player, combat, step, gas } = ride();
    step(4, gas);
    expect(quad.speed).toBeGreaterThan(10);
    const at = { x: quad.x, z: quad.z };
    step(1 / 60, { ...gas, wasPressed: (a) => a === 'jump' });
    expect(quad.riding).toBe(false);
    expect(player.riding).toBeNull();
    expect(player.crouched).toBe(true);
    expect(combat.held).toBe(true);
    expect(quad.ghost).toBeTruthy();
    expect(quad.hud.prompt).toBe('');
    step(1.5, NONE);
    expect(player.onGround).toBe(true);
    expect(player.crouched).toBe(true);
    expect(Math.abs(player.position.x - quad.x)).toBeGreaterThan(1.2);
    step(14, NONE);
    expect(quad.ghost).toBeNull();
    expect(combat.engine).toBe(false);
    const rolled = Math.hypot(quad.x - at.x, quad.z - at.z);
    expect(rolled).toBeGreaterThan(30);
    expect(rolled).toBeLessThan(65);
    expect(quad.collider.off).toBeFalsy(); // solid again, where it stopped
    expect(quad.collider.z).toBe(quad.z);
    expect(Math.hypot(player.position.x - quad.x, player.position.z - quad.z)).toBeGreaterThan(20);
  });

  it('crawling along, A does nothing: he gets off as before', () => {
    const { quad, step, gas } = ride();
    step(0.05, gas);
    expect(quad.speed).toBeLessThan(config.quad.dismountSpeed);
    step(1 / 60, press('jump'));
    expect(quad.riding).toBe(true);
  });

  it('the brush and a tree in the way stop it short', () => {
    for (const w of [{ undergrowth: 1 }, { trees: [[0, -70]] }]) {
      const { quad, step } = ride(w);
      quad.speed = 12;
      quad.place(0, -45, 0);
      quad.speed = 12;
      step(1 / 60, press('jump'));
      step(12, NONE);
      expect(quad.ghost).toBeNull();
      expect(quad.z).toBeGreaterThan(-73);
    }
  });

  it('its engine draws those near while it rolls, and that is all: it has no radio (Dec 24)', () => {
    const { quad, player, combat, bus, step, gas } = ride();
    const r = new VehicleRadio(config, bus);
    const enemies = Object.assign(combat.enemies, { setDecoy: (d) => (enemies.decoy = d && { ...d }) });
    r.init({ player, sfx: { ready: false, play() {}, files: { music: {} } }, enemies, vehicles: [], rolls: [quad] });
    step(3, gas);
    quad.setLamp(true);
    r.update(0.1, press('radio'), live);
    expect(r.on).toBe(false);
    step(1 / 60, press('jump'));
    r.update(0.1, NONE, live);
    expect(enemies.decoy.radius).toBe(R.lure.rolling);
    step(12, NONE);
    r.update(0.1, NONE, live);
    expect(enemies.decoy).toBeNull();
    expect(quad.lampOn).toBe(false);
  });
});
