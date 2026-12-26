import { describe, it, expect, vi } from 'vitest';
import { Sfx, hasPlaceholder } from '../src/audio/Sfx.js';
import { Music } from '../src/audio/Music.js';
import { Ambience } from '../src/audio/Ambience.js';
import { swell, nightBedVoices } from '../src/audio/nightBed.js';
import { dbToGain, distanceCutoff, loudestStart, makeupGain } from '../src/audio/mixMath.js';
import { config } from '../src/config.js';
import cutsceneData from '../src/data/cutscenes.json';

// Just enough of an AudioContext to see what's wired to what.
function fakeCtx() {
  const made = [];
  const param = (v = 0) => ({
    value: v,
    setValueAtTime(x) { this.value = x; },
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime(x, t) { this.target = x; this.at = t; },
    cancelScheduledValues() {},
  });
  const node = (kind, extra = {}) => {
    const n = { kind, to: [], connect(d) { this.to.push(d); return d; }, disconnect() {}, start() {}, stop() {}, ...extra };
    made.push(n);
    return n;
  };
  return {
    made,
    state: 'running',
    currentTime: 0,
    sampleRate: 8000,
    destination: { kind: 'out' },
    suspend() { this.state = 'suspended'; },
    resume() { this.state = 'running'; },
    createGain: () => node('gain', { gain: param(1) }),
    createStereoPanner: () => node('pan', { pan: param() }),
    createBiquadFilter: () => node('filter', { frequency: param(), Q: param() }),
    createDynamicsCompressor: () => node('limiter', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createOscillator: () => node('osc', { frequency: param(), detune: param() }),
    createBufferSource: () => node('src', { playbackRate: param(1) }),
    createBuffer: (c, length) => ({ getChannelData: () => new Float32Array(length) }),
  };
}
function sfx() {
  const s = new Sfx(config.sfx);
  s.init();
  s.build(fakeCtx());
  return s;
}
const count = (s, kind) => s.ctx.made.filter((n) => n.kind === kind).length;

describe('every sound asked for exists', () => {
  it('every gun that fires makes a sound', () => {
    const s = new Sfx(config.sfx);
    s.init();
    const guns = Object.entries(config.weapons).filter(([, w]) => w?.kind === 'hitscan').map(([id]) => id);
    expect(guns).toEqual(expect.arrayContaining(['rifle', 'shotgun', 'sniper', 'pistol', 'smg', 'thermal', 'autoShotgun']));
    for (const id of guns) expect(Boolean(s.files.sfx[id]) || hasPlaceholder(id), id).toBe(true);
  });

  it('so do the steps, the wind-ups, the shovel and the menus', () => {
    for (const n of ['stepDirt', 'stepGrass', 'stepWood', 'stepRoad', 'land', 'winded', 'heartbeat', 'zombieSwing', 'mutantWindup', 'pileWindup', 'shovelClank', 'denied', 'uiMove', 'uiPick', 'uiBack', 'screamer', 'chargePlant']) {
      expect(hasPlaceholder(n), n).toBe(true);
    }
  });

  it('and every one a cutscene plays', () => {
    const s = new Sfx(config.sfx);
    s.init();
    const names = new Set([...JSON.stringify(cutsceneData).matchAll(/"sfx":"(\w+)"/g)].map((m) => m[1]));
    expect(names.size).toBeGreaterThan(5);
    // Dec 26: Aaron has recorded these two and will upload them; the film is already timed to them, plays them the
    // moment they land in public/audio/sfx, and runs on its subtitles until then. Take them off this list once in.
    const awaited = ['bigfootHost', 'bigfootEarl'];
    for (const n of names) if (!awaited.includes(n)) expect(Boolean(s.files.sfx[n]) || hasPlaceholder(n), n).toBe(true);
  });
});

describe('play()', () => {
  it('no position: at Tom, unpanned; gain scales a recipe', () => {
    const s = sfx();
    const out = vi.spyOn(s, 'out');
    s.play('stepDirt', null);
    s.play('stepDirt', null, { gain: 0.4 });
    expect(count(s, 'pan')).toBe(0);
    const [full, soft] = out.mock.results.map((r) => r.value.gain.value);
    expect(soft).toBeCloseTo(full * 0.4);
    expect(s.gainTo).toBe(1); // put back for the next one
  });

  it('gain scales a file the same', () => {
    const s = sfx();
    s.sampleFor = (n) => (n === 'groan' ? { duration: 1 } : null);
    const out = vi.spyOn(s, 'out');
    s.play('groan', { x: 0, z: -2 });
    s.play('groan', { x: 0, z: -2 }, { gain: 0.5 });
    const [full, soft] = out.mock.results.map((r) => r.value.gain.value);
    expect(full).toBeGreaterThan(0);
    expect(soft).toBeCloseTo(full * 0.5);
  });

  it('makes nothing for a sound out of earshot, unless it carries that far', () => {
    const s = sfx();
    const before = s.ctx.made.length;
    s.play('breach', { x: 0, z: -56 });
    expect(s.ctx.made.length).toBe(before);
    s.play('breach', { x: 0, z: -56, range: 120 });
    expect(s.ctx.made.length).toBeGreaterThan(before);
  });

  it('a crowd swinging at once is one growl, not ten', () => {
    const s = sfx();
    s.play('zombieSwing', { x: 1, z: 0 });
    const one = count(s, 'src');
    for (let i = 0; i < 10; i++) s.play('zombieSwing', { x: 1, z: 0 });
    expect(count(s, 'src')).toBe(one);
    s.ctx.currentTime = 1;
    s.play('zombieSwing', { x: 1, z: 0 });
    expect(count(s, 'src')).toBe(one * 2);
  });
});

describe('far sounds sound far', () => {
  const D = config.sfx.distance;
  it('the top end goes with distance, behind him and through walls', () => {
    expect(distanceCutoff(0, 1, null, D)).toBe(D.near);
    expect(distanceCutoff(1, 1, null, D)).toBeCloseTo(D.far);
    expect(distanceCutoff(0.5, 1, null, D)).toBeLessThan(distanceCutoff(0.2, 1, null, D));
    expect(distanceCutoff(0.5, -1, null, D)).toBeCloseTo(distanceCutoff(0.5, 1, null, D) * (1 - D.behind));
    expect(distanceCutoff(0.1, 1, 'walls', D)).toBe(D.walls);
    expect(distanceCutoff(0.1, 1, 'indoors', D)).toBe(D.indoors);
  });

  it('close and in front costs no filter; ahead is where he faces', () => {
    const s = sfx();
    s.setListener(0, 0, Math.PI / 2); // facing -x
    s.out(-2, 0);
    expect(count(s, 'filter')).toBe(0);
    s.out(-12, 0);
    s.out(12, 0);
    const [ahead, behind] = s.ctx.made.filter((n) => n.kind === 'filter').map((n) => n.frequency.value);
    expect(behind).toBeCloseTo(ahead * (1 - D.behind));
  });

  it('through a wall, and down in an interior but not from its own room', () => {
    const s = sfx();
    s.roomOf = (x) => (x > 5 ? 'cabin' : null);
    expect(s.through(8, 0, 8)).toBe('walls');
    expect(s.through(3, 0, 3)).toBe(null);
    s.roomOf = null;
    s.muffled = config.interiors.muffle;
    expect(s.through(8, 0, 8)).toBe('indoors');
    s.posTo = { x: 8, z: 0, space: 'cave' };
    expect(s.through(8, 0, 8)).toBe(null);
  });
});

describe('the mix', () => {
  it('today\'s levels at 1; the volumes can be set before there is any sound', () => {
    const s = new Sfx(config.sfx);
    s.init();
    s.setVolumes({ music: 0.5 });
    s.setDuck(true); // nothing to duck yet
    s.build(fakeCtx());
    expect(s.master.gain.value).toBe(config.sfx.volume);
    expect(s.ambienceBus.node.gain.value).toBe(config.sfx.volume);
    expect(s.mixer.music.gain.value).toBe(0.5);
    s.setVolumes({ effects: 2, ambience: 0 }); // held to 0..1
    expect(s.volumes).toEqual({ effects: 1, music: 0.5, ambience: 0 });
    expect(s.mixer.ambience.gain.target).toBe(0);
  });

  it('music and the background dip under a line, held a moment after it; the effects never', () => {
    const s = sfx();
    const D = config.sfx.mix.duck;
    s.setDuck(true);
    expect(s.mixer.duck.gain.target).toBeCloseTo(dbToGain(D.db));
    s.ctx.currentTime = 4;
    s.setDuck(false);
    expect(s.mixer.duck.gain.target).toBe(1);
    expect(s.mixer.duck.gain.at).toBeCloseTo(4 + D.hold);
    expect(s.mixer.ambience.to).toEqual([s.mixer.duck]);
    expect(s.mixer.music.to).toEqual([s.mixer.duck]);
    expect(s.master.to).not.toContain(s.mixer.duck);
  });

  it('the limiter takes its own make-up gain off again', () => {
    const { threshold, ratio } = config.sfx.mix.limiter;
    expect(makeupGain(0, ratio)).toBeCloseTo(1);
    expect(makeupGain(threshold, ratio)).toBeGreaterThan(1);
    const s = sfx();
    expect(s.mixer.limiter.to[0].gain.value).toBeCloseTo(1 / makeupGain(threshold, ratio));
    expect(s.mixer.limiter.to[0].to).toEqual([s.ctx.destination]);
  });

  it('put away: silent, not woken by a tap; and back', () => {
    const s = sfx();
    s.setSuspended(true);
    expect(s.ready).toBe(false);
    s.unlock();
    expect(s.ctx.state).toBe('suspended');
    s.setSuspended(false);
    expect(s.ready).toBe(true);
  });
});

describe('the night bed, and the gusts', () => {
  it('stands in for the night music until there is a file', () => {
    const s = sfx();
    const m = new Music(config.music, s);
    s.files.music = {};
    expect(m.has('night')).toBe(true);
    expect(m.hasFile('night')).toBe(false);
    expect(m.has('noSuchTrack')).toBe(false);
    s.files.music = { night: ['music/night.mp3'] };
    s.loadFile = vi.fn(() => Promise.resolve('the file'));
    m.load('night');
    expect(s.loadFile).toHaveBeenCalledWith('music/night.mp3', { trim: true });
  });

  it('is low, and every voice comes and goes in its own time', () => {
    const all = [...nightBedVoices.notes, ...nightBedVoices.air];
    expect(new Set(all.map((v) => v.period)).size).toBe(all.length);
    for (const v of all) {
      expect(v.hz).toBeLessThan(1000);
      expect(v.period).toBeGreaterThan(20);
      for (let t = 0; t < 96; t += 3) {
        const k = swell(t, v.period, v.phase);
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThanOrEqual(1);
      }
    }
  });

  it('tells the trees when a gust is heard, and only then', () => {
    const bus = { emit: vi.fn() };
    const s = { ready: true, files: { sfx: { windGust: ['sfx/windGust_1.mp3'] } }, loop: () => null, playAt: vi.fn(() => ({ seconds: 12, swell: 4 })) };
    const a = new Ambience(config.ambience, s, null, bus);
    const state = { running: true, quiet: false, night: 0, inShop: false, muffled: 1, listener: { x: 0, z: 0, yaw: 0 } };
    a.callIn = 99;
    a.gustIn = 0;
    a.update(0.1, state);
    expect(bus.emit).toHaveBeenCalledTimes(1);
    const [name, gust] = bus.emit.mock.calls[0];
    expect(name).toBe('ambience:gust');
    expect(gust).toMatchObject({ seconds: 12, swell: 4 });
    expect(gust.volume).toBeGreaterThan(0);
    s.playAt = () => null; // not loaded yet
    a.gustIn = 0;
    a.update(0.1, state);
    expect(bus.emit).toHaveBeenCalledTimes(1);
  });

  it('finds the loudest part of a clip', () => {
    const d = new Float32Array(3000);
    d.fill(0.1);
    d.fill(0.8, 1500, 2000);
    expect(loudestStart(d, 1000, 0.5)).toBeCloseTo(1.5, 1);
    expect(loudestStart(new Float32Array(10), 1000, 0.5)).toBe(0);
  });
});
