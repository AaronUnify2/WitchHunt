// Captain Porchlight (Dec 24, Aaron's idea, song, picks and timestamps; docs/MEDIA_PLAN.md): the show's lines on his take,
// the puppets worked from its clock, its place at dusk on Day 2, and the crickets stopping before each of that night's waves.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { config } from './mapFixture.js';
import { readRoom, addRoom } from '../src/render/rooms.js';
import { PARTS, partAt, flap, pop, sings, starAt, faceAt, LAST_BLINK, SLACK, slackAt, loosePoint, buildPorchlightFilm, CAST, CHILDREN, COME } from '../src/render/porchlightFilm.js';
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
  // Dec 25 (Aaron): Junie, to Ellen, once it's over; Ellen looks at her, then at Tom, and says nothing.
  it('ends on the secret, and on Ellen saying nothing', () => {
    const lines = cs.tracks.filter((e) => e.do === 'line');
    const last = lines.at(-1);
    expect(dialogueData.lines.find((l) => l.id === last.line)).toMatchObject({ speaker: 'junie', text: "We're not supposed to tell you." });
    // Dec 27 (Aaron: "we need to put those lines together"): the school first, straight before it.
    const school = lines.at(-2);
    expect(school.line).toBe('porch1.junie.1');
    expect(school.at).toBeGreaterThan(T0 + TAKE - 1.9);
    expect(last.at - school.at).toBeLessThan(3.5);
    const looks = cs.tracks.filter((e) => e.do === 'gaze');
    expect(looks.find((e) => e.actor === 'junie' && e.toward === 'ellen').at).toBeLessThan(last.at);
    expect(looks.filter((e) => e.actor === 'ellen' && e.at > last.at).map((e) => e.toward ?? e.target)).toEqual(['junie', 'camera']);
    expect(lines.some((e) => dialogueData.lines.find((l) => l.id === e.line).speaker === 'ellen')).toBe(false);
  });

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

  it('the child who sings alone is the felt girl: we stay in the show, on her, till she has sung it all', () => {
    const child = sung[10];
    expect(lines[child.line].speaker).toBe('feltGirl');
    expect(config.story.speakers.feltGirl).toMatchObject({ silent: true, unnamed: true });
    const show = cs.camera.filter((k) => k.at >= T0 && k.at < T0 + cues.soon);
    expect(show.every((k) => k.anchor === 'porchStage')).toBe(true);
    expect(cs.camera.filter((k) => k.cut && k.at > child.at + 0.01)[0].at).toBeCloseTo(T0 + cues.blind, 2);
    expect(cues.solo[0][0]).toBeGreaterThan(cues.child);
    expect(cues.solo.at(-1)[1]).toBeLessThan(cues.blind);
    // None of the family sings (their mouths don't).
    for (const e of sung) expect(['captain', 'feltGirl']).toContain(lines[e.line].speaker);
    expect(config.story.speakers.captain).toMatchObject({ silent: true, unnamed: true });
  });

  it('nobody mentions the man in the suit, and nobody in it is afraid', () => {
    const said = dialogueData.lines.filter((l) => l.id.startsWith('porch1.') || l.id === 'board.porchlight1');
    for (const l of said) expect(l.text).not.toMatch(/\bman\b|suit|glasses|who was that|scar(ed|y)|afraid|teeth/i);
    expect(said.some((l) => l.speaker === 'junie' && l.text === 'We watched this at school.')).toBe(true);
  });
});

