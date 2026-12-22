// The Hollows (Dec 22; ai/SiegeDead.js): each one posed figure
// (render/PosedFigure.js, hollowModel.js), one draw call; they share one
// geometry. Built at load, so meeting the first one doesn't hitch.

import { PosedFigure } from './PosedFigure.js';
import { hollowSpec, hollowPose } from './hollowModel.js';

export class HollowRenderer {
  // cfg: config.siegeDead.hollow.
  constructor(cfg, zombieCfg) {
    this.cfg = cfg;
    this.zombieCfg = zombieCfg;
  }

  init(scene) {
    const k = this.cfg.look;
    const spec = hollowSpec(k);
    this.pool = [];
    for (let i = 0; i < this.cfg.most; i++) {
      const figure = new PosedFigure({ spec, pose: hollowPose, albedo: k.albedo, poseRate: k.poseRate, hitFlash: [0.9, 0.3, 0.25], hitFlashSeconds: this.zombieCfg.hitFlashSeconds, like: this.pool[0]?.figure ?? null });
      figure.init(scene);
      figure.mesh.name = 'hollow';
      this.pool.push({ figure, zombie: null, life: -1, m: { active: false, x: 0, y: 0, z: 0, facing: 0, flash: 0, seed: i * 5.3, state: '', timer: 0, struck: false, windup: 1, recover: 1, tear: -1, stride: 0, pace: 0, fall: 0 }, walked: 0 });
    }
  }

  // dead: the SiegeDead's list (every kind). eye: { x, z }, Tom.
  update(dt, dead, eye) {
    this.eye = eye;
    let n = 0;
    for (const z of dead) {
      if (z.siege !== 'hollow' || !z.active || z.tier === 'abstract' || n >= this.pool.length) continue;
      this.draw(this.pool[n++], z, dt);
    }
    for (let i = n; i < this.pool.length; i++) {
      this.pool[i].m.active = false;
      this.pool[i].zombie = null;
      this.pool[i].figure.update(this.pool[i].m);
    }
  }

  draw(one, z, dt) {
    const m = one.m;
    const fresh = one.zombie !== z || one.life !== z.lookSeed;
    if (fresh) {
      one.zombie = z;
      one.life = z.lookSeed;
      one.walked = z.walked;
      m.pace = 0;
    }
    const gone = z.state === 'dying' || z.state === 'corpse';
    m.active = true;
    m.state = z.state;
    m.timer = z.timer;
    m.struck = z.struck;
    m.windup = z.attackWindup;
    m.recover = z.attackRecover;
    m.tear = z.tear ? Math.min(1, z.tear.t / z.tear.seconds) : -1;
    m.stride = z.walked / this.cfg.stride;
    if (dt > 0) {
      const walking = Math.min(1, (z.walked - one.walked) / dt / (this.cfg.speed * 0.6));
      m.pace += (walking - m.pace) * Math.min(1, dt * 4);
      one.walked = z.walked;
    }
    m.fall = gone ? Math.min(1, z.timer / z.deathSeconds) : 0;
    // On its face it lies on top of the ground, not half in it.
    const over = z.state === 'corpse' ? 1 : Math.max(0, Math.min(1, (m.fall - 0.4) / 0.4));
    m.x = z.x;
    m.y = z.y + (gone ? over * over * 0.42 - z.sink * 1.2 : -z.sink * z.height);
    m.z = z.z;
    m.facing = z.facing;
    m.flash = z.flash;
    // A little pale by itself, the more the further off (the fog takes most of that): it's seen a long way out.
    const { near, far, from, to } = this.cfg.look.moon;
    const off = Math.max(0, Math.min(1, (Math.hypot(z.x - this.eye.x, z.z - this.eye.z) - from) / (to - from)));
    one.figure.uniforms.uGlow.value = near + (far - near) * off + (z.lit ?? 0) * this.cfg.look.lit;
    one.figure.update(m, dt, fresh);
  }

  setThermal(on, t) {
    for (const one of this.pool) one.figure.setThermal(on, t);
  }

  dispose() {
    for (const one of [...this.pool].reverse()) one.figure.dispose();
  }
}
