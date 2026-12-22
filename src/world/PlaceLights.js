// The places' own electric lights (Dec 22, Aaron: "let's look after the player with some light here"): Earl's store,
// its pumps and its back wall, and the farmhouse. A few point lights, always in the scene (switching one on or off
// makes three.js rebuild its shaders: a hitch), lent to the lamps nearest the camera: the tablet pays for `count`,
// however many lamps the places have. A light only ever moves to another lamp while it's dark.
// A lamp: { x, y, z, color, intensity, distance, decay, on() } in the world.

import * as THREE from 'three';

export class PlaceLights {
  // cfg: config.placeLights { count, reach (metres past which a lamp isn't lent a light), fade (seconds) }.
  constructor(cfg) {
    this.cfg = cfg;
    this.lamps = [];
    this.lights = [];
    this.group = new THREE.Group();
    this.group.name = 'placeLights';
    for (let i = 0; i < cfg.count; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 10, 1.4);
      this.group.add(light);
      this.lights.push({ light, lamp: null, level: 0 });
    }
  }

  init(scene) {
    scene.add(this.group);
  }

  add(lamp) {
    this.lamps.push(lamp);
    return lamp;
  }

  // The lamps that should have a light now, nearest first.
  wanted(x, z) {
    const near = [];
    for (const lamp of this.lamps) {
      const d = Math.hypot(lamp.x - x, lamp.z - z);
      if (d < this.cfg.reach && (lamp.on?.() ?? true)) near.push({ lamp, d });
    }
    near.sort((a, b) => a.d - b.d);
    return near.slice(0, this.lights.length).map((n) => n.lamp);
  }

  // x, z: the camera. dt null: at once (a cut, a jump).
  update(dt, x, z) {
    const want = this.wanted(x, z);
    const held = new Set(this.lights.map((s) => s.lamp));
    const waiting = want.filter((lamp) => !held.has(lamp));
    const step = dt === null ? 1 : dt / this.cfg.fade;
    for (const s of this.lights) {
      const keep = s.lamp && want.includes(s.lamp);
      s.level = Math.min(1, Math.max(0, s.level + (keep ? step : -step)));
      if (!keep && s.level === 0) {
        s.lamp = waiting.shift() ?? null;
        if (s.lamp) {
          s.light.position.set(s.lamp.x, s.lamp.y, s.lamp.z);
          s.light.color.set(s.lamp.color);
          s.light.distance = s.lamp.distance;
          s.light.decay = s.lamp.decay;
          s.level = Math.min(1, step);
        }
      }
      s.light.intensity = s.lamp ? s.lamp.intensity * s.level : 0;
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const s of this.lights) s.light.dispose();
  }
}
