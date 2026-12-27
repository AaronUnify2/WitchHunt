// PLACEHOLDER SOUNDS: synthesised on the fly with Web Audio (filtered
// noise and oscillators), no files. To be upgraded in the audio pass
// (Session 20, Audio Designer), as Aaron asked. Positional sounds are
// panned left/right and fade with distance from the listener.
//
// The AudioContext can only start after a user gesture: call unlock()
// from the tap that starts the game.

import { staticCallPlan } from './staticCall.js';
import audioFileList from 'virtual:audio-files';
import { downloads } from '../core/downloads.js';
import { RANK, soundRank } from '../core/gameFiles.js';
import { groupFiles, audibleBounds, splitBySilence, slicesToTakes, steadyBounds, bakeLoop } from './audioFiles.js';
import { Mixer } from './Mixer.js';
import { distanceCutoff, loudestStart } from './mixMath.js';
import { PART_ONE_RECIPES } from './partOneRecipes.js';

const NOISE_SECONDS = 1;

// Nov 24: whether a sound has a placeholder (a recipe, a held loop or a stand-in), for tests: a cutscene's sounds
// all play something before their files arrive.
export function hasPlaceholder(name) {
  return Boolean(RECIPES[name] || HELD[name] || STAND_IN[name]);
}

export class Sfx {
  constructor(sfxConfig) {
    this.cfg = sfxConfig;
    SAMPLE_GAIN = sfxConfig.fileGain ?? {};
  }

  init() {
    this.ctx = null;
    this.listener = { x: 0, z: 0, yaw: 0 };
    // Nov 2026: real files (Suno) in public/audio, played in place of a recipe of the same name.
    this.files = groupFiles(audioFileList);
    this.buffers = new Map(); // path -> AudioBuffer (or a promise of one, loading)
    this.useFiles = true; // the debug menu flips it, to compare old and new
    // Dec 22 (the Part One audit): the settings screen's volumes (1: as they are); put to sleep (setSuspended);
    // which building a spot's in (set by Game: walls between Tom and a sound take its top end off).
    this.volumes = { effects: 1, music: 1, ambience: 1 };
    this.suspended = false;
    this.roomOf = null;
    this.lastAt = new Map(); // name -> when it last played (config.sfx.minGap)
    this.gainTo = 1; // this play()'s opts.gain, opts.rate, and its pos (out, noiseBurst, tone read them)
    this.rateTo = 1;
    this.posTo = null;
  }

  // A file in public/audio, fetched and decoded once. trim: cut Suno's silence off either end.
  // A set (name_set.mp3) comes back as its takes, an array of buffers.
  // loop: made seamless (its fades cut off, its end blended into its start: loopBuffer).
  loadFile(path, { trim = false, loop = null } = {}) {
    const set = this.files?.sets?.has(path);
    const key = set ? `${path}#set` : loop ? `${path}#loop` : trim ? `${path}#trim` : path;
    const have = this.buffers.get(key);
    if (have) return Promise.resolve(have);
    const loading = downloads.getFile(`audio/${path}`, soundRank(path))
      .then((data) => this.decoder().decodeAudioData(data))
      .then((buffer) => {
        const out = set ? this.takesOf(path, buffer) : loop ? this.loopBuffer(buffer, loop) : trim ? this.trimmed(buffer) : buffer;
        this.buffers.set(key, out);
        return out;
      })
      .catch((e) => {
        console.warn('Audio file failed:', e.message);
        this.buffers.delete(key);
        return null;
      });
    this.buffers.set(key, loading);
    return loading;
  }

  // Decoding needs a context, but not a running one: before the first tap, an offline one
  // (so the title music is ready the moment the tap comes; its buffers play on the real one).
  decoder() {
    if (this.ctx) return this.ctx;
    const Off = typeof window !== 'undefined' && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    this.offline ??= new Off(2, 1, 44100);
    return this.offline;
  }

  // A set's takes: at config.sfx.slices[path]'s timestamps, else wherever it falls quiet.
  takesOf(path, buffer) {
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
    const given = this.cfg.slices?.[path];
    const takes = given ? slicesToTakes(given, buffer.sampleRate, buffer.length) : splitBySilence(channels, buffer.sampleRate, this.cfg.split);
    const out = takes.map(({ start, end }) => {
      const b = new AudioBuffer({ numberOfChannels: channels.length, length: end - start, sampleRate: buffer.sampleRate });
      for (let c = 0; c < channels.length; c++) b.copyToChannel(channels[c].subarray(start, end), c);
      return b;
    });
    return out.length ? out : [buffer];
  }

  // A seamless loop: the steady part (Suno fades its loops in and out), its end blended into
  // its start over loop.fade seconds.
  loopBuffer(buffer, { fade = 1.5, steady = true } = {}) {
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
    const { start, end } = steady ? steadyBounds(channels, buffer.sampleRate) : { start: 0, end: buffer.length };
    const baked = channels.map((d) => bakeLoop(d.subarray(start, end), fade * buffer.sampleRate));
    const out = new AudioBuffer({ numberOfChannels: baked.length, length: baked[0].length, sampleRate: buffer.sampleRate });
    baked.forEach((d, c) => out.copyToChannel(d, c));
    return out;
  }

  // How a loop's made seamless (config.sfx.loops: a name, or { name, fade }).
  loopSpec(name) {
    for (const l of this.cfg.loops ?? []) {
      if (l === name) return { fade: this.cfg.loopFade ?? 1.5 };
      if (l?.name === name) return { fade: l.fade ?? this.cfg.loopFade ?? 1.5, steady: l.steady ?? true };
    }
    return null;
  }

  trimmed(buffer) {
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
    const { start, end } = audibleBounds(channels, buffer.sampleRate);
    if (start === 0 && end === buffer.length) return buffer;
    const out = new AudioBuffer({ numberOfChannels: buffer.numberOfChannels, length: end - start, sampleRate: buffer.sampleRate });
    for (let c = 0; c < channels.length; c++) out.copyToChannel(channels[c].subarray(start, end), c);
    return out;
  }

  // Every sound effect file, loaded as soon as the context exists (they're short). Loops
  // (config.sfx.loops) whole, untrimmed, so they still join up.
  preloadSfx() {
    for (const [name, paths] of Object.entries(this.files.sfx)) {
      const loop = this.loopSpec(name);
      for (const p of paths) this.loadFile(p, loop ? { loop } : { trim: true });
    }
  }

  // Dec 25: the files these sounds are waiting on (names), moved to the front; [] if they're in, or there are none. Only long ones
  // (`over` bytes): nothing waits for a footstep.
  waitingOn(names, over) {
    if (!this.useFiles || !this.ctx) return [];
    const out = [];
    for (const name of new Set(names)) for (const path of this.files.sfx[name] ?? []) {
      if (downloads.size(`audio/${path}`) < over) continue;
      const b = this.buffers.get(`${path}#trim`);
      if (b instanceof Promise) out.push(`audio/${path}`);
    }
    downloads.sooner(out, RANK.now);
    return out;
  }

  // A sound's file, if it has one that's loaded (a random take): or null (play the recipe).
  sampleFor(name) {
    if (!this.useFiles) return null;
    const paths = this.files.sfx[name];
    if (!paths) return null;
    const path = paths[Math.floor(Math.random() * paths.length)]; // cosmetic: not gameplay
    const b = this.buffers.get(this.files.sets?.has(path) ? `${path}#set` : this.loopSpec(name) ? `${path}#loop` : `${path}#trim`);
    if (!b || b instanceof Promise) return null;
    return Array.isArray(b) ? b[Math.floor(Math.random() * b.length)] : b; // cosmetic: a set's takes
  }

