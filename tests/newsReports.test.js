// The TV news (Dec 21, Aaron's picks): news.report1's data (Dawn 1, about a minute, cutting between the comms room
// and Tri-State 6's broadcast; timed to Aaron's take and his shot list), its lines (drafts, the anchor's own speaker),
// the report's window and Junie's call,
// the watch button only in the comms room, the family hidden and shown again, Tom stood behind them, the flag,
// the tunnel's call that remembers it, and the broadcast's pure parts. And news.report2 (Day 3, home from the tunnel,
// Linda Price, Aaron's second take): its timings, shots and graphics, its window, Wyatt's call, Ellen's radio after.
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { NewsReports, REPORTS, reportState, isLate, viewSpot } from '../src/story/NewsReports.js';
import { WatchQueue } from '../src/story/WatchQueue.js';
import { EventBus } from '../src/core/EventBus.js';
import { tickerText, tickerAt, tvClock } from '../src/story/Cutscenes.js';
import { validateCutscenes, cutsceneLength, localToWorld } from '../src/story/cutsceneTimeline.js';
import { stationLayout, zoneOf } from '../src/base/stationLayout.js';
import { STUDIO } from '../src/render/newsStudio.js';
import { boreGeometry } from '../src/render/RoadNorthProps.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';
import progressData from '../src/data/progress.json';
import { makeMap, makeGround, config } from './mapFixture.js';

const news = cutsceneData.cutscenes.find((c) => c.id === 'news.report1');
const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const said = news.tracks.filter((e) => e.do === 'line');

