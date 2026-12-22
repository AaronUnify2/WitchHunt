// Day 3: the Laurel Gap tunnel (Nov 25; Aaron, after a play-through: "Cut the rest and the time skip. In the morning
// Tom goes to the mountain tunnel on the road out of town to see if they can still get out. The military has caved
// the tunnel in. That tells the player the outpost has been overrun and every way in and out of the region is
// sealed. A daytime fight at the tunnel, with a monster climbing out of the rubble, takes up the day. At dusk, back at
// the compound, Tom hears the Pruitt farmhouse generator running and goes to check on Marcy").
//
//  1. The call (tunnelCall): a few seconds into the dawn after Night 2, Ellen sends Tom up the road north to see if
//     the tunnel's open (it's the only road out).
//  2. The tunnel (tunnelSeen): talkAt metres out on the road (Nov 26), Wyatt says the rock's fresh, brought down on
//     purpose, and Ellen works out what it means; within seeAt metres of the army's barrier in front of it
//     (world/roadNorth.js), the Pile's cutscene (cutting them off if they're still talking).
//  3. The Pile (ai/Pile.js; Aaron, Nov 25): the bodies of the people the army buried with the tunnel, one swirling
//     mass held together by her magic, heaves up out of the rubble. Its end: tunnelCleared. Left mid-fight (a
//     load, a death), it comes up again whole the next time he's there.
//  4. The day runs on as normal (no fade). Late in the afternoon PruittFarm.updateCall hears the Pruitts'
//     generator start up across the valley (farm.call.wyatt, then Ellen: farmCall). If the tunnel isn't done by
//     then, the day waits there for him (PruittFarm.updateClock).
//
// Dec 1 (Aaron: the witch waiting at the tunnel, raising the Pile with her magic): from the call until the cutscene she
// stands on the rubble spilling out of the arch, her back to the road, still (makeWitch: the view; config.tunnel.witch).
// Wyatt sees her (tunnel.witch.wyatt) once his piece about the rock is said. A shot at her brings the cutscene on early
// (she can't be fought here); in it she turns, burns her sigil into the road and raises the Pile, and is gone.
//
// Saved through its story flags (data/progress.json): tunnelCall, tunnelSeen, tunnelCleared. Off in Demo mode.
//
// Events: 'tunnel:call', 'tunnel:seen'.

import { DEBUG } from '../debug/DebugMenu.js';

export const TUNNEL_FLAGS = ['tunnelCall', 'tunnelSeen', 'pileSeen', 'tunnelCleared'];

