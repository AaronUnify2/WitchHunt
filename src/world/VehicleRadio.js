// The radio on Tom's vehicles (Dec 22, Aaron: "a radio toggle on all vehicles"): the ute, the alien quad and the dozer
// (Dec 24, Aaron: off the quad; Earl Pruitt's stereo brings the radio into the game). A cheap set on a strap: LB or RB
// while he's aboard turns it on, and off.
//  - Dec 22 (Aaron: "we'll just have the songs play as a 2-track loop ... LB radio on, LB radio off"): one station. The
//    songs play one after another, round again; between them, one of data/radioSpots.json (the news, an advertisement:
//    its take is spot1.mp3, spot2.mp3 ...). Its name's top left while he's aboard with it on (ui/StationDial.js).
//  - Dec 24 (Aaron: "just chuck them in as silence with subtitles"): till a spot's take is in, it's silence, read out at
//    an announcer's pace. Its words come up while he's near enough to make them out and nobody's talking to him
//    (`caption`; Subtitles.overhear), take or no take.
//  - The songs: public/audio/music/radio1.mp3, radio2.mp3 ... (streamed, not decoded whole: they're long). With none
//    there yet it's dead air: a hiss, which does everything else the music does.
//  - A small speaker: no bottom, no top, a little hiss under it. It's on the music's volume, and down under talk.
//  - Aaron: "radio as decoy". Left on as he gets off, it plays by itself for cfg.left seconds, then its battery goes.
//    While it does, the dead within cfg.lure.radius that can't see him come and stand round it (ZombieBrain.stare).
//    It covers small noises close to it too (cfg.hush: a body falling beside it turns fewer heads).
//  - The quad rolling on after he's jumped off it (Quad.ghost) draws them the same way, by its engine.
//  - Dec 24: a stereo in a house (`sets`: Earl's) plays the same station whenever it's on and no vehicle's is, over real
//    speakers (cfg.stereo): it isn't his to leave as a decoy, and nothing comes to it.
//
// Events: 'radio:on' { vehicle, song }, 'radio:off' { vehicle, flat }.

import SPOTS from '../data/radioSpots.json';

// When each of a spot's lines begins, and when it's over, in seconds. length: its take's, once that's in; till then it's at
// an announcer's pace (S: config.vehicleRadio.spots). Aaron's own times (spot.at) win.
export function spotTimes(spot, S, length = null) {
  let t = S.lead;
  const paced = spot.lines.map((line) => {
    const at = t;
    t += line.split(/\s+/).length / S.words + S.pause;
    return at;
  });
  const k = length > 0 ? length / t : 1;
  return { at: spot.at ?? paced.map((v) => v * k), end: length > 0 ? length : t };
}

export class VehicleRadio {
  constructor(cfg, bus) {
    this.cfg = cfg.vehicleRadio;
    this.bus = bus;
    this.on = false;
    this.at = null; // the vehicle it's playing on
    this.song = 0; // which of the songs (an index)
    this.spot = -1; // which of the bits between them last played (an index), and
    this.between = false; // is it playing now
    this.spotT = 0; // how far into it, while it has no take to go by
    this.caption = null; // its words, if he can make them out: { speaker, text, t, unnamed }
    this.leftFor = 0; // seconds it's been playing with nobody aboard
    this.players = new Map(); // song file -> its <audio> and where it's plugged in
    this.level = 0; // what it's set to now (the overlay)
  }

  // vehicles: anything with x, z and `riding` .
  // rolls: what else can roll on by itself (the quad). sets: { x, z, playing, indoors(x, z) } that stay where they are.
  init({ player, sfx, enemies, vehicles, rolls = [], sets = [] }) {
    Object.assign(this, { player, sfx, enemies, vehicles, rolls, sets });
    // A small noise within its reach is partly covered.
    enemies.hush = (x, z) => (this.on && Math.hypot(x - this.at.x, z - this.at.z) <= this.cfg.hush.range ? this.cfg.hush.carries : 1);
    this.unsubscribers = [this.bus.on('player:respawned', () => this.turnOff())];
  }

  // The songs there are, in order: radio1, radio2 ...
  get songs() {
    return this.named('radio');
  }

  // What goes between them, in turn: { id, name, lines, at, file (null: its take's not in) }.
  get spots() {
    const music = this.sfx?.files?.music ?? null;
    if (!this.spotList || this.spotList.of !== music) this.spotList = Object.assign(SPOTS.spots.map((s, i) => ({ ...s, file: music?.[`spot${i + 1}`]?.[0] ?? null })), { of: music });
    return this.spotList;
  }

  named(kind) {
    const music = this.sfx?.files?.music ?? {};
    const number = (n) => Number(n.slice(kind.length) || 0);
    return Object.keys(music)
      .filter((n) => n.startsWith(kind) && /^\d*$/.test(n.slice(kind.length)))
      .sort((a, b) => number(a) - number(b))
      .map((n) => music[n][0]);
  }

