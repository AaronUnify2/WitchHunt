// Captain Porchlight (Dec 24, Aaron's idea, song, picks and timestamps; docs/MEDIA_PLAN.md): the show's lines on his take,
// the puppets worked from its clock, its place at dusk on Day 2, and the crickets stopping before each of that night's waves.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { config } from './mapFixture.js';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { PARTS, partAt, flap, blinkAt, repeatAt, buildPorchlightFilm, FRIENDS } from '../src/render/porchlightFilm.js';
import { REPORTS, reportState, NewsReports } from '../src/story/NewsReports.js';
import { NightTwo } from '../src/encounters/NightTwo.js';
import { Ambience, ambienceState } from '../src/audio/Ambience.js';
import { validateCutscenes, cutsceneLength } from '../src/story/cutsceneTimeline.js';
import { EventBus } from '../src/core/EventBus.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import progressData from '../src/data/progress.json';

const cs = cutsceneData.cutscenes.find((c) => c.id === 'show.porchlight1');
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const T0 = cs.tracks.find((e) => e.sfx === 'porchlight1').at;
const spec = cs.actors.find((a) => a.kind === 'porchlight');
const cues = spec.cues;
const sung = cs.tracks.filter((e) => e.do === 'line' && /^porch1\.\d+$/.test(e.line));
const TAKE = 49.9; // seconds

const file = readFileSync('public/rooms/porchlight.bin');
const room = readRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

