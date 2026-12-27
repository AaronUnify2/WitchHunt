// Dec 22 (the Part One audit): the synthesised sounds that were missing: the guns with no shot, Tom's steps, the
// enemies' wind-ups, the shovel on things, the menus. The same rules as Sfx.js's own: a file in public/audio/sfx
// with a recipe's name takes its place. (s, pos, opts): opts is play()'s.
//
// These were matched by measurement against their neighbours (loudness, peak, brightness), not by ear: their
// levels are config.sfx.recipeGain's to tune.
//
// Everything here books its later parts on the sound's own clock (delay), not with timers.

const jitter = (amount) => 1 + (Math.random() * 2 - 1) * amount; // cosmetic: not gameplay

// Feet: left and right sound a shade apart, and no two the same. Returns this step's pitch.
function foot(s) {
  s.footSide = -(s.footSide ?? 1);
  return (1 + s.footSide * 0.035) * jitter(0.07);
}

export const PART_ONE_RECIPES = {
  // The crickets starting up again once a sigil's out of the ground (Dec 22, the text audit): one, then another, then
  // a third further off; each its own pitch and pace, dying away into the background's.
  crickets(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    const ctx = s.ctx;
    const t0 = ctx.currentTime;
    for (const [from, hz, gap, level] of [[1.3, 4350, 0.62, 0.1], [2.7, 4720, 0.71, 0.075], [4.4, 4080, 0.83, 0.05]]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.value = hz * jitter(0.02);
      env.gain.setValueAtTime(0, t0);
      const end = 11;
      for (let at = from; at < end - 0.3; at += gap * jitter(0.06)) {
        const loud = level * Math.min(1, (end - at) / 3.5);
        for (let i = 0; i < 3; i++) { // three quick strokes to a chirp
          const p = t0 + at + i * 0.052;
          env.gain.setValueAtTime(0, p);
          env.gain.linearRampToValueAtTime(loud * (0.6 + i * 0.2), p + 0.014);
          env.gain.linearRampToValueAtTime(0, p + 0.038);
        }
      }
      osc.connect(env).connect(o);
      osc.start(t0 + from - 0.05);
      osc.stop(t0 + end);
    }
  },
  // ---- the outpost (Dec 25) ----
  // The gun pit's machine gun waking on its battery: a motor winding up, a relay's click, five seconds of it.
  turretWhine(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.85, 60);
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1900, q: 3, gain: 0.7 });
    s.tone(o, { seconds: 5.1, wave: 'sawtooth', freq: 48, endFreq: 610, gain: 0.13, attack: 1.4, vibrato: 3 });
    s.tone(o, { seconds: 5.1, wave: 'triangle', freq: 97, endFreq: 1240, gain: 0.16, attack: 2.2, vibrato: 6 });
    s.noiseBurst(o, { seconds: 5, type: 'bandpass', freq: 300, endFreq: 2400, q: 4, gain: 0.16, attack: 2.5 });
    for (const delay of [1.1, 2.3, 3.2, 3.9, 4.4, 4.75]) s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 2500, q: 4, gain: 0.35, delay });
  },
  // Out of rounds and jammed, its motor still driving: metal screaming on metal. One a second or so.
  turretJam(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.95, 70);
    const k = jitter(0.05);
    s.tone(o, { seconds: 1.0, wave: 'sawtooth', freq: 1450 * k, endFreq: 1980 * k, gain: 0.17, attack: 0.06, vibrato: 55 });
    s.tone(o, { seconds: 1.0, wave: 'sawtooth', freq: 1530 * k, endFreq: 2110 * k, gain: 0.12, attack: 0.09, vibrato: 70 });
    s.noiseBurst(o, { seconds: 0.95, type: 'bandpass', freq: 3100, endFreq: 4200, q: 3, gain: 0.3, attack: 0.08, grit: true });
    for (const delay of [0, 0.13, 0.27, 0.45, 0.6, 0.78]) s.noiseBurst(o, { seconds: 0.04, freq: 900, endFreq: 200, gain: 0.55, delay });
  },
  // A cocoon tearing: dry silk ripping, something wet in it, and the wings coming open.
  cocoonTear(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 60);
    const k = jitter(0.12);
    s.noiseBurst(o, { seconds: 0.75, type: 'bandpass', freq: 1300 * k, endFreq: 3400 * k, q: 1.4, gain: 0.7, attack: 0.12, grit: true });
    s.noiseBurst(o, { seconds: 0.35, freq: 520, endFreq: 120, gain: 0.8, attack: 0.02, delay: 0.42 });
    s.tone(o, { seconds: 0.5, wave: 'sawtooth', freq: 1900 * k, endFreq: 900 * k, gain: 0.05, attack: 0.05, vibrato: 60, delay: 0.55 });
    for (const delay of [0.8, 0.92, 1.05, 1.19]) s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 520, q: 1.5, gain: 0.4, attack: 0.02, delay });
  },
  // One burst, shot or hit: a wet pop.
  cocoonBurst(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.95, 50);
    s.noiseBurst(o, { seconds: 0.22, freq: 1100 * jitter(0.15), endFreq: 130, gain: 1 });
    s.tone(o, { seconds: 0.16, freq: 190, endFreq: 60, gain: 0.6 });
    s.noiseBurst(o, { seconds: 0.4, type: 'bandpass', freq: 2300, endFreq: 700, q: 1.2, gain: 0.28, attack: 0.03, delay: 0.06, grit: true });
  },
  // ---- the worm people (Dec 26): what's in the clothes moving about, now and then instead of a groan; and, killed, all of it letting go. ----
  wormsStir(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.5, 34);
    s.noiseBurst(o, { seconds: 1.1, type: 'bandpass', freq: 380, endFreq: 620, q: 1.2, gain: 0.26, attack: 0.4 });
    for (let i = 0; i < 9; i++) {
      const f = 500 + Math.random() * 900;
      s.noiseBurst(o, { seconds: 0.05 + Math.random() * 0.05, type: 'bandpass', freq: f, endFreq: f * 1.8, q: 5, gain: 0.5, attack: 0.012, delay: 0.1 + i * 0.1 + Math.random() * 0.06 });
    }
  },
  // (Dec 27, Aaron: "it doesn't explode. It just collapses": it was a wet pop.) A long wet slide, the cloth settling at the end
  // of it, a soft weight on the ground, and what's come out of it going off.
  wormsCollapse(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 45);
    s.noiseBurst(o, { seconds: 1.5, type: 'bandpass', freq: 760 * jitter(0.12), endFreq: 240, q: 0.8, gain: 0.5, attack: 0.55 });
    s.noiseBurst(o, { seconds: 0.55, type: 'bandpass', freq: 1300, endFreq: 380, q: 0.9, gain: 0.26, attack: 0.22, delay: 0.95 }); // the cloth
    s.tone(o, { seconds: 0.28, freq: 84, endFreq: 42, gain: 0.32, attack: 0.05, delay: 1.25 });
    for (let i = 0; i < 20; i++) {
      const f = 420 + Math.random() * 900;
      s.noiseBurst(o, { seconds: 0.05 + Math.random() * 0.06, type: 'bandpass', freq: f, endFreq: f * 1.9, q: 5, gain: 0.2 + 0.3 * Math.sin((Math.PI * (i + 1)) / 21), attack: 0.014, delay: 0.25 + i * 0.12 + Math.random() * 0.09 });
    }
  },
  // The whole heap going up: silk catching all at once, then crackling away; and a thin squealing in it, soon over.
  broodBurn(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 90);
    s.noiseBurst(o, { seconds: 2.6, freq: 420, endFreq: 1500, gain: 0.8, attack: 0.35, delay: 0.1 });
    s.noiseBurst(o, { seconds: 9, type: 'bandpass', freq: 900, endFreq: 500, q: 0.6, gain: 0.34, attack: 1.5, delay: 0.5 });
    for (let i = 0; i < 9; i++) {
      const f = 1500 + Math.random() * 1500;
      s.tone(o, { seconds: 0.5 + Math.random() * 0.6, wave: 'sawtooth', freq: f, endFreq: f * 0.45, gain: 0.035, attack: 0.04, vibrato: 70, delay: 0.25 + i * 0.17 });
    }
    for (let i = 0; i < 26; i++) s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 1800, gain: 0.32, delay: 0.6 + Math.random() * 7, grit: true });
  },
  // The Mothman, a mile south, once his young are burnt: one long scream, falling, and it coming back off the hills.
  mothmanFar(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1, 420);
    for (const [delay, gain] of [[0, 1], [1.15, 0.36], [2.05, 0.16]]) {
      s.tone(o, { seconds: 2.9, wave: 'sawtooth', freq: 1180, endFreq: 430, gain: 0.34 * gain, attack: 0.35, vibrato: 38, delay });
      s.tone(o, { seconds: 2.7, wave: 'sawtooth', freq: 1240, endFreq: 395, gain: 0.24 * gain, attack: 0.5, vibrato: 60, delay });
      s.noiseBurst(o, { seconds: 2.5, type: 'bandpass', freq: 2100, endFreq: 900, q: 3, gain: 0.3 * gain, attack: 0.4, delay });
    }
  },
  // ---- guns (B4). In the rifle's and the shotgun's manner: a body of falling noise, a crack, a thump. ----
  // The hunting rifle: a harder crack, its report rolling back off the hills, then the bolt worked.
  sniper(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.4, freq: 4800, endFreq: 260, gain: 0.95 });
    s.noiseBurst(o, { seconds: 0.05, type: 'highpass', freq: 2700, gain: 0.75 });
    s.tone(o, { seconds: 0.32, freq: 80, endFreq: 34, gain: 0.9 });
    s.noiseBurst(o, { seconds: 1.3, freq: 1000, endFreq: 130, gain: 0.2, attack: 0.05, delay: 0.06 });
    for (const [delay, gain, freq] of [[0.23, 0.17, 1100], [0.47, 0.1, 800], [0.78, 0.055, 600]]) {
      s.noiseBurst(o, { seconds: 0.5, freq, endFreq: 160, gain, attack: 0.04, delay });
    }
    s.noiseBurst(o, { seconds: 0.045, type: 'bandpass', freq: 2100, q: 3, gain: 0.95, delay: 0.6 }); // the handle up
    s.noiseBurst(o, { seconds: 0.08, type: 'bandpass', freq: 1450, q: 2.5, gain: 0.8, delay: 0.69 }); // and back
    s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1300, q: 2.5, gain: 0.75, delay: 0.93 }); // home
    s.noiseBurst(o, { seconds: 0.04, type: 'bandpass', freq: 2300, q: 3, gain: 0.95, delay: 1.03 }); // and down
  },
  // The sheriff's pistol: a flat, short bark.
  pistol(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.22, freq: 3400, endFreq: 380, gain: 0.9 });
    s.noiseBurst(o, { seconds: 0.035, type: 'highpass', freq: 2900, gain: 0.55 });
    s.tone(o, { seconds: 0.14, freq: 130, endFreq: 58, gain: 0.6 });
  },
  // The SMG: twelve a second, so each is short and lighter, and none quite the same.
  smg(s) {
    const o = s.out(undefined, undefined, jitter(0.08));
    const k = jitter(0.06);
    s.noiseBurst(o, { seconds: 0.11, freq: 3100 * k, endFreq: 480, gain: 0.82 });
    s.noiseBurst(o, { seconds: 0.022, type: 'highpass', freq: 2800, gain: 0.55 });
    s.tone(o, { seconds: 0.075, freq: 145 * k, endFreq: 80, gain: 0.6 });
  },
  // The rifle with the heat scope: the service rifle's shot, tighter, and its action cycling itself.
  thermal(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.28, freq: 3700, endFreq: 320, gain: 0.85 });
    s.noiseBurst(o, { seconds: 0.04, type: 'highpass', freq: 2500, gain: 0.55 });
    s.tone(o, { seconds: 0.2, freq: 100, endFreq: 44, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.035, type: 'bandpass', freq: 1900, q: 3, gain: 0.4, delay: 0.09 });
  },
  // The auto shotgun: the pump gun's blast, shorter, the bolt clacking after it.
  autoShotgun(s) {
    const o = s.out();
    s.noiseBurst(o, { seconds: 0.42, freq: 2400, endFreq: 160, gain: 0.95 });
    s.tone(o, { seconds: 0.3, freq: 72, endFreq: 31, gain: 0.95 });
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1500, q: 3, gain: 0.6, delay: 0.13 });
  },

  // ---- Tom (M2, M5, A3). Under everything: they play twice a second for hours. ----
  // Packed dirt and dead leaves: a soft heel, the sole rolling over a little grit.
  stepDirt(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    const k = foot(s);
    s.noiseBurst(o, { seconds: 0.1, freq: 480 * k, endFreq: 150, gain: 0.6, attack: 0.006 });
    s.tone(o, { seconds: 0.08, freq: 105 * k, endFreq: 62, gain: 0.14 });
    s.noiseBurst(o, { seconds: 0.14, type: 'bandpass', freq: 1150 * k, endFreq: 640, q: 0.8, gain: 0.34 * jitter(0.3), attack: 0.025, delay: 0.025 });
    s.noiseBurst(o, { seconds: 0.15, type: 'bandpass', freq: 2500 * k, q: 0.6, gain: 0.95 * jitter(0.45), attack: 0.02, delay: 0.035, grit: true });
  },
  // Undergrowth: hardly any footfall, a brush of leaves and stems going down and springing back.
  stepGrass(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.58);
    const k = foot(s);
    s.noiseBurst(o, { seconds: 0.1, freq: 400 * k, endFreq: 130, gain: 0.36, attack: 0.01 });
    s.noiseBurst(o, { seconds: 0.2 * jitter(0.2), type: 'bandpass', freq: 2700 * k, endFreq: 1700, q: 0.6, gain: 0.2, attack: 0.05 });
    s.noiseBurst(o, { seconds: 0.18, type: 'bandpass', freq: 3200 * k, endFreq: 2300, q: 0.6, gain: 0.8 * jitter(0.4), attack: 0.03, grit: true });
    s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 2300 * k, endFreq: 3100, q: 0.7, gain: 0.11 * jitter(0.4), attack: 0.06, delay: 0.15 });
  },
  // Boards: the hollow under them, now and then one that gives.
  stepWood(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    const k = foot(s);
    s.tone(o, { seconds: 0.12, wave: 'triangle', freq: 190 * k, endFreq: 125, gain: 0.26 });
    s.noiseBurst(o, { seconds: 0.11, type: 'bandpass', freq: 430 * k, q: 2, gain: 1.1, attack: 0.003 });
    s.noiseBurst(o, { seconds: 0.045, type: 'bandpass', freq: 1250 * k, q: 1, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.08, type: 'bandpass', freq: 950 * k, endFreq: 640, q: 1, gain: 0.26, attack: 0.02, delay: 0.09 }); // the toe
    if (Math.random() < 0.07) s.tone(o, { seconds: 0.26, wave: 'sawtooth', freq: 150 * k, endFreq: 118, gain: 0.06, attack: 0.08, vibrato: 14, delay: 0.05 });
  },
  // The road: a boot on old asphalt, harder and drier, a scuff of grit.
  stepRoad(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    const k = foot(s);
    s.noiseBurst(o, { seconds: 0.075, freq: 850 * k, endFreq: 240, gain: 0.6, attack: 0.003 });
    s.noiseBurst(o, { seconds: 0.045, type: 'bandpass', freq: 1750 * k, endFreq: 1250, q: 0.9, gain: 0.62 });
    s.tone(o, { seconds: 0.06, freq: 130 * k, endFreq: 80, gain: 0.12 });
    s.noiseBurst(o, { seconds: 0.12, type: 'bandpass', freq: 3500 * k, q: 0.7, gain: 0.95 * jitter(0.45), attack: 0.015, delay: 0.035, grit: true });
  },
  // Down off something: both boots, his weight, and the kit on him shifting a moment after.
  land(s) {
    const o = s.out(undefined, undefined, 0.8);
    s.noiseBurst(o, { seconds: 0.2, freq: 560, endFreq: 120, gain: 0.85, attack: 0.004 });
    s.tone(o, { seconds: 0.18, freq: 105, endFreq: 50, gain: 0.4 });
    s.noiseBurst(o, { seconds: 0.18, type: 'bandpass', freq: 2100, q: 0.7, gain: 0.7, attack: 0.02, delay: 0.02, grit: true });
    s.noiseBurst(o, { seconds: 0.17, type: 'bandpass', freq: 900, endFreq: 560, q: 1, gain: 0.32, attack: 0.03, delay: 0.05 }); // canvas
    for (let i = 0; i < 4; i++) {
      s.noiseBurst(o, { seconds: 0.04, type: 'bandpass', freq: 2300 + Math.random() * 1500, q: 5, gain: 0.55 - i * 0.1, delay: 0.05 + i * 0.045 + Math.random() * 0.02 });
    }
  },
  // His wind gone: one hard breath out, a snatched one in, a softer one out. (tomBreath is the long shaky one.)
  winded(s) {
    const o = s.out(undefined, undefined, 0.5);
    const k = jitter(0.05);
    s.noiseBurst(o, { seconds: 0.45, type: 'bandpass', freq: 1050 * k, endFreq: 480, q: 1.2, gain: 0.55, attack: 0.035 });
    s.noiseBurst(o, { seconds: 0.3, type: 'bandpass', freq: 2300 * k, endFreq: 1500, q: 1.8, gain: 0.13, attack: 0.03 });
    s.noiseBurst(o, { seconds: 0.32, type: 'bandpass', freq: 1300 * k, endFreq: 2000, q: 1.6, gain: 0.2, attack: 0.17, delay: 0.5 });
    s.noiseBurst(o, { seconds: 0.55, type: 'bandpass', freq: 880 * k, endFreq: 420, q: 1.2, gain: 0.34, attack: 0.07, delay: 0.86 });
  },
  // One beat, lub-dub. A tablet's speakers have nothing under 150 Hz or so: the knock over it is what they play.
  // pos: a heart that isn't his (as the Hanged's were, till Dec 22).
  heartbeat(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.7);
    for (const [delay, k, g] of [[0, 1, 1], [0.25, 1.18, 0.62]]) {
      s.tone(o, { seconds: 0.17, freq: 64 * k, endFreq: 42, gain: 0.5 * g, attack: 0.012, delay });
      s.tone(o, { seconds: 0.13, wave: 'triangle', freq: 185 * k, endFreq: 105, gain: 0.4 * g, attack: 0.01, delay });
      s.noiseBurst(o, { seconds: 0.11, freq: 420 * k, endFreq: 160, gain: 0.7 * g, attack: 0.01, delay });
    }
  },

  // ---- enemies (E1, E7). Made out of the dead's own recorded voices where they're loaded. ----
  // One of the dead drawing back to swipe: a catch of breath and a short growl. Quieter than a groan.
  zombieSwing(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.4);
    s.noiseBurst(o, { seconds: 0.42, type: 'bandpass', freq: 650, endFreq: 1500, q: 1.5, gain: 0.2, attack: 0.24 });
    if (s.playSlice('groan', pos, { seconds: 0.45, rate: 1.16 * jitter(0.09), gain: 0.34, fadeIn: 0.06, fade: 0.16 })) return;
    const base = 105 * jitter(0.15);
    s.tone(o, { seconds: 0.45, wave: 'sawtooth', freq: base, endFreq: base * 1.35, gain: 0.6, attack: 0.12, vibrato: 14 });
  },
  // Dec 22 (stealth): one of the dead has stopped to look: a low growl that turns up at the end, like a question.
  zombieWonder(s, pos) {
    if (s.playSlice('groan', pos, { seconds: 0.7, rate: 0.82 * jitter(0.06), gain: 0.5, fadeIn: 0.12, fade: 0.25 })) return;
    const o = s.out(pos?.x, pos?.z, 0.45);
    const base = 82 * jitter(0.1);
    s.tone(o, { seconds: 0.7, wave: 'sawtooth', freq: base, endFreq: base * 1.5, gain: 0.5, attack: 0.18, vibrato: 9 });
  },
  // A mutant hauling its arm back: a deeper heave. opts.seconds: its wind-up.
  mutantWindup(s, pos, opts) {
    const seconds = Math.min(0.9, Math.max(0.4, opts?.seconds ?? 0.5));
    const o = s.out(pos?.x, pos?.z, 0.7);
    s.noiseBurst(o, { seconds, type: 'bandpass', freq: 260, endFreq: 620, q: 1.2, gain: 0.42, attack: seconds * 0.6 });
    if (s.playSlice('mutantGroan', pos, { seconds, rate: 0.78 * jitter(0.06), gain: 0.42, fadeIn: 0.09, fade: 0.18 })) return;
    const base = 58 * jitter(0.1);
    s.tone(o, { seconds, wave: 'sawtooth', freq: base, endFreq: base * 1.4, gain: 0.45, attack: seconds * 0.4, vibrato: 5 });
  },
  // Dec 23: the prickle zombie's prickles standing up and rattling, dry as a snake's tail, faster and louder until it
  // throws. opts.seconds: its wind-up.
  prickleRattle(s, pos, opts) {
    const seconds = Math.min(1.4, Math.max(0.5, opts?.seconds ?? 0.95));
    const o = s.out(pos?.x, pos?.z, 1);
    let t = 0;
    while (t < seconds) {
      const k = t / seconds;
      const f = 1700 + 900 * k + Math.random() * 900;
      s.noiseBurst(o, { seconds: 0.022, type: 'bandpass', freq: f, endFreq: f * 0.8, q: 5, gain: 0.35 + 0.9 * k, attack: 0.001, delay: t });
      t += 0.062 - 0.034 * k + Math.random() * 0.01;
    }
    if (s.playSlice('mutantGroan', pos, { seconds, rate: 1.05 * jitter(0.05), gain: 0.3, fadeIn: seconds * 0.4, fade: 0.1 })) return;
    s.tone(o, { seconds, wave: 'sawtooth', freq: 62, endFreq: 104, gain: 0.3, attack: seconds * 0.6, vibrato: 11 });
  },
  // Its arm whipping round, and the fan of them leaving it.
  prickleThrow(s, pos) {
    const o = s.out(pos?.x, pos?.z, 1);
    s.noiseBurst(o, { seconds: 0.26, type: 'bandpass', freq: 420, endFreq: 1500, q: 1, gain: 0.8, attack: 0.05 });
    for (let i = 0; i < 6; i++) s.noiseBurst(o, { seconds: 0.09, type: 'bandpass', freq: 2300 + Math.random() * 1500, endFreq: 1500, q: 3, gain: 0.3, attack: 0.02, delay: 0.05 + i * 0.022 });
  },
  // One going into wood or earth.
  prickleStick(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.55);
    s.tone(o, { seconds: 0.09, freq: 240 * jitter(0.2), endFreq: 110, gain: 0.6 });
    s.noiseBurst(o, { seconds: 0.03, type: 'bandpass', freq: 1900, q: 2, gain: 0.6, attack: 0.001 });
  },
  // One snapping off it.
  prickleSnap(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    const f = 2100 * jitter(0.2);
    s.noiseBurst(o, { seconds: 0.028, type: 'bandpass', freq: f, q: 3, gain: 1, attack: 0.001 });
    s.noiseBurst(o, { seconds: 0.02, type: 'bandpass', freq: f * 1.4, q: 4, gain: 0.6, attack: 0.001, delay: 0.035 });
  },
  // The Pile gathering itself: a great wet weight shifting, wood and bone creaking in it, a groan from underneath.
  // opts.seconds: its wind-up.
  pileWindup(s, pos, opts) {
    const seconds = Math.min(1.2, Math.max(0.4, opts?.seconds ?? 0.8));
    const o = s.out(pos?.x, pos?.z, 0.8);
    s.noiseBurst(o, { seconds, freq: 300, endFreq: 520, q: 0.8, gain: 0.4, attack: seconds * 0.55 });
    const creak = 82 * jitter(0.12);
    s.tone(o, { seconds: seconds * 0.8, wave: 'sawtooth', freq: creak, endFreq: creak * 1.6, gain: 0.13, attack: seconds * 0.3, vibrato: 26 });
    s.noiseBurst(o, { seconds: seconds * 0.7, type: 'bandpass', freq: 620, endFreq: 940, q: 7, gain: 0.32, attack: seconds * 0.3, delay: seconds * 0.12 });
    const wet = Math.round(3 + seconds * 4);
    for (let i = 0; i < wet; i++) {
      const f = 420 + Math.random() * 600;
      s.noiseBurst(o, { seconds: 0.06 + Math.random() * 0.05, type: 'bandpass', freq: f, endFreq: f * 1.7, q: 4, gain: 0.5, attack: 0.012, delay: ((i + Math.random() * 0.7) / wet) * seconds * 0.85 });
    }
    if (s.playSlice('mutantGroan', pos, { seconds: seconds * 0.95, rate: 0.56 * jitter(0.05), gain: 0.38, fadeIn: seconds * 0.3, fade: seconds * 0.3 })) return;
    s.tone(o, { seconds, wave: 'sawtooth', freq: 46, endFreq: 38, gain: 0.4, attack: seconds * 0.35, vibrato: 3 });
  },
  // Dec 22: a hit on the mega night's Pile. opts.bare 0..1: into the bodies packed on it, a dull thud that goes nowhere;
  // into its own meat, a sharp wet slap that opens it.
  pileHit(s, pos, opts) {
    const bare = Math.max(0, Math.min(1, opts?.bare ?? 0));
    const dull = 1 - bare;
    const o = s.out(pos?.x, pos?.z, 0.55 + 0.35 * bare);
    const k = jitter(0.1);
    s.noiseBurst(o, { seconds: 0.1 + 0.05 * dull, freq: (320 + 500 * bare) * k, endFreq: 140, gain: 0.7 + 0.2 * bare, attack: 0.004 });
    s.tone(o, { seconds: 0.13, wave: 'triangle', freq: (150 + 60 * bare) * k, endFreq: 85, gain: 0.5 * dull + 0.15 });
    if (bare < 0.15) return;
    s.noiseBurst(o, { seconds: 0.09, type: 'bandpass', freq: 1300 * k, endFreq: 2500, q: 2.2, gain: 0.8 * bare, attack: 0.008 });
    for (let i = 0; i < 3; i++) {
      const f = 520 + Math.random() * 700;
      s.noiseBurst(o, { seconds: 0.06, type: 'bandpass', freq: f, endFreq: f * 1.8, q: 4, gain: 0.55 * bare, attack: 0.01, delay: 0.05 + i * 0.05 });
    }
  },

  // ---- the shovel on things (W8). opts.surface: 'wood', 'stone', 'metal', or none (a bit of each). ----
  // ---- the hatchet (Dec 25): off his hand, into wood, into earth, into one of them. Low: it's the quiet way. ----
  hatchetThrow(s) {
    const o = s.out(undefined, undefined, 0.4);
    s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 420, endFreq: 1100, q: 1.3, gain: 0.5, attack: 0.03 }); // his sleeve
    for (const t of [0.1, 0.29]) s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 900, endFreq: 520, q: 2.4, gain: 0.26, attack: 0.04, delay: t }); // it turning over
  },
  hatchetIn(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    const k = jitter(0.05);
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1500 * k, q: 1.2, gain: 0.8 });
    s.tone(o, { seconds: 0.13, wave: 'triangle', freq: 300 * k, endFreq: 180, gain: 0.8 });
    s.tone(o, { seconds: 0.2, wave: 'triangle', freq: 640 * k, endFreq: 610, gain: 0.1 }); // the handle, humming
  },
  hatchetDown(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.6);
    s.noiseBurst(o, { seconds: 0.09, type: 'lowpass', freq: 700, gain: 0.7 });
    s.tone(o, { seconds: 0.1, freq: 130, endFreq: 70, gain: 0.5 });
  },
  hatchetChop(s, pos) {
    const o = s.out(pos?.x, pos?.z, 0.9);
    const k = jitter(0.06);
    s.noiseBurst(o, { seconds: 0.045, type: 'bandpass', freq: 1900 * k, q: 1, gain: 0.7 });
    s.noiseBurst(o, { seconds: 0.12, type: 'lowpass', freq: 900 * k, gain: 0.8, delay: 0.01 });
    s.tone(o, { seconds: 0.12, freq: 190 * k, endFreq: 80, gain: 0.7 });
  },
  shovelClank(s, pos, opts) {
    const o = s.out(pos?.x, pos?.z, 1);
    const k = jitter(0.05);
    const on = opts?.surface;
    const ring = { wood: 0.3, stone: 0.8, metal: 1.15 }[on] ?? 0.7;
    // The blade: a pressed steel plate rings a little, sourly, and not for long.
    s.noiseBurst(o, { seconds: 0.03, type: 'highpass', freq: 2400, gain: 0.45 * ring });
    for (const [f, g, t] of [[1130, 0.2, 0.3], [2690, 0.1, 0.2], [4210, 0.05, 0.13]]) {
      s.tone(o, { seconds: t * (0.55 + 0.45 * ring), wave: 'triangle', freq: f * k, endFreq: f * k * 0.985, gain: g * ring, attack: 0.001 });
    }
    s.tone(o, { seconds: 0.09, freq: 190, endFreq: 95, gain: 0.5 }); // the blow, up the handle
    if (on === 'wood') {
      s.noiseBurst(o, { seconds: 0.09, type: 'bandpass', freq: 560 * k, q: 1.6, gain: 1.0 });
      s.tone(o, { seconds: 0.12, wave: 'triangle', freq: 270 * k, endFreq: 190, gain: 0.4 });
    } else if (on === 'metal') {
      s.noiseBurst(o, { seconds: 0.16, type: 'bandpass', freq: 900 * k, endFreq: 700, q: 3, gain: 0.7 });
      s.tone(o, { seconds: 0.35, wave: 'triangle', freq: 330 * k, endFreq: 305, gain: 0.2 }); // the panel
    } else {
      s.noiseBurst(o, { seconds: 0.07, type: 'bandpass', freq: 1500 * k, q: 1, gain: 0.6 });
      s.noiseBurst(o, { seconds: 0.22, type: 'bandpass', freq: 2600, endFreq: 1700, q: 0.7, gain: 0.45, attack: 0.01, delay: 0.015, grit: true }); // chips
    }
  },

  // ---- the menus (A4, W9): paper, a pencil, the click of a set. Nothing that beeps. ----
  // No: two dull taps, a finger on a wooden desk. (Was a buzz.)
  denied(s) {
    const o = s.out(undefined, undefined, 0.6);
    for (const [delay, k, g] of [[0, 1, 1], [0.095, 0.84, 0.7]]) {
      s.noiseBurst(o, { seconds: 0.065, freq: 900 * k, endFreq: 300, gain: 0.8 * g, delay });
      s.tone(o, { seconds: 0.08, wave: 'triangle', freq: 300 * k, endFreq: 205, gain: 0.4 * g, delay });
    }
  },
  // Down a list: a pencil's tick against the paper.
  uiMove(s) {
    const o = s.out(undefined, undefined, 0.85);
    const k = jitter(0.06);
    s.noiseBurst(o, { seconds: 0.045, type: 'bandpass', freq: 2300 * k, q: 1.2, gain: 0.7, attack: 0.001 });
    s.noiseBurst(o, { seconds: 0.04, freq: 900 * k, endFreq: 400, gain: 0.3 });
  },
  // Picked: the set's push-button, in and out.
  uiPick(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.05, type: 'bandpass', freq: 1500, q: 1.8, gain: 1.2, attack: 0.001 });
    s.tone(o, { seconds: 0.05, wave: 'triangle', freq: 380, endFreq: 250, gain: 0.22 });
    s.noiseBurst(o, { seconds: 0.035, type: 'bandpass', freq: 2500, q: 1.8, gain: 0.75, attack: 0.001, delay: 0.07 });
  },
  // Back, or closed: a page laid over.
  uiBack(s) {
    const o = s.out(undefined, undefined, 0.5);
    s.noiseBurst(o, { seconds: 0.13, type: 'bandpass', freq: 2700, endFreq: 1300, q: 0.8, gain: 0.24, attack: 0.03 });
    s.noiseBurst(o, { seconds: 0.1, type: 'bandpass', freq: 3000, q: 0.8, gain: 0.4, attack: 0.02, grit: true });
    s.noiseBurst(o, { seconds: 0.06, freq: 700, endFreq: 260, gain: 0.45, attack: 0.004, delay: 0.095 });
  },
};