describe('the puppets', () => {
  it('has every piece the show moves, and is no heavier than it was made to be', () => {
    const groups = Object.keys(room.header.groups);
    const want = ['room', 'glow', 'door', 'redsky', 'rdoor', 'blind', 'shadow', 'shadowArm', 'bolt', 'shade', 'hour', 'minute', 'out', 'rain', 'capBulb'];
    for (const k of CAST) want.push(`${k}Head`, `${k}Body`);
    for (const k of CAST) if (k !== 'man') want.push(`${k}Jaw`);
    for (const k of ['cap', ...CHILDREN]) want.push(`${k}ArmR`, `${k}ForeR`, `${k}ArmL`, `${k}ForeL`);
    for (const k of CHILDREN) want.push(`${k}Star`, `${k}Stars`, `${k}StarsH`);
    for (const k of ['Eye', 'Lid', 'Low', 'Brow']) want.push(`cap${k}R`, `cap${k}L`);
    want.push('granArm', 'dadArm', 'dadFore', 'manArm', 'manFore');
    for (const g of want) expect(groups, g).toContain(g);
    expect(room.header.indices / 3).toBeLessThan(97e3);
    expect((statSync('public/rooms/porchlight.bin').size + statSync('public/rooms/porchlight.webp').size) / 1e6).toBeLessThan(3.2);
  });

  // Dec 27 (Aaron): "let's make it that he is not actually a puppet": he blinks, and his face feels what he sings.
  it('the Captain blinks, now and then, and once more when everybody has stopped; one eye a hair behind', () => {
    const shut = [];
    let was = 0;
    for (let t = 0; t < cues.soon + 2.7; t += 1 / 60) {
      const { R } = faceAt(t, cues).shut;
      if (R > 0.99 && was <= 0.99) shut.push(t);
      was = R;
    }
    expect(shut.length).toBeGreaterThanOrEqual(5);
    expect(shut.length).toBeLessThanOrEqual(7); // (seldom enough to doubt it)
    expect(shut[0]).toBeGreaterThan(cues.captain); // (his close-up)
    expect(shut.at(-1)).toBeGreaterThan(cues.soon + COME + LAST_BLINK);
    for (const [i, t] of shut.entries()) if (i) expect(t - shut[i - 1]).toBeGreaterThan(1.5);
    const mid = shut[0] - 0.05;
    expect(faceAt(mid, cues).shut.L).toBeLessThan(faceAt(mid, cues).shut.R);
  });

  it('is sorry when he sings that Daddy is not the same, and nobody at all once the man has come', () => {
    const sorry = faceAt(cues.leave + 1.8, cues);
    expect(sorry.worry).toBeCloseTo(1);
    expect(sorry.lid).toBeLessThan(0.7);
    expect(faceAt(cues.good + 0.5, cues).low).toBeGreaterThan(0.6); // (a smile that gets to his eyes)
    expect(faceAt(cues.soon + COME + 0.2, cues)).toMatchObject({ lid: 1, low: 0, up: 0, worry: 0 });
  });

  it('knows which part of the song it is in', () => {
    expect(partAt(0, cues)[0]).toBe('title');
    for (const p of PARTS) expect(partAt(cues[p] + 0.01, cues)[0]).toBe(p);
  });

  it('mouths flap to a beat of their own; a star goes on with a press', () => {
    for (let t = 0; t < 5; t += 0.07) {
      expect(flap(t, 3.7)).toBeGreaterThanOrEqual(0);
      expect(flap(t, 3.7)).toBeLessThanOrEqual(1);
    }
    expect(pop(0)).toBe(0);
    expect(pop(0.2)).toBeGreaterThan(1);
    expect(pop(2)).toBeCloseTo(1);
  });

  it('the girl sings her line a syllable at a time, and shuts her mouth after it', () => {
    for (const [a, b, wide] of cues.solo) expect(sings((a + b) / 2, cues.solo)).toBeGreaterThan(wide * 0.6);
    expect(sings(cues.solo[0][0] - 0.1, cues.solo)).toBe(0);
    expect(sings(41.4, cues.solo)).toBeLessThan(0.05); // (the breath before the last word)
    expect(sings(cues.blind + 0.02, cues.solo)).toBe(0);
  });

  it('can be run to any moment, forward or back', () => {
    addRoom('porchlight', room);
    const g = buildPorchlightFilm(spec);
    const film = g.userData.porchlight;
    expect(film.ready).toBe(true);
    const { root, part, rods } = film.show;
    const seen = () => Object.keys(root).filter((k) => root[k].visible);
    const at = (t) => g.userData.film(t);
    // A fine day; and he's there, at the back, from the first shot.
    at(cues.hello + 1.5);
    expect(seen()).toEqual(['cap', 'girl', 'boy', 'man']);
    expect(root.man.position.z).toBeLessThan(root.cap.position.z - 0.8);
    const y = root.cap.position.y;
    // The bark stops with its mouth open; the sky comes down red.
    at(cues.quiet - 0.05);
    expect(part.redsky.visible).toBe(false);
    at(cues.bed - 0.1);
    expect(part.redsky.visible).toBe(true);
    const still = part.dogJaw.rotation.x;
    expect(still).toBeGreaterThan(0.05);
    // Under the bed, both of them, lying down.
    at(cues.bed + 3);
    for (const k of CHILDREN) expect(root[k].rotation.x, k).toBeCloseTo(Math.PI / 2);
    at(cues.grandma + 1);
    expect(seen()).toEqual(['gran']);
    expect(part.rain.visible).toBe(true);
    // A star each, for doing as they were told, and not before.
    for (const k of CHILDREN) {
      at(starAt(k, cues) - 0.05);
      expect(part[`${k}Star`].visible, k).toBe(false);
      at(starAt(k, cues) + 0.5);
      expect(part[`${k}Star`].visible, k).toBe(true);
      expect(part[`${k}Stars`].visible, k).toBe(false);
    }
    // The bolt goes across, and stays across while they count.
    at(cues.lock);
    const open = part.bolt.position.x;
    at(cues.count + 0.5);
    expect(part.bolt.position.x).toBeGreaterThan(open + 0.03);
    // The nights go by: Grandma at the window, then the man, then nobody.
    const step = (cues.daddy - cues.more) / 2;
    at(cues.more + 0.2 * step);
    expect(seen()).toEqual(['girl', 'boy', 'gran']);
    at(cues.more + 0.7 * step);
    expect(seen()).toEqual(['girl', 'boy', 'man']);
    at(cues.more + 1.7 * step);
    expect(seen()).toEqual(['girl', 'boy']);
    // Dad's mouth opens once, in the song's quiet beat, with nothing said.
    at(cues.nothing - 0.5);
    expect(part.dadJaw.rotation.x).toBe(0);
    at(cues.nothing + 0.6);
    expect(part.dadJaw.rotation.x).toBeGreaterThan(0.3);
    // The door's shut on him; his shadow waves, and stops.
    at(cues.leave + 1.5);
    expect(root.dad.visible).toBe(false);
    expect(part.rdoor.rotation.y).toBeCloseTo(0);
    expect(part.shadow.visible).toBe(true);
    at((cues.solo.at(-1)[0] + cues.solo.at(-1)[1]) / 2);
    expect(seen()).toEqual(['girl']);
    expect(part.girlJaw.rotation.x).toBeGreaterThan(0.3);
    expect(part.shadow.visible).toBe(true); // he's behind her
    const arm = [0.6, 0.8, 1.0].map((d) => (at(cues.blind + d), part.shadowArm.rotation.z));
    for (const z of arm) expect(z).toBeCloseTo(arm[0], 6);
    // Well done: covered in stars. Then the headlights; and he's in front of them all.
    at(cues.good + 0.5);
    expect(seen()).toEqual(['cap', 'girl', 'boy']);
    for (const k of CHILDREN) expect(part[`${k}StarsH`].visible, k).toBe(true);
    at(cues.soon + COME - 0.05);
    expect(root.man.visible).toBe(false);
    at(cues.soon + COME + 1.2);
    expect(root.man.position.z).toBeGreaterThan(root.cap.position.z + 0.5);
    // And back to the start, as it was.
    at(cues.hello + 1.5);
    expect(root.cap.position.y).toBeCloseTo(y);
    expect(part.redsky.visible).toBe(false);
    for (const k of CHILDREN) expect(part[`${k}Star`].visible).toBe(false);
    // Rods to every hand; none to his.
    expect(Object.keys(rods)).toEqual(['girlR', 'girlL', 'boyR', 'boyL', 'dad']);
    expect(film.show.strings.length).toBe(6); // (the Captain's on strings: Dec 27)
    // Dec 27 (Aaron's pick): saluting, the string to that hand goes slack; and his arm stays up.
    const { strings, loose, arm: arms } = film.show;
    at(cues.captain + SLACK - 0.02);
    const up = arms.capR.hand.y;
    expect(strings[0].m.visible && !loose.visible).toBe(true);
    at(cues.captain + SLACK + 1.2);
    expect(loose.visible && !strings[0].m.visible && strings[1].m.visible).toBe(true);
    expect(arms.capR.hand.y).toBeGreaterThan(up - 0.02);
    at(cues.bed + 0.4);
    expect(strings[0].m.visible && !loose.visible).toBe(true); // (and nobody remarks on it)
    g.userData.dispose();
  });
});

describe('the slack string', () => {
  it('is taut, drops, and hangs in a loop below his hand', () => {
    expect(slackAt(cues.captain, cues)).toBe(0);
    expect(slackAt(cues.captain + SLACK + 1, cues)).toBeGreaterThan(0.95);
    expect(slackAt(cues.dogs, cues)).toBe(0);
    const [a, b] = [[0, 0.4, 0], [0, 1.7, 0]];
    expect(loosePoint(a, b, 0, 1)).toEqual(a);
    expect(loosePoint(a, b, 1, 1)[1]).toBeCloseTo(1.7, 1);
    expect(loosePoint(a, b, 0.14, 1)[1]).toBeLessThan(0.3);
    expect(loosePoint(a, b, 0.14, 0)[1]).toBeGreaterThan(0.5);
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
