// The television set in the road (Dec 25; Aaron's Unlit Room; docs/MEDIA_PLAN.md, its place his pick). On Day 3, from
// Ellen's call to the tunnel (tunnelCall), there's an old set on the centre line of the main road, a little past the turning for
// the tunnel, facing the turning: grey and flickering, some music a long way off coming out of it. It's on a little cabinet, with
// a rug and two lounge chairs drawn up to it (his: "it will read like a little lounge setup. It's less creepy, which fits the
// helpful tone of these broadcasts"). Its cord's run out along the tarmac and isn't plugged into anything. Nobody mentions it,
// and it's on no map.
//
//  - Up at it, on foot, the watch button: the view goes in through the glass (unlit.in) and it's the Unlit Room (unlit.room,
//    render/unlitFilm.js), whose last shot is Tom from behind, watching it, and for a second somebody behind him.
//  - After, he's stood on the road as he was, the set dead, nobody there (unlitSeen). Once he's gone out of sight of it, it
//    isn't there any more.
//  - Not watched, it stays till Part One's done with the road (planeSeen).
//
// Its model's made ahead of time (tools/rooms/roadset.py: the same set as is in the film), fetched when it's called for.

import { OldSet } from './OldSet.js';
import { FILES } from '../render/unlitFilm.js';
import { buildOldScreen } from '../render/oldScreens.js';
import { buildRoom, wantRoom, whenRoom } from '../render/rooms.js';
import { roadFrame } from '../world/road.js';
import { DEBUG } from '../debug/DebugMenu.js';
import cluster from '../data/openingCluster.json';

const ROOM = 'roadset';
const GLASS = { out: 0.24, up: 0.665 }; // the middle of its picture, from where it stands (the file's header has it too)

// Where it stands: { x, z, yaw } (its glass toward the turning). Pure.
export function roadSetPlace(map, past) {
  if (!map?.road) return null;
  const f = roadFrame(map.road, cluster.roadNorth.branchAlong - past);
  return { x: f.x, z: f.z, yaw: Math.atan2(f.tx, f.tz) };
}

