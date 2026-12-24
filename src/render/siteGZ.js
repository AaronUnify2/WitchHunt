// Site GZ, the government's portal compound (Dec 21; the opening's cold open, docs/OPENING_PLAN.md): a cutscene
// actor (kind 'site', story/Cutscenes.js) with everything round the ring (portalFx.js): the concrete pad, four
// floodlight masts, cables, blast walls, trucks, the generator and its breaker; and, off by itself high above the
// map (TREELINE), the treeline the last camera watches.
//
// Its light is worked out in the materials, not with three.js lights (a new light recompiles every lit material in
// the game): four floodlights that can die one by one, and the ring, whose colour and strength follow the portal.
// lightActor() gives the cutscene's people the same light, so a green ring lights their faces. The pad's shader
// throws their shadows away from the ring.
//
// 'site' events ease its state: { flood: [0..1 x4], lever: 0 (on) .. 1 (thrown), lean: 0..1 (the trees), seconds }.
//
// Group space is the cutscene anchor's frame with z turned round: x right, y up, -z ahead (P() turns one to the other).

import * as THREE from 'three';
import { SetBuilder } from './setBuilder.js';
import { bakeParts } from './propKit.js';
import { drawTree } from './treeSprites.js';

export const RING = { x: 0, y: 4.8, z: 7 }; // the portal's middle, in the anchor's frame
export const MASTS = [[-12, -1], [12, -1], [-11, 16], [11, 16]]; // the floodlights' feet (x, z ahead)
const MAST_HEIGHT = 7.5;
export const GENERATOR = { x: 15, z: -4 };
export const TREELINE = { y: 420, spread: 46, depth: 13 }; // metres up, out of the world's sight
const SHADOWS = 6; // people whose shadows the pad draws

