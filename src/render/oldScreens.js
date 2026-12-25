// What's on the old television sets Tom comes across (Dec 25; docs/MEDIA_PLAN.md): Earl's, in the farmhouse, a tape paused on
// something tall between two trees; and the one in the road, grey and flickering. A pane on the set's glass, its picture worked
// out in its paint (no file, no light of its own: world/PlaceLights.js lends one, as bright as `level`).
//
// mode: 'paused' (Earl's tape), 'flicker' (the Unlit Room's), 'snow' (a tape run out) or 'dead' (dark glass).

import * as THREE from 'three';

const MODES = { dead: 0, paused: 1, flicker: 2, snow: 3 };

const PICTURE = /* glsl */ `
uniform float uAt;
uniform float uLevel;
uniform float uMode;
float osHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float osNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(osHash(i), osHash(i + vec2(1.0, 0.0)), f.x), mix(osHash(i + vec2(0.0, 1.0)), osHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float osSnow(vec2 uv, float rate) { return osHash(floor(uv * vec2(150.0, 110.0)) + floor(uAt * rate) * 7.13); }
float osBlob(vec2 p, vec2 at, vec2 r, float soft) { return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length((p - at) / r)); }
// Woods at dusk, filmed by hand and stopped there; between the two near trunks, somebody much too tall, gone to a smear.
vec3 osPaused(vec2 uv) {
  float t = floor(uAt * 24.0);
  float bar = 0.13 + 0.012 * sin(uAt * 1.7);
  float torn = 1.0 - smoothstep(0.0, 0.055, abs(uv.y - bar));
  float top = 1.0 - smoothstep(0.0, 0.02, abs(uv.y - 0.965));
  uv.x += 0.0035 * (osHash(vec2(floor(uv.y * 110.0), t)) - 0.5) + torn * (0.05 * (osNoise(vec2(uv.y * 60.0, t)) - 0.35) + 0.03) + top * 0.03;
  vec3 c = mix(vec3(0.30, 0.33, 0.30), vec3(0.50, 0.55, 0.53), smoothstep(0.15, 0.75, uv.y));
  float far = smoothstep(0.42, 0.78, osNoise(vec2(uv.x * 22.0, 3.0)) + 0.16 * osNoise(vec2(uv.x * 60.0, uv.y * 3.0))) * smoothstep(0.10, 0.26, abs(uv.x - 0.51));
  c *= 1.0 - 0.30 * far;
  c *= 1.0 - 0.55 * smoothstep(0.50, 0.95, osNoise(vec2(uv.x * 9.0, uv.y * 11.0)) * smoothstep(0.45, 1.0, uv.y) * 1.5);
  vec2 q = uv + vec2(0.012 * (osNoise(vec2(uv.y * 26.0, 5.0)) - 0.5), 0.0);
  float who = max(max(osBlob(q, vec2(0.520, 0.735), vec2(0.060, 0.090), 0.42), osBlob(q, vec2(0.512, 0.535), vec2(0.130, 0.180), 0.36)), max(osBlob(q, vec2(0.505, 0.290), vec2(0.088, 0.210), 0.36), osBlob(q, vec2(0.632, 0.420), vec2(0.036, 0.175), 0.40)));
  who = max(who, osBlob(q, vec2(0.395, 0.430), vec2(0.034, 0.165), 0.40));
  c = mix(c, vec3(0.085, 0.068, 0.056), who * 0.93);
  float ground = 1.0 - smoothstep(0.13, 0.23, uv.y + 0.03 * osNoise(vec2(uv.x * 14.0, 1.0)));
  c = mix(c, vec3(0.13, 0.145, 0.10), ground);
  float near = max(1.0 - smoothstep(0.050, 0.062, abs(uv.x - 0.190 + 0.03 * (uv.y - 0.5))), 1.0 - smoothstep(0.064, 0.078, abs(uv.x - 0.850 - 0.02 * (uv.y - 0.5))));
  c = mix(c, vec3(0.055, 0.052, 0.045) * (0.7 + 0.8 * osNoise(vec2(uv.x * 60.0, uv.y * 9.0))), near);
  c += torn * step(0.55, osSnow(uv, 24.0)) * 0.55 + (osSnow(uv, 24.0) - 0.5) * 0.07;
  return c;
}
// A room with one lamp in it and somebody sitting by it, nearly lost: grey, rolling, half snow.
vec3 osFlicker(vec2 uv) {
  float roll = fract(uAt * 0.11);
  float seam = 1.0 - smoothstep(0.0, 0.05, abs(fract(uv.y - roll + 0.5) - 0.5));
  uv.x += 0.02 * (osNoise(vec2(uv.y * 14.0, uAt * 3.0)) - 0.5) + seam * 0.06;
  float lamp = osBlob(uv, vec2(0.60, 0.66), vec2(0.13, 0.11), 0.8) + 0.45 * osBlob(uv, vec2(0.56, 0.40), vec2(0.42, 0.44), 0.9);
  float who = max(osBlob(uv, vec2(0.40, 0.52), vec2(0.055, 0.085), 0.4), osBlob(uv, vec2(0.39, 0.26), vec2(0.125, 0.190), 0.35));
  float g = 0.13 + 0.62 * lamp * (1.0 - 0.80 * who) + 0.30 * seam;
  return vec3(0.93, 0.98, 1.04) * mix(g, osSnow(uv, 30.0), 0.24);
}
vec3 osPicture(vec2 uv) {
  vec3 dead = vec3(0.007, 0.008, 0.009) + 0.022 * smoothstep(0.55, 1.0, uv.y) * smoothstep(1.0, 0.2, uv.x);
  if (uMode < 0.5) return dead;
  vec3 c = uMode < 1.5 ? osPaused(uv) : uMode < 2.5 ? osFlicker(uv) : vec3(0.92, 0.97, 1.05) * (0.10 + 0.55 * osSnow(uv, 30.0));
  c = pow(max(c, 0.0), vec3(1.9)) * (0.93 + 0.07 * sin(uv.y * 750.0)); // (worked out as seen; the light's own scale is steeper)
  vec2 e = abs(uv - 0.5) * 2.0;
  c *= 1.0 - 0.55 * smoothstep(0.55, 1.25, length(e));
  return mix(dead, c, uLevel);
}
`;

