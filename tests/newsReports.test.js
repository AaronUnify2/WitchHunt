// The TV news (Dec 21, Aaron's picks): news.report1's data (Dawn 1, about a minute, cutting between the comms room
// and Tri-State 6's broadcast), its lines (drafts, the anchor's own speaker), the report's window and Junie's call,
// the watch button only in the comms room, the family hidden and shown again, Tom stood behind them, the flag,
// the tunnel's call that remembers it, and the broadcast's pure parts.
import { describe, it, expect } from 'vitest';
import { NewsReports, REPORTS, reportState, viewSpot } from '../src/story/NewsReports.js';
import { WatchQueue } from '../src/story/WatchQueue.js';
import { EventBus } from '../src/core/EventBus.js';
import { tickerText, tickerAt, tvClock } from '../src/story/Cutscenes.js';
import { validateCutscenes, cutsceneLength, localToWorld } from '../src/story/cutsceneTimeline.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { STUDIO } from '../src/render/newsStudio.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import progressData from '../src/data/progress.json';
import { makeMap, makeGround, config } from './mapFixture.js';

const news = cutsceneData.cutscenes.find((c) => c.id === 'news.report1');
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const said = news.tracks.filter((e) => e.do === 'line');

describe('news.report1 (Dec 21)', () => {
  it('is valid, runs about a minute, ends on black and hands back fading up', () => {
    expect(validateCutscenes([news], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(news.style).toBe('news');
    const length = cutsceneLength(news);
    expect(length).toBeGreaterThanOrEqual(45);
    expect(length).toBeLessThanOrEqual(80);
    const fades = news.tracks.filter((e) => e.do === 'fade');
    expect(fades[fades.length - 1].to).toBe(1);
    expect(news.handBack).toBeGreaterThan(0);
    expect(news.rewatch).toBe(true);
  });

  it("says the approved script in order, every line a cued draft, the anchor's his own speaker", () => {
    const order = said.map((e) => e.line);
    expect(order).toEqual([
      'news1.junie.1', 'news1.dale.1', 'news1.dale.2', 'news1.ellen.1', 'news1.dale.3', 'news1.junie.2', 'news1.dale.4',
      'news1.wyatt.1', 'news1.ellen.2', 'news1.dale.5', 'news1.wyatt.2', 'news1.ellen.3', 'news1.dale.6', 'news1.junie.3', 'news1.dale.7',
    ]);
    for (const id of order) {
      expect(lines[id].draft && lines[id].cued).toBe(true);
      expect(lines[id].channel).toBe('face');
    }
    expect(config.story.speakers.dale.name).toMatch(/Tri-State 6/);
    expect(order.filter((id) => lines[id].speaker === 'dale').length).toBe(7);
    // The cover story, and the road north (Day 3's tunnel).
    expect(lines['news1.dale.2'].text).toMatch(/federal research site/);
    expect(lines['news1.dale.2'].text).toMatch(/chemical/);
    expect(lines['news1.dale.5'].text).toMatch(/Laurel Gap tunnel remains open/);
    // Its lines don't overlap: each starts after the last has had its time.
    for (let i = 1; i < said.length; i++) expect(said[i].at).toBeGreaterThan(said[i - 1].at + 1.5);
    expect(cutsceneLength(news)).toBeGreaterThan(said[said.length - 1].at);
  });

  it("plays each of the anchor's lines with its own voice file (silent until Suno's are uploaded)", () => {
    const dale = said.filter((e) => lines[e.line].speaker === 'dale');
    const voices = news.tracks.filter((e) => /^dale1[a-g]$/.test(e.sfx ?? ''));
    expect(voices.map((e) => e.sfx)).toEqual(['dale1a', 'dale1b', 'dale1c', 'dale1d', 'dale1e', 'dale1f', 'dale1g']);
    dale.forEach((e, i) => expect(voices[i].at).toBeCloseTo(e.at, 5));
    expect(news.tracks.some((e) => e.do === 'music' && e.sting === 'newsIntro')).toBe(true);
  });

  it('cuts between the room and the broadcast: its graphics on the TV shots only, the monitors following', () => {
    const osd = news.tracks.filter((e) => e.do === 'osd');
    expect(osd.some((e) => e.osd?.tv?.card)).toBe(true); // the title card
    expect(osd.filter((e) => e.osd?.tv?.lower).length).toBeGreaterThanOrEqual(5); // caption bars
    expect(osd.some((e) => e.osd?.tv?.tag === 'Earlier')).toBe(true); // the helicopter's pictures aren't live
    for (const e of osd) {
      if (e.osd?.tv) expect(e.look).toBe('broadcast');
      else expect(e.look).toBeNull(); // back in the room: the world's own look
    }
    const crawls = news.tracks.filter((e) => e.event === 'station:crawl').map((e) => e.payload.news);
    expect(new Set(crawls)).toEqual(new Set(['card', 'anchor', 'chopper']));
    // The anchors: the room, the studio, and home for the helicopter.
    expect(new Set(news.camera.map((k) => k.anchor))).toEqual(new Set(['newsRoom', 'newsStudio', 'home']));
    expect(news.actors.find((a) => a.kind === 'studio')).toBeTruthy();
    expect(news.actors.find((a) => a.look === 'newsAnchor')).toBeTruthy();
    expect(config.people.newsAnchor).toBeTruthy();
    expect(config.postFX.looks.broadcast).toBeTruthy();
  });

  it("has Ellen look at Tom only he sees, and Dale glance off camera before Junie says so", () => {
    const toTom = news.tracks.find((e) => e.do === 'face' && e.actor === 'ellen' && e.toward === 'player');
    expect(toTom).toBeTruthy();
    const ellenLine = said.find((e) => e.line === 'news1.ellen.1');
    expect(toTom.at).toBeGreaterThan(ellenLine.at);
    expect(news.tracks.some((e) => e.do === 'gaze' && e.actor === 'ellen' && e.target === 'camera')).toBe(true);
    const off = news.tracks.find((e) => e.do === 'gaze' && e.actor === 'dale' && e.pos);
    const junie = said.find((e) => e.line === 'news1.junie.3');
    expect(off.at).toBeLessThan(junie.at);
  });
});

describe('the report and its window', () => {
  const r = REPORTS[0];
  const has = (...flags) => (f) => flags.includes(f);
  it('comes on at the first dawn after the campsite and is gone once Tom reaches the gas station', () => {
    expect(reportState(r, has())).toBe('waiting');
    expect(reportState(r, has('day2'))).toBe('on');
    expect(reportState(r, has('day2', 'gasStationVisited'))).toBe('gone');
    expect(reportState(r, has('day2', 'news1Seen', 'gasStationVisited'))).toBe('seen');
    expect(progressData.flags.some((f) => f.id === 'news1Seen')).toBe(true);
    expect(lines['news1.call'].speaker).toBe('junie');
  });

  it("stands Tom behind the family, facing the middle monitor", () => {
    const s = viewSpot(config.news);
    const anchor = { x: 10, z: 20, yaw: 0 };
    const p = localToWorld(anchor, [s.x, 0, s.z]);
    const screen = localToWorld(anchor, [config.news.screens[0], 0, config.news.screens[1]]);
    const ahead = { x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) };
    const to = { x: screen.x - p.x, z: screen.z - p.z };
    const n = Math.hypot(to.x, to.z);
    expect((ahead.x * to.x + ahead.z * to.z) / n).toBeGreaterThan(0.999);
  });

  it("stands him in the comms room, behind the family's places (seed 1234)", () => {
    const map = makeMap(1234);
    const ground = makeGround(1234);
    const layout = stationLayout(map.clearings[map.homeIndex], ground, config.station.layout);
    const c = layout.cabin;
    const s = viewSpot(config.news);
    expect(zoneOf(layout, c.x + s.x, c.z - s.z)).toBe(3);
    for (const a of news.actors.filter((a) => a.anchor === 'newsRoom')) expect(a.pos[2]).toBeGreaterThan(s.z + 0.5);
  });
});

describe('NewsReports (the game side)', () => {
  function rig() {
    const bus = new EventBus();
    const flags = new Set(['day2']);
    const progress = { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) };
    const watch = new WatchQueue(bus);
    const playedLines = [];
    const family = [{ visible: true }, { visible: false }, { visible: true }];
    const played = [];
    const cutscenes = {
      active: false,
      namedAnchors: new Map(),
      anchor: () => ({ x: 0, y: 0, z: 0, yaw: 0 }),
      play(id) {
        played.push(id);
        this.active = true;
        bus.emit('cutscene:started', { id });
        return true;
      },
      end(skipped) {
        this.active = false;
        bus.emit('cutscene:ended', { id: 'news.report1', skipped });
      },
    };
    const cabin = { x: 0, z: 0, halfD: 4, desk: { x: -2.5, z: -3.3 }, chair: { x: -2.5, z: -2.55 } };
    const station = { layout: { cabin, centre: { x: 0, z: 0 } }, floorY: 1, renderer: { family } };
    const world = { ground: { heightAt: () => 0 } };
    const player = { teleports: [], teleport(x, z, yaw) { this.teleports.push([x, z, yaw]); }, pitch: 0.4 };
    const room = { in: false };
    const n = new NewsReports(config, bus);
    n.init({ cutscenes, station, world, player, progress, dialogue: { play: (id) => playedLines.push(id), pending: [] }, subtitles: { busy: false }, watch, inRoom: () => room.in });
    return { n, bus, flags, watch, playedLines, family, played, cutscenes, player, room };
  }
  const run = (n, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) n.update(0.1, true);
  };

  it('names its anchors for the replay too', () => {
    const { cutscenes } = rig();
    expect(cutscenes.namedAnchors.has('newsRoom')).toBe(true);
    expect(cutscenes.namedAnchors.get('newsStudio')().dy).toBe(config.news.studioHeight);
  });

  it("has Junie call Tom in after a quiet moment, once, and offers it only in the comms room", () => {
    const { n, playedLines, watch, room } = rig();
    run(n, config.news.callAfter - 1);
    expect(playedLines).toEqual([]);
    run(n, 2);
    expect(playedLines).toEqual(['news1.call']);
    run(n, 5);
    expect(playedLines).toEqual(['news1.call']);
    expect(watch.has('news1')).toBe(false); // not in the room: no prompt
    room.in = true;
    run(n, 0.2);
    expect(watch.has('news1')).toBe(true);
    room.in = false;
    run(n, 0.2);
    expect(watch.has('news1')).toBe(false); // taken back as he leaves
  });

  it('hides the family, stands Tom to watch, and on its end (skipped or not) shows them as they were and sets the flag', () => {
    const { n, family, watch, room, flags, player, cutscenes, played } = rig();
    run(n, config.news.callAfter + 1);
    room.in = true;
    run(n, 0.2);
    watch.queue[0].play();
    expect(played).toEqual(['news.report1']);
    expect(family.map((f) => f.visible)).toEqual([false, false, false]);
    expect(player.teleports.length).toBe(1);
    expect(player.pitch).toBe(0);
    cutscenes.end(true);
    expect(family.map((f) => f.visible)).toEqual([true, false, true]);
    expect(flags.has('news1Seen')).toBe(true);
    run(n, 1);
    expect(watch.has('news1')).toBe(false); // seen: never offered again
  });

  it("is gone, unoffered, once Tom's reached the gas station without watching", () => {
    const { n, flags, watch, room } = rig();
    run(n, config.news.callAfter + 1);
    room.in = true;
    run(n, 0.2);
    expect(watch.has('news1')).toBe(true);
    flags.add('gasStationVisited');
    run(n, 0.2);
    expect(watch.has('news1')).toBe(false);
  });
});