  // The file that's on, or null (nothing to play: dead air).
  get track() {
    const path = this.between ? this.spots[this.spot].file : this.songs[this.song];
    return path ?? null;
  }

  // That one's over: what's between them, if there is anything, then the next song.
  next() {
    if (!this.between && this.spots.length) {
      this.spot = (this.spot + 1) % this.spots.length;
      this.between = true;
      this.spotT = 0;
      return;
    }
    this.between = false;
    this.clearAir();
    this.song = (this.song + 1) % Math.max(1, this.songs.length);
  }

  // What's playing: a vehicle's, or failing that a stereo that's on.
  get source() {
    return this.on ? this.at : (this.sets.find((s) => s.playing) ?? null);
  }

  // The vehicle Tom's aboard, if it's one with a radio.
  get aboard() {
    return this.vehicles.find((v) => v.riding && this.player.riding === v) ?? null;
  }

  // Each frame. playing: the world's running. quiet: a cutscene's up. talk: somebody's speaking.
  // outside: he's out in the woods with it, not in some room a long way under them.
  update(dt, controls, { playing, outside = true, quiet = false, talk = false }) {
    const v = this.aboard;
    if (playing && !quiet && v && !v.stalled && controls?.wasPressed('radio')) this.press(v);
    if (this.on && (this.at.gone || this.at.stalled)) this.turnOff(); // (stalled, Dec 27: everything on it's dead)
    if (this.on && playing && !quiet) {
      if (this.at.riding) this.leftFor = 0;
      else {
        this.leftFor += dt;
        if (this.leftFor >= this.cfg.left) this.turnOff(true);
      }
    }
    this.enemies.setDecoy(this.decoy());
    this.sound(playing && outside && !quiet, talk);
    this.read(dt, playing && outside && !quiet);
  }

  // A spot's words, on its take's own clock (or, with none yet, ours: then it's over when they are).
  read(dt, live) {
    this.caption = null;
    if (!this.between || !live || !this.source) return;
    const near = this.heard().gain;
    const spot = this.spots[this.spot];
    const el = spot.file ? this.players.get(spot.file)?.el : null;
    if (spot.file && !el) return;
    if (!el && (this.on || near > 0)) this.spotT += dt;
    const t = el ? el.currentTime : this.spotT;
    const { at, end } = spotTimes(spot, this.cfg.spots, el?.duration);
    if (!el && t >= end) {
      this.next();
      return;
    }
    let i = -1;
    while (at[i + 1] <= t) i++;
    if (i < 0 || near < this.cfg.spots.hear) return;
    this.caption = { speaker: 'radioHost', text: spot.lines[i], t: t - at[i], unnamed: Boolean(el) }; // (silent, it has to say what it is)
  }

  // The debug menu's: the next of them, now, on whatever he can hear, or in the air round him if that's nothing.
  tryNext() {
    this.clearAir();
    if (this.heard().gain < this.cfg.spots.hear) {
      this.turnOff(); // (one he left on, far off)
      const L = this.sfx.listener;
      this.air = { get x() { return L.x; }, get z() { return L.z; }, playing: true, indoors: () => true };
      this.sets.unshift(this.air);
    }
    this.between = false;
    this.next();
    const el = this.players.get(this.track)?.el;
    if (el) el.currentTime = 0;
    return this.spots[this.spot];
  }

  clearAir() {
    if (this.air) this.sets.splice(this.sets.indexOf(this.air), 1);
    this.air = null;
  }

  // On, or off. It comes back on where it was.
  press(v) {
    if (this.on && this.at === v) {
      this.turnOff();
      return;
    }
    this.on = true;
    this.at = v;
    this.leftFor = 0;
    this.sfx.play?.('radioClick');
    this.bus.emit('radio:on', { vehicle: v, song: this.song });
  }

  // flat: by itself, its battery gone.
  turnOff(flat = false) {
    if (!this.on) return;
    const v = this.at;
    this.on = false;
    this.at = null;
    this.leftFor = 0;
    this.sfx.play?.('radioClick', flat ? { x: v.x, z: v.z } : undefined);
    this.bus.emit('radio:off', { vehicle: v, flat });
  }

  // What draws the dead: it playing with nobody aboard, or the quad rolling on by itself. Never over the sight of him
  // (breakDistance: however far off he's seen, they come for him).
  decoy() {
    const L = this.cfg.lure;
    const left = this.on && !this.at.riding ? this.at : null;
    const v = left ?? this.rolls.find((q) => q.ghost);
    if (!v) return null;
    const d = (this.drawn ??= { x: 0, z: 0, radius: 0, mill: L.ring, stand: true, breakDistance: Infinity });
    d.x = v.x;
    d.z = v.z;
    d.radius = left ? L.radius : L.rolling;
    return d;
  }

  // ---- how it sounds ---------------------------------------------------------------------------------

