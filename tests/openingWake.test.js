// The opening (Dec 18; its upgrade Dec 21, docs/OPENING_PLAN.md): opening.wake's data (the technician on the band and
// what answers him, Ellen at the radio, the kids woken), opening.coldOpen's (Site GZ), the station's family hidden and
// restored exactly (skipped or not), its anchors, the lines as it ends, the crawl's pure parts and the new poses.
import { statSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { holdFamily, restoreFamily, wakeAnchors, linesAtEnd, openingSpots } from '../src/story/openingWake.js';
import { crawlX, crawlText, cardAt, CRAWL_W } from '../src/render/alertCrawl.js';
import { validateCutscenes, cutsceneLength } from '../src/story/cutsceneTimeline.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { BUNKS, BUNK_TOP } from '../src/render/stationInterior.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import { makeMap, makeGround, config } from './mapFixture.js';
import { soundRank } from '../src/core/gameFiles.js';

const wake = cutsceneData.cutscenes.find((c) => c.id === 'opening.wake');
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const at = (pred) => wake.tracks.filter(pred);

describe('opening.wake (Dec 21: Aaron\'s locked script)', () => {
  const line = (id) => at((e) => e.do === 'line' && e.line === id)[0];
  const ends = (id) => line(id).at + lines[id].text.length / (lines[id].rate ?? config.subtitles.lettersPerSecond) + lines[id].hold;

  it('is valid, starts black, runs about half a minute and never fades out: Tom just stands up', () => {
    expect(validateCutscenes([wake], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(wake.startBlack).toBe(true);
    expect(cutsceneLength(wake)).toBeGreaterThanOrEqual(26);
    expect(cutsceneLength(wake)).toBeLessThanOrEqual(35); // (Jan 2: the Caller's got more to say)
    const fades = at((e) => e.do === 'fade');
    expect(fades[fades.length - 1].to).toBe(0);
    expect(at((e) => e.do === 'eye').pop().height).toBe(1.7);
    expect(at((e) => e.do === 'fov').pop().to).toBeUndefined(); // back to his own
  });

  // Jan 2 (Aaron: "the caller saying the exact same lines"): it gives him back his words, then his question, then answers as him.
  it('has the technician call, and something answer in his own voice: only ever his own words, under the same name', () => {
    const said = at((e) => e.do === 'line' && e.line.startsWith('opening.gz.')).map((e) => lines[e.line]);
    expect(said.map((l) => l.speaker)).toEqual(['gzRadio', 'gzRadio', 'gzOther', 'gzRadio', 'gzOther', 'gzRadio', 'gzOther']);
    const call = said.filter((l) => l.speaker === 'gzRadio');
    for (const l of said.filter((x) => x.speaker === 'gzOther')) {
      expect(l.caller).toBe(true);
      expect(l.rate).toBeLessThan(config.subtitles.lettersPerSecond / 4);
      expect(call.some((c) => c.text.startsWith(l.text.replace(/\.\.\.$/, '')))).toBe(true);
    }
    const { gzRadio, gzOther } = config.story.speakers;
    expect(gzOther.name).toBe(gzRadio.name);
    expect(gzOther.color).toBe(gzRadio.color);
  });

  it('plays every line of his and its from the one file, each with its subtitle, and cuts the last as the set goes off', () => {
    const cold = cutsceneData.cutscenes.find((c) => c.id === 'opening.coldOpen');
    const off = at((e) => e.stop === 'bandStatic')[0].at;
    for (const cs of [cold, wake]) {
      const talk = cs.tracks.filter((e) => e.do === 'line' && /gz\./.test(e.line));
      const voice = cs.tracks.filter((e) => e.sfx === 'gzVoice');
      expect(voice).toHaveLength(talk.length);
      for (let i = 0; i < talk.length; i++) {
        expect(config.story.speakers[lines[talk[i].line].speaker].silent).toBe(true); // no blips over him
        expect(voice[i].at - talk[i].at).toBeGreaterThanOrEqual(0);
        expect(voice[i].at - talk[i].at).toBeLessThan(0.3);
        if (i) expect(voice[i].offset).toBeGreaterThan(voice[i - 1].offset + voice[i - 1].until - voice[i - 1].at); // its own place in the file
      }
    }
    expect(at((e) => e.sfx === 'gzVoice').pop().until).toBeCloseTo(off);
    const dies = cold.tracks.find((e) => e.do === 'glitch' && e.amount === 1).at;
    expect(Math.abs(cold.tracks.filter((e) => e.sfx === 'gzVoice').pop().until - dies)).toBeLessThan(0.05);
    const file = statSync('public/audio/sfx/gzVoice.mp3').size;
    expect(file).toBeGreaterThan(config.cutscenes.longSound); // waited for, on a slow line
    expect(soundRank('sfx/gzVoice.mp3')).toBe(soundRank('sfx/training.mp3')); // and fetched with the film before it
  });

  it("has Ellen lift the microphone, never answer, and switch it off before she turns to him", () => {
    const pose = (id) => at((e) => e.do === 'pose' && e.actor === id).map((e) => e.pose);
    expect(pose('ellen')).toEqual(['listen', 'mic', 'switchoff', 'chair']);
    const mic = at((e) => e.pose === 'mic')[0];
    expect(mic.at).toBeLessThan(line('opening.gz.3').at);
    const stop = at((e) => e.stop === 'bandStatic')[0];
    const turn = at((e) => e.do === 'face' && e.actor === 'ellen')[0];
    expect(ends('opening.gz.7')).toBeLessThanOrEqual(stop.at + 0.01);
    expect(stop.at).toBeLessThanOrEqual(turn.at);
    expect(turn.toward).toBe('player');
    expect(turn.at + turn.seconds).toBeLessThanOrEqual(line('day1.01a').at + 0.5);
  });

  it('says her line word for word, in its four parts, and no two subtitles overlap', () => {
    const parts = ['a', 'b', 'c', 'd'].map((x) => lines[`day1.01${x}`]);
    expect(parts.map((l) => l.text).join(' ')).toBe(lines['day1.01'].text);
    const said = at((e) => e.do === 'line').map((e) => e.line);
    expect(said).not.toContain('day1.01');
    expect(said).not.toContain('day1.02'); // it plays as it ends (FirstDay)
    for (let i = 1; i < said.length; i++) expect(ends(said[i - 1])).toBeLessThanOrEqual(line(said[i]).at);
    expect(ends(said[said.length - 1])).toBeLessThanOrEqual(cutsceneLength(wake) + 0.01);
  });

  it('wakes the kids with the squeal and has them on their feet by the end; only the monitors say shelter in place', () => {
    const pose = (id) => at((e) => e.do === 'pose' && e.actor === id).map((e) => e.pose);
    expect(pose('wyatt')).toEqual(['bunk', 'propped', 'stand']);
    expect(pose('junie')).toEqual(['bunk', 'startled', 'stand']);
    expect(wake.actors.map((a) => a.look).filter(Boolean).sort()).toEqual(['ellen', 'junie', 'wyatt']);
    expect(wake.light).toBe(0); // lit by the room, not the camera's lamp
    const crawl = at((e) => e.do === 'emit' && e.event === 'station:crawl')[0];
    expect(crawl.at).toBe(0);
    expect(crawl.payload.keep).toBe(true); // still up as he takes over
    expect(crawl.payload.cards).toEqual(['Shelter in place']);
  });
});

describe('opening.coldOpen (Dec 21: Site GZ, test forty-one)', () => {
  const cold = cutsceneData.cutscenes.find((c) => c.id === 'opening.coldOpen');
  const on = (pred) => cold.tracks.filter(pred);

  it('is valid, under half a minute, over four cameras', () => {
    expect(validateCutscenes([cold], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(cutsceneLength(cold)).toBeLessThan(30);
    const cams = new Set(on((e) => e.do === 'osd').map((e) => e.osd.name.slice(-1)));
    expect([...cams].sort()).toEqual(['1', '2', '3', '4']);
    for (const e of on((x) => x.do === 'osd')) expect(e.osd.markCorner).toBe(true); // the stamp clear of the ring
  });

  it("kills the floodlights one bank at a time after the breaker's thrown, and the ring stays lit", () => {
    const lever = on((e) => e.lever === 1)[0];
    const banks = on((e) => e.do === 'site' && e.flood);
    expect(banks.length).toBe(4);
    expect(banks[0].at).toBeGreaterThan(lever.at);
    expect(banks.map((e) => e.flood.filter((f) => f === 0).length)).toEqual([1, 2, 3, 4]);
    const after = on((e) => e.do === 'portal' && e.at > banks[3].at && e.power !== undefined);
    for (const e of after) expect(e.power).toBeGreaterThan(0.5);
  });

  it('cuts his last line off with the surge, and ends on the trees leaning, in silence till they do', () => {
    const talk = on((e) => e.do === 'line');
    expect(lines[talk[talk.length - 1].line].text).toMatch(/\.\.\.$/);
    const lean = on((e) => e.lean === 1)[0];
    const cam4 = on((e) => e.do === 'osd').pop();
    expect(cam4.osd.name).toMatch(/04$/);
    const between = on((e) => e.sfx && e.at > cam4.at && e.at < lean.at - 0.1);
    expect(between).toEqual([]);
    for (const e of on((x) => x.until)) expect(e.until).toBeLessThanOrEqual(cam4.at);
  });
});

describe("the family as the waking hands over (Dec 21: no fade)", () => {
  it("puts the station's own exactly where the scene left them, facing Tom", () => {
    const layout = stationLayout(makeMap(1234).clearings[makeMap(1234).homeIndex], makeGround(1234), config.station.layout);
    const c = layout.cabin;
    const w = config.firstDay.wake;
    const tom = { x: c.x + w.dx, z: c.z - c.halfD + w.fromNorthWall };
    const spots = openingSpots(c, wake, tom);
    expect(spots.map((s) => s.pose)).toEqual(['chair', 'stand', 'stand']);
    expect(spots[0].x).toBeCloseTo(c.chair.x);
    for (const s of spots) {
      expect(zoneOf(layout, s.x, s.z)).toBe(3);
      const d = Math.hypot(tom.x - s.x, tom.z - s.z);
      expect(d).toBeGreaterThan(0.9); // clear of him
      expect(s.x + Math.sin(s.facing) * d).toBeCloseTo(tom.x);
      expect(s.z + Math.cos(s.facing) * d).toBeCloseTo(tom.z);
    }
    expect(Math.hypot(spots[1].x - spots[2].x, spots[1].z - spots[2].z)).toBeGreaterThan(0.45);
  });
});

describe("the station's family round the opening", () => {
  const meshes = () => [{ visible: true }, { visible: true }, { visible: false }]; // Junie away (taken, say)

  it('hides them all and gives them back exactly as they were', () => {
    const m = meshes();
    const was = holdFamily(m);
    expect(m.map((x) => x.visible)).toEqual([false, false, false]);
    restoreFamily(m, was);
    expect(m.map((x) => x.visible)).toEqual([true, true, false]);
  });

  it('is safe to restore twice, or with nothing held', () => {
    const m = meshes();
    const was = holdFamily(m);
    restoreFamily(m, was);
    restoreFamily(m, was);
    restoreFamily(m, null);
    expect(m.map((x) => x.visible)).toEqual([true, true, false]);
  });

  it("says Ellen's wake-up line after a skip that came before it, and her instruction always", () => {
    expect(linesAtEnd(false, new Set(['day1.01']))).toEqual(['day1.02']);
    expect(linesAtEnd(true, new Set())).toEqual(['day1.01', 'day1.02']);
    expect(linesAtEnd(true, new Set(['day1.01']))).toEqual(['day1.02']);
    expect(linesAtEnd(true, new Set(['day1.01a', 'day1.01b']))).toEqual(['day1.01', 'day1.02']); // cut short: whole, after
    expect(linesAtEnd(true, new Set(['day1.01d']))).toEqual(['day1.02']);
  });
});

describe("the scene's anchors and Tom's place", () => {
  const map = makeMap(1234);
  const ground = makeGround(1234);
  const layout = stationLayout(map.clearings[map.homeIndex], ground, config.station.layout);
  const c = layout.cabin;

  it("puts Ellen at the desk's chair and both on the cabin's floor", () => {
    expect(c.chair.x).toBeCloseTo(c.desk.x);
    expect(c.chair.z).toBeGreaterThan(c.desk.z);
    const floorY = 7.5;
    const a = wakeAnchors(c, floorY, (x, z) => ground.heightAt(x, z));
    expect(a.ellen.x).toBe(c.chair.x);
    expect(ground.heightAt(a.ellen.x, a.ellen.z) + a.ellen.dy).toBeCloseTo(floorY);
    expect(ground.heightAt(a.comms.x, a.comms.z) + a.comms.dy).toBeCloseTo(floorY);
    expect(a.comms.x).toBe(c.x);
  });

  it("wakes Tom in the comms room, near the chair and clear of the family's own places", () => {
    const w = config.firstDay.wake;
    const tom = { x: c.x + w.dx, z: c.z - c.halfD + w.fromNorthWall };
    expect(zoneOf(layout, tom.x, tom.z)).toBe(3);
    expect(Math.hypot(tom.x - c.chair.x, tom.z - c.chair.z)).toBeLessThan(2.5);
    for (const f of c.family) expect(Math.hypot(tom.x - f.x, tom.z - f.z)).toBeGreaterThan(0.75);
  });
});

describe("the monitors' alert crawl", () => {
  it('comes in from the right, runs left and comes round again', () => {
    expect(crawlX(0, 30, 200)).toBe(CRAWL_W);
    expect(crawlX(1, 30, 200)).toBe(CRAWL_W - 30);
    const lap = (200 + CRAWL_W) / 30;
    expect(crawlX(lap + 1, 30, 200)).toBeCloseTo(CRAWL_W - 30);
  });

  it('joins its items in capitals and takes its cards in turn', () => {
    expect(crawlText(['Stay indoors', ' do not approach ', ''])).toBe('STAY INDOORS  \u2022  DO NOT APPROACH');
    expect(cardAt(0, ['A', 'B'], 3)).toBe('A');
    expect(cardAt(3.5, ['A', 'B'], 3)).toBe('B');
    expect(cardAt(6.1, ['A', 'B'], 3)).toBe('A');
    expect(cardAt(1, [], 3)).toBe(null);
  });
});

describe('the new poses (Dec 18)', () => {
  const posed = (id, pose) => {
    const fr = new FamilyRenderer(config.family, [id]);
    fr.init(new THREE.Group(), [{ x: 0, z: 0 }], 0, 0);
    fr.setPose(0, pose);
    fr.update(5);
    const p = fr.people[0];
    return { shut: p.shut.value, drop: p.root.position.y, rot: (name) => p.list[p.names.indexOf(name)].rotation };
  };

  it('sits Ellen in the desk chair at the radio, and turned round in it', () => {
    for (const pose of ['desk', 'chair']) {
      const r = posed('ellen', pose);
      expect(r.rot('hipL').x).toBeLessThan(-1.2);
      expect(r.rot('kneeL').x).toBeGreaterThan(1.2);
      expect(r.drop).toBeLessThan(-0.3);
      expect(r.drop).toBeGreaterThan(-0.55);
    }
    expect(posed('ellen', 'desk').rot('spine').x).toBeGreaterThan(posed('ellen', 'chair').rot('spine').x); // leaning in to the radio
  });

  it('puts the kids asleep in the bunks, eyes shut, Junie still holding her rabbit', () => {
    const w = posed('wyatt', 'bunk');
    const j = posed('junie', 'bunk');
    for (const r of [w, j]) {
      expect(r.rot('root').x).toBeLessThan(-1.4); // lying down
      expect(r.shut).toBe(1);
    }
    expect(j.rot('root').y).toBeGreaterThan(0.9); // on her side, facing the room
    expect(Math.abs(w.rot('root').y)).toBeLessThan(0.2); // Dec 27 (Aaron): Wyatt flat on his back, his face to the room
    expect(w.rot('neck').y + w.rot('head').y).toBeGreaterThan(0.6);
    expect(j.rot('elbowR').x).toBeLessThan(-1.2); // the hug
    const up = posed('wyatt', 'propped');
    expect(up.rot('spine').x + up.rot('chest').x).toBeGreaterThan(0.7); // up on his elbow
    expect(up.shut).toBeLessThan(1);
    // Each lies on their own mattress, in the comms room.
    const cabin = stationLayout(makeMap(1234).clearings[makeMap(1234).homeIndex], makeGround(1234), config.station.layout).cabin;
    const bk = cabin.furniture.find((f) => f.id === 'bunks');
    expect(zoneOf({ cabin }, bk.x, bk.z)).toBe(3);
    for (const [id, i] of [['junie', 0], ['wyatt', 1]]) {
      const [x, y, ahead] = wake.actors.find((a) => a.id === id).pos;
      expect(Math.abs(cabin.x + x - bk.x)).toBeLessThan(0.3);
      expect(Math.abs(cabin.z - ahead - bk.z)).toBeLessThan(0.15);
      expect(y).toBeCloseTo(BUNKS[i] + BUNK_TOP, 2);
    }
  });
});
