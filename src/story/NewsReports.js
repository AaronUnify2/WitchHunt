// The TV news (Dec 21; Aaron's picks, docs/NEWS_PLAN.md): Tri-State 6's breaking-news reports on the comms room's
// monitors, the family watching with Tom. The first (news.report1) comes at Dawn 1: the cover story (a chemical
// release at a federal research site), the helicopter's pictures of the forest, the road north said to be open
// (Day 3's tunnel), and Ellen, Wyatt and Junie reacting. Planned as a series: report 2 strained, report 3 off the air.
//
//  - When: Dec 22 (Aaron: "Tom, come inside, the news is on"): in the middle of Night 1, once the first of the dead are
//    down (night1Held; story/FirstDay.js), until Tom reaches the gas station (gasStationVisited), unless he's watched it
//    (news1Seen). A few quiet seconds into it, Ellen calls him in. (It was at the dawn after.)
//  - Dec 22 (Aaron, in a playtest: "I missed both of the news prompts if they were there ... I checked in on the station
//    a couple times to try to catch them"): they can't be slipped past now.
//      - Called, a report is the objective, its marker on the comms room, till its `until` (step()).
//      - Past `until` it isn't gone: it stays on (the prompt, the monitors) till one of its `gone` flags, and he's called
//        again as he comes home (nc.lateWithin metres). Not at night, but for report 1 on Night 1 (night).
//      - The comms room's monitors show the station's card while one's on (in place of their static) and he's in the cabin.
//      - Its prompt comes before any other clip waiting on the watch button.
//      - Missed for good, it goes on the ledger's Monitors page with the clips he's seen (story/Lore.js: 'news:missed').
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
//    the tunnel on Day 3, Part One's last time at home (it was the dawn after, when he's far off or Part One's over). A
//    repeat of the morning's report, so she still says good morning. Dec 22: it comes on as the Pile goes down
//    (tunnelCleared) and Wyatt calls on the ride home; the farm call (encounters/PruittFarm.js) waits for it (holding()),
//    news.farmWaits seconds at most. (It was on from that call, and called him only near home once it had been said: on the
//    quad he was at the farm, and it was gone, first.) Linda's on the desk (Dale's
//    not), the studio's half lit, and the story's moved on: the release 'contained', the tunnel a 'rockslide' (the army's
//    own pictures), a hotline for the families who left by Route 9, the lights a weather balloon. After it
//    the family say it straight (Dec 22, Aaron: they've just seen it was the army); once Tom steps out of the cabin Ellen says who the Pile was, to him alone, over the radio (news2.ellen.radio,
//    news2Told: a report's after line, nc.tellAfter seconds outside).
//
//  - Dec 24 (Aaron's song and picks, docs/MEDIA_PLAN.md): Captain Porchlight, on the same rails: a children's puppet show
//    (render/porchlightFilm.js), on as Tom's home at dusk on Day 2 with the rifle still to hand over (night2Prep) and
//    Junie calls him in. It's hers and Ellen's to watch with him: Wyatt's up the tower. The dusk waits for it
//    (encounters/NightTwo.js showWaits); if he goes straight up the tower the night falls, and it's missed.
//
// Saved through its flag (news1Seen, data/progress.json). Events: 'news:offered' { id }, 'news:seen' { id },
// 'news:missed' { id, cutscene } (each load too, while it's missed).

import { RANK } from '../core/gameFiles.js';
import { holdFamily, restoreFamily, wakeAnchors } from './openingWake.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { wantRoom } from '../render/rooms.js';

