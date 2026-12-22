// Sky dome, stars, moon, the sun/moon directional light, ambient light,
// fog colour and the ground mist's colour and strength, all driven by the
// clock's hour through config.sky.keys. The dome follows the camera and
// sits just inside the far plane. Fog nights (Session 10, setFogNight)
// pull the fog in, grey it toward the mist and hide the sky.

import * as THREE from 'three';
import { findKeyframes, lerp, sunDirection } from './skyPalette.js';
import { makeMoonTexture } from './proceduralTextures.js';
import { makeNoiseTexture } from './noiseTexture.js';

// Dec 22: thin moving cloud (the sky was a plain gradient). How much of it
// lies in a direction, 0..1: the direction laid out on a flat sheet
// overhead, two reads of one noise texture sliding over each other so it
// changes as it goes, thinning into the haze at the horizon. The dome, the
// stars and the moon all ask the same thing, so the stars go out behind the
// same cloud you see.
const CLOUDS = /* glsl */ `
  uniform sampler2D uCloudNoise;
  uniform vec4 uCloudFlow; // the big shapes' drift x, z; the small ones'
  uniform vec4 uCloudShape; // scale, cover (0..1), softness, how much there is of it now
  float cloudAt(vec3 dir) {
    vec2 at = dir.xz / (max(dir.y, 0.0) + 0.22) * uCloudShape.x;
    vec3 big = texture2D(uCloudNoise, at + uCloudFlow.xy).rgb;
    vec3 small = texture2D(uCloudNoise, at * 2.7 + big.b * 0.08 + uCloudFlow.zw).rgb;
    float n = big.r * 0.52 + big.g * 0.26 + small.g * 0.14 + small.b * 0.08;
    float edge = 1.0 - uCloudShape.y;
    return smoothstep(edge - uCloudShape.z, edge + uCloudShape.z, n) * smoothstep(0.02, 0.24, dir.y) * uCloudShape.w;
  }
`;

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOME_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform float uExponent;
  uniform vec3 uCloudLook; // how far it covers the sky, how dark its thick parts are, its lit edge's strength
  uniform vec3 uCloudSun; // toward the sun (or the moon)
  uniform vec3 uCloudGlow; // the light in its edges
  uniform float uCloudTight; // how close round the sun (or moon) the light keeps
  ${CLOUDS}
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float h = pow(clamp(dir.y, 0.0, 1.0), uExponent);
    vec3 sky = mix(uHorizon, uTop, h);
    if (uCloudShape.w > 0.0 && dir.y > 0.02) {
      float cloud = cloudAt(dir);
      // Its colour is the hour's own: the horizon's light in the thin of it, duller where it's thick.
      vec3 body = mix(uHorizon, uTop, 0.25 + 0.2 * h) * mix(1.12, uCloudLook.y, cloud);
      sky = mix(sky, body, cloud * uCloudLook.x);
      float toward = pow(max(dot(dir, uCloudSun), 0.0), uCloudTight);
      sky += uCloudGlow * (cloud * (1.0 - cloud * 0.75) * toward * uCloudLook.z);
    }
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aPhase;
  uniform float uTime;
  uniform float uSize;
  uniform float uTwinkleSpeed;
  uniform float uTwinkleAmount;
  uniform float uCloudHide;
  ${CLOUDS}
  varying float vTwinkle;
  void main() {
    vTwinkle = 1.0 - uTwinkleAmount * (0.5 + 0.5 * sin(uTime * uTwinkleSpeed + aPhase));
    if (uCloudShape.w > 0.0) vTwinkle *= 1.0 - uCloudHide * min(1.0, cloudAt(normalize(position)) * 1.25);
    gl_PointSize = uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    gl_FragColor = vec4(vec3(1.0), uOpacity * vTwinkle);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const COLOR_FIELDS = ['skyTop', 'horizon', 'ambient', 'light', 'mist'];
const BLOOD_FIELDS = ['skyTop', 'horizon', 'ambient', 'light'];

export class Sky {
  constructor(skyConfig, fogConfig, clockConfig, rng) {
    this.cfg = skyConfig;
    this.fogCfg = fogConfig;
    this.clockCfg = clockConfig;
    this.rng = rng;
  }

  init(scene) {
    const c = this.cfg;
    const k = c.clouds;
    // Dec 22: the clouds, shared by the dome, the stars and the moon.
    this.cloudNoise = makeNoiseTexture(
      k.noiseSize,
      [
        [{ cells: 5, weight: 0.7 }, { cells: 11, weight: 0.3 }],
        [{ cells: 14, weight: 0.6 }, { cells: 31, weight: 0.4 }],
        [{ cells: 23, weight: 0.5 }, { cells: 57, weight: 0.5 }],
      ],
      this.rng.fork('clouds'),
    );
    this.cloudNoise.minFilter = THREE.LinearMipmapLinearFilter;
    this.cloudNoise.generateMipmaps = true;
    this.cloudUniforms = {
      uCloudNoise: { value: this.cloudNoise },
      uCloudFlow: { value: new THREE.Vector4() },
      uCloudShape: { value: new THREE.Vector4(k.scale, k.cover.day, k.softness, 1) },
    };
    // Pre-convert key colours once; blending reuses scratch colours.
    this.keys = c.keys.map((k) => {
      const key = { ...k };
      for (const f of COLOR_FIELDS) key[f] = new THREE.Color(k[f]);
      return key;
    });
    this.scratch = Object.fromEntries(COLOR_FIELDS.map((f) => [f, new THREE.Color()]));
    this.sunDir = { x: 0, y: 0, z: 0 };
    this.moonDir = new THREE.Vector3(c.moonDirection.x, c.moonDirection.y, c.moonDirection.z).normalize();
    this.lightDir = new THREE.Vector3();

    this.group = new THREE.Group();
    this.group.add(this.buildDome(), this.buildStars(), this.buildMoon());
    this.ambient = new THREE.AmbientLight();
    this.light = new THREE.DirectionalLight();
    scene.add(this.group, this.ambient, this.light, this.light.target);

    this.fog = new THREE.Fog(0x000000, 1, 2);
    scene.fog = this.fog;
    this.time = 0;
    this.blood = 0; // M7: the blood night (setBlood)
    this.fogNight = 0; // Session 10: fog nights (setFogNight)
    this.wall = 0; // Round 2, step 6: the fog funnel (setWall)
    this.baseNear = 1;
    this.baseFar = 2;
    // Session 10: the ground mist's colour and strength now (read by Atmosphere).
    this.mistColor = new THREE.Color();
    this.mistAmount = 0;
    this.night = 0;
  }

  buildDome() {
    const segments = this.cfg.domeSegments;
    this.domeUniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uExponent: { value: this.cfg.gradientExponent },
      ...this.cloudUniforms,
      uCloudLook: { value: new THREE.Vector3() },
      uCloudSun: { value: new THREE.Vector3(0, 1, 0) },
      uCloudGlow: { value: new THREE.Color() },
      uCloudTight: { value: 4 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, segments, segments / 2),
      new THREE.ShaderMaterial({
        uniforms: this.domeUniforms,
        vertexShader: DOME_VERTEX,
        fragmentShader: DOME_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.dome.renderOrder = -2;
    this.dome.frustumCulled = false;
    return this.dome;
  }

  buildStars() {
    const c = this.cfg;
    const positions = new Float32Array(c.starCount * 3);
    const phases = new Float32Array(c.starCount);
    for (let i = 0; i < c.starCount; i++) {
      // Uniform on the upper part of a sphere.
      const y = this.rng.range(c.starMinHeight, 1);
      const angle = this.rng.range(0, Math.PI * 2);
      const ring = Math.sqrt(1 - y * y);
      positions.set([Math.cos(angle) * ring, y, Math.sin(angle) * ring], i * 3);
      phases[i] = this.rng.range(0, Math.PI * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.starUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSize: { value: c.starSize },
      uTwinkleSpeed: { value: c.starTwinkleSpeed },
      uTwinkleAmount: { value: c.starTwinkleAmount },
      ...this.cloudUniforms,
      uCloudHide: { value: c.clouds.hideStars },
    };
    this.stars = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: this.starUniforms,
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    this.stars.renderOrder = -1;
    this.stars.frustumCulled = false;
    return this.stars;
  }

  buildMoon() {
    this.moon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeMoonTexture(this.cfg.moonTextureSize),
        color: this.cfg.moonColor,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    // Dec 22: the cloud passing over it (its own look at the same cloud).
    this.moon.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.cloudUniforms, { uCloudHide: { value: this.cfg.clouds.hideMoon } });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMoonDir;')
        .replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectionMatrix * mvPosition;\n  vMoonDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vMoonDir;\nuniform float uCloudHide;\n${CLOUDS}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\n  if (uCloudShape.w > 0.0) diffuseColor.a *= 1.0 - uCloudHide * cloudAt(normalize(vMoonDir));');
    };
    this.moon.material.customProgramCacheKey = () => 'clouded-moon';
    this.moon.renderOrder = -1;
    this.moon.position.copy(this.moonDir);
    this.moon.scale.setScalar(this.cfg.moonSize);
    return this.moon;
  }

  // M7: the blood night. amount 0..1 blends the sky, fog and light toward
  // colours { skyTop, horizon, ambient, light } (hex), and hides the stars.
  setBlood(amount, colours = null) {
    this.blood = Math.max(0, Math.min(1, amount));
    if (colours && !this.bloodColours) {
      this.bloodColours = {};
      for (const f of BLOOD_FIELDS) this.bloodColours[f] = new THREE.Color(colours[f]);
      this.bloodColours.mist = this.bloodColours.horizon;
    }
  }

  // Session 10b: the heat scope. thermal: config.thermal.world (or null to stop).
  setThermal(thermal) {
    this.thermal = thermal;
  }

  // Through the heat scope the world is cold: a flat dark-grey sky, fog and
  // light, day or night, so only the living glow.
  applyThermal() {
    const t = this.thermal;
    this.domeUniforms.uTop.value.setHex(t.sky);
    this.domeUniforms.uHorizon.value.setHex(t.sky);
    this.fog.color.setHex(t.fog);
    this.ambient.color.setHex(0xffffff);
    this.ambient.intensity = t.ambient;
    this.light.color.setHex(0xffffff);
    this.light.intensity = t.light;
    this.stars.visible = false;
    this.moon.visible = false;
  }

  // Session 10: a fog night. amount 0..1 (it rolls in and lifts).
  setFogNight(amount) {
    this.fogNight = Math.max(0, Math.min(1, amount));
  }

  // Round 2, step 6: the fog funnel's wall (story/FogFunnel.js). amount 0..1; cfg: { near, far, colourMix }.
  setWall(amount, cfg) {
    this.wall = Math.max(0, Math.min(1, amount));
    this.wallCfg = cfg;
  }

  // hour: clock-face hour. Call after the camera has moved this frame.
  update(dt, hour, camera) {
    this.time += dt;
    const { a, b, t } = findKeyframes(this.keys, hour, this.clockCfg.hoursPerDay);
    const s = this.scratch;
    for (const f of COLOR_FIELDS) s[f].lerpColors(a[f], b[f], t);
    let stars = lerp(a.stars, b.stars, t);
    this.mistAmount = lerp(a.mistAmount, b.mistAmount, t);
    this.night = stars; // Session 10: how much it's night (0 by day, 1 at night), before blood and fog
    if (this.blood > 0 && this.bloodColours) {
      for (const f of COLOR_FIELDS) s[f].lerp(this.bloodColours[f], this.blood);
      stars *= 1 - this.blood;
    }
    this.mistColor.copy(s.mist);

    // Fog nights: the fog greys toward the mist and closes in; the sky
    // and stars vanish into it.
    const fn = this.fogNight;
    const n = this.fogCfg.nights;
    this.fog.color.copy(s.horizon).lerp(s.mist, fn * n.colourMix);
    if (fn > 0) {
      s.skyTop.lerp(this.fog.color, fn * n.skyMix);
      s.horizon.lerp(this.fog.color, fn * n.skyMix);
      stars *= 1 - fn;
    }
    this.fog.near = lerp(this.baseNear, Math.min(n.fogNear, this.baseNear), fn);
    this.fog.far = lerp(this.baseFar, Math.min(n.fogFar, this.baseFar), fn);
    // Round 2, step 6: the fog funnel's wall closes it right in, the colour of the mist.
    if (this.wall > 0) {
      const w = this.wallCfg;
      this.fog.color.lerp(s.mist, this.wall * w.colourMix);
      s.skyTop.lerp(this.fog.color, this.wall);
      s.horizon.lerp(this.fog.color, this.wall);
      this.fog.near = lerp(this.fog.near, Math.min(w.near, this.fog.near), this.wall);
      this.fog.far = lerp(this.fog.far, Math.min(w.far, this.fog.far), this.wall);
    }

    // Dec 22: the Pile's gloom at the tunnel (render/gloom.js sets `gloom`: config.tunnel.gloom with k, 0 to 1): the day
    // goes dark and the fog closes in.
    const gl = this.gloom?.k > 0 ? this.gloom : null;
    if (gl) {
      this.gloomC ??= new THREE.Color();
      this.fog.color.lerp(this.gloomC.set(gl.air), gl.k);
      s.horizon.lerp(this.gloomC, gl.k);
      this.mistColor.lerp(this.gloomC, gl.k);
      this.mistAmount = lerp(this.mistAmount, gl.mist, gl.k);
      s.skyTop.lerp(this.gloomC.set(gl.sky), gl.k);
      this.fog.near = lerp(this.fog.near, Math.min(gl.near, this.fog.near), gl.k);
      this.fog.far = lerp(this.fog.far, Math.min(gl.far, this.fog.far), gl.k);
      s.ambient.lerp(this.gloomC.set(gl.tint), gl.k);
      s.light.lerp(this.gloomC, gl.k);
    }

    this.domeUniforms.uTop.value.copy(s.skyTop);
    this.domeUniforms.uHorizon.value.copy(s.horizon);
    this.ambient.color.copy(s.ambient);
    this.ambient.intensity = lerp(a.ambientIntensity, b.ambientIntensity, t);
    this.light.color.copy(s.light);
    this.light.intensity = lerp(a.lightIntensity, b.lightIntensity, t);
    if (gl) {
      this.ambient.intensity *= lerp(1, gl.ambient, gl.k);
      this.light.intensity *= lerp(1, gl.light, gl.k);
    }

    this.starUniforms.uTime.value = this.time;
    this.starUniforms.uOpacity.value = stars;
    this.stars.visible = stars > 0;
    this.moon.material.opacity = stars;
    this.moon.visible = stars > 0;
    if (this.thermal) this.applyThermal();

    // Sunlight by day, moonlight by night.
    sunDirection(hour, this.cfg, this.sunDir);
    if (this.sunDir.y > 0) this.lightDir.set(this.sunDir.x, this.sunDir.y, this.sunDir.z);
    else this.lightDir.copy(this.moonDir);

    // Session 21: inside an interior (world/Interiors.js) the sun and moon
    // don't reach; the light and fog are its own. The sky dome still shows
    // (through a hatch, a cave's mouth), fogged to the interior's colour.
    if (this.interior) {
      const i = this.interior;
      this.ambient.color.setHex(i.ambientColor);
      // Daylight down the hatch by day; darker at night.
      this.ambient.intensity = i.ambientDay + (i.ambientNight - i.ambientDay) * this.night;
      this.light.intensity = 0;
      this.fog.color.setHex(i.fogColor);
      this.fog.near = i.fogNear;
      this.fog.far = i.fogFar;
      this.stars.visible = false;
      this.moon.visible = false;
    }

    // Part Two: the fence at home with the ship's core in it lights the valley (encounters/MegaNight.js sets `valley`,
    // 0 to 1, and its colours: config.megaNight.valley). The air and the ground take it; it isn't a light of its own.
    if (this.valley?.k > 0 && !this.interior) {
      const v = this.valley;
      this.valleyC ??= new THREE.Color();
      this.ambient.color.lerp(this.valleyC.set(v.color), Math.min(1, v.k * v.tint));
      this.ambient.intensity += v.k * v.ambient;
      this.fog.color.lerp(this.valleyC.set(v.air), v.k * v.haze);
      this.domeUniforms.uHorizon.value.lerp(this.valleyC, v.k * v.haze);
    }

    this.updateClouds(stars);

    this.group.position.copy(camera.position);
    this.group.scale.setScalar(camera.far * this.cfg.domeFraction);
    this.light.target.position.copy(camera.position);
    this.light.position.copy(camera.position).addScaledVector(this.lightDir, this.cfg.lightDistance);
  }

  // Dec 22: the clouds now. They take their colour from the sky they're in, so the
  // blood night's are its red, and fog (a fog night, the funnel's wall) hides them with the rest of the sky.
  updateClouds(stars) {
    const k = this.cfg.clouds;
    const u = this.cloudUniforms;
    const wrap = (v) => v - Math.floor(v);
    const t = this.time * k.drift;
    u.uCloudFlow.value.set(wrap(t), wrap(t * 0.35), wrap(t * 1.7), wrap(-t * 0.4));
    const night = this.night;
    const shape = u.uCloudShape.value;
    shape.y = lerp(k.cover.day, k.cover.night, night);
    shape.w = this.thermal ? 0 : (1 - this.fogNight) * (1 - this.wall) * (1 - (this.gloom?.k ?? 0));
    const d = this.domeUniforms;
    d.uCloudLook.value.set(lerp(k.cloud.day, k.cloud.night, night), lerp(k.thick.day, k.thick.night, night), 1);
    // The light in their edges: the sun's, strongest when it's low (dawn and dusk); the moon's at night.
    const sunUp = this.sunDir.y > -0.12;
    if (sunUp && stars < 0.5) {
      const low = 1 - Math.min(1, Math.abs(this.sunDir.y) / k.lowSun);
      d.uCloudSun.value.set(this.sunDir.x, Math.max(0.05, this.sunDir.y), this.sunDir.z).normalize();
      d.uCloudGlow.value.copy(this.light.color).multiplyScalar(lerp(k.glow.day, k.glow.low, low));
      d.uCloudTight.value = k.spread.sun;
    } else {
      d.uCloudSun.value.copy(this.moonDir);
      d.uCloudGlow.value.set(this.cfg.moonColor).multiplyScalar(k.glow.moon * stars);
      d.uCloudTight.value = k.spread.moon;
    }
  }

  // The quality preset's draw distance (fog nights close in from it).
  setDrawDistance(distance) {
    this.baseNear = distance * this.fogCfg.nearFraction;
    this.baseFar = distance;
    this.fog.near = this.baseNear;
    this.fog.far = this.baseFar;
  }

  dispose() {
    this.cloudNoise.dispose();
    this.group.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
    });
    this.group.removeFromParent();
    this.ambient.removeFromParent();
    this.light.removeFromParent();
    this.light.target.removeFromParent();
  }
}