  // timing (Nov 2026, a cutscene's sounds, timed to its picture): { offset (seconds into the
  // file to start from), fadeIn, stopAfter (silent this many seconds from now), fade (the fade to it) }.
  // A timed sound plays at its own speed (no random pitch, which would shift its moments).
  // timing.rate (Dec 22): its speed, and so its pitch.
  playSample(buffer, pos, gain = 1, timing = null) {
    const ctx = this.ctx;
    const dest = this.out(pos?.x, pos?.z, gain, pos?.range);
    if (dest === this.nowhere) return null; // too far off to hear
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = (timing ? timing.rate ?? 1 : 0.96 + Math.random() * 0.08) * this.rateTo; // cosmetic: a little variety
    const env = ctx.createGain();
    src.connect(env).connect(dest);
    const t = ctx.currentTime;
    const fadeIn = timing?.fadeIn ?? 0;
    if (fadeIn > 0) {
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + fadeIn);
    }
    src.start(t, Math.min(timing?.offset ?? 0, Math.max(0, buffer.duration - 0.05)));
    if (timing?.stopAfter != null) {
      const end = t + Math.max(0.01, timing.stopAfter);
      const fade = Math.min(timing.fade ?? 0.3, end - t - fadeIn);
      env.gain.setValueAtTime(1, end - Math.max(0.005, fade));
      env.gain.linearRampToValueAtTime(0, end);
      src.stop(end + 0.02);
    }
    // Dec 21 (the news: Dale's take, turned down under the family's lines): a handle, as a loop's.
    return {
      level: (to, seconds = 0) => {
        const now = ctx.currentTime;
        env.gain.cancelScheduledValues(now);
        env.gain.setValueAtTime(env.gain.value, now);
        if (seconds <= 0) env.gain.setValueAtTime(to, now);
        else env.gain.linearRampToValueAtTime(to, now + seconds);
      },
      stop: (seconds = 0.3) => {
        const now = ctx.currentTime;
        env.gain.cancelScheduledValues(now);
        env.gain.setValueAtTime(env.gain.value, now);
        env.gain.linearRampToValueAtTime(0, now + seconds);
        try {
          src.stop(now + seconds + 0.02);
        } catch {
          // already stopped
        }
      },
    };
  }

  // Dec 22: part of a sound's file, for a sound made out of another's (a zombie's swing, from its groan): its
  // loudest `seconds`, at `rate`, faded in and out. False if there's no such file (the recipe makes its own).
  playSlice(name, pos, { seconds, rate = 1, gain = 1, fadeIn = 0.05, fade = 0.12, lead = 0 }) {
    const buffer = this.sampleFor(name);
    if (!buffer) return false;
    const at = Math.max(0, this.loudestIn(buffer, seconds * rate) - lead);
    this.playSample(buffer, pos, gain, { offset: at, fadeIn, stopAfter: seconds, fade, rate });
    return true;
  }

  // Where a buffer's loudest `seconds` start (worked out once each).
  loudestIn(buffer, seconds) {
    this.loudest ??= new WeakMap();
    let known = this.loudest.get(buffer);
    if (!known) this.loudest.set(buffer, (known = new Map()));
    const key = Math.round(seconds * 10);
    if (!known.has(key)) known.set(key, loudestStart(buffer.getChannelData(0), buffer.sampleRate, seconds));
    return known.get(key);
  }

  // A controller press doesn't let a page start audio; the next tap or key does.
  watchForGesture() {
    if (this.watching || typeof window === 'undefined') return;
    this.watching = true;
    const go = () => {
      this.watching = false;
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('keydown', go, true);
      this.unlock();
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  }

  unlock() {
    if (!this.cfg.enabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.build(new Ctx());
      this.preloadSfx();
    }
    if (this.ctx.state === 'suspended' && !this.suspended) this.ctx.resume();
  }

  // Everything that hangs off the context (apart from unlock() so a test can render the sounds on an offline one).
  build(ctx) {
    this.ctx = ctx;
    this.mixer = new Mixer(ctx, this.cfg, this.volumes);
    this.master = this.mixer.effects;
    this.ambienceBus = { node: this.mixer.ambience }; // for loop() and playAt(): the background's own volume, ducked under talk
    this.nowhere = ctx.createGain(); // connected to nothing: where a sound out of earshot goes
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * NOISE_SECONDS);
    this.noise = ctx.createBuffer(1, length, rate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1; // cosmetic: not gameplay
    // Dec 22: grit: a couple of hundred tiny clicks of all sizes, for leaves, gravel and paper (noiseBurst's grit).
    this.grit = ctx.createBuffer(1, length, rate);
    const g = this.grit.getChannelData(0);
    for (let n = 0; n < 260 * NOISE_SECONDS; n++) {
      const at = Math.floor(Math.random() * (length - 40));
      const size = Math.random() ** 2.5 * (Math.random() < 0.5 ? -1 : 1);
      for (let i = 0; i < 40; i++) g[at + i] += size * (Math.random() * 0.6 + 0.4) * Math.exp(-i / 7);
    }
  }

  // Dec 22, the settings screen: { effects, music, ambience }, each 0..1 (1: the levels as they are; one left out
  // stays as it was). Safe before there's any sound: kept until there is.
  setVolumes(volumes) {
    for (const k of Object.keys(this.volumes)) {
      if (Number.isFinite(volumes?.[k])) this.volumes[k] = Math.min(1, Math.max(0, volumes[k]));
    }
    this.mixer?.setVolumes(this.volumes);
  }

  // Dec 22: everything stops where it is (the app put away, the controller gone), and picks up from there after.
  setSuspended(on) {
    if (Boolean(on) === this.suspended) return;
    this.suspended = Boolean(on);
    if (!this.ctx) return;
    if (this.suspended) this.ctx.suspend?.();
    else {
      this.ctx.resume?.();
      // The browser may want a tap first.
      setTimeout(() => this.ctx && !this.suspended && !this.ready && this.watchForGesture(), 300);
    }
  }

  // Dec 22: a line of dialogue's showing: the music and the background dip under it. Called every frame.
  setDuck(on) {
    this.mixer?.setDuck(Boolean(on));
  }

  setListener(x, z, yaw) {
    this.listener.x = x;
    this.listener.z = z;
    this.listener.yaw = yaw;
  }

  get ready() {
    return this.ctx !== null && !this.suspended && this.ctx.state === 'running';
  }

  // Output node for a sound at world position (x, z), or the centre if no
  // position. range: metres it carries (default: play()'s pos.range, else hearingDistance).
  out(x, z, gain = 1, range = this.posTo?.range ?? this.cfg.hearingDistance) {
    const ctx = this.ctx;
    gain *= this.gainTo;
    const dest = this.outTo ?? this.master; // Nov 2026: a cutscene's own bus, while it plays one
    if (x === undefined) {
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(dest);
      return g;
    }
    const dx = x - this.listener.x;
    const dz = z - this.listener.z;
    const dist = Math.hypot(dx, dz);
    const fade = Math.max(0, 1 - dist / range);
    if (fade <= 0) return this.nowhere; // Dec 22: out of earshot: nothing's made for it
    const g = ctx.createGain();
    // Session 21: inside an interior, what's out in the world comes through muffled.
    g.gain.value = gain * fade * fade * (this.muffled ?? 1);
    const pan = ctx.createStereoPanner();
    // Listener's right = (cos yaw, -sin yaw) on the ground plane; ahead = (-sin yaw, -cos yaw).
    const cos = Math.cos(this.listener.yaw);
    const sin = Math.sin(this.listener.yaw);
    const right = dist > 0.01 ? (dx * cos - dz * sin) / dist : 0;
    const front = dist > 0.01 ? -(dx * sin + dz * cos) / dist : 1;
    pan.pan.value = right * 0.8;
    // Dec 22 (A1): far sounds sound far: their top end goes with distance, behind him, and through walls.
    const D = this.cfg.distance;
    const hz = D ? distanceCutoff(dist / range, front, this.through(x, z, dist), D) : Infinity;
    if (hz < D?.skipAbove) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = -3; // dB: flat up to the cutoff
      lp.frequency.value = hz;
      g.connect(lp).connect(pan);
    } else g.connect(pan); // close and in front: as it always was, and a node saved
    pan.connect(dest);
    return g;
  }

  // What's between Tom and a sound at (x, z): 'indoors' (he's in an interior and it's up in the world), 'walls'
  // (one of them's in a building and the other isn't), or null.
  through(x, z, dist) {
    if ((this.muffled ?? 1) < 1 && dist > this.cfg.distance.sameRoom && !this.posTo?.space) return 'indoors';
    if (this.roomOf && this.roomOf(x, z) !== this.roomOf(this.listener.x, this.listener.z)) return 'walls';
    return null;
  }

  // delay (Dec 22): seconds from now, on the sound's own clock. grit: tiny clicks in place of the steady hiss.
  noiseBurst(dest, { seconds, type = 'lowpass', freq = 1000, endFreq = freq, q = 0.7, gain = 1, attack = 0.002, delay = 0, grit = false }) {
    if (dest === this.nowhere) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = grit ? this.grit : this.noise;
    src.loop = true; // bursts longer than the buffer just wrap round
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq * this.rateTo, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * this.rateTo), t + seconds);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter).connect(env).connect(dest);
    src.start(t, Math.random() * NOISE_SECONDS);
    src.stop(t + seconds + 0.02);
  }

  // Session 33: a voice of radio static (audio/staticCall.js): its bursts, each at its delay.
  staticCall(dest, pitch, long) {
    for (const b of staticCallPlan(pitch, long)) {
      if (b.delay <= 0) this.noiseBurst(dest, b);
      else setTimeout(() => this.ready && this.noiseBurst(dest, b), b.delay);
    }
  }

  tone(dest, { seconds, wave = 'sine', freq, endFreq = freq, gain = 1, attack = 0.005, vibrato = 0, delay = 0 }) {
    if (dest === this.nowhere) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq * this.rateTo, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * this.rateTo), t + seconds);
    if (vibrato > 0) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5 + Math.random() * 3;
      depth.gain.value = vibrato;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + seconds);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(env).connect(dest);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  // name: one of the recipes below (or a file of that name). pos: { x, z } for a positional sound (and range:
  // metres it carries); none: at Tom, unpanned.
  // opts.bus: a bus from bus() to play it through (a cutscene's). opts.timing: see playSample (files only).
  // Dec 22: opts.gain: its volume (1: as made), a file's or a recipe's. opts.rate: its pitch (1: as made).
  // Anything else in opts is the recipe's own (shovelClank's surface).
  play(name, pos, opts = {}) {
    if (!this.ready || this.tooSoon(name)) return;
    this.outTo = opts.bus?.node ?? null;
    this.posTo = pos ?? null;
    this.gainTo = opts.gain ?? 1;
    this.rateTo = opts.rate ?? 1;
    try {
      // No file of its own: a stand-in's file (mutantRoar: the mutant's growls), else a recipe.
      const sample = this.sampleFor(name) ?? (STAND_IN[name] ? this.sampleFor(STAND_IN[name]) : null);
      if (sample) return this.playSample(sample, pos, SAMPLE_GAIN[name] ?? 1, opts.timing ?? null);
      const recipe = RECIPES[name] ?? RECIPES[STAND_IN[name]];
      this.gainTo *= this.cfg.recipeGain?.[name] ?? 1;
      if (recipe) recipe(this, pos, opts);
    } finally {
      this.outTo = null;
      this.posTo = null;
      this.gainTo = 1;
      this.rateTo = 1;
    }
  }

  // Dec 22: a sound a crowd makes (config.sfx.minGap: seconds between them), so ten at once are a few.
  tooSoon(name) {
    const gap = this.cfg.minGap?.[name];
    if (!gap) return false;
    const now = this.ctx.currentTime;
    if (now - (this.lastAt.get(name) ?? -Infinity) < gap) return true;
    this.lastAt.set(name, now);
    return false;
  }

  // Nov 2026: a bus (a cutscene's): everything played through it can be faded out together.
  bus() {
    if (!this.ready) return null;
    const node = this.ctx.createGain();
    node.connect(this.master);
    return {
      node,
      fade: (seconds) => {
        const t = this.ctx.currentTime;
        node.gain.cancelScheduledValues(t);
        node.gain.setValueAtTime(node.gain.value, t);
        node.gain.linearRampToValueAtTime(0, t + seconds);
        setTimeout(() => node.disconnect(), (seconds + 0.1) * 1000);
      },
    };
  }

  // Nov 2026: a file at a place, at a level (the ambience's calls). No file: nothing.
  // Dec 22: bus: as play()'s. Returns { seconds, swell } (how long it lasts, and when it's at its loudest) or null.
  playAt(name, pos, gain = 1, bus = null) {
    if (!this.ready) return null;
    const sample = this.sampleFor(name);
    if (!sample) return null;
    this.outTo = bus?.node ?? null;
    try {
      this.playSample(sample, pos, gain * (SAMPLE_GAIN[name] ?? 1));
    } finally {
      this.outTo = null;
    }
    return { seconds: sample.duration, swell: this.loudestIn(sample, 1) + 0.5 };
  }

  // Nov 2026: a held sound, looping until stopped: its file looped, or a held recipe (not with
  // onlyFile). { stop(seconds), level(to, seconds) } or null.
  loop(name, bus = null, { onlyFile = false } = {}) {
    if (!this.ready) return null;
    const dest = bus?.node ?? this.master;
    const env = this.ctx.createGain();
    env.connect(dest);
    let stopNodes;
    const sample = this.sampleFor(name);
    if (sample) {
      const src = this.ctx.createBufferSource();
      src.buffer = sample;
      src.loop = true;
      src.connect(env);
      src.start();
      stopNodes = (t) => src.stop(t);
    } else if (HELD[name] && !onlyFile) {
      stopNodes = HELD[name](this, env);
    } else {
      env.disconnect();
      return null;
    }
    return {
      level: (to, seconds = 0) => {
        const t = this.ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        if (seconds <= 0) env.gain.setValueAtTime(to, t);
        else env.gain.setTargetAtTime(to, t, seconds / 3);
      },
      stop: (seconds = 0.3) => {
        const t = this.ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(env.gain.value, t);
        env.gain.linearRampToValueAtTime(0, t + seconds);
        stopNodes(t + seconds + 0.05);
        setTimeout(() => env.disconnect(), (seconds + 0.2) * 1000);
      },
    };
  }

  // Session 15b: the quad bike's engine, a held note. on: running or not;
  // speed 0..1 (the pitch climbs with it); throttle 0..1 (a little louder on the gas).
  // voice (the experimental vehicles): 'quad' (Earl's), 'ute' (a diesel's
  // low knock, speed being its revs), 'alien' (a whining drive, a sub hum;
  // boost 0..1 opens it up into a roar).
  engine(on, speed = 0, throttle = 0, voice = 'quad', boost = 0, channel = 'engineNodes') {
    if (!this.ready) return;
    if (this.engineMuted) on = false; // Session 17 (Aaron): cut while a cutscene plays
    const ctx = this.ctx;
    // Nov 2026: a voice with recordings (ENGINE_FILES: an idle loop and a high-revs loop) plays them.
    const F = ENGINE_FILES[voice];
    const useFiles = Boolean(F && this.sampleFor(F.idle)); // the revs' loop is optional (Aaron, Nov 22: off for now)
    if (on && this[channel] && (this[channel].voice !== voice || Boolean(this[channel].files) !== useFiles)) this.engine(false, 0, 0, voice, 0, channel);
    if (on && useFiles) {
      this.fileEngine(speed, throttle, voice, F, channel);
      return;
    }
    if (!on) {
      if (this[channel]) {
        const { oscs, gain } = this[channel];
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        for (const o of oscs) o.stop(ctx.currentTime + 0.4);
        this[channel] = null;
      }
      return;
    }
    if (!this[channel]) {
      const V = ENGINE_VOICES[voice] ?? ENGINE_VOICES.quad;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = V.filter;
      filter.Q.value = V.q ?? 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      const oscs = V.waves.map((w) => {
        const o = ctx.createOscillator();
        o.type = w;
        o.connect(filter);
        o.start();
        return o;
      });
      // The diesel's knock: the level wobbled at the firing rate.
      let lfo = null;
      let trem = null;
      if (V.knock) {
        trem = ctx.createGain();
        trem.gain.value = 1;
        lfo = ctx.createOscillator();
        lfo.type = 'square';
        const depth = ctx.createGain();
        depth.gain.value = V.knock;
        lfo.connect(depth).connect(trem.gain);
        lfo.start();
        oscs.push(lfo);
        filter.connect(trem).connect(gain);
      } else {
        filter.connect(gain);
      }
      gain.connect(this.master);
      this[channel] = { voice, oscs, filter, gain, lfo };
    }
    const n = this[channel];
    const V = ENGINE_VOICES[voice] ?? ENGINE_VOICES.quad;
    const t = ctx.currentTime;
    const f = V.base + speed * V.range + throttle * V.gas + boost * (V.boost ?? 0);
    n.oscs.forEach((o, i) => {
      if (o === n.lfo) return;
      o.frequency.setTargetAtTime(f * V.ratios[i], t, 0.12);
    });
    if (n.lfo) n.lfo.frequency.setTargetAtTime(f * 0.5, t, 0.1);
    n.filter.frequency.setTargetAtTime(V.filter + speed * V.open + throttle * 200 + boost * (V.boostOpen ?? 1800), t, 0.15);
    n.gain.gain.setTargetAtTime((V.level + throttle * 0.05 + speed * 0.04 + boost * 0.06) * 0.8 * this.engineOff(channel), t, 0.1); // Session 16 (Aaron): 20% quieter
  }

  // Nov 2026: an engine from two recorded loops, both always running: idle and high revs,
  // crossfaded by how hard it's going (equal power) and both pitched up with it.
  fileEngine(speed, throttle, voice, F, channel) {
    const ctx = this.ctx;
    if (!this[channel]) {
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      gain.connect(this.master);
      const make = (name) => {
        const src = ctx.createBufferSource();
        src.buffer = this.sampleFor(name);
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(g).connect(gain);
        src.start(ctx.currentTime, Math.random() * src.buffer.duration); // cosmetic: not gameplay
        return { src, g };
      };
      const idle = make(F.idle);
      const rev = this.sampleFor(F.rev) ? make(F.rev) : null;
      this[channel] = { voice, files: true, idle, rev, gain, oscs: rev ? [idle.src, rev.src] : [idle.src] };
    }
    const n = this[channel];
    const t = ctx.currentTime;
    const rpm = Math.min(1, speed * F.speedRpm + throttle * F.throttleRpm);
    if (n.rev) {
      n.idle.g.gain.setTargetAtTime(Math.cos((rpm * Math.PI) / 2) * F.idleLevel, t, 0.12);
      n.rev.g.gain.setTargetAtTime(Math.sin((rpm * Math.PI) / 2) * F.revLevel, t, 0.12);
      n.idle.src.playbackRate.setTargetAtTime(F.idlePitch[0] + rpm * (F.idlePitch[1] - F.idlePitch[0]), t, 0.15);
      n.rev.src.playbackRate.setTargetAtTime(F.revPitch[0] + rpm * (F.revPitch[1] - F.revPitch[0]), t, 0.15);
    } else {
      // The idle alone, pitched up across the whole range (and a little louder) as it goes.
      const [lo, hi] = F.soloPitch;
      n.idle.g.gain.setTargetAtTime(F.idleLevel * (0.85 + rpm * 0.3), t, 0.12);
      n.idle.src.playbackRate.setTargetAtTime(lo + rpm * (hi - lo), t, 0.15);
    }
    n.gain.gain.setTargetAtTime(F.level * (1 + throttle * F.gas) * this.engineOff(channel), t, 0.1);
  }

  // Dec 22: how far off the vehicle's engine is, as a share of its level: 1 under him (Quad, rolling on without him).
  engineOff(channel) {
    return channel === 'engineNodes' ? this.engineFar ?? 1 : channel === 'parkedNodes' ? this.parkedFar ?? 1 : 1;
  }

  // Dec 27: a machine left running (the army's dozer at Laurel Gap): its engine ticking over, heard this much (0: off).
  parkedEngine(voice, far = 0) {
    this.parkedFar = far;
    this.engine(far > 0.004, 0, 0, voice, 0, 'parkedNodes');
  }

  // Session 28: the chainsaw's engine, a held note of its own (so a vehicle's engine and the saw
  // never fight over one voice). rev 0..1: idling to flat out; load 0..1: bogged down in a cut.
  saw(on, rev = 0, load = 0) {
    this.engine(on, rev, 0, 'chainsaw', load, 'sawNodes');
  }

  // M8: a dialogue blip (a short square pip at the speaker's pitch).
  blip(freq, seconds, gain) {
    if (!this.ready) return;
    this.tone(this.out(), { seconds, wave: 'square', freq, gain, attack: 0.003 });
  }

  dispose() {
    this.ctx?.close();
    this.ctx = null;
  }
}

// The engines' voices: waves (one oscillator each) at ratios of the base
// frequency (Hz) that climbs with speed (range), the gas (gas) and a boost;
// a low-pass that opens with speed; knock: a diesel's tremor (0..1).
const ENGINE_VOICES = {
  quad: { waves: ['sawtooth', 'square'], ratios: [1, 0.502], base: 38, range: 62, gas: 8, filter: 380, open: 700, level: 0.09 },
  ute: { waves: ['sawtooth', 'sawtooth', 'square'], ratios: [1, 1.006, 0.5], base: 24, range: 46, gas: 5, filter: 260, open: 520, level: 0.1, knock: 0.45, q: 1.2 },
  dozer: { waves: ['sawtooth', 'square', 'sawtooth'], ratios: [1, 0.5, 1.51], base: 17, range: 22, gas: 6, boost: 9, filter: 200, open: 380, level: 0.12, knock: 0.6, q: 1.6 },
  // Session 28: a two-stroke: a ragged putter at idle (the knock), a howl flat out; in a cut (boost) it bogs down and growls.
  chainsaw: { waves: ['sawtooth', 'square', 'sawtooth'], ratios: [1, 2.02, 3.01], base: 46, range: 118, gas: 0, boost: -34, boostOpen: -500, filter: 520, open: 2100, level: 0.05, knock: 0.55, q: 2.2 },
  alien: { waves: ['sine', 'triangle', 'sawtooth'], ratios: [1, 2.01, 4.02], base: 70, range: 120, gas: 20, boost: 140, filter: 900, open: 1600, level: 0.07, q: 4 },
};

// A file's level, where it needs one (1 otherwise): config.sfx.fileGain (set in the constructor).
let SAMPLE_GAIN = {};

// Nov 2026: engines with recordings (sfx/quadIdle, sfx/quadRev: loops). rpm (0..1) = speed * speedRpm
// + throttle * throttleRpm: it crossfades idle to revs and pitches each across its range.
const ENGINE_FILES = {
  quad: { idle: 'quadIdle', rev: 'quadRev', speedRpm: 0.85, throttleRpm: 0.3, idleLevel: 1, revLevel: 0.85, idlePitch: [1, 1.5], revPitch: [0.75, 1.15], soloPitch: [1, 1.9], level: 0.55, gas: 0.25 }, // soloPitch: the idle alone (no revs file)
};

// Nov 2026: new sounds with no recipe of their own: an older one stands in until the file's there.
// Dec 22: two that were played but never made: the Pile's shriek (screamer), a charge set down (chargePlant).
const STAND_IN = { mutantRoar: 'mutantGroan', bodyThud: 'maulThud', witchDash: 'witchRush', screamer: 'screamerCall', chargePlant: 'batteryFit' }; // Nov 24: her dashes on the camcorder borrow the rush till their file

