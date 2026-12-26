// The cutscene system (M8; DESIGN.md "Cutscenes"): every cutscene is
// data (src/data/cutscenes.json) in one timeline format (camera, actors,
// timing, captions, triggers), rendered live from the game world. Styles:
//  - cctv: a fixed (or slowly moving) camera elsewhere, seen through a
//    camera look (CCTV, trail cam, camcorder, military, government), at a
//    low frame rate, with its name, the time and a blinking REC.
//  - firstPerson: the player's own view taken over briefly (turned toward
//    something, shaken), then handed back. The world can carry on.
//  - sweep: the establishing sweep: round the clearing, then in.
//  - black: no picture (the defeat: the radio over a black screen).
// While one plays the clock is paused (Aaron, Session 12), the HUD hides,
// and A / Enter skips it. It sets its own grade and look and hands both
// back afterwards; the heat scope stays off.
//
// Actors: rings, glows, discs, boxes and eyes are made here. Figures are
// the real models (Session 13): the witch (gliding, or planting with her
// rings), the family and the Men in Black (the figure kit), and zombies
// (the game's sprites, every one in one draw call). A figure with no model
// yet (a camper) is a box stand-in.
//
// M9.2: "loop": true plays until it's stopped (the main menu's live feed);
// "startBlack": true starts on a black screen (a fade event brings it up).
//
// Events: 'cutscene:started' { id }, 'cutscene:ended' { id, skipped }.

import { downloads } from '../core/downloads.js';
import { FilmLeader } from '../ui/FilmLeader.js';
import * as THREE from 'three';
import cutsceneData from '../data/cutscenes.json';
import WORDS from '../data/newsWords.json';
import { cameraAt, keysAt, localToWorld, eventsDue, cutsceneLength, validateCutscenes } from './cutsceneTimeline.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { WitchRenderer } from '../render/WitchRenderer.js';
import { FamilyRenderer } from '../render/FamilyRenderer.js';
import { ZombieRenderer } from '../render/ZombieRenderer.js';
import { ZOMBIE_FRAMES } from '../ai/Zombie.js';
import { buildSkyActor, flightAt, SkyFx } from './cutsceneFlight.js';
import { buildPortal } from '../render/portalFx.js';
import { buildSite } from '../render/siteGZ.js';
import { buildMic } from '../render/openingProps.js';
import { Smear } from './cutsceneSmear.js';
import { makeGlyphTexture } from '../render/SigilRenderer.js';
import { Rng } from '../core/Rng.js';
import { buildNewsStudio } from '../render/newsStudio.js';
import { buildWesternFilm } from '../render/westernFilm.js';
import { buildPorchlightFilm } from '../render/porchlightFilm.js';
import { buildUnlitFilm } from '../render/unlitFilm.js';
import { buildBigfootFilm } from '../render/bigfootFilm.js';
import { buildTrainingFilm } from '../render/trainingFilm.js';
import { filmCard } from '../ui/filmCards.js';
import { mouthAt } from '../render/filmPaint.js';

// Nov 25: poses that walk in their own way, so a moving actor isn't switched to the plain walk.
const OWN_GAIT = new Set(['dead', 'shamble', 'lope', 'torchWalk', 'torchRun']);

// Films with a whole set of their own, played from their own clock (actors' kinds; `start`: when their take begins).
const FILMS = {
  western: (spec, cfg) => buildWesternFilm(cfg),
  porchlight: buildPorchlightFilm,
  training: buildTrainingFilm,
  bigfoot: buildBigfootFilm,
  unlit: buildUnlitFilm,
};

export class Cutscenes {
  constructor(cfg, bus, data = cutsceneData) {
    this.cfg = cfg;
    this.cc = cfg.cutscenes;
    this.bus = bus;
    this.list = data.cutscenes;
    // Session 15b: anchors other systems name (the campsite's frame), so a
    // clip rewatched on the monitors is shot from the same place.
    this.namedAnchors = new Map(); // name -> () => { x, z, yaw }
    this.liveTargets = new Map(); // Session 32: name -> () => ({ x, y, z }), looked up every frame
  }

  // ctx: { root, scene, renderer, postFX, player, clock, world, station,
  // witch, hut, trailCams, dialogue, subtitles, sfx, drawDistance(), rng,
  // zombieRenderer (the game's: its atlas is shared) }.
  init(ctx) {
    Object.assign(this, ctx);
    // Session 13: the cutscenes' zombies, all in one draw call.
    this.zombieSprites = new ZombieRenderer(this.cfg.zombies);
    this.zombieSprites.init(this.scene, this.cc.zombieCap, ctx.zombieRenderer);
    this.zombieList = [];
    // The people the figure kit builds: the family and the cutscenes' others.
    this.peopleCfg = { ...this.cfg.family, people: { ...this.cfg.family.people, ...this.cfg.people } };
    this.byId = new Map(this.list.map((c) => [c.id, c]));
    const problems = validateCutscenes(this.list, { looks: this.cfg.postFX.looks, lineIds: new Set(this.dialogue.lines.map((l) => l.id)) });
    if (problems.length) console.warn('cutscenes.json:', problems.join('; '));
    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
    this.current = null;
    this.frameTimer = 0;
    this.initDom(this.root);
  }

  initDom(root) {
    this.el = document.createElement('div');
    this.el.className = 'cutscene hidden';
    this.el.innerHTML = `
      <canvas class="cs-wipe hidden"></canvas>
      <div class="cs-fade"></div>
      <div class="cs-bar top"></div><div class="cs-bar bottom"></div>
      <div class="cs-osd">
        <div class="cs-osd-name"></div>
        <div class="cs-osd-time"></div>
        <div class="cs-osd-rec">&#9679; REC</div>
        <div class="cs-osd-mark"></div>
        <div class="cs-osd-extra"></div>
      </div>
      <div class="cs-tv hidden">
        <div class="tv-film"></div>
        <div class="tv-card"><div class="tv-card-logo"><span class="tv-six">6</span><span class="tv-ring-name">TRI-STATE</span></div><div class="tv-card-title"></div></div>
        <div class="tv-live"><span class="tv-live-tag">LIVE</span><span class="tv-live-where"></span></div>
        <div class="tv-ots"><div class="tv-ots-icon"></div><div class="tv-ots-title"></div></div>
        <div class="tv-hotline"><div class="tv-hotline-title"></div><div class="tv-hotline-number"></div><div class="tv-hotline-sub"></div></div>
        <div class="tv-route"><div class="tv-route-icon"></div><div class="tv-route-text"><div class="tv-route-row"></div><div class="tv-route-row"></div><div class="tv-route-status"></div></div></div>
        <div class="tv-lower"><div class="tv-lower-tab"></div><div class="tv-lower-title"></div><div class="tv-lower-sub"></div></div>
        <div class="tv-strip"><div class="tv-bug"><span class="tv-six">6</span></div><div class="tv-clock"></div><div class="tv-ticker"><span></span></div></div>
      </div>
      <p class="cs-skip">A / Enter: skip</p>
    `;
    root.appendChild(this.el);
    // Nov 16 (Aaron: "it may be appropriate to caption certain things, like the enemy's name or clearing
    // name ... only to assist me with screen recording"): the trailer captions, shown only while the debug
    // menu's "Trailer captions" is on (off by default: players never see them).
    this.captionEl = document.createElement('div');
    this.captionEl.className = 'trailer-caption hidden';
    this.captionEl.innerHTML = '<div class="tc-title"></div><div class="tc-sub"></div>';
    root.appendChild(this.captionEl);
    this.captionLeft = 0;
    const q = (s) => this.el.querySelector(s);
    this.fadeEl = q('.cs-fade');
    this.wipeEl = q('.cs-wipe');
    // Dec 4 (Night 2's Screamer: a red flash as Wyatt fires): a full-screen flash of colour ('flash' events).
    this.flashEl = document.createElement('div');
    this.flashEl.className = 'cs-flash';
    Object.assign(this.flashEl.style, { position: 'absolute', inset: '0', opacity: '0', pointerEvents: 'none' });
    this.fadeEl.after(this.flashEl);
    this.osdEl = q('.cs-osd');
    this.osdName = q('.cs-osd-name');
    this.osdTime = q('.cs-osd-time');
    this.osdRec = q('.cs-osd-rec');
    this.osdMark = q('.cs-osd-mark');
    this.osdExtra = q('.cs-osd-extra');
    this.skipEl = q('.cs-skip');
    this.leader = new FilmLeader().mount(this.el);
    this.skipEl.before(this.leader.el);
    // Dec 21 (the news, news.report1): a TV broadcast's graphics over its own 4:3 picture (an osd with tv: see setTv).
    this.tvEl = q('.cs-tv');
    this.tv = {
      card: q('.tv-card'),
      cardTitle: q('.tv-card-title'),
      film: q('.tv-film'),
      strip: q('.tv-strip'),
      live: q('.tv-live'),
      where: q('.tv-live-where'),
      ots: q('.tv-ots'),
      otsIcon: q('.tv-ots-icon'),
      otsTitle: q('.tv-ots-title'),
      hotline: q('.tv-hotline'),
      hotlineTitle: q('.tv-hotline-title'),
      hotlineNumber: q('.tv-hotline-number'),
      hotlineSub: q('.tv-hotline-sub'),
      route: q('.tv-route'),
      routeRows: [...this.el.querySelectorAll('.tv-route-row')],
      routeStatus: q('.tv-route-status'),
      lower: q('.tv-lower'),
      tab: q('.tv-lower-tab'),
      title: q('.tv-lower-title'),
      sub: q('.tv-lower-sub'),
      clock: q('.tv-clock'),
      ticker: q('.tv-ticker span'),
    };
    this.tickerText = '';
    this.tickerX = 0;
    // Dec 18 (the opening): a cutscene marked handBack that ends on black fades back up after it hands back, over
    // that many seconds (the world can change under the black: the family back in their places).
    this.handBackEl = document.createElement('div');
    this.handBackEl.className = 'cs-handback';
    Object.assign(this.handBackEl.style, { position: 'absolute', inset: '0', background: '#000', opacity: '0', pointerEvents: 'none', zIndex: '4' });
    root.appendChild(this.handBackEl);
    this.handBack = null;
  }

  // Each frame, cutscene or not (Game): a handBack's black fading off the picture.
  updateHandBack(dt) {
    const h = this.handBack;
    if (!h) return;
    h.t += dt;
    const k = Math.max(0, 1 - h.t / h.seconds);
    this.handBackEl.style.opacity = String(h.from * k);
    if (k <= 0) this.handBack = null;
  }

  // A trailer caption (title, an optional line under it) for seconds. Does nothing unless they're on.
  caption(title, sub = '', seconds = 2.6) {
    if (!Cutscenes.trailerCaptions || !this.captionEl) return false;
    this.captionEl.querySelector('.tc-title').textContent = title;
    this.captionEl.querySelector('.tc-sub').textContent = sub ?? '';
    this.captionEl.className = 'trailer-caption';
    void this.captionEl.offsetWidth; // restart its fade-in
    this.captionEl.className = 'trailer-caption shown';
    this.captionLeft = seconds;
    return true;
  }

