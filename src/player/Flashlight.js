// The flashlight: a spotlight held low and to the right, projecting a
// procedural torch pattern, and the game's one real-time shadow. The beam
// lags the view slightly so it feels hand-held, has a wide dim spill
// round it so the edges of the view aren't black, and dims when it's right
// up against a tree, rock or the ground so close surfaces don't flood the
// view with glare. Toggled with the 'flashlight' action.
// Emits 'flashlight:toggled' { on }.

import * as THREE from 'three';
import { makeFlashlightCookie } from '../render/proceduralTextures.js';
import { nearestHit } from '../world/collision.js';

// Session 21: no terrain (inside an interior).
const NO_GROUND = { rayDistance: (origin, dir, maxDistance) => maxDistance };

const DEG_TO_RAD = Math.PI / 180;

export class Flashlight {
  constructor(flashlightConfig, rng, bus) {
    this.cfg = flashlightConfig;
    this.rng = rng;
    this.bus = bus;
  }

  // ground: the GroundField, so the glare check sees hills.
  init(scene, colliders, ground) {
    const c = this.cfg;
    this.colliders = colliders;
    this.ground = ground;
    this.nearby = [];
    this.glareFactor = 1;
    this.surfaceDistance = c.glare.fullDistance;
    this.hit = { distance: 0, facing: 0 };
    this.platform = null; // Session 10b: { x, z, y, half } while up the lookout tower
    this.cookie = makeFlashlightCookie(c, this.rng);
    this.light = new THREE.SpotLight(c.color, c.intensity, c.distance, c.angle * DEG_TO_RAD, c.penumbra, c.decay);
    this.light.map = this.cookie;
    this.light.shadow.camera.near = c.shadowNear;
    this.light.shadow.camera.far = c.distance;
    this.light.shadow.bias = c.shadowBias;
    this.light.shadow.normalBias = c.shadowNormalBias;
    scene.add(this.light, this.light.target);
    // Wide, dim spill round the beam; shares the beam's target. No shadow.
    const sp = c.spill;
    this.spill = new THREE.SpotLight(c.color, sp.intensity, sp.distance, sp.angle * DEG_TO_RAD, sp.penumbra, sp.decay);
    this.spill.target = this.light.target;
    scene.add(this.spill);

    this.offset = new THREE.Vector3(c.offset.x, c.offset.y, c.offset.z);
    this.aim = new THREE.Vector3(0, 0, -1);
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.ray = new THREE.Vector3();
    this.snapAim = true; // point straight ahead on the first frame
    this.setOn(c.startOn);
  }

  // extraCircles: moving things (close zombies) to include in the glare check.
  update(dt, input, camera, extraCircles) {
    if (input.wasPressed('flashlight') && !this.stowed && !(this.yTaken && input.wasPressed('other'))) this.setOn(!this.on);
    if (!this.on) return;

    this.light.position.copy(this.offset).applyQuaternion(camera.quaternion).add(camera.position);
    camera.getWorldDirection(this.forward);
    if (this.snapAim) {
      this.aim.copy(this.forward);
      this.snapAim = false;
    } else {
      this.aim.lerp(this.forward, 1 - Math.exp(-this.cfg.followRate * dt)).normalize();
    }
    this.light.target.position.copy(this.light.position).addScaledVector(this.aim, this.cfg.aimDistance);
    this.spill.position.copy(this.light.position);
    this.updateGlare(dt, extraCircles);
    if (this.outFor > 0) {
      this.outFor -= dt;
      const k = this.outFor > 0.45 ? 0 : Math.sin(this.outFor * 60) > 0.2 ? 0.6 : 0.05; // it comes back in fits
      this.light.intensity *= k;
      this.spill.intensity *= k;
    }
    // stowed (Game sets it): he's in the dozer's cab, where its own roof and grille threw the beam back in his face.
    // A number (the ute, Dec 27): his hands are full, and that much of its spill's left, on the dash or the gun in front of him.
    if (this.stowed) {
      this.light.intensity = 0;
      this.spill.intensity *= this.stowed === true ? 0 : this.stowed;
    }
  }

  // Dec 22 (the Mothman's wings, in the cave): knocked out for this long, still switched on.
  gutter(seconds) {
    this.outFor = seconds;
  }

