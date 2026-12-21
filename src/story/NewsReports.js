// The TV news (Dec 21; Aaron's picks, docs/NEWS_PLAN.md): Tri-State 6's breaking-news reports on the comms room's
// monitors, the family watching with Tom. The first (news.report1) comes at Dawn 1: the cover story (a chemical
// release at a federal research site), the helicopter's pictures of the forest, the road north said to be open
// (Day 3's tunnel), and Ellen, Wyatt and Junie reacting. Planned as a series: report 2 strained, report 3 off the air.
//
//  - When: from the first dawn after the campsite (flag day2) until Tom reaches the gas station
//    (gasStationVisited), unless he's watched it (news1Seen). A few quiet seconds into it, Junie calls him in
//    ("Dad! The TV's working!": over the radio if he's out). Missed, it's gone.
//  - Watching: it waits on the watch button (story/WatchQueue.js: D-pad down, V), offered only while Tom is in
//    the comms room (taken back when he leaves), and plays when he presses it.
//  - The scene's people are its own actors (the family gathered at the monitors, the anchor in his studio): the
//    station's family are hidden while it plays and shown again as they were (story/openingWake.js), and Tom is
//    stood behind them, facing the screens (the room's shots leave him out; one is his own view). It ends on black
//    and fades back up with everyone in their places (handBack).
//  - Its anchors: newsRoom (the cabin's middle, on its floor: the comms room is ahead, north) and newsStudio (the
//    studio, high over the station where nothing of the world gets into the shot), named so the debug menu's
//    replay places it too.
//
//  - Dec 21 (Aaron's take: Dale's voice and the intro music in one file, news1.mp3, his shot list on its timestamps):
//    the broadcast's pictures are the real places: the outpost (its compound up close, then from Sky 6), the
//    station, a horde on the outpost's road, and the Laurel Gap tunnel (anchor newsTunnel: the headwall's face, the
//    road ahead to the south) shown open, as it was before the army brought it down: the cutscene emits
//    'news:tunnel' { intact } and the fall and the barrier are hidden till it says otherwise (or it ends).
//
//  - Dec 21 (Aaron's take: Linda Price's voice, news2.mp3): report 2 (news.report2) is on as Tom comes home from
//    the tunnel on Day 3: from the farm call (farmCall) till he's at the Pruitts' farm (farmVisited), Part One's last
//    time at home (it was the dawn after, when he's far off or Part One's over). A repeat of the morning's report, so
//    she still says good morning. Wyatt calls Tom in once he's near home (callWithin). Linda's on the desk (Dale's
//    not), the studio's half lit, and the story's moved on: the release 'contained', the tunnel a 'rockslide' (the army's
//    own pictures), a hotline for the families who left by Route 9, the lights a weather balloon. In front of the kids
//    Ellen holds the line; once Tom steps out of the cabin she tells him, alone, over the radio (news2.ellen.radio,
//    news2Told: a report's after line, nc.tellAfter seconds outside).
//
// Saved through its flag (news1Seen, data/progress.json). Events: 'news:offered' { id }, 'news:seen' { id }.

import { holdFamily, restoreFamily, wakeAnchors } from './openingWake.js';
import { DEBUG } from '../debug/DebugMenu.js';

// The reports, in order. flag: set as it's watched; from / until: the flags that open and close its window;
// call: the line that calls Tom in; cutscene: what plays; after: a line once it's seen and Tom's stepped out of the
// cabin (its flag set as it plays). callWithin: metres from home the call waits for (else anywhere); callAfter: its own
// quiet seconds (else nc.callAfter).
export const REPORTS = [
  { id: 'news1', flag: 'news1Seen', from: 'day2', until: 'gasStationVisited', call: 'news1.call', cutscene: 'news.report1' },
  {
    id: 'news2',
    flag: 'news2Seen',
    from: 'farmCall',
    until: 'farmVisited',
    call: 'news2.call',
    callWithin: 130,
    callAfter: 1.5,
    cutscene: 'news.report2',
    after: { line: 'news2.ellen.radio', flag: 'news2Told' },
  },
];