  // How loud it is where he is: { gain, pan, top (Hz) }.
  heard(talk = false) {
    const at = this.source;
    if (!at) return { gain: 0, pan: 0, top: this.cfg.speaker.top };
    const S = this.on ? this.cfg.speaker : this.cfg.stereo;
    const dip = (talk ? S.underTalk : 1) * (this.sfx.muffled ?? 1);
    if (at.riding) return { gain: S.aboard * dip, pan: 0, top: S.top };
    const L = this.sfx.listener ?? { x: 0, z: 0, yaw: 0 };
    const dx = at.x - L.x;
    const dz = at.z - L.z;
    const d = Math.hypot(dx, dz);
    const near = Math.max(0, 1 - d / S.range);
    const pan = d > 0.5 ? ((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d) * 0.8 : 0;
    if (!this.on) {
      const out = at.indoors(L.x, L.z) ? 1 : S.outside; // through the wall, and what gets out at the open window
      return { gain: S.level * near * near * dip * out, pan, top: (S.far + (S.top - S.far) * near) * (out < 1 ? 0.35 : 1) };
    }
    // The last few seconds of its battery: it sinks.
    const left = Math.min(1, Math.max(0, (this.cfg.left - this.leftFor) / S.sinks));
    return { gain: S.left * near * near * dip * (0.35 + 0.65 * left), pan, top: S.far + (S.top - S.far) * near };
  }

  sound(live, talk) {
    const s = this.sfx;
    const h = live && s.ready ? this.heard(talk) : { gain: 0, pan: 0, top: this.cfg.speaker.top };
    this.level = h.gain;
    if (!s.ready) return;
    if (h.gain > 0 && !this.set) this.plugIn();
    const N = this.set;
    if (!N) return;
    const t = s.ctx.currentTime;
    N.gain.gain.setTargetAtTime(h.gain, t, 0.06);
    N.pan.pan.setTargetAtTime(h.pan, t, 0.06);
    N.top.frequency.setTargetAtTime(h.top, t, 0.1);
    const S = this.on ? this.cfg.speaker : this.cfg.stereo;
    N.bottom.frequency.setTargetAtTime(S.bottom, t, 0.1);
    N.box.gain.setTargetAtTime(S.honk, t, 0.1);
    const path = this.source ? this.track : null;
    N.hiss.gain.setTargetAtTime(path || this.between ? S.hiss : S.deadAir, t, 0.1);
    // One song at a time; and it stops where it is while the game's held.
    const running = live && path && (this.on || h.gain > 0);
    if (running) this.load(path);
    for (const [p, a] of this.players) {
      const want = running && p === path;
      if (want === a.want) continue;
      a.want = want;
      if (want) a.el.play?.()?.catch?.(() => (a.want = false)); // (not till the page's been touched: tried again next frame)
      else a.el.pause?.();
    }
  }

  // The speaker, once: songs and hiss in, a small speaker's band, out on the music's volume.
  plugIn() {
    const s = this.sfx;
    const ctx = s.ctx;
    const S = this.cfg.speaker;
    const input = ctx.createGain();
    const bottom = ctx.createBiquadFilter();
    bottom.type = 'highpass';
    bottom.frequency.value = S.bottom;
    const box = ctx.createBiquadFilter(); // its plastic: a honk in the middle
    box.type = 'peaking';
    box.frequency.value = 1300;
    box.Q.value = 0.9;
    box.gain.value = S.honk;
    const top = ctx.createBiquadFilter();
    top.type = 'lowpass';
    top.frequency.value = S.top;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    input.connect(bottom).connect(box).connect(top).connect(gain).connect(pan).connect(s.mixer?.music ?? ctx.destination);
    const noise = ctx.createBufferSource();
    noise.buffer = s.noise;
    noise.loop = true;
    const hiss = ctx.createGain();
    hiss.gain.value = 0;
    noise.connect(hiss).connect(input);
    noise.start();
    this.set = { ctx, input, bottom, box, top, gain, pan, hiss, noise };
  }

  // A song's player, made the first time it's wanted.
  load(path) {
    if (this.players.has(path) || typeof Audio === 'undefined') return;
    const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    const el = new Audio(`${base}audio/${path}`);
    el.onended = () => {
      el.currentTime = 0;
      const p = this.players.get(path);
      if (p) p.want = false; // (played again from the top, if it's the only one there is)
      if (this.track === path) this.next();
    };
    el.preload = 'auto';
    this.set.ctx.createMediaElementSource(el).connect(this.set.input);
    this.players.set(path, { el, want: false });
  }

  // ---------------------------------------------------------------------------------------------------

  overlayLine() {
    if (!this.on) return `radio off (${this.songs.length} songs)${this.source ? `; the stereo's on, level ${this.level.toFixed(2)}` : ''}`;
    return `radio ${this.track ?? (this.between ? `${this.spots[this.spot].name} (no take yet)` : 'dead air')} ${this.at.riding ? 'aboard' : `left ${Math.ceil(this.cfg.left - this.leftFor)}s`} level ${this.level.toFixed(2)}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    for (const { el } of this.players.values()) el.pause?.();
    this.players.clear();
    this.set?.noise.stop?.();
    this.set?.pan.disconnect?.();
    this.set = null;
  }
}
