// The atmosphere (Session 10, style pass 1): the low ground mist in every
// fogged material (atmosphereShader.js), the drifting mist billboards near
// you (GroundMist.js), fog nights (world/fogNights.js), fireflies
// (Fireflies.js), dust in the torch beam (BeamDust.js), shafts of
// moonlight in the clearings (LightShafts.js), the torch's visible
// beam (TorchBeam.js), autumn leaves coming down by day (FallingLeaves.js)
// and Tom's breath in the cold (Breath.js). Sky owns the
// colours and the fog itself; this feeds it the fog night's thickness and
// feeds the shader the mist's values each frame.
//
// Fog nights shrink the draw distance with the fog (viewDistance()), so a
// fog night costs the tablet less, not more.

import * as THREE from 'three';
import { atmosphereUniforms } from './atmosphereShader.js';
import { GroundMist } from './GroundMist.js';
import { Fireflies } from './Fireflies.js';
import { BeamDust } from './BeamDust.js';
import { LightShafts } from './LightShafts.js';
import { TorchBeam } from './TorchBeam.js';
import { FallingLeaves } from './FallingLeaves.js';
import { Breath, coldAt } from './Breath.js';
import { isFogNight, fogNightAmount } from '../world/fogNights.js';
import { DEBUG } from '../debug/DebugMenu.js';

const FORCE_STEPS = ['auto', 'on', 'off'];

export class Atmosphere {
  // fogCfg: config.fog. presets: config.quality.presets.
  constructor(fogCfg, presets, seed, rng) {
    this.cfg = fogCfg;
    this.seed = seed;
    this.rng = rng;
    const most = (key) => Math.max(...Object.values(presets).map((q) => q[key] ?? 0));
    this.maxPuffs = most('mistPuffs');
    this.maxFireflies = most('fireflies');
    this.maxDust = most('beamDust');
    this.maxLeaves = most('fallingLeaves');
    this.hour = 12; // Dec 22 (Game, each frame): the hour, whether Tom's breath may show, how winded he is
    this.breathing = false;
    this.effort = 0;
    this.quality = 0; // the preset's mist strength
    this.heightMist = true; // debug switches
    this.force = 'auto';
    this.amount = 0; // the fog night's thickness now
    this.drift = { x: 0, z: 0 };
    this.wrongFog = null; // Session 26: the Caller's pull on the mist (story/Caller.js sets it), or null
    this.windDir = new THREE.Vector2(fogCfg.mist.drift.x, fogCfg.mist.drift.z).normalize();
    this.foggyCache = new Map();
    this.uniforms = atmosphereUniforms; // the shader's shared values (handy in the console)
    this.torch = {
      on: false,
      position: new THREE.Vector3(),
      aim: new THREE.Vector3(),
      color: new THREE.Color(),
      range: 1,
      cosOuter: 0,
      cosInner: 1,
      strength: 0,
    };
  }

  // ground: heightAt(x, z). map: from generateMap() (shafts go in its
  // clearings). avoid: rectangles { x0, x1, z0, z1 } where no mist sheets stand.
  // wind: Forest's gust ({ level }). covered: the ground under roofs (world/coveredGround.js).
  init(scene, ground, map, avoid = [], wind = null, covered = null) {
    this.ground = ground;
    this.wind = wind;
    this.mist = new GroundMist(this.cfg.puffs, this.maxPuffs, this.rng);
    this.mist.init(scene, ground);
    this.mist.avoid = avoid;
    this.fireflies = new Fireflies(this.cfg.fireflies, this.maxFireflies, this.rng.fork('fireflies'));
    this.fireflies.init(scene);
    this.dust = new BeamDust(this.cfg.beamDust, this.maxDust, this.rng.fork('dust'));
    this.dust.init(scene);
    this.shafts = new LightShafts(this.cfg.shafts, map, this.rng.fork('shafts'));
    this.shafts.init(scene, ground);
    this.beam = new TorchBeam(this.cfg.torchBeam);
    this.beam.init(scene);
    this.leaves = new FallingLeaves(this.cfg.leaves, this.maxLeaves, this.rng.fork('leaves'));
    this.leaves.init(scene, ground, covered);
    this.breath = new Breath(this.cfg.breath, this.rng.fork('breath'));
    this.breath.init(scene, this.mist.noise);
    this.pixels = 500; // pixels per metre at 1 m (setViewport)
  }

  // The drawing buffer's height in pixels and the camera's vertical field
  // of view (degrees), so particles are sized in metres.
  setViewport(heightPixels, fovDegrees) {
    this.pixels = heightPixels / (2 * Math.tan((fovDegrees * Math.PI) / 360));
  }