  // Each frame, cutscene or not (Game): the caption's time runs out.
  updateCaption(dt) {
    if (this.captionLeft <= 0) return;
    this.captionLeft -= dt;
    if (this.captionLeft <= 0) this.captionEl.className = 'trailer-caption';
  }

  // ---- state other systems read -------------------------------------------------------------------

  get active() {
    return this.current !== null;
  }

  // Draw from the cutscene's camera (not for first-person ones: the player's).
  get ownCamera() {
    return this.active && this.current.data.style !== 'firstPerson';
  }

  // The world stops while it plays (a clip from elsewhere), or carries on
  // (first-person, in the moment: data "world": "run").
  get freezesWorld() {
    return this.active && this.current.data.world !== 'run';
  }

  get locksControls() {
    return this.active;
  }

  // The hour the grade and sky show while it plays, or null for the clock's.
  get hour() {
    return this.current?.hour ?? null;
  }

  // ---- playing ----------------------------------------------------------------------------------------

  // Play a cutscene by id. opts: { anchors: { name: { x, z, yaw } }, vars
  // (for lines), osd (overrides its on-screen display, e.g. the camera's
  // name), onDone(skipped), skippable (default true) }. Returns
  // false if there's no such cutscene.
  play(id, opts = {}) {
    const data = this.byId.get(id);
    if (!data) {
      console.warn(`No cutscene ${id}`);
      return false;
    }
    if (this.current) this.stop(true);
    this.handBack = null;
    if (this.handBackEl) this.handBackEl.style.opacity = '0';
    const cur = {
      id,
      data,
      opts,
      t: -1e-6,
      length: cutsceneLength(data),
      anchors: new Map(),
      actors: new Map(),
      hour: opts.hour ?? data.hour ?? null, // Dec 22: opts.hour: when a sighting was filmed, whenever it's watched
      shake: 0,
      shakeLeft: 0,
      fade: data.startBlack ? 1 : 0, // M9.2: from black (a fade event brings the picture up)
      fadeTarget: data.startBlack ? 1 : 0,
      fadeRate: 0,
      lookAt: null,
      after: [], // Session 17: its lines, for when it's over
      clockWasPaused: this.clock.paused,
      bus: this.sfx?.bus?.() ?? null, // Nov 2026: its sounds (faded out if it's skipped)
      loops: new Map(), // its held sounds by name (stopped when it ends)
    };
    this.current = cur;
    this.clock.setPaused(true);
    this.postFX.setThermal(false);
    this.setOsd(opts.osd ? { ...data.osd, ...opts.osd } : data.osd);
    this.el.className = `cutscene ${data.style}${data.letterbox ?? data.style !== 'cctv' ? ' letterbox' : ''}`;
    this.fadeEl.style.opacity = String(cur.fade);
    this.skipEl.classList.add('hidden');
    document.body.classList.add('in-cutscene');
    for (const a of data.actors ?? []) cur.actors.set(a.id, this.makeActor(a));
    // Dec 21 (the opening): Site GZ's own light falls on the people in it; something held is put in a hand.
    const site = [...cur.actors.values()].find((a) => a.site);
    if (site) {
      for (const a of cur.actors.values()) if (a.model) site.site.lightActor(a.mesh);
      // (The clearing's own signpost stands where the pad is.)
      cur.signs = this.world.landmarks?.group ?? null;
      if (cur.signs) cur.signs.visible = false;
      // (Nor, three weeks earlier, had anything been left parked in it: "clear".)
      cur.parked = data.clear ? (this.vehicles?.renderer?.group ?? null) : null;
      if (cur.parked) cur.parked.visible = false;
    }
    for (const a of cur.actors.values()) {
      const held = a.spec.hold;
      const bone = held && cur.actors.get(held.actor)?.mesh.getObjectByName(held.bone);
      if (!bone) continue;
      bone.add(a.mesh);
      a.mesh.position.set(...(held.pos ?? [0, 0, 0]));
      a.mesh.rotation.set(...(held.turn ?? [0, 0, 0]));
      a.held = true;
    }
    this.setLook(data.look ?? null, data.light);
    // Session 19 (style pass 2): a reveal (data "jolt") jolts the camera as it takes over.
    if (data.jolt && this.cc.treatments?.jolt) {
      cur.shake = this.cc.treatments.jolt.shake;
      cur.shakeLeft = this.cc.treatments.jolt.shakeSeconds;
    }
    if (this.ownCamera) this.renderer.setCamera(this.camera);
    this.frameTimer = 0;
    this.bus.emit('cutscene:started', { id });
    this.advance(0);
    return true;
  }

  // End it now (skipped: by the player, or by another starting).
  stop(skipped = false) {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    this.leader?.hide();
    if (this.flashEl) this.flashEl.style.opacity = '0';
    this.wipeEl?.classList.add('hidden');
    for (const a of cur.actors.values()) {
      a.mesh.removeFromParent();
      a.smearFx?.dispose();
      a.dispose();
    }
    cur.fx?.dispose();
    if (cur.signs) cur.signs.visible = true;
    if (cur.parked) cur.parked.visible = true;
    // Nov 2026: its held sounds stop; skipped, everything it started goes quiet (else one-shots ring on).
    for (const held of cur.loops.values()) held.stop(skipped ? 0.25 : 0.05);
    // Skipped: a quick fade. Run to its end, one marked soundsEnd (the cold open: Aaron, nothing of
    // its carries on past it) cuts anything left; others' one-shots ring on (a sting's tail).
    if (skipped) cur.bus?.fade(0.25);
    else if (cur.data.soundsEnd) cur.bus?.fade(0.05);
    // A skipped cutscene's own lines go with it (as before Session 17).
    if (skipped && this.speaksDuring(cur.data)) this.subtitles.clear();
    // Session 17: a linesAfter one's lines now (a skipped one's too: they're the family's reaction).
    // Aaron (Nov 14): skipped early, the lines it hadn't reached yet come too (the tower's view: a new player
    // must be able to skip it and miss nothing).
    if (!this.speaksDuring(cur.data)) {
      for (const e of cur.data.tracks ?? []) if (e.do === 'line' && e.at > cur.t) cur.after.push([e.line, cur.opts.vars ?? {}, e.radio ?? null]);
    }
    for (const [line, vars, radio] of cur.after) this.dialogue.play(line, vars, radio);
    this.zombieList.length = 0;
    this.zombieSprites.update(this.zombieList, this.camera.position, Infinity);
    this.renderer.setCamera(this.player.camera);
    if (this.player) this.player.fovHeld = null;
    if (cur.baseFov !== undefined && this.player?.camera) {
      this.player.camera.fov = cur.baseFov; // Dec 18: a 'fov' event's view put back
      this.player.camera.updateProjectionMatrix();
    }
    this.setLook(null);
    this.clock.setPaused(cur.clockWasPaused);
    this.el.className = 'cutscene hidden';
    document.body.classList.remove('in-cutscene');
    if (cur.data.handBack > 0 && cur.fade > 0.01 && this.handBackEl) {
      this.handBack = { t: 0, seconds: cur.data.handBack, from: cur.fade };
      this.handBackEl.style.opacity = String(cur.fade);
    }
    this.bus.emit('cutscene:ended', { id: cur.id, skipped });
    cur.opts.onDone?.(skipped, cur.t <= 0); // (Dec 25: and whether it never began: its files never came, or he didn't wait for them)
  }

  // input: the raw controls. canSkip: false while the debug menu is open.
  update(dt, input, canSkip = true) {
    const cur = this.current;
    if (!cur) return;
    // Dec 22 (the text audit): how to skip shows for a few seconds, and again when any button's touched.
    const touched = (input.activeActions?.length ?? 0) > 0;
    const at = cur.t + (cur.waited ?? 0);
    if (touched && !this.touched) cur.skipShownAt = at;
    this.touched = touched;
    const shownFor = at - Math.max(this.cc.skipAfter, cur.skipShownAt ?? 0);
    this.skipEl.classList.toggle('hidden', cur.opts.skippable === false || shownFor <= 0 || shownFor > this.cc.skipShows);
    if (canSkip && cur.opts.skippable !== false && at > this.cc.skipAfter && input.wasPressed('menuConfirm')) {
      input.swallowHeld?.(); // Session 15b: the skip press doesn't also jump
      this.stop(true);
      return;
    }
    this.advance(dt);
  }

  // Whether it's still to begin: its film's files, or a long sound of its, aren't all here. Given up on (every try's failed), it's
  // over, and was never played.
  waits(cur, dt) {
    const films = [...cur.actors.values()].filter((a) => a.mesh.userData.ready === false).flatMap((a) => a.mesh.userData.files ?? []);
    const held = [...cur.actors.values()].some((a) => a.mesh.userData.ready === false);
    cur.heard ??= cur.data.tracks?.filter((e) => e.do === 'sfx' && e.sfx).map((e) => e.sfx) ?? [];
    const sounds = this.sfx?.waitingOn?.(cur.heard, this.cc.longSound) ?? [];
    cur.waited = (cur.waited ?? 0) + (held || sounds.length || this.leader?.on ? dt : 0);
    if (held || sounds.length) {
      cur.counted = [...new Set([...(cur.counted ?? []), ...films, ...sounds])];
      if (held && downloads.progress(films).failed) {
        this.stop(true);
        return true;
      }
      if (cur.waited > this.cc.leaderAfter) this.leader?.show();
      this.leader?.update(dt, Math.min(0.99, downloads.progress(cur.counted).share));
      return true;
    }
    if (!this.leader?.on) return false;
    if (!this.leader.update(dt, 1)) return true; // (it runs out, and the film's on)
    this.leader.hide();
    return false;
  }

  advance(dt) {
    const cur = this.current;
    // Nov 24: a held picture (a 'freeze' event): the tape's time stands still; the treatment (its glitch) runs on.
    if (cur.freezeLeft > 0) {
      cur.freezeLeft -= dt;
      this.updateTreatment();
      return;
    }
    // Dec 24: a film's files are still on their way (render/filmFiles.js): its clock waits for them, on its first black.
    // Dec 25 (Aaron, on slow internet: it "didn't load on the first time"): it waits as long as they take, the film countdown up.
    if (cur.t <= 0 && this.waits(cur, dt)) return;
    const from = cur.t;
    cur.t += dt;
    for (const e of eventsDue(cur.data.tracks, from, cur.t)) this.fire(e);
    if (!this.current) return; // an event ended it
    this.updateActors(dt);
    this.updateTorch(dt);
    this.updateCamera(dt);
    this.updateFade(dt);
    this.updateFlash(dt);
    this.updateWipe(dt);
    this.updateOsd();
    this.updateTv(dt);
    this.updateTreatment();
    // M9.2: a looping feed (the main menu's) runs until it's stopped.
    if (cur.data.loop && cur.t >= cur.length) {
      cur.t = 0;
      return;
    }
    // Ends when its time is up and its lines have been said.
    // Session 17: its lines wait until it's over, so it ends on time (a speaking one waits for its lines, as before).
    if (cur.t >= cur.length && (!this.speaksDuring(cur.data) || !this.subtitles.busy || cur.t >= cur.length + this.cc.lineGrace)) this.stop(false);
  }

  // Does it speak while it plays (all but those marked linesAfter), rather than after?
  speaksDuring(data) {
    return !data.linesAfter;
  }

