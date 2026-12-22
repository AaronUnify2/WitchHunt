// First-person player: look, walk, sprint (stamina), toggle crouch, jump,
// collision against trunks and rocks, and a subtle head bob. Owns the
// main camera. Movement speed carries over from the M0 test camera,
// whose feel was signed off on the tablet. Walks on the map's rolling
// ground, is slowed by undergrowth off the pathways, and stays inside the
// map (the cliff to the north, dense forest at the other edges).
//
// Combat hooks (set by Weapons each frame): moveMultiplier (aim and fire
// slowdown), lookScale (aim assist, controller only), fovMultiplier
// (aim zoom), kick() (recoil) and shake().

import * as THREE from 'three';
import { Stamina } from './Stamina.js';
import { weaponBob, cameraDip, footfall, STRIDE_LOOP } from './stride.js';
import { resolveCircles } from '../world/collision.js';
import { stepBody } from '../world/towerShape.js';

const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

export class Player {
  // ground: the GroundField (heightAt, undergrowthAt, clamp).
  constructor(playerConfig, renderConfig, feedbackConfig, colliders, ground) {
    this.cfg = playerConfig;
    this.renderCfg = renderConfig;
    this.fbCfg = feedbackConfig;
    this.colliders = colliders;
    this.ground = ground;
    this.spawn = { x: 0, z: 0, yaw: playerConfig.startYaw * DEG_TO_RAD };
  }

  init() {
    const c = this.cfg;
    const r = this.renderCfg;
    this.camera = new THREE.PerspectiveCamera(r.fov, 1, r.near, 1);
    this.camera.rotation.order = 'YXZ'; // yaw, then pitch: no roll creep
    this.position = new THREE.Vector3(); // feet
    this.velocity = { x: 0, z: 0 };
    this.stamina = new Stamina(c.stamina);
    this.nearby = [];
    this.stride = {};
    this.dip = { x: 0, y: 0 };
    this.onStep = null; // Dec 22: (player) each time a foot comes down (Combat plays it)
    this.onLand = null; // (player, fallSpeed)
    this.reset();
  }

  // Where reset() puts the player (home, on the real map). yaw in radians.
  setSpawn(x, z, yaw = this.spawn.yaw) {
    this.spawn = { x, z, yaw };
  }

  // Back to the start: position, facing, stance, stamina, combat hooks.
  reset() {
    const c = this.cfg;
    this.teleport(this.spawn.x, this.spawn.z, this.spawn.yaw);
    this.pitch = 0;
    this.undergrowth = 0;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.verticalSpeed = 0;
    this.onGround = true;
    this.crouched = false;
    this.sprinting = false;
    this.sprintLatched = false; // controller: click L3 once to sprint until you stop
    this.eyeHeight = c.eyeHeight;
    this.bobPhase = 0; // the stride: 0 to STRIDE_LOOP (two steps)
    this.bobAmount = 0;
    this.bobOffset = 0;
    this.bobSide = 0;
    this.landDip = 0;
    this.jumpWanted = 0; // Dec 22: a jump pressed a moment before landing still counts (seconds left)
    this.sprintFov = 1;
    this.stamina.init();
    this.moveMultiplier = 1;
    this.lookScale = 1;
    this.fovMultiplier = 1;
    this.scopeLookScale = 1; // Session 10b: set by Weapons while looking through a scope
    this.platform = null; // M5: { x, z, y, half } while standing up on the lookout tower; Session 16: or down in a room ({ room, hx, hz, rx, rz, fx, fz, blocks })
    this.space = null; // Session 21: the interior Tom's in (world/Interiors.js), or null out on the map
    this.jetpack = false; // Session 16: the debug jetpack (hold jump in the air)
    this.jetFuel = 0;
    this.rooted = false; // M7: caught in the witch's snare: no moving or jumping (looking and shooting still work)
    this.clearShoves();
    this.riding?.eject?.(); // Session 15b: off the quad bike
    this.riding = null; // Session 15b: the quad bike while Tom's on it (it moves him: world/Quad.js)
    this.recoilPitch = 0; // camera kick on top of the aim pitch, settles back
    this.shakeAmount = 0;
    this.shakeTime = 0;
    this.applyCamera();
  }