describe("the tunnel's call remembers the news", () => {
  it('has a variant for a run that watched it', () => {
    expect(lines['tunnel.call.ellen.news'].text).toMatch(/The news said the Laurel Gap tunnel was open/);
    expect(lines['tunnel.call.ellen.news'].channel).toBe(lines['tunnel.call.ellen'].channel);
  });
});

describe("the broadcast's pure parts", () => {
  it('joins the ticker, runs it in from the right and round again, and tells the time', () => {
    expect(tickerText([' one ', '', 'two'])).toBe('ONE   \u25C6   TWO');
    expect(tickerAt(0, 600, 1000)).toBe(600);
    expect(tickerAt(1600, 600, 1000)).toBe(600);
    expect(tickerAt(700, 600, 1000)).toBe(-100);
    expect(tvClock(6, 75)).toBe('6:01 AM');
    expect(tvClock(13.5, 0)).toBe('1:30 PM');
    expect(tvClock(0, 0)).toBe('12:00 AM');
  });

  it("sets the desk's top under the anchor's forearms and the backdrop behind him", () => {
    expect(STUDIO.desk.h).toBeGreaterThan(0.8);
    expect(STUDIO.backdrop.z).toBeLessThan(-1);
    expect(STUDIO.desk.z).toBeGreaterThan(0);
  });
});