  // A CCTV feed runs at a low frame rate: true on frames that keep the last picture.
  holdFrame(dt) {
    // Dec 1: a skip holds the picture whatever the frame rate.
    if (this.current?.skipLeft > 0) {
      this.current.skipLeft -= dt;
      return true;
    }
    const fps = this.current?.data.fps;
    if (!fps) return false;
    this.frameTimer += dt;
    if (this.frameTimer < 1 / fps) return true;
    this.frameTimer %= 1 / fps;
    return false;
  }

  // ---- the lamps (Dec 22, the trail cams) ---------------------------------------------------------

  // What's lighting the picture, for Tom's torch's two lamps to play (Game; Flashlight.lend): the camera's own infrared
  // while it wears an infrared look (config.cutscenes.infrared), and a torch out there ('torch' events). Null: neither.
  lamps() {
    const cur = this.current;
    const ic = this.cc.infrared;
    if (!cur || !ic || !this.cfg.postFX.looks[this.postFX.lookName]?.ir) return null;
    const cam = this.camera;
    const f = cam.getWorldDirection(this.irDir ??= new THREE.Vector3());
    // A little behind and above the lens, so the grass at its feet isn't the brightest thing in it (a clip's own "ir":
    // { k, back, her }: how strong, and where: ahead of the lens when what's close to it should stay dark; and how much
    // of it falls on her: next to none leaves her a shape against what's behind).
    const own = cur.data.ir ?? {};
    const back = own.back ?? ic.back;
    const ir = {
      from: { x: cam.position.x - f.x * back, y: cam.position.y - f.y * back + ic.up, z: cam.position.z - f.z * back },
      to: { x: cam.position.x + f.x * 10, y: cam.position.y + f.y * 10, z: cam.position.z + f.z * 10 },
      intensity: ic.intensity * (own.k ?? 1),
      distance: ic.distance,
      angle: ic.angle,
      decay: ic.decay,
    };
    return { ir, torch: this.torchNow() };
  }

  // A torch's beam this frame: from where it's held (a point, or the actor it's in the hand of) to where it's pointed.
  torchNow() {
    const t = this.current.torch;
    if (!t || t.k <= 0) return null;
    const held = t.actor ? this.current.actors.get(t.actor)?.mesh : null;
    const from = held ? held.getWorldPosition(this.torchV ??= new THREE.Vector3()) : t.from;
    return { from: { x: from.x, y: from.y, z: from.z }, to: { ...t.at }, k: t.k };
  }

  updateTorch(dt) {
    const t = this.current.torch;
    if (!t) return;
    t.t = Math.min(t.seconds, t.t + dt);
    const e = t.seconds > 0 ? easeTurn(t.t / t.seconds) : 1;
    for (const k of ['x', 'y', 'z']) t.at[k] = t.was[k] + (t.to[k] - t.was[k]) * e;
    if (t.sway) {
      const s = this.current.t;
      t.at.x += Math.sin(s * 5.1) * t.sway;
      t.at.y += Math.sin(s * 7.3) * t.sway * 0.6;
    }
  }

  // ---- anchors --------------------------------------------------------------------------------------

  // An anchor by name: { x, y, z, yaw } (y the ground there). Resolved once
  // per cutscene, so it holds still even if what it names moves.
  anchor(name) {
    const cur = this.current;
    if (!name) name = 'player';
    if (cur.anchors.has(name)) return cur.anchors.get(name);
    const a = this.resolve(name, cur.opts.anchors ?? {});
    a.y = this.world.ground.heightAt(a.x, a.z) + (a.dy ?? 0);
    cur.anchors.set(name, a);
    return a;
  }

  resolve(name, given) {
    if (given[name]) return { yaw: 0, ...given[name] };
    const p = this.player;
    const home = this.station.layout.centre;
    switch (name) {
      case 'player':
        return { x: p.position.x, z: p.position.z, yaw: p.yaw };
      case 'home':
        return { x: home.x, z: home.z, yaw: 0 };
      case 'homeDoor': {
        const c = this.station.layout.cabin;
        return { x: c.x, z: c.z + c.halfD + 3, yaw: Math.PI };
      }
      case 'hut':
        return { x: this.hut.x, z: this.hut.z, yaw: this.hut.facing ?? 0 };
      case 'witch':
        return { x: this.witch.x, z: this.witch.z, yaw: Math.atan2(p.position.x - this.witch.x, p.position.z - this.witch.z) };
      case 'trailCam': {
        const cam = this.trailCams.list[0];
        return cam ? { x: cam.x, z: cam.z, yaw: cam.facing } : { x: home.x, z: home.z, yaw: 0 };
      }
      case 'nearestClearing': {
        const { clearing } = this.world.nearestClearing(p.position.x, p.position.z);
        return { x: clearing.x, z: clearing.z, yaw: Math.atan2(clearing.x - p.position.x, clearing.z - p.position.z) || 0 };
      }
      default:
        if (this.namedAnchors.has(name)) return { yaw: 0, ...this.namedAnchors.get(name)() };
        // M9.1: a camera by its number (trailCam:6, the storm shelter's).
        if (name.startsWith('trailCam:')) {
          const cam = this.trailCams.list.find((c) => c.id === Number(name.slice('trailCam:'.length)));
          if (cam) return { x: cam.x, z: cam.z, yaw: cam.facing };
        }
        if (name.startsWith('clearing:')) {
          const key = name.slice('clearing:'.length);
          const c = this.world.map.clearings.find((cl) => cl.key === key);
          if (c) return { x: c.x, z: c.z, yaw: Math.atan2(c.x - home.x, c.z - home.z) };
        }
        console.warn(`Cutscene anchor ${name} not found: using home`);
        return { x: home.x, z: home.z, yaw: 0 };
    }
  }

  // A position in an anchor's frame, in the world.
  at(anchorName, p) {
    return localToWorld(this.anchor(anchorName), p);
  }

  // ---- the camera ---------------------------------------------------------------------------------

  updateCamera(dt) {
    const cur = this.current;
    cur.shakeLeft = Math.max(0, cur.shakeLeft - dt);
    const extraShake = cur.shakeLeft > 0 ? cur.shake : 0;
    if (cur.data.style === 'firstPerson') {
      this.updateFirstPerson(dt, extraShake);
      return;
    }
    const c = cameraAt(cur.data.camera, cur.t, { fov: this.cc.fov, shake: 0 });
    if (!c) return;
    let pos = this.at(c.anchor, c.pos);
    // Dec 4 (Night 2's Screamer: the camera sweeps up to Wyatt on the tower): a key marked `across` is glided to
    // from the one before it even in another anchor's frame (the two placed in the world, the move between them
    // there), following the new key's track.
    const f = keysAt(cur.data.camera, cur.t);
    if (f && f.b !== f.a && f.b.across && (f.a.anchor ?? null) !== (f.b.anchor ?? null)) {
      const pa = this.at(f.a.anchor, f.a.pos ?? [0, 1.7, 0]);
      const pb = this.at(f.b.anchor, f.b.pos ?? [0, 1.7, 0]);
      const rise = (f.b.arc ?? 0) * Math.sin(Math.PI * f.k); // a lift in the middle of the move, over what's between
      pos = { x: pa.x + (pb.x - pa.x) * f.k, y: pa.y + (pb.y - pa.y) * f.k + rise, z: pa.z + (pb.z - pa.z) * f.k };
      c.track = f.b.track ?? f.a.track;
      c.trackRate = f.b.trackRate ?? c.trackRate;
      c.fov = (f.a.fov ?? this.cc.fov) + ((f.b.fov ?? this.cc.fov) - (f.a.fov ?? this.cc.fov)) * f.k;
    }
    if (c.ground) pos.y = this.world.ground.heightAt(pos.x, pos.z) + c.pos[1];
    let look = this.at(c.anchor, c.look);
    // Session 17: a key can follow actors (the dogfight): the look eases onto them.
    if (c.track) {
      const ids = Array.isArray(c.track) ? c.track : [c.track];
      const ms = ids.map((id) => cur.actors.get(id)?.mesh).filter((m) => m?.visible);
      if (ms.length) {
        const want = { x: 0, y: 0, z: 0 };
        for (const m of ms) for (const k of ['x', 'y', 'z']) want[k] += m.position[k] / ms.length;
        const prev = cur.trackLook;
        const f = prev ? 1 - Math.exp(-(c.trackRate ?? 3) * dt) : 1;
        cur.trackLook = prev ? { x: prev.x + (want.x - prev.x) * f, y: prev.y + (want.y - prev.y) * f, z: prev.z + (want.z - prev.z) * f } : want;
        look = { ...cur.trackLook };
      } else if (cur.trackLook) look = { ...cur.trackLook };
    }
    const cam = this.camera;
    cam.position.set(pos.x, pos.y, pos.z);
    // Handheld shake: a slow wander and a quick jitter.
    const s = c.shake + extraShake;
    if (s > 0) {
      const t = cur.t;
      look.x += (Math.sin(t * 1.7) * 0.6 + Math.sin(t * 11.3) * 0.15) * s;
      look.y += (Math.sin(t * 2.3 + 1) * 0.4 + Math.sin(t * 13.1) * 0.12) * s;
      look.z += Math.cos(t * 1.9) * 0.5 * s;
    }
    cam.lookAt(look.x, look.y, look.z);
    if (c.roll) cam.rotateZ((c.roll * Math.PI) / 180); // Nov 24: the camcorder lying on its side
    const far = cur.data.far ?? this.drawDistance() + this.cfg.render.farMargin; // Session 17: a far shot (the dogfight) sets its own
    // Session 17: a scope shot sees past what's close (the trees round the outpost, the tower): its own near plane.
    const near = cur.data.near ?? 0.1;
    if (cam.fov !== c.fov || cam.far !== far || cam.near !== near) {
      cam.fov = c.fov;
      cam.far = far;
      cam.near = near;
      cam.updateProjectionMatrix();
    }
  }

  // The player's own view, turned toward something (lookAt event) and shaken.
  updateFirstPerson(dt, shake) {
    const cur = this.current;
    const p = this.player;
    const l = cur.lookAt;
    if (l) {
      const target = this.targetOf(l.target);
      if (target) {
        const want = Math.atan2(p.position.x - target.x, p.position.z - target.z);
        const pitch = l.pitch ?? Math.atan2(target.y - p.camera.position.y, Math.hypot(target.x - p.position.x, target.z - p.position.z));
        if (l.seconds > 0 && l.t < l.seconds) {
          l.t = Math.min(l.seconds, l.t + dt);
          const k = easeTurn(l.t / l.seconds);
          p.yaw = l.fromYaw + angleBetween(l.fromYaw, want) * k;
          p.pitch = l.fromPitch + (pitch - l.fromPitch) * k;
        } else if (l.seconds > 0) {
          p.yaw = want; // arrived: it holds on the target (a moving one too)
          p.pitch += (pitch - p.pitch) * Math.min(1, dt * l.tilt);
        } else {
          p.yaw = turnToward(p.yaw, want, l.rate * dt);
          p.pitch += (pitch - p.pitch) * Math.min(1, dt * l.tilt);
        }
      }
    }
    if (cur.fov && p.camera) {
      const f = cur.fov;
      f.t = Math.min(f.seconds, f.t + dt);
      const v = f.from + (f.to - f.from) * (f.seconds > 0 ? easeTurn(f.t / f.seconds) : 1);
      p.fovHeld = v; // (or the player's own update puts it back, in one the world runs on under)
      if (p.camera.fov !== v) {
        p.camera.fov = v;
        p.camera.updateProjectionMatrix();
      }
    }
    if (cur.eye && p.eyeHeight !== undefined) {
      const e = cur.eye;
      e.t = Math.min(e.seconds, e.t + dt);
      p.eyeHeight = e.from + (e.to - e.from) * (e.seconds > 0 ? easeTurn(e.t / e.seconds) : 1);
    }
    p.applyCamera?.();
    if (shake > 0) {
      p.camera.rotation.z += (Math.random() - 0.5) * shake * 0.05; // cosmetic: not gameplay
      p.camera.position.y += (Math.random() - 0.5) * shake * 0.05;
    }
  }

