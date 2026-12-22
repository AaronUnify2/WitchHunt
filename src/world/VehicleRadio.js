// The radio on Tom's vehicles (Dec 22, Aaron: "a radio toggle on all vehicles"): the quad, the ute, the alien quad and
// the dozer. A cheap set on a strap: LB or RB while he's aboard turns it on, and off.
//  - Dec 22 (Aaron: "we'll just have the songs play as a 2-track loop ... LB radio on, LB radio off"): one station. The
//    songs play one after another, round again; between them, anything put in for it (spot1.mp3, spot2.mp3 ...: the
//    news, an advertisement). Its name's top left while he's aboard with it on (ui/StationDial.js).
//  - The songs: public/audio/music/radio1.mp3, radio2.mp3 ... (streamed, not decoded whole: they're long). With none
//    there yet it's dead air: a hiss, which does everything else the music does.
//  - A small speaker: no bottom, no top, a little hiss under it. It's on the music's volume, and down under talk.
//  - Aaron: "radio as decoy". Left on as he gets off, it plays by itself for cfg.left seconds, then its battery goes.
//    While it does, the dead within cfg.lure.radius that can't see him come and stand round it (ZombieBrain.stare).
//    It covers small noises close to it too (cfg.hush: a body falling beside it turns fewer heads).
//  - The quad rolling on after he's jumped off it (Quad.ghost) draws them the same way, music or not.
//
// Events: 'radio:on' { vehicle, song }, 'radio:off' { vehicle, flat }.

export class VehicleRadio {
  constructor(cfg, bus) {
    this.cfg = cfg.vehicleRadio;
    this.bus = bus;
    this.on = false;
    this.at = null; // the vehicle it's playing on
    this.song = 0; // which of the songs (an index)
    this.spot = -1; // which of the bits between them last played (an index), and
    this.between = false; // is it playing now
    this.leftFor = 0; // seconds it's been playing with nobody aboard
    this.players = new Map(); // song file -> its <audio> and where it's plugged in
    this.level = 0; // what it's set to now (the overlay)
  }

  // vehicles: anything with x, z and `riding` (and Quad's ghost, onRadio).
  init({ player, sfx, enemies, vehicles }) {
    Object.assign(this, { player, sfx, enemies, vehicles });
    // A small noise within its reach is partly covered.
    enemies.hush = (x, z) => (this.on && Math.hypot(x - this.at.x, z - this.at.z) <= this.cfg.hush.range ? this.cfg.hush.carries : 1);
    this.unsubscribers = [this.bus.on('player:respawned', () => this.turnOff())];
  }

  // The songs there are, in order: radio1, radio2 ...
  get songs() {
    return this.named('radio');
  }

  // What goes between them: spot1, spot2 ...
  get spots() {
    return this.named('spot');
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
    const path = this.between ? this.spots[this.spot] : this.songs[this.song];
    return path ?? null;
  }

  // That one's over: what's between them, if there is anything, then the next song.
  next() {
    if (!this.between && this.spots.length) {
      this.spot = (this.spot + 1) % this.spots.length;
      this.between = true;
      return;
    }
    this.between = false;
    this.song = (this.song + 1) % Math.max(1, this.songs.length);
  }

  // The vehicle Tom's aboard, if it's one with a radio.
  get aboard() {
    return this.vehicles.find((v) => v.riding && this.player.riding === v) ?? null;
  }

  // Each frame. playing: the world's running. quiet: a cutscene's up. talk: somebody's speaking.
  // outside: he's out in the woods with it, not in some room a long way under them.
  update(dt, controls, { playing, outside = true, quiet = false, talk = false }) {
    const v = this.aboard;
    if (playing && !quiet && v && controls?.wasPressed('radio')) this.press(v);
    if (this.on && this.at.gone) this.turnOff();
    if (this.on && playing && !quiet) {
      if (this.at.riding) this.leftFor = 0;
      else {
        this.leftFor += dt;
        if (this.leftFor >= this.cfg.left) this.turnOff(true);
      }
    }
    this.enemies.setDecoy(this.decoy());
    this.sound(playing && outside && !quiet, talk);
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
    v.onRadioOff?.();
    this.bus.emit('radio:off', { vehicle: v, flat });
  }

  // What draws the dead: it playing with nobody aboard, or the quad rolling on by itself. Never over the sight of him
  // (breakDistance: however far off he's seen, they come for him).
  decoy() {
    const L = this.cfg.lure;
    const left = this.on && !this.at.riding ? this.at : null;
    const v = left ?? this.vehicles.find((q) => q.ghost);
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
    if (!this.on) return { gain: 0, pan: 0, top: this.cfg.speaker.top };
    const S = this.cfg.speaker;
    const dip = (talk ? S.underTalk : 1) * (this.sfx.muffled ?? 1);
    if (this.at.riding) return { gain: S.aboard * dip, pan: 0, top: S.top };
    const L = this.sfx.listener ?? { x: 0, z: 0, yaw: 0 };
    const dx = this.at.x - L.x;
    const dz = this.at.z - L.z;
    const d = Math.hypot(dx, dz);
    const near = Math.max(0, 1 - d / S.range);
    const pan = d > 0.5 ? ((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d) * 0.8 : 0;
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
    const path = this.on ? this.track : null;
    N.hiss.gain.setTargetAtTime(path ? this.cfg.speaker.hiss : this.cfg.speaker.deadAir, t, 0.1);
    // One song at a time; and it stops where it is while the game's held.
    const running = live && this.on && path;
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
    box.gain.value = 5;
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
    this.set = { ctx, input, top, gain, pan, hiss, noise };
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
    if (!this.on) return `radio off (${this.songs.length} songs)`;
    return `radio ${this.track ?? 'dead air'} ${this.at.riding ? 'aboard' : `left ${Math.ceil(this.cfg.left - this.leftFor)}s`} level ${this.level.toFixed(2)}`;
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