  // Jump straight to (x, z) on the ground, optionally facing yaw (radians).
  teleport(x, z, yaw = this.yaw) {
    this.dashing = null;
    this.platform = null;
    if (this.riding) {
      // Session 15b: a teleport takes Tom off the quad bike (it stays where it was).
      this.riding.eject?.();
      this.riding = null;
    }
    this.position.set(x, 0, z);
    this.ground.clamp(this.position);
    this.position.y = this.ground.heightAt(this.position.x, this.position.z);
    this.yaw = yaw;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.verticalSpeed = 0;
    this.onGround = true;
    if (this.camera) this.applyCamera();
  }

  // Nov 16 (Aaron: the mutant's backhand, the screamer's wind, the grey's
  // arcs): a shove. (vx, vz) in m/s is added on top of walking and fades
  // out at config player.shove.decay per second; walls still stop it. hop
  // (m/s up) lifts him off his feet for a moment.
  push(vx, vz, hop = 0) {
    if (this.riding || (this.platform && !this.platform.room)) return; // never off the tower, never off the quad
    const max = this.cfg.shove?.max ?? 14;
    this.shoveV.x += vx;
    this.shoveV.z += vz;
    const len = Math.hypot(this.shoveV.x, this.shoveV.z);
    if (len > max) {
      this.shoveV.x *= max / len;
      this.shoveV.z *= max / len;
    }
    if (hop > 0 && this.onGround) {
      this.verticalSpeed = hop;
      this.onGround = false;
    }
  }

  // A scripted carry (a cutscene throwing Tom): from where he is to (x, z)
  // over seconds, eased, lifting him by hop metres at the middle. No
  // collision: the path is chosen clear.
  glideTo(x, z, seconds, hop = 0) {
    this.dashing = null;
    this.glide = { x0: this.position.x, z0: this.position.z, x1: x, z1: z, t: 0, seconds: Math.max(0.05, seconds), hop };
    this.shoveV.x = 0;
    this.shoveV.z = 0;
  }

  // Dec 22 (the alien shield's flit): thrown along (x, z) (a unit vector) for `metres` over `seconds`, in small steps, so
  // nothing solid's gone through. ease: 1 is one speed; more, faster off the mark. round: slipRound. It follows the ground; in the air it carries level. onStep(): each small step, false
  // to stop there. onEnd(stopped): stopped short by something solid.
  startDash({ x, z, metres, seconds, ease = 1, round = 0, onStep = null, onEnd = null }) {
    this.dashing = { x, z, metres, seconds, ease, round, t: 0, gone: 0, side: 0, onStep, onEnd };
    this.shoveV.x = 0;
    this.shoveV.z = 0;
    this.crouched = false;
    this.verticalSpeed = Math.max(0, this.verticalSpeed);
  }

  updateDash(dt) {
    const d = this.dashing;
    const p = this.position;
    d.t = Math.min(d.seconds, d.t + dt);
    const over = d.t > d.seconds - 1e-6;
    const to = over ? d.metres : d.metres * (1 - (1 - d.t / d.seconds) ** d.ease); // hard off the mark, easing into the end
    let go = this.rooted ? 0 : to - d.gone; // (caught by the leg on the way: that's the end of it)
    d.gone = to;
    let stopped = false;
    let edge = false; // aboard the mothership: a deck's edge
    let halted = this.rooted;
    while (go > 1e-6) {
      const step = Math.min(go, 0.2);
      go -= step;
      const x = p.x;
      const z = p.z;
      p.x += d.x * step;
      p.z += d.z * step;
      if (this.platform?.tower) edge = !this.dashOnDeck(p, x, z);
      else if (this.platform?.room) keepInRoom(p, this.platform, this.cfg.radius);
      else {
        resolveCircles(p, this.cfg.radius, this.colliders.query(p.x, p.z, this.cfg.radius, this.nearby), true);
        this.ground.clamp(p);
      }
      stopped = !edge && (p.x - x) * d.x + (p.z - z) * d.z < step * 0.35 && !this.slipRound(d, x, z, step);
      if (!stopped && d.side && (p.x - x) * d.x + (p.z - z) * d.z >= step * 0.35) d.side = 0; // past it
      halted = d.onStep?.() === false || stopped || edge;
      if (halted) break;
    }
    // Out of it at a run (at a standstill, if something stopped it).
    const out = halted ? 0 : this.cfg.walkSpeed * this.cfg.sprintMultiplier;
    this.velocity.x = d.x * out;
    this.velocity.z = d.z * out;
    this.verticalSpeed = Math.max(0, this.verticalSpeed);
    if (!over && !halted) return;
    this.dashing = null;
    d.onEnd?.(stopped);
  }