  // Where a first-person cutscene looks: the witch, the hut, or an anchor.
  targetOf(name) {
    // Dec 18: a point, or an actor (lookAt's pos / actor).
    if (name && typeof name === 'object') {
      if (name.point) return name.point;
      const m = this.current?.actors.get(name.actor)?.mesh;
      return m ? { x: m.position.x, y: m.position.y + name.y, z: m.position.z } : null;
    }
    if (name === 'witch') return { x: this.witch.x, y: this.world.ground.heightAt(this.witch.x, this.witch.z) + 1.8, z: this.witch.z };
    if (name === 'hut') return { x: this.hut.x, y: this.world.ground.heightAt(this.hut.x, this.hut.z) + 2, z: this.hut.z };
    // Session 32: something that moves while the view holds on it (the grey vaulting the wing): { x, y, z } now.
    const live = this.liveTargets?.get(name);
    if (live) return live();
    const a = this.anchor(name);
    return { x: a.x, y: a.y + 1.5, z: a.z };
  }

  // ---- events -------------------------------------------------------------------------------------------

  fire(e) {
    const cur = this.current;
    const actor = e.actor ? cur.actors.get(e.actor) : null;
    switch (e.do) {
      case 'line':
        // radio: true / false (face to face), else the line's own channel.
        // Session 17 (Aaron, after trying it everywhere): cutscenes talk as they play, except one marked
        // "linesAfter" (the dogfight: too crowded): its lines, the family's reaction, wait until it's over.
        if (this.speaksDuring(cur.data)) this.dialogue.play(e.line, cur.opts.vars ?? {}, e.radio ?? null);
        else cur.after.push([e.line, cur.opts.vars ?? {}, e.radio ?? null]);
        break;
      case 'caption':
        this.caption(e.text, e.sub ?? '', e.seconds ?? 2.6);
        break;
      case 'text':
        this.subtitles.show({ speaker: e.speaker ?? 'radio', text: e.text, radio: Boolean(e.radio) });
        break;
      case 'move':
        // Session 15b: to a point in another anchor's frame if the event names one.
        // Dec 1: lift: its height above the ground eases too (the dirt heaving), where a move's usually snaps to the end's.
        if (actor) {
          const to = this.at(e.anchor ?? actor.anchor, e.to);
          if (actor.spec.ground) to.y = this.world.ground.heightAt(to.x, to.z) + (e.to?.[1] ?? 0); // Dec 21: as its start
          actor.move = { from: { ...actor.pos }, to, t: 0, seconds: e.seconds ?? 1, lift: Boolean(e.lift), back: Boolean(e.back), slide: Boolean(e.slide) }; // Dec 21 (the opening): back: walking backward, still facing where they were; slide: dragged, in the pose they're in
        }
        break;
      case 'pose':
        if (actor) {
          actor.pose = e.pose;
          actor.poseT = 0;
          actor.poseRate = e.rate ?? null;
          if (e.toward || e.to) this.faceActor(actor, e);
        }
        break;
      // Nov 24 (the camcorder's tape): turn to another actor or a point; a spray off a strike; the picture held
      // (time stops, the glitch runs on over it); afterimages behind a fast actor.
      case 'face':
        if (actor) this.faceActor(actor, e);
        break;
      case 'spray': {
        cur.fx ??= new SkyFx(this.scene);
        const p = actor ? actor.mesh.position : this.at(e.anchor ?? 'player', e.pos ?? [0, 0, 0]);
        const from = e.from ? cur.actors.get(e.from)?.mesh.position : null;
        let dir = null;
        if (from) {
          const d = Math.hypot(p.x - from.x, p.z - from.z) || 1;
          dir = { x: (p.x - from.x) / d, z: (p.z - from.z) / d };
        }
        cur.fx.spray({ x: p.x, y: p.y + (e.y ?? 1.25), z: p.z }, { dir, count: e.count, speed: e.speed, color: e.color });
        break;
      }
      case 'freeze':
        cur.freezeLeft = e.seconds ?? 0.3;
        if (e.glitch) this.postFX.glitch(e.glitch, cur.freezeLeft + 0.1);
        break;
      // Dec 1 (Night 1's trail cam): a motion-triggered camera between its bursts: the picture held while time
      // runs on, so whatever moved is somewhere new when it fires again (unlike freeze, which stops time).
      case 'skip':
        cur.skipLeft = e.seconds ?? 0.4;
        break;
      // Dec 4 (Night 2's Screamer: Wyatt's shot): the whole screen flashes a colour, fading over seconds.
      case 'flash':
        cur.flash = { t: 0, seconds: e.seconds ?? 0.16, peak: e.opacity ?? 0.85 };
        if (this.flashEl) this.flashEl.style.background = e.color ?? '#ff2a1a';
        break;
      // Dec 1: light from below on the witch (a sigil's green): amount at the ground, fading out `height` metres
      // up, eased to over `seconds`.
      case 'underlight':
        actor?.model?.underlight?.(e);
        break;
      // Dec 1 (the Laurel Gap tunnel): a sigil actor burning in from its middle out (to 1), or fading (to 0, its glow).
      case 'burn':
        if (actor?.sigil) actor.burn = { from: actor.sigil.reveal, fromGlow: actor.sigil.glow, to: e.to ?? 1, glow: e.glow ?? (e.to === 0 ? 0 : 1), t: 0, seconds: e.seconds ?? 1 };
        break;
      // Dec 22 (Earl's torch): a torch in the picture, its beam real: { anchor, pos } where it's held or `actor` whose
      // mesh it is; `to` (a point in `anchor`'s frame) or `toward` an actor (`y` up it), swung there over `seconds`
      // from wherever it pointed; `k` its brightness; `sway` metres of a hand's shake. on: false puts it out.
      case 'torch': {
        if (e.on === false) {
          cur.torch = null;
          break;
        }
        const m = e.toward ? cur.actors.get(e.toward)?.mesh.position : null;
        const to = m ? { x: m.x, y: m.y + (e.y ?? 1.4), z: m.z } : e.to ? this.at(e.anchor ?? 'player', e.to) : cur.torch?.to;
        if (!to) break;
        const was = cur.torch && e.seconds > 0 ? { ...cur.torch.at } : { ...to };
        cur.torch = { k: cur.torch?.k ?? 1, sway: cur.torch?.sway ?? 0, actor: cur.torch?.actor ?? null, from: cur.torch?.from ?? to, ...cur.torch, was, to: { x: to.x, y: to.y, z: to.z }, at: { ...was }, t: 0, seconds: e.seconds ?? 0 };
        if (e.actor) Object.assign(cur.torch, { actor: e.actor });
        if (e.pos) Object.assign(cur.torch, { actor: null, from: this.at(e.anchor ?? 'player', e.pos) });
        if (e.k !== undefined) cur.torch.k = e.k;
        if (e.sway !== undefined) cur.torch.sway = e.sway;
        break;
      }
      case 'smear':
        if (actor) {
          actor.smearFx ??= new Smear(this.scene, actor.mesh, { ...this.cc.smear, ...(e.color !== undefined ? { color: e.color } : {}), ...(e.opacity !== undefined ? { opacity: e.opacity } : {}) });
          actor.smearFx.on = e.on !== false;
        }
        break;
      case 'show':
      case 'hide':
        if (actor) actor.mesh.visible = e.do === 'show';
        break;
      case 'flare':
        if (actor) actor.flare = { amount: e.amount ?? 1, t: 0, seconds: e.seconds ?? 1, hold: Boolean(e.hold) };
        break;
      case 'wipe':
        this.startWipe(e.seconds ?? 0.55);
        break;
      case 'glitch':
        this.postFX.glitch(e.amount ?? 1, e.seconds ?? 0.4);
        if (e.sound !== false) this.sfx?.play('radioStatic', undefined, { bus: cur.bus });
        break;
      case 'music':
        // Nov 2026: a sting (music/<sting>.mp3) over it, through its bus.
        if (e.sting) this.music?.sting(e.sting, cur.bus);
        break;
      case 'portal':
        // Nov 2026: a portal's green, power and spin, eased to over seconds.
        actor?.portal?.to(e);
        break;
      case 'site':
        // Dec 21 (the opening): Site GZ's floodlights, its breaker, its treeline (render/siteGZ.js).
        actor?.site?.to(e);
        break;
      case 'fade':
        cur.fadeTarget = e.to ?? 1;
        cur.fadeRate = Math.abs(cur.fadeTarget - cur.fade) / Math.max(0.01, e.seconds ?? 1);
        break;
      case 'emit':
        this.bus.emit(e.event, e.payload ?? {});
        break;
      case 'lookAt':
        // Nov 24: `seconds`: an eased turn that takes exactly that long (from wherever the view is), then holds on
        // the target; without it, a steady turn at `rate` radians a second.
        // Dec 18 (the opening): or a point (`pos` in `anchor`'s frame), or an actor (`actor`, `y` metres up it).
        cur.lookAt = {
          target: e.pos ? { point: this.at(e.anchor ?? 'player', e.pos) } : e.actor ? { actor: e.actor, y: e.y ?? 1.2 } : e.target,
          rate: e.rate ?? 2,
          pitch: e.pitch,
          seconds: e.seconds ?? 0,
          t: 0,
          fromYaw: this.player?.yaw ?? 0,
          fromPitch: this.player?.pitch ?? 0,
          tilt: e.tilt ?? 3, // how fast it follows up and down (a second)
        };
        break;
      case 'fov': {
        // Dec 18 (the opening: the monitors' crawl, Ellen's face): first person, the view narrowed (or widened) to
        // `to` degrees over seconds; put back as it ends, skipped or not.
        const cam = this.player?.camera;
        if (!cam) break;
        cur.baseFov ??= cam.fov;
        cur.fov = { from: cam.fov, to: e.to ?? cur.baseFov, t: 0, seconds: e.seconds ?? 0 };
        break;
      }
      case 'eye':
        // Dec 18 (the opening: Tom wakes in a chair): the first-person eye height, eased over seconds. The player's
        // own update eases it back to standing once the cutscene's over (skipped or not): he gets up.
        cur.eye = { from: this.player?.eyeHeight ?? 1.7, to: e.height ?? 1.7, t: 0, seconds: e.seconds ?? 0 };
        break;
      case 'shake':
        cur.shake = e.amount ?? 1;
        cur.shakeLeft = e.seconds ?? 0.5;
        break;
      // Session 17: things in the sky (story/cutsceneFlight.js).
      case 'fly':
        // Along timed keys, each in its own anchor's frame (else the actor's): a path can end on a place on the map.
        if (actor) actor.fly = { keys: (e.path ?? []).map((k) => ({ at: k.at, v: this.at(k.anchor ?? actor.anchor, k.p) })), t: 0, out: { pos: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } } };
        break;
      case 'beam':
        cur.fx ??= new SkyFx(this.scene);
        cur.fx.beam(e.from, e.to, { kind: e.kind, seconds: e.seconds, color: e.color, miss: e.miss });
        break;
      case 'trail':
        if (actor) actor.trail = e.on === false ? null : { color: e.color, size: e.size };
        break;
      case 'explode': {
        cur.fx ??= new SkyFx(this.scene);
        const at = actor ? actor.mesh.position : this.at(e.anchor ?? 'player', e.pos ?? [0, 0, 0]);
        cur.fx.blast({ x: at.x, y: at.y, z: at.z }, { size: e.size, color: e.color, over: Boolean(e.over) });
        break;
      }
      case 'gaze':
        // Dec 21: { actor, target: 'camera' | 'player' } or { actor, toward: actor id, y } or { actor, anchor, pos };
        // none of them: eyes front again. Within config.family.look's reach and turn.
        if (actor) actor.gaze = e.target || e.toward ? { at: e.target ?? null, toward: e.toward ?? null, y: e.y } : e.pos ? { point: this.at(e.anchor ?? actor.anchor, e.pos) } : null;
        break;
      case 'osd':
        // A cut to another camera: its look, name and hour.
        if (e.look !== undefined) this.setLook(e.look, e.light);
        if (e.hour !== undefined) {
          cur.hour = e.hour;
          cur.hourAt = cur.t; // Dec 22: a camera's clock runs on from the hour it's given, not from the clip's start
        }
        this.setOsd(e.osd ?? null);
        break;
      default:
        break;
    }
    // Nov 2026: its sounds go through its own bus (a skip silences them); loop: held until it ends
    // (or a stop event: { do: 'sfx', stop: name, seconds }). Timed to the picture (files): offset
    // (seconds into the file), fadeIn, until (the cutscene's time it's silent by) and fade.
    // Dec 21 (the news): a timed sound can be turned up or down as it plays: { do: 'sfx', level: name, to, seconds }.
    if (e.stop) {
      cur.loops.get(e.stop)?.stop(e.seconds ?? 0.3);
      cur.loops.delete(e.stop);
    } else if (e.level) {
      cur.loops.get(e.level)?.level?.(e.to ?? 1, e.seconds ?? 0.2);
    } else if (e.sfx && e.loop) {
      const held = this.sfx?.loop?.(e.sfx, cur.bus);
      if (held) cur.loops.set(e.sfx, held);
    } else if (e.sfx) {
      const timed = e.offset !== undefined || e.until !== undefined || e.fadeIn !== undefined;
      const timing = timed ? { offset: e.offset ?? 0, fadeIn: e.fadeIn ?? 0, stopAfter: e.until !== undefined ? e.until - e.at : null, fade: e.fade } : null;
      const played = this.sfx?.play(e.sfx, undefined, { bus: cur.bus, timing });
      if (played && timed) cur.loops.set(e.sfx, played);
    }
  }

  // Session 19 (style pass 2): the sweeps' grade eases in over the first
  // second or so and out over the last; a reveal's jolt (data "jolt") fades
  // from its first moment (config.cutscenes.treatments, the looks in
  // config.postFX.treatments). Nothing while a camera look is on.
  updateTreatment() {
    const cur = this.current;
    const tc = this.cc.treatments;
    if (!tc || !cur) return;
    const d = cur.data;
    if (d.style === 'sweep' && d.treatment !== false) {
      const e = tc.sweepEase;
      const a = Math.max(0, Math.min(1, cur.t / e, (cur.length - cur.t) / e));
      this.postFX.setTreatment('sweep', a * a * (3 - 2 * a));
    } else if (d.jolt) {
      const a = Math.max(0, 1 - cur.t / tc.jolt.seconds);
      this.postFX.setTreatment('jolt', a * a);
    }
  }

  // A camera look (config.postFX.looks) and the camera's light on the
  // actors (config.cutscenes.actorLight; light overrides it).
  setLook(look, light) {
    this.postFX.setLook(look);
    // Session 19: the on-screen display dresses for the look (a camcorder's date stamp, a trail cam's data strip).
    if (this.osdEl) this.osdEl.dataset.look = look ?? '';
    const l = this.cc.actorLight;
    const cur = this.current;
    if (!cur) return;
    cur.actorLight = light ?? l[look] ?? l.default;
    for (const a of cur.actors.values()) a.light(cur.actorLight);
  }

  // ---- the overlay --------------------------------------------------------------------------------------

  // osd: { name, time ('clock' for the game's), rec, mark } or null for none.
  setOsd(osd) {
    const cur = this.current;
    if (cur) cur.osd = osd ?? null;
    this.setTv(osd?.tv ?? null);
    this.osdEl.classList.toggle('hidden', !osd || Boolean(osd.tv));
    if (!osd) return;
    this.osdName.textContent = osd.name ?? '';
    this.osdRec.classList.toggle('hidden', !osd.rec);
    this.osdMark.textContent = osd.mark ?? '';
    this.osdMark.classList.toggle('hidden', !osd.mark);
    this.osdMark.classList.toggle('corner', Boolean(osd.markCorner)); // Dec 21 (the opening): clear of the picture
  }

  // Dec 21 (the news): a TV broadcast's graphics, or none (null). tv: { card (a full-screen title card's words), live
  // (where, after LIVE; true for none), tag and where (another tag in its place: EARLIER, and where), ots ({ title, icon: 'hazard' | 'chopper' | 'road' }: the box over his shoulder),
  // lower ({ tab, title, sub }: the caption bar), ticker ([items]: the crawl along the bottom, kept running across
  // shots while it's the same), clock (true: the time by the logo) }.
  setTv(tv) {
    if (!this.tvEl) return;
    this.tvEl.classList.toggle('hidden', !tv);
    this.el.classList.toggle('tv', Boolean(tv));
    if (!tv) return;
    const t = this.tv;
    // Dec 21 (the aliens' Western): film: a picture with nothing of the station's on it, only its own lettering
    // (ui/filmCards.js: 'title', 'end'...; '' for none) or, live: 'above', the corners of a view from the sky.
    const film = tv.film !== undefined;
    this.tvEl.classList.toggle('film', film);
    this.tvEl.dataset.film = tv.film ?? '';
    t.strip.classList.toggle('hidden', film);
    t.film.innerHTML = film ? filmCard(tv.film) : '';
    t.card.classList.toggle('hidden', !tv.card);
    t.cardTitle.textContent = tv.card ?? '';
    t.live.classList.toggle('hidden', !tv.live && !tv.tag);
    t.live.querySelector('.tv-live-tag').textContent = tv.tag ?? 'LIVE'; // tag: in place of LIVE (EARLIER: old pictures)
    t.where.textContent = typeof tv.live === 'string' ? tv.live : (tv.where ?? '');
    t.ots.classList.toggle('hidden', !tv.ots);
    t.otsTitle.textContent = tv.ots?.title ?? '';
    t.otsIcon.dataset.icon = tv.ots?.icon ?? '';
    // Dec 21 (report 2): a full-frame card with a number to call.
    t.hotline.classList.toggle('hidden', !tv.hotline);
    t.hotlineTitle.textContent = tv.hotline?.title ?? '';
    t.hotlineNumber.textContent = tv.hotline?.number ?? '';
    t.hotlineSub.textContent = tv.hotline?.sub ?? '';
    // Dec 21 (Aaron: built word by word as Dale says it): a travel board, its rows and status each shown as given.
    t.route.classList.toggle('hidden', !tv.route);
    t.routeRows.forEach((row, i) => {
      row.textContent = tv.route?.rows?.[i] ?? '';
      row.classList.toggle('hidden', !tv.route?.rows?.[i]);
    });
    t.routeStatus.textContent = tv.route?.status ?? '';
    t.routeStatus.classList.toggle('hidden', !tv.route?.status);
    t.lower.classList.toggle('hidden', !tv.lower);
    t.tab.textContent = tv.lower?.tab ?? '';
    t.tab.classList.toggle('hidden', !tv.lower?.tab);
    t.title.textContent = tv.lower?.title ?? '';
    t.sub.textContent = tv.lower?.sub ?? '';
    t.sub.classList.toggle('hidden', !tv.lower?.sub);
    t.clock.classList.toggle('hidden', !tv.clock);
    const text = tickerText(tv.ticker);
    t.ticker.parentElement.classList.toggle('hidden', !text);
    if (text !== this.tickerText) {
      this.tickerText = text;
      this.tickerX = 0;
      t.ticker.textContent = text;
    }
  }

  // Dec 21: the ticker crawls (px a second, by the screen's height so it reads the same on any size), and the clock.
  updateTv(dt) {
    const cur = this.current;
    if (!cur?.osd?.tv || !this.tickerText) return;
    const t = this.tv;
    const box = t.ticker.parentElement;
    const w = box.clientWidth || 640;
    const tw = t.ticker.scrollWidth || this.tickerText.length * 8;
    this.tickerX += dt * (this.cc.tvTickerSpeed ?? 0.11) * (this.tvEl.clientHeight || 480);
    const x = tickerAt(this.tickerX, w, tw);
    t.ticker.style.transform = `translateX(${x.toFixed(1)}px)`;
    if (cur.osd.tv.clock) t.clock.textContent = tvClock(this.clock.hourOfDay, cur.t); // the real time (a shot's hour is its light)
  }

  updateOsd() {
    const cur = this.current;
    const osd = cur.osd;
    if (!osd) return;
    if (osd.tv) return;
    const hour = cur.hour ?? this.clock.hourOfDay;
    const base = osd.time === 'clock' || !osd.time ? this.clockText(hour, cur.t - (cur.hourAt ?? 0), osd.date) : osd.time;
    const look = this.osdEl.dataset.look;
    const oc = this.cc.osd ?? {};
    let time = osd.time === 'none' ? '' : base;
    let extra = '';
    if (look === 'trailcam' && oc.trailcam) {
      // Session 19: a trail cam's data strip: the camera, the moon, the temperature, the date and time.
      const t = oc.trailcam;
      const night = hour >= 20 || hour < 6;
      const temp = Math.round(t.tempDay + (night ? t.tempNight : 0) + Math.sin(hour) * 2);
      time = `${osd.name ?? ''}   ${t.moon}  ${temp}°F   ${time}`;
    } else if (look === 'camcorder' && oc.camcorder) {
      // Session 19: a camcorder's date stamp (12-hour time over the date) and its tape counter.
      const total = Math.floor(hour * 3600 + Math.max(0, cur.t));
      const h24 = Math.floor(total / 3600) % 24;
      const h12 = h24 % 12 || 12;
      const mm = String(Math.floor(total / 60) % 60).padStart(2, '0');
      time = osd.time === 'none' ? '' : `${h24 < 12 ? 'AM' : 'PM'} ${h12}:${mm}\n${oc.camcorder.date}`;
      const c = Math.floor(oc.camcorder.counterStart + cur.t);
      extra = `${oc.camcorder.speed}  ${Math.floor(c / 3600)}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
    }
    this.osdTime.textContent = time;
    this.osdExtra.textContent = extra;
    this.osdRec.style.visibility = Math.floor(cur.t * 1.4) % 2 === 0 ? 'visible' : 'hidden';
  }

  // "OCT 14 2003  02:14:07" style, from an hour and seconds into the clip.
  // date: another than the story's (Dec 22: Earl's tape runs back months).
  clockText(hour, seconds, date = null) {
    const total = Math.floor(hour * 3600 + Math.max(0, seconds));
    const hh = String(Math.floor(total / 3600) % 24).padStart(2, '0');
    const mm = String(Math.floor(total / 60) % 60).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${date ?? this.cc.dateText}  ${hh}:${mm}:${ss}`;
  }

  // Dec 4: a 'flash' event's colour, at full at once and gone over its seconds.
  updateFlash(dt) {
    const f = this.current?.flash;
    if (!f || !this.flashEl) return;
    f.t += dt;
    const k = Math.max(0, 1 - f.t / f.seconds);
    this.flashEl.style.opacity = String(f.peak * k * k);
    if (k <= 0) this.current.flash = null;
  }

  updateFade(dt) {
    const cur = this.current;
    if (cur.fade === cur.fadeTarget) return;
    const step = cur.fadeRate * dt;
    cur.fade = cur.fade < cur.fadeTarget ? Math.min(cur.fadeTarget, cur.fade + step) : Math.max(cur.fadeTarget, cur.fade - step);
    this.fadeEl.style.opacity = String(cur.fade);
  }

  // Dec 24 (the training film): a soft-edged wipe to the next shot. The picture as it is now is drawn once more and kept
  // over the new one, then wiped off it, left to right. (In a scene's events a wipe comes before what its cut changes.)
  startWipe(seconds) {
    const screen = this.renderer?.renderer?.domElement;
    const pen = this.wipeEl?.getContext?.('2d');
    if (!screen || !pen) return;
    this.renderer.render(0);
    this.wipeEl.width = Math.min(960, screen.width);
    this.wipeEl.height = Math.round((this.wipeEl.width * screen.height) / screen.width);
    pen.drawImage(screen, 0, 0, this.wipeEl.width, this.wipeEl.height);
    this.current.wipe = { t: 0, seconds };
    this.updateWipe(0);
  }

  updateWipe(dt) {
    const w = this.current.wipe;
    if (!w) return;
    w.t += dt;
    const k = Math.min(1, w.t / w.seconds);
    const x = -14 + 128 * (0.35 * k + 0.65 * k * k * (3 - 2 * k));
    const mask = `linear-gradient(100deg, transparent ${(x - 14).toFixed(1)}%, #000 ${(x + 14).toFixed(1)}%)`;
    this.wipeEl.style.maskImage = mask;
    this.wipeEl.style.webkitMaskImage = mask;
    this.wipeEl.classList.toggle('hidden', k >= 1);
    if (k >= 1) this.current.wipe = null;
  }

  // ---- actors (placeholders) ----------------------------------------------------------------------------

  // Nov 24: an actor turned to face another (e.toward: its id) or a point in its anchor's frame (e.to).
  // Dec 18 (the opening: Ellen's chair swung round to Tom): toward 'player' faces Tom; seconds eases the turn.
  faceActor(a, e) {
    const at = e.toward === 'player' ? this.player.position : e.toward ? this.current.actors.get(e.toward)?.mesh.position : this.at(e.anchor ?? a.anchor, e.to);
    if (!at) return;
    const p = a.mesh.position;
    if (Math.hypot(at.x - p.x, at.z - p.z) <= 0.01) return;
    const want = Math.atan2(at.x - p.x, at.z - p.z);
    if (e.seconds > 0) a.turn = { from: a.mesh.rotation.y, by: angleBetween(a.mesh.rotation.y, want), t: 0, seconds: e.seconds };
    else a.mesh.rotation.y = want;
  }

  // spec: { id, kind: 'figure' | 'ring' | 'glow' | 'disc' | 'box' | 'eyes' | 'smoke',
  // look (a figure's: config.cutscenes.figures), anchor, pos, yaw (degrees,
  // from the anchor's facing), size, color, hidden }.
  makeActor(spec) {
    const model = spec.kind === 'figure' ? this.makeModel(spec) : null; // Session 13
    // Dec 1: the witch's sigil, huge, burned into the ground ('burn' reveals it from the middle out).
    const sigil = spec.kind === 'sigil' ? buildSigil(spec, this.cfg.sigils.look) : null;
    // Dec 21 (the news): Tri-State 6's studio, a whole set (render/newsStudio.js).
    const studio = spec.kind === 'studio' ? buildNewsStudio({ dim: spec.dim ?? 1, dead: spec.dead ?? [] }) : null;
    // Dec 21 (the aliens' Western): the film's whole set, played from its own clock (render/westernFilm.js; start: the
    // cutscene's time its take begins).
    // Dec 24: Captain Porchlight's show, and the training film, the same way.
    const film = FILMS[spec.kind]?.(spec, this.cfg) ?? null;
    // Dec 21 (the opening): Site GZ's compound (render/siteGZ.js), and the radio's microphone in Ellen's hand.
    const site = spec.kind === 'site' ? buildSite(this.cfg.forest, this.rng.fork('siteGZ')) : null;
    if (site && spec.open) site.getObjectByName('ringBack').visible = false; // Dec 24 (the training film): by day, and off: the forest shows through the ring
    const mic = spec.kind === 'mic' ? buildMic() : null;
    const mesh = model ? model.mesh : (site ?? mic ?? film ?? studio ?? sigil?.mesh ?? buildSkyActor(spec) ?? buildActor(spec, this.cc)); // Session 17: the plane and the craft
    const pos = this.at(spec.anchor, spec.pos ?? [0, 0, 0]);
    // Dec 21 (the news: a horde on a road far from its anchor): ground: on the ground where it stands, not the anchor's.
    if (spec.ground) pos.y = this.world.ground.heightAt(pos.x, pos.z) + (spec.pos?.[1] ?? 0);
    const anchor = this.anchor(spec.anchor);
    mesh.position.set(pos.x, pos.y, pos.z);
    mesh.rotation.y = anchor.yaw + ((spec.yaw ?? 0) * Math.PI) / 180;
    if (film) {
      // Dec 24: how high the ground is at (x, z) of its own frame, for a film out in the world (no clearing's quite flat).
      const cos = Math.cos(mesh.rotation.y);
      const sin = Math.sin(mesh.rotation.y);
      mesh.userData.groundAt = (x, z) => this.world.ground.heightAt(pos.x + x * cos + z * sin, pos.z - x * sin + z * cos) - pos.y;
    }
    mesh.visible = !spec.hidden;
    this.scene.add(mesh);
    const materials = [];
    mesh.traverse((o) => o.material && materials.push(o.material));
    return {
      spec,
      model,
      mesh,
      anchor: spec.anchor,
      pos,
      baseY: pos.y,
      scale: 1,
      baseScale: mesh.scale.x, // Session 17: a sky actor's size is its scale
      pose: 'stand',
      poseT: 0, // Nov 24: seconds in the pose (the witch's swipe and summon run on it)
      poseRate: null, // Nov 24: how fast a person goes into it (the dead rising slowly)
      smearFx: null, // Nov 24: afterimages (cutsceneSmear.js)
      poseAmount: 0,
      move: null,
      flare: null,
      portal: mesh.userData.portal ?? null, // Nov 2026: a portal's state ('portal' events)
      site: mesh.userData.site ?? null, // Dec 21: Site GZ's lights and trees ('site' events)
      sigil, // Dec 1: a sigil's reveal ('burn' events)
      burn: null,
      walk: 0,
      // The camera's light on it: lit materials glow k of their own colour,
      // plus a little grey, so a dark figure still shows as a silhouette.
      light: model
        ? model.light
        : (k) => {
            for (const m of materials) if (m.emissive) m.emissive.copy(m.color).multiplyScalar(k).addScalar(k * this.cc.actorLightGrey);
          },
      dispose: model
        ? model.dispose
        : () => {
            mesh.traverse((o) => o.geometry?.dispose());
            for (const m of materials) m.dispose();
            mesh.userData.dispose?.(); // Dec 21: a set's own textures (the news studio)
          },
    };
  }

  // ---- the real models (Session 13) -----------------------------------------------------------

  // A figure's model by its look, or null for a box stand-in: { mesh (a
  // Group the timeline places), animate(dt, actor), light(k), dispose() }.
  makeModel(spec) {
    const look = spec.look;
    if (look === 'witch') return this.witchModel(spec);
    if (look === 'zombie') return this.zombieModel(spec);
    if (this.peopleCfg.people[look]) return this.personModel(look, spec);
    return null;
  }

  // The witch: gliding (her rags streaming as she moves), or planting
  // (kneel: her contortion and its rings). Unlit: a silhouette whatever the light.
  witchModel(spec = {}) {
    const mesh = new THREE.Group();
    const r = new WitchRenderer(this.cfg.witch.look, this.rng.fork('witch').fork('witch-look')); // as the game's
    r.init(mesh);
    // Nov 24: tone lifts her black a little toward grey (the camcorder's tape: a black figure on a black night
    // isn't seen at all); her eyes still glow.
    if (spec.tone) r.material.color.lerp(new THREE.Color(this.cc.witchToneColor ?? 0x8a8a80), spec.tone);
    const w = { x: 0, y: 0, z: 0, facing: 0, state: 'roaming', tier: 'near', moved: 0, action: null, actionProgress: 0, struck: false, flinch: 0, wc: this.cfg.witch, deathTimer: 0, spot: null, plantProgress: 0, riseProgress: 1 };
    let planting = 0;
    // Dec 1: her underlight, eased (see the 'underlight' event).
    const under = { from: 0, to: 0, now: 0, t: 0, seconds: 0, color: 0x5ae860, top: 1.6 };
    return {
      mesh,
      underlight: (e) => Object.assign(under, { from: under.now, to: e.amount ?? 1, t: 0, seconds: e.seconds ?? 0, color: e.color ?? under.color, top: e.height ?? under.top }),
      animate: (dt, a) => {
        if (under.to > 0 || under.now > 0) {
          under.t += dt;
          const k = under.seconds > 0 ? Math.min(1, under.t / under.seconds) : 1;
          under.now = under.from + (under.to - under.from) * k * k * (3 - 2 * k);
          r.setUnderlight(under.color, under.now, mesh.position.y, under.top);
        }
        // Dec 22: lit by the picture's own lamps in an infrared look (the camera's; a torch out there), and no white
        // rings round her as she plants (they burn out on it).
        const lamps = this.lamps();
        const ic = this.cc.infrared;
        r.setLamp(0, lamps && { ...lamps.ir, k: ic.her * (this.current?.data.ir?.her ?? 1) });
        r.setLamp(1, lamps?.torch && { ...lamps.torch, k: ic.herTorch * lamps.torch.k, cos: Math.cos((this.cfg.flashlight.angle * Math.PI) / 180) });
        if (lamps) r.ritual.scale.setScalar(0);
        const kneel = a.pose === 'kneel' || a.pose === 'down';
        // Nov 24 (the camcorder's tape): her swipe (arms up, then slashed down, at the tape's speed) and her
        // summoning (arms flung up, head back), as the game's attack poses, timed on the pose.
        const ws = this.cc.witchSwipe ?? { up: 0.16, down: 0.14 };
        if (a.pose === 'swipe' || a.pose === 'summon') {
          w.state = 'attacking';
          w.action = a.pose;
          if (a.pose === 'swipe') {
            w.struck = a.poseT >= ws.up;
            w.actionProgress = w.struck ? Math.min(1, (a.poseT - ws.up) / ws.down) : Math.min(1, a.poseT / ws.up);
          } else {
            w.struck = false;
            w.actionProgress = Math.min(1, a.poseT / (this.cc.witchSummonSeconds ?? 1.2));
          }
          w.moved = 0;
          r.update(w, dt, null, Infinity);
          return;
        }
        w.action = null;
        w.state = kneel ? 'planting' : 'roaming';
        planting = kneel ? planting + dt : 0;
        w.plantProgress = Math.min(1, planting / this.cfg.witch.plantSeconds);
        w.moved = a.move ? this.cc.witchGlideSpeed * dt : 0;
        r.update(w, dt, null, Infinity);
      },
      light: () => {},
      dispose: () => r.dispose(),
    };
  }

  // A zombie: a sprite in the cutscenes' own zombie renderer, walking while
  // it moves, falling when it's put down; its look from its actor id.
  zombieModel(spec) {
    const mesh = new THREE.Group();
    const zc = this.cfg.zombies;
    const F = ZOMBIE_FRAMES;
    const z = { active: true, kind: 'zombie', tier: 'active', x: 0, y: 0, z: 0, sink: 0, frame: 0, facing: 0, flash: 0, lit: 0, variant: spec.variant ?? 'citizen', lookSeed: seedOf(spec.id) };
    let walked = 0;
    let down = 0;
    let lit = 0;
    return {
      mesh,
      animate: (dt, a) => {
        mesh.getWorldPosition(this.tmpV ?? (this.tmpV = new THREE.Vector3()));
        z.x = this.tmpV.x;
        z.y = this.tmpV.y;
        z.z = this.tmpV.z;
        z.facing = mesh.rotation.y;
        z.lit = lit;
        if (a.pose === 'down') {
          down += dt;
          const k = down / zc.deathSeconds;
          z.frame = k >= 1 ? F.corpse : F.dying[Math.min(F.dying.length - 1, Math.floor(k * F.dying.length))];
        } else if (a.move) {
          down = 0;
          walked += dt * this.cc.zombieWalkSpeed;
          z.frame = F.walk[Math.floor(walked * zc.walkFrameRate * F.walk.length) % F.walk.length];
        } else {
          down = 0;
          z.frame = F.walk[0];
        }
        if (mesh.visible) this.zombieList.push(z);
      },
      // The camera's lamp brightens the sprite as a station floodlight would.
      light: (k) => {
        lit = k * this.cc.zombieLampScale;
      },
      dispose: () => {},
    };
  }

  // One of the family, or a Man in Black: the figure kit's model, walking
  // while it moves, kneeling or down when put so.
  personModel(id, spec = {}) {
    const mesh = new THREE.Group();
    const r = new FamilyRenderer(this.peopleCfg, [id]);
    r.init(mesh, [{ x: 0, z: 0 }], 0, 0);
    if (spec.noose === false) r.untie(0); // Dec 23 (the camcorder's tape: nobody's hung them yet)
    const material = r.people[0].material;
    let lamp = 0;
    let time = mesh.id; // (no two flicker together)
    return {
      mesh,
      animate: (dt, a) => {
        // Nov 24: any pose the family renderer knows (log, wave, cower, dead...), at the event's rate.
        // Nov 25: a pose with its own gait (the risen dead, the Hanged's shamble and lope) keeps it while moving.
        r.setPose(0, a.move && !a.move.slide && !OWN_GAIT.has(a.pose) ? 'walk' : a.pose ?? 'stand', a.poseRate);
        // Dec 21 (the news): their head turned to a point ('gaze' events), measured from the way the actor faces.
        r.people[0].facing = mesh.rotation.y;
        r.setTalking(0, this.subtitles?.talking === id && !this.subtitles.current?.radio); // Dec 23
        const words = WORDS[this.current?.data.id]?.[id]; // Dec 26: a recorded voice, word for word
        r.setMouth(0, words ? 0.9 * mouthAt(this.current.t, words, 1) : null);
        r.update(dt, this.gazePoint(a));
        if (!spec.fire) return;
        // Dec 23 (the camcorder's tape): the campfire on them (an actor's `fire`: how strong), warm, never still.
        time += dt;
        const f = spec.fire * (0.84 + 0.16 * Math.sin(time * 11) * Math.sin(time * 7.3 + 1));
        material.emissive.setRGB(lamp + f, lamp + f * 0.52, lamp + f * 0.24);
      },
      // The camera's lamp on them: a grey glow (their colours are in the vertices).
      light: (k) => {
        lamp = k * (this.peopleCfg.albedo + this.cc.actorLightGrey);
        material.emissive.setScalar(lamp);
        // Dec 22: a trail cam's infrared lights them for real, so they're held back from burning out to white.
        material.color.setScalar(this.peopleCfg.albedo * (this.cfg.postFX.looks[this.postFX.lookName]?.ir ? this.cc.infrared.people : 1));
      },
      dispose: () => r.dispose(),
    };
  }

  // Dec 21 (the news: the anchor's glance off camera, Ellen's at Tom): where an actor's head turns ('gaze' events):
  // the cutscene's camera, Tom's eye, a point in an anchor's frame, another actor's head, or nowhere (null).
  gazePoint(a) {
    const g = a.gaze;
    if (!g) return null;
    if (g.at === 'camera') return this.camera.position;
    if (g.at === 'player') return this.player.camera?.position ?? null;
    if (g.toward) {
      const m = this.current?.actors.get(g.toward)?.mesh;
      return m ? { x: m.position.x, y: m.position.y + (g.y ?? 1.5), z: m.position.z } : null;
    }
    return g.point ?? null;
  }

  updateActors(dt) {
    this.zombieList.length = 0;
    for (const a of this.current.actors.values()) {
      const m = a.mesh;
      if (m.visible) m.userData.film?.(this.current.t - (a.spec.start ?? 0));
      if (a.portal) a.portal.update(dt);
      if (a.held) continue; // Dec 21: in somebody's hand
      if (a.site) {
        const all = [...this.current.actors.values()];
        a.site.update(dt, all.find((o) => o.portal)?.portal.state ?? null, all.filter((o) => o.model).map((o) => o.mesh));
      }
      if (a.fly) {
        // Session 17: flying (no ground under it), facing the way it's going.
        a.fly.t += dt;
        const f = flightAt(a.fly.keys, a.fly.t, a.fly.out);
        a.pos = { ...f.pos };
        m.position.set(f.pos.x, f.pos.y, f.pos.z);
        m.lookAt(f.pos.x + f.dir.x, f.pos.y + f.dir.y, f.pos.z + f.dir.z);
        if (a.spec.kind === 'ufo') m.rotation.z += Math.sin(a.fly.t * (a.trail ? 9 : 3)) * (a.trail ? 0.22 : 0.06); // it wobbles, worse once it's hit
        if (a.flare) this.flareStep(a, dt);
        continue;
      }
      if (a.move) {
        a.move.t += dt;
        const k = Math.min(1, a.move.t / a.move.seconds);
        const { from, to } = a.move;
        a.pos = { x: from.x + (to.x - from.x) * k, y: 0, z: from.z + (to.z - from.z) * k };
        const toOff = to.y - this.world.ground.heightAt(to.x, to.z);
        const off = a.move.lift ? from.y - this.world.ground.heightAt(from.x, from.z) + (toOff - (from.y - this.world.ground.heightAt(from.x, from.z))) * k * k * (3 - 2 * k) : toOff;
        a.pos.y = this.world.ground.heightAt(a.pos.x, a.pos.z) + off;
        // Face the way it's going (the models face +z, as in the game; Aaron, Session 14: the witch walked backwards).
        if (!a.move.back && !a.move.slide && Math.hypot(to.x - from.x, to.z - from.z) > 0.01) m.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
        a.walk += dt * 9;
        if (k >= 1) a.move = null;
      }
      if (a.turn) {
        // Dec 18: an eased turn (a 'face' event with seconds).
        a.turn.t = Math.min(a.turn.seconds, a.turn.t + dt);
        m.rotation.y = a.turn.from + a.turn.by * easeTurn(a.turn.t / a.turn.seconds);
        if (a.turn.t >= a.turn.seconds) a.turn = null;
      }
      if (a.burn && a.sigil) {
        a.burn.t += dt;
        const k = Math.min(1, a.burn.t / Math.max(0.01, a.burn.seconds));
        const e = k * k * (3 - 2 * k);
        a.sigil.set(a.burn.to > 0 ? a.burn.from + (a.burn.to - a.burn.from) * e : a.sigil.reveal, a.burn.fromGlow + (a.burn.glow - a.burn.fromGlow) * e);
        if (k >= 1) a.burn = null;
      }
      // Poses: kneel (planting), down (fallen), stand.
      const want = a.pose === 'kneel' ? 1 : a.pose === 'down' ? 2 : 0;
      a.poseAmount += (want - a.poseAmount) * Math.min(1, dt * 4);
      const bob = a.move ? Math.abs(Math.sin(a.walk)) * 0.06 : 0;
      m.position.set(a.pos.x, a.pos.y + bob, a.pos.z);
      a.poseT += dt;
      if (a.model) a.model.animate(dt, a);
      else if (a.spec.kind === 'figure') {
        const kneel = Math.min(1, a.poseAmount);
        const down = Math.max(0, a.poseAmount - 1);
        m.scale.y = 1 - kneel * 0.4;
        m.rotation.x = -down * (Math.PI / 2) * 0.95;
      }
      if (a.flare) this.flareStep(a, dt);
      a.smearFx?.update(dt);
    }
    this.current.fx?.update(dt, this.current.actors);
    this.zombieSprites.update(this.zombieList, this.camera.position, Infinity);
  }

  flareStep(a, dt) {
    const f = a.flare;
    f.t += dt;
    const k = Math.min(1, f.t / f.seconds);
    const s = f.hold ? 1 + f.amount * k : 1 + f.amount * Math.sin(k * Math.PI);
    a.mesh.scale.setScalar(s * a.baseScale);
    if (k >= 1 && !f.hold) {
      a.flare = null;
      a.mesh.scale.setScalar(a.baseScale);
    }
  }

  // ---- debug ---------------------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.cutscenes);
    cat.addItem('Trailer captions: on / off (for recording; off for players)', () => {
      Cutscenes.trailerCaptions = !Cutscenes.trailerCaptions;
      this.caption('TRAILER CAPTIONS ON', 'they show on the moments picked for the trailer', 2);
      if (!Cutscenes.trailerCaptions) this.captionEl.className = 'trailer-caption hidden';
      return Cutscenes.trailerCaptions ? 'Trailer captions on' : 'Trailer captions off';
    });
    for (const cs of this.list) cat.addItem(`Play: ${cs.name}${cs.placeholder ? ' (placeholder)' : ''}`, () => this.play(cs.id, { anchors: this.debugAnchors(cs) }));
  }

  // From the debug menu, a trail-cam clip plays at the last camera that saw her (else camera 1).
  debugAnchors() {
    const last = this.trailCams.lastSighting;
    if (!last) return {};
    return { trailCam: { x: last.cam.x, z: last.cam.z, yaw: last.cam.facing } };
  }

  overlayLine() {
    const c = this.current;
    return c ? `${c.id} ${c.t.toFixed(1)}/${c.length.toFixed(1)}s` : 'none';
  }

  dispose() {
    this.stop(true);
    this.zombieSprites.dispose();
    this.el.remove();
    this.captionEl?.remove();
  }
}

