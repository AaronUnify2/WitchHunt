// Night 2 at the station (Round 2, Aaron's play-test of Nov 13: "you return to the compound... and
// you spend the evening there, fighting a much bigger wave of zombies... throw some of the new types
// of zombies... This also gives us a chance to use the electric fence and introduce new enemy types").
// The second night is a real, scripted defence, as Night 1 was the first small one.
//
//  1. Homeward (the hunting rifle and Wyatt's lever-action out of Earl's safe: rifleClaimed). The
//     goal is home. Dusk waits a while for Tom (the clock holds at the end of dusk, config
//     night2.holdMax); if he walks in by day, the day fades to dusk as he comes through the gate.
//  2. Prep (night2Prep), once he's inside the fence: Ellen's word on the board, Wyatt up the tower
//     with Earl's lever gun, a box of the station's rifle rounds; `prepMax` at most to put a battery in
//     the fence box and spend scrap at the ledger. Then night.
//  3. The night (night2Started), in three acts:
//      - a horde up the campground trail, and a second group from the south behind it;
//      - two mutants, one from each side, each with a few of the dead round it;
//      - the Screamer at the treeline south of the gate, calling more in every few seconds until
//        it's put down (ai/Screamers.js). Dec 22 (Aaron: "the witch should arrive in a cutscene and spawn the
//        screamer in. That way the screamer is also connected to the witch"): she walks out of the trees, burns her
//        sigil into the ground and raises it out of it (night2.witchCalls; callScreamer).
//     Dec 22 (Aaron: "I was running a bit ahead, and it felt like it took a while"): each part comes as soon as the
//     last is nearly down, or after its few seconds, whichever's first.
//     The clock holds short of dawn until it's over.
//  4. After: the camera at the Pruitts' family plot (held back while the fight was on) has caught
//     the witch burying another; the family's talk; the night fades to dawn (night2Done). At that
//     dawn Ellen sends Tom up the road north to the Laurel Gap tunnel (encounters/Tunnel.js; Nov 25).
//
// Saved through story flags (night2Prep, night2Started, night2Done). A night under way when the run
// is saved starts again from its first act. Off in Demo mode.
//
// Events: 'night2:prep', 'night2:started', 'night2:act' { index }, 'night2:done'.

import { zoneOf } from '../base/stationLayout.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { holdOn, stillUp } from '../ai/Zombie.js';

export const NIGHT2_FLAGS = ['night2Prep', 'night2Started', 'night2Done'];

// ---- the pure parts (tested) ----------------------------------------------------------------

// How many of the dead the night sends before the Screamer's calls (pure): the hordes, the mutants' escorts.
export function night2Count(n) {
  return n.horde.count + n.horde.second + n.mutants.escort * n.mutants.sides.length;
}

// Is the second group due? left: the first's still up; t: seconds since they rose.
// Is act 2 due? left: act 1's dead still up; t: seconds since act 1's second group.
export function secondDue(left, t, n) {
  return left <= n.mutants.whenLeft || t >= n.horde.secondAfter;
}

export function act2Due(left, t, n) {
  return left <= n.mutants.whenLeft || t >= n.mutants.after;
}

// Is act 3 due? mutantsLeft: how many of the two still stand; t: seconds since the second mutant.
export function act3Due(mutantsLeft, t, n) {
  return mutantsLeft === 0 || t >= n.screamer.after;
}

// Is the night over? screamerDone: it was sent and is down; left: the living near home.
export function night2Over({ screamerSent, screamerAlive, left, endLeft, t, timeout }) {
  return (screamerSent && !screamerAlive && left <= endLeft) || t >= timeout;
}

// How far it is from `from` along bearing `a` (0 = due south, + east) to the edge of a clearing it's inside (pure).
export function edgeAlong(from, a, clearing) {
  const ux = Math.sin(a);
  const uz = Math.cos(a);
  const dx = from.x - clearing.x;
  const dz = from.z - clearing.z;
  const b = dx * ux + dz * uz;
  return Math.sqrt(Math.max(0, b * b - (dx * dx + dz * dz - clearing.radius ** 2))) - b;
}