describe('news.report1 (Dec 21)', () => {
  // The take: Aaron's file (Dale's seven lines and the intro music in one), from the title card.
  const take = news.tracks.find((e) => e.sfx === 'news1');
  const T0 = take.at;
  const at = (id) => said.find((e) => e.line === id).at;

  it('is valid, runs about a minute, ends on black and hands back fading up', () => {
    expect(validateCutscenes([news], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(news.style).toBe('news');
    const length = cutsceneLength(news);
    expect(length).toBeGreaterThanOrEqual(50);
    expect(length).toBeLessThanOrEqual(65);
    const fades = news.tracks.filter((e) => e.do === 'fade');
    expect(fades[fades.length - 1].to).toBe(1);
    expect(news.handBack).toBeGreaterThan(0);
    expect(news.rewatch).toBe(true);
  });

  it("says the script in order: the broadcast (only Junie's cry over it), then the family in the room", () => {
    const order = said.map((e) => e.line);
    expect(order).toEqual([
      'news1.junie.1', 'news1.dale.1', 'news1.dale.2', 'news1.dale.3', 'news1.dale.4', 'news1.junie.2', 'news1.dale.4b', 'news1.dale.5',
      'news1.dale.6', 'news1.dale.7', 'news1.ellen.1', 'news1.wyatt.1', 'news1.ellen.2', 'news1.wyatt.2', 'news1.ellen.3',
    ]);
    for (const id of order) {
      expect(lines[id].draft && lines[id].cued).toBe(true);
      expect(lines[id].channel).toBe('face');
    }
    expect(config.story.speakers.dale.name).toMatch(/Tri-State 6/);
    expect(config.story.speakers.dale.silent).toBe(true); // his voice is the take: no blips
    expect(lines['news1.junie.3']).toBeUndefined(); // Aaron: cut (the shot of the man in black says it)
    // The cover story, and the road north (Day 3's tunnel).
    expect(lines['news1.dale.2'].text).toMatch(/federal research site/);
    expect(lines['news1.dale.2'].text).toMatch(/chemical/);
    expect(lines['news1.dale.5'].text).toMatch(/Laurel Gap tunnel, remains open/);
    expect(lines['news1.dale.6'].text).toMatch(/wider\.\.\. um\.\.\. to the wider public/);
    // Each line's gone (typed, held, the gap) before the next is due: the subtitles keep up with the take.
    const sc = config.story.subtitles ?? {};
    const lps = sc.lettersPerSecond ?? 45;
    const gap = sc.gapSeconds ?? 0.25;
    for (let i = 1; i < said.length; i++) {
      const prev = lines[said[i - 1].line];
      expect(said[i].at, said[i].line).toBeGreaterThanOrEqual(said[i - 1].at + prev.text.length / lps + prev.hold + gap - 1e-6);
    }
    expect(cutsceneLength(news)).toBeGreaterThan(said[said.length - 1].at);
  });

  it("plays Aaron's take whole from the title card, Dale's subtitles on his timestamps, the TV down under Junie", () => {
    expect(take.offset).toBe(0); // timed: no random pitch, so its moments stay where Aaron put them
    expect(existsSync(new URL('../public/audio/sfx/news1.mp3', import.meta.url))).toBe(true);
    expect(news.tracks.some((e) => e.do === 'music')).toBe(false); // the intro's in the take
    expect(news.tracks.some((e) => /^dale1[a-g]$/.test(e.sfx ?? ''))).toBe(false);
    const card = news.tracks.find((e) => e.osd?.tv?.card);
    expect(card.at).toBeCloseTo(T0, 5);
    expect(at('news1.dale.1') - T0).toBeCloseTo(1.5, 5);
    expect(at('news1.dale.5') - T0).toBeCloseTo(25, 5);
    expect(at('news1.dale.6') - T0).toBeCloseTo(31, 5);
    // Junie over the station's pictures, the take turned down under her and back up.
    const levels = news.tracks.filter((e) => e.level === 'news1');
    expect(levels.length).toBe(2);
    expect(levels[0].to).toBeLessThan(0.5);
    expect(levels[0].at).toBeLessThanOrEqual(at('news1.junie.2'));
    expect(levels[1].to).toBe(1);
    expect(levels[1].at).toBeLessThanOrEqual(at('news1.dale.4b'));
    // Back in the room once it's over (39.46 s: Aaron cut the last half second).
    const room = news.tracks.find((e) => e.do === 'osd' && e.osd === null && e.at > T0);
    expect(room.at - T0).toBeGreaterThanOrEqual(39.4);
    expect(at('news1.ellen.1')).toBeGreaterThan(room.at);
  });

  it("cuts to Aaron's shots on his timestamps", () => {
    const keyAt = (t) => news.camera.find((k) => Math.abs(k.at - (T0 + t)) < 1e-6 && k.cut);
    expect(keyAt(10).anchor).toBe('outpost'); // the outpost's trucks
    expect(keyAt(13.5).anchor).toBe('outpost'); // Sky 6 over it
    expect(keyAt(13.5).pos[1]).toBeGreaterThan(8);
    expect(keyAt(19).anchor).toBe('home'); // the station
    expect(keyAt(22).anchor).toBe('outpost'); // the horde on its road
    expect(keyAt(25).anchor).toBe('newsTunnel'); // the tunnel, open
    expect(keyAt(31).anchor).toBe('newsStudio');
    const horde = news.actors.filter((a) => a.look === 'zombie');
    expect(horde.length).toBeGreaterThanOrEqual(10);
    for (const z of horde) expect(z.ground).toBe(true);
    const walks = news.tracks.filter((e) => e.do === 'move' && horde.some((z) => z.id === e.actor));
    expect(walks.length).toBe(horde.length);
    // The tunnel shown open for its shot only.
    const tunnel = news.tracks.filter((e) => e.event === 'news:tunnel');
    expect(tunnel.map((e) => e.payload.intact)).toEqual([true, false]);
    expect(tunnel[0].at).toBeLessThan(T0 + 25);
    expect(tunnel[1].at).toBeGreaterThanOrEqual(T0 + 30.9);
    // Its board, built as he says it: north (27), tunnel (28), open (30).
    const board = news.tracks.filter((e) => e.osd?.tv?.route).map((e) => [+(e.at - T0).toFixed(2), e.osd.tv.route.rows.length, e.osd.tv.route.status ?? null]);
    expect(board).toEqual([[27, 1, null], [28, 2, null], [30, 2, 'Open']]);
  });

  it('cuts between the room and the broadcast: its graphics on the TV shots only, the monitors following', () => {
    const osd = news.tracks.filter((e) => e.do === 'osd');
    expect(osd.filter((e) => e.osd?.tv?.lower).length).toBeGreaterThanOrEqual(5); // caption bars
    expect(new Set(osd.map((e) => e.osd?.tv?.tag).filter(Boolean))).toEqual(new Set(['Earlier', 'Viewer video', 'File']));
    for (const e of osd) {
      if (e.osd?.tv) expect(e.look).toBe('broadcast');
      else expect(e.look).toBeNull(); // back in the room: the world's own look
    }
    const crawls = news.tracks.filter((e) => e.event === 'station:crawl').map((e) => e.payload.news);
    expect(new Set(crawls)).toEqual(new Set(['card', 'anchor', 'chopper']));
    expect(new Set(news.camera.map((k) => k.anchor))).toEqual(new Set(['newsRoom', 'newsStudio', 'home', 'outpost', 'newsTunnel']));
    expect(news.actors.find((a) => a.kind === 'studio')).toBeTruthy();
    expect(news.actors.find((a) => a.look === 'newsAnchor')).toBeTruthy();
    expect(config.people.newsAnchor).toBeTruthy();
    expect(config.postFX.looks.broadcast).toBeTruthy();
  });

  it("has Ellen look at Tom only he sees, and Dale glance at the man in black on his 'um' (34 s), the camera finding him", () => {
    const toTom = news.tracks.find((e) => e.do === 'face' && e.actor === 'ellen' && e.toward === 'player');
    expect(toTom.at).toBeGreaterThan(at('news1.ellen.1'));
    expect(news.tracks.some((e) => e.do === 'gaze' && e.actor === 'ellen' && e.target === 'camera')).toBe(true);
    const agent = news.actors.find((a) => a.look === 'agent2');
    expect(agent.anchor).toBe('newsStudio');
    expect(config.people.agent2).toBeTruthy();
    const glance = news.tracks.find((e) => e.do === 'gaze' && e.actor === 'dale' && e.pos);
    expect(glance.pos[0]).toBeCloseTo(agent.pos[0], 5);
    expect(glance.at - T0).toBeGreaterThan(31);
    expect(glance.at - T0).toBeLessThan(34);
    // The pan off Dale to him (no cut) after 34, and a cut back.
    const pan = news.camera.find((k) => k.anchor === 'newsStudio' && !k.cut && k.at > T0 + 34 && k.at < T0 + 35);
    expect(pan.look[0]).toBeLessThan(-0.5);
    expect(news.camera.some((k) => k.cut && k.at > pan.at && k.at < T0 + 35.5)).toBe(true);
  });
});

describe('the report and its window', () => {
  const r = REPORTS[0];
  const has = (...flags) => (f) => flags.includes(f);
  it('comes on once the first of Night 1 is held off (Dec 22) and stays on till the tunnel gives it the lie', () => {
    expect(reportState(r, has())).toBe('waiting');
    expect(reportState(r, has('night1Held'))).toBe('on');
    expect(isLate(r, has('night1Held'))).toBe(false);
    expect(reportState(r, has('night1Held', 'gasStationVisited'))).toBe('on');
    expect(isLate(r, has('night1Held', 'gasStationVisited'))).toBe(true);
    expect(reportState(r, has('night1Held', 'gasStationVisited', 'tunnelSeen'))).toBe('gone');
    expect(reportState(r, has('night1Held', 'news1Seen', 'gasStationVisited'))).toBe('seen');
    expect(progressData.flags.some((f) => f.id === 'news1Seen')).toBe(true);
    expect(lines['news1.call']).toMatchObject({ speaker: 'ellen', text: "Tom, the news is on. Come inside, you have to see this. Don't worry, the fence will hold for a moment." }); // Aaron's words
    expect(lines['news1.ellen.3'].text).not.toMatch(/gas station/i); // they've not thought of it yet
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
    const flags = new Set(['night1Held']);
    const progress = { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) };
    const watch = new WatchQueue(bus);
    const playedLines = [];
    const family = [{ visible: true }, { visible: false }, { visible: true }];
    const played = [];
    const cutscenes = {
      active: false,
      namedAnchors: new Map(),
      anchor: () => ({ x: 0, y: 0, z: 0, yaw: 0 }),
      play(id, opts) {
        played.push(id);
        this.opts = opts;
        this.active = true;
        bus.emit('cutscene:started', { id });
        return true;
      },
      end(skipped, id = 'news.report1') {
        this.active = false;
        bus.emit('cutscene:ended', { id, skipped });
      },
    };
    const cabin = { x: 0, z: 0, halfD: 4, desk: { x: -2.5, z: -3.3 }, chair: { x: -2.5, z: -2.55 } };
    const station = { layout: { cabin, centre: { x: 0, z: 0 } }, floorY: 1, renderer: { family } };
    const intact = [];
    const world = { ground: { heightAt: () => 0 }, map: { roadNorth: { portal: { x: 30, face: -50 } } }, roadNorthProps: { setIntact: (on) => intact.push(on) } };
    const player = { teleports: [], teleport(x, z, yaw) { this.teleports.push([x, z, yaw]); }, pitch: 0.4 };
    const room = { in: false, out: false, home: 0 };
    const clock = { phase: 'day' };
    const n = new NewsReports(config, bus);
    n.init({ clock, inCabin: () => room.in, homeDistance: () => room.home, cutscenes, station, world, player, progress, dialogue: { play: (id) => playedLines.push(id), pending: [] }, subtitles: { busy: false }, watch, inRoom: () => room.in, outside: () => room.out });
    return { n, bus, flags, watch, playedLines, family, played, cutscenes, player, room, intact, clock };
  }
  const run = (n, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) n.update(0.1, true);
  };

  it('names its anchors for the replay too', () => {
    const { cutscenes } = rig();
    expect(cutscenes.namedAnchors.has('newsRoom')).toBe(true);
    expect(cutscenes.namedAnchors.get('newsStudio')().dy).toBe(config.news.studioHeight);
    expect(cutscenes.namedAnchors.get('newsTunnel')()).toEqual({ x: 30, z: -50, yaw: 0 }); // the headwall, north ahead
  });

  it("shows the tunnel open when the cutscene says, and fallen in again when it's over (skipped mid-shot too)", () => {
    const { bus, intact, cutscenes } = rig();
    bus.emit('news:tunnel', { intact: true });
    expect(intact).toEqual([true]);
    cutscenes.play('news.report1');
    cutscenes.end(true);
    expect(intact).toEqual([true, false]);
  });

  it("has Ellen call Tom in after a quiet moment, once, and offers it only in the comms room", () => {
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

  it("has a debug button that puts Tom in the comms room and plays it now, whatever the day", () => {
    const { n, flags, played, player } = rig();
    flags.delete('night1Held'); // not even its window
    const items = [];
    n.addDebugItems({ category: () => ({ addItem: (label, run) => items.push({ label, run }) }) });
    expect(items.length).toBe(REPORTS.length + 1); // and the aliens' Western (westernFinale.test.js)
    expect(items[0].label()).toMatch(/News: watch news1 now/);
    expect(items[1].label()).toMatch(/Captain Porchlight: watch porchlight1 now/); // (Dec 24)
    expect(items[2].label()).toMatch(/News: watch news2 now/);
    items[0].run();
    expect(played).toEqual(['news.report1']);
    const s = viewSpot(config.news);
    expect(player.teleports[0]).toEqual([s.x, -s.z, s.yaw]); // the anchor's at 0, 0 in the rig
  });

  // Dec 22 (Aaron: "I missed both of the news prompts if they were there").
  it("is the objective from Ellen's call till he's gone on to the gas station, marked on the comms room", () => {
    const { n, flags } = rig();
    run(n, 1);
    expect(n.step()).toBeNull(); // not called yet
    run(n, config.news.callAfter);
    expect(n.step()).toMatchObject({ id: 'news1', at: { x: -2.5, z: -3.3 } });
    expect(n.step().text).toMatch(/Watch the news/);
    flags.add('gasStationVisited');
    expect(n.step()).toBeNull();
  });

  it("waits for him after the gas station: called again near home, the prompt still there", () => {
    const { n, flags, watch, room, playedLines, played } = rig();
    run(n, config.news.callAfter + 1);
    flags.add('gasStationVisited');
    room.home = 60;
    run(n, 30);
    expect(playedLines).toEqual(['news1.call']); // not as he sets off
    room.home = 240;
    run(n, 30);
    expect(playedLines).toEqual(['news1.call']); // not out there
    room.home = 60;
    run(n, config.news.callAfter + 1);
    expect(playedLines).toEqual(['news1.call', 'news1.call']);
    run(n, 60);
    expect(playedLines.length).toBe(2);
    room.in = true;
    run(n, 0.2);
    watch.queue[0].play();
    expect(played).toEqual(['news.report1']);
  });

  it("is on in Night 1's quiet, and on no other night", () => {
    const { n, clock } = rig();
    Object.assign(clock, { phase: 'night', day: 1 });
    expect(n.current()?.id).toBe('news1');
    clock.day = 2;
    expect(n.current()).toBeNull();
  });

  it('holds off at night, and comes before another clip waiting on the button', () => {
    const { n, watch, room, clock } = rig();
    watch.offer({ id: 'trailCam3', pad: '', key: '', play() {} });
    run(n, config.news.callAfter + 1);
    room.in = true;
    clock.phase = 'night';
    run(n, 0.2);
    expect(watch.has('news1')).toBe(false);
    expect(n.step()).toBeNull();
    clock.phase = 'dawn';
    run(n, 0.2);
    expect(watch.queue.map((q) => q.id)).toEqual(['news1', 'trailCam3']);
  });

  it("shows the station's card on the monitors while it's on and he's in the cabin", () => {
    const { n, bus, room, cutscenes } = rig();
    const crawls = [];
    bus.on('station:crawl', (e) => crawls.push(e));
    run(n, config.news.callAfter + 1);
    expect(crawls).toEqual([]);
    room.in = true;
    run(n, 1);
    expect(crawls).toEqual([{ news: 'card' }]);
    cutscenes.play('sweep.other');
    cutscenes.end(false, 'sweep.other'); // the station puts its static back at any cutscene's end
    run(n, 1);
    expect(crawls.length).toBe(2);
    room.in = false;
    run(n, 0.2);
    expect(crawls[2]).toEqual({ on: false });
  });

  it('missed for good, is told of once (it goes on the ledger), with no prompt and no line after', () => {
    const { n, bus, flags, watch, room, playedLines } = rig();
    const missed = [];
    bus.on('news:missed', (e) => missed.push(e));
    for (const f of ['gasStationVisited', 'tunnelSeen', 'tunnelCleared', 'farmCall', 'crossedCordon']) flags.add(f);
    room.in = true;
    run(n, 5);
    expect(watch.queue).toEqual([]);
    expect(missed.map((m) => m.cutscene)).toEqual(['news.report1', 'news.report2']);
    flags.add('news2Seen'); // watched off the ledger
    room.in = false;
    room.out = true;
    run(n, 5);
    expect(playedLines).toEqual([]);
  });
});

describe('NewsReports: report 2 (the game side)', () => {
  function rig2() {
    const bus = new EventBus();
    const flags = new Set(['night1Held', 'news1Seen', 'gasStationVisited']);
    const progress = { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) };
    const watch = new WatchQueue(bus);
    const playedLines = [];
    const subtitles = { busy: false };
    const cutscenes = { active: false, namedAnchors: new Map(), anchor: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), play: () => true };
    const station = { layout: { cabin: { x: 0, z: 0 }, centre: { x: 0, z: 0 } }, floorY: 1, renderer: { family: [] } };
    const world = { ground: { heightAt: () => 0 } };
    const room = { in: false, out: false, home: 0 };
    const n = new NewsReports(config, bus);
    n.init({ homeDistance: () => room.home, cutscenes, station, world, player: {}, progress, dialogue: { play: (id) => playedLines.push(id), pending: [] }, subtitles, watch, inRoom: () => room.in, outside: () => room.out });
    return { n, flags, playedLines, room, subtitles, watch };
  }
  const run = (n, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) n.update(0.1, true);
  };

  it("has Wyatt call Tom in as the Pile goes down, wherever he is (not straight away on report 1's quiet)", () => {
    const { n, flags, playedLines, room } = rig2();
    flags.delete('news1Seen');
    flags.delete('gasStationVisited');
    run(n, config.news.callAfter + 1);
    expect(playedLines).toEqual(['news1.call']);
    for (const f of ['news1Seen', 'gasStationVisited', 'tunnelSeen', 'tunnelCleared']) flags.add(f);
    room.home = 250; // still up at the tunnel: over the radio
    run(n, 0.3);
    expect(playedLines).toEqual(['news1.call']);
    run(n, 2);
    expect(playedLines).toEqual(['news1.call', 'news2.call']);
    expect(n.step()).toMatchObject({ id: 'news2' });
    expect(n.step().text).toBe('Watch the news in the comms room.');
  });

  it("holds the farm call till it's watched and Ellen's had her word, a while at most", () => {
    const { n, flags, watch, room } = rig2();
    expect(n.holding()).toBe(false);
    flags.add('tunnelSeen');
    flags.add('tunnelCleared');
    run(n, config.news.farmWaits - 5);
    expect(n.holding()).toBe(true);
    run(n, 6);
    expect(n.holding()).toBe(false); // he's not going
    flags.add('farmCall');
    expect(n.step()).toBeNull(); // the farm's next
    flags.add('farmVisited');
    room.in = true;
    run(n, 0.2);
    expect(watch.has('news2')).toBe(true); // but it's still on if he does go home
    flags.add('news2Seen');
    room.in = false;
    expect(n.holding()).toBe(true);
    run(n, config.news.tellWaits + 1);
    expect(n.holding()).toBe(false); // sat indoors
    flags.add('news2Told');
    expect(n.holding()).toBe(false);
  });

  it("has Ellen tell Tom, alone, over the radio once he's been out of the cabin a moment after watching it (once)", () => {
    const { n, flags, playedLines, room, subtitles } = rig2();
    flags.add('farmCall');
    flags.add('news2Seen');
    run(n, 5);
    expect(playedLines).toEqual([]); // still in the cabin
    room.out = true;
    subtitles.busy = true;
    run(n, 5);
    expect(playedLines).toEqual([]); // not over someone else
    subtitles.busy = false;
    run(n, config.news.tellAfter - 0.5);
    expect(playedLines).toEqual([]);
    run(n, 1);
    expect(playedLines).toEqual(['news2.ellen.radio']);
    expect(flags.has('news2Told')).toBe(true);
    run(n, 10);
    expect(playedLines).toEqual(['news2.ellen.radio']);
    expect(lines['news2.ellen.radio'].channel).toBe('radio');
    expect(lines['news2.ellen.radio'].text).toMatch(/That was them/);
  });
});