// Nov 16: the trailer captions (debug menu, Cutscenes > Trailer captions). Off for players.
Cutscenes.trailerCaptions = false;

// A zombie's look seed from its actor id (the same look every time it plays).
function seedOf(id) {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0;
  return h;
}

// ---- building the placeholder actors --------------------------------------------------------------------------

function box(w, h, d, x, y, z, color, emissive = false) {
  const mat = emissive ? new THREE.MeshBasicMaterial({ color, fog: false }) : new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// Dec 21 (the news): the ticker's text from its items, upper case, between the bullets broadcasters use.
export function tickerText(items) {
  return (items ?? []).map((i) => String(i).trim().toUpperCase()).filter(Boolean).join('   \u25C6   ');
}

// Where the ticker's text sits (px from the strip's left) once it has run `run` px: in from the right, round again
// once it's all gone off the left. width: the strip's; textWidth: the text's.
export function tickerAt(run, width, textWidth) {
  const lap = width + textWidth;
  return width - (Math.max(0, run) % lap);
}

// The broadcast's clock by the logo: "7:14 AM" from the hour and seconds into it.
export function tvClock(hour, seconds) {
  const total = Math.floor(hour * 3600 + Math.max(0, seconds));
  const h24 = Math.floor(total / 3600) % 24;
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(Math.floor(total / 60) % 60).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

// A disc in rings of vertices with how bright each is (userData.shade), falling to nothing at its edge and blotched.
function patchyDisc(old, r) {
  old.dispose();
  const rings = 9;
  const around = 40;
  const g = new THREE.RingGeometry(0.001, r, around, rings).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const d = Math.min(1, Math.hypot(x, z) / r);
    const blot = 0.5 + 0.5 * Math.sin(x * 23.1 + 2.1 * Math.sin(z * 17.3)) * Math.sin(z * 19.7 + 1.7 * Math.sin(x * 13.9));
    const v = Math.pow(1 - d, 1.7) * (0.3 + 0.9 * blot);
    shade.fill(v, i * 3, i * 3 + 3);
  }
  g.userData.shade = shade;
  return g;
}

export function buildActor(spec, cc) {
  const g = new THREE.Group();
  const size = spec.size ?? 1;
  switch (spec.kind) {
    case 'figure': {
      const f = cc.figures[spec.look] ?? cc.figures.camper;
      const h = f.height * size;
      const w = f.width * size;
      g.add(box(w * 0.75, h * 0.47, w * 0.5, 0, 0, 0, f.legs));
      g.add(box(w, h * 0.36, w * 0.6, 0, h * 0.47, 0, spec.color ?? f.body));
      g.add(box(w * 0.48, h * 0.17, w * 0.48, 0, h * 0.83, 0, f.head));
      // The witch: sticks and bone, a crown of branches, two pale eyes.
      if (f.antlers) {
        for (const s of [-1, 1]) {
          const stick = box(0.04, h * 0.28, 0.04, s * w * 0.18, h * 0.96, 0, f.legs);
          stick.rotation.z = -s * 0.5;
          g.add(stick);
        }
      }
      if (f.eyes) for (const s of [-1, 1]) g.add(box(0.05, 0.03, 0.02, s * w * 0.1, h * 0.9, -w * 0.25, f.eyes, true));
      break;
    }
    case 'portal': {
      // Nov 2026 (Aaron): the cold open's portal, its blue overrun by green (render/portalFx.js).
      const p = buildPortal(spec);
      g.add(p);
      g.userData.portal = p.userData.portal;
      break;
    }
    case 'ring': {
      const r = spec.size ?? 6;
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: spec.color ?? 0x9fd8ff, fog: false }));
      mesh.position.y = r + 0.5;
      g.add(mesh);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 32), new THREE.MeshBasicMaterial({ color: spec.color ?? 0x9fd8ff, fog: false, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.y = r + 0.5;
      g.add(glow);
      break;
    }
    case 'glow': {
      const r = spec.size ?? 0.5;
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: spec.color ?? 0xffffff, fog: false })));
      break;
    }
    case 'disc': {
      const r = spec.size ?? 1;
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: spec.color ?? 0xb4ff8c, fog: false, transparent: true, opacity: spec.opacity ?? 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); // Nov 24: opacity (the firelight's pool)
      mesh.position.y = 0.04;
      if (spec.soft) {
        // Dec 21: a torch's pool: bright in its middle, nothing at its edge.
        // Dec 22: patchy: broken up, as light coming up through grass (a sigil's on a trail cam), not a plate.
        if (spec.patchy) mesh.geometry = patchyDisc(mesh.geometry, r);
        const n = mesh.geometry.attributes.position.count;
        const shade = new Float32Array(n * 3);
        if (spec.patchy) shade.set(mesh.geometry.userData.shade);
        else shade.fill(1, 0, 3); // the circle's middle is its first vertex
        mesh.geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
        mesh.material.vertexColors = true;
      }
      g.add(mesh);
      break;
    }
    case 'box': {
      const [w, h, d] = spec.dims ?? [2, 2, 2];
      g.add(box(w, h, d, 0, 0, 0, spec.color ?? 0x55606a));
      break;
    }
    case 'leanto': {
      // Session 25: the survival camp's lean-to (a tarp from a ridge pole down to the ground; open toward -z).
      const [w, h, d] = spec.dims ?? [2.6, 1.45, 2];
      const tarp = new THREE.Mesh(new THREE.PlaneGeometry(w, Math.hypot(h, d)), new THREE.MeshLambertMaterial({ color: spec.color ?? 0x3a4028, side: THREE.DoubleSide }));
      tarp.rotation.x = -Math.PI / 2 + Math.atan2(h, d);
      tarp.position.set(0, h / 2, 0);
      g.add(tarp);
      for (const s of [-1, 1]) g.add(box(0.07, h, 0.07, (s * w) / 2, 0, -d / 2, 0x3a2e20));
      break;
    }
    case 'mound': {
      // Dec 1: a low hump of dirt (size: its radius), for the ground heaving; sunk to start with, raised by a move.
      const r = spec.size ?? 0.8;
      // Dec 22: lumpy, and lit like the ground round it (it was a flat black dish).
      const g0 = new THREE.SphereGeometry(r, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2);
      const p0 = g0.attributes.position;
      for (let i = 0; i < p0.count; i++) {
        const lump = 1 + 0.16 * Math.sin(p0.getX(i) * 9.1 / r + 1.3) * Math.sin(p0.getZ(i) * 7.7 / r) + 0.1 * Math.sin(p0.getX(i) * 17 / r + p0.getZ(i) * 13 / r);
        p0.setXYZ(i, p0.getX(i) * lump, p0.getY(i) * lump, p0.getZ(i) * lump);
      }
      g0.computeVertexNormals();
      const mesh = new THREE.Mesh(g0, new THREE.MeshLambertMaterial({ color: spec.color ?? 0x3a3428 }));
      mesh.scale.y = 0.32;
      g.add(mesh);
      break;
    }
    case 'eyes': {
      for (const s of [-1, 1]) g.add(box(0.09, 0.06, 0.03, s * 0.14, 0, 0, spec.color ?? 0xff2010, true));
      g.scale.setScalar(spec.size ?? 1); // Dec 1: bigger, for eye-shine far off on a trail cam
      break;
    }
    case 'smoke': {
      // M9.2: a thin wisp rising (size: its height in metres), past the fog.
      const h = spec.size ?? 20;
      const mat = new THREE.SpriteMaterial({ map: smokePuff(), color: spec.color ?? 0x9c9c98, transparent: true, opacity: spec.opacity ?? 0.5, depthWrite: false, fog: false });
      const n = 16;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const sprite = new THREE.Sprite(i === 0 ? mat : mat.clone());
        sprite.material.opacity = (spec.opacity ?? 0.5) * (1 - k * 0.85) * 0.7;
        sprite.position.set(k * k * h * 0.3 + Math.sin(k * 7) * h * 0.02, k * h, k * h * 0.05);
        const w = h * (0.12 + k * 0.4);
        sprite.scale.set(w, w, 1);
        g.add(sprite);
      }
      break;
    }
    default:
      break;
  }
  return g;
}