  // From the Quality preset.
  setQuality(preset) {
    this.quality = preset.mist ?? 0;
    this.mist.setCount(preset.mistPuffs ?? 0);
    this.fireflies.setCount(preset.fireflies ?? 0);
    this.dust.setCount(preset.beamDust ?? 0);
    this.shafts.setQuality(preset.lightShafts ?? 0);
    this.beam.setQuality(preset.torchBeam ?? 0);
    this.leaves.setCount(preset.fallingLeaves ?? 0);
    this.breath.on = Boolean(preset.breath);
  }

  isFoggy(night) {
    if (!this.foggyCache.has(night)) this.foggyCache.set(night, isFogNight(this.seed, night, this.cfg.nights));
    return this.foggyCache.get(night);
  }

  // The fog night's thickness for the clock now (the debug switch wins).
  fogNightNow(clock) {
    if (this.force === 'on') return 1;
    if (this.force === 'off') return 0;
    return fogNightAmount(clock.phase, clock.phaseProgress, clock.day, (n) => this.isFoggy(n), this.cfg.nights);
  }

  // Before sky.update(): tells the sky how foggy it is.
  preUpdate(clock, sky) {
    this.amount = this.fogNightNow(clock);
    sky.setFogNight(this.amount);
  }

  // After sky.update() (the mist's colour and strength are fresh).
  // flashlight: the player's Flashlight.
  update(dt, camera, sky, flashlight) {
    this.updateInner(dt, camera, sky, flashlight);
    if (this.noShafts) this.shafts.mesh.visible = false; // Dec 1 (Game: the infrared trail cam's look)
    if (this.noFireflies) this.fireflies.points.visible = false; // Dec 22: infrared sees no fireflies either (they read as sparks)
  }

  updateInner(dt, camera, sky, flashlight) {
    // Session 10b: through the heat scope there's no mist, no particles, no beams.
    // Session 21: nor inside an interior (world/Interiors.js).
    if (this.thermal || this.inside) {
      atmosphereUniforms.uMistShape.value.x = 0;
      for (const fx of [this.mist.mesh, this.fireflies.points, this.dust.points, this.shafts.mesh, this.beam.mesh, this.leaves.points, this.breath.points]) fx.visible = false;
      return;
    }
    const m = this.cfg.mist;
    const n = this.cfg.nights;
    // Session 26: while the Caller's fog moves wrong, the low mist's flow slows, stops and runs backward.
    const wrong = this.wrongFog;
    const flow = wrong ? 1 - Math.max(wrong.inhale, wrong.exhale) * (wrong.reverse ?? 2) : 1;
    this.drift.x += m.drift.x * dt * flow;
    this.drift.z += m.drift.z * dt * flow;
    const strength = this.heightMist ? sky.mistAmount * this.quality * (1 + (n.mistBoost - 1) * this.amount) : 0;
    const p = camera.position;
    const u = atmosphereUniforms;
    u.uMistShape.value.set(strength, m.layerHeight, this.ground.heightAt(p.x, p.z), m.hollowCap);
    // Wrap the drift so the shader's noise coordinates stay small.
    const wrap = 1000;
    u.uMistFlow.value.set(m.noiseScale, m.reach, -((this.drift.x * m.noiseScale) % wrap), -((this.drift.z * m.noiseScale) % wrap));
    u.uMistLook.value.set(m.noiseAmount, m.maxOpacity, 0, 0);
    u.uMistColor.value.copy(sky.mistColor);

    const t = this.torch;
    const f = flashlight;
    t.on = f.shining ?? f.on;
    if (t.on) {
      const fc = f.cfg;
      t.position.copy(f.light.position);
      t.aim.copy(f.aim);
      t.color.copy(f.light.color);
      t.range = fc.distance;
      t.cosOuter = Math.cos(fc.angle * (Math.PI / 180));
      t.cosInner = Math.cos(fc.angle * (1 - fc.penumbra) * (Math.PI / 180));
      t.strength = f.glareFactor;
    }
    // Session 26: the Caller's call brings the mist up even in clear weather (wrongFog.amount).
    // Round 2, step 6: and so does the fog funnel's wall (wallMist: story/FogFunnel.js).
    const puffAmount = Math.max(sky.mistAmount * (1 + (n.mistBoost - 1) * this.amount), wrong ? wrong.amount * Math.max(wrong.inhale, wrong.exhale) : 0, this.wallMist ?? 0);
    this.mist.update(dt, camera, puffAmount, sky.mistColor, sky.fog.far, { x: this.windDir.x, z: this.windDir.y }, t, wrong);
    const groundY = u.uMistShape.value.z;
    const ff = this.cfg.fireflies;
    const fireflies = sky.night * (1 - sky.blood) * (1 - ff.fogNightCut * this.amount);
    this.fireflies.update(dt, camera, fireflies, groundY, this.pixels);
    const bd = this.cfg.beamDust;
    this.dust.update(dt, camera, t, bd.day + (1 - bd.day) * sky.night, this.pixels);
    // Shafts and the beam show in the mist, more on a fog night, never on the blood night.
    const sh = this.cfg.shafts;
    const haze = Math.min(1, sky.mistAmount) * (1 - sky.blood);
    this.shafts.update(dt, sky.lightDir, sky.light.color, haze * (1 - sh.fogNightCut * this.amount), sky.fog.far);
    const tb = this.cfg.torchBeam;
    this.beam.update(t, (tb.day + (1 - tb.day) * sky.night) * (tb.clear + (1 - tb.clear) * haze) * (1 + (tb.fogNightBoost - 1) * this.amount));
    this.leaves.update(dt, camera, sky, (1 - sky.night) * (1 - sky.blood), this.wind?.level ?? 0, this.pixels);
    this.breath.update(dt, camera, sky, coldAt(this.hour, sky.night, this.cfg.breath), this.effort, this.breathing && !this.byTheFire(p), f.on, this.pixels);
  }

