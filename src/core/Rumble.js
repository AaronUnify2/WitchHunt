// The controller's motors (Dec 22): a short buzz with a shot, a blow taken,
// a blast. Player calls it wherever the camera kicks or shakes, so the pad
// feels what the view shows. Feature-detected (gamepad.vibrationActuator);
// where the browser has none, or the player's on the keyboard, or it's
// switched off in the settings, nothing happens. The numbers are config.rumble.

export class Rumble {
  // pads: () => the Gamepads (a stand-in for tests).
  constructor(cfg, input, pads = () => globalThis.navigator?.getGamepads?.() ?? []) {
    this.cfg = cfg;
    this.input = input;
    this.pads = pads;
    this.enabled = cfg.enabled;
    this.until = 0; // ms: the buzz playing now
    this.level = 0;
  }

  // strong / weak: 0..1 (the low motor, the high one). seconds: how long.
  pulse(strong, weak, seconds, now = globalThis.performance?.now?.() ?? 0) {
    if (!this.enabled || this.input?.activeDevice !== 'gamepad') return false;
    const s = Math.min(1, strong * this.cfg.strength);
    const w = Math.min(1, weak * this.cfg.strength);
    const level = Math.max(s, w);
    if (level < this.cfg.floor) return false;
    // A smaller one doesn't cut a bigger one short.
    if (now < this.until && level < this.level) return false;
    const actuator = [...this.pads()].find((p) => p?.connected !== false && p?.vibrationActuator)?.vibrationActuator;
    if (!actuator?.playEffect) return false;
    this.level = level;
    this.until = now + seconds * 1000;
    try {
      // Some browsers refuse it (no gesture yet, a pad without motors): then it's quiet.
      actuator.playEffect('dual-rumble', { startDelay: 0, duration: seconds * 1000, strongMagnitude: s, weakMagnitude: w })?.catch?.(() => {});
    } catch {
      return false;
    }
    return true;
  }

  // The camera shook by `amount` (config.feedback's scale: a hit taken 0.35, a blast 1 and up).
  shook(amount) {
    const c = this.cfg.shake;
    this.pulse(amount * c.strong, amount * c.weak, Math.min(c.max, c.seconds + amount * c.perAmount));
  }

  // A gun kicked by `degrees`.
  kicked(degrees) {
    const c = this.cfg.kick;
    this.pulse(degrees * c.strong, degrees * c.weak, c.seconds);
  }
}
