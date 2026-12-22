// Tom's stride (Dec 22): one step for everything that walks with him. The
// camera's dip (Player), the gun's sway (ViewModel) and his footsteps
// (Player.onStep) all read the same phase; the camera used to bob four times
// a second at a walk (six and a half at a sprint) while the gun swung at
// under two. Pure functions; the numbers are config.viewModel.bob (the pace)
// and config.player.headBob (the camera).

export const STRIDE_LOOP = Math.PI * 4; // two steps: left, right
const STEP = Math.PI * 2;

// Weapon sway for a ground speed: steps per second (walk pace up to sprint
// pace, never below a floor when creeping) and the dip size in metres.
// Fills and returns `out`.
export function weaponBob(speed, walkSpeed, sprintSpeed, cfg, out = {}) {
  if (speed <= 0.01) {
    out.stepsPerSecond = cfg.minStepsPerSecond;
    out.amount = 0;
    return out;
  }
  let stepsPerSecond;
  let amount;
  if (speed <= walkSpeed) {
    const t = speed / walkSpeed;
    stepsPerSecond = Math.max(cfg.minStepsPerSecond, cfg.walkStepsPerSecond * t);
    amount = cfg.amount * t;
  } else {
    const t = Math.min(1, (speed - walkSpeed) / (sprintSpeed - walkSpeed));
    stepsPerSecond = cfg.walkStepsPerSecond + (cfg.sprintStepsPerSecond - cfg.walkStepsPerSecond) * t;
    amount = cfg.amount * (1 + (cfg.sprintAmount - 1) * t);
  }
  out.stepsPerSecond = stepsPerSecond;
  out.amount = amount;
  return out;
}

// Did a foot come down between two phases (radians, `to` not wrapped yet)?
// It lands at the bottom of the dip: halfway through each step.
export function footfall(from, to) {
  return Math.floor((to + Math.PI) / STEP) > Math.floor((from + Math.PI) / STEP);
}

// The camera's offset at a phase: { y (down, 0 at the top of the step), x
// (side to side, once every two steps) } in metres, for a dip of `amount`.
export function cameraDip(phase, amount, sideRatio, out = {}) {
  out.y = (Math.cos(phase) - 1) * 0.5 * amount;
  out.x = Math.sin(phase * 0.5) * amount * sideRatio;
  return out;
}
