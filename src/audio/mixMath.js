// Dec 22 (the Part One audit, A1 and A2): the mix's sums, kept apart from Web Audio for the tests.

export const dbToGain = (db) => 10 ** (db / 20);

// How far up a sound's top end reaches by the time it gets to Tom (Hz): near `d.near`, falling to `d.far` at
// the end of its range, a bit less from behind him, and only `d.walls` or `d.indoors` through something solid.
// frac: its distance over its range (0..1). front: 1 dead ahead .. -1 right behind. through: null, 'walls'
// (a building's, with doors and windows) or 'indoors' (he's in a pocket underground and it's up there).
export function distanceCutoff(frac, front, through, d) {
  const f = Math.min(1, Math.max(0, frac));
  let hz = d.near * (d.far / d.near) ** f;
  if (front < 0) hz *= 1 + front * d.behind;
  if (through === 'walls') hz = Math.min(hz, d.walls);
  else if (through === 'indoors') hz = Math.min(hz, d.indoors);
  return hz;
}

// Where the loudest `seconds` of a clip begin (seconds in): the body of a growl, the swell of a gust.
export function loudestStart(data, sampleRate, seconds, step = 0.02) {
  const hop = Math.max(1, Math.round(step * sampleRate));
  const levels = [];
  for (let i = 0; i < data.length; i += hop) {
    let sum = 0;
    for (let j = i; j < Math.min(data.length, i + hop); j += 4) sum += data[j] * data[j]; // every 4th sample is plenty
    levels.push(sum);
  }
  const span = Math.min(levels.length, Math.max(1, Math.round(seconds / step)));
  let sum = 0;
  for (let i = 0; i < span; i++) sum += levels[i];
  let best = sum;
  let at = 0;
  for (let i = span; i < levels.length; i++) {
    sum += levels[i] - levels[i - span];
    if (sum > best) {
      best = sum;
      at = i - span + 1;
    }
  }
  return (at * hop) / sampleRate;
}

// The make-up gain a DynamicsCompressorNode adds by itself, with no knee (the Web Audio spec's formula).
export function makeupGain(threshold, ratio) {
  const fullRange = dbToGain(threshold - threshold / ratio); // what 0 dB in comes out as
  return (1 / fullRange) ** 0.6;
}
