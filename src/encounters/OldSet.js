// A television set out in the world with a film on it (Dec 25; docs/MEDIA_PLAN.md): Earl's, in the farmhouse
// (PruittFarm.js), and the one standing in the road (RoadSet.js). What the two share: the film's files fetched as Tom comes
// near and let go of if he goes off, its sound by how far he is, its light, and the watch button (story/WatchQueue.js:
// D-pad down, V) offered while he's stood at it.

import { filmNear } from '../render/filmFiles.js';

export class OldSet {
  // { id, words ('play the tape'), files (the film's: render/filmFiles.js), cfg: { reach, from, till, light }, sound: { name,
  // gain, hears }, screen (render/oldScreens.js's, or null), at: { x, y, z } of its light, placeLights, watch, sfx, play() }.
  constructor(opts) {
    Object.assign(this, opts);
    this.film = filmNear(this.files, this.cfg);
    this.on = false;
    this.held = null;
    if (this.at && this.placeLights) this.lamp = this.placeLights.add({ ...this.cfg.light, id: this.id, ...this.at, on: () => this.on });
  }

  // Whether its film's here to be watched. Till it is there's only snow on it, and no button (Dec 25: Aaron's on slow internet).
  get ready() {
    return Boolean(this.film.ready);
  }

  // d: metres from Tom to it. live: the film's still to be watched. free: he's on foot with the controls his. playing: the
  // world's running (its sound stops with it).
  update(dt, { d, live, free, playing }) {
    this.film.near(live ? d : Infinity);
    const s = this.screen;
    this.on = Boolean(s) && s.mode !== 'dead' && d < this.cfg.from;
    if (this.on) {
      s.update(dt);
      if (this.lamp) this.lamp.intensity = this.cfg.light.intensity * s.level;
    }
    this.hum(this.on && playing ? d : Infinity);
    const here = live && free && d < this.cfg.reach && this.film.ready;
    if (here && !this.watch?.has(this.id)) this.watch?.offer({ id: this.id, pad: `D-pad down: ${this.words}`, key: `V: ${this.words}`, first: true, play: () => this.start() });
    else if (!here) this.watch?.cancel(this.id);
  }

  start() {
    this.hum(Infinity);
    this.play();
  }

  hum(d) {
    const { name, gain, hears } = this.sound;
    if (d >= hears) {
      this.held?.stop(0.25);
      this.held = null;
      return;
    }
    if (!this.held) {
      this.held = this.sfx?.loop?.(name) ?? null;
      this.held?.level(0);
    }
    this.held?.level(gain * (1 - d / hears) ** 2, 0.2);
  }

  dispose() {
    this.hum(Infinity);
    this.watch?.cancel(this.id);
    this.film.near(Infinity);
  }
}