describe('news.report2 (Dec 21: Day 3, home from the tunnel)', () => {
  const r2 = cutsceneData.cutscenes.find((c) => c.id === 'news.report2');
  const said2 = r2.tracks.filter((e) => e.do === 'line');
  const take = r2.tracks.find((e) => e.sfx === 'news2');
  const T0 = take.at;
  const at = (id) => said2.find((e) => e.line === id).at;
  const has = (...flags) => (f) => flags.includes(f);

  it("is on from the Pile's end till he's past the checkpoint: Part One's last time at home", () => {
    const r = REPORTS.find((x) => x.id === 'news2');
    expect(r.cutscene).toBe('news.report2');
    expect(reportState(r, has('tunnelSeen'))).toBe('waiting');
    expect(reportState(r, has('tunnelSeen', 'tunnelCleared'))).toBe('on');
    expect(reportState(r, has('tunnelCleared', 'farmCall', 'farmVisited'))).toBe('on');
    expect(reportState(r, has('tunnelCleared', 'farmCall', 'farmVisited', 'crossedCordon'))).toBe('gone');
    expect(reportState(r, has('farmCall', 'news2Seen', 'farmVisited'))).toBe('seen');
    const flag = (id) => progressData.flags.find((f) => f.id === id);
    expect(flag('farmCall') && flag('farmVisited')).toBeTruthy();
    expect(flag('news2Seen') && flag('news2Told')).toBeTruthy();
    expect(lines['news2.call'].speaker).toBe('wyatt');
  });

  it('is valid, runs under a minute, ends on black and hands back', () => {
    expect(validateCutscenes([r2], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(r2.style).toBe('news');
    const length = cutsceneLength(r2);
    expect(length).toBeGreaterThanOrEqual(45);
    expect(length).toBeLessThanOrEqual(60);
    const fades = r2.tracks.filter((e) => e.do === 'fade');
    expect(fades[fades.length - 1].to).toBe(1);
    expect(r2.handBack).toBeGreaterThan(0);
    expect(r2.rewatch).toBe(true);
  });

  it("says Linda's lines on Aaron's timestamps, Wyatt's under the take, then the family, each line gone before the next", () => {
    expect(said2.map((e) => e.line)).toEqual([
      'news2.linda.1', 'news2.linda.2', 'news2.linda.3', 'news2.wyatt.1', 'news2.linda.4', 'news2.linda.5', 'news2.linda.6', 'news2.linda.7',
      'news2.wyatt.2', 'news2.junie.1', 'news2.ellen.1', // Dec 22: they know it was the army
    ]);
    expect(take.offset).toBe(0);
    expect(existsSync(new URL('../public/audio/sfx/news2.mp3', import.meta.url))).toBe(true);
    const stamps = [2.8, 5, 10, 14.5, 19, 23, 29];
    stamps.forEach((s, i) => expect(at(`news2.linda.${i + 1}`) - T0).toBeCloseTo(s, 5));
    expect(lines['news2.linda.1'].text).toBe("Good morning. I'm Linda Price."); // Aaron cut the Dale clause
    expect(config.story.speakers.linda.silent).toBe(true);
    const levels = r2.tracks.filter((e) => e.level === 'news2');
    expect(levels.map((e) => e.to)).toEqual([0.35, 1]);
    expect(levels[0].at).toBeLessThanOrEqual(at('news2.wyatt.1'));
    expect(levels[1].at).toBeLessThan(at('news2.linda.4'));
    const sc = config.story.subtitles ?? {};
    const lps = sc.lettersPerSecond ?? 45;
    const gap = sc.gapSeconds ?? 0.25;
    for (let i = 1; i < said2.length; i++) {
      const prev = lines[said2[i - 1].line];
      expect(said2[i].at, said2[i].line).toBeGreaterThanOrEqual(said2[i - 1].at + prev.text.length / lps + prev.hold + gap - 1e-6);
    }
    const room = r2.tracks.find((e) => e.do === 'osd' && e.osd === null && e.at > T0);
    expect(at('news2.wyatt.2')).toBeGreaterThan(room.at);
    expect(lines['news2.wyatt.2'].text).toMatch(/The army blew that tunnel/);
    for (const id of said2.map((e) => e.line)) expect(lines[id].draft && lines[id].cued).toBe(true);
  });

  it("cuts to the shots: Sky 6's file pictures, the fallen tunnel (left fallen), the hotline, the balloon, the half-lit studio", () => {
    const keyAt = (t) => r2.camera.find((k) => Math.abs(k.at - (T0 + t)) < 1e-6 && k.cut);
    expect(keyAt(2.8).anchor).toBe('newsStudio');
    expect(keyAt(5).anchor).toBe('outpost');
    expect(keyAt(5).pos[1]).toBeGreaterThan(8);
    expect(keyAt(10).anchor).toBe('newsTunnel');
    expect(r2.tracks.some((e) => e.event === 'news:tunnel')).toBe(false); // the army's pictures: the fall as it is
    const tvAt = (t) => r2.tracks.find((e) => e.do === 'osd' && Math.abs(e.at - (T0 + t)) < 1e-6).osd.tv;
    expect(tvAt(10).tag).toBe('Courtesy');
    expect(tvAt(10).lower.title).toMatch(/Rockslide/);
    expect(tvAt(14.5).hotline.number).toMatch(/^1-800-555-\d{4}$/);
    expect(tvAt(14.5).lower).toBeUndefined();
    expect(tvAt(19).ots).toEqual({ title: 'Weather balloon', icon: 'balloon' });
    const studio = r2.actors.find((a) => a.kind === 'studio');
    expect(studio.dim).toBeLessThan(1);
    expect(studio.dead.length).toBeGreaterThan(0);
    expect(r2.actors.find((a) => a.look === 'lindaPrice')).toBeTruthy();
    expect(r2.actors.some((a) => a.look === 'newsAnchor')).toBe(false); // Dale's not on
    expect(config.people.lindaPrice).toBeTruthy();
    // Her eyes drop to the page on the weather balloon, and back.
    const glance = r2.tracks.find((e) => e.do === 'gaze' && e.actor === 'linda' && e.pos);
    expect(glance.at).toBeGreaterThan(at('news2.linda.5'));
    expect(glance.at).toBeLessThan(at('news2.linda.6'));
    // Ellen tells the kids straight, and looks at Tom.
    const toTom = r2.tracks.find((e) => e.do === 'face' && e.actor === 'ellen' && e.toward === 'player');
    expect(toTom.at).toBeGreaterThan(at('news2.ellen.1'));
  });
});

describe("the tunnel's call remembers the news", () => {
  it('has a variant for a run that watched it', () => {
    expect(lines['tunnel.call.ellen.news'].text).toMatch(/The news says it's open/);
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

  it("paints the open tunnel's bore as the arch: up to the springline, a half circle over, its picture across it", () => {
    const g = boreGeometry(3.6, 3.4);
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    let top = 0;
    for (let i = 0; i < pos.count; i++) {
      top = Math.max(top, pos.getY(i));
      expect(Math.abs(pos.getX(i))).toBeLessThanOrEqual(3.6 + 1e-6);
      expect(uv.getX(i)).toBeGreaterThanOrEqual(-1e-6);
      expect(uv.getX(i)).toBeLessThanOrEqual(1 + 1e-6);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(-1e-6);
      expect(uv.getY(i)).toBeLessThanOrEqual(1 + 1e-6);
    }
    expect(top).toBeCloseTo(7, 5);
  });

  it("sets the desk's top under the anchor's forearms and the backdrop behind him", () => {
    expect(STUDIO.desk.h).toBeGreaterThan(0.8);
    expect(STUDIO.backdrop.z).toBeLessThan(-1);
    expect(STUDIO.desk.z).toBeGreaterThan(0);
  });
});
