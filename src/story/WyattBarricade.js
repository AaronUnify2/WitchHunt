// The first barricade, with Wyatt (Dec 27, Aaron's pick: a first-time player never learned what scrap was for, or that
// anything could be built). Day 1: while Tom's at the campground Wyatt comes out to the torn panel with an armful of
// boards. The fence patched and the battery in, they put the first barricade up together, outside that panel: the
// boards are his, so it costs nothing. What he says as it's done is all that's said about scrap. Then he goes in to
// Junie, once Tom's back is turned. Nothing hangs on it: night comes without it if he's left standing there
// (config.firstDay.nightfall.timeout).
//
// Its flag (saved): day1Barricade.

import * as THREE from 'three';
import { zoneOf } from '../base/stationLayout.js';

const WYATT = 1;

// Can Tom see him go or come? Within `far` metres and not well behind him (pure). yaw's forward: -sin, -cos (Player).
export function inSight(player, at, far) {
  const dx = at.x - player.position.x;
  const dz = at.z - player.position.z;
  const d = Math.hypot(dx, dz) || 1;
  if (d > far) return false;
  return (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / d > -0.1 || d < 3;
}

export class WyattBarricade {
  constructor(cfg) {
    this.cfg = cfg;
    this.bc = cfg.firstDay.barricade;
    // The torn panel: the one that's down as a run starts.
    const start = cfg.station.fence.startHealth;
    this.index = Number(Object.keys(start).find((i) => start[i] <= 0) ?? -1);
  }

  // ctx: { station, player, clock, progress, dialogue, subtitles, cutscenes }.
  init(ctx) {
    Object.assign(this, ctx);
    this.reset();
  }

  reset() {
    if (this.placed) {
      this.station.placeFamily(WYATT, null); // (a run loaded with him out there)
      this.carry(false);
    }
    this.placed = null; // out by the fence (true), at home (false); null: not looked at yet
    if (this.station) this.station.freeBarricade = null;
  }

  get segment() {
    return this.station.state.segments[this.index];
  }

  // Out there with his boards: from Tom's having the campers' battery till the barricade's up.
  wanted() {
    const has = (f) => this.progress.has(f);
    return Boolean(this.segment) && this.clock.day === 1 && this.clock.phase === 'day' && !has('day1Barricade') && (has('campsiteBattery') || has('day1Home') || has('day1Battery'));
  }

  // Ready to be built: everything else he came home to do is done.
  due() {
    return this.wanted() && this.progress.has('day1Battery') && this.station.state.segments.every((s) => s.health > 0);
  }

  // Where he stands: inside the fence by the panel, a step to one side of its middle, looking out.
  spot() {
    const L = this.station.layout;
    const s = L.segments[this.index];
    const r = L.radius - this.bc.inside;
    const a = (s.a0 + s.a1) / 2 + this.bc.aside / r;
    const at = L.at(a, r);
    return { x: at.x, z: at.z, facing: a };
  }

  // Where Tom's to stand (the goal's star).
  get at() {
    const L = this.station.layout;
    const s = L.segments[this.index];
    return s ? L.at((s.a0 + s.a1) / 2, L.radius - 0.6) : null;
  }

  update(dt, playing) {
    if (!this.segment) return;
    const want = this.wanted();
    if (want && this.segment.barricade.built) {
      this.progress.setFlag('day1Barricade');
      this.station.freeBarricade = null;
      this.carry(false);
      this.dialogue.play('day1.barricade.done', {}, false);
      return;
    }
    this.station.freeBarricade = this.due() ? this.index : null;
    // (The tower's watch and the clips put him home too, a run's first tick above all: out again.)
    if (this.placed && !this.station.familyAway?.[WYATT]) this.placed = null;
    if (want !== Boolean(this.placed)) this.move(want);
    if (this.placed === null) this.placed = false;
    if (!this.placed) return;
    this.turn(dt);
    const p = this.player.position;
    const s = this.spot();
    if (playing && this.station.freeBarricade !== null && !this.dialogue.heard.has('day1.barricade.wyatt') && Math.hypot(p.x - s.x, p.z - s.z) < this.bc.near && !this.cutscenes.active && !this.subtitles?.busy) {
      this.dialogue.play('day1.barricade.wyatt', {}, false);
    }
  }

  // Out, or home again, while Tom's not looking (at once as a run's loaded, or once it's not Day 1's daylight).
  move(out) {
    const s = this.spot();
    const day = this.clock.day === 1 && this.clock.phase === 'day';
    const inside = zoneOf(this.station.layout, this.player.position.x, this.player.position.z) >= 2;
    if (this.placed !== null && day && !(inside && !out) && inSight(this.player, s, this.bc.unseen)) return;
    this.placed = out;
    this.station.placeFamily(WYATT, out ? { ...s, y: this.ground.heightAt(s.x, s.z) } : null);
    this.carry(out);
  }

  // The boards in his arms.
  carry(on) {
    const fr = this.station.renderer?.familyRenderer;
    const person = fr?.people?.[WYATT];
    if (!person) return;
    if (on && !this.boards) this.boards = buildBoards(this.bc.boards);
    if (this.boards) {
      if (on && this.boards.parent !== person.mesh) person.mesh.add(this.boards);
      this.boards.visible = on;
    }
    fr.setPose(WYATT, on ? 'carry' : (this.station.homePose?.(WYATT) ?? 'stand')); // Dec 27: home is the armchair, that afternoon
  }

  // Looking out through the fence, and round to Tom when he's near.
  turn(dt) {
    const person = this.station.renderer?.familyRenderer?.people?.[WYATT];
    if (!person) return;
    const s = this.spot();
    const p = this.player.position;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    const want = d < this.bc.near && d > 0.3 ? Math.atan2(p.x - s.x, p.z - s.z) : s.facing;
    const a = Math.atan2(Math.sin(want - person.facing), Math.cos(want - person.facing));
    const step = this.bc.turnRate * dt;
    person.facing += Math.max(-step, Math.min(step, a));
    person.mesh.rotation.y = person.facing;
  }
}

// Three planks across his arms. k: { color, dark, at: [x, y, z], length }.
export function buildBoards(k) {
  const group = new THREE.Group();
  group.name = "wyatt's boards";
  const mats = [k.color, k.dark].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  [[0, 0, 0.02, 0], [0.05, 0.036, -0.03, 1], [-0.04, 0.072, 0.03, 0]].forEach(([x, y, turn, m]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(k.length, 0.032, 0.17), mats[m]);
    mesh.position.set(x, y, 0);
    mesh.rotation.y = turn;
    mesh.castShadow = true;
    group.add(mesh);
  });
  group.position.set(...k.at);
  return group;
}