// How bright a flickering set is at t: slow drifts and quick drops, never quite out. Pure.
export function flickerAt(t) {
  const slow = 0.5 + 0.5 * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1);
  const n = Math.sin(Math.floor(t * 13) * 91.7) * 43758.5453;
  const quick = n - Math.floor(n);
  return Math.min(1, 0.55 + 0.35 * slow + 0.25 * (quick - 0.5) - (quick > 0.93 ? 0.3 : 0));
}

// { mesh, mode, level, set(mode), update(dt), dispose() }: w by h metres, its corners round, proud in the middle, facing +z.
// fog: false for one that's to be seen through it from further off than the set is.
export function buildOldScreen({ w, h, mode = 'dead', fog = true }) {
  const geometry = new THREE.PlaneGeometry(w, h, 10, 8);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) / w) * 2;
    const b = (p.getY(i) / h) * 2;
    p.setXYZ(i, (a * Math.sqrt(1 - 0.16 * b * b * Math.abs(b)) * w) / 2, (b * Math.sqrt(1 - 0.16 * a * a * Math.abs(a)) * h) / 2, 0.012 * (1 - 0.5 * a * a - 0.5 * b * b));
  }
  const uniforms = { uAt: { value: 0 }, uLevel: { value: 1 }, uMode: { value: MODES[mode] } };
  const material = new THREE.MeshBasicMaterial({ fog });
  material.defines = { USE_UV: '' };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PICTURE}`).replace('#include <map_fragment>', 'diffuseColor.rgb = osPicture(vUv);');
  };
  material.customProgramCacheKey = () => `oldScreen${fog}`;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'oldScreen';
  const screen = {
    mesh,
    mode,
    level: 0, // how much light it gives now
    set(next) {
      screen.mode = next;
      uniforms.uMode.value = MODES[next];
    },
    update(dt) {
      const t = (uniforms.uAt.value = (uniforms.uAt.value + dt) % 600);
      const k = screen.mode === 'dead' ? 0 : screen.mode === 'paused' ? 0.95 + 0.05 * Math.sin(t * 9) : flickerAt(t);
      uniforms.uLevel.value = screen.mode === 'flicker' ? k : 1;
      screen.level = screen.mode === 'snow' ? 0.55 + 0.15 * k : k;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
  screen.update(0);
  return screen;
}
