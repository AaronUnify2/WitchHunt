// Dec 22 (the Part One audit, A5): the night's music until Aaron's own is recorded (music/night.mp3 takes its place
// by being there). A low, slow drone with nothing in it to follow: a few held notes a shade too close together, each
// swelling and going in its own time, so they never line up the same way twice in a night; air moving in the trees
// between them. No tune, no beat, no change to wait for.
//
// It's made once, on an offline context (its own thread), at a low sample rate (there's nothing in it over 2 kHz):
// about 9 MB, and it plays as any looped track does (audio/Music.js), so it costs a tablet nothing to run.

// The held notes: Hz, level, how long one swell takes (seconds), where in it they start (0..1), left to right
// (-1..1). Pairs a fraction of a hertz apart beat against each other, slowly.
const NOTES = [
  { hz: 55, wave: 'sine', gain: 0.5, period: 41, phase: 0.1, pan: 0 },
  { hz: 110, wave: 'sawtooth', gain: 0.3, period: 37, phase: 0.35, pan: -0.35 },
  { hz: 110.17, wave: 'sawtooth', gain: 0.3, period: 53, phase: 0.6, pan: 0.35 },
  { hz: 116.7, wave: 'sine', gain: 0.13, period: 29, phase: 0.8, pan: 0.15 }, // the sour one
  { hz: 164.4, wave: 'sawtooth', gain: 0.14, period: 47, phase: 0, pan: -0.5 },
  { hz: 219.2, wave: 'triangle', gain: 0.17, period: 31, phase: 0.45, pan: 0.5 },
  { hz: 310.9, wave: 'triangle', gain: 0.06, period: 61, phase: 0.7, pan: -0.2 },
];
// The air: narrow bands of hiss (Hz, width, level, swell, phase, pan).
const AIR = [
  { hz: 340, q: 5, gain: 0.5, period: 23, phase: 0.2, pan: -0.6 },
  { hz: 510, q: 7, gain: 0.4, period: 34, phase: 0.75, pan: 0.6 },
  { hz: 820, q: 9, gain: 0.16, period: 43, phase: 0.5, pan: 0 },
];

// A swell: 0..1..0 over `period`, resting a while at the bottom.
export function swell(t, period, phase) {
  return (0.5 - 0.5 * Math.cos((t / period + phase) * Math.PI * 2)) ** 1.6;
}

export const nightBedVoices = { notes: NOTES, air: AIR };

// -> a stereo AudioBuffer. cfg: config.music.nightBed.
export async function makeNightBed(cfg) {
  const Off = typeof window !== 'undefined' && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
  if (!Off) return null;
  const ctx = new Off(2, Math.floor(cfg.seconds * cfg.sampleRate), cfg.sampleRate);
  const top = ctx.createBiquadFilter();
  top.type = 'lowpass';
  top.frequency.value = 1500;
  const out = ctx.createGain();
  out.gain.value = 0.3 * cfg.level;
  top.connect(out).connect(ctx.destination);

  // A voice's level over the whole loop, and its place.
  const place = (v, floor) => {
    const g = ctx.createGain();
    const steps = Math.ceil(cfg.seconds * 2);
    const curve = new Float32Array(steps + 1);
    for (let i = 0; i <= steps; i++) curve[i] = v.gain * (floor + (1 - floor) * swell((i / steps) * cfg.seconds, v.period, v.phase));
    g.gain.setValueCurveAtTime(curve, 0, cfg.seconds);
    const pan = ctx.createStereoPanner();
    pan.pan.value = v.pan;
    g.connect(pan).connect(top);
    return g;
  };

  // The notes: bowed, their edge taken off, and the bow's pressure wandering.
  const bow = ctx.createOscillator();
  const lean = ctx.createGain();
  bow.frequency.value = 1 / 19;
  lean.gain.value = 110;
  bow.connect(lean);
  bow.start();
  for (const v of NOTES) {
    const osc = ctx.createOscillator();
    osc.type = v.wave;
    osc.frequency.value = v.hz;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 330 + v.hz * 0.6;
    lean.connect(lp.frequency);
    // A player's arm isn't a machine: a few cents either way, very slowly.
    const drift = ctx.createOscillator();
    const cents = ctx.createGain();
    drift.frequency.value = 1 / (v.period * 0.31);
    cents.gain.value = 5;
    drift.connect(cents).connect(osc.detune);
    drift.start();
    osc.connect(lp).connect(place(v, 0.12));
    osc.start();
  }

  const hiss = ctx.createBuffer(1, cfg.sampleRate * 7, cfg.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; // cosmetic: not gameplay
  AIR.forEach((v, i) => {
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = v.hz;
    bp.Q.value = v.q;
    src.connect(bp).connect(place(v, 0.05));
    src.start(0, i * 2.1);
  });
  return ctx.startRendering();
}
