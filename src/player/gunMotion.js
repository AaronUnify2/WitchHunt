// How the weapon in hand moves with Tom (Dec 22; docs/PART_ONE_AUDIT.md M4 and
// W10): lowered across his body at a sprint, snapping back up to fire, aim or
// stop; trailing the view a little as he turns and springing back. And the
// timing of working a bolt or a pump. Numbers: config.viewModel.sprintPose,
// .lag, .bolt and .pump. No three.js: plain numbers, tested.

const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// How far down the gun is (0 up, 1 lowered), a step on. wants: he's running
// and nothing needs the gun. Down in cfg.lowerSeconds, up in cfg.raiseSeconds.
export function stepLower(k, wants, dt, cfg) {
  return wants ? Math.min(1, k + dt / cfg.lowerSeconds) : Math.max(0, k - dt / cfg.raiseSeconds);
}

// Is he running with nothing to do with his hands? (Not just after a shot or a
// swing, aiming, reloading, or getting a weapon out.)
export function gunCanDrop(player, weapons, cfg) {
  return Boolean(
    player.sprinting && player.onGround && player.speed > player.cfg.walkSpeed * cfg.minSpeed
    && !weapons.aiming && weapons.zoom < 0.2 && !weapons.state?.reloading
    && weapons.shotTime > cfg.afterShot && weapons.swingTime > cfg.afterSwing,
  );
}

// The gun behind the view: a spring dragged by the turn (yaw, pitch, radians).
export class GunLag {
  constructor(cfg) {
    this.cfg = cfg;
    this.reset();
  }

  reset() {
    this.yaw = 0;
    this.pitch = 0;
    this.vy = 0;
    this.vp = 0;
    this.last = null;
  }

  // yaw, pitch: where he's looking now. A jump no hand could make (a teleport,
  // a cut) moves nothing. Clamped, so a fast flick never throws the gun away.
  step(yaw, pitch, dt) {
    const c = this.cfg;
    if (!(dt > 0)) return;
    if (this.last) {
      let dy = (yaw - this.last.yaw) % TAU;
      if (dy > Math.PI) dy -= TAU;
      if (dy < -Math.PI) dy += TAU;
      const dp = pitch - this.last.pitch;
      if (Math.abs(dy) < c.jump && Math.abs(dp) < c.jump) {
        this.yaw = clamp(this.yaw - dy * c.drag, -c.maxYaw, c.maxYaw);
        this.pitch = clamp(this.pitch - dp * c.drag, -c.maxPitch, c.maxPitch);
      }
    } else this.last = { yaw, pitch };
    this.last.yaw = yaw;
    this.last.pitch = pitch;
    // Small steps, so a slow frame doesn't set the spring ringing.
    const n = Math.ceil(dt / 0.02);
    const h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) {
      this.vy += (-c.spring * this.yaw - c.damping * this.vy) * h;
      this.vp += (-c.spring * this.pitch - c.damping * this.vp) * h;
      this.yaw += this.vy * h;
      this.pitch += this.vp * h;
    }
  }
}

// The bolt t seconds after the shot: { lift 0..1 (the handle up), back 0..1,
// hand 0..1 (his hand from the grip to the knob) }. k: cfg's times as shares of
// `interval` (the time between shots). Fills `out`.
export function boltPose(t, interval, k, out) {
  const u = t / interval;
  const span = (a, b) => ease(clamp((u - a) / (b - a), 0, 1));
  out.hand = span(k.reach, k.lift) * (1 - span(k.down, k.home));
  out.lift = span(k.lift, k.pull) * (1 - span(k.shut, k.down));
  out.back = span(k.pull, k.open) * (1 - span(k.push, k.shut));
  return out;
}

// The pump t seconds after the shot: 0 forward, 1 right back.
export function pumpBack(t, k) {
  return ease(clamp((t - k.start) / (k.back - k.start), 0, 1)) * (1 - ease(clamp((t - k.push) / (k.home - k.push), 0, 1)));
}

// Dec 23: how far the flare gun's barrel is broken open (0..1), `since` seconds after its shot: down, a moment for
// the next flare to go in, and snapped shut. c: config.viewModel.flareBreak { from, open, hold, shut } (seconds).
export function breakOpen(since, c) {
  const t = since - c.from;
  if (!(t > 0) || t >= c.open + c.hold + c.shut) return 0;
  if (t < c.open) return ease(t / c.open);
  if (t < c.open + c.hold) return 1;
  return 1 - (t - c.open - c.hold) / c.shut;
}