  // One step of a dash aboard the mothership: out of its walls and onto the floor that's there. Where there isn't one
  // (a deck's edge, a hole), back where he was and false: he stops dead, he's never thrown off.
  dashOnDeck(p, x, z) {
    const pl = this.platform;
    const ph = pl.physicsAt ? pl.physicsAt(p) : pl.physics;
    const at = (this.dashAt ??= { x: 0, z: 0 });
    at.x = p.x - pl.x;
    at.z = p.z - pl.z;
    const y = p.y - pl.y;
    pl.tower.confine(at, this.cfg.radius, y, ph.height ?? 1.8, ph.step);
    const floor = pl.tower.floorAt(at.x, at.z, y, ph.step);
    if (floor < y - ph.step) {
      p.x = x;
      p.z = z;
      return false;
    }
    p.x = pl.x + at.x;
    p.z = pl.z + at.z;
    p.y = pl.y + floor;
    return true;
  }

  // Dead against a trunk or a post, on a dash that goes round them (`round`: the thickest it will): a step to the side
  // instead of forward, the nearer way, and the same way till he's past. False: it isn't one, or there's no room beside it.
  slipRound(d, x, z, step) {
    if (!d.round || this.platform?.room) return false;
    const p = this.position;
    const r = this.cfg.radius;
    const ax = x + d.x * step;
    const az = z + d.z * step;
    const trunk = this.colliders.query(ax, az, r, this.nearby).find((c) => !c.seg && !c.off && !c.noBody && c.r <= d.round && Math.hypot(ax - c.x, az - c.z) < r + c.r);
    if (!trunk) return false;
    d.side ||= Math.sign((x - trunk.x) * d.z - (z - trunk.z) * d.x) || 1;
    p.x = x + d.z * d.side * step;
    p.z = z - d.x * d.side * step;
    resolveCircles(p, r, this.colliders.query(p.x, p.z, r, this.nearby), true);
    this.ground.clamp(p);
    return Math.hypot(p.x - x, p.z - z) > step * 0.25;
  }

  // Nov 16 (Aaron: the grey's mind scramble ray): for seconds, the move
  // and look are both turned around (W is back, A is right, the mouse and
  // the sticks inverted). On foot only.
  scramble(seconds) {
    this.scrambleT = Math.max(this.scrambleT, seconds);
    this.scrambleSeconds = Math.max(this.scrambleT, this.scrambleSeconds || 0);
  }

  get scrambled() {
    return this.scrambleT > 0;
  }

  clearShoves() {
    this.shoveV = { x: 0, z: 0 };
    this.glide = null;
    this.dashing = null; // Dec 22: a flit (startDash)
    this.scrambleT = 0;
    this.scrambleSeconds = 0;
  }

  update(dt, input) {
    if (this.scrambleT > 0) this.scrambleT = Math.max(0, this.scrambleT - dt);
    if (this.riding) {
      // Session 15b: on the quad bike it does the moving; he looks about.
      this.updateLook(input);
      this.updateFeedback(dt);
      this.riding.drive(dt, input, this);
      const settle = 1 - Math.min(1, this.cfg.headBob.returnSpeed * dt);
      this.bobOffset *= settle;
      this.bobSide *= settle;
      this.landDip *= settle;
      this.bobAmount = 0;
      this.jumpWanted = 0;
      this.applyCamera();
      this.riding?.placeCamera?.(this); // the experimental vehicles: the view from the seat (the ute's cab tilts with it)
      return;
    }
    this.updateLook(input);
    this.updateFeedback(dt);
    this.updateStance(input);
    this.jumpWanted = input.wasPressed('jump') ? this.cfg.jumpBuffer ?? 0 : this.jumpWanted - dt;
    if (this.platform?.tower && !this.glide) {
      if (this.dashing) this.updateDash(dt); // Part Two: the flit works aboard
      else this.updateTower(dt, input); // Nov 26: the mothership's tower (floors at every height, low gravity)
    }
    else {
      if (this.glide) this.updateGlide(dt);
      else if (this.dashing) this.updateDash(dt);
      else this.updateMovement(dt, input);
      this.updateVertical(dt, input);
    }
    this.updateEyeHeight(dt);
    this.updateHeadBob(dt);
    this.applyCamera();
  }