// Dec 25: the waltz on the set in the road: sixteen bars, one voice over a slow three, worked out once and looped.
function farWaltz(ctx) {
  const rate = 11025;
  const beat = 0.74;
  const tune = [[76, 2], [74, 1], [72, 3], [71, 2], [72, 1], [69, 3], [72, 2], [71, 1], [67, 3], [69, 1], [71, 1], [72, 1], [71, 3], [77, 2], [76, 1], [74, 3], [76, 2], [74, 1], [72, 3], [71, 2], [69, 1], [68, 2], [71, 1], [69, 3], [69, 3]];
  const under = [[45, 60, 64], [45, 60, 64], [41, 57, 60], [41, 57, 60], [36, 55, 64], [43, 55, 59], [45, 60, 64], [40, 56, 59], [38, 57, 65], [38, 57, 65], [45, 60, 64], [45, 60, 64], [38, 57, 60], [40, 56, 62], [45, 60, 64], [45, 60, 64]];
  const out = ctx.createBuffer(1, Math.round(under.length * 3 * beat * rate), rate);
  const d = out.getChannelData(0);
  const note = (midi, at, gain, last) => {
    const w = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / rate;
    const from = Math.round(at * rate);
    const n = Math.round(last * 3 * rate);
    for (let i = 0; i < n; i++) d[(from + i) % d.length] += gain * Math.min(1, i / 60) * Math.exp(-i / (last * rate)) * (Math.sin(w * i) + 0.35 * Math.sin(2.002 * w * i) + 0.12 * Math.sin(3 * w * i));
  };
  let at = 0;
  for (const [midi, beats] of tune) {
    note(midi, at * beat, 0.3, 0.55);
    at += beats;
  }
  under.forEach(([bass, a, b], bar) => {
    note(bass, bar * 3 * beat, 0.24, 0.5);
    for (const k of [1, 2]) for (const m of [a, b]) note(m, (bar * 3 + k) * beat, 0.09, 0.22);
  });
  return out;
}

// Nov 2026: held sounds (Sfx.loop) when there's no file: (s, dest) -> stop(atTime).
const HELD = {
  // Dec 22 (Earl's tape): a tape played back on a VCR: the deck's low mains hum and, over it, the tape's soft hiss.
  tapeHum(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(1, t + 0.2);
    level.connect(dest);
    const src = ctx.createBufferSource();
    src.buffer = s.noise;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1500;
    const hiss = ctx.createGain();
    hiss.gain.value = 0.022;
    src.connect(low).connect(hiss).connect(level);
    const hum = [[60, 0.045], [120, 0.028], [180, 0.008]].map(([freq, gain]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.value = gain;
      o.connect(g).connect(level);
      o.start(t);
      return o;
    });
    src.start(t);
    return (at) => {
      const when = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      level.gain.setValueAtTime(level.gain.value, when);
      level.gain.linearRampToValueAtTime(0, when + 0.15);
      for (const n of [src, ...hum]) n.stop(when + 0.2);
    };
  },
  // Dec 25: the set in the road (encounters/RoadSet.js): its hum and hiss, and a waltz a long way off, playing slow and not
  // quite steady, through a very small speaker.
  roadSet(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const tune = ctx.createBufferSource();
    tune.buffer = s.farWaltz ??= farWaltz(ctx);
    tune.loop = true;
    const wow = ctx.createOscillator();
    const deep = ctx.createGain();
    wow.frequency.value = 0.31;
    deep.gain.value = 0.011;
    wow.connect(deep).connect(tune.playbackRate);
    const thin = ctx.createBiquadFilter();
    thin.type = 'bandpass';
    thin.frequency.value = 950;
    thin.Q.value = 0.9;
    const loud = ctx.createGain();
    loud.gain.value = 0.34;
    tune.connect(thin).connect(loud).connect(dest);
    const air = ctx.createBufferSource();
    air.buffer = s.noise;
    air.loop = true;
    const high = ctx.createBiquadFilter();
    high.type = 'bandpass';
    high.frequency.value = 3400;
    high.Q.value = 0.5;
    const hiss = ctx.createGain();
    hiss.gain.value = 0.05;
    air.connect(high).connect(hiss).connect(dest);
    const mains = ctx.createOscillator();
    const low = ctx.createGain();
    mains.type = 'triangle';
    mains.frequency.value = 120;
    low.gain.value = 0.035;
    mains.connect(low).connect(dest);
    const all = [tune, wow, air, mains];
    for (const n of all) n.start(t);
    return (at) => {
      for (const n of all) n.stop(at);
    };
  },
  // Dec 1: a trail cam's feed patched through over the radio: a low, steady hiss (Night 1's camera six).
  feedHiss(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = s.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2400;
    band.Q.value = 0.6;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.05, t + 0.15);
    src.connect(band).connect(level).connect(dest);
    src.start(t);
    return (at) => {
      const when = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      level.gain.setValueAtTime(level.gain.value, when);
      level.gain.linearRampToValueAtTime(0, when + 0.2);
      src.stop(when + 0.25);
    };
  },
  // Dec 18 (the opening): the emergency band's static under the scene, drifting as if between stations.
  // Placeholder for sfx/bandStatic.mp3 (a loop).
  bandStatic(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = s.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1700;
    band.Q.value = 0.7;
    const drift = ctx.createOscillator();
    const depth = ctx.createGain();
    drift.frequency.value = 0.31;
    depth.gain.value = 500;
    drift.connect(depth).connect(band.frequency);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.09, t + 0.4);
    src.connect(band).connect(level).connect(dest);
    src.start(t);
    drift.start(t);
    return (at) => {
      const when = Math.max(at ?? ctx.currentTime, ctx.currentTime);
      level.gain.setValueAtTime(level.gain.value, when);
      level.gain.linearRampToValueAtTime(0, when + 0.08);
      src.stop(when + 0.12);
      drift.stop(when + 0.12);
    };
  },
  // Nov 24: the campers' fire on the camcorder: a soft roar and crackle. Placeholder for sfx/campFire.mp3.
  campFire(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = s.noise;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 520;
    const level = ctx.createGain();
    level.gain.value = 0.16;
    const flick = ctx.createOscillator();
    const depth = ctx.createGain();
    flick.frequency.value = 7.3;
    depth.gain.value = 0.06;
    flick.connect(depth).connect(level.gain);
    src.connect(low).connect(level).connect(dest);
    src.start(t);
    flick.start(t);
    return (at) => {
      src.stop(at);
      flick.stop(at);
    };
  },
  // The portal idling: a low, beating drone, a wobbling filter, a crackle of noise. Placeholder for sfx/portalHum.mp3.
  portalHum(s, dest) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 6;
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 3.2;
    depth.gain.value = 220;
    lfo.connect(depth).connect(filter.frequency);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.0001, t);
    level.gain.exponentialRampToValueAtTime(0.32, t + 1.2);
    const oscs = [55, 55.8, 110.6].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 5); // it climbs as it builds
      o.connect(filter);
      o.start(t);
      return o;
    });
    filter.connect(level).connect(dest);
    const crackle = ctx.createBufferSource();
    crackle.buffer = s.noise;
    crackle.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 3200;
    band.Q.value = 1.5;
    const cg = ctx.createGain();
    cg.gain.value = 0.05;
    crackle.connect(band).connect(cg).connect(dest);
    crackle.start(t);
    lfo.start(t);
    return (at) => {
      for (const o of oscs) o.stop(at);
      lfo.stop(at);
      crackle.stop(at);
    };
  },
};

