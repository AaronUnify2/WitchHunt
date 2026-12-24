// The aliens' Western, "The Ranger Falls Down" (Dec 21, Aaron's idea, script and take): Part One's last scene. Its
// lines on his timestamps, each gone before the next; the film's picture on the same clock; its lettering; the
// monitors; the family hidden for it; and its place: after the knockdown's blackout, before the end card (or the wake).
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { FILM, SETS, setAt, ease } from '../src/render/westernFilm.js';
import { filmCard, FILM_CARDS } from '../src/ui/filmCards.js';
import { NewsReports, REPORTS, FINALE } from '../src/story/NewsReports.js';
import { StationRenderer } from '../src/render/StationRenderer.js';
import { CrashedPlane } from '../src/encounters/CrashedPlane.js';
import { validateCutscenes, cutsceneLength, cameraAt } from '../src/story/cutsceneTimeline.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import { config } from './mapFixture.js';

const cs = cutsceneData.cutscenes.find((c) => c.id === FINALE);
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const said = cs.tracks.filter((e) => e.do === 'line');
const T0 = cs.tracks.find((e) => e.sfx === 'western').at;

describe('western.finale (Dec 21)', () => {
  it('is valid, starts and ends on black, and lasts as long as the take', () => {
    expect(validateCutscenes([cs], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(cs.startBlack).toBe(true);
    const fades = cs.tracks.filter((e) => e.do === 'fade');
    expect(fades[0].to).toBe(0);
    expect(fades[fades.length - 1].to).toBe(1);
    expect(cutsceneLength(cs) - T0).toBeGreaterThanOrEqual(88);
    expect(cutsceneLength(cs) - T0).toBeLessThan(89);
    expect(cs.skippable).not.toBe(false);
    expect(existsSync('public/audio/sfx/western.mp3')).toBe(true);
    expect(cs.tracks.find((e) => e.sfx === 'western').offset).toBe(0); // whole, from its start
  });

  it("says the locked script on Aaron's timestamps, never as radio, each line gone before the next", () => {
    const at = [4, 14, 20, 26.8, 31.8, 33, 38, 41, 46, 51, 52.6, 55, 59, 62, 68, 73, 76, 81];
    expect(said.map((e) => Number((e.at - T0).toFixed(2)))).toEqual(at);
    expect(said.map((e) => lines[e.line].text).join(' ')).toBe(
      'Howdy, humans. This here is a true story. There once was a sky wagon, minding its own business. Then come an iron bird, and shot it in the saddle. ' +
        'So our hero got on his horse, and rode into town. He ordered one milk. He knew what it was for. But this town had a Ranger. And the Ranger had a very big star. ' +
        '"This county ain\'t big enough," said the Ranger. It is four hundred square miles. We measured. They drew. Our hero was faster. Remember that. ' +
        'The Ranger fell down. The Ranger... fell down. And so the town was ours. The end. See you soon, Ranger.',
    );
    said.forEach((e, i) => {
      expect(e.radio).toBe(false); // Tom's miles off: a face line would come over the radio
      const l = lines[e.line];
      expect(l.speaker).toBe('western');
      const gone = e.at + l.text.length / 45 + l.hold + 0.25;
      expect(gone).toBeLessThanOrEqual(said[i + 1]?.at ?? cutsceneLength(cs));
    });
    expect(config.story.speakers.western.silent).toBe(true);
  });

  it("runs the film on the take's clock, each shot on the set being filmed", () => {
    const film = cs.actors.find((a) => a.kind === 'western');
    expect(film.start).toBe(T0);
    for (const [a, b] of [['wagon', 14], ['bird', 20], ['horse', 26.8], ['milk', 31.8], ['ranger', 38], ['drew', 55], ['falls', 62], ['soon', 81]]) expect(FILM[a]).toBe(b);
    for (let t = 0.02; t < 80.2; t += 0.1) {
      const c = cameraAt(cs.camera, T0 + t);
      expect(c.anchor).toBe('westernStage');
      expect(Math.abs(c.pos[0] - SETS[setAt(t)])).toBeLessThan(5);
    }
    expect([10, 28, 35, 50].map(setAt)).toEqual(['desert', 'ride', 'saloon', 'street']);
    expect([ease(0, 1, 2), ease(1.5, 1, 2), ease(3, 1, 2)]).toEqual([0, 0.5, 1]);
  });

  it('has its title as the narrator starts, THE END on "The end", and every card it asks for', () => {
    const cards = cs.tracks.filter((e) => e.osd?.tv?.film !== undefined);
    const at = (card) => cards.find((e) => e.osd.tv.film === card).at - T0;
    expect(at('title')).toBeCloseTo(4);
    expect(at('end')).toBeCloseTo(76);
    for (const e of cards) if (!['', 'above'].includes(e.osd.tv.film)) expect(FILM_CARDS).toContain(e.osd.tv.film);
    expect(filmCard('title')).toMatch(/THE RANGER.*FALLS DOWN.*A TRUE STORY/s);
    expect(filmCard('ranger')).toMatch(/TOM HALE.*AS THE RANGER/s);
    // Dec 24 (Aaron: "play it completely deadpan"): no asides on the cards.
    for (const c of FILM_CARDS) expect(filmCard(c)).not.toMatch(/AVAILABLE|>\(|OF THE RANGER/);
    expect(filmCard('')).toBe('');
    expect(filmCard('none such')).toBe('');
    // Its letters' paths have their own ids.
    const ids = [...filmCard('title').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(existsSync('src/fonts/rye.woff2') && existsSync('src/fonts/rye-OFL.txt')).toBe(true);
  });

  it('opens on the empty comms room (stand by, then the hat) and ends on the station from above, three torches going out', () => {
    const shots = cs.tracks.filter((e) => e.event === 'station:crawl').map((e) => e.payload.news);
    expect(shots).toEqual(['standby', 'hat']);
    expect(cameraAt(cs.camera, 1).anchor).toBe('newsRoom');
    const last = cameraAt(cs.camera, T0 + 81);
    expect(last.anchor).toBe('home');
    expect(last.pos[1]).toBeGreaterThan(12);
    for (const n of ['ellen', 'wyatt', 'junie']) {
      const a = cs.actors.find((x) => x.id === n);
      const go = cs.tracks.find((e) => e.do === 'move' && e.actor === n);
      expect(a.anchor).toBe('home');
      expect(go.to[2]).toBeLessThan(a.pos[2] - 15); // south, out of the gate
      expect(cs.actors.some((x) => x.id === `t${n}` && x.kind === 'glow')).toBe(true);
    }
  });

  it('slides the gate open before the first of them reaches it, and only in the picture (Aaron: they walked through it shut)', () => {
    const gate = cs.tracks.find((e) => e.event === 'station:gate');
    const { from, seconds } = gate.payload;
    const open = gate.at + (1 - from) * seconds;
    for (const n of ['ellen', 'wyatt', 'junie']) {
      const z0 = cs.actors.find((x) => x.id === n).pos[2];
      const go = cs.tracks.find((e) => e.do === 'move' && e.actor === n);
      const reaches = go.at + ((z0 + config.station.layout.fenceRadius) / (z0 - go.to[2])) * go.seconds;
      expect(reaches).toBeGreaterThan(open + 0.2);
    }
    const r = Object.create(StationRenderer.prototype);
    r.setGateShown(gate.payload);
    expect(r.gateShown).toEqual({ open: from, seconds });
    r.setGateShown(null); // as the cutscene ends, skipped or not
    expect(r.gateShown).toBeNull();
  });

  it("hides the family for it, leaves Tom where he fell, and isn't one of the reports", () => {
    const on = {};
    const bus = { on: (e, f) => ((on[e] = f), () => {}), emit() {} };
    const family = [{ visible: true }, { visible: true }, { visible: true }];
    const moved = [];
    const played = [];
    const n = new NewsReports(config, bus);
    n.init({
      cutscenes: { active: false, namedAnchors: new Map(), anchor: () => ({ x: 0, z: 0 }), play: (id) => played.push(id) },
      station: { layout: { cabin: { x: 0, z: 0 }, centre: { x: 3, z: 4 } }, renderer: { family } },
      player: { teleport: (...a) => moved.push(a) },
      progress: { has: () => false, setFlag: () => moved.push('flag') },
      inRoom: () => true,
    });
    const stage = n.cutscenes.namedAnchors.get('westernStage')();
    expect(stage.dy).toBeGreaterThan(config.news.studioHeight + 50);
    on['cutscene:started']({ id: FINALE });
    expect(n.familyHeld).not.toBeNull();
    on['cutscene:ended']({ id: FINALE });
    expect(n.familyHeld).toBeNull();
    expect(moved).toEqual([]);
    expect(REPORTS.some((r) => r.cutscene === FINALE)).toBe(false);
    // The debug menu's button.
    const items = [];
    n.addDebugItems({ category: () => ({ addItem: (label, f) => items.push([typeof label === 'function' ? label() : label, f]) }) });
    items.find(([l]) => /Western/.test(l))[1]();
    expect(played).toEqual([FINALE]);
  });

  function knockdown(part, has = () => true) {
    const log = [];
    const p = Object.create(CrashedPlane.prototype);
    Object.assign(p, {
      state: 'mothman',
      cfg: { release: { part } },
      combat: { clearHealthFloor() {} },
      flyer: { stop() {} },
      player: { position: { x: 0, z: 0 }, yaw: 0 },
      bus: { emit: (e) => log.push(e) },
      wake: () => log.push('wake'),
      cutscenes: {
        namedAnchors: new Map(),
        play(id, { onDone }) {
          if (!has(id)) return false;
          log.push(id);
          onDone();
          return true;
        },
      },
    });
    p.blackout();
    return log;
  }

  it('plays between the blackout and the end of Part One, or the wake with Part Two out', () => {
    expect(knockdown(1)).toEqual(['plane.blackout', FINALE, 'release:partOneEnded']);
    expect(knockdown(2)).toEqual(['plane.blackout', FINALE, 'wake']);
    expect(knockdown(1, (id) => id !== FINALE)).toEqual(['plane.blackout', 'release:partOneEnded']); // never stuck
  });
});