  // Inside the station's cabin (its stove's lit), where no mist stands either.
  byTheFire(p) {
    for (const a of this.mist.avoid) if (p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1) return true;
    return false;
  }

  // The draw distance to use: the preset's, or less while the fog is in
  // (in steps, so the chunk culling isn't redone every frame).
  viewDistance(presetDistance, fogFar) {
    const step = this.cfg.nights.drawDistanceStep;
    return Math.min(presetDistance, Math.ceil(fogFar / step) * step);
  }

  overlayLine(clock) {
    const night = clock.day; // tonight, or the night in progress
    const next = `night ${night} ${this.isFoggy(night) ? 'foggy' : 'clear'}`;
    const shown = this.mist.mesh.visible ? this.mist.count : 0;
    return `fog night ${Math.round(this.amount * 100)}% (${this.force}, ${next})  mist ${(atmosphereUniforms.uMistShape.value.x).toFixed(2)}  puffs ${shown}`;
  }

  addDebugItems(menu, notify) {
    const display = menu.category(DEBUG.display);
    display.addItem(
      () => `Fog night: ${this.force}`,
      () => {
        this.force = FORCE_STEPS[(FORCE_STEPS.indexOf(this.force) + 1) % FORCE_STEPS.length];
        notify(this.force === 'auto' ? 'Fog nights: from the seed' : `Fog night forced ${this.force}`);
      },
    );
    display.addItem(
      () => `Ground mist (shader): ${this.heightMist ? 'on' : 'off'}`,
      () => (this.heightMist = !this.heightMist),
    );
    display.addItem(
      () => `Mist billboards: ${this.mist.enabled ? 'on' : 'off'}`,
      () => (this.mist.enabled = !this.mist.enabled),
    );
    display.addItem(
      () => `Fireflies: ${this.fireflies.enabled ? 'on' : 'off'}`,
      () => (this.fireflies.enabled = !this.fireflies.enabled),
    );
    display.addItem(
      () => `Dust in the torch beam: ${this.dust.enabled ? 'on' : 'off'}`,
      () => (this.dust.enabled = !this.dust.enabled),
    );
    display.addItem(
      () => `Light shafts: ${this.shafts.enabled ? 'on' : 'off'}`,
      () => (this.shafts.enabled = !this.shafts.enabled),
    );
    display.addItem(
      () => `Torch beam in the air: ${this.beam.enabled ? 'on' : 'off'}`,
      () => (this.beam.enabled = !this.beam.enabled),
    );
    display.addItem(
      () => `Falling leaves: ${this.leaves.enabled ? 'on' : 'off'}`,
      () => (this.leaves.enabled = !this.leaves.enabled),
    );
    display.addItem(
      () => `Breath in the cold: ${this.breath.enabled ? 'on' : 'off'}`,
      () => (this.breath.enabled = !this.breath.enabled),
    );
  }

  dispose() {
    this.leaves.dispose();
    this.breath.dispose();
    this.fireflies.dispose();
    this.dust.dispose();
    this.shafts.dispose();
    this.beam.dispose();
    this.mist.dispose();
  }
}