describe('show.porchlight1', () => {
  it("is valid, and runs on Aaron's take", () => {
    expect(validateCutscenes([cs], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(existsSync('public/audio/sfx/porchlight1.mp3')).toBe(true);
    expect(spec.start).toBe(T0);
    expect(cutsceneLength(cs) - T0).toBeGreaterThan(TAKE); // the last chord rings out over the room
    const fades = cs.tracks.filter((e) => e.do === 'fade');
    expect(fades.at(-1).to).toBe(1); // black, for the family to be back in their places (handBack)
  });

  it('says his song whole, each line on its timestamp to within a second, gone before the next', () => {
    expect(sung.map((e) => lines[e.line].text)).toEqual([
      'Hello, neighbors!',
      "It's Captain Porchlight!",
      'When the dogs go quiet and the sky goes red,',
      'Come in, come in, and get under the bed.',
      "If Grandma's out standing alone in the rain,",
      "Don't tap back on the windowpane.",
      'Lights down low and lock the door,',
      'Count to ten, then count some more.',
      "If it's Daddy's face, but he won't say your name,",
      "Leave him on the porch. He's not the same.",
      "Leave him on the porch. He's not the same.",
      'Good job, neighbors.',
      'Someone will come for you soon.',
    ]);
    const his = [4, 9, 12, 15, 18, 21.7, 24, 27, 30, 36, 39, 43];
    his.forEach((t, i) => expect(Math.abs(sung[i].at - T0 - t), sung[i].line).toBeLessThanOrEqual(1));
    sung.forEach((e, i) => {
      const l = lines[e.line];
      expect(e.radio).toBe(false);
      expect(e.at + l.text.length / 45 + l.hold).toBeLessThanOrEqual((sung[i + 1]?.at ?? 99) + 0.01);
    });
  });

  it("the child who sings alone is Junie's to look at, and makes no blips over the voice", () => {
    const child = sung[10];
    expect(lines[child.line]).toMatchObject({ speaker: 'junie', silent: true });
    const cut = cs.camera.filter((k) => k.cut && k.at <= child.at + 0.01).at(-1);
    expect(cut.anchor).toBe('newsRoom');
    expect(config.story.speakers.captain).toMatchObject({ silent: true, unnamed: true });
  });

  it('nobody mentions the smallest one', () => {
    const said = dialogueData.lines.filter((l) => l.id.startsWith('porch1.') || l.id === 'board.porchlight1');
    for (const l of said) expect(l.text).not.toMatch(/little one|smallest|blink|what was that/i);
  });
});

describe('the puppets', () => {
  it('has every piece the show moves, and is no heavier than it was made to be', () => {
    const groups = Object.keys(room.header.groups);
    const want = ['room', 'glow', 'door', 'more', 'brush', 'capBulb', 'granTop', 'granLow', 'lilBody', 'lilEyeL', 'lilEyeR', 'lilLidL', 'lilLidR'];
    for (const k of ['cap', 'dog', 'gran', 'dad', ...FRIENDS]) want.push(`${k}Head`, `${k}Jaw`, `${k}Body`);
    for (let i = 1; i <= 10; i++) want.push(`t${i}`);
    for (const g of want) expect(groups, g).toContain(g);
    expect(room.header.indices / 3).toBeLessThan(90e3);
    expect((statSync('public/rooms/porchlight.bin').size + statSync('public/rooms/porchlight.webp').size) / 1e6).toBeLessThan(3);
  });

  it('knows which part of the song it is in', () => {
    expect(partAt(0, cues)[0]).toBe('title');
    for (const p of PARTS) expect(partAt(cues[p] + 0.01, cues)[0]).toBe(p);
  });

  it('mouths flap to a beat of their own; the smallest one looks, blinks once, and looks', () => {
    for (let t = 0; t < 5; t += 0.07) {
      expect(flap(t, 3.7)).toBeGreaterThanOrEqual(0);
      expect(flap(t, 3.7)).toBeLessThanOrEqual(1);
    }
    expect(blinkAt(0)).toBe(1);
    expect(blinkAt(1.05)).toBe(0);
    expect(blinkAt(2)).toBe(1);
  });

  it('can be run to any moment, forward or back', () => {
    addRoom('porchlight', room);
    const g = buildPorchlightFilm(spec);
    const film = g.userData.porchlight;
    expect(film.ready).toBe(true);
    const { root, part, rods } = film.show;
    const seen = () => Object.keys(root).filter((k) => root[k].visible);
    const at = (t) => g.userData.film(t);
    at(cues.hello + 1.5);
    expect(seen()).toEqual(['cap', ...FRIENDS, 'lil']); // it's there from the first shot
    const y = root.cap.position.y;
    at(cues.bed + 2.8);
    for (const k of FRIENDS) expect(root[k].position.y, k).toBeLessThan(root[k].userData.at.y - 0.4); // down they go
    expect(root.lil.position.y).toBeGreaterThan(root.lil.userData.at.y - 0.01); // but not that one
    at(cues.grandma + 1);
    expect(seen()).toEqual(['gran']);
    at(cues.count + 0.5);
    expect(part.more.visible).toBe(false);
    at(cues.more + 0.8);
    expect(part.more.visible).toBe(true);
    // Dad's mouth opens once, in the song's quiet beat, with nothing said.
    at(cues.nothing - 0.5);
    expect(part.dadJaw.rotation.x).toBe(0);
    at(cues.nothing + 0.6);
    expect(part.dadJaw.rotation.x).toBeGreaterThan(0.3);
    at(cues.leave + 0.6);
    for (const k of FRIENDS) expect(Math.abs(root[k].rotation.z)).toBeGreaterThan(0.1);
    expect(root.lil.rotation.z).toBe(0);
    // The first shot again: the same wave twice, the smallest one gone, the door behind him open.
    at(cues.good + 0.5);
    const first = part.capArmR.quaternion.clone();
    expect(seen()).toEqual(['cap', ...FRIENDS]);
    expect(part.door.rotation.y).toBeLessThan(-0.2);
    at(cues.good + 0.5 + 1.35);
    expect(part.capArmR.quaternion.angleTo(first)).toBeLessThan(1e-6);
    expect(repeatAt(0.5, cues)).toBeCloseTo(repeatAt(1.85, cues));
    at(cues.hello + 1.5);
    expect(root.cap.position.y).toBeCloseTo(y);
    expect(part.door.rotation.y).toBe(0);
    expect(Object.keys(rods)).toEqual(['capR', 'capL', 'dad']); // rods to the puppets; none to it
    g.userData.dispose();
  });
});

describe('when it is on', () => {
  const r = REPORTS.find((x) => x.id === 'porchlight1');
  const has = (...f) => (x) => f.includes(x);
  it("from Tom's getting home with the rifle till Wyatt has it", () => {
    expect(progressData.flags.some((f) => f.id === r.flag)).toBe(true);
    expect(reportState(r, has())).toBe('waiting');
    expect(reportState(r, has('night2Prep'))).toBe('on');
    expect(reportState(r, has('night2Prep', 'wyattArmed'))).toBe('gone');
    expect(reportState(r, has('night2Prep', 'porchlight1Seen', 'wyattArmed'))).toBe('seen');
    expect(lines[r.call]).toMatchObject({ speaker: 'junie' });
  });

  it("comes before a news report he's gone on without, and the prep waits for it", () => {
    const flags = new Set(['night1Held', 'gasStationVisited', 'night2Prep']);
    const n = new NewsReports(config, new EventBus());
    n.progress = { has: (f) => flags.has(f) };
    n.clock = { phase: 'dusk', day: 2 };
    expect(n.current().id).toBe('porchlight1');
    expect(n.showOn()).toBe(true);
    flags.add('porchlight1Seen');
    expect(n.current().id).toBe('news1'); // still on, if he wants it
    expect(n.showOn()).toBe(false);
  });

  it("the prep's clock stands still while it's on, up to a point", () => {
    const n = new NightTwo(config, new EventBus());
    n.nc = config.night2;
    Object.assign(n, { clock: { phase: 'dusk', currentPhase: { seconds: 100 }, phaseElapsed: 0 }, said: new Set(['ask']), prepT: 0, showT: 0, showOn: () => true, handOver() {} });
    for (let i = 0; i < 60; i++) n.updatePrep(1);
    expect(n.prepT).toBe(0);
    for (let i = 0; i < 100; i++) n.updatePrep(1);
    expect(n.prepT).toBeGreaterThan(30);
  });
});

describe('when the dogs go quiet', () => {
  it('the crickets stop before a wave, and come back after it', () => {
    const n = new NightTwo(config, new EventBus());
    n.nc = config.night2;
    Object.assign(n, { state: 'night', quietLeft: 0, hushFor: null });
    expect(n.soon('horde', false, 0.1)).toBe(false);
    expect(n.quiet).toBe(false);
    let waited = 0;
    while (!n.soon('horde', true, 0.1)) {
      expect(n.quiet).toBe(true);
      waited += 0.1;
      expect(waited).toBeLessThan(4);
    }
    expect(waited).toBeGreaterThan(config.night2.hush.before - 0.3);
    expect(n.quiet).toBe(true); // and a little after
    expect(config.night2.horde.first).toBeGreaterThan(config.night2.hush.before);
    expect(config.night2.mutants.gap).toBeGreaterThan(config.night2.hush.before);
  });

  it('every bed goes out at once, and nothing calls', () => {
    const levels = [];
    const sfx = { ready: true, files: { sfx: {} }, loop: (name) => ({ level: (v, s) => levels.push([name, v, s]), stop() {} }) };
    const a = new Ambience(config.ambience, sfx, null);
    const state = (stopped) => ({ ...ambienceState({ running: true, clock: null, muffled: 1, quietStyles: [], listener: { x: 0, z: 0 }, stopped }), night: 1 });
    a.update(0.1, state(false));
    expect(levels.at(-1)[1]).toBeGreaterThan(0.1);
    a.update(0.1, state(true));
    expect(levels.at(-1)).toEqual(['ambNight', 0, config.ambience.stop.seconds]);
    a.update(0.1, state(false));
    expect(levels.at(-1)[1]).toBeGreaterThan(0.1);
    expect(levels.at(-1)[2]).toBe(config.ambience.stop.back);
  });
});