export class Tunnel {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.tc = cfg.tunnel;
    this.bus = bus;
  }

  // ctx: { world, player, progress, dialogue, subtitles, cutscenes, clock, demo, pile (ai/Pile.js),
  // makeWitch? () => { place(x, y, z, facing), hide(), update(dt) }, makeGloom? () => render/gloom.js's Gloom,
  // weapons? (extraTargets) }.
  init(ctx) {
    Object.assign(this, ctx);
    // Dec 1: the waiting witch, a target only so a shot can bring the cutscene on.
    this.witchView = this.makeWitch?.() ?? null;
    this.gloom = this.makeGloom?.() ?? null; // Dec 22: the dark and the fog that come up with the Pile, and the lamp behind it
    this.witchTarget = { alive: true, targetable: false, hitRadius: 0.45, height: 2.3, headBottom: 1.95, headRadius: 0.2, facing: Math.PI, x: 0, y: 0, z: 0, noAssist: true, takeHit: () => { this.provoked = true; return false; } };
    this.weapons?.extraTargets?.push(this.witchTarget);
    this.unsub = [
      this.bus?.on?.('pile:dead', (e) => !e?.id && this.set('tunnelCleared')), // (id: the mega night's Pile, ai/SiegePile.js)
      this.bus?.on?.('player:respawned', () => this.pile?.stop?.()), // a retry: it comes up whole again
    ].filter(Boolean);
    this.reset();
  }

  reset() {
    this.callT = 0;
    this.talkPlayed = false;
    this.witchSaid = false;
    this.provoked = false;
    this.hideWitch();
    this.pile?.stop?.();
    this.gloom?.clear();
  }

  // Is the fight on (for the objective)?
  get fighting() {
    return Boolean(this.pile?.alive);
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  // The army's barrier across the road in front of the tunnel (world/roadNorth.js), or null without the road north.
  get barrier() {
    return this.world?.map?.roadNorth?.barrier ?? null;
  }

  // Is the call waiting to be made, or Tom on his way (for the objective)?
  get pending() {
    return this.has('tunnelCall') && !this.has('tunnelSeen');
  }

  update(dt, playing) {
    this.updateGloom(dt);
    if (!playing || this.demo?.active) return;
    if (!this.has('night2Done')) return;
    if (!this.has('tunnelCall')) {
      this.updateCall(dt);
      return;
    }
    if (!this.has('tunnelSeen')) {
      this.updateCheckpoint();
      this.updateWitch(dt);
      this.updateTalk();
      this.updateSee();
    }
    else if (!this.has('tunnelCleared')) this.updatePile();
  }

  // Dec 22 (his pick): from the moment it breaks the ground till it's dead. (Through its cutscene too.)
  updateGloom(dt) {
    if (!this.gloom || !this.pile) return;
    const out = this.pile.alive && (this.pile.phase !== 'intro' || this.pile.burst);
    if (!out && this.gloom.k <= 0) return;
    this.gloom.update(dt, out, this.barrier);
    this.pile.lamp = this.gloom.at;
  }

  // The Pile: up out of the rubble in front of the barrier as he comes near (again, after a load or a death).
  updatePile() {
    const pile = this.pile;
    if (!pile || pile.alive) return;
    const b = this.barrier;
    const p = this.player?.position;
    if (!b || !p || Math.hypot(p.x - b.x, p.z - b.z) > this.tc.seeAt) return;
    this.wake(b);
  }

  wake(b) {
    // South of the barrier, facing down the road at him (after its cutscene's been seen: a retry, a load).
    const at = this.pileSpot(b);
    this.pile?.start?.(at.x, at.z, 0);
  }

  // 1: a few seconds into the dawn after Night 2, once nothing else is being said.
  updateCall(dt) {
    const c = this.clock;
    if (c && c.phase !== 'dawn' && c.phase !== 'day') return;
    this.callT += dt;
    if (this.callT < this.tc.call.after || this.cutscenes?.active || this.subtitles?.busy || this.dialogue?.pending?.length) return;
    this.set('tunnelCall');
    this.dialogue?.play(this.has('news1Seen') ? 'tunnel.call.ellen.news' : 'tunnel.call.ellen'); // Dec 21: the news said the road was open
    this.bus.emit('tunnel:call');
  }

  // Has Wyatt said his piece about the tunnel (this run, or heard in a save)?
  get talked() {
    return Boolean(this.talkPlayed || this.dialogue?.heard?.has?.('tunnel.seen.wyatt'));
  }

  // 2a: on the way up (Nov 26, Aaron: it ran over the Pile's cutscene): talkAt metres out, Wyatt on the fresh rock and
  // Ellen on what it means, done before he's there.
  updateTalk() {
    const b = this.barrier;
    const p = this.player?.position;
    if (!b || !p || this.talked) return;
    if (Math.hypot(p.x - b.x, p.z - b.z) > (this.tc.talkAt ?? this.tc.seeAt)) return;
    this.talkPlayed = true;
    this.dialogue?.play('tunnel.seen.wyatt');
  }

  // Dec 1 (Aaron: clearing checkpoints; the tunnel isn't a clearing): saved like one checkpointAt metres out, facing
  // the barrier, once a visit (re-armed 30 m further out). Game writes it ('checkpoint:here').
  updateCheckpoint() {
    const b = this.barrier;
    const p = this.player?.position;
    const at = this.tc.checkpointAt;
    if (!b || !p || !at) return;
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d > at + 30) this.checkpointMade = false;
    if (this.checkpointMade || d > at || d <= this.tc.seeAt) return;
    this.checkpointMade = true;
    this.bus.emit('checkpoint:here', { label: 'the Laurel Gap tunnel', x: p.x, z: p.z, yaw: Math.atan2(-(b.x - p.x), -(b.z - p.z)) });
  }

  // Dec 1: while the tunnel's beat is on (the call made, the Pile not yet down), it keeps its own checkpoint round it:
  // no clearing's save there (the Bigfoot cave's clearing reaches over the road's end, and a save made in it after
  // the cutscene would skip the witch on a retry).
  holdsSaves(x, z) {
    const b = this.barrier;
    if (!b || !this.has('tunnelCall') || this.has('tunnelCleared')) return false;
    return Math.hypot(x - b.x, z - b.z) <= (this.tc.checkpointAt ?? 0) + 30;
  }

  // Dec 1: where she waits: on the rubble spilling out of the arch, just in front of the portal's face.
  witchSpot() {
    const b = this.barrier;
    const portal = this.world?.map?.roadNorth?.portal;
    const w = this.tc.witch ?? {};
    if (!b || !portal) return null;
    const x = b.x + (w.dx ?? 0);
    const z = portal.face + (w.outFromFace ?? 0.7);
    return { x, z, y: (this.world.ground?.heightAt?.(x, z) ?? 0) + (w.lift ?? 0.3) };
  }

  // Dec 1: the waiting witch, from the call till the cutscene (never after it's been seen).
  updateWitch(dt) {
    const at = this.has('pileSeen') ? null : this.witchSpot();
    if (!at || !this.witchView) return this.hideWitch();
    this.witchView.place(at.x, at.y, at.z, Math.PI); // her back to the road, facing the tunnel (north)
    this.witchView.update(dt);
    Object.assign(this.witchTarget, { x: at.x, y: at.y, z: at.z, targetable: true });
    // Wyatt sees her, once his piece about the rock is done.
    const p = this.player?.position;
    const lineAt = this.tc.witch?.lineAt ?? 90;
    if (!this.witchSaid && this.talked && p && Math.hypot(p.x - at.x, p.z - at.z) <= lineAt && !this.subtitles?.busy && !this.cutscenes?.active) {
      this.witchSaid = true;
      this.dialogue?.play('tunnel.witch.wyatt');
    }
  }

  hideWitch() {
    this.witchView?.hide();
    if (this.witchTarget) this.witchTarget.targetable = false;
  }

  // 2: the barrier in sight (Dec 1: or a shot at the witch waiting there).
  updateSee() {
    const b = this.barrier;
    const p = this.player?.position;
    if (!b || !p) return;
    if (Math.hypot(p.x - b.x, p.z - b.z) > this.tc.seeAt && !this.provoked) return;
    this.provoked = false;
    this.hideWitch(); // the cutscene's own witch takes over
    this.set('tunnelSeen');
    this.bus.emit('tunnel:seen', { x: b.x, z: b.z });
    // Nov 25 (Aaron): the first time, its cutscene (pile.emerge): the tunnel, the tendrils, the heave, an eye.
    const at = this.pileSpot(b);
    if (this.pile && !this.has('pileSeen') && this.cutscenes && !this.cutscenes.active) {
      // Nov 26 (Aaron: "if the cutscene has begun the dialogue is stopped"): Wyatt and Ellen cut off if they're
      // still talking (on the quad, say), so nothing runs over it.
      this.subtitles?.clear?.();
      this.pile.start(at.x, at.z, 0, { intro: true });
      // Dec 1: and where the witch waits (pile.emerge's 'witch'), the road's line if the portal's missing.
      const ws = this.witchSpot() ?? { x: at.x, z: at.z - 14.2 };
      if (this.cutscenes.play?.('pile.emerge', { anchors: { pile: { x: at.x, z: at.z, yaw: 0 }, witch: { x: ws.x, z: ws.z, yaw: 0 } }, onDone: () => this.pile.beginFight() })) {
        this.set('pileSeen');
        return;
      }
      this.pile.stop();
    }
    if (!this.talked) {
      this.talkPlayed = true;
      this.dialogue?.play('tunnel.seen.wyatt');
    }
    this.wake(b);
  }

  // Where it comes up: south of the barrier (the map's z runs south), on the road.
  pileSpot(b) {
    return { x: b.x, z: b.z + this.tc.pileOut };
  }

  dispose() {
    for (const off of this.unsub ?? []) off?.();
    this.gloom?.dispose();
    const i = this.weapons?.extraTargets?.indexOf(this.witchTarget) ?? -1;
    if (i >= 0) this.weapons.extraTargets.splice(i, 1);
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    // Nov 25: straight to the Pile, on the run there is (Start from: 'Day 3: the Pile' starts a fresh one).
    cat.addItem('Day 3: the Pile at the tunnel (fight it now)', () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle', 'wyattArmed', 'night2Done', 'tunnelCall']) this.set(f);
      const b = this.barrier;
      if (!b) return;
      this.player.teleport(b.x, b.z + 26, 0);
    });
  }

  debugLine() {
    return `tunnel ${this.has('tunnelCleared') ? 'cleared' : this.has('tunnelSeen') ? 'seen' : this.has('tunnelCall') ? 'called' : 'idle'} ${this.pile?.debugLine?.() ?? ''}`;
  }
}