// Dec 21 (Aaron): Part One's last scene, the aliens' Western (render/westernFilm.js; docs/NEWS_PLAN.md): after the
// Mothman's knocked Tom out (encounters/CrashedPlane.js), the comms room with nobody in it (the family have gone out
// after his voice on the radio), so the family are hidden for it as for the reports. Not a report: no flag, no call.
export const FINALE = 'western.finale';

// Where a report stands: 'waiting' (not yet), 'on' (it can be watched), 'seen', or 'gone' (missed). has(flag).
export function reportState(report, has) {
  if (has(report.flag)) return 'seen';
  if (report.until && has(report.until)) return 'gone';
  if (report.from && !has(report.from)) return 'waiting';
  return 'on';
}

// Where Tom stands to watch, in the newsRoom anchor's frame (x east, z north, from the cabin's middle): behind the
// family, a little east of the monitors, facing them. yaw: the player's, facing from there to the screens.
export function viewSpot(cfg) {
  const s = cfg.spot;
  return { x: s[0], z: s[1], yaw: Math.atan2(-(cfg.screens[0] - s[0]), cfg.screens[1] - s[1]) };
}

export class NewsReports {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.nc = cfg.news;
    this.bus = bus;
  }

  // ctx: { cutscenes, station, world, player, progress, dialogue, subtitles, watch, inRoom() (Tom's in the comms
  // room), outside() (Tom's out of the cabin: its yard or beyond), homeDistance() (metres from the station's centre), demo }.
  init(ctx) {
    Object.assign(this, ctx);
    this.quiet = 0; // seconds of quiet since a report came on (the call comes after nc.callAfter)
    this.quietFor = null; // the report those seconds are counting for (each report's call waits its own)
    this.outFor = 0; // seconds Tom's been out of the cabin with an after line due
    this.called = new Set(); // reports Junie has called Tom in for (this session: a load calls again)
    this.offered = null; // the report waiting on the watch button
    this.familyHeld = null;
    this.playing = null;
    const anchors = () => wakeAnchors(this.station.layout.cabin, this.station.floorY, (x, z) => this.world.ground.heightAt(x, z));
    this.roomAnchor = () => anchors().comms; // the cutscene's own lookup needs one playing: the debug button uses this
    this.cutscenes?.namedAnchors?.set('newsRoom', this.roomAnchor);
    this.cutscenes?.namedAnchors?.set('newsStudio', () => {
      const c = this.station.layout.centre;
      return { x: c.x, z: c.z, yaw: 0, dy: this.nc.studioHeight };
    });
    // Dec 21: the aliens' Western's sets, higher still, clear of the studio's.
    this.cutscenes?.namedAnchors?.set('westernStage', () => {
      const c = this.station.layout.centre;
      return { x: c.x, z: c.z, yaw: 0, dy: this.nc.westernHeight };
    });
    // Looking into the tunnel from the road: the headwall's face, north ahead (into the rock).
    const rn = this.world?.map?.roadNorth;
    if (rn) this.cutscenes?.namedAnchors?.set('newsTunnel', () => ({ x: rn.portal.x, z: rn.portal.face, yaw: 0 }));
    const ids = new Set([...REPORTS.map((r) => r.cutscene), FINALE]);
    this.unsubscribers = [
      this.bus.on('news:tunnel', ({ intact }) => this.world?.roadNorthProps?.setIntact?.(Boolean(intact))),
      this.bus.on('cutscene:started', ({ id }) => {
        if (!ids.has(id)) return;
        this.playing = id;
        if (!this.familyHeld) this.familyHeld = holdFamily(this.station.renderer?.family);
        if (id !== FINALE) this.standTom();
      }),
      this.bus.on('cutscene:ended', ({ id }) => {
        if (!ids.has(id)) return;
        this.playing = null;
        this.world?.roadNorthProps?.setIntact?.(false); // skipped mid-shot: the tunnel's fallen in again
        restoreFamily(this.station.renderer?.family, this.familyHeld);
        this.familyHeld = null;
        const report = REPORTS.find((r) => r.cutscene === id);
        if (report && !this.progress.has(report.flag)) {
          this.progress.setFlag(report.flag);
          this.bus.emit('news:seen', { id: report.id });
        }
        this.withdraw();
      }),
    ];
  }

  // Tom behind the family, facing the monitors (the cutscene's room shots are framed on him standing there).
  // Only from the comms room (the watch button, the ledger's rewatch): a replay from the debug menu elsewhere leaves
  // him where he is.
  standTom() {
    if (!this.inRoom?.()) return;
    const a = this.cutscenes.anchor?.('newsRoom');
    if (!a || !this.player?.teleport) return;
    const s = viewSpot(this.nc);
    // The anchor's frame: x east, z north (yaw 0), as cutsceneTimeline's localToWorld.
    this.player.teleport(a.x + s.x, a.z - s.z, s.yaw);
    this.player.pitch = 0;
  }

  // Each frame. playing: the world's running with the controls Tom's.
  update(dt, playing) {
    if (this.demo?.active) return;
    const has = (f) => this.progress.has(f);
    const busy = this.cutscenes?.active || this.subtitles?.busy || this.dialogue?.pending?.length;
    this.updateAfter(dt, playing, busy, has);
    const report = REPORTS.find((r) => reportState(r, has) === 'on');
    if (!report) {
      this.withdraw();
      return;
    }
    // Someone calls Tom in, once, a few quiet seconds after it comes on.
    if (!this.called.has(report.id)) {
      if (this.quietFor !== report.id) {
        this.quietFor = report.id;
        this.quiet = 0;
      }
      if (!playing || busy) return;
      if (report.callWithin && (this.homeDistance?.() ?? 0) > report.callWithin) return;
      this.quiet += dt;
      if (this.quiet < (report.callAfter ?? this.nc.callAfter)) return;
      this.called.add(report.id);
      this.dialogue?.play(report.call);
      this.bus.emit('news:offered', { id: report.id });
      return;
    }
    // On the watch button while he's in the comms room.
    const here = Boolean(this.inRoom?.());
    if (here && !this.offered && !this.cutscenes?.active) this.offer(report);
    else if (!here && this.offered && !this.playing) this.withdraw();
  }

  // A report's after line (report 2: Ellen, to Tom alone): once it's seen and he's been out of the cabin
  // nc.tellAfter seconds, with the world quiet. Once (its flag).
  updateAfter(dt, playing, busy, has) {
    const due = REPORTS.find((r) => r.after && has(r.flag) && !has(r.after.flag));
    if (!due || !this.outside?.()) {
      this.outFor = 0;
      return;
    }
    if (!playing || busy) return;
    this.outFor += dt;
    if (this.outFor < (this.nc.tellAfter ?? 2)) return;
    this.outFor = 0;
    this.progress.setFlag(due.after.flag);
    this.dialogue?.play(due.after.line);
  }

  offer(report) {
    const ok = this.watch?.offer({
      id: report.id,
      pad: 'D-pad down: watch the news',
      key: 'V: watch the news',
      play: () => this.cutscenes.play(report.cutscene),
    });
    if (ok) this.offered = report.id;
  }

  withdraw() {
    if (!this.offered) return;
    this.watch?.cancel(this.offered);
    this.offered = null;
  }

  // Dec 21 (Aaron): a button to watch it now, whatever the day: Tom's put in his place in the comms room first, so
  // the room's shots are framed on him (as the watch button would). Watching it sets its flag, as ever.
  addDebugItems(menu) {
    const cat = menu.category(DEBUG.firstDay);
    for (const r of REPORTS) {
      cat.addItem(() => `News: watch ${r.id} now, from the comms room (${reportState(r, (f) => this.progress.has(f))})`, () => this.debugWatch(r));
    }
    cat.addItem("The aliens' Western: watch it now (Part One's last scene)", () => this.playFinale());
  }

  playFinale() {
    if (!this.cutscenes?.active) this.cutscenes?.play(FINALE);
  }

  debugWatch(report) {
    if (this.cutscenes?.active) return;
    const a = this.roomAnchor();
    if (a && this.player?.teleport) {
      const s = viewSpot(this.nc);
      this.player.teleport(a.x + s.x, a.z - s.z, s.yaw);
      this.player.pitch = 0;
    }
    this.withdraw();
    this.cutscenes.play(report.cutscene);
  }

  // Debug: the window's state for the overlay line.
  overlayLine() {
    const has = (f) => this.progress.has(f);
    return `news ${REPORTS.map((r) => `${r.id}:${reportState(r, has)}`).join(' ')}${this.offered ? ' (offered)' : ''}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.withdraw();
  }
}
