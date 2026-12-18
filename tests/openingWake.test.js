// The opening's waking scene rebuilt (Dec 18, Aaron's picks): opening.wake's data (about 20 s, the emergency
// band's fragments, the monitors' crawl, Ellen at the radio, the kids asleep), the station's family hidden and
// restored exactly (skipped or not), its anchors, the lines as it ends, the crawl's pure parts and the new poses.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { holdFamily, restoreFamily, wakeAnchors, linesAtEnd } from '../src/story/openingWake.js';
import { crawlX, crawlText, cardAt, CRAWL_W } from '../src/render/alertCrawl.js';
import { validateCutscenes, cutsceneLength } from '../src/story/cutsceneTimeline.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { FamilyRenderer } from '../src/render/FamilyRenderer.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import { makeMap, makeGround, config } from './mapFixture.js';

const wake = cutsceneData.cutscenes.find((c) => c.id === 'opening.wake');
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const at = (pred) => wake.tracks.filter(pred);

describe('opening.wake (Dec 18)', () => {
  it('is valid, starts black, runs about 20 s and hands back fading up', () => {
    expect(validateCutscenes([wake], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(wake.startBlack).toBe(true);
    expect(cutsceneLength(wake)).toBeGreaterThanOrEqual(18);
    expect(cutsceneLength(wake)).toBeLessThanOrEqual(25);
    expect(wake.handBack).toBeGreaterThan(0);
    // It ends on black (so the station's family can come back unseen).
    const fades = at((e) => e.do === 'fade');
    expect(fades[fades.length - 1].to).toBe(1);
    expect(fades.some((f) => f.to === 0)).toBe(true);
  });

  it('plays three short fragments of the emergency band before Ellen speaks, drafts all', () => {
    const band = at((e) => e.do === 'line' && e.line.startsWith('opening.band.'));
    expect(band.length).toBe(3);
    const ellen = at((e) => e.do === 'line' && e.line === 'day1.01')[0];
    expect(ellen).toBeTruthy();
    for (const e of band) {
      const l = lines[e.line];
      expect(l.speaker).toBe('band');
      expect(l.channel).toBe('radio');
      expect(l.draft && l.cued).toBe(true);
      expect(l.text.split(/\s+/).filter((w) => /\w/.test(w)).length).toBeLessThanOrEqual(8);
      expect(l.hold).toBeGreaterThan(0);
      expect(e.at).toBeLessThan(ellen.at);
    }
    expect(config.story.speakers.band).toBeTruthy();
    // The three subjects Aaron picked: the shelter-in-place alert, Site GZ called, the army's cordon.
    const texts = band.map((e) => lines[e.line].text).join(' ');
    expect(texts).toMatch(/shelter in place/i);
    expect(texts).toMatch(/Site GZ/);
    expect(texts).toMatch(/cordon/i);
    // Day 1's second line still isn't in it: it plays as it ends (FirstDay).
    expect(at((e) => e.line === 'day1.02').length).toBe(0);
  });

  it('cuts the band off before Ellen turns and speaks, and puts the alert on the monitors from the start', () => {
    const stop = at((e) => e.stop === 'bandStatic')[0];
    const loop = at((e) => e.sfx === 'bandStatic' && e.loop)[0];
    const turn = at((e) => e.do === 'face' && e.actor === 'ellen')[0];
    const ellen = at((e) => e.line === 'day1.01')[0];
    expect(loop.at).toBe(0);
    expect(stop.at).toBeLessThanOrEqual(turn.at);
    expect(turn.toward).toBe('player');
    expect(turn.at + turn.seconds).toBeLessThanOrEqual(ellen.at + 0.5);
    const crawl = at((e) => e.do === 'emit' && e.event === 'station:crawl')[0];
    expect(crawl.at).toBe(0);
    expect(crawl.payload.crawl.length).toBeGreaterThan(0);
  });

  it('has its own Ellen at the radio and the kids asleep', () => {
    const pose = (id) => at((e) => e.do === 'pose' && e.actor === id).map((e) => e.pose);
    expect(pose('ellen')).toEqual(['desk', 'chair']);
    expect(pose('wyatt')).toEqual(['asleep']);
    expect(pose('junie')).toEqual(['asleep']);
    expect(wake.actors.map((a) => a.look).sort()).toEqual(['ellen', 'junie', 'wyatt']);
    expect(wake.light).toBe(0); // lit by the room, not the camera's lamp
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
    return { drop: p.root.position.y, rot: (name) => p.list[p.names.indexOf(name)].rotation };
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

  it('puts the kids asleep on the floor, heads down, Junie still holding her rabbit', () => {
    const w = posed('wyatt', 'asleep');
    expect(w.drop).toBeLessThan(-0.6);
    expect(w.rot('head').x).toBeGreaterThan(0.3);
    const j = posed('junie', 'asleep');
    expect(j.rot('elbowR').x).toBeLessThan(-1.2); // the hug
    // Their heads fall toward each other (opposite sides).
    expect(Math.sign(w.rot('head').z)).toBe(-Math.sign(j.rot('head').z));
  });
});