  dispose() {}

  updateLook(input) {
    const look = input.getLook();
    let scale = (input.activeDevice === 'gamepad' ? this.lookScale : 1) * this.scopeLookScale; // the mouse is never assisted
    if (this.scrambleT > 0 && !this.riding) scale = -scale; // the grey's ray: mouse and stick inverted, both ways
    const limit = this.cfg.pitchLimit * DEG_TO_RAD;
    this.yaw -= look.x * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch + look.y * scale, -limit, limit);
  }

  // Recoil: kick the view up; most of it settles back, recoilKeep stays.
  kick(degrees) {
    const rad = degrees * DEG_TO_RAD;
    const keep = rad * this.fbCfg.recoilKeep;
    const limit = this.cfg.pitchLimit * DEG_TO_RAD;
    this.pitch = Math.min(limit, this.pitch + keep);
    this.recoilPitch += rad - keep;
    this.rumble?.kicked(degrees);
  }

  shake(amount) {
    amount *= this.shakeScale ?? 1; // Dec 22: the player's setting
    if (amount > this.shakeAmount) this.rumble?.shook(amount); // Dec 22: the pad feels it (core/Rumble.js, set by Game)
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  updateFeedback(dt) {
    const f = this.fbCfg;
    this.recoilPitch -= this.recoilPitch * Math.min(1, f.recoilRecover * dt);
    this.shakeAmount -= this.shakeAmount * Math.min(1, f.shakeDecay * dt);
    this.shakeTime += dt;
    // Dec 22: the view opens a little at a sprint.
    const c = this.cfg;
    const flat = Math.hypot(this.velocity.x, this.velocity.z);
    const wide = this.dashing ? this.dashFov ?? 1 : this.sprinting && !this.riding && flat > c.walkSpeed ? c.sprintFov ?? 1 : 1;
    this.sprintFov += (wide - this.sprintFov) * Math.min(1, (this.dashing ? 16 : 5) * dt);
    const fov = this.fovHeld ?? this.renderCfg.fov * this.fovMultiplier * this.sprintFov; // fovHeld: a cutscene's, the world running on under it
    if (Math.abs(this.camera.fov - fov) > 1e-3) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  updateStance(input) {
    if (input.wasPressed('crouch')) {
      this.crouched = !this.crouched;
      if (this.crouched) this.sprintLatched = false;
    }
    if (input.wasPressed('sprint')) {
      this.crouched = false; // sprinting stands you up
      if (input.activeDevice === 'gamepad') this.sprintLatched = true;
    }
  }

  updateGlide(dt) {
    const g = this.glide;
    g.t = Math.min(g.seconds, g.t + dt);
    const k = g.t / g.seconds;
    const e = 1 - (1 - k) * (1 - k); // fast off the hit, slowing into the landing
    const p = this.position;
    p.x = g.x0 + (g.x1 - g.x0) * e;
    p.z = g.z0 + (g.z1 - g.z0) * e;
    this.velocity.x = 0;
    this.velocity.z = 0;
    const floor = this.ground.heightAt(p.x, p.z);
    p.y = floor + Math.sin(Math.PI * k) * g.hop;
    this.onGround = true;
    this.verticalSpeed = 0;
    if (g.t >= g.seconds) this.glide = null;
  }

  // The stick as a wished-for velocity (m/s, flat), with sprint, stamina, crouch, the aim's slowdown.
  wishVelocity(dt, input) {
    const c = this.cfg;
    const raw = input.getMove();
    const move = this.scrambleT > 0 ? { x: -raw.x, y: -raw.y } : raw; // the grey's ray: W is back, A is right
    const amount = Math.hypot(move.x, move.y);
    const moving = amount >= c.sprintMinMove;
    if (!moving || this.stamina.empty) this.sprintLatched = false;
    // Dec 22 (Settings: Sprint by itself): flat out and forward for a moment, he breaks into a run.
    this.flatOut = this.autoSprint && amount >= 0.92 && move.y > 0.5 && !this.crouched && !this.stamina.empty ? (this.flatOut ?? 0) + dt : 0;
    if (this.flatOut >= c.autoSprintAfter) this.sprintLatched = true;

    // No sprinting while aiming or just after firing (moveMultiplier < 1).
    const wantSprint = (this.sprintLatched || input.isDown('sprint')) && moving && !this.crouched && this.moveMultiplier >= 1 && !this.rooted;
    this.sprinting = wantSprint && (this.sprinting ? !this.stamina.empty : this.stamina.canStart);
    this.stamina.update(dt, this.sprinting);

    let speed = this.rooted ? 0 : c.walkSpeed * this.moveMultiplier;
    if (this.sprinting) speed *= c.sprintMultiplier;
    else if (this.crouched) speed *= c.crouchMultiplier;
    // Undergrowth off the pathways slows every pace (Session 21: none on a room's floor).
    this.undergrowth = this.platform?.room ? 0 : this.ground.undergrowthAt(this.position.x, this.position.z);
    speed *= 1 + (c.undergrowthMultiplier - 1) * this.undergrowth;

    // Stick direction relative to where the player faces, flat on the ground.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    return { x: (cos * move.x - sin * move.y) * speed, z: (-sin * move.x - cos * move.y) * speed };
  }

  updateMovement(dt, input) {
    const c = this.cfg;
    const { x: targetX, z: targetZ } = this.wishVelocity(dt, input);

    const speeding = Math.hypot(targetX, targetZ) >= Math.hypot(this.velocity.x, this.velocity.z);
    const maxDelta = (speeding ? c.acceleration : c.deceleration) * dt;
    this.velocity.x += clampDelta(targetX - this.velocity.x, maxDelta);
    this.velocity.z += clampDelta(targetZ - this.velocity.z, maxDelta);

    const p = this.position;
    p.x += this.velocity.x * dt;
    p.z += this.velocity.z * dt;
    const sv = this.shoveV;
    if (sv.x || sv.z) {
      // A shove: on top of the walk, fading out (walls stop it below).
      p.x += sv.x * dt;
      p.z += sv.z * dt;
      const fade = Math.exp(-(c.shove?.decay ?? 5) * dt);
      sv.x *= fade;
      sv.z *= fade;
      if (Math.hypot(sv.x, sv.z) < 0.05) sv.x = sv.z = 0;
    }
    const pl = this.platform;
    if (pl?.room) {
      // Session 16: down in a room (the storm shelter): its walls keep you in, round its furniture.
      keepInRoom(p, pl, c.radius);
      return;
    }
    if (pl) {
      // Up on the tower: the railing keeps you on the platform.
      const lim = pl.half - c.radius;
      p.x = Math.max(pl.x - lim, Math.min(pl.x + lim, p.x));
      p.z = Math.max(pl.z - lim, Math.min(pl.z + lim, p.z));
      return;
    }
    resolveCircles(p, c.radius, this.colliders.query(p.x, p.z, c.radius, this.nearby), true);
    this.ground.clamp(p);
  }

  // M5: step onto a raised platform (the lookout tower), or back down to
  // (x, z) on the ground with platform null.
  setPlatform(platform, x, z) {
    this.dashing = null;
    this.platform = platform;
    this.towerSafe = null;
    this.position.x = x;
    this.position.z = z;
    this.position.y = platform ? platform.y : this.ground.heightAt(x, z);
    this.verticalSpeed = 0;
    this.onGround = true;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.applyCamera();
  }

  updateVertical(dt, input) {
    const c = this.cfg;
    if ((input.wasPressed('jump') || this.jumpWanted > 0) && this.onGround && !this.rooted) {
      this.jumpWanted = 0;
      if (this.crouched) this.crouched = false; // jump from a crouch just stands up
      else {
        this.verticalSpeed = c.jumpSpeed;
        this.onGround = false;
      }
    }
    const floor = this.platform ? this.platform.y : this.ground.heightAt(this.position.x, this.position.z);
    if (!this.onGround) {
      this.verticalSpeed -= c.gravity * dt;
      // Session 16 (debug): the jetpack: holding jump in the air climbs while there's fuel.
      const jp = c.jetpack;
      if (this.jetpack && jp && !this.platform && input.isDown('jump') && this.jetFuel > 0) {
        this.verticalSpeed = Math.min(jp.maxRise, this.verticalSpeed + jp.thrust * dt);
        this.jetFuel = Math.max(0, this.jetFuel - dt);
      }
      this.position.y += this.verticalSpeed * dt;
      // Session 25 (Aaron: jumping in the storm shelter put his head through its
      // ceiling): inside a room the head stays under its roof (every interior).
      const pl = this.platform;
      if (pl?.room && pl.roofY !== undefined) {
        const top = Math.max(floor, pl.y + pl.roofY - this.eyeHeight - (c.headroom ?? 0.15));
        if (this.position.y > top) {
          this.position.y = top;
          this.verticalSpeed = Math.min(0, this.verticalSpeed);
        }
      }
      if (this.position.y <= floor) {
        const fall = -this.verticalSpeed;
        this.position.y = floor;
        this.verticalSpeed = 0;
        this.onGround = true;
        this.landed(fall);
        if (this.jetpack) this.jetFuel = c.jetpack.seconds; // refilled on landing
      }
    } else {
      this.position.y = floor; // walk over the hills
    }
  }

  // Nov 26: in the mothership's tower (world/towerShape.js on the room platform: pl.tower, pl.physics):
  // whatever's under his feet is the floor, decks overhead are ceilings, and gravity is low. The same step
  // the tests climb with (stepBody). The tower's frame is the platform's (pl.x, pl.z; heights from pl.y).
  updateTower(dt, input) {
    const c = this.cfg;
    const pl = this.platform;
    const p = this.position;
    const ph = pl.physicsAt ? pl.physicsAt(p) : pl.physics;
    const wish = this.wishVelocity(dt, input);
    let jump = false;
    if ((input.wasPressed('jump') || this.jumpWanted > 0) && this.onGround && !this.rooted) {
      this.jumpWanted = 0;
      if (this.crouched) this.crouched = false; // jump from a crouch just stands up
      else jump = true;
    }
    const sv = this.shoveV;
    const push = sv.x || sv.z ? { x: sv.x * dt, z: sv.z * dt } : null;
    if (push) {
      const fade = Math.exp(-(c.shove?.decay ?? 5) * dt);
      sv.x *= fade;
      sv.z *= fade;
      if (Math.hypot(sv.x, sv.z) < 0.05) sv.x = sv.z = 0;
    }
    const b = (this.towerBody ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, onGround: true });
    b.x = p.x - pl.x;
    b.z = p.z - pl.z;
    b.y = p.y - pl.y;
    b.vx = this.velocity.x;
    b.vz = this.velocity.z;
    b.vy = this.verticalSpeed;
    b.onGround = this.onGround;
    const phys = (this.towerPhys ??= {});
    Object.assign(phys, ph, { accel: c.acceleration, decel: c.deceleration, radius: c.radius, height: this.crouched ? ph.crouchHeight ?? 1.2 : ph.height ?? 1.8 });
    stepBody(b, wish, jump, dt, pl.tower, phys, push);
    // Fallen out of everything (it shouldn't happen): back where he last stood.
    if (b.y < (pl.tower.bounds?.y0 ?? 0) - (ph.catchBelow ?? 6) && this.towerSafe) {
      Object.assign(b, this.towerSafe, { vx: 0, vz: 0, vy: 0, onGround: true });
    } else if (b.onGround) {
      this.towerSafe ??= { x: 0, y: 0, z: 0 };
      this.towerSafe.x = b.x;
      this.towerSafe.y = b.y;
      this.towerSafe.z = b.z;
    }
    p.x = pl.x + b.x;
    p.z = pl.z + b.z;
    p.y = pl.y + b.y;
    this.velocity.x = b.vx;
    this.velocity.z = b.vz;
    this.verticalSpeed = b.vy;
    this.onGround = b.onGround;
  }

  updateEyeHeight(dt) {
    const c = this.cfg;
    const target = this.crouched ? c.crouchEyeHeight : c.eyeHeight;
    this.eyeHeight += (target - this.eyeHeight) * Math.min(1, c.crouchTransitionSpeed * dt);
  }

  // Dec 22: the camera dips once a step, on the same stride as the gun's sway and his footsteps
  // (player/stride.js; it bobbed four times a second at a walk, which read as a shake).
  updateHeadBob(dt) {
    const c = this.cfg;
    const b = c.headBob;
    const speed = this.onGround ? Math.hypot(this.velocity.x, this.velocity.z) : 0;
    const stride = weaponBob(speed, c.walkSpeed, c.walkSpeed * c.sprintMultiplier, b, this.stride);
    const ease = Math.min(1, b.returnSpeed * dt);
    this.bobAmount += (stride.amount * (this.bobScale ?? 1) - this.bobAmount) * ease;
    if (speed > 0.3) {
      const from = this.bobPhase;
      const to = from + stride.stepsPerSecond * dt * TWO_PI;
      if (footfall(from, to)) this.onStep?.(this);
      this.bobPhase = to % STRIDE_LOOP;
    }
    cameraDip(this.bobPhase, this.bobAmount, b.sideRatio, this.dip);
    this.bobOffset = this.dip.y;
    this.bobSide = this.dip.x;
    // Landing: his knees take it.
    this.landDip -= this.landDip * Math.min(1, b.landRecover * dt);
  }

  // Dec 22: down off a jump or a drop: the view dips by how hard he lands.
  landed(fallSpeed) {
    const b = this.cfg.headBob;
    if (fallSpeed < b.landMin) return;
    this.landDip = Math.min(b.landMax, fallSpeed * b.landPerSpeed);
    this.onLand?.(this, fallSpeed);
  }

  applyCamera() {
    const p = this.position;
    // Shake: two out-of-step sines, small angles (radians).
    const sx = Math.sin(this.shakeTime * 47) * this.shakeAmount * 0.02;
    const sy = Math.sin(this.shakeTime * 61 + 1.3) * this.shakeAmount * 0.02;
    const side = this.bobSide;
    this.camera.position.set(p.x + Math.cos(this.yaw) * side, p.y + this.eyeHeight + this.bobOffset - this.landDip, p.z - Math.sin(this.yaw) * side);
    this.camera.rotation.set(this.pitch + this.recoilPitch + sy, this.yaw + sx, 0);
    this.camera.updateMatrixWorld();
  }

  setFar(far) {
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  get stance() {
    if (!this.onGround) return 'air';
    if (this.sprinting) return 'sprint';
    return this.crouched ? 'crouch' : 'stand';
  }
}

// Session 16: keep p (radius r) inside a room platform: a box hx by hz
// round (x, z) in its own frame (right rx, rz; ahead fx, fz), and out of
// its blocks ([x0, x1, z0, z1] in that frame: the furniture).
export function keepInRoom(p, pl, r) {
  const dx = p.x - pl.x;
  const dz = p.z - pl.z;
  let lx = dx * pl.rx + dz * pl.rz;
  let lz = dx * pl.fx + dz * pl.fz;
  for (const [x0, x1, z0, z1] of pl.blocks ?? []) {
    const cx = Math.max(x0, Math.min(x1, lx));
    const cz = Math.max(z0, Math.min(z1, lz));
    const ex = lx - cx;
    const ez = lz - cz;
    const d = Math.hypot(ex, ez);
    if (d >= r) continue;
    if (d > 1e-6) {
      lx = cx + (ex / d) * r;
      lz = cz + (ez / d) * r;
    } else {
      // Inside it: out the nearest side.
      const outs = [[x0 - r - lx, 0], [x1 + r - lx, 0], [0, z0 - r - lz], [0, z1 + r - lz]];
      outs.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
      lx += outs[0][0];
      lz += outs[0][1];
    }
  }
  lx = Math.max(-pl.hx + r, Math.min(pl.hx - r, lx));
  lz = Math.max(-pl.hz + r, Math.min(pl.hz - r, lz));
  p.x = pl.x + pl.rx * lx + pl.fx * lz;
  p.z = pl.z + pl.rz * lx + pl.fz * lz;
}

function clampDelta(delta, max) {
  return Math.max(-max, Math.min(max, delta));
}