export class RoadSet {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.rc = cfg.roadSet;
    this.bus = bus;
  }

  // ctx: { world, player, progress, cutscenes, watch, colliders, placeLights, sfx, demo, drawDistance() }.
  init(scene, ctx) {
    Object.assign(this, ctx);
    this.scene = scene;
    this.place = roadSetPlace(ctx.world.map, this.rc.past);
    this.model = null;
    this.gone = false; // he's watched it and left
    if (!this.place) return;
    this.y = ctx.world.ground.heightAt(this.place.x, this.place.z) + (this.cfg.map.road?.lift ?? 0.05);
    this.glass = { x: this.place.x + Math.sin(this.place.yaw) * GLASS.out, y: this.y + GLASS.up, z: this.place.z + Math.cos(this.place.yaw) * GLASS.out };
    this.cutscenes?.liveTargets?.set('roadSet', () => this.glass);
    const out = 0.7;
    this.set = new OldSet({
      id: 'roadSet',
      words: 'watch',
      files: FILES,
      cfg: this.rc,
      sound: { name: 'roadSet', ...this.rc.sound },
      screen: null,
      at: { x: this.glass.x + Math.sin(this.place.yaw) * out, y: this.glass.y + 0.2, z: this.glass.z + Math.cos(this.place.yaw) * out },
      placeLights: this.placeLights,
      watch: this.watch,
      sfx: this.sfx,
      play: () => this.goIn(),
    });
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  // It's in the road: called for, and not yet watched and left, or long past.
  get there() {
    return Boolean(this.place) && !this.gone && this.has('tunnelCall') && !this.has('planeSeen');
  }

  update(dt, playing) {
    if (!this.place || this.demo?.active) return;
    const p = this.player.position;
    const d = Math.hypot(p.x - this.glass.x, p.z - this.glass.z);
    const seen = this.has('unlitSeen');
    // Watched (this run or in a save): it's stood there dead till he's out of sight of it.
    if (seen && d > this.rc.gone && !this.cutscenes?.active) this.gone = true;
    if (!this.there) {
      this.takeAway();
      return;
    }
    this.build();
    if (this.model) this.model.group.visible = d < Math.max(this.rc.draw, this.drawDistance?.() ?? 0);
    if (this.set.screen) this.set.screen.set(seen ? 'dead' : this.set.ready ? 'flicker' : 'snow');
    this.set.update(dt, { d, live: !seen, free: playing && !this.player.riding, playing });
  }

  build() {
    if (this.model || this.building) return;
    this.building = true;
    whenRoom(ROOM, () => {
      this.building = false;
      if (this.model || !this.there) return;
      this.model = buildRoom(ROOM);
      const [x, y, z, w, h] = this.model.header.screen;
      const screen = buildOldScreen({ w, h, mode: 'flicker', fog: false });
      screen.mesh.position.set(x, y, z);
      Object.assign(screen.mesh.material, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); // (over its own glass: below)
      this.set.screen = screen;
      const g = this.model.group;
      g.name = 'roadSet';
      g.add(screen.mesh);
      // The road's drawn a little nearer than it is (src/render/Road.js), and would be over the rug: so's this, a little more.
      Object.assign(this.model.material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
      g.position.set(this.place.x, this.y, this.place.z);
      // Level with the road, which falls away to one side.
      const high = (a, b) => this.world.ground.heightAt(this.place.x + a * Math.cos(this.place.yaw) + b * Math.sin(this.place.yaw), this.place.z - a * Math.sin(this.place.yaw) + b * Math.cos(this.place.yaw));
      g.rotation.set(-Math.atan((high(0, 1) - high(0, -1)) / 2), this.place.yaw, Math.atan((high(1, 0) - high(-1, 0)) / 2), 'YXZ');
      this.scene.add(g);
      // The cabinet and the two chairs: he walks round them (or up between them).
      const [s, c] = [Math.sin(this.place.yaw), Math.cos(this.place.yaw)];
      this.solid = this.model.header.solid.map(([a, b, r, top]) => ({ x: this.place.x + a * c + b * s, z: this.place.z - a * s + b * c, r, top: this.y + top, what: 'roadSet' }));
      for (const one of this.solid) this.colliders?.insert(one);
    });
    wantRoom(ROOM);
  }

  takeAway() {
    if (!this.model) return;
    this.set.update(0, { d: Infinity, live: false, free: false, playing: false });
    this.set.screen?.dispose();
    this.set.screen = null;
    this.model.dispose();
    this.model = null;
    for (const one of this.solid) one.off = true;
    this.solid = [];
  }

  // In through the glass, and after it the road again, as it was.
  goIn() {
    const done = (skipped, missed) => {
      if (missed) return; // (its files never came: it's still on)
      if (!this.has('unlitSeen')) this.progress?.setFlag('unlitSeen');
      this.set.screen?.set('dead');
    };
    const room = () => this.cutscenes?.play('unlit.room', { onDone: done }) || done();
    if (!this.cutscenes?.play('unlit.in', { onDone: room })) room();
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    menu.category(DEBUG.story).addItem(() => `Day 3: the set in the road, past the tunnel turning (${this.has('unlitSeen') ? 'watched' : 'not watched'}; put back)`, () => {
      if (!this.place) return;
      this.progress.setFlag('tunnelCall');
      this.progress.setFlag('unlitSeen', false);
      this.gone = false;
      const out = 14;
      this.player.teleport(this.place.x + Math.sin(this.place.yaw) * out, this.place.z + Math.cos(this.place.yaw) * out, this.place.yaw);
    });
  }

  overlayLine() {
    return `road set ${this.has('unlitSeen') ? (this.gone ? 'gone' : 'watched') : this.there ? 'there' : 'idle'}${this.set?.film.wanted ? ' (film in)' : ''}`;
  }

  dispose() {
    this.takeAway();
    this.set?.dispose();
  }
}