  // Dec 22 (the trail cams): the torch's two lamps lent to a cutscene, so no light's ever added: the wide one as the
  // camera's own infrared, the beam (its shadows, its shaft in the mist) as a torch in somebody's hand out there.
  // ir: { from, to, intensity, distance, angle (degrees), decay }; torch: { from, to, k } or null (points in the
  // world). Every frame it's lent; handBack() puts both back as they were.
  lend(ir, torch) {
    if (!this.lent) {
      this.lent = { shadow: this.light.castShadow };
      this.irTarget ??= new THREE.Object3D();
      this.light.parent.add(this.irTarget);
      this.spill.target = this.irTarget;
      this.light.visible = true;
      this.spill.visible = true;
    }
    this.spill.position.set(ir.from.x, ir.from.y, ir.from.z);
    this.irTarget.position.set(ir.to.x, ir.to.y, ir.to.z);
    this.spill.intensity = ir.intensity;
    this.spill.distance = ir.distance;
    this.spill.angle = ir.angle * DEG_TO_RAD;
    this.spill.decay = ir.decay;
    this.lent.torch = Boolean(torch) && torch.k > 0;
    this.light.intensity = this.lent.torch ? this.cfg.intensity * torch.k : 0;
    this.light.castShadow = this.lent.shadow;
    if (!torch) return;
    this.light.position.set(torch.from.x, torch.from.y, torch.from.z);
    this.light.target.position.set(torch.to.x, torch.to.y, torch.to.z);
    this.aim.subVectors(this.light.target.position, this.light.position).normalize();
    this.glareFactor = torch.k;
  }

  handBack() {
    if (!this.lent) return;
    this.lent = null;
    this.irTarget.removeFromParent();
    this.spill.target = this.light.target;
    const sp = this.cfg.spill;
    this.spill.distance = sp.distance;
    this.spill.angle = sp.angle * DEG_TO_RAD;
    this.spill.decay = sp.decay;
    this.light.intensity = this.cfg.intensity;
    this.spill.intensity = sp.intensity;
    this.light.visible = this.on;
    this.spill.visible = this.on;
    this.glareFactor = 1;
    this.snapAim = true;
  }

  // Is there a beam out there to see: Tom's, or one in a cutscene?
  get shining() {
    return this.lent ? this.lent.torch : this.on;
  }

  // Dec 22: this frame's light, times k (update sets it afresh every frame).
  brighten(k) {
    this.light.intensity *= k;
    this.spill.intensity *= k;
  }

  // How hard the beam hits a surface goes as facing / distance ^ decay
  // (facing = 1 head-on, near 0 at a glancing angle). If the strongest hit
  // is brighter than a head-on surface at glare.fullDistance, dim the torch
  // so it's no brighter than that: close trees and rocks stop flooding the
  // view, while the ground ahead (a glancing hit) keeps the full beam. The
  // beam is a cone, so a ring of rays is checked as well as the centre.
  updateGlare(dt, extraCircles) {
    const g = this.cfg.glare;
    const decay = this.cfg.decay;
    const origin = this.light.position;
    // Session 21: inside an interior (a room platform with a space) the
    // outdoor world isn't there: no trees, no terrain; its floor, ceiling and
    // walls are what the beam meets.
    const room = this.platform?.space && this.platform.room ? this.platform : null;
    const nearby = room ? (this.nearby.length = 0, this.nearby) : this.colliders.query(origin.x, origin.z, g.fullDistance + g.queryMargin, this.nearby);
    if (extraCircles && !room) for (const c of extraCircles) nearby.push(c);

    this.right.crossVectors(this.aim, THREE.Object3D.DEFAULT_UP).normalize();
    this.up.crossVectors(this.right, this.aim);
    const spread = Math.tan(this.cfg.angle * DEG_TO_RAD * g.ringSpread);
    let strongest = 0;
    this.surfaceDistance = g.fullDistance;
    for (let i = 0; i <= g.ringRays; i++) {
      this.ray.copy(this.aim);
      if (i > 0) {
        const a = (i / g.ringRays) * Math.PI * 2;
        this.ray.addScaledVector(this.right, Math.cos(a) * spread).addScaledVector(this.up, Math.sin(a) * spread).normalize();
      }
      nearestHit(origin, this.ray, nearby, g.fullDistance, this.hit, room ? NO_GROUND : this.ground, g.groundStep);
      if (room?.tower) this.towerHit(origin, this.ray, room, g.fullDistance); // Nov 26: the mothership's tower: its own decks and walls
      else {
        if (this.platform) this.platformHit(origin, this.ray, this.platform, g.platform);
        if (room) this.wallHit(origin, this.ray, room);
      }
      const strength = this.hit.facing / Math.pow(Math.max(this.hit.distance, g.minDistance), decay);
      if (strength > strongest) {
        strongest = strength;
        this.surfaceDistance = this.hit.distance;
      }
    }

    const limit = 1 / Math.pow(g.fullDistance, decay);
    const target = strongest > limit ? Math.max(g.minFactor, limit / strongest) : 1;
    this.glareFactor += (target - this.glareFactor) * (1 - Math.exp(-g.response * dt));
    this.light.intensity = this.cfg.intensity * this.glareFactor;
    this.spill.intensity = this.cfg.spill.intensity * this.glareFactor;
  }