const COLORS = {
  steel: 0x59616a, dark: 0x24282d, concrete: 0x8d8f8c, cable: 0x131416, army: 0x4a5138, canvas: 0x5c5f45,
  tyre: 0x141414, yellow: 0xc79a22, red: 0x9a2a20, glass: 0x26323a, crate: 0x6b5a3c, white: 0xb8bcb8,
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// ---- the light ------------------------------------------------------------------------------------------

function lightUniforms() {
  return {
    uGzFlood: { value: MASTS.map(() => new THREE.Vector4()) }, // world position; w: how bright
    uGzRing: { value: new THREE.Vector4() }, // world position; w: how bright
    uGzRingCol: { value: new THREE.Color() },
    uGzPeople: { value: Array.from({ length: SHADOWS }, () => new THREE.Vector3()) }, // world x, z; z: is anyone there
  };
}

const LIGHT_PARS = /* glsl */ `
uniform vec4 uGzFlood[${MASTS.length}];
uniform vec4 uGzRing;
uniform vec3 uGzRingCol;
uniform vec3 uGzPeople[${SHADOWS}];
`;
const LIGHT = (shadows) => /* glsl */ `
{
  vec3 gz = vec3(0.0);
  for (int i = 0; i < ${MASTS.length}; i++) {
    vec3 d = (viewMatrix * vec4(uGzFlood[i].xyz, 1.0)).xyz + vViewPosition;
    float r2 = dot(d, d);
    gz += vec3(1.0, 0.96, 0.86) * uGzFlood[i].w * max(dot(normal, d / sqrt(r2)), 0.0) * 90.0 / (90.0 + r2);
  }
  vec3 d = (viewMatrix * vec4(uGzRing.xyz, 1.0)).xyz + vViewPosition;
  float r2 = dot(d, d);
  // The ring's a wide light: it wraps a little round what it falls on.
  float wrap = max((dot(normal, d / sqrt(r2)) + 0.25) / 1.25, 0.0);
  float k = uGzRing.w * wrap * 130.0 / (130.0 + r2);
  ${
    shadows
      ? `
  vec3 w = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
  for (int i = 0; i < ${SHADOWS}; i++) {
    if (uGzPeople[i].z < 0.5) continue;
    vec2 away = uGzPeople[i].xy - uGzRing.xz;
    vec2 dir = normalize(away);
    vec2 q = w.xz - uGzPeople[i].xy;
    float along = dot(q, dir);
    float off = abs(dot(q, vec2(-dir.y, dir.x)));
    float wide = 0.24 + max(along, 0.0) * 0.07;
    float s = smoothstep(wide * 1.5, wide * 0.5, off) * smoothstep(-0.25, 0.1, along) * exp(-max(along, 0.0) * 0.1);
    k *= 1.0 - 0.85 * s;
  }`
      : ''
  }
  gz += uGzRingCol * k;
  totalEmissiveRadiance += diffuseColor.rgb * gz;
}
`;

// A lit material (Lambert) given the site's light as well as the world's.
export function litBySite(material, uniforms, shadows = false) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIGHT_PARS}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIGHT(shadows)}`);
  };
  material.customProgramCacheKey = () => (shadows ? 'siteGZ-ground' : 'siteGZ');
  material.needsUpdate = true;
  return material;
}

// ---- the pad --------------------------------------------------------------------------------------------

const PAD = 46; // metres across

function padTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const m = S / PAD;
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  g.fillStyle = '#6e6f6b';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '30,30,28' : '150,150,142'},${0.03 + rnd() * 0.07})`;
    const r = 1 + rnd() * 5;
    g.fillRect(rnd() * S, rnd() * S, r, r);
  }
  // Poured slabs, their joints dark; oil and water stains.
  g.strokeStyle = 'rgba(25,25,24,0.75)';
  g.lineWidth = 1.6;
  for (let i = 0; i <= PAD; i += 4) {
    g.beginPath();
    g.moveTo(i * m, 0);
    g.lineTo(i * m, S);
    g.moveTo(0, i * m);
    g.lineTo(S, i * m);
    g.stroke();
  }
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 8 + rnd() * 46;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(20,20,20,0.35)');
    s.addColorStop(1, 'rgba(20,20,20,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // The line nobody crosses: a hazard ring painted round the portal, and the approach to it.
  const cx = S / 2 + RING.x * m;
  const cy = S / 2 - RING.z * m;
  for (let i = 0; i < 72; i++) {
    g.strokeStyle = i % 2 ? 'rgba(196,156,40,0.85)' : 'rgba(28,28,26,0.85)';
    g.lineWidth = 0.42 * m;
    g.beginPath();
    g.arc(cx, cy, 7.2 * m, (i / 72) * Math.PI * 2, ((i + 1) / 72) * Math.PI * 2);
    g.stroke();
  }
  // Scorched, inside it: they've done this forty times.
  const burn = g.createRadialGradient(cx, cy, 0, cx, cy, 6.6 * m);
  burn.addColorStop(0, 'rgba(12,12,14,0.85)');
  burn.addColorStop(0.6, 'rgba(16,16,18,0.5)');
  burn.addColorStop(1, 'rgba(16,16,18,0)');
  g.fillStyle = burn;
  g.fillRect(cx - 7 * m, cy - 7 * m, 14 * m, 14 * m);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---- what stands on it -----------------------------------------------------------------------------------

function truck(b, x, z, yaw) {
  b.push(x, 0, -z, yaw);
  b.box(2.3, 0.3, 6.4, 'dark', 0, 0.85, 0);
  b.box(2.2, 1.5, 1.7, 'army', 0, 1.75, 2.4); // the cab
  b.box(2.0, 0.62, 0.06, 'glass', 0, 2.1, 3.26);
  b.box(2.1, 0.75, 0.9, 'army', 0, 1.35, 3.6); // the bonnet
  b.box(2.35, 1.9, 4.1, 'canvas', 0, 2.05, -0.75); // the canvas back
  b.box(2.1, 0.3, 3.9, 'canvas', 0, 3.1, -0.75);
  for (const s of [-1, 1]) for (const wz of [3.1, -0.9, -2.2]) b.put(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 14).rotateZ(Math.PI / 2), 'tyre', s * 1.02, 0.52, wz);
  b.pop();
}

function mast(b, x, z) {
  b.push(x, 0, -z, 0);
  b.box(1.5, 0.7, 1.1, 'yellow', 0, 0.45, 0); // the trailer it stands on
  b.box(0.12, MAST_HEIGHT, 0.12, 'steel', 0, MAST_HEIGHT / 2, 0);
  for (const s of [-1, 1]) b.box(0.05, 2.6, 0.05, 'steel', s * 0.55, 1.2, 0, 0, 0, s * 0.42);
  b.pop();
  // The head: a bar of four lamps, turned to the ring.
  b.push(x, MAST_HEIGHT, -z, Math.atan2(RING.x - x, -(RING.z - z)), 0.35);
  b.box(2.2, 0.08, 0.08, 'steel', 0, 0, 0);
  for (let i = 0; i < 4; i++) b.box(0.46, 0.42, 0.24, 'dark', -0.78 + i * 0.52, 0, 0.1);
  b.pop();
}