// The reports, in order. flag: set as it's watched; from: the flag that puts it on; until: the flag that ends its turn as the
// objective; gone: the flags that end it (missed); call: the line that calls Tom in; cutscene: what plays; goal: the
// objective's words; night: the night it can be on at all (else none); after: a line once it's
// seen and Tom's stepped out of the cabin (its flag set as it plays). callAfter: its own quiet seconds (else nc.callAfter).
// watch: what the watch button says (else 'watch the news'); screen: what's on the monitors while it waits (else the
// station's card); room: its set's file, fetched as it comes on (render/rooms.js).
export const REPORTS = [
  {
    id: 'news1',
    flag: 'news1Seen',
    from: 'night1Held',
    night: 1, // the one night it's on
    until: 'gasStationVisited',
    gone: ['tunnelSeen', 'farmCall', 'crossedCordon'],
    call: 'news1.call',
    cutscene: 'news.report1',
    goal: 'Watch the news in the comms room.',
  },
  {
    id: 'porchlight1',
    flag: 'porchlight1Seen',
    from: 'night2Prep',
    night: 2, // (the dusk's gone while he took his time)
    until: 'wyattArmed',
    gone: ['wyattArmed', 'night2Started', 'night2Done'],
    call: 'porch1.call',
    callAfter: 2.5,
    cutscene: 'show.porchlight1',
    goal: 'Watch the show with Junie in the comms room.',
    watch: 'watch the show',
    screen: 'captain',
    room: 'porchlight',
  },
  {
    id: 'news2',
    flag: 'news2Seen',
    from: 'tunnelCleared',
    until: 'farmCall',
    gone: ['crossedCordon'],
    call: 'news2.call',
    callAfter: 1.5,
    cutscene: 'news.report2',
    goal: 'Watch the news in the comms room.',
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
  if (report.gone?.some(has)) return 'gone';
  if (report.from && !has(report.from)) return 'waiting';
  return 'on';
}

// Its turn as the objective is over (he's gone on without it): it's still on, if it's not gone.
export const isLate = (report, has) => Boolean(report.until && has(report.until));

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
  // room), inCabin(), outside() (Tom's out of the cabin: its yard or beyond), homeDistance() (metres from the station's
  // centre), clock, demo }.
  init(ctx) {
    Object.assign(this, ctx);
    this.quiet = 0; // seconds of quiet since a report came on (the call comes after nc.callAfter)
    this.quietFor = null; // the report those seconds are counting for (each report's call waits its own)
    this.outFor = 0; // seconds Tom's been out of the cabin with an after line due
    this.onFor = 0; // seconds report 2 has been on, unseen, and
    this.seenFor = 0; // since he watched it, Ellen's radio not come yet (both hold the farm call)
    this.called = new Set(); // the calls made: a report's id, and `${id}:late` (this session: a load calls again)
    this.wentOut = false; // he's been away from home since its turn was over
    this.missed = new Set(); // reports told of as missed ('news:missed')
    this.onScreens = null; // the station's card is on the comms room's monitors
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
    // Dec 24: Captain Porchlight's stage, above those.
    this.cutscenes?.namedAnchors?.set('porchStage', () => {
      const c = this.station.layout.centre;
      return { x: c.x, z: c.z, yaw: 0, dy: this.nc.porchHeight };
    });
    // Dec 24: the other films' (the training film's hall and review; render/filmFiles.js), above that.
    this.cutscenes?.namedAnchors?.set('filmStage', () => {
      const c = this.station.layout.centre;
      return { x: c.x, z: c.z, yaw: 0, dy: this.nc.filmHeight };
    });
    // Looking into the tunnel from the road: the headwall's face, north ahead (into the rock).
    const rn = this.world?.map?.roadNorth;
    if (rn) this.cutscenes?.namedAnchors?.set('newsTunnel', () => ({ x: rn.portal.x, z: rn.portal.face, yaw: 0 }));
    const ids = new Set([...REPORTS.map((r) => r.cutscene), FINALE]);
    this.unsubscribers = [
      this.bus.on('news:tunnel', ({ intact }) => this.world?.roadNorthProps?.setIntact?.(Boolean(intact))),
      this.bus.on('cutscene:started', ({ id }) => {
        this.onScreens = null; // the monitors are the cutscene's, and static again after it (base/Station.js)
        if (!ids.has(id)) return;
        this.playing = id;
        if (!this.familyHeld) this.familyHeld = holdFamily(this.station.renderer?.family);
        if (id !== FINALE) this.standTom();
      }),
      this.bus.on('cutscene:ended', ({ id }) => {
        this.onScreens = null;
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
    for (const r of REPORTS) {
      if (this.missed.has(r.id) || reportState(r, has) !== 'gone') continue;
      this.missed.add(r.id);
      this.bus.emit('news:missed', { id: r.id, cutscene: r.cutscene });
    }
    const report = this.current();
    if (playing && report?.id === 'news2') this.onFor += dt;
    else if (playing && has('news2Seen') && !has('news2Told')) this.seenFor += dt;
    this.showScreens(report && this.wasCalled(report) && this.inCabin?.() ? (report.screen ?? 'card') : null);
    if (!report) {
      this.withdraw();
      return;
    }
    if (report.room && this.fetched !== report.id) {
      this.fetched = report.id;
      wantRoom(report.room, { rank: RANK.near });
    }
    // Someone calls Tom in, once, a few quiet seconds after it comes on; and once more, if he's gone on without it, as
    // he's next near home.
    const late = isLate(report, has);
    const call = late ? `${report.id}:late` : report.id;
    if (!this.called.has(call) && !this.inRoom?.()) {
      if (this.quietFor !== call) {
        this.quietFor = call;
        this.quiet = 0;
      }
      const far = (this.homeDistance?.() ?? 0) > this.nc.lateWithin;
      if (!late) this.wentOut = false;
      else if (far) this.wentOut = true;
      const near = !late || (this.wentOut && !far); // coming home, not setting off
      if (playing && !busy && near) this.quiet += dt;
      if (this.quiet >= (report.callAfter ?? this.nc.callAfter)) {
        this.called.add(call);
        this.dialogue?.play(report.call);
        this.bus.emit('news:offered', { id: report.id });
      }
    }
    // On the watch button while he's in the comms room (called or not: he's found it on).
    const here = Boolean(this.inRoom?.());
    if (here && playing) this.called.add(call);
    if (here && !this.offered && !this.cutscenes?.active) this.offer(report);
    else if (!here && this.offered && !this.playing) this.withdraw();
  }

  // The report that's on now, or null. None at night (the station has the dead to see to), but for its own.
  current() {
    const night = this.clock?.phase === 'night' ? this.clock.day : null;
    const has = (f) => this.progress.has(f);
    const on = REPORTS.filter((r) => (night === null || r.night === night) && reportState(r, has) === 'on');
    return on.find((r) => !isLate(r, has)) ?? on[0] ?? null; // (one whose turn it is before one he's gone on without)
  }

  wasCalled(report) {
    return this.called.has(report.id) || this.called.has(`${report.id}:late`);
  }

  // The objective while a report's waiting for Tom and its turn isn't over (story/Objectives.js): { id, text, at }, or null.
  step() {
    if (this.demo?.active) return null;
    const report = this.current();
    if (!report || !this.wasCalled(report) || isLate(report, (f) => this.progress.has(f))) return null;
    const desk = this.station.layout.cabin.desk;
    return { id: report.id, text: report.goal, at: desk ? { x: desk.x, z: desk.z } : null };
  }

  // Night 2's prep waits while this is true: Captain Porchlight's on, he's been called in, and he's not seen it.
  showOn() {
    const r = this.current();
    return !this.demo?.active && r?.id === 'porchlight1';
  }

  // The farm call waits while this is true: report 2's on and Tom's not seen it (news.farmWaits seconds at most), or he
  // has and Ellen's radio after it is still to come (news.tellWaits at most).
  holding() {
    if (this.demo?.active) return false;
    if (this.current()?.id === 'news2') return this.onFor < this.nc.farmWaits;
    return this.progress.has('news2Seen') && !this.progress.has('news2Told') && this.seenFor < this.nc.tellWaits;
  }

  // What's on the comms room's monitors while a report waits ('card': the station's), or their static (null).
  showScreens(on) {
    if (on === this.onScreens || this.cutscenes?.active) return;
    this.onScreens = on;
    this.bus.emit('station:crawl', on ? { news: on } : { on: false });
  }

  // A report's after line (report 2: Ellen, to Tom alone): once it's seen and he's been out of the cabin
  // nc.tellAfter seconds, with the world quiet. Once (its flag).
  updateAfter(dt, playing, busy, has) {
    const due = REPORTS.find((r) => r.after && has(r.flag) && !has(r.after.flag) && !r.gone?.some(has)); // (not on a missed one, seen later off the ledger)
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
      pad: `D-pad down: ${report.watch ?? 'watch the news'}`,
      key: `V: ${report.watch ?? 'watch the news'}`,
      first: true, // before any other clip waiting: it's only on in here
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
      cat.addItem(() => `${r.id === 'porchlight1' ? 'Captain Porchlight' : 'News'}: watch ${r.id} now, from the comms room (${reportState(r, (f) => this.progress.has(f))})`, () => this.debugWatch(r));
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
    this.showScreens(null);
  }
}