// Dec 1: a sigil actor: the game's glyph (render/SigilRenderer.js) on a flat plane `size` metres in radius, additive
// green, revealed from its middle out with a hot rim racing ahead of the lines. { mesh, reveal, glow, set(reveal, glow) }.
function buildSigil(spec, look) {
  const r = spec.size ?? 4;
  const map = makeGlyphTexture({ ...look, textureSize: 512, glyphRadius: look.earthRadius * 0.98 }, new Rng(spec.seed ?? 1903));
  const uniforms = { uReveal: { value: 0 }, uGlow: { value: 0 }, uRim: { value: new THREE.Color(spec.rim ?? 0xd8ffb0) } };
  const material = new THREE.MeshBasicMaterial({ map, color: spec.color ?? look.glowColor, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uReveal;\nuniform float uGlow;\nuniform vec3 uRim;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float sd = length( vMapUv - 0.5 ) * 2.0;
        float shown = 1.0 - smoothstep( uReveal - 0.04, uReveal, sd );
        float rim = ( 1.0 - smoothstep( 0.0, 0.07, abs( sd - uReveal ) ) ) * step( uReveal, 0.999 ) * step( 0.001, uReveal );
        diffuseColor.rgb = diffuseColor.rgb * shown * uGlow * 1.6 + uRim * rim * uGlow * ( 0.35 + sampledDiffuseColor.r );`,
      );
  };
  material.customProgramCacheKey = () => 'cutscene-sigil';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.06;
  const g = new THREE.Group();
  g.add(mesh);
  const sigil = {
    mesh: g,
    reveal: 0,
    glow: 0,
    set(reveal, glow) {
      sigil.reveal = reveal;
      sigil.glow = glow;
      uniforms.uReveal.value = reveal * 1.05;
      uniforms.uGlow.value = glow;
    },
  };
  return sigil;
}

// A soft puff for the smoke actor (made once).
let puffTexture = null;
function smokePuff() {
  if (puffTexture) return puffTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  puffTexture = new THREE.CanvasTexture(canvas);
  puffTexture.colorSpace = THREE.SRGBColorSpace;
  return puffTexture;
}

function turnToward(from, to, maxStep) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-maxStep, Math.min(maxStep, d));
}

// Nov 24: the eased first-person turn (lookAt `seconds`): smoothstep, and the short way round.
export function easeTurn(k) {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
}

export function angleBetween(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