function cable(b, pts, r = 0.05) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, r * 0.8, -z)));
  b.put(new THREE.TubeGeometry(curve, pts.length * 9, r, 5), 'cable');
}

function buildParts() {
  const b = new SetBuilder({ colors: COLORS }, () => 0, 41);
  for (const [x, z] of MASTS) mast(b, x, z);
  // Blast walls behind the ring and at its sides, tall slabs with gaps; low ones along the approach.
  for (let i = 0; i < 11; i++) {
    const a = -1.25 + (i / 10) * 2.5;
    b.push(RING.x + Math.sin(a) * 14.5, 0, -(RING.z + Math.cos(a) * 13.5), -a + (b.rand() - 0.5) * 0.06);
    b.box(3.1, 3.2, 0.4, 'concrete', 0, 1.6, 0);
    b.box(3.1, 0.4, 0.9, 'concrete', 0, 0.2, 0);
    b.pop();
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(0.45, 0.85, 1.9, 'concrete', s * 5.6, 0.42, 3.4 - i * 2.3);
  // The step up to it, a rail each side; the coils' housings at its foot.
  b.box(3.4, 0.2, 1.6, 'steel', 0, 0.12, -(RING.z - 2.9));
  for (const s of [-1, 1]) {
    b.box(1.5, 1.5, 1.5, 'dark', s * 5.9, 0.75, -(RING.z + 0.4));
    b.box(1.56, 0.12, 1.56, 'yellow', s * 5.9, 1.2, -(RING.z + 0.4));
    for (const z of [-0.45, 0.45]) b.box(0.06, 1.05, 0.06, 'yellow', s * 1.7, 0.6, -(RING.z - 2.9) + z);
    b.box(0.06, 0.06, 1.0, 'yellow', s * 1.7, 1.1, -(RING.z - 2.9));
  }
  // The desk the readings are taken at.
  b.push(-7.4, 0, 0.6, 2.3);
  b.box(2.4, 0.08, 0.8, 'steel', 0, 0.78, 0);
  for (const s of [-1, 1]) b.box(0.08, 0.78, 0.7, 'dark', s * 1.1, 0.39, 0);
  for (let i = 0; i < 3; i++) b.box(0.6, 0.5, 0.45, 'white', -0.75 + i * 0.75, 1.08, 0.1);
  b.pop();
  truck(b, -16.5, 6, 1.25);
  truck(b, 16.5, 9, -1.9);
  for (const [x, z, s] of [[-13, -4.5, 1], [-13.9, -3.4, 0.8], [-13.1, -4.4, 0], [13.6, 3.6, 0.9]]) if (s) b.box(1.3 * s, 0.9 * s, 0.9 * s, 'crate', x, 0.45 * s, -z, s * 2);
  // The generator, in its louvred box, and the breaker's cabinet on the end of it.
  const { x: gx, z: gz } = GENERATOR;
  b.push(gx, 0, -gz, 0);
  b.box(1.9, 2.1, 4.6, 'army', 0.6, 1.25, 0);
  b.box(2.0, 0.24, 4.8, 'dark', 0.6, 0.12, 0);
  for (let i = 0; i < 8; i++) b.box(0.05, 0.07, 1.7, 'dark', -0.37, 0.75 + i * 0.16, -1.2, 0, 0, 0.5);
  b.box(0.24, 1.25, 0.95, 'steel', -0.46, 1.35, 1.1);
  b.box(0.03, 0.2, 0.7, 'yellow', -0.59, 1.82, 1.1);
  b.put(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), 'dark', 1.0, 2.8, -1.5);
  b.pop();
  cable(b, [[gx - 0.5, gz + 1.8], [12, 0.5], [9.4, 2.4], [7.6, 5.5], [5.9, 7.2]], 0.07);
  cable(b, [[gx - 0.5, gz + 1.6], [11.4, -1.6], [7.2, 0.4], [4.4, 3.2], [3.2, 6.6]], 0.06);
  cable(b, [[gx - 0.5, gz + 1.3], [9.5, -3.2], [2, -2.4], [-4.5, 1.2], [-6.2, 6.8]], 0.07);
  cable(b, [[-7.4, -0.4], [-6.6, 2.2], [-4.9, 4.4], [-3.0, 6.6]], 0.04);
  for (const [x, z] of MASTS) cable(b, [[gx - 0.4, gz + 1.1], [(gx + x) / 2, (gz + z) / 2 - 1.6], [x, z]], 0.035);
  const parts = new Map([...b.parts].map(([name, list]) => [COLORS[name], list]));
  return bakeParts(parts, { seed: 41 });
}