const RECIPES = {
  ...PART_ONE_RECIPES, // Dec 22: the guns that had none, Tom's steps, the swings, the menus (audio/partOneRecipes.js)
  // Nov 2026 (Aaron): the portal tearing open: a rising roar of noise, a falling sub boom, crackles.
  // Placeholder for sfx/portalSurge.mp3.
  portalSurge(s) {
    const o = s.out(undefined, undefined, 1);
    s.noiseBurst(o, { seconds: 1.6, type: 'bandpass', freq: 220, endFreq: 5200, q: 1.2, gain: 0.5, attack: 0.5 });
    s.tone(o, { seconds: 1.8, wave: 'sine', freq: 95, endFreq: 28, gain: 0.6, attack: 0.02 });
    s.tone(o, { seconds: 1.2, wave: 'sawtooth', freq: 70, endFreq: 420, gain: 0.12, attack: 0.3, vibrato: 30 });
    for (let i = 0; i < 6; i++) {
      setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 3000, gain: 0.35 }), 300 + i * 160 + Math.random() * 90); // cosmetic
    }
  },
  // Nov 2026 (Aaron): New Run picked: a shriek far off in the woods, echoing.
  // The placeholder for sfx/titleShriek.mp3: the witch's shriek, quieter, three times fading.
  titleShriek(s) {
    [0, 0.32, 0.64].forEach((delay, i) => {
      setTimeout(() => {
        if (!s.ready) return;
        const o = s.out(undefined, undefined, 0.55 * 0.45 ** i);
        s.tone(o, { seconds: 0.9, wave: 'sawtooth', freq: 480, endFreq: 1100, gain: 0.16, attack: 0.05, vibrato: 18 });
        s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 2200, endFreq: 3200, q: 3, gain: 0.18, attack: 0.04 });
      }, delay * 1000);
    });
  },
  // Session 22 (spikes): placeholders until real recordings.
  // Junie calling "Da-ad?" down a path in the place beyond. Session 33 (Aaron): radio static in the shape of
  // the call, not notes (audio/staticCall.js). Not muffled inside (it's in there with him).
  junieCall(s, pos) {
    const muffled = s.muffled;
    s.muffled = 1;
    const o = s.out(pos?.x, pos?.z, 0.6, 60);
    s.muffled = muffled;
    s.staticCall(o, 1.6, false);
  },
  // A big flyer's wingbeat: a low, soft thump of air.
  wingbeat(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.7, 70), { seconds: 0.35, type: 'lowpass', freq: 380, endFreq: 120, q: 0.8, gain: 0.7, attack: 0.06 });
  },
  // Session 25: the grey's shot with the pilot's pistol (a sharp crack), and a round going wide past Tom.
  greyShot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 200);
    s.noiseBurst(o, { seconds: 0.18, freq: 3200, endFreq: 400, gain: 0.9, attack: 0.001 });
    s.tone(o, { seconds: 0.08, freq: 180, endFreq: 90, gain: 0.4 });
  },
  ricochet(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 40);
    s.tone(o, { seconds: 0.3, wave: 'triangle', freq: 2400, endFreq: 900, gain: 0.08, attack: 0.005 });
  },
  // Session 25: the giant moths. A swarm's soft, dusty flutter (one for them all);
  // a nip; a hit one's dry squeal as it drops; its body landing.
  mothFlutter(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.35, 40);
    s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 520 + Math.random() * 160, endFreq: 300, q: 1.4, gain: 0.35, attack: 0.03 });
  },
  mothNip(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 30);
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 2400, endFreq: 1600, gain: 0.5, attack: 0.004 });
  },
  mothDie(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 60);
    s.tone(o, { seconds: 0.25, wave: 'triangle', freq: 1500, endFreq: 700, gain: 0.08, attack: 0.01 });
    s.noiseBurst(o, { seconds: 0.3, type: 'bandpass', freq: 900, endFreq: 400, q: 1.2, gain: 0.3 });
  },
  mothThud(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 40);
    s.noiseBurst(o, { seconds: 0.12, freq: 400, endFreq: 120, gain: 0.4, attack: 0.005 });
  },
  // Its screech as it dives.
  screech(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 90);
    s.tone(o, { seconds: 0.9, wave: 'sawtooth', freq: 1300, endFreq: 700, gain: 0.22, attack: 0.05, vibrato: 30 });
    s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 2400, endFreq: 1400, q: 3, gain: 0.25, attack: 0.05 });
  },
  // M9.1: the flare gun's hollow pop, the flare catching with a hiss, and
  // the thunk of one bouncing off a zombie's head.
  flareGun(s) {
    const o = s.out();
    s.tone(o, { seconds: 0.18, freq: 220, endFreq: 90, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 1200, endFreq: 3000, q: 1.2, gain: 0.5, attack: 0.01 });
  },
  flareIgnite(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.6), { seconds: 0.9, type: 'highpass', freq: 3000, endFreq: 1800, gain: 0.35, attack: 0.05 });
  },
  flareConk(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.12, freq: 420, endFreq: 160, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 900, q: 3, gain: 0.6 });
  },
  rifle(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.35, freq: 4000, endFreq: 300, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2500, gain: 0.6 }); // crack
    s.tone(o, { seconds: 0.25, freq: 90, endFreq: 40, gain: 0.8 }); // thump
  },
  shotgun(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.55, freq: 2500, endFreq: 150, gain: 1 });
    s.tone(o, { seconds: 0.35, freq: 70, endFreq: 30, gain: 1 });
  },
  pump(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 1800, q: 3, gain: 0.7 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1300, q: 3, gain: 0.7 }), 140);
  },
  swing(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.5), { seconds: 0.22, type: 'bandpass', freq: 500, endFreq: 1500, q: 1.5, gain: 0.6, attack: 0.05 });
  },
  shovelHit(s) {
    const o = s.out();
    s.tone(o, { seconds: 0.18, freq: 160, endFreq: 70, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.08, freq: 1200, gain: 0.6 });
  },
  // Session 17: the dogfight, far off through the scope: a jet's roar
  // swelling and fading, a gun's rattle, the craft's warbling ray, a crash.
  jetFar(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 7, type: 'lowpass', freq: 500, endFreq: 1400, q: 0.8, gain: 0.5, attack: 2.5 });
    s.tone(o, { seconds: 7, wave: 'sawtooth', freq: 70, endFreq: 95, gain: 0.08, attack: 2.5 });
  },
  gunFar(s) {
    const o = s.out(undefined, undefined, 0.4);
    for (let i = 0; i < 9; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 900, q: 1.5, gain: 0.5 }), i * 70);
  },
  rayFar(s) {
    s.tone(s.out(undefined, undefined, 0.4), { seconds: 0.6, wave: 'sine', freq: 1400, endFreq: 500, gain: 0.25, vibrato: 30 });
  },
  // Session 17: a blast close by (charges, a car going up, the outpost's machine gun): there was none
  // (Explosives played 'explosion', which didn't exist). A crack, a roar falling away, a thump.
  explosion(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.2, pos?.range);
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 1800, gain: 0.9 });
    s.noiseBurst(o, { seconds: 1.8, type: 'lowpass', freq: 1400, endFreq: 90, gain: 1.2, attack: 0.005 });
    s.tone(o, { seconds: 1.2, freq: 70, endFreq: 30, gain: 1 });
  },
  // Session 18 (Aaron): a gas pump holed: fuel hissing out, a spark's tick, just before it goes.
  gasHiss(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 1.1, type: 'bandpass', freq: 3200, endFreq: 1600, q: 1.5, gain: 0.55, attack: 0.03 });
    s.tone(o, { seconds: 0.05, wave: 'square', freq: 900, gain: 0.15 });
  },
  boomFar(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 2.2, type: 'lowpass', freq: 260, endFreq: 60, gain: 1, attack: 0.02 });
    s.tone(o, { seconds: 1.6, freq: 50, endFreq: 28, gain: 0.7 });
  },
  // Session 17: the beetles: a hiss (the threat), the mandibles' snap, a
  // crate splitting, scratching inside a crate or a sealed container.
  beetleHiss(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.8), { seconds: 0.9, type: 'highpass', freq: 2600, endFreq: 1800, gain: 0.45, attack: 0.08 });
  },
  beetleSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 2400, q: 5, gain: 0.8 });
    s.tone(o, { seconds: 0.08, wave: 'square', freq: 320, endFreq: 180, gain: 0.25 });
  },
  crateBreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.4, type: 'bandpass', freq: 700, endFreq: 300, q: 1.2, gain: 0.9 });
    s.tone(o, { seconds: 0.25, freq: 120, endFreq: 60, gain: 0.5 });
  },
  scratch(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    for (let i = 0; i < 4; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 3000 + i * 300, q: 6, gain: 0.35 }), i * 110);
  },
  // Session 17: a reveal's sting (C-4's doors open on the body in the resin): a low swell and a high whine.
  reveal(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.tone(o, { seconds: 2.4, wave: 'sawtooth', freq: 55, endFreq: 48, gain: 0.25, attack: 0.4, vibrato: 3 });
    s.tone(o, { seconds: 2.0, wave: 'sine', freq: 1900, endFreq: 2300, gain: 0.06, attack: 0.6 });
  },
  // Session 17: a round off an army helmet (a bright ring), and one knocking it off (a clank and a clatter).
  helmetPing(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.22, wave: 'triangle', freq: 2600, endFreq: 2100, gain: 0.35 });
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 3200, q: 4, gain: 0.5 });
  },
  helmetOff(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.3, wave: 'triangle', freq: 1400, endFreq: 900, gain: 0.4 });
    s.noiseBurst(o, { seconds: 0.18, type: 'bandpass', freq: 1800, endFreq: 700, q: 2, gain: 0.5 });
  },
  // Dec 22: the mega night's dead (ai/SiegeDead.js). A round stopped by a riot shield: a dull, dead knock.
  shieldKnock(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.95);
    s.tone(o, { seconds: 0.12, wave: 'sine', freq: 330, endFreq: 150, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.09, type: 'bandpass', freq: 1150, endFreq: 520, q: 1.6, gain: 0.75 });
  },
  // The green fire gathering in a thrower's hands (its wind-up, 1.7 s): a low, sour rising breath with a crackle in it.
  emberGather(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, pos?.range);
    s.tone(o, { seconds: 1.75, wave: 'triangle', freq: 95, endFreq: 285, gain: 0.34, attack: 1.2, vibrato: 11 });
    s.noiseBurst(o, { seconds: 1.75, type: 'bandpass', freq: 420, endFreq: 1900, q: 1.4, gain: 0.5, attack: 1.35 });
    s.noiseBurst(o, { seconds: 1.6, type: 'highpass', freq: 3800, gain: 0.14, attack: 1.3 });
  },
  // It comes down: a soft heavy whump, then it's burning.
  emberBurst(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.1, pos?.range);
    s.tone(o, { seconds: 0.5, freq: 105, endFreq: 38, gain: 0.95 });
    s.noiseBurst(o, { seconds: 0.55, type: 'lowpass', freq: 2200, endFreq: 260, gain: 0.95, attack: 0.01 });
    s.noiseBurst(o, { seconds: 2.6, type: 'bandpass', freq: 1500, endFreq: 900, q: 0.8, gain: 0.3, attack: 0.25 });
  },
  flesh(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.8), { seconds: 0.14, freq: 700, endFreq: 200, q: 2, gain: 0.8 });
  },
  headshot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.16, freq: 900, endFreq: 200, q: 2, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 2200, q: 4, gain: 0.6 });
  },
  kill(s, pos) {
    s.tone(s.out(pos?.x, pos?.z, 0.6), { seconds: 0.6, wave: 'sawtooth', freq: 140, endFreq: 55, gain: 0.35, vibrato: 6 });
  },
  groan(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.45);
    const base = 80 + Math.random() * 50;
    s.tone(o, { seconds: 1.1 + Math.random() * 0.6, wave: 'sawtooth', freq: base, endFreq: base * 0.75, gain: 0.3, attack: 0.25, vibrato: 4 });
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 500, q: 2, gain: 0.15, attack: 0.3 });
  },
  swipe(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.6), { seconds: 0.2, type: 'bandpass', freq: 400, endFreq: 1200, q: 1.2, gain: 0.6, attack: 0.04 });
  },
  hurt(s) {
    const o = s.out();
    s.tone(o, { seconds: 0.25, wave: 'square', freq: 150, endFreq: 90, gain: 0.25 });
    s.noiseBurst(o, { seconds: 0.12, freq: 600, gain: 0.5 });
  },
  impact(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.4), { seconds: 0.07, type: 'bandpass', freq: 1500, q: 2, gain: 0.5 });
  },
  reload(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.5), { seconds: 0.05, type: 'bandpass', freq: 2500, q: 4, gain: 0.6 });
  },
  loaded(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.5), { seconds: 0.06, type: 'bandpass', freq: 1600, q: 4, gain: 0.6 });
  },
  empty(s) {
    s.tone(s.out(undefined, undefined, 0.4), { seconds: 0.04, wave: 'square', freq: 1800, gain: 0.3 });
  },
  switch(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.3), { seconds: 0.12, type: 'bandpass', freq: 900, q: 2, gain: 0.4, attack: 0.02 });
  },
  heal(s) {
    s.tone(s.out(undefined, undefined, 0.4), { seconds: 0.4, freq: 440, endFreq: 660, gain: 0.25, attack: 0.05 });
  },
  // M4: digging, sigils, pickups, mutants.
  dig(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.28, type: 'bandpass', freq: 700, endFreq: 300, q: 1.2, gain: 0.7, attack: 0.03 }); // the blade into earth
    s.tone(o, { seconds: 0.12, freq: 120, endFreq: 70, gain: 0.3 });
  },
  cleanse(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.tone(o, { seconds: 1.6, freq: 330, endFreq: 660, gain: 0.25, attack: 0.15 });
    s.tone(o, { seconds: 1.8, freq: 495, endFreq: 990, gain: 0.15, attack: 0.3 });
    s.noiseBurst(o, { seconds: 1.2, type: 'highpass', freq: 3000, endFreq: 6000, gain: 0.15, attack: 0.2 });
  },
  rise(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 0.9, freq: 300, endFreq: 90, q: 0.9, gain: 0.8, attack: 0.15 }); // earth breaking
    s.tone(o, { seconds: 1.2, wave: 'sawtooth', freq: 70, endFreq: 50, gain: 0.25, attack: 0.3, vibrato: 3 });
  },
  pickup(s) {
    const o = s.out(undefined, undefined, 0.4);
    s.tone(o, { seconds: 0.08, wave: 'square', freq: 880, gain: 0.2 });
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 2000, q: 3, gain: 0.4 });
  },
  // The mutant bursting forward: a grunt and heavy, fast footfalls.
  charge(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 75, endFreq: 50, gain: 0.45, attack: 0.03, vibrato: 4 });
    for (let i = 0; i < 3; i++) {
      setTimeout(() => s.ready && s.tone(o, { seconds: 0.14, freq: 70, endFreq: 38, gain: 0.7 }), i * 170);
    }
  },
  // Nov 16: the Screamer rearing to strike: a long rattling hiss.
  screamerHiss(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 4200, endFreq: 2600, q: 2, gain: 0.5, attack: 0.05 });
    s.tone(o, { seconds: 0.55, wave: 'sawtooth', freq: 180, endFreq: 260, gain: 0.12, vibrato: 18 });
  },
  // Nov 16: the mutant's leap landing, or its slam into the ground: a deep thump and a crack of earth.
  mutantSlam(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.1);
    s.tone(o, { seconds: 0.5, freq: 55, endFreq: 28, gain: 1.1 });
    s.noiseBurst(o, { seconds: 0.35, type: 'lowpass', freq: 900, endFreq: 120, gain: 0.9, attack: 0.004 });
    s.noiseBurst(o, { seconds: 0.06, type: 'highpass', freq: 2400, gain: 0.35 });
  },
  // Nov 16: its spin, a heavy whirl of air.
  mutantWhirl(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    for (let i = 0; i < 4; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.3, type: 'bandpass', freq: 300, endFreq: 900, q: 1.1, gain: 0.55, attack: 0.08 }), i * 300);
  },
  mutantGroan(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    const base = 45 + Math.random() * 15;
    s.tone(o, { seconds: 1.8, wave: 'sawtooth', freq: base, endFreq: base * 0.7, gain: 0.45, attack: 0.3, vibrato: 2.5 });
    s.noiseBurst(o, { seconds: 1.4, type: 'bandpass', freq: 250, q: 1.5, gain: 0.3, attack: 0.4 });
  },
  // M5: the station.
  // The electric fence biting a zombie: a crackling buzz.
  zap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.tone(o, { seconds: 0.35, wave: 'square', freq: 120, endFreq: 90, gain: 0.25, vibrato: 40 });
    s.noiseBurst(o, { seconds: 0.3, type: 'highpass', freq: 3000, gain: 0.5 });
  },
  // A zombie clawing the chain-link: a metallic rattle.
  fenceHit(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 2600, q: 6, gain: 0.5 });
    s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 1400, q: 5, gain: 0.4 });
  },
  // A zombie battering a door or a barricade: a heavy wooden thud.
  doorHit(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.22, freq: 110, endFreq: 55, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.15, freq: 600, gain: 0.5 });
  },
  // A defence gives way: a crash and a falling clang.
  breach(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.7, freq: 1800, endFreq: 200, gain: 0.9 });
    s.tone(o, { seconds: 0.9, wave: 'triangle', freq: 300, endFreq: 140, gain: 0.35 });
  },
  // The turret: heavier and harder than the rifle.
  // Round 2: the Screamer's call: long, rising, with a rattle under it; heard a long way.
  screamerCall(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 160);
    s.tone(o, { seconds: 2.2, wave: 'sawtooth', freq: 520, endFreq: 1500, gain: 0.3, attack: 0.25, vibrato: 18 });
    s.tone(o, { seconds: 2.2, wave: 'square', freq: 261, endFreq: 740, gain: 0.12, attack: 0.3, vibrato: 9 });
    s.noiseBurst(o, { seconds: 2.0, type: 'bandpass', freq: 1800, endFreq: 3200, q: 2, gain: 0.3, attack: 0.3 });
  },
  // Round 2: Wyatt's lever-action from the tower: flatter than Tom's rifle, and from up there.
  leverShot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 120);
    s.noiseBurst(o, { seconds: 0.3, freq: 3000, endFreq: 260, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.04, type: 'highpass', freq: 2200, gain: 0.5 });
    s.tone(o, { seconds: 0.22, freq: 110, endFreq: 50, gain: 0.6 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 1500, q: 3, gain: 0.25 }), 420); // the lever
  },
  turret(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.3, freq: 3500, endFreq: 250, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.04, type: 'highpass', freq: 3000, gain: 0.7 });
    s.tone(o, { seconds: 0.2, wave: 'square', freq: 70, endFreq: 40, gain: 0.5 });
  },
  turretTurn(s, pos) {
    s.tone(s.out(pos?.x, pos?.z, 0.3), { seconds: 0.25, wave: 'sawtooth', freq: 220, endFreq: 260, gain: 0.12, attack: 0.05 });
  },
  gate(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.tone(o, { seconds: 0.8, wave: 'sawtooth', freq: 70, endFreq: 85, gain: 0.15, attack: 0.1 });
    s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 900, q: 3, gain: 0.2, attack: 0.1 });
  },
  door(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.5), { seconds: 0.3, type: 'bandpass', freq: 500, endFreq: 350, q: 2, gain: 0.5, attack: 0.03 });
  },
  // Repairs and building: a few hammer blows.
  hammer(s) {
    const o = s.out(undefined, undefined, 0.5);
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (!s.ready) return;
        s.tone(o, { seconds: 0.08, freq: 900, endFreq: 500, gain: 0.3 });
        s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 2200, q: 3, gain: 0.5 });
      }, i * 150);
    }
  },
  // A battery clunks in and the fence hums up.
  battery(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.tone(o, { seconds: 0.15, freq: 140, endFreq: 80, gain: 0.6 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 1.2, wave: 'sawtooth', freq: 60, endFreq: 120, gain: 0.15, attack: 0.2 }), 150);
  },
  page(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.4), { seconds: 0.18, type: 'bandpass', freq: 3000, endFreq: 1500, q: 1, gain: 0.35, attack: 0.03 });
  },
  climb(s) {
    const o = s.out(undefined, undefined, 0.5);
    for (let i = 0; i < 4; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.06, freq: 300, endFreq: 200, gain: 0.25 }), i * 120);
  },
  spike(s, pos) {
    s.noiseBurst(s.out(pos?.x, pos?.z, 0.7), { seconds: 0.12, type: 'bandpass', freq: 1200, q: 2, gain: 0.6 });
  },
  // Vehicles (M5 part 2): a car door's clunk, a boot lid, the bonnet's
  // creak, a ratchet on the battery's bolts, the battery coming out, and
  // a two-tone car alarm (each call is one wail; Vehicles.js alternates them).
  carDoor(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 700, q: 2, gain: 0.6 });
    s.tone(o, { seconds: 0.18, freq: 110, endFreq: 70, gain: 0.5 });
  },
  carBoot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.noiseBurst(o, { seconds: 0.35, type: 'bandpass', freq: 1400, endFreq: 900, q: 4, gain: 0.25, attack: 0.05 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.15, freq: 120, endFreq: 80, gain: 0.4 }), 300);
  },
  bonnet(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 340, endFreq: 520, gain: 0.08, attack: 0.1, vibrato: 14 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.12, freq: 160, endFreq: 110, gain: 0.35 }), 650);
  },
  ratchet(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    for (let i = 0; i < 8; i++) {
      setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 3500, gain: 0.45 }), i * 90 + (i % 4 === 3 ? 200 : 0));
    }
  },
  batteryOut(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 0.2, type: 'bandpass', freq: 600, q: 1.5, gain: 0.5 });
    s.tone(o, { seconds: 0.25, freq: 90, endFreq: 60, gain: 0.6 });
  },
  carAlarm(s, pos) {
    s.tone(s.out(pos?.x, pos?.z, 1), { seconds: 0.5, wave: 'square', freq: 880, endFreq: 1180, gain: 0.22, attack: 0.02 });
  },
  carAlarmLow(s, pos) {
    s.tone(s.out(pos?.x, pos?.z, 1), { seconds: 0.5, wave: 'square', freq: 1180, endFreq: 760, gain: 0.22, attack: 0.02 });
  },
  // M6: the radio crackles into the station's alarm (three urgent pips).
  radioAlarm(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.35, type: 'bandpass', freq: 1800, q: 1.2, gain: 0.25, attack: 0.02 });
    for (let i = 0; i < 3; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.16, wave: 'square', freq: 990, gain: 0.18 }), 380 + i * 230);
  },
  // Nov 26 (the second pass): a junction box or a torn cable shorting aboard the mothership: a snap and a crackle.
  shipSpark(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.55);
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 3200, gain: 0.55 });
    for (let i = 1; i < 5; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.025 + (i % 2) * 0.02, type: 'bandpass', freq: 2600 + i * 500, q: 3, gain: 0.3 / i }), i * 45 + (i % 3) * 20);
  },
  // Nov 26: the mothership's alarm (a zone goes red): an alien howl, rising and falling twice through the hull.
  shipAlarm(s) {
    const o = s.out(undefined, undefined, 0.7);
    for (let i = 0; i < 2; i++) {
      setTimeout(() => s.ready && s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 180, endFreq: 520, gain: 0.12, attack: 0.08, vibrato: 9 }), i * 760);
      setTimeout(() => s.ready && s.tone(o, { seconds: 0.7, wave: 'triangle', freq: 360, endFreq: 1040, gain: 0.08, attack: 0.08 }), i * 760 + 20);
    }
  },
  // Dec 18 (the opening, opening.wake): the emergency band. Placeholders till their files (docs/AUDIO_CUES.md).
  // The alert's attention signal: the two tones together (853 and 960 Hz), held, through a radio's narrow band.
  alertTone(s) {
    const ctx = s.ctx;
    const t = ctx.currentTime;
    const o = s.out(undefined, undefined, 0.55);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.9;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
    env.gain.setValueAtTime(0.16, t + 1.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.62);
    band.connect(env).connect(o);
    for (const f of [853, 960]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(band);
      osc.start(t);
      osc.stop(t + 1.65);
    }
    s.noiseBurst(o, { seconds: 1.6, type: 'bandpass', freq: 1800, q: 0.7, gain: 0.05, attack: 0.05 });
  },
  // The dial turned between stations: a whistle sliding down through the hiss.
  bandTune(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.tone(o, { seconds: 0.7, wave: 'sine', freq: 2600, endFreq: 700, gain: 0.05, attack: 0.05 });
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 2400, endFreq: 1200, q: 1.4, gain: 0.18, attack: 0.04 });
  },
  // The band howls: a feedback squeal climbing over the static.
  bandSqueal(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.tone(o, { seconds: 1.0, wave: 'square', freq: 1400, endFreq: 3400, gain: 0.07, attack: 0.25, vibrato: 30 });
    s.tone(o, { seconds: 1.0, wave: 'sine', freq: 2800, endFreq: 5200, gain: 0.05, attack: 0.3 });
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 2200, endFreq: 3600, q: 1.2, gain: 0.2, attack: 0.2 });
  },
  // Dec 21 (the opening at Ground Zero): the breaker hauled down; a bank of floodlights going out; the trees all
  // leaning at once (wood creaking, needles in no wind). Placeholders till their files (docs/AUDIO_CUES.md).
  breaker(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.09, freq: 1800, endFreq: 300, gain: 0.9, attack: 0.001 });
    s.tone(o, { seconds: 0.22, wave: 'square', freq: 120, endFreq: 48, gain: 0.35 });
    s.noiseBurst(o, { seconds: 0.35, type: 'highpass', freq: 4200, endFreq: 2600, gain: 0.12, attack: 0.01 });
  },
  lampOut(s) {
    const o = s.out(undefined, undefined, 0.75);
    s.noiseBurst(o, { seconds: 0.12, freq: 900, endFreq: 140, gain: 0.8, attack: 0.001 });
    s.tone(o, { seconds: 0.5, wave: 'sine', freq: 120, endFreq: 38, gain: 0.3 });
    s.tone(o, { seconds: 0.4, wave: 'triangle', freq: 2300, endFreq: 1500, gain: 0.02, attack: 0.05 });
  },
  treesLean(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 1.5, type: 'bandpass', freq: 500, endFreq: 1500, q: 0.6, gain: 0.35, attack: 1.0 });
    for (let i = 0; i < 9; i++) {
      setTimeout(() => s.ready && s.tone(o, { seconds: 0.12 + Math.random() * 0.2, wave: 'sawtooth', freq: 70 + Math.random() * 90, endFreq: 130 + Math.random() * 160, gain: 0.07, attack: 0.03, vibrato: 14 }), i * 120 + Math.random() * 90); // cosmetic
    }
  },
  // Ellen switches it off: the set's click, and the hiss cut dead.
  radioClick(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 2500, gain: 0.5 });
    s.tone(o, { seconds: 0.05, wave: 'triangle', freq: 900, endFreq: 500, gain: 0.12 });
  },
  // M8: a radio call opens with a short crackle.
  radioCrackle(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.noiseBurst(o, { seconds: 0.28, type: 'bandpass', freq: 2100, endFreq: 1500, q: 1.1, gain: 0.2, attack: 0.01 });
  },
  overrun(s) {
    const o = s.out();
    s.tone(o, { seconds: 3, wave: 'sawtooth', freq: 160, endFreq: 40, gain: 0.35, attack: 0.1, vibrato: 8 });
    s.noiseBurst(o, { seconds: 2.5, freq: 900, endFreq: 100, gain: 0.4, attack: 0.2 });
  },
  // M7: the witch singing over a sigil as she plants it: a wavering,
  // breathy minor line that carries a long way through the trees.
  witchSong(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, pos?.range);
    const notes = [220, 261.6, 246.9, 207.7, 220];
    const base = Math.random() < 0.5 ? 1 : 0.75; // cosmetic: not gameplay
    notes.forEach((f, i) => {
      setTimeout(() => {
        if (!s.ready) return;
        s.tone(o, { seconds: 0.75, wave: 'triangle', freq: f * base, endFreq: f * base * 0.98, gain: 0.22, attack: 0.18, vibrato: 7 });
        s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: f * base * 4, q: 6, gain: 0.05, attack: 0.15 });
      }, i * 560);
    });
  },
  // M7: a sigil goes into the ground: a deep thud and a sour chord.
  witchPlanted(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, pos?.range);
    s.tone(o, { seconds: 0.5, freq: 80, endFreq: 32, gain: 0.8 });
    s.tone(o, { seconds: 2.4, wave: 'sawtooth', freq: 110, endFreq: 104, gain: 0.12, attack: 0.3, vibrato: 3 });
    s.tone(o, { seconds: 2.4, wave: 'sawtooth', freq: 155.6, endFreq: 147, gain: 0.1, attack: 0.3, vibrato: 3 });
  },
  // M7: the witch notices you, or is hurt: a rasping, rising shriek.
  witchShriek(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, pos?.range);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 520, endFreq: 1240, gain: 0.18, attack: 0.03, vibrato: 22 });
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 2600, endFreq: 3800, q: 3, gain: 0.25, attack: 0.02 });
  },
  // Session 25 (Aaron: the gas station's fly-away "boing" was off-putting): she's gone,
  // a rush of wind: noise swept up and away, no pitch to it, about 0.8 s.
  witchRush(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, pos?.range);
    s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 380, endFreq: 2600, q: 0.9, gain: 0.42, attack: 0.12 });
    s.noiseBurst(o, { seconds: 0.55, type: 'lowpass', freq: 900, endFreq: 260, q: 0.5, gain: 0.3, attack: 0.04 });
  },
  // Nov 24, the camcorder's tape (placeholders till their files; docs/AUDIO_CUES.md):
  // the campers laughing round the fire: a few bright bursts.
  camperLaugh(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.tone(o, { seconds: 0.9, wave: 'triangle', freq: 330, endFreq: 260, gain: 0.12, vibrato: 14 });
    s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 1400, endFreq: 1000, q: 3, gain: 0.12, attack: 0.02 });
  },
  // a camper screaming.
  camperScream(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.tone(o, { seconds: 1.1, wave: 'sawtooth', freq: 820, endFreq: 560, gain: 0.14, vibrato: 22 });
    s.noiseBurst(o, { seconds: 1.0, type: 'bandpass', freq: 2200, endFreq: 1400, q: 2, gain: 0.18, attack: 0.03 });
  },
  // her claws through someone: a tearing swish and a wet hit.
  clawSlash(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.16, type: 'highpass', freq: 2000, endFreq: 5200, gain: 0.55, attack: 0.004 });
    s.noiseBurst(o, { seconds: 0.22, type: 'lowpass', freq: 700, endFreq: 180, gain: 0.5, attack: 0.01 });
  },
  // Dec 1 (Night 1's trail cam, near-silent): the camera's trigger, a dry relay click and the IR lamp's faint whine.
  camTrigger(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 3200, endFreq: 2600, gain: 0.35, attack: 0.001 });
    s.tone(o, { seconds: 0.22, wave: 'sine', freq: 7800, endFreq: 7400, gain: 0.025, attack: 0.02 });
  },
  // the camcorder thrown: a clatter and two thumps on the ground.
  camTumble(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 1800, endFreq: 900, q: 1.5, gain: 0.4, attack: 0.003 });
    s.tone(o, { seconds: 0.35, wave: 'sine', freq: 90, endFreq: 45, gain: 0.5 });
  },
  // someone running, breathing hard, right on the microphone.
  runBreath(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 900, endFreq: 600, q: 1.2, gain: 0.3, attack: 0.08 });
  },
  // her breath, close to the lens: a slow, wet hiss.
  witchBreath(s) {
    const o = s.out(undefined, undefined, 0.7);
    s.noiseBurst(o, { seconds: 1.6, type: 'bandpass', freq: 1500, endFreq: 700, q: 2.5, gain: 0.3, attack: 0.5 });
  },
  // the tape chewing as the picture dies.
  tapeChew(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.tone(o, { seconds: 0.9, wave: 'square', freq: 220, endFreq: 40, gain: 0.12, vibrato: 40 });
    s.noiseBurst(o, { seconds: 1.0, type: 'bandpass', freq: 2600, endFreq: 300, q: 0.8, gain: 0.3, attack: 0.01 });
  },
  // Nov 24, the Hanged at the Pruitts' plot (placeholders till their files):
  // a rope creaking under a weight.
  ropeCreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 180, endFreq: 140, gain: 0.08, vibrato: 30 });
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 900, endFreq: 600, q: 6, gain: 0.12, attack: 0.1 });
  },
  // a rope snapping.
  ropeSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 0.09, type: 'highpass', freq: 2500, endFreq: 1200, gain: 0.6, attack: 0.002 });
  },
  // a strangled rasping snarl.
  hangedSnarl(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.tone(o, { seconds: 0.8, wave: 'sawtooth', freq: 110, endFreq: 80, gain: 0.16, vibrato: 18 });
    s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 700, endFreq: 400, q: 2, gain: 0.22, attack: 0.05 });
  },
  // branches thrashing as one goes up into the tree, or comes down out of it.
  branchThrash(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 1800, endFreq: 700, q: 0.8, gain: 0.45, attack: 0.01 });
  },
  // Nov 24: Tom's one long, shaky breath out over the dead mutant (gas.witch). A placeholder till its file.
  tomBreath(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 1.3, type: 'bandpass', freq: 700, endFreq: 320, q: 1.1, gain: 0.32, attack: 0.28 });
  },
  // M7: she throws a hex: a hissing whoosh.
  witchHex(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 0.45, type: 'bandpass', freq: 900, endFreq: 2400, q: 2, gain: 0.4, attack: 0.05 });
    s.tone(o, { seconds: 0.5, wave: 'triangle', freq: 330, endFreq: 660, gain: 0.15, vibrato: 18 });
  },
  // M7: a hex hits you: a sour, crackling burst.
  witchHexHit(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.4, freq: 3000, endFreq: 400, gain: 0.5 });
    s.tone(o, { seconds: 0.6, wave: 'square', freq: 180, endFreq: 140, gain: 0.15, vibrato: 30 });
  },
  // M7: her claws: a fast tearing swish.
  witchSwipe(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.18, type: 'highpass', freq: 1800, endFreq: 5000, gain: 0.6, attack: 0.005 });
  },
  // M7: she calls up the dead: a low, rising drone.
  witchSummon(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, pos?.range);
    s.tone(o, { seconds: 1.4, wave: 'sawtooth', freq: 55, endFreq: 110, gain: 0.3, attack: 0.3, vibrato: 5 });
    s.tone(o, { seconds: 1.4, wave: 'sawtooth', freq: 82, endFreq: 165, gain: 0.2, attack: 0.3, vibrato: 5 });
  },
  // M7: she dies: a long falling scream into a rumble.
  witchDeath(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, pos?.range);
    s.tone(o, { seconds: 2.4, wave: 'sawtooth', freq: 1100, endFreq: 90, gain: 0.25, attack: 0.02, vibrato: 16 });
    s.noiseBurst(o, { seconds: 2.6, freq: 1200, endFreq: 80, gain: 0.4, attack: 0.1 });
  },
  // M7 step 3, traps. A snare snaps shut: a crack and a creak of rope.
  snare(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 2000, gain: 0.8 });
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 140, endFreq: 95, gain: 0.18, attack: 0.05, vibrato: 12 });
  },
  // Tearing free of it.
  snareBreak(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 1400, endFreq: 600, q: 1.5, gain: 0.6 });
  },
  // Session 16: a paper picked up, a page turned: a dry rustle.
  paper(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.12, type: 'highpass', freq: 3500, gain: 0.25 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.18, type: 'bandpass', freq: 2400, endFreq: 1600, q: 0.8, gain: 0.22 }), 70);
  },
  // An alarm charm's bones clattering.
  charmRattle(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 60);
    for (let i = 0; i < 9; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.05, wave: 'square', freq: 700 + Math.random() * 900, gain: 0.18 }), i * 70 + Math.random() * 40);
  },
  // Inside a totem's ring: a sour sizzle.
  totemBurn(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.noiseBurst(o, { seconds: 0.3, type: 'highpass', freq: 3000, gain: 0.35 });
    s.tone(o, { seconds: 0.3, wave: 'square', freq: 220, endFreq: 200, gain: 0.08, vibrato: 30 });
  },
  // A totem or charm shot apart.
  trapBreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.2, freq: 1800, endFreq: 300, gain: 0.6 });
    s.tone(o, { seconds: 0.6, wave: 'triangle', freq: 600, endFreq: 150, gain: 0.15 });
  },
  // ---- Session 26: Junie taken, the Caller ----
  // The Mothman's last strike takes the radio on Tom's chest: a crunch of
  // plastic, a squeal of feedback, then static that thins away to nothing.
  radioSmash(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.22, freq: 2600, endFreq: 500, gain: 0.85, attack: 0.001 });
    s.tone(o, { seconds: 0.5, wave: 'square', freq: 2900, endFreq: 1200, gain: 0.07, attack: 0.002 });
    s.noiseBurst(o, { seconds: 2.6, type: 'bandpass', freq: 1900, endFreq: 900, q: 0.9, gain: 0.3, attack: 0.05 });
  },
  // The Caller on the radio: no crackle. The line opens on a hush, and a
  // breath, too close to the microphone.
  callerOpen(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 520, endFreq: 380, q: 2.2, gain: 0.22, attack: 0.35 });
    s.tone(o, { seconds: 1.2, wave: 'sine', freq: 58, endFreq: 52, gain: 0.08, attack: 0.3 });
  },
  // The Caller close by, in the open (no radio): the breath alone, and the cold hum under it.
  callerNear(s) {
    const o = s.out(undefined, undefined, 0.4);
    s.tone(o, { seconds: 1.6, wave: 'sine', freq: 46, endFreq: 41, gain: 0.1, attack: 0.4 });
  },
  // A voice from the trees: the Caller calling Tom from a direction. Session 33 (Aaron: static here too,
  // "we're going for creepy"): a handset's hiss with nobody holding it, keyed in the shape of a name
  // ("To-om"), panned to where it comes from, carrying a long way. pos.pitch: whose voice (a child's is thinner).
  callerVoice(s, pos) {
    s.staticCall(s.out(pos?.x, pos?.z, 0.8, pos?.range ?? 110), pos?.pitch ?? 1, true);
  },
  // Session 33: the small alien power cell landing in the leaves by the grey: a soft thud, then a thin glassy
  // ring that hangs a moment (it's still humming).
  cellDrop(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 40);
    s.noiseBurst(o, { seconds: 0.09, freq: 900, endFreq: 200, gain: 0.35 });
    s.tone(o, { seconds: 1.3, wave: 'sine', freq: 2093, endFreq: 2080, gain: 0.07, attack: 0.004 });
    s.tone(o, { seconds: 0.9, wave: 'sine', freq: 3136, endFreq: 3120, gain: 0.03, attack: 0.004 });
  },
  // The bell in the old church's ruined steeple: one dull, cracked note
  // (a struck pot more than a bell), as if something brushed it.
  crackedBell(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 160);
    s.tone(o, { seconds: 3.2, wave: 'triangle', freq: 196, endFreq: 188, gain: 0.2, attack: 0.004 });
    s.tone(o, { seconds: 1.4, wave: 'square', freq: 493, endFreq: 470, gain: 0.025, attack: 0.004 });
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 1400, q: 2, gain: 0.25 });
  },
  // Wind through a clearing: a slow swell of filtered noise, rising and falling away.
  windGust(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 3.6, type: 'bandpass', freq: 380, endFreq: 260, q: 0.6, gain: 0.22, attack: 1.4 });
  },
  // The stairs in the woods: a thin, high, too-steady tone, as if something were ringing a glass far off.
  stairsHum(s) {
    const o = s.out(undefined, undefined, 0.35);
    s.tone(o, { seconds: 3.4, wave: 'sine', freq: 1318, endFreq: 1312, gain: 0.05, attack: 1.2 });
    s.tone(o, { seconds: 3.4, wave: 'sine', freq: 1975, endFreq: 1983, gain: 0.025, attack: 1.4 });
  },
  // A stair taking Tom's weight: a house's creak at night.
  stairCreak(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.tone(o, { seconds: 0.35, wave: 'sawtooth', freq: 140 + Math.random() * 40, endFreq: 95, gain: 0.05, attack: 0.04 });
    s.noiseBurst(o, { seconds: 0.25, type: 'bandpass', freq: 700, endFreq: 420, q: 4, gain: 0.18, attack: 0.03 });
  },
  // ---- Milo's barn ----
  // A knife leaving his hand: a short whip of air.
  knifeThrow(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 40);
    s.noiseBurst(o, { seconds: 0.18, type: 'bandpass', freq: 2400, endFreq: 900, q: 2, gain: 0.35, attack: 0.01 });
  },
  // Each knife hums a note as it flies (the story): pos.note 0, 1, 2 rising, a little out of tune.
  knifeHum(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 40);
    const notes = [392, 494, 587];
    const f = notes[Math.max(0, Math.min(2, pos?.note ?? 0))];
    s.tone(o, { seconds: 0.5, wave: 'sine', freq: f * 0.98, endFreq: f * 1.01, gain: 0.12, attack: 0.04, vibrato: 6 });
    s.tone(o, { seconds: 0.5, wave: 'triangle', freq: f * 2, endFreq: f * 2.02, gain: 0.03, attack: 0.05 });
  },
  // Into the board: a hard wooden thunk and the blade's shiver.
  knifeThunk(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 50);
    s.noiseBurst(o, { seconds: 0.08, freq: 900, endFreq: 200, gain: 0.7, attack: 0.001 });
    s.tone(o, { seconds: 0.35, wave: 'triangle', freq: 1250, endFreq: 1190, gain: 0.05, attack: 0.002, vibrato: 18 });
  },
  // A bullet knocked aside with a knife: a bright clang and a whine.
  knifeDeflect(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 80);
    s.tone(o, { seconds: 0.6, wave: 'square', freq: 1800, endFreq: 1700, gain: 0.06, attack: 0.001 });
    s.tone(o, { seconds: 0.25, wave: 'triangle', freq: 3600, endFreq: 1400, gain: 0.08, attack: 0.002 });
    s.noiseBurst(o, { seconds: 0.06, type: 'highpass', freq: 3000, gain: 0.5, attack: 0.001 });
  },
  // A car dragged round on dead tyres: a long metal groan and grit.
  carGroan(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 70);
    s.tone(o, { seconds: 1.3, wave: 'sawtooth', freq: 70, endFreq: 52, gain: 0.08, attack: 0.1, vibrato: 3 });
    s.noiseBurst(o, { seconds: 1.3, type: 'bandpass', freq: 500, endFreq: 260, q: 1.2, gain: 0.25, attack: 0.1 });
  },
  // His chuckle: wet, rounded, bouncing (the story): quick falling notes.
  miloChuckle(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 40);
    for (let i = 0; i < 5; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.11, wave: 'sine', freq: 620 - i * 40, endFreq: 520 - i * 40, gain: 0.1, attack: 0.01, vibrato: 25 }), i * 120);
  },
  // The calliope horn: the first four notes of his tune, wheezy.
  calliope(s) {
    const o = s.out(undefined, undefined, 0.5);
    [523, 659, 784, 659].forEach((f, i) => setTimeout(() => s.ready && (s.tone(o, { seconds: 0.26, wave: 'square', freq: f, gain: 0.05, attack: 0.02, vibrato: 5 }), s.tone(o, { seconds: 0.26, wave: 'sine', freq: f * 2, gain: 0.03, attack: 0.02 })), i * 230));
  },
  // Thrown out: a heave and the dirt.
  thrownOut(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.4, freq: 300, endFreq: 80, gain: 0.7, attack: 0.005 });
  },
  // The capsule's lid coming off: a corroded scrape and a seal giving.
  capsuleOpen(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 30);
    s.noiseBurst(o, { seconds: 0.7, type: 'bandpass', freq: 1200, endFreq: 700, q: 2.5, gain: 0.4, attack: 0.05 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.35, freq: 600, endFreq: 150, gain: 0.5, attack: 0.002 }), 700);
  },
  // The shovel's blade hits something that isn't stone: hollow tin.
  capsuleClunk(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 30);
    s.tone(o, { seconds: 0.4, wave: 'triangle', freq: 340, endFreq: 260, gain: 0.25, attack: 0.002 });
    s.noiseBurst(o, { seconds: 0.12, freq: 1800, endFreq: 400, gain: 0.4 });
  },
  // M7 step 6: the defeat screen's radio static.
  radioStatic(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 1.4, type: 'bandpass', freq: 1700, endFreq: 1300, q: 0.8, gain: 0.28, attack: 0.2 });
  },
  // ---- the experimental vehicles (the ute, the alien quad) ----
  horn(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 140);
    s.tone(o, { seconds: 0.55, wave: 'square', freq: 392, gain: 0.18, attack: 0.02 });
    s.tone(o, { seconds: 0.55, wave: 'square', freq: 466, gain: 0.14, attack: 0.02 });
  },
  carCrash(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.35, freq: 1400, endFreq: 120, gain: 0.8 });
    s.tone(o, { seconds: 0.3, freq: 80, endFreq: 40, gain: 0.6 });
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 2600, q: 4, gain: 0.15, attack: 0.03 });
  },
  gearShift(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.35);
    s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: 900, q: 2, gain: 0.4 });
    s.tone(o, { seconds: 0.08, freq: 160, endFreq: 110, gain: 0.25 });
  },
  uteGun(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.1, 220);
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2400, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.32, freq: 2800, endFreq: 160, gain: 1.0 });
    s.tone(o, { seconds: 0.18, wave: 'square', freq: 58, endFreq: 34, gain: 0.55 });
  },
  gunHot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds: 1.6, type: 'highpass', freq: 3500, endFreq: 5000, gain: 0.35, attack: 0.05 });
    s.tone(o, { seconds: 0.25, wave: 'square', freq: 180, endFreq: 120, gain: 0.15 });
  },
  gunCool(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 1200, q: 3, gain: 0.4 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.08, type: 'bandpass', freq: 800, q: 3, gain: 0.4 }), 110);
  },
  brass(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.25);
    s.tone(o, { seconds: 0.12, wave: 'triangle', freq: 3200 + Math.random() * 1500, endFreq: 2600, gain: 0.12 });
  },
  wiper(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.3);
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 700, endFreq: 500, q: 2, gain: 0.12, attack: 0.15 });
  },
  alienHum(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.tone(o, { seconds: 1.0, wave: 'sine', freq: 90, endFreq: 420, gain: 0.3, attack: 0.1, vibrato: 12 });
    s.tone(o, { seconds: 0.8, wave: 'triangle', freq: 880, endFreq: 1760, gain: 0.06, attack: 0.3 });
  },
  boost(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 1.2, type: 'bandpass', freq: 400, endFreq: 3000, q: 1.2, gain: 0.7, attack: 0.02 });
    s.tone(o, { seconds: 0.9, wave: 'sawtooth', freq: 110, endFreq: 660, gain: 0.25, attack: 0.02 });
    s.tone(o, { seconds: 0.25, freq: 60, endFreq: 30, gain: 0.6 });
  },
  boostEnd(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.noiseBurst(o, { seconds: 0.7, type: 'bandpass', freq: 2000, endFreq: 300, q: 1, gain: 0.3 });
  },
  // Dec 22: the alien shield and flit (combat/AlienShield.js): the grey's own, close to. (pos: the elite's, over there.)
  shieldUp(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.tone(o, { seconds: 0.45, wave: 'sine', freq: 140, endFreq: 420, gain: 0.3, attack: 0.03, vibrato: 14 });
    s.noiseBurst(o, { seconds: 0.35, type: 'bandpass', freq: 900, endFreq: 3200, q: 2, gain: 0.16, attack: 0.04 });
  },
  shieldDown(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.4);
    s.tone(o, { seconds: 0.4, wave: 'sine', freq: 400, endFreq: 110, gain: 0.26, vibrato: 10 });
  },
  shieldHit(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.tone(o, { seconds: 0.22, wave: 'sine', freq: 620, endFreq: 170, gain: 0.35 });
    s.noiseBurst(o, { seconds: 0.18, type: 'highpass', freq: 2600, gain: 0.22 });
    s.tone(o, { seconds: 0.12, wave: 'sine', freq: 90, endFreq: 45, gain: 0.5 });
  },
  shieldBurst(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.55, type: 'highpass', freq: 5200, endFreq: 1500, gain: 0.45 });
    s.tone(o, { seconds: 0.6, wave: 'sawtooth', freq: 900, endFreq: 60, gain: 0.2 });
    s.tone(o, { seconds: 0.3, wave: 'sine', freq: 80, endFreq: 30, gain: 0.7 });
  },
  flit(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.42, type: 'bandpass', freq: 500, endFreq: 3600, q: 1.1, gain: 0.55, attack: 0.02 });
    s.tone(o, { seconds: 0.36, wave: 'sawtooth', freq: 130, endFreq: 760, gain: 0.16, attack: 0.02 });
    s.tone(o, { seconds: 0.22, wave: 'sine', freq: 70, endFreq: 32, gain: 0.7 });
  },
  // The mothership's elite (encounters/shipElite.js). It lands: a great weight on a steel deck, and the deck ringing.
  eliteLand(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.2);
    s.tone(o, { seconds: 0.55, freq: 62, endFreq: 26, gain: 1.1 });
    s.noiseBurst(o, { seconds: 0.3, type: 'lowpass', freq: 1400, endFreq: 160, gain: 0.8, attack: 0.003 });
    s.tone(o, { seconds: 1.3, wave: 'triangle', freq: 173, endFreq: 168, gain: 0.22 });
    s.tone(o, { seconds: 0.9, wave: 'triangle', freq: 411, endFreq: 402, gain: 0.1 });
  },
  // It winds up to run him down: climbing the whole way, and cut off as it goes. opts.seconds: how long that is.
  eliteWind(s, pos, { seconds = 0.7 } = {}) {
    const o = s.out(pos?.x, pos?.z, 1.1);
    s.tone(o, { seconds, wave: 'sawtooth', freq: 85, endFreq: 980, gain: 0.3, attack: seconds * 0.9, vibrato: 10 });
    s.tone(o, { seconds, wave: 'sine', freq: 170, endFreq: 1960, gain: 0.22, attack: seconds * 0.9 });
    s.noiseBurst(o, { seconds, type: 'bandpass', freq: 400, endFreq: 5200, q: 1.6, gain: 0.35, attack: seconds * 0.9 });
  },
  boostReady(s) {
    const o = s.out(undefined, undefined, 0.3);
    s.tone(o, { seconds: 0.12, wave: 'sine', freq: 880, gain: 0.25 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.2, wave: 'sine', freq: 1320, gain: 0.25 }), 110);
  },
  plasmaShot(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.tone(o, { seconds: 0.22, wave: 'sawtooth', freq: 1400, endFreq: 180, gain: 0.25 });
    s.tone(o, { seconds: 0.16, wave: 'sine', freq: 300, endFreq: 90, gain: 0.35 });
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 4000, gain: 0.2 });
  },
  plasmaCharge(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.tone(o, { seconds: 1.15, wave: 'sawtooth', freq: 120, endFreq: 960, gain: 0.16, attack: 0.08, vibrato: 18 });
    s.tone(o, { seconds: 1.15, wave: 'sine', freq: 240, endFreq: 1920, gain: 0.1, attack: 0.1 });
  },
  plasmaOrb(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.tone(o, { seconds: 0.6, wave: 'sawtooth', freq: 700, endFreq: 70, gain: 0.35 });
    s.tone(o, { seconds: 0.5, wave: 'sine', freq: 140, endFreq: 40, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.4, freq: 3000, endFreq: 300, gain: 0.4 });
  },
  plasmaFizzle(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.4);
    s.noiseBurst(o, { seconds: 0.35, type: 'highpass', freq: 2500, endFreq: 6000, gain: 0.25 });
  },
  plasmaEmpty(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.3);
    s.tone(o, { seconds: 0.08, wave: 'square', freq: 220, endFreq: 180, gain: 0.15 });
  },
  plasmaBurst(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 90);
    s.noiseBurst(o, { seconds: 0.4, type: 'bandpass', freq: 1800, endFreq: 200, q: 0.8, gain: 0.7 });
    s.tone(o, { seconds: 0.3, wave: 'sine', freq: 520, endFreq: 60, gain: 0.35 });
  },
  plasmaBoom(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.3, 160);
    s.noiseBurst(o, { seconds: 1.4, freq: 2200, endFreq: 70, gain: 1.1, attack: 0.005 });
    s.tone(o, { seconds: 1.1, wave: 'sawtooth', freq: 300, endFreq: 30, gain: 0.45 });
    s.tone(o, { seconds: 0.9, wave: 'sine', freq: 90, endFreq: 25, gain: 0.9 });
  },
  // ---- the dozer ----
  // Dec 27: the ute's bad starter (opts.seconds of it turning over), an engine missing, and one dying.
  uteCrank(s, pos, { seconds = 1.3 } = {}) {
    const o = s.out(pos?.x, pos?.z, 0.9, 120);
    s.tone(o, { seconds, wave: 'sawtooth', freq: 236, endFreq: 188, gain: 0.05, attack: 0.05, vibrato: 16 });
    for (let t = 0, i = 0; t < seconds - 0.08; t += 0.135 + 0.012 * (i++ % 3)) {
      s.tone(o, { seconds: 0.12, wave: 'sawtooth', freq: 74, endFreq: 46, gain: 0.32, attack: 0.012, delay: t });
      s.noiseBurst(o, { seconds: 0.09, type: 'bandpass', freq: 420, endFreq: 260, q: 1.6, gain: 0.32, attack: 0.008, delay: t });
    }
  },
  engineMiss(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 90);
    s.noiseBurst(o, { seconds: 0.16, freq: 520, endFreq: 140, gain: 0.55, attack: 0.004 });
    s.tone(o, { seconds: 0.2, wave: 'sawtooth', freq: 58, endFreq: 26, gain: 0.35 });
  },
  engineDies(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 120);
    s.tone(o, { seconds: 1.3, wave: 'sawtooth', freq: 44, endFreq: 20, gain: 0.34, attack: 0.02, vibrato: 7 });
    for (const [t, g] of [[0, 0.6], [0.26, 0.45], [0.62, 0.38], [1.15, 0.22]]) s.noiseBurst(o, { seconds: 0.2, freq: 460, endFreq: 110, gain: g, attack: 0.006, delay: t });
    s.noiseBurst(o, { seconds: 1.1, type: 'highpass', freq: 3800, endFreq: 5200, gain: 0.045, attack: 0.2, delay: 1.5 }); // (ticking, cooling)
  },
  dozerStart(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 200);
    s.tone(o, { seconds: 1.4, wave: 'sawtooth', freq: 30, endFreq: 18, gain: 0.4, attack: 0.15 });
    s.noiseBurst(o, { seconds: 1.2, freq: 500, endFreq: 120, gain: 0.5, attack: 0.1 });
  },
  dozerHorn(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 200);
    s.tone(o, { seconds: 0.8, wave: 'square', freq: 196, gain: 0.2, attack: 0.03 });
    s.tone(o, { seconds: 0.8, wave: 'sawtooth', freq: 247, gain: 0.12, attack: 0.03 });
  },
  hydraulic(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.tone(o, { seconds: 0.6, wave: 'sawtooth', freq: 260, endFreq: 330, gain: 0.06, attack: 0.08, vibrato: 6 });
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 2400, q: 2, gain: 0.1, attack: 0.05 });
  },
  trackClank(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.35, 90);
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1300 + Math.random() * 500, q: 5, gain: 0.5 });
    s.tone(o, { seconds: 0.06, wave: 'square', freq: 120, endFreq: 90, gain: 0.12 });
  },
  treeCreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.tone(o, { seconds: 0.4, wave: 'sawtooth', freq: 90 + Math.random() * 40, endFreq: 140, gain: 0.12, attack: 0.1, vibrato: 25 });
  },
  treeCrack(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 160);
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 1800, gain: 1 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 900, endFreq: 300, q: 1, gain: 0.5 }), 60);
  },
  // Session 25: the dozer's blade breaks a rock apart: a crack, a grinding crunch, stones settling.
  rockBreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 120);
    s.noiseBurst(o, { seconds: 0.12, type: 'highpass', freq: 2200, endFreq: 1200, gain: 0.7, attack: 0.002 });
    s.noiseBurst(o, { seconds: 0.6, freq: 900, endFreq: 140, gain: 0.7, attack: 0.01 });
    s.tone(o, { seconds: 0.35, freq: 70, endFreq: 38, gain: 0.6 });
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 3200, endFreq: 1800, q: 2, gain: 0.12, attack: 0.25 });
  },
  treeFall(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1.2, pos?.range ?? 140);
    s.noiseBurst(o, { seconds: 1.0, freq: 1600, endFreq: 80, gain: 0.8, attack: 0.01 });
    s.tone(o, { seconds: 0.7, freq: 55, endFreq: 28, gain: 0.9 });
  },
  scrape(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.noiseBurst(o, { seconds: 0.4, type: 'bandpass', freq: 2200 + Math.random() * 800, q: 6, gain: 0.35, attack: 0.03 });
    s.tone(o, { seconds: 0.35, wave: 'sawtooth', freq: 700 + Math.random() * 300, endFreq: 500, gain: 0.04 });
  },
  crunch(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.18, freq: 1500, endFreq: 200, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.08, type: 'highpass', freq: 3000, gain: 0.4 });
    s.tone(o, { seconds: 0.15, freq: 90, endFreq: 50, gain: 0.5 });
  },
  winchFire(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.noiseBurst(o, { seconds: 0.25, type: 'highpass', freq: 2500, endFreq: 800, gain: 0.4 });
    s.tone(o, { seconds: 0.3, wave: 'sawtooth', freq: 600, endFreq: 150, gain: 0.08 });
  },
  winchClunk(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.tone(o, { seconds: 0.12, wave: 'square', freq: 180, endFreq: 90, gain: 0.3 });
    s.noiseBurst(o, { seconds: 0.08, type: 'bandpass', freq: 1500, q: 3, gain: 0.5 });
  },
  winchReel(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.3);
    s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 2800, q: 6, gain: 0.5 });
  },
  winchRelease(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.tone(o, { seconds: 0.25, wave: 'triangle', freq: 400, endFreq: 900, gain: 0.12 });
  },
  winchSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.12, type: 'highpass', freq: 3500, gain: 1 });
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 900, endFreq: 60, gain: 0.2 });
  },
  // Session 27: the railroad spike maul. A heavy, slow whoosh (low, rising late as it drops).
  maulSwing(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 220, endFreq: 900, q: 1.2, gain: 0.55, attack: 0.3 });
    s.tone(o, { seconds: 0.4, wave: 'sine', freq: 70, endFreq: 110, gain: 0.12, attack: 0.3 });
  },
  // Iron into a body: a deep thunk and the crunch under it.
  maulHit(s) {
    const o = s.out();
    s.tone(o, { seconds: 0.3, freq: 110, endFreq: 42, gain: 1 });
    s.noiseBurst(o, { seconds: 0.12, type: 'lowpass', freq: 900, endFreq: 300, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 2400, q: 2, gain: 0.5 }); // the crack
  },
  // One it drops: the same, wetter and heavier, a second crunch after.
  maulKill(s) {
    const o = s.out();
    s.tone(o, { seconds: 0.4, freq: 95, endFreq: 35, gain: 1.1 });
    s.noiseBurst(o, { seconds: 0.18, type: 'lowpass', freq: 1100, endFreq: 200, gain: 1 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 700, q: 1.5, gain: 0.6 }), 70);
  },
  // Its head into the ground: a dull thump, dirt.
  maulThud(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.tone(o, { seconds: 0.25, freq: 75, endFreq: 38, gain: 0.8 });
    s.noiseBurst(o, { seconds: 0.2, type: 'lowpass', freq: 500, endFreq: 120, gain: 0.6 });
  },
  // Wrenched out of the tie it's been driven into for a century: a creak, a scrape, a pop.
  maulPull(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 140, endFreq: 95, gain: 0.08, attack: 0.2 });
    s.noiseBurst(o, { seconds: 0.6, type: 'bandpass', freq: 600, endFreq: 1400, q: 2, gain: 0.4, attack: 0.2 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.08, type: 'lowpass', freq: 800, gain: 0.8 }), 650);
  },
  // Iron on old iron: a ringing clang, a rattle (the powder store's bar; the cowcatcher's bolts).
  ironClang(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.tone(o, { seconds: 1.1, wave: 'triangle', freq: 640, endFreq: 610, gain: 0.25 });
    s.tone(o, { seconds: 0.9, wave: 'triangle', freq: 1510, endFreq: 1480, gain: 0.1 });
    s.noiseBurst(o, { seconds: 0.06, type: 'highpass', freq: 2500, gain: 0.7 });
  },
  // A rusted bolt shearing.
  boltSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 3000, gain: 0.9 });
    s.tone(o, { seconds: 0.3, wave: 'square', freq: 900, endFreq: 300, gain: 0.08 });
  },
  // Session 27: the old train in the cut, ticking and groaning as if it were cooling, a hundred and
  // twenty years cold: a low metal groan and a few ticks.
  trainCreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 60);
    s.tone(o, { seconds: 1.4, wave: 'sawtooth', freq: 62 + Math.random() * 20, endFreq: 48, gain: 0.07, attack: 0.4 }); // cosmetic only
    s.noiseBurst(o, { seconds: 1.1, type: 'bandpass', freq: 320, endFreq: 240, q: 4, gain: 0.25, attack: 0.3 });
    for (let i = 0; i < 3; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 2600, q: 5, gain: 0.3 }), 900 + i * (180 + Math.random() * 200));
  },
  // The dead coming up out of the ballast: stones shifting, a long groan under them.
  ballastShift(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.9, type: 'lowpass', freq: 700, endFreq: 200, gain: 0.7, attack: 0.1 });
    for (let i = 0; i < 5; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1500 + Math.random() * 900, q: 3, gain: 0.4 }), i * 140);
  },
  // Session 27: dynamite. A match struck on a box: a scrape, the flare catching.
  matchStrike(s) {
    const o = s.out(undefined, undefined, 0.7);
    s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 3200, endFreq: 1800, q: 1.2, gain: 0.6 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.35, type: 'bandpass', freq: 900, endFreq: 1500, q: 0.8, gain: 0.45, attack: 0.03 }), 110);
  },
  // The fuse burning: a fizzing hiss (and a faster, higher one near the end).
  fuseHiss(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.4), { seconds: 0.45, type: 'bandpass', freq: 5200, endFreq: 4800, q: 2.5, gain: 0.35, attack: 0.02 });
  },
  fuseHissFast(s) {
    const o = s.out(undefined, undefined, 0.55);
    s.noiseBurst(o, { seconds: 0.2, type: 'bandpass', freq: 6800, endFreq: 7400, q: 3, gain: 0.5, attack: 0.01 });
    s.tone(o, { seconds: 0.08, wave: 'square', freq: 1800, gain: 0.03 }); // the crackle
  },
  // The throw: a quick whoosh off the hand.
  dynamiteThrow(s) {
    s.noiseBurst(s.out(undefined, undefined, 0.5), { seconds: 0.2, type: 'bandpass', freq: 700, endFreq: 1800, q: 1.4, gain: 0.5, attack: 0.02 });
  },
  // A stick landing and bouncing: a light wooden knock.
  stickBounce(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5);
    s.tone(o, { seconds: 0.06, wave: 'triangle', freq: 420, endFreq: 260, gain: 0.25 });
    s.noiseBurst(o, { seconds: 0.04, type: 'bandpass', freq: 1400, q: 2, gain: 0.3 });
  },
  // Session 28: the sawmill. A loose sheet of roofing tin lifting in the wind and slapping back down.
  tinBang(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 70);
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 900, endFreq: 500, q: 3, gain: 0.25, attack: 0.25 }); // the creak up
    setTimeout(() => {
      if (!s.ready) return;
      s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 1700, q: 2, gain: 0.8 });
      s.tone(o, { seconds: 0.5, wave: 'triangle', freq: 310, endFreq: 280, gain: 0.12 });
    }, 520);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1500, q: 2, gain: 0.35 }), 760); // and the bounce
  },
  // Flies, where the dead have lain a while: a thin wavering whine, close.
  flies(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 14);
    s.tone(o, { seconds: 2.4, wave: 'sawtooth', freq: 205, endFreq: 190, gain: 0.02, attack: 0.5, vibrato: 14 });
    s.tone(o, { seconds: 1.9, wave: 'sawtooth', freq: 241, endFreq: 262, gain: 0.014, attack: 0.7, vibrato: 9 });
  },
  // The agents' car radio: a squelch tail, static, a carrier whine under a voice that isn't a person.
  carRadio(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 30);
    s.noiseBurst(o, { seconds: 0.12, type: 'highpass', freq: 3000, gain: 0.5 });
    s.noiseBurst(o, { seconds: 3.4, type: 'bandpass', freq: 2100, q: 0.8, gain: 0.12, attack: 0.1 });
    s.tone(o, { seconds: 3.2, wave: 'sine', freq: 1010, endFreq: 1004, gain: 0.02, attack: 0.2 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.1, type: 'highpass', freq: 3000, gain: 0.45 }), 3350);
  },
  // Something moving under a roped tarp: stiff plastic crackling, a rope drawn tight.
  tarpShift(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    for (let i = 0; i < 6; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.09, type: 'highpass', freq: 2400 + Math.random() * 1800, gain: 0.4 }), i * (90 + Math.random() * 80)); // cosmetic only
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 180, endFreq: 240, gain: 0.05, attack: 0.2 }), 300);
  },
  // The head saw struck: sixty inches of plate ringing like a cracked gong, a long time.
  sawRing(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 90);
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2200, gain: 0.8 });
    s.tone(o, { seconds: 2.6, wave: 'triangle', freq: 392, endFreq: 388, gain: 0.2, vibrato: 3 });
    s.tone(o, { seconds: 2.0, wave: 'sine', freq: 1043, endFreq: 1036, gain: 0.09 });
    s.tone(o, { seconds: 1.4, wave: 'sine', freq: 1702, endFreq: 1690, gain: 0.05 });
  },
  // It comes off the arbor: the ring cut short as its edge meets the floor, and it settles round like a dropped coin.
  sawOff(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 90);
    s.tone(o, { seconds: 0.5, wave: 'triangle', freq: 392, endFreq: 380, gain: 0.22 });
    setTimeout(() => {
      if (!s.ready) return;
      s.noiseBurst(o, { seconds: 0.14, type: 'lowpass', freq: 500, gain: 0.9 });
      for (let i = 0; i < 9; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.09, wave: 'triangle', freq: 500 + i * 22, gain: 0.14 - i * 0.012 }), i * (150 - i * 12));
    }, 480);
  },
  // Session 28: the chainsaw. The trigger squeezed: the revs climbing out of the idle.
  chainsawRev(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.tone(o, { seconds: 0.4, wave: 'sawtooth', freq: 70, endFreq: 240, gain: 0.07, attack: 0.03 });
    s.noiseBurst(o, { seconds: 0.35, type: 'bandpass', freq: 900, endFreq: 2600, q: 1.5, gain: 0.3, attack: 0.05 });
  },
  // The chain in something that isn't wood: a wet tearing under the engine.
  chainsawBite(s) {
    const o = s.out(undefined, undefined, 0.6);
    s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 500 + Math.random() * 500, endFreq: 260, q: 1.2, gain: 0.7, attack: 0.01 }); // cosmetic only
    s.tone(o, { seconds: 0.12, wave: 'square', freq: 96, endFreq: 60, gain: 0.08 });
  },
  // It finishes one: the chain through and out, the revs jumping free.
  chainsawKill(s) {
    const o = s.out(undefined, undefined, 0.75);
    s.noiseBurst(o, { seconds: 0.3, type: 'lowpass', freq: 900, endFreq: 180, gain: 0.8 });
    s.tone(o, { seconds: 0.22, wave: 'sawtooth', freq: 150, endFreq: 260, gain: 0.07 });
  },
  // Running hot: the note going thin, a tick-tick of metal.
  chainsawHot(s) {
    const o = s.out(undefined, undefined, 0.5);
    for (let i = 0; i < 4; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.04, wave: 'triangle', freq: 2400 - i * 120, gain: 0.12 }), i * 110);
  },
  // Too hot: it coughs twice, chokes and dies, and the heat ticks out of it.
  chainsawStall(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 130, endFreq: 28, gain: 0.14 });
    for (const t of [120, 300]) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.09, type: 'lowpass', freq: 500, gain: 0.7 }), t);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 1.2, type: 'highpass', freq: 5200, gain: 0.16, attack: 0.1 }), 480); // the hiss off the bar
    for (let i = 0; i < 5; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.03, wave: 'triangle', freq: 1900 + Math.random() * 500, gain: 0.08 }), 700 + i * 260);
  },
  // The trigger on a stalled saw: the starter turning over on nothing.
  chainsawDead(s) {
    const o = s.out(undefined, undefined, 0.6);
    for (let i = 0; i < 3; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 380, q: 2, gain: 0.5 }), i * 90);
  },
  // Cool enough: it catches again.
  chainsawReady(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 420, q: 2, gain: 0.45 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.25, wave: 'sawtooth', freq: 40, endFreq: 62, gain: 0.1, attack: 0.02 }), 110);
  },
  // Worked out of what it was left in.
  chainsawPull(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    s.noiseBurst(o, { seconds: 0.5, type: 'lowpass', freq: 600, endFreq: 220, gain: 0.7, attack: 0.08 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 1300, q: 2, gain: 0.4 }), 430);
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.2, wave: 'triangle', freq: 300, endFreq: 180, gain: 0.12 }), 520);
  },
  // The workbench: a round file down each tooth, one stroke.
  fileStroke(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.noiseBurst(o, { seconds: 0.22, type: 'bandpass', freq: 3400, endFreq: 4600, q: 3.5, gain: 0.45, attack: 0.02 });
    s.tone(o, { seconds: 0.2, wave: 'triangle', freq: 1250, endFreq: 1400, gain: 0.03 });
  },
  // The edge done: the chain run round the bar by hand, a ring off the vise.
  sharpened(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    for (let i = 0; i < 6; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.025, wave: 'square', freq: 2100, gain: 0.06 }), i * 45);
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.7, wave: 'triangle', freq: 1760, endFreq: 1740, gain: 0.1 }), 330);
  },
  // Session 29: the moonshiners' holler's traps. A stump gun going off down its line: a shotgun's
  // blast out in the open, the holler's walls throwing it back twice.
  trapGun(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 120);
    s.noiseBurst(o, { seconds: 0.6, freq: 2400, endFreq: 140, gain: 1 });
    s.tone(o, { seconds: 0.35, freq: 72, endFreq: 30, gain: 0.9 });
    for (const [t, g] of [[260, 0.3], [520, 0.14]]) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.45, freq: 900, endFreq: 120, gain: g }), t);
  },
  // Tin cans on a wire, jerked: a clatter that keeps going, bright and tinny.
  cansRattle(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 90);
    for (let i = 0; i < 14; i++) {
      setTimeout(() => {
        if (!s.ready) return;
        s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 2600 + Math.random() * 2400, q: 6, gain: 0.5 - i * 0.025 });
        s.tone(o, { seconds: 0.08, wave: 'triangle', freq: 1300 + Math.random() * 900, gain: 0.06 });
      }, i * (55 + Math.random() * 70)); // cosmetic only
    }
  },
  // A bear trap's jaws slamming: an iron clack and the spring's twang.
  bearSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 40);
    s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1900, q: 3, gain: 1 });
    s.tone(o, { seconds: 0.4, wave: 'triangle', freq: 560, endFreq: 510, gain: 0.18, vibrato: 18 });
    s.tone(o, { seconds: 0.12, freq: 120, endFreq: 70, gain: 0.5 });
  },
  // A sapling whipping upright: a swish rising, then the cord snapping tight.
  snareWhip(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 40);
    s.noiseBurst(o, { seconds: 0.28, type: 'bandpass', freq: 700, endFreq: 3200, q: 1.2, gain: 0.6, attack: 0.05 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.06, type: 'highpass', freq: 2000, gain: 0.7 }), 260);
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.5, wave: 'sine', freq: 140, endFreq: 120, gain: 0.08, vibrato: 6 }), 280);
  },
  // The wire cutters through a line: a small hard snip.
  wireSnip(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 16);
    s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 4200, gain: 0.7 });
    s.tone(o, { seconds: 0.05, wave: 'square', freq: 2400, endFreq: 1800, gain: 0.05 });
  },
  // A peg pulled, a trap prised open: wood creaking, then giving.
  trapPeg(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 18);
    s.noiseBurst(o, { seconds: 0.3, type: 'bandpass', freq: 600, endFreq: 900, q: 4, gain: 0.3, attack: 0.15 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.06, type: 'lowpass', freq: 900, gain: 0.6 }), 310);
  },
  // The cans on their wire stirring in the wind: a tick or two, far off.
  cansTick(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 40);
    for (let i = 0; i < 3; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.06, wave: 'triangle', freq: 1500 + i * 230, gain: 0.05 }), i * 180);
  },
  // The still at a boil: a low bubbling in the pot, the cap ticking with the heat.
  stillBoil(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6, 26);
    for (let i = 0; i < 7; i++) setTimeout(() => s.ready && s.tone(o, { seconds: 0.12, wave: 'sine', freq: 90 + Math.random() * 70, endFreq: 150 + Math.random() * 60, gain: 0.09 }), i * (110 + Math.random() * 120)); // cosmetic only
    s.noiseBurst(o, { seconds: 1.2, type: 'lowpass', freq: 400, gain: 0.08, attack: 0.3 });
  },
  // A gout of steam: a hard hiss out of a valve.
  steamHiss(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 40);
    s.noiseBurst(o, { seconds: 1.4, type: 'highpass', freq: 3000, endFreq: 1800, gain: 0.7, attack: 0.02 });
  },
  // A valve wheel turned against its stiffness: a squeal and a clunk home.
  valveTurn(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 20);
    s.tone(o, { seconds: 0.4, wave: 'sawtooth', freq: 620, endFreq: 760, gain: 0.04, attack: 0.1 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 800, q: 3, gain: 0.5 }), 400);
  },
  // Session 30 (the mineshaft). The headframe working in the wind: a long timber groan, a cable ticking.
  frameCreak(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 60);
    s.tone(o, { seconds: 1.3, wave: 'sawtooth', freq: 74, endFreq: 61, gain: 0.07, attack: 0.4, vibrato: 3 });
    s.noiseBurst(o, { seconds: 1.1, type: 'bandpass', freq: 420, endFreq: 300, q: 6, gain: 0.12, attack: 0.5 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.05, wave: 'triangle', freq: 1900, gain: 0.04 }), 900);
  },
  // A battery's leads clamped on: two bites of metal, a small spark.
  batteryFit(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7, 20);
    for (const t of [0, 420]) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1600, q: 3, gain: 0.5 }), t);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 5000, gain: 0.5 }), 470);
  },
  // A relay closing in the hoist house, and the lamp's hum coming up.
  relayClack(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 40);
    s.noiseBurst(o, { seconds: 0.04, type: 'lowpass', freq: 1200, gain: 0.8 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 1.2, wave: 'sawtooth', freq: 100, gain: 0.03, attack: 0.3 }), 60);
  },
  // The cage: the brake letting go and the drum taking up; a creak of the guides; a jolt.
  cageStart(s) {
    const o = s.out(undefined, undefined, 0.8);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.09, type: 'lowpass', freq: 700, gain: 0.8 });
    s.tone(o, { seconds: 1.6, wave: 'sawtooth', freq: 42, endFreq: 66, gain: 0.12, attack: 0.3 });
    s.noiseBurst(o, { seconds: 1.4, type: 'bandpass', freq: 240, endFreq: 420, q: 3, gain: 0.2, attack: 0.4 });
  },
  cageCreak(s) {
    const o = s.out(undefined, undefined, 0.6);
    o.gain.value /= s.muffled || 1;
    const f = 300 + Math.random() * 260; // cosmetic only
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: f, endFreq: f * 0.8, q: 9, gain: 0.3, attack: 0.15 });
    s.tone(o, { seconds: 0.9, wave: 'sawtooth', freq: 52, endFreq: 48, gain: 0.05, attack: 0.2 });
  },
  cageJolt(s) {
    const o = s.out(undefined, undefined, 1);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.22, type: 'lowpass', freq: 500, endFreq: 120, gain: 1.0 });
    s.tone(o, { seconds: 0.5, wave: 'square', freq: 70, endFreq: 38, gain: 0.3 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.8, type: 'bandpass', freq: 900, q: 8, gain: 0.15, attack: 0.1 }), 180);
  },
  // The cart: the brake off and the wheels taking; a rail joint; the brake hauled on.
  cartStart(s) {
    const o = s.out(undefined, undefined, 0.7);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1100, q: 3, gain: 0.6 });
    s.noiseBurst(o, { seconds: 1.2, type: 'lowpass', freq: 220, endFreq: 420, gain: 0.3, attack: 0.5 });
  },
  railClack(s) {
    const o = s.out(undefined, undefined, 0.6);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.04, type: 'bandpass', freq: 1500, q: 2, gain: 0.5 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1150, q: 2, gain: 0.55 }), 95);
    s.noiseBurst(o, { seconds: 0.5, type: 'lowpass', freq: 180, gain: 0.22, attack: 0.05 });
  },
  cartBrake(s) {
    const o = s.out(undefined, undefined, 0.8);
    o.gain.value /= s.muffled || 1;
    s.tone(o, { seconds: 0.9, wave: 'sawtooth', freq: 1900, endFreq: 900, gain: 0.05, attack: 0.05, vibrato: 30 });
    s.noiseBurst(o, { seconds: 0.9, type: 'bandpass', freq: 2600, endFreq: 1200, q: 5, gain: 0.3 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.12, type: 'lowpass', freq: 400, gain: 0.8 }), 880);
  },
  // The cart's gun: older and slower than the ute's, a heavier knock.
  cartGun(s) {
    const o = s.out(undefined, undefined, 1.0);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2000, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.4, freq: 2200, endFreq: 120, gain: 1.0 });
    s.tone(o, { seconds: 0.22, wave: 'square', freq: 50, endFreq: 30, gain: 0.6 });
  },
  // The points thrown: the lever's ratchet, the blades clacking across.
  pointsThrow(s) {
    const o = s.out(undefined, undefined, 0.8);
    o.gain.value /= s.muffled || 1;
    for (let i = 0; i < 4; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 1800, q: 4, gain: 0.4 }), i * 70);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.12, type: 'lowpass', freq: 900, gain: 0.9 }), 330);
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.4, wave: 'triangle', freq: 320, endFreq: 300, gain: 0.08 }), 340);
  },
  // The pinch bar under the rock: iron on stone, a grunt of it shifting.
  barPry(s) {
    const o = s.out(undefined, undefined, 0.6);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 0.08, type: 'bandpass', freq: 2600, q: 6, gain: 0.5 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.4, type: 'lowpass', freq: 260, endFreq: 140, gain: 0.5, attack: 0.1 }), 120);
  },
  // The rock going: a long rumble and clatter off the rails.
  rockRoll(s) {
    const o = s.out(undefined, undefined, 0.9);
    o.gain.value /= s.muffled || 1;
    s.noiseBurst(o, { seconds: 1.6, type: 'lowpass', freq: 300, endFreq: 90, gain: 0.9, attack: 0.1 });
    for (let i = 0; i < 5; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 700 + Math.random() * 600, q: 2, gain: 0.5 }), 200 + i * 230); // cosmetic only
  },
  // A roost waking: forty wings opening at once, a dry rush.
  mothWake(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9, 70);
    s.noiseBurst(o, { seconds: 1.1, type: 'bandpass', freq: 380, endFreq: 900, q: 1.2, gain: 0.7, attack: 0.25 });
    for (let i = 0; i < 6; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 500 + Math.random() * 300, q: 1.6, gain: 0.3, attack: 0.02 }), 150 + i * 110); // cosmetic only
  },
  // The cart into one of the dead: a wet, heavy thump, the tub ringing.
  cartHit(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.2, type: 'lowpass', freq: 300, endFreq: 90, gain: 1.0 });
    s.tone(o, { seconds: 0.5, wave: 'triangle', freq: 210, endFreq: 200, gain: 0.1 });
  },
  // Session 31: the bottom of the mine (encounters/MineBottom.js). Placeholders, like the rest.
  // The seam: one breath of its hum, two notes a hair apart so it beats, swelling and going.
  seamHum(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 34);
    s.tone(o, { seconds: 2.5, wave: 'sine', freq: 58, endFreq: 56, gain: 0.5, attack: 1.1 });
    s.tone(o, { seconds: 2.5, wave: 'sine', freq: 61.5, endFreq: 59, gain: 0.4, attack: 1.2 });
    s.tone(o, { seconds: 2.2, wave: 'triangle', freq: 233, endFreq: 228, gain: 0.035, attack: 1.0, vibrato: 3 });
  },
  // The bulkhead's bar coming out of its brackets, the leaf dragged back.
  bulkheadOpen(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 1500, endFreq: 700, gain: 0.07, vibrato: 40 });
    s.noiseBurst(o, { seconds: 0.5, type: 'bandpass', freq: 2200, endFreq: 900, q: 6, gain: 0.35 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.16, type: 'lowpass', freq: 500, gain: 0.9 }), 520);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 1.3, type: 'lowpass', freq: 260, endFreq: 120, gain: 0.6, attack: 0.2 }), 800);
  },
  // The drill's collar hammered: steel on steel, ringing; then the head coming off and hitting the floor.
  drillKnock(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.04, type: 'highpass', freq: 2400, gain: 0.6 });
    s.tone(o, { seconds: 0.5, wave: 'triangle', freq: 1320, endFreq: 1300, gain: 0.1 });
  },
  drillOff(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.18, type: 'lowpass', freq: 420, endFreq: 120, gain: 1.0 });
    s.tone(o, { seconds: 0.9, wave: 'triangle', freq: 640, endFreq: 620, gain: 0.12 });
  },
  // The plunger going down: a ratchet through its rack, a dead clunk.
  plungerPush(s) {
    const o = s.out(undefined, undefined, 0.9);
    for (let i = 0; i < 7; i++) setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.025, type: 'bandpass', freq: 1500 + i * 60, q: 4, gain: 0.4 }), i * 45);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.14, type: 'lowpass', freq: 380, gain: 0.9 }), 340);
  },
  // The slow fuse: a spit as it takes, then a tick of hiss (played over and over, quicker as it runs down).
  fuseSpit(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.5, type: 'highpass', freq: 3000, gain: 0.5, attack: 0.02 });
  },
  fuseTick(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 5200, q: 2, gain: 0.3, attack: 0.02 });
    s.tone(o, { seconds: 0.05, wave: 'square', freq: 1100, gain: 0.06 });
  },
  // The haulage rope taking the cart's weight: a twang down the drift, the wheels starting to grind uphill.
  cartHaul(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: 190, endFreq: 150, gain: 0.12, vibrato: 14 });
    s.noiseBurst(o, { seconds: 1.6, type: 'lowpass', freq: 260, endFreq: 520, gain: 0.4, attack: 0.5 });
  },
  // The charges, all nine at once, a long way under a mountain: felt before it's heard.
  mineBlast(s) {
    const o = s.out(undefined, undefined, 1.4);
    s.tone(o, { seconds: 2.6, freq: 46, endFreq: 22, gain: 1.2, attack: 0.01 });
    s.noiseBurst(o, { seconds: 0.12, type: 'highpass', freq: 1500, gain: 0.8 });
    s.noiseBurst(o, { seconds: 3.4, type: 'lowpass', freq: 900, endFreq: 70, gain: 1.3, attack: 0.02 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 2.4, type: 'lowpass', freq: 300, endFreq: 60, gain: 0.9, attack: 0.4 }), 900);
  },
  // The fire coming up the drift behind: a roar that's played again each second, louder the closer it is
  // (pos.near: 0 far .. 1 on him).
  fireRoar(s, pos) {
    const k = Math.max(0, Math.min(1, pos?.near ?? 0.5));
    const o = s.out(undefined, undefined, 0.35 + k * 0.85);
    s.noiseBurst(o, { seconds: 1.3, type: 'lowpass', freq: 300 + k * 700, endFreq: 200 + k * 400, gain: 0.9, attack: 0.3 });
    s.noiseBurst(o, { seconds: 1.2, type: 'bandpass', freq: 1400 + k * 1200, q: 0.8, gain: 0.18 + k * 0.3, attack: 0.3 });
    s.tone(o, { seconds: 1.2, freq: 52, endFreq: 44, gain: 0.5, attack: 0.3 });
  },
  // Singed: a lick of it over the cart's tail.
  fireLick(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.45, type: 'bandpass', freq: 2400, endFreq: 900, q: 0.9, gain: 0.8, attack: 0.04 });
  },
  // Dec 24, the films'. The training film's phone: an office one, two rings of its electronic warble.
  phoneRing(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 14);
    for (let i = 0; i < 26; i++) {
      const at = i * 0.07 + (i > 12 ? 0.95 : 0);
      setTimeout(() => s.ready && s.tone(o, { seconds: 0.075, wave: 'square', freq: i % 2 ? 1320 : 1060, gain: 0.05, attack: 0.006 }), at * 1000);
    }
  },
  // Scissors as long as an arm, shut on a ribbon: steel sliding on steel, and the two rings knocking together.
  snip(s) {
    const o = s.out(undefined, undefined, 0.9);
    s.noiseBurst(o, { seconds: 0.2, type: 'bandpass', freq: 2600, endFreq: 6200, q: 2.2, gain: 0.5, attack: 0.08 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.04, type: 'highpass', freq: 3000, gain: 0.8 }), 150);
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.35, wave: 'triangle', freq: 1480, endFreq: 1420, gain: 0.12 }), 155);
  },
  // Dec 26: an old set losing its power: its whine sliding down and out, a crackle off the glass, a tick as it cools.
  tvOff(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2200, gain: 0.5, attack: 0.001 });
    s.tone(o, { seconds: 0.32, wave: 'sine', freq: 2600, endFreq: 70, gain: 0.16 });
    s.noiseBurst(o, { seconds: 0.5, type: 'highpass', freq: 5200, endFreq: 2600, gain: 0.07, attack: 0.02 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.02, type: 'bandpass', freq: 1500, q: 3, gain: 0.25 }), 520);
  },
  // The Unlit Room's lamp: a chain pulled, a click up and a click back.
  lampClick(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.02, type: 'highpass', freq: 2600, gain: 0.7 });
    s.tone(o, { seconds: 0.03, wave: 'square', freq: 1900, endFreq: 900, gain: 0.05 });
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 1700, q: 2, gain: 0.45 }), 90);
  },
  // A video recorder's keys and works: a clunk, the tape drawn round the drum, a second clunk.
  tapeClunk(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.8, 12);
    s.noiseBurst(o, { seconds: 0.06, type: 'lowpass', freq: 700, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 2400, gain: 0.3 });
    setTimeout(() => s.ready && s.tone(o, { seconds: 0.42, wave: 'sawtooth', freq: 92, endFreq: 148, gain: 0.05, attack: 0.05 }), 90);
    setTimeout(() => s.ready && s.noiseBurst(o, { seconds: 0.07, type: 'lowpass', freq: 520, gain: 0.7 }), 520);
  },
  death(s) {
    const o = s.out();
    s.tone(o, { seconds: 2.5, wave: 'sawtooth', freq: 90, endFreq: 35, gain: 0.4, attack: 0.1 });
    s.noiseBurst(o, { seconds: 2, freq: 400, endFreq: 60, gain: 0.3, attack: 0.1 });
  },
};