export class NightTwo {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.nc = cfg.night2;
    this.bus = bus;
  }

  // ctx: { station, enemies, world, player, clock, combat, progress, dialogue, subtitles, cutscenes, screamers,
  // sniper, trailCams, nightWatch, demo, sfx, notify, skipToPhase(name) }.
  init(ctx) {
    Object.assign(this, ctx);
    this.unsubscribers = [
      this.bus.on('fade:mid', ({ id } = {}) => this.onFadeMid(id)),
      this.bus.on('screamer:screamed', () => this.onScream()),
      this.bus.on('screamer:down', () => this.onScreamerDown()),
      // Dec 1 (Aaron: the Screamer's death as a cutscene): night2.screamerDeath calls these.
      this.bus.on('night2:transform', () => this.scene && (this.scene.transform = 0)),
      this.bus.on('night2:wyattShot', () => this.wyattShot()),
      this.bus.on('night2:raise', () => this.raiseScreamer()), // night2.witchCalls: up out of her sigil
    ];
    // The forecast shows what's coming (the forecast must match what happens).
    this.nightWatch?.scripted?.push(() => this.forecastPart());
    // The family plot's camera doesn't call while the fence is being fought over.
    if (this.trailCams) this.trailCams.holdReports = () => this.state === 'prep' || this.state === 'night' || (this.state === 'after' && this.afterT > 0);
    // The handover on the tower's platform (Station.pickInteraction asks).
    if (this.station) this.station.towerOffer = (X) => this.towerOffer(X);
    this.reset();
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  // As the flags say (a night under way starts again from prep).
  reset() {
    this.restoreOverrun();
    this.state = this.has('night2Done') ? 'done' : 'idle';
    if (!this.has('night2Done')) {
      this.progress?.setFlag('night2Started', false);
      this.progress?.setFlag('night2Prep', false);
      this.progress?.setFlag('wyattArmed', false); // (the handover's part of the night: it comes again)
    }
    this.t = 0;
    this.act = 0;
    this.actT = 0;
    this.prepT = 0;
    this.showT = 0; // seconds the prep's waited for Captain Porchlight (nc.showWaits at most)
    this.hushFor = null; // the wave the crickets have stopped for,
    this.hushT = 0; // how long ago,
    this.quietLeft = 0; // and how long they stay stopped
    this.held = 0;
    this.first = [];
    this.mutants = [];
    this.screamer = null;
    this.screamerSent = false;
    this.pinned = null; // it, while her scene's on it
    this.calling = null; // where she's raising it ({ x, z }), from the moment it's due
    this.afterT = -1;
    this.fading = null;
    this.said = new Set();
    if (this.sniper) this.sniper.force = false;
  }

  get active() {
    return this.state === 'prep' || this.state === 'night' || this.state === 'after';
  }

  // The Screamer's zombie while it's up (the goal's marker).
  get screamerAt() {
    const z = this.screamer?.z;
    return this.screamerUp ? { x: z.x, z: z.z } : null;
  }

  // Dec 22: still that one, not whoever has its place in the pool since (ai/Zombie.js stillUp).
  get screamerUp() {
    return stillUp(this.screamer);
  }

  // ---- each frame ------------------------------------------------------------------------------

  update(dt, playing) {
    if (!playing || this.demo?.active || this.state === 'done') return;
    if (this.state === 'idle') {
      if (!this.has('rifleClaimed')) return;
      this.state = 'homeward';
    }
    this.updateKillScene(dt); // Dec 1
    this.updateLight();
    if (this.state === 'homeward') this.updateHomeward(dt);
    else if (this.state === 'prep') this.updatePrep(dt);
    else if (this.state === 'night') this.updateNight(dt);
    else if (this.state === 'after') this.updateAfter(dt);
  }

  // Dec 27 (a new player was down in Earl's shelter as the light went, and nobody had said to be home by it): Ellen,
  // about an hour short of dusk on Day 2, if he's out.
  updateLight() {
    const c = this.clock;
    if (this.said.has('light') || c.day !== 2 || c.phase !== 'day' || this.has('wyattArmed')) return;
    if (c.phaseRemaining > this.nc.lightWarn || this.cutscenes?.active || this.subtitles?.busy || this.home()) return;
    this.said.add('light');
    this.dialogue?.play('day2.light.ellen');
  }

  home() {
    const p = this.player.position;
    return zoneOf(this.station.layout, p.x, p.z) >= 1;
  }

  // The clock stops `margin` seconds short of the end of `phase` (as Day 1 and Night 1 hold theirs).
  holdPhase(phase, margin) {
    const c = this.clock;
    if (c.phase !== phase) return false;
    const at = c.currentPhase.seconds - margin;
    if (c.phaseElapsed > at) {
      c.phaseElapsed = at;
      return true;
    }
    return false;
  }

  // 1: the way home. Dusk waits for him a while.
  updateHomeward(dt) {
    if (this.held < this.nc.holdMax && this.holdPhase('dusk', 2)) this.held += dt;
    if (!this.said.has('homeward') && !this.cutscenes?.active) {
      this.said.add('homeward');
      this.dialogue?.play('night2.homeward');
    }
    if (!this.home() || this.cutscenes?.active || this.fading) return;
    const ph = this.clock.phase;
    if (ph === 'day' || ph === 'dawn') {
      // In by daylight: the day goes to dusk as he comes through the gate.
      this.fading = 'dusk';
      if (!this.cutscenes?.play('fade.nightfall', { onDone: () => this.fadeDone('dusk') })) this.fadeDone('dusk');
      return;
    }
    this.startPrep();
  }

  onFadeMid() {
    if (!this.fading) return;
    this.applyFade();
  }

  applyFade() {
    const to = this.fading;
    if (!to || this.faded === to) return;
    this.faded = to;
    this.skipToPhase?.(to);
  }

  fadeDone(to) {
    if (this.fading !== to) return;
    this.applyFade();
    this.fading = null;
    this.faded = null;
    if (to === 'dusk') this.startPrep();
    if (to === 'night') this.start();
    if (to === 'dawn') this.finish();
  }

  // 2: inside the fence. A little time to get ready.
  startPrep() {
    if (this.state !== 'homeward') return;
    this.state = 'prep';
    this.prepT = 0;
    this.set('night2Prep');
    if (this.sniper) this.sniper.force = true;
    // SCAFFOLDING for the first play-tests (config night2.cantFall): the station can't be overrun tonight.
    // The numbers are untried, and an untuned set piece shouldn't end a run. The dead still break in and hurt Tom.
    if (this.nc.cantFall && this.station.overrunEnabled) {
      this.station.overrunEnabled = false;
      this.heldOut = true;
    }
    const w = this.combat?.weapons;
    if (w && this.nc.reserveRounds > 0) {
      w.addAmmo('rifle', this.nc.reserveRounds);
      this.combat.hud?.pickup?.(`+${this.nc.reserveRounds} service rifle rounds: the station's reserve`);
    }
    this.dialogue?.play('night2.prep.ellen');
    this.dialogue?.play('night2.prep.wyatt');
    this.bus.emit('night2:prep');
  }

  // Aaron (Nov 14): "a story beat when you get back to the ranger station where you hand over the rifle to
  // Wyatt. Climb up in the tower, hand over the rifle, and then nighttime begins." The dusk holds while Tom
  // gets ready (a battery, his scrap); Wyatt waits on the tower; the night falls when the lever gun's in his
  // hands (handOver, from the tower's top: Station.towerOffer). Left too long (prepMax, or prepLate if it's
  // night already), Wyatt comes for it himself and the night begins anyway.
  updatePrep(dt) {
    const n = this.nc;
    // Dec 24: Junie's called him in to Captain Porchlight (story/NewsReports.js): the dusk waits for it, up to a point.
    const show = Boolean(this.showOn?.());
    if (this.showWas && !show) this.prepT = 0; // Dec 27: seen: the rifle's what's next, and there's time to take it up
    this.showWas = show;
    if (show && (this.showT += dt) < n.showWaits) this.prepT -= dt;
    this.prepT += dt;
    this.holdPhase('dusk', 2);
    if (this.cutscenes?.active || this.fading) return;
    if (!this.said.has('ask') && this.prepT > n.askAfter && !this.subtitles?.busy) {
      this.said.add('ask');
      this.dialogue?.play('night2.prep.ask');
    }
    const late = this.clock.phase === 'night';
    if (this.prepT < (late ? n.prepLate : n.prepMax)) return;
    this.handOver(false);
  }

  // The offer on the tower's platform while he's getting ready.
  towerOffer(X) {
    if (this.state !== 'prep' || this.fading || this.has('wyattArmed')) return null;
    return { key: 'give-rifle', prompt: `Hold ${X}: hand Wyatt Earl's rifle`, seconds: this.nc.handSeconds, act: () => this.handOver(true) };
  }

  // The lever gun changes hands, and the light goes. byHand: Tom gave it to him up the tower.
  handOver(byHand) {
    if (this.state !== 'prep' || this.fading) return;
    this.set('wyattArmed');
    this.lore?.pass?.('leverRifle');
    this.combat?.sfx?.play('loaded', this.player.position);
    this.dialogue?.play(byHand ? 'night2.hand.wyatt' : 'night2.hand.late');
    this.dialogue?.play('night2.hand.ellen');
    this.bus.emit('night2:handover', { byHand });
    if (this.clock.phase === 'night') {
      this.start();
      return;
    }
    this.fading = 'night';
    if (!this.cutscenes?.play('fade.nightfall', { onDone: () => this.fadeDone('night') })) this.fadeDone('night');
  }

  // 3: the night.
  start() {
    if (this.state === 'night') return;
    this.state = 'night';
    this.t = 0;
    this.act = 0;
    this.actT = 0;
    this.set('night2Started');
    if (this.clock.phase !== 'night') this.skipToPhase?.('night');
    this.nightWatch?.closeForecast?.();
    this.bus.emit('night2:started');
  }

  // Dec 24 (Aaron's song: "When the dogs go quiet..."): a wave that's due comes n.hush.before seconds later, and till then,
  // and a little after, nothing sings (audio/Ambience.js). wave: which one. True when it's time.
  soon(wave, due, dt) {
    if (!due) return false;
    if (this.hushFor !== wave) {
      this.hushFor = wave;
      this.hushT = 0;
    }
    this.hushT += dt;
    this.quietLeft = this.nc.hush.after;
    return this.hushT >= this.nc.hush.before;
  }

  get quiet() {
    return this.state === 'night' && this.quietLeft > 0;
  }

  updateNight(dt) {
    const n = this.nc;
    const before = n.hush.before;
    this.quietLeft = Math.max(0, this.quietLeft - dt);
    this.t += dt;
    this.actT += dt;
    this.holdPhase('night', n.holdBeforeDawn);
    this.pinScreamer();
    const up = (list) => list.filter(stillUp).length;
    if (this.act === 0 && this.soon('horde', this.t >= n.horde.first - before, dt)) {
      this.act = 1;
      this.actT = 0;
      this.first.push(...this.sendGroup(this.pathAngle(), n.horde.out, n.horde.count));
      this.dialogue?.play('night2.horde.wyatt');
      this.bus.emit('night2:act', { index: 1 });
    }
    if (this.act === 1 && !this.said.has('second') && this.soon('second', secondDue(up(this.first), this.actT + before, n), dt)) {
      this.said.add('second');
      this.first.push(...this.sendGroup(0, n.horde.out, n.horde.second));
      this.secondT = 0;
    }
    if (this.act === 1 && this.said.has('second')) {
      this.secondT += dt;
      if (act2Due(up(this.first), this.secondT, n)) {
        this.act = 2;
        this.actT = 0;
        this.mutantIndex = 0;
        this.sinceMutant = 0;
        this.bus.emit('night2:act', { index: 2 });
      }
    }
    if (this.act === 2) {
      const m = n.mutants;
      const due = this.mutantIndex === 0 || this.sinceMutant >= m.gap - before || (up(this.mutants) === 0 && this.sinceMutant >= m.atOnce - before);
      this.sinceMutant += dt;
      if (this.mutantIndex < m.sides.length && this.soon(`mutant${this.mutantIndex}`, due, dt)) {
        this.sinceMutant = 0;
        const side = m.sides[this.mutantIndex];
        const a = (side * Math.PI) / 180;
        const at = this.ringPoint(a, m.out);
        const z = this.enemies.spawnZombie(at.x, at.z, { kind: 'mutant', mode: 'chase', facing: a + Math.PI, authored: 'night2' });
        if (z) {
          z.maxHealth = m.health;
          z.health = m.health;
          const p = this.player.position;
          this.enemies.brain.chase(z, p.x, p.z, 60);
          this.mutants.push(holdOn(z));
          this.combat?.sfx?.play('mutantRoar', { x: at.x, z: at.z, range: 160 }); // Dec 22: he hears which side it's on
        }
        this.sendGroup(a, m.out + 4, m.escort);
        this.dialogue?.play(this.mutantIndex === 0 ? 'night2.mutant.ellen' : 'night2.mutant.wyatt');
        this.mutantIndex++;
        if (this.mutantIndex === m.sides.length) this.lastMutantT = 0;
      }
      if (this.mutantIndex >= m.sides.length) {
        this.lastMutantT += dt;
        if (!this.cutscenes?.active && this.soon('screamer', act3Due(up(this.mutants), this.lastMutantT + before, n), dt)) this.callScreamer();
      }
    }
    const L = this.station.layout;
    const left = this.enemies.living.filter((z) => z.alive && Math.hypot(z.x - L.centre.x, z.z - L.centre.z) < n.nearHome).length;
    if (night2Over({ screamerSent: this.screamerSent, screamerAlive: this.screamerUp, left, endLeft: n.endLeft, t: this.t, timeout: n.timeout })) this.over();
  }

  // Dec 22: act 3. The witch, out of the trees across from the gate, raises the Screamer (night2.witchCalls); the
  // zombie's the real one, up out of the ground at the scene's 'night2:raise' (or as it ends, if it's skipped first).
  callScreamer() {
    this.act = 3;
    this.actT = 0;
    this.bus.emit('night2:act', { index: 3 });
    const at = this.screamerSpot();
    this.calling = at;
    const c = this.station.layout.centre;
    // (An anchor's ahead is (-sin yaw, -cos yaw): from the trees toward the station.)
    const anchors = { night2Call: { x: at.x, z: at.z, yaw: Math.atan2(at.x - c.x, at.z - c.z) } };
    const done = () => {
      this.raiseScreamer();
      this.letScreamerGo();
    };
    if (!this.cutscenes?.play?.('night2.witchCalls', { anchors, onDone: done })) done();
  }

  // On the open ground just inside home's clearing, at the trees; not where Tom's standing.
  screamerSpot() {
    const s = this.nc.screamer;
    const L = this.station.layout;
    const home = this.world?.map?.clearings?.find((c) => c.key === 'home');
    const p = this.player?.position ?? L.centre;
    let best = null;
    for (const side of [s.side, ...(s.elsewhere ?? [])]) {
      const a = (side * Math.PI) / 180;
      const out = home ? Math.max(12, edgeAlong(L.centre, a, home) - s.inside - L.radius) : s.out;
      const at = this.ringPoint(a, out);
      const d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d >= s.clearOfTom) return at;
      if (!best || d > best.d) best = { at, d };
    }
    return best.at;
  }

  // While her scene's on it, it stands where it came up, lit for the camera (the dead walk on, and Wyatt shoots).
  pinScreamer() {
    const z = this.pinned?.z;
    if (!z || !stillUp(this.pinned)) return;
    z.x = this.calling.x;
    z.z = this.calling.z;
    z.kbX = z.kbZ = 0;
    z.health = z.maxHealth;
    z.sceneLit = this.nc.screamer.lit;
  }

  letScreamerGo() {
    if (stillUp(this.pinned)) this.pinned.z.sceneLit = 0;
    this.pinned = null;
  }

  // Once: out of the ground where she called it, screaming as soon as it's up.
  raiseScreamer() {
    if (this.screamerSent || this.state !== 'night' || !this.calling) return;
    const n = this.nc;
    const c = this.station.layout.centre;
    const at = this.calling;
    this.screamerSent = true;
    // Dec 1 (Aaron: it took about 2 minutes to come in; his pick: walk in sooner): n.screamer.maxCalls screams.
    this.screamer = this.screamers?.spawn(at.x, at.z, { faceX: c.x, faceZ: c.z, authored: 'night2', maxCalls: n.screamer.maxCalls ?? null, rise: true, first: n.screamer.first }) ?? null;
    // Dec 1: the killing blow, whoever lands it, plays its death scene; Wyatt's shot does the kill.
    if (this.screamer?.z) this.screamer.z.lastStand = () => this.killScene();
    if (this.cutscenes?.active) this.pinned = this.screamer;
  }

  onScream() {
    if (this.state !== 'night' || this.said.has('scream')) return;
    this.said.add('scream');
    // (Nov 15: its toast is cut: Ellen's line and the objective say it.)
    this.dialogue?.play('night2.screamer.junie');
    this.dialogue?.play('night2.screamer.ellen');
  }

  // ---- the Screamer's death (Dec 1; Aaron: "upon the player dealing the final hit to the screamer, a cutscene ...
  // shows the kill from Wyatt's perspective and has him shoot the final shot ... the screamer beginning some sort of
  // reptilian transformation, then Wyatt shooting the final shot. Cut to the witch, watching from the trees and once
  // again flying away"; his picks: sprite effects, over his shoulder then his scope, silent) ----

  // The killing blow's landed (Zombie.lastStand): if the scene can play, it stays up on 1 health and the scene
  // plays (night2.screamerDeath); true if it took the blow.
  killScene() {
    const s = this.screamer;
    const z = s?.z;
    const t = this.sniper?.posted ? this.sniper.spot() : null;
    if (!z || !t || !this.cutscenes?.play || this.cutscenes.active || this.demo?.active) return false;
    const ground = (x, zz) => this.world?.ground?.heightAt?.(x, zz) ?? 0;
    // It staggers out of the trees onto the open ground of home's clearing (shot among the trunks, the scene's
    // cameras were in the undergrowth); the witch watches from the treeline behind it.
    const L = this.station.layout;
    const home = this.world?.map?.clearings?.find((c) => c.key === 'home');
    const R = home?.radius ?? L.radius + 20;
    const bx = z.x - L.centre.x;
    const bz = z.z - L.centre.z;
    const bd = Math.hypot(bx, bz) || 1;
    const ux = bx / bd;
    const uz = bz / bd;
    // ...but always outside the fence (home's clearing can be smaller than the fence's ring).
    const keep = Math.max(L.radius + 7, Math.min(bd, R - (this.nc.screamer.transform?.inside ?? 6)));
    z.x = L.centre.x + ux * keep;
    z.z = L.centre.z + uz * keep;
    const dx = z.x - t.x;
    const dz = z.z - t.z;
    const yaw = Math.atan2(-dx, -dz); // an anchor's ahead is (-sin yaw, -cos yaw): from the tower toward it
    // (Dec 4, Aaron's beats: no witch at the end now; straight back to Tom after the shot.)
    const anchors = {
      screamer: { x: z.x, z: z.z, yaw },
      wyatt: { x: t.x, z: t.z, yaw, dy: t.y - ground(t.x, t.z) },
    };
    this.sniper.aimAt?.(z, this.nc.screamer.transform?.wyattGlow ?? 0x161c28); // Wyatt on it, seen in the dark
    s.held = true; // no screams, no wind, no strike while the scene has it
    this.heldMode = z.mode;
    z.mode = 'held';
    this.scene = { z, transform: -1, at: { x: z.x, z: z.z }, base: { stretch: z.stretch ?? 1, stretchW: z.stretchW ?? 1 } };
    z.sceneLit = this.nc.screamer.transform?.lit ?? 0.8; // seen out there in the dark (Station.updateFloodlit)
    const played = this.cutscenes.play('night2.screamerDeath', { anchors, onDone: () => this.endKillScene() });
    if (!played) {
      this.scene = null;
      s.held = false;
      z.mode = this.heldMode ?? 'chase';
      return false;
    }
    return true;
  }

  // Each frame while the scene runs: its transformation (sprite only: Aaron's pick): it convulses, its hood
  // flares (the scream's pose held), it stretches taller and thinner, and its skin flashes as the scales come.
  updateKillScene(dt) {
    const sc = this.scene;
    if (!sc || !sc.z.alive) return;
    // Pinned where the scene's cameras are looking (it would walk back to its spot at the treeline).
    sc.z.x = sc.at.x;
    sc.z.z = sc.at.z;
    sc.z.kbX = 0;
    sc.z.kbZ = 0;
    if (sc.transform < 0) return;
    const k = this.nc.screamer.transform ?? { seconds: 3, taller: 0.38, thinner: 0.14, shudder: 0.06, flashEvery: 0.35 };
    sc.transform += dt;
    const e = Math.min(1, sc.transform / k.seconds);
    const ease = e * e * (3 - 2 * e);
    const shudder = Math.sin(sc.transform * 47) * Math.sin(sc.transform * 13) * k.shudder;
    sc.z.stretch = sc.base.stretch * (1 + k.taller * ease + shudder);
    sc.z.stretchW = sc.base.stretchW * (1 - k.thinner * ease - shudder * 0.5);
    sc.z.screamT = 0.5; // the scream's pose: the hood out, the jaw down
    // The green under it flickering up its skin (the hit flash is red: not that), faster as it changes.
    sc.flashT = (sc.flashT ?? 0) - dt;
    if (sc.flashT <= 0) sc.flashT = k.flashEvery * (1 - 0.5 * ease);
    const flick = sc.flashT / (k.flashEvery * (1 - 0.5 * ease));
    sc.z.sceneLit = (k.lit ?? 0.85) * (0.55 + 0.45 * flick);
  }

  // Wyatt's shot (the scene's 'night2:wyattShot'): the tracer and the crack from the tower, and it dies.
  wyattShot() {
    const sc = this.scene;
    const z = sc?.z;
    if (!z?.alive) return;
    const headY = (z.y ?? this.world?.ground?.heightAt?.(z.x, z.z) ?? 0) + (z.headBottom ?? 1.5) * (z.stretch ?? 1) * 1.05;
    const shot = this.sniper?.shootAt(z, headY);
    z.lastStand = null;
    z.stretch = sc.base.stretch;
    z.stretchW = sc.base.stretchW;
    const at = shot?.to ?? { x: z.x, y: headY, z: z.z };
    this.enemies.damage(z, z.health + 1e6, 'head', { stagger: 0, knockback: 0 }, at, shot?.from ?? at);
    sc.transform = -1;
    z.sceneLit = 0;
  }

  endKillScene() {
    const sc = this.scene;
    if (!sc) return;
    if (sc.z.alive) this.wyattShot(); // skipped before the shot: it still dies
    this.sniper?.aimAt?.(null, 0);
    this.scene = null;
    const s = this.screamer;
    if (s) s.held = false;
  }

  onScreamerDown() {
    if (this.state !== 'night') return;
    this.dialogue?.play('night2.screamer.down');
  }

  // The bearing of the campground trail from the fence's middle (0 = due south, + toward east).
  pathAngle() {
    const home = this.world.home;
    const c = this.station.layout.centre;
    const path = this.world.map.paths.find((p) => p.cluster && (this.world.map.clearings[p.a].key === 'campsite' || this.world.map.clearings[p.b].key === 'campsite') && (p.a === home.id || p.b === home.id));
    const q = (path?.points ?? []).find((pt) => Math.hypot(pt.x - home.x, pt.z - home.z) >= 60) ?? { x: home.x - 60, z: home.z + 20 };
    return Math.atan2(q.x - c.x, q.z - c.z);
  }

  // A point at bearing `a`, `out` metres past the fence, on the ground the dead can stand on.
  ringPoint(a, out) {
    const L = this.station.layout;
    // Never north of the fence's ends (the cliff): swing toward due south until it's clear.
    let b = Math.max(-1.9, Math.min(1.9, a));
    for (let i = 0; i < 12; i++) {
      const p = { x: L.centre.x + Math.sin(b) * (L.radius + out), z: L.centre.z + Math.cos(b) * (L.radius + out) };
      const q = this.world.ground.clamp({ ...p });
      if (Math.hypot(q.x - p.x, q.z - p.z) < 3) return q;
      b *= 0.85;
    }
    return { x: L.centre.x, z: L.centre.z + L.radius + out };
  }

  // `count` of the dead risen together at bearing `a`, marching on the fence as one.
  sendGroup(a, out, count) {
    const at = this.ringPoint(a, out);
    const list = [];
    for (let i = 0; i < count; i++) {
      this.enemies.spawnPlanned({ type: 'single', count: 1 }, at.x, at.z, { ringMin: 0, ringMax: 6, mix: this.world.variantMixAt(at.x, at.z), mode: 'march', rise: true, out: list });
    }
    for (const z of list) z.authored = 'night2';
    if (list.length) this.enemies.formMarch(list, { leader: null, radius: this.cfg.zombies.horde.radius });
    return list.map(holdOn);
  }

  restoreOverrun() {
    if (!this.heldOut) return;
    this.heldOut = false;
    if (this.station) this.station.overrunEnabled = true;
  }

  // 4: it's over. The camera's call, the talk, the fade.
  over() {
    if (this.state !== 'night') return;
    this.state = 'after';
    this.afterT = this.nc.afterDelay;
    // Dec 22: the guard on the comms room stays up till finish(): one of the last few standing in it lost the run a
    // moment after the night was won. Whatever's left inside the fence goes back into the ground; the rest are
    // strays now (dawn thins them like any).
    const L = this.station?.layout;
    for (const z of this.enemies.living) {
      if (z.authored !== 'night2') continue;
      z.authored = null;
      if (L && z.kind !== 'mutant' && Math.hypot(z.x - L.centre.x, z.z - L.centre.z) < L.radius) z.burrow?.();
    }
    // (Nov 15: 'The yard goes quiet' is cut: Wyatt's line marks the end.)
  }

  updateAfter(dt) {
    this.holdPhase('night', this.nc.holdBeforeDawn);
    if (this.cutscenes?.active || this.fading) return;
    if (this.afterT > 0) {
      this.afterT -= dt;
      if (this.afterT > 0) return;
      // The family plot's camera, held back while the fight was on; else the family's own word.
      // Aaron (Nov 14): Ellen sends Tom to dig that sigil up on his way to the fence, so it's always there: if
      // the witch didn't get to the plot tonight (a short night), it's in the ground all the same, and the
      // camera's caught her at it.
      const camera = (this.trailCams?.releaseHeld?.() ?? false) || this.ensurePlot();
      // Nov 15 (Night 2's dialogue plan, Aaron approved): Wyatt's relief first (his handover promise kept), then
      // Ellen's camera seven: the night ends on the hook.
      this.dialogue?.play('night2.after.wyatt');
      this.dialogue?.play(camera ? 'night2.after.camera' : 'night2.after.ellen');
      this.talkT = this.nc.talkMin;
      return;
    }
    this.talkT -= dt;
    if (this.talkT > 0 || this.subtitles?.busy || this.dialogue?.pending?.length) return;
    this.fading = 'dawn';
    if (!this.cutscenes?.play('fade.dawn', { onDone: () => this.fadeDone('dawn') })) this.fadeDone('dawn');
  }

  // What she buried in the Pruitts' family plot tonight: there already, or put there now. True if it's there.
  ensurePlot() {
    const plot = this.world?.map?.clearings.find((c) => c.cluster && c.key === 'familyCemetery');
    const d = this.director;
    if (!plot || !d?.plant) return false;
    const near = (s) => Math.hypot(s.x - plot.x, s.z - plot.z) < plot.radius + 6;
    let sigil = d.sigils?.list.find(near) ?? null;
    if (!sigil) {
      const x = plot.x + 2.5;
      const z = plot.z + 1.5;
      sigil = d.plant({ x, z, y: this.world.ground.heightAt(x, z), groundId: -1, clearingId: plot.id });
      if (sigil) this.bus.emit('witch:planted', { sigil, scripted: true });
    }
    if (!sigil) return false;
    sigil.known = true; // camera seven saw it go in: it's on the map
    this.set('plotCamSeen');
    return true;
  }

  finish() {
    if (this.state === 'done') return;
    this.state = 'done';
    this.restoreOverrun();
    if (this.sniper) this.sniper.force = false;
    this.set('night2Done');
    this.bus.emit('night2:done');
  }

  // Tonight on the forecast: what's gathering, before any of it has risen.
  forecastPart() {
    if (this.state === 'done' || this.state === 'idle' || this.act >= 1) return null;
    if (!this.has('rifleClaimed')) return null;
    const n = night2Count(this.nc);
    const threat = this.cfg.danger.perZombie;
    return { label: 'The dead gathering in the woods', marchers: n, arriving: 1, firstArrival: this.nc.horde.first + 30, value: n * threat };
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `Night 2: ${this.state}${this.state === 'night' ? ` act ${this.act} t${Math.round(this.t)}` : ''} (select: start it now, at home)`, () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle']) this.set(f);
      const g = this.station.layout.gate.mid;
      const c = this.station.layout.centre;
      this.player.teleport(g.x + (c.x - g.x) * 0.3, g.z + (c.z - g.z) * 0.3, 0);
      if (this.state === 'done') {
        for (const f of NIGHT2_FLAGS) this.progress?.setFlag(f, false);
        this.reset();
      }
      this.state = 'homeward';
    });
    cat.addItem('Night 2: straight to the fight (no prep)', () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle']) this.set(f);
      if (this.state !== 'prep') {
        this.state = 'homeward';
        this.startPrep();
      }
      this.start();
    });
    cat.addItem('Night 2: end it now (the fade to dawn)', () => {
      if (this.state === 'night') this.over();
    });
  }

  overlayLine() {
    return `night2 ${this.state}${this.state === 'night' ? ` act${this.act} t${Math.round(this.t)}` : ''}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.restoreOverrun();
  }
}