  // Session 10b (Aaron: the tower glared under the torch): up the tower,
  // the platform's floor and the cab roof's underside are close surfaces
  // too (the railing and posts are colliders). Both are flat planes over
  // the platform's square.
  platformHit(origin, dir, pl, cfg) {
    if (dir.y === 0) return;
    const roof = dir.y > 0;
    // Session 16: a room's own ceiling (the storm shelter), no overhang.
    const y = roof ? pl.y + (pl.roofY ?? cfg.roofY) : pl.y;
    const half = roof ? pl.half + (pl.room ? 0 : cfg.roofOverhang) : pl.half;
    const t = (y - origin.y) / dir.y;
    if (t <= 0 || t >= this.hit.distance) return;
    if (Math.abs(origin.x + dir.x * t - pl.x) > half || Math.abs(origin.z + dir.z * t - pl.z) > half) return;
    this.hit.distance = t;
    this.hit.facing = Math.abs(dir.y);
  }

  // Nov 26: a tower's solids (world/towerShape.js), in the platform's frame.
  towerHit(origin, dir, pl, max) {
    const o = (this.towerOrigin ??= { x: 0, y: 0, z: 0 });
    o.x = origin.x - pl.x;
    o.y = origin.y - pl.y;
    o.z = origin.z - pl.z;
    const out = (this.towerOut ??= {});
    const d = pl.tower.ray(o, dir, Math.min(max, this.hit.distance), out, 'see');
    if (out.solid && d < this.hit.distance) {
      this.hit.distance = d;
      this.hit.facing = out.facing;
    }
  }

  // Session 21: a room's four walls (in its own frame: right rx, rz; ahead fx, fz).
  wallHit(origin, dir, pl) {
    const ox = origin.x - pl.x;
    const oz = origin.z - pl.z;
    const lx = ox * pl.rx + oz * pl.rz;
    const lz = ox * pl.fx + oz * pl.fz;
    const dx = dir.x * pl.rx + dir.z * pl.rz;
    const dz = dir.x * pl.fx + dir.z * pl.fz;
    const top = pl.y + (pl.roofY ?? 2.5);
    const test = (t, facing, other, half) => {
      if (t <= 0 || t >= this.hit.distance) return;
      if (Math.abs(other) > half) return;
      const y = origin.y + dir.y * t;
      if (y < pl.y || y > top) return;
      this.hit.distance = t;
      this.hit.facing = facing;
    };
    if (Math.abs(dx) > 1e-6) for (const w of [-pl.hx, pl.hx]) test((w - lx) / dx, Math.abs(dx), lz + (dz * (w - lx)) / dx, pl.hz);
    if (Math.abs(dz) > 1e-6) for (const w of [-pl.hz, pl.hz]) test((w - lz) / dz, Math.abs(dz), lx + (dx * (w - lz)) / dz, pl.hx);
  }

  // Dec 23 (Aaron: "when you drop into sneak mode, the flashlight just turns off automatically"): off as he goes
  // down. It stays off till he turns it on himself, sneaking or not.
  sneak(crouched) {
    if (crouched && !this.sneaking && this.on) this.setOn(false);
    this.sneaking = crouched;
  }

  setOn(on) {
    this.on = on;
    this.light.visible = on;
    this.spill.visible = on;
    if (on) this.snapAim = true;
    this.bus.emit('flashlight:toggled', { on });
  }

  // Quality: shadow on/off and its resolution.
  setShadow(enabled, mapSize) {
    this.light.castShadow = enabled;
    const shadow = this.light.shadow;
    if (shadow.mapSize.x !== mapSize) {
      shadow.mapSize.set(mapSize, mapSize);
      shadow.map?.dispose();
      shadow.map = null; // three.js re-creates it at the new size
    }
  }

  dispose() {
    this.light.shadow.map?.dispose();
    this.light.removeFromParent();
    this.light.target.removeFromParent();
    this.spill.removeFromParent();
    this.cookie.dispose();
  }
}