// ---- the lamps, their beams, the lever ----------------------------------------------------------------------

const BEAM_VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
const BEAM_FRAG = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uK; void main() { float e = vUv.y; float s = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.95, 0.84) * uK * e * e * s * s * 0.16, 1.0); }';

function buildMastLight(x, z) {
  const g = new THREE.Group();
  g.position.set(x, MAST_HEIGHT, -z);
  g.lookAt(RING.x, 1.2, -RING.z); // (its parent's still at the origin: group space)
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.4, 0.36), lampMat, 4);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 4; i++) lamps.setMatrixAt(i, m.makeTranslation(-0.78 + i * 0.52, 0, 0.26));
  lamps.frustumCulled = false;
  const beamMat = new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: { uK: { value: 1 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 4.2, 12, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 6.3), beamMat);
  g.add(lamps, beam);
  return { group: g, set: (k) => { lampMat.color.setRGB(0.05 + 1.6 * k, 0.05 + 1.5 * k, 0.05 + 1.3 * k); beamMat.uniforms.uK.value = k; beam.visible = k > 0.01; } };
}

// ---- the treeline --------------------------------------------------------------------------------------------

const TREE_VERT = /* glsl */ `
attribute vec4 aTree; // foot x, foot z, height, its own number (0..1)
attribute vec2 aAt; // across (-1..1), up (0..1)
uniform float uLean, uTime;
varying vec2 vUv; varying vec2 vAt; varying vec3 vP;
void main() {
  vUv = uv; vAt = aAt;
  vec3 p = position;
  float h = aAt.y;
  float own = 0.7 + 0.6 * aTree.w;
  // The trunk bows toward the light (-x); the branches reach further than it does, and shiver.
  float reach = pow(h, 1.6) * 0.3 + abs(aAt.x) * h * 0.13;
  p.x -= uLean * own * reach * aTree.z;
  p.y -= uLean * own * pow(h, 2.4) * 0.07 * aTree.z;
  p.y += uLean * aAt.x * h * 0.09 * aTree.z;
  p.x += sin(uTime * (17.0 + aTree.w * 9.0) + h * 6.0 + aTree.w * 40.0) * 0.045 * uLean * h * (1.0 + abs(aAt.x));
  vP = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const TREE_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uGlow, uTime; uniform vec3 uCol; uniform vec2 uTexel;
varying vec2 vUv; varying vec2 vAt; varying vec3 vP;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.45) discard;
  float lum = dot(t.rgb, vec3(0.3, 0.6, 0.1));
  // The light comes from the left of the picture, low, and fails with distance.
  float near = 26.0 / (26.0 + (vP.x + 24.0) * 1.15);
  float side = smoothstep(0.75, -0.9, vAt.x);
  float edge = 1.0 - texture2D(uMap, vUv - vec2(uTexel.x * 3.0, 0.0)).a;
  float flick = 0.92 + 0.08 * sin(uTime * 21.0) * sin(uTime * 7.3);
  vec3 c = vec3(0.010, 0.014, 0.018) * (0.5 + lum * 3.0);
  c += uCol * uGlow * flick * near * (lum * 1.9 * side * (1.0 - vAt.y * 0.35) + edge * 0.5 * side);
  float back = smoothstep(2.0, -13.0, vP.z); // the deeper rows sink into the haze
  c = mix(c, uCol * uGlow * near * 0.11 + vec3(0.006, 0.009, 0.011), back * 0.75);
  gl_FragColor = vec4(c, 1.0);
}`;
const HAZE_FRAG = /* glsl */ `
uniform float uGlow; uniform vec3 uCol; varying vec2 vUv;
void main() {
  float near = 26.0 / (26.0 + vUv.x * 90.0);
  float up = pow(1.0 - vUv.y, 1.7);
  gl_FragColor = vec4(vec3(0.007, 0.010, 0.015) + uCol * uGlow * near * (0.05 + 0.32 * up), 1.0);
}`;
const FLOOR_FRAG = /* glsl */ `
uniform float uGlow; uniform vec3 uCol; varying vec2 vUv; varying vec3 vP;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
void main() {
  float near = 26.0 / (26.0 + (vP.x + 24.0) * 1.5);
  float g = 0.35 + 0.65 * n(vP.xz * vec2(1.2, 5.0)) * n(vP.xz * 9.0);
  float under = smoothstep(3.0, -4.0, vP.z);
  gl_FragColor = vec4(vec3(0.006, 0.008, 0.009) + uCol * uGlow * near * g * 0.3 * (1.0 - under * 0.8), 1.0);
}`;
const PLACE_VERT = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// The game's own trees (treeSprites.js) on bending cards, in rows: about the look of the forest from its edge.
function buildTreeline(cfg, rng, uniforms) {
  const looks = [0, 1, 2, 3];
  const w = cfg.textureWidth;
  const h = cfg.textureHeight;
  const c = document.createElement('canvas');
  c.width = w * looks.length;
  c.height = h;
  const ctx = c.getContext('2d');
  looks.forEach((v, i) => {
    ctx.save();
    ctx.translate(i * w, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    drawTree(ctx, cfg.kinds[v], w, h, cfg, rng.fork(`gz-tree-${v}`));
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const pos = [];
  const uv = [];
  const tree = [];
  const at = [];
  const index = [];
  const NX = 6;
  const NY = 12;
  for (let row = 0; row < 5; row++) {
    const count = 15 + row * 4;
    for (let i = 0; i < count; i++) {
      const look = rng.int(0, looks.length - 1);
      const kind = cfg.kinds[looks[look]];
      const tall = rng.range(...kind.height) * 0.92;
      const wide = tall * rng.range(...kind.widthRatio);
      const x = -TREELINE.spread / 2 + ((i + rng.range(0.1, 0.9)) / count) * TREELINE.spread * (1 + row * 0.18);
      const z = -(row / 4) * TREELINE.depth - rng.range(0, 1.6);
      const own = rng.range(0, 1);
      const first = pos.length / 3;
      for (let y = 0; y <= NY; y++) {
        for (let k = 0; k <= NX; k++) {
          const a = (k / NX) * 2 - 1;
          pos.push(x + (a * wide) / 2, (y / NY) * tall - 0.1, z);
          uv.push((look + 0.004 + (k / NX) * 0.992) / looks.length, y / NY);
          tree.push(x, z, tall, own);
          at.push(a, y / NY);
        }
      }
      for (let y = 0; y < NY; y++) {
        for (let k = 0; k < NX; k++) {
          const p = first + y * (NX + 1) + k;
          index.push(p, p + 1, p + NX + 1, p + 1, p + NX + 2, p + NX + 1);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aTree', new THREE.Float32BufferAttribute(tree, 4));
  geo.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
  geo.setIndex(index);
  const g = new THREE.Group();
  const mat = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...uniforms, ...extra }, side: THREE.DoubleSide });
  const trees = new THREE.Mesh(geo, mat(TREE_VERT, TREE_FRAG, { uMap: { value: map }, uTexel: { value: new THREE.Vector2(1 / c.width, 1 / c.height) } }));
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(130, 60).translate(20, 22, -TREELINE.depth - 6), mat(PLACE_VERT, HAZE_FRAG));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(130, 60).rotateX(-Math.PI / 2).translate(20, 0, 8), mat(PLACE_VERT, FLOOR_FRAG));
  g.add(haze, floor, trees);
  for (const m of g.children) m.frustumCulled = false;
  g.position.y = TREELINE.y;
  g.userData.map = map;
  return g;
}

// ---- the whole of it ------------------------------------------------------------------------------------------

export function buildSite(forestCfg, rng) {
  const g = new THREE.Group();
  const light = lightUniforms();
  const map = padTexture();
  const pad = new THREE.Mesh(new THREE.CircleGeometry(PAD / 2, 64).rotateX(-Math.PI / 2), litBySite(new THREE.MeshLambertMaterial({ map }), light, true));
  pad.position.y = 0.05;
  pad.receiveShadow = false;
  const parts = new THREE.Mesh(buildParts(), litBySite(new THREE.MeshLambertMaterial({ vertexColors: true }), light));
  g.add(pad, parts);
  // Dark behind the ring: what's in it isn't what's behind it.
  const back = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48).translate(RING.x, RING.y, -RING.z - 0.12), new THREE.MeshBasicMaterial({ color: 0x010203, fog: false, side: THREE.DoubleSide }));
  back.name = 'ringBack';
  g.add(back);

  const masts = MASTS.map(([x, z]) => buildMastLight(x, z));
  for (const m of masts) g.add(m.group);

  // The breaker's handle: up is on.
  const lever = new THREE.Group();
  lever.position.set(GENERATOR.x - 0.62, 1.42, -GENERATOR.z + 1.1);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.07).translate(0, 0.2, 0), litBySite(new THREE.MeshLambertMaterial({ color: COLORS.red }), light));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.34).translate(0, 0.42, 0), handle.material);
  lever.add(handle, grip);
  g.add(lever);

  // The generator's pilot lamp.
  const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3aff6a, fog: false }));
  pilot.position.set(GENERATOR.x - 0.62, 2.12, -GENERATOR.z + 1.1);
  g.add(pilot);

  const treeUniforms = { uLean: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1.45 }, uCol: { value: new THREE.Color(0x8cff3a) } };
  const trees = buildTreeline(forestCfg, rng, treeUniforms);
  g.add(trees);

  const state = { flood: [1, 1, 1, 1], lever: 0, lean: 0, time: 0, tween: null };
  const colour = { blue: new THREE.Color(0x4f9dff), green: new THREE.Color(0x8cff3a), now: new THREE.Color() };
  const v = new THREE.Vector3();

  function to(e) {
    state.tween = {
      from: { flood: [...state.flood], lever: state.lever, lean: state.lean },
      to: { flood: e.flood ?? [...state.flood], lever: e.lever ?? state.lever, lean: e.lean ?? state.lean },
      t: 0,
      seconds: Math.max(0.001, e.seconds ?? 0.1),
    };
  }

  // portal: its state (portalFx.js) or null; people: the cutscene's figures' meshes.
  function update(dt, portal, people = []) {
    state.time += dt;
    const tw = state.tween;
    if (tw) {
      tw.t += dt;
      const k = clamp01(tw.t / tw.seconds);
      const e = k * k * (3 - 2 * k);
      state.flood = tw.from.flood.map((f, i) => f + (tw.to.flood[i] - f) * e);
      state.lever = tw.from.lever + (tw.to.lever - tw.from.lever) * e;
      state.lean = tw.from.lean + (tw.to.lean - tw.from.lean) * e;
      if (k >= 1) state.tween = null;
    }
    g.updateMatrixWorld();
    MASTS.forEach(([x, z], i) => {
      masts[i].set(state.flood[i]);
      v.set(x, MAST_HEIGHT, -z).applyMatrix4(g.matrixWorld);
      light.uGzFlood.value[i].set(v.x, v.y, v.z, state.flood[i] * 0.95);
    });
    const green = portal ? clamp01(portal.green * 1.15) : 0;
    const flicker = 0.93 + 0.07 * Math.sin(state.time * 23) * Math.sin(state.time * 7.1);
    colour.now.copy(colour.blue).lerp(colour.green, green);
    light.uGzRingCol.value.copy(colour.now);
    v.set(RING.x, RING.y, -RING.z).applyMatrix4(g.matrixWorld);
    light.uGzRing.value.set(v.x, v.y, v.z, (portal ? Math.min(3, portal.power) : 0) * 1.75 * flicker);
    for (let i = 0; i < SHADOWS; i++) {
      const p = people[i];
      light.uGzPeople.value[i].set(p?.position.x ?? 0, p?.position.z ?? 0, p?.visible ? 1 : 0);
    }
    lever.rotation.z = 0.35 + state.lever * 2.1;
    pilot.material.color.setHex(state.lever > 0.6 ? 0x220606 : 0x3aff6a);
    treeUniforms.uTime.value = state.time;
    treeUniforms.uLean.value = state.lean;
  }

  g.userData.site = {
    state,
    to,
    update,
    lightActor: (mesh) => mesh.traverse((o) => o.isMesh && o.material?.isMeshLambertMaterial && litBySite(o.material, light)),
  };
  g.userData.dispose = () => {
    map.dispose();
    trees.userData.map.dispose();
  };
  update(0, null);
  return g;
}
