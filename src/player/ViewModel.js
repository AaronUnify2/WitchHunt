// The weapon in the player's hands, attached to the camera, with walk
// sway, recoil kick, a reload dip, a lower-and-raise on switching, the
// shovel's swing and a muzzle flash.
//
// Session 10b (Aaron: upgrade the guns): each gun is built in code from
// shaped parts: side profiles extruded with rounded edges for the
// woodwork (stock, grip, fore-end), round steel for receivers, barrels
// and bolts, and small details (sights, trigger guard, swivels, butt pad).
// Two meshes per gun: wood (with a walnut grain texture drawn in code) and
// steel. Unlit colours with baked shading: the torch sits right beside the
// gun, so real lighting would blow it out. Instead the colours are tinted
// each frame by the sky's ambient and sun/moon light (dark at night, full
// colour by day), a warm fill from the torch and the muzzle flash.
//
// Dec 22: Tom's hands and sleeves are on it (Arms.js, hands.js), it lowers at
// a sprint and trails the view (gunMotion.js), and spent cases come out of it
// (SpentCases.js).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weaponBob } from './stride.js';
import { Arms, reloadSeat } from './Arms.js';
import { SpentCases } from './SpentCases.js';
import { GunLag, stepLower, gunCanDrop, boltPose, pumpBack, breakOpen } from './gunMotion.js';
import { hatchetGeometry } from '../render/hatchetModel.js';

const DEG_TO_RAD = Math.PI / 180;
const FORWARD_AXIS = new THREE.Vector3(0, 0, 1); // the bolt turns about it

// Session 10b: the shovel's slash trail (Aaron: "a Fruit Ninja style
// slice"). A ribbon across the view, revealed head-first as the blade
// sweeps and fading from its tail. t runs along it, v across it.
const SLASH_VERTEX = /* glsl */ `
  attribute vec2 aTV;
  varying vec2 vTV;
  void main() {
    vTV = aTV;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SLASH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uHead; // how far along the blade has swept (0..1)
  uniform float uTail; // trail length, as a share of the ribbon
  uniform float uFade; // 1 fresh, 0 gone
  varying vec2 vTV;
  void main() {
    float t = vTV.x;
    if (t > uHead) discard;
    float along = clamp((t - (uHead - uTail)) / uTail, 0.0, 1.0);
    float across = 1.0 - abs(vTV.y * 2.0 - 1.0);
    float a = along * along * pow(across, 1.5) * uFade;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A ribbon along a quadratic curve p0 -> p2 (bending toward p1), in the
// camera's view plane at depth z, `width` across, narrower at both ends.
function slashGeometry(p0, p1, p2, z, width, segments) {
  const positions = [];
  const tv = [];
  const point = (t) => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
  ];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const [x, y] = point(t);
    const [x2, y2] = point(Math.min(1, t + 0.01));
    const [x0, y0] = point(Math.max(0, t - 0.01));
    let nx = -(y2 - y0);
    let ny = x2 - x0;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const half = (width / 2) * Math.sin(Math.PI * (0.06 + 0.88 * t)); // tapered ends, never zero
    positions.push(x - nx * half, y - ny * half, z, x + nx * half, y + ny * half, z);
    tv.push(t, 0, t, 1);
  }
  const index = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aTV', new THREE.Float32BufferAttribute(tv, 2));
  geometry.setIndex(index);
  return geometry;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Session 27 (pure): the spike maul's pose at t (0..1 through the swing, 1 at rest), from
// config.viewModel.smash: rest -> raised (the lift, eased), raised -> down (the drop, accelerating:
// gravity), held down with a small bounce (the jolt), down -> rest.
export function smashPose(sm, t) {
  const keys = ['yaw', 'pitch', 'roll', 'x', 'y'];
  const out = {};
  let from;
  let to;
  let k;
  if (t >= 1) return { ...sm.rest };
  if (t < sm.windup) {
    from = sm.rest;
    to = sm.raised;
    k = smooth(t / sm.windup);
  } else if (t < sm.strike) {
    from = sm.raised;
    to = sm.down;
    const u = (t - sm.windup) / (sm.strike - sm.windup);
    k = u * u; // falling: slow off the top, fastest at the bottom
  } else if (t < sm.settle) {
    from = sm.down;
    to = sm.down;
    k = 0;
  } else {
    from = sm.down;
    to = sm.rest;
    k = smooth((t - sm.settle) / (1 - sm.settle));
  }
  for (const key of keys) out[key] = from[key] + (to[key] - from[key]) * k;
  // The jolt: a quick dip and bounce just after the head lands.
  if (t >= sm.strike && t < sm.settle) {
    const u = (t - sm.strike) / (sm.settle - sm.strike);
    out.y -= sm.jolt * Math.exp(-u * 5) * Math.cos(u * 9);
  }
  return out;
}

// Colours of the woodwork and steel.
const WALNUT = 0x6a4428;
const DARK_WALNUT = 0x553520;
const BLUED = 0x2c3036;
const STEEL = 0x464c54;
const DARK_STEEL = 0x202226;
const RUBBER = 0x1c1a18;

// Shading baked into vertex colours (top light, bottom dark, a little
// darker on the right, away from the moon).
function shade(geometry, hex, brightness = 1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const base = new THREE.Color(hex);
  const normals = g.attributes.normal;
  const colors = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    const ny = normals.getY(i);
    const nx = normals.getX(i);
    const light = brightness * (0.68 + 0.34 * ny - 0.12 * nx);
    colors[i * 3] = base.r * light;
    colors[i * 3 + 1] = base.g * light;
    colors[i * 3 + 2] = base.b * light;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(normals.count * 2), 2));
  return g;
}

function box(w, h, d, hex) {
  return shade(new THREE.BoxGeometry(w, h, d), hex);
}

// A round part along z (forward is -z), centred on its length.
function rod(r, length, hex, sides = 10, rEnd = r) {
  return shade(new THREE.CylinderGeometry(rEnd, r, length, sides).rotateX(-Math.PI / 2), hex);
}

// A muzzle flash: bright in the middle, out along ragged points, to nothing at the edge (added light: black's nothing).
function burst(r, points) {
  const at = [];
  const color = [];
  const n = points * 2;
  const rim = (i) => {
    const a = (i / n) * Math.PI * 2;
    const k = i % 2 ? 0.5 : i % 4 ? 0.82 : 1;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k, 0];
  };
  for (let i = 0; i < n; i++) {
    // Bright in the middle, falling off fast: a hot core, and tongues that are nearly gone by their tips.
    const a = rim(i);
    const b = rim((i + 1) % n);
    const [a2, b2] = [a, b].map((q) => q.map((v) => v * 0.4));
    at.push(0, 0, 0, ...a2, ...b2, ...a2, ...a, ...b, ...a2, ...b, ...b2);
    for (const k of [1.5, 0.22, 0.22, 0.22, 0, 0, 0.22, 0, 0.22]) color.push(k, k, k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

function ball(r, hex) {
  return shade(new THREE.SphereGeometry(r, 8, 6), hex);
}

// A side profile, points [forward, up] in metres from the butt, extruded
// `width` across with rounded edges. After this, forward runs along -z
// from z = 0, centred across x.
function profile(points, width, hex, bevel = 0.006) {
  const shape = new THREE.Shape(points.map(([f, y]) => new THREE.Vector2(f, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  geometry.rotateY(Math.PI / 2); // shape x (forward) -> -z, extrusion -> x
  // Grain runs along the gun: scale the generated UVs into the texture.
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 6);
  return shade(geometry, hex);
}

// Walnut grain, drawn in code: long, slightly wavy dark streaks on a near-
// white base (the vertex colours carry the wood's colour).
function makeGrainTexture() {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const y0 = rand() * h;
    const dark = rand() < 0.7;
    ctx.strokeStyle = dark ? `rgba(40,20,8,${0.12 + rand() * 0.25})` : `rgba(255,235,200,${0.15 + rand() * 0.2})`;
    ctx.lineWidth = 0.6 + rand() * 1.6;
    ctx.beginPath();
    const amp = rand() * 3;
    const freq = 1 + rand() * 3;
    const phase = rand() * 6.28;
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // A few knots.
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = 'rgba(40,20,8,0.35)';
    ctx.lineWidth = 1;
    const x = rand() * w;
    const y = rand() * h;
    for (let r = 2; r < 9; r += 2.5) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.2, r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export { weaponBob }; // (moved to player/stride.js, Dec 22: the camera and his footsteps keep the same step)

export class ViewModel {
  constructor(viewModelConfig, weaponsConfig) {
    this.cfg = viewModelConfig;
    this.weaponsCfg = weaponsConfig;
  }

  // sky: the Sky (its ambient and directional lights); flashlight: the torch.
  init(camera, sky, flashlight) {
    this.sky = sky;
    this.flashlight = flashlight;
    this.tint = new THREE.Color();
    this.torchColor = new THREE.Color(this.cfg.lighting.torchColor);
    this.grain = makeGrainTexture();
    this.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); // steel
    this.woodMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.grain, fog: false });
    this.root = new THREE.Group();
    camera.add(this.root);
    this.arms = new Arms(this.cfg.hands, this.root, this.material);
    this.cases = new SpentCases(this.cfg.cases, camera.parent ?? camera, this.material.color);
    this.casePending = -1; // seconds after the shot at which its case leaves the gun (-1: none)
    this.caseAt = new THREE.Vector3();
    this.axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.lag = new GunLag(this.cfg.lag);
    this.lower = 0; // 0 up, 1 lowered at a sprint
    this.tilt = 0; // 1: held up to be reloaded
    this.boltNow = { hand: 0, lift: 0, back: 0 };
    this.pose = { zoom: 0, drop: 0, pump: 0, bolt: null, knob: new THREE.Vector3(), reload: null };
    this.still = { zoom: 0, drop: 0, pump: 0, bolt: null, reload: null };
    this.reloadNow = { p: 0, style: '' };
    this.shotId = null; // the gun that fired last: only it works its bolt or its pump
    this.models = {
      rifle: this.buildRifle(),
      shotgun: this.buildShotgun(),
      sniper: this.buildSniper(),
      pistol: this.buildPistol(),
      smg: this.buildSmg(),
      flareGun: this.buildFlareGun(), // Dec 23
      thermal: this.buildThermalRifle(),
      autoShotgun: this.buildAutoShotgun(),
      shovel: this.buildShovel(),
      spikeMaul: this.buildSpikeMaul(), // Session 27
      dynamite: this.buildDynamite(), // Session 27
      hatchet: this.buildHatchet(), // Dec 25
      chainsaw: this.buildChainsaw(), // Session 28
      detonator: this.buildDetonator(),
      hands: { group: new THREE.Group() }, // Session 15b: nothing in hand
    };
    for (const m of Object.values(this.models)) {
      m.group.visible = false;
      this.root.add(m.group);
    }
    this.flashMaterial = new THREE.MeshBasicMaterial({
      color: this.cfg.muzzleFlashColor,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      vertexColors: true,
    });
    this.flash = new THREE.Mesh(burst(0.13, 9), this.flashMaterial); // Dec 23: a ragged burst that fades out (it was a square)
    this.flash.visible = false;
    this.root.add(this.flash);
    // Session 10b: the shovel's slash trail.
    const sl = this.cfg.slash;
    this.slashUniforms = {
      uColor: { value: new THREE.Color(sl.color).multiplyScalar(sl.intensity) },
      uHead: { value: 0 },
      uTail: { value: sl.tail },
      uFade: { value: 0 },
    };
    this.slash = new THREE.Mesh(
      slashGeometry(sl.from, sl.bend, sl.to, sl.depth, sl.width, 40),
      new THREE.ShaderMaterial({
        uniforms: this.slashUniforms,
        vertexShader: SLASH_VERTEX,
        fragmentShader: SLASH_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.slash.renderOrder = 10;
    this.slash.frustumCulled = false;
    this.slash.visible = false;
    this.root.add(this.slash);
    this.swingDir = 1; // alternates each swing: 1 right to left, -1 left to right
    this.lastSwingTime = Infinity;
    this.kick = 0;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.bob = { stepsPerSecond: 0, amount: 0 };
    this.current = null;
  }

  // One mesh per material: parts [geometry, x, y, z] merged into one geometry.
  mesh(parts, group, material = this.material) {
    const geometry = mergeGeometries(parts.map(([geo, x, y, z]) => geo.translate(x, y, z)));
    parts.forEach(([geo]) => geo.dispose());
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }

  // The bolt-action service rifle. Butt at z = 0.25, muzzle at z = -0.67.
  buildRifle() {
    const group = new THREE.Group();
    const butt = 0.25;
    const f = (forward) => butt - forward; // z of a point this far forward of the butt
    // Walnut stock in one piece: butt, comb, wrist, pistol grip, belly, long fore-end.
    this.mesh([
      [profile([[0, -0.1], [0, 0.022], [0.15, 0.012], [0.2, 0.004], [0.24, 0.006], [0.62, 0.004], [0.66, -0.006], [0.655, -0.03], [0.42, -0.036], [0.31, -0.042], [0.235, -0.042], [0.222, -0.088], [0.195, -0.09], [0.185, -0.05], [0.15, -0.055]], 0.04, WALNUT), 0, -0.02, butt],
    ], group, this.woodMaterial);
    this.mesh([
      [box(0.042, 0.122, 0.012, RUBBER), 0, -0.059, f(0.004)], // butt pad
      [rod(0.017, 0.2, BLUED, 12), 0, 0.006, f(0.33)], // receiver
      [rod(0.0095, 0.5, STEEL, 10, 0.0085), 0, 0.006, f(0.67)], // barrel, tapering to the muzzle
      [rod(0.012, 0.012, DARK_STEEL), 0, 0.004, f(0.58)], // barrel band
      [box(0.004, 0.022, 0.006, DARK_STEEL), 0, 0.024, f(0.9)], // front sight post
      [box(0.016, 0.006, 0.014, DARK_STEEL), 0, 0.016, f(0.9)], // its ramp
      [box(0.022, 0.012, 0.012, DARK_STEEL), 0, 0.028, f(0.42)], // rear sight
      [box(0.03, 0.006, 0.09, DARK_STEEL), 0, -0.062, f(0.33)], // floorplate
      [box(0.004, 0.026, 0.004, DARK_STEEL), 0, -0.05, f(0.255)], // trigger
      [box(0.012, 0.004, 0.06, DARK_STEEL), 0, -0.07, f(0.255)], // trigger guard (bottom)
      [box(0.012, 0.024, 0.004, DARK_STEEL), 0, -0.058, f(0.225)], // trigger guard (back)
      [box(0.012, 0.016, 0.004, DARK_STEEL), 0, -0.062, f(0.285)], // trigger guard (front)
      [box(0.006, 0.012, 0.012, DARK_STEEL), 0, -0.1, f(0.07)], // sling swivel (butt)
      [box(0.006, 0.012, 0.012, DARK_STEEL), 0, -0.064, f(0.55)], // sling swivel (fore-end)
    ], group);
    const bolt = this.boltMesh(group, f, 0.27, new THREE.Vector3(0.055, -0.014, 0), [
      [shade(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6).rotateZ(1.025), STEEL), 0.038, -0.004, f(0.27)], // bolt handle
      [ball(0.0075, STEEL), 0.055, -0.014, f(0.27)], // bolt knob
    ]);
    return { group, muzzle: new THREE.Vector3(0, 0.006, f(0.93)), bolt };
  }

  // Dec 22: the bolt, its own mesh, turning and sliding on the receiver's axis (0.006 up): its body runs
  // inside the receiver, so it shows as it's drawn back. parts: the handle and knob, about that axis.
  boltMesh(group, f, at, knob, parts) {
    const bolt = this.mesh([
      [rod(0.0105, 0.11, STEEL, 10), 0, 0, f(at + 0.02)],
      [rod(0.006, 0.03, STEEL), 0.022, 0.006, f(at)], // the handle's root
      ...parts,
    ], group);
    bolt.position.y = 0.006;
    bolt.knob = knob; // from the axis
    return bolt;
  }

  // The pump shotgun. Butt at z = 0.24, muzzle at z = -0.63.
  buildShotgun() {
    const group = new THREE.Group();
    const butt = 0.24;
    const f = (forward) => butt - forward;
    // Stock: a straight-ish butt into a rounded grip, ending at the receiver.
    this.mesh([
      [profile([[0, -0.11], [0, 0.026], [0.16, 0.012], [0.235, 0.006], [0.235, -0.04], [0.21, -0.05], [0.19, -0.088], [0.165, -0.09], [0.15, -0.055]], 0.044, DARK_WALNUT), 0, -0.022, butt],
    ], group, this.woodMaterial);
    this.mesh([
      [box(0.044, 0.135, 0.012, RUBBER), 0, -0.064, f(0.004)], // recoil pad
      // Receiver: a rounded block (an extruded profile in steel).
      [profile([[0, -0.035], [0, 0.02], [0.17, 0.02], [0.18, 0.012], [0.18, -0.035]], 0.05, BLUED, 0.008), 0, 0, f(0.235)],
      [rod(0.0155, 0.47, STEEL, 12), 0, 0.022, f(0.645)], // barrel
      [box(0.008, 0.005, 0.46, DARK_STEEL), 0, 0.04, f(0.645)], // vent rib
      [ball(0.004, 0xd0c8a0), 0, 0.045, f(0.87)], // bead sight
      [rod(0.0125, 0.39, BLUED, 10), 0, -0.012, f(0.6)], // magazine tube
      [rod(0.0135, 0.012, DARK_STEEL), 0, -0.012, f(0.795)], // tube cap
      [box(0.004, 0.026, 0.004, DARK_STEEL), 0, -0.05, f(0.27)], // trigger
      [box(0.012, 0.004, 0.06, DARK_STEEL), 0, -0.07, f(0.27)], // trigger guard
      [box(0.012, 0.02, 0.004, DARK_STEEL), 0, -0.06, f(0.24)],
      [box(0.012, 0.014, 0.004, DARK_STEEL), 0, -0.063, f(0.3)],
      [box(0.002, 0.024, 0.06, DARK_STEEL), 0.026, 0.004, f(0.33)], // ejection port
    ], group);
    // The pump: ribbed walnut round the tube; slides on each shot.
    const ribs = [];
    for (let k = 0; k < 7; k++) ribs.push([rod(0.022, 0.009, WALNUT, 12), 0, -0.012, -0.06 + k * 0.02]);
    const pump = this.mesh([[rod(0.02, 0.14, DARK_WALNUT, 12), 0, -0.012, 0], ...ribs], group, this.woodMaterial);
    pump.position.z = -0.3;
    return { group, muzzle: new THREE.Vector3(0, 0.022, f(0.88)), pump };
  }

  // Session 10b: the scoped hunting rifle: a Monte Carlo walnut stock with
  // a raised cheek piece, a heavy barrel and a scope on two rings. Butt at
  // z = 0.27, muzzle at z = -0.75.
  buildSniper() {
    const group = new THREE.Group();
    const butt = 0.27;
    const f = (forward) => butt - forward;
    this.mesh([
      [profile([[0, -0.105], [0, 0.03], [0.05, 0.036], [0.16, 0.034], [0.2, 0.008], [0.25, 0.006], [0.64, 0.004], [0.68, -0.008], [0.675, -0.034], [0.44, -0.04], [0.32, -0.046], [0.25, -0.046], [0.236, -0.092], [0.208, -0.094], [0.196, -0.052], [0.15, -0.058]], 0.042, DARK_WALNUT), 0, -0.02, butt],
    ], group, this.woodMaterial);
    const scopeY = 0.06;
    this.mesh([
      [box(0.044, 0.13, 0.014, RUBBER), 0, -0.058, f(0.005)], // recoil pad
      [rod(0.018, 0.22, BLUED, 12), 0, 0.006, f(0.36)], // receiver
      [rod(0.0125, 0.55, STEEL, 12, 0.0115), 0, 0.006, f(0.745)], // heavy barrel
      [rod(0.0135, 0.03, DARK_STEEL, 12), 0, 0.006, f(1.0)], // muzzle crown
      // The scope: tube, eyepiece and objective bells, turrets.
      [rod(0.0125, 0.2, DARK_STEEL, 14), 0, scopeY, f(0.36)],
      [rod(0.017, 0.06, DARK_STEEL, 14, 0.0125), 0, scopeY, f(0.235)], // eyepiece (wider toward you)
      [rod(0.0125, 0.07, DARK_STEEL, 14, 0.021), 0, scopeY, f(0.49)], // objective bell (wider at the front)
      [shade(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10), DARK_STEEL), 0, scopeY + 0.018, f(0.36)], // elevation turret
      [shade(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10).rotateZ(Math.PI / 2), DARK_STEEL), 0.018, scopeY, f(0.36)], // windage turret
      [box(0.03, 0.04, 0.014, BLUED), 0, 0.033, f(0.3)], // rear ring and base
      [box(0.03, 0.04, 0.014, BLUED), 0, 0.033, f(0.42)], // front ring and base
      [box(0.03, 0.006, 0.08, DARK_STEEL), 0, -0.065, f(0.36)], // floorplate
      [box(0.004, 0.026, 0.004, DARK_STEEL), 0, -0.052, f(0.27)], // trigger
      [box(0.012, 0.004, 0.06, DARK_STEEL), 0, -0.072, f(0.27)], // trigger guard
      [box(0.012, 0.022, 0.004, DARK_STEEL), 0, -0.06, f(0.24)],
      [box(0.012, 0.016, 0.004, DARK_STEEL), 0, -0.064, f(0.3)],
      [box(0.006, 0.012, 0.012, DARK_STEEL), 0, -0.1, f(0.07)], // sling swivels
      [box(0.006, 0.012, 0.012, DARK_STEEL), 0, -0.066, f(0.58)],
    ], group);
    const bolt = this.boltMesh(group, f, 0.28, new THREE.Vector3(0.06, -0.017, 0), [
      [shade(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 6).rotateZ(1.03), STEEL), 0.04, -0.006, f(0.28)], // bolt handle (bent down under the scope)
      [ball(0.008, STEEL), 0.06, -0.017, f(0.28)], // bolt knob
    ]);
    return { group, muzzle: new THREE.Vector3(0, 0.006, f(1.02)), bolt };
  }

  // ---- Session 10b: the pistol, SMG, semi-auto rifle and auto shotgun ----
  // (Aaron kept them; built to the hunting rifle's level.)

  // A 1911-style pistol: blued slide with serrations, walnut grips, hammer,
  // beavertail, barrel bushing. Rear of the slide at z = 0, muzzle at -0.2.
  // Dec 23 (Aaron: the flare gun in the rotation): an old signal pistol: a fat short barrel on a hinge, a red
  // band by the muzzle, walnut grips. `breaks`: the barrel, tipped down to put the next flare in.
  buildFlareGun() {
    const group = new THREE.Group();
    this.mesh([
      [profile([[0.0, 0.0], [0.05, 0.0], [0.062, -0.012], [0.05, -0.105], [0.008, -0.11], [-0.004, -0.02]], 0.034, WALNUT, 0.005), 0, -0.012, 0.005],
    ], group, this.woodMaterial);
    this.mesh([
      // The frame: the standing breech, the bar under the barrel to the hinge, guard, trigger, hammer.
      [profile([[-0.004, -0.016], [-0.004, 0.034], [0.012, 0.042], [0.03, 0.036], [0.03, -0.016]], 0.03, DARK_STEEL, 0.004), 0, 0, 0],
      [box(0.022, 0.012, 0.09, DARK_STEEL), 0, -0.018, -0.068],
      [box(0.012, 0.004, 0.05, DARK_STEEL), 0, -0.05, -0.082],
      [box(0.012, 0.026, 0.004, DARK_STEEL), 0, -0.037, -0.108],
      [box(0.006, 0.018, 0.006, STEEL), 0, -0.032, -0.068],
      [box(0.01, 0.024, 0.012, STEEL), 0, 0.046, 0.004],
      [rod(0.007, 0.034, STEEL, 10).rotateY(Math.PI / 2), 0, -0.018, -0.106], // the hinge pin
    ], group);
    const breaks = new THREE.Group();
    breaks.position.set(0, -0.018, -0.106);
    group.add(breaks);
    const y = 0.032;
    const z = 0.106;
    this.mesh([
      [rod(0.0205, 0.15, 0x7a6238, 18), 0, y, z - 0.107], // the barrel: worn brass
      [rod(0.0235, 0.03, DARK_STEEL, 18), 0, y, z - 0.047], // the chamber's collar
      [rod(0.0226, 0.018, 0x8e2a1c, 18), 0, y, z - 0.158], // the red band
      [rod(0.0236, 0.01, DARK_STEEL, 18), 0, y, z - 0.178], // the muzzle's lip
      [rod(0.0165, 0.004, 0x070707, 14), 0, y, z - 0.184], // and its dark bore
      [box(0.005, 0.008, 0.012, STEEL), 0, y + 0.026, z - 0.176], // the bead
      [box(0.018, 0.018, 0.05, DARK_STEEL), 0, y - 0.024, z - 0.075], // the lug down to the hinge
    ], breaks);
    return { group, breaks, muzzle: new THREE.Vector3(0, 0.014, -0.19) };
  }

  buildPistol() {
    const group = new THREE.Group();
    // Walnut grip panels, raked back.
    this.mesh([
      [profile([[0.0, 0.0], [0.05, 0.0], [0.062, -0.012], [0.05, -0.105], [0.008, -0.11], [-0.004, -0.02]], 0.034, WALNUT, 0.005), 0, -0.012, 0.005],
    ], group, this.woodMaterial);
    const parts = [
      // The slide: a bevelled profile with a lowered front.
      [profile([[0, 0.0], [0, 0.03], [0.17, 0.03], [0.2, 0.026], [0.2, 0.0]], 0.026, BLUED, 0.004), 0, 0.0, 0.0],
      [rod(0.0075, 0.012, DARK_STEEL, 10), 0, 0.012, -0.204], // barrel bushing
      [box(0.006, 0.008, 0.012, DARK_STEEL), 0, 0.034, -0.185], // front sight
      [box(0.022, 0.008, 0.012, DARK_STEEL), 0, 0.034, -0.008], // rear sight
      [box(0.0015, 0.024, 0.05, DARK_STEEL), 0.0135, 0.016, -0.09], // ejection port (right side)
      // The frame: dust cover, trigger guard, beavertail, hammer, slide stop.
      [profile([[0, -0.004], [0.2, -0.004], [0.2, -0.016], [0.12, -0.018], [0.11, -0.03], [0.05, -0.03], [0.04, -0.016], [0, -0.016]], 0.024, DARK_STEEL, 0.003), 0, 0.0, 0.0],
      [box(0.012, 0.004, 0.05, DARK_STEEL), 0, -0.046, -0.082], // trigger guard (bottom)
      [box(0.012, 0.022, 0.004, DARK_STEEL), 0, -0.036, -0.108], // trigger guard (front)
      [box(0.006, 0.016, 0.006, STEEL), 0, -0.03, -0.068], // trigger
      [box(0.022, 0.008, 0.026, DARK_STEEL), 0, -0.014, 0.014], // beavertail
      [box(0.008, 0.02, 0.008, DARK_STEEL), 0, 0.03, 0.006], // hammer
      [box(0.003, 0.006, 0.03, DARK_STEEL), 0.0135, -0.006, -0.07], // slide stop
      [box(0.026, 0.008, 0.044, RUBBER), 0, -0.122, 0.038], // magazine base plate
    ];
    // Grip serrations on the slide's rear.
    for (let k = 0; k < 6; k++) parts.push([box(0.0275, 0.024, 0.002, DARK_STEEL), 0, 0.014, -0.012 - k * 0.006]);
    this.mesh(parts, group);
    return { group, muzzle: new THREE.Vector3(0, 0.012, -0.21) };
  }

  // An MP5-style SMG: ribbed receiver, cocking tube, handguard, curved
  // magazine, drum sight and a sliding stock. Rear of the receiver at z = 0.05.
  buildSmg() {
    const group = new THREE.Group();
    const rear = 0.05;
    const f = (forward) => rear - forward;
    const parts = [
      // Receiver: a long pressed-steel body with a raised top.
      [profile([[0, -0.022], [0, 0.022], [0.3, 0.022], [0.31, 0.012], [0.31, -0.022]], 0.034, DARK_STEEL, 0.005), 0, 0.0, rear],
      [rod(0.009, 0.2, DARK_STEEL, 10), 0, 0.03, f(0.31)], // cocking tube
      [box(0.006, 0.014, 0.02, STEEL), -0.012, 0.03, f(0.38)], // cocking handle
      [rod(0.008, 0.06, STEEL, 10), 0, 0.003, f(0.44)], // barrel
      [rod(0.0105, 0.012, DARK_STEEL, 10), 0, 0.003, f(0.47)], // barrel lugs
      [rod(0.0105, 0.012, DARK_STEEL, 10), 0, 0.003, f(0.45)],
      [rod(0.013, 0.02, DARK_STEEL, 12), 0, 0.044, f(0.39)], // front sight hood
      [box(0.03, 0.032, 0.026, DARK_STEEL), 0, 0.04, f(0.03)], // rotary drum rear sight
      // Pistol grip and trigger housing (polymer).
      [profile([[0, 0], [0.05, 0], [0.065, -0.012], [0.055, -0.095], [0.016, -0.1], [-0.002, -0.02]], 0.032, 0x26282a, 0.005), 0, -0.022, f(0.06)],
      [box(0.012, 0.004, 0.05, 0x26282a), 0, -0.045, f(0.13)], // trigger guard
      [box(0.005, 0.018, 0.005, STEEL), 0, -0.035, f(0.12)], // trigger
      // The sliding stock: two rails and a butt plate.
      [box(0.006, 0.006, 0.16, STEEL), 0.012, 0.0, f(-0.08)],
      [box(0.006, 0.006, 0.16, STEEL), -0.012, 0.0, f(-0.08)],
      [profile([[0, -0.06], [0, 0.03], [0.014, 0.03], [0.014, -0.06]], 0.034, RUBBER, 0.004), 0, -0.01, f(-0.16)],
    ];
    // The handguard (polymer) with grip ribs.
    parts.push([profile([[0, -0.035], [0, 0.014], [0.12, 0.014], [0.13, 0.004], [0.13, -0.03], [0.115, -0.042], [0.015, -0.042]], 0.042, 0x26282a, 0.006), 0, -0.006, f(0.31)]);
    for (let k = 0; k < 5; k++) parts.push([box(0.044, 0.004, 0.006, 0x1c1e20), 0, -0.04, f(0.33 + k * 0.022)]);
    // The curved magazine: steps leaning forward, ribbed.
    for (let k = 0; k < 5; k++) parts.push([box(0.02, 0.028, 0.032, DARK_STEEL), 0, -0.035 - k * 0.025, f(0.2 + k * 0.009)]);
    this.mesh(parts, group);
    return { group, muzzle: new THREE.Vector3(0, 0.003, f(0.48)) };
  }

  // The semi-auto hunting rifle: black synthetic stock, a shaped receiver,
  // a box magazine, a gas block, and a heat scope: a bevelled housing with
  // a green-tinted lens, a focus ring and a little emitter. Butt at z = 0.25.
  buildThermalRifle() {
    const group = new THREE.Group();
    const butt = 0.25;
    const f = (forward) => butt - forward;
    const scopeY = 0.068;
    const POLYMER = 0x26282a;
    this.mesh([
      [profile([[0, -0.1], [0, 0.026], [0.16, 0.02], [0.2, 0.006], [0.6, 0.004], [0.64, -0.01], [0.62, -0.034], [0.42, -0.04], [0.235, -0.042], [0.222, -0.09], [0.195, -0.092], [0.185, -0.05], [0.15, -0.055]], 0.042, POLYMER), 0, -0.02, butt], // synthetic stock
      [box(0.044, 0.124, 0.014, RUBBER), 0, -0.058, f(0.005)], // recoil pad
      [profile([[0, -0.014], [0, 0.02], [0.2, 0.02], [0.21, 0.01], [0.21, -0.014]], 0.036, BLUED, 0.005), 0, 0.0, f(0.22)], // receiver
      [rod(0.011, 0.46, STEEL, 12, 0.0095), 0, 0.006, f(0.66)], // barrel
      [box(0.022, 0.026, 0.024, DARK_STEEL), 0, 0.0, f(0.55)], // gas block
      [rod(0.004, 0.2, DARK_STEEL, 6), 0, -0.014, f(0.5)], // gas tube
      [profile([[0, 0], [0.06, 0], [0.065, -0.075], [0.008, -0.08]], 0.026, DARK_STEEL, 0.004), 0, -0.03, f(0.3)], // box magazine (raked)
      [box(0.005, 0.016, 0.005, STEEL), 0, -0.05, f(0.255)], // trigger
      [box(0.012, 0.004, 0.06, DARK_STEEL), 0, -0.072, f(0.255)], // trigger guard
      [box(0.03, 0.03, 0.12, BLUED), 0, 0.034, f(0.36)], // mount and rail
      // The heat scope.
      [profile([[0, -0.024], [0, 0.024], [0.17, 0.024], [0.18, 0.014], [0.18, -0.024]], 0.05, 0x303436, 0.008), 0, scopeY, f(0.27)], // housing
      [rod(0.024, 0.03, DARK_STEEL, 16), 0, scopeY, f(0.47)], // objective housing
      [rod(0.026, 0.012, 0x1c1e20, 16), 0, scopeY, f(0.44)], // focus ring
      [rod(0.016, 0.03, RUBBER, 12), 0, scopeY, f(0.255)], // eyecup
      [box(0.016, 0.02, 0.03, DARK_STEEL), 0.032, scopeY, f(0.36)], // battery cap
      [box(0.02, 0.008, 0.02, DARK_STEEL), 0, scopeY + 0.028, f(0.32)], // buttons
      [rod(0.006, 0.02, DARK_STEEL, 8), -0.026, scopeY + 0.018, f(0.43)], // IR emitter
      [ball(0.019, 0x0e2a1a), 0, scopeY, f(0.488)], // lens (dark green glass)
    ], group);
    return { group, muzzle: new THREE.Vector3(0, 0.006, f(0.9)) };
  }

  // An AA-12-style auto shotgun: a rounded receiver with a carry handle,
  // a ribbed drum, a vented barrel shroud, pistol grip and a shaped stock.
  buildAutoShotgun() {
    const group = new THREE.Group();
    const POLYMER = 0x2a2c2e;
    const parts = [
      // Receiver: a long, rounded body.
      [profile([[0, -0.045], [0, 0.035], [0.46, 0.035], [0.48, 0.02], [0.48, -0.045]], 0.06, POLYMER, 0.012), 0, 0.0, 0.12],
      // Carry handle with its sights, on two posts.
      [profile([[0, 0], [0.3, 0], [0.3, 0.022], [0.0, 0.022]], 0.03, DARK_STEEL, 0.006), 0, 0.05, 0.05],
      [box(0.02, 0.022, 0.03, DARK_STEEL), 0, 0.044, 0.02],
      [box(0.02, 0.022, 0.03, DARK_STEEL), 0, 0.044, -0.22],
      [rod(0.016, 0.22, STEEL, 12), 0, 0.012, -0.47], // barrel
      [rod(0.027, 0.17, DARK_STEEL, 12), 0, 0.012, -0.44], // shroud
      [box(0.006, 0.03, 0.01, DARK_STEEL), 0, 0.048, -0.52], // front sight
      // The drum magazine, ribbed.
      [shade(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20).rotateZ(Math.PI / 2), 0x34383a), 0, -0.11, -0.16],
      [shade(new THREE.CylinderGeometry(0.04, 0.04, 0.056, 12).rotateZ(Math.PI / 2), DARK_STEEL), 0, -0.11, -0.16], // hub
      // Grip, trigger guard, stock.
      [profile([[0, 0], [0.05, 0], [0.066, -0.012], [0.058, -0.1], [0.016, -0.105], [-0.002, -0.02]], 0.036, RUBBER, 0.006), 0, -0.045, 0.06],
      [box(0.012, 0.004, 0.06, DARK_STEEL), 0, -0.07, -0.02],
      [box(0.005, 0.02, 0.005, STEEL), 0, -0.058, -0.01],
      [profile([[0, -0.06], [0, 0.03], [0.12, 0.03], [0.14, 0.0], [0.14, -0.035], [0.1, -0.06]], 0.046, POLYMER, 0.008), 0, -0.01, 0.26], // stock
      [box(0.048, 0.094, 0.012, RUBBER), 0, -0.025, 0.262], // butt pad
    ];
    // Vents round the shroud, and ribs round the drum.
    for (let k = 0; k < 5; k++) {
      parts.push([box(0.056, 0.008, 0.012, 0x161818), 0, 0.012, -0.38 - k * 0.028]);
      parts.push([box(0.056, 0.008, 0.012, 0x161818), 0, 0.012 + (k % 2 ? 0.018 : -0.018), -0.39 - k * 0.028]);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      parts.push([box(0.054, 0.012, 0.012, 0x2a2e30), 0, -0.11 + Math.sin(a) * 0.072, -0.16 + Math.cos(a) * 0.072]);
    }
    this.mesh(parts, group);
    return { group, muzzle: new THREE.Vector3(0, 0.012, -0.59) };
  }

  buildShovel() {
    const group = new THREE.Group();
    this.mesh([
      [rod(0.016, 0.72, 0x7a5a38, 8), 0, 0, -0.22], // handle (ash)
      [box(0.1, 0.022, 0.024, 0x4a3420), 0, 0, 0.16], // D-grip
      [box(0.022, 0.05, 0.02, 0x4a3420), -0.04, 0, 0.14],
      [box(0.022, 0.05, 0.02, 0x4a3420), 0.04, 0, 0.14],
    ], group, this.woodMaterial);
    this.mesh([
      [rod(0.02, 0.1, 0x5a6066, 8), 0, 0, -0.58], // the socket round the handle
      [shade(new THREE.BoxGeometry(0.17, 0.012, 0.22).rotateX(-0.1), 0x7a8288), 0, 0, -0.73], // blade (steel)
      [box(0.17, 0.02, 0.012, 0x6a7076), 0, 0.006, -0.625], // the step at the top of the blade
    ], group);
    return { group };
  }

  // Session 27: the railroad spike maul: a long hickory handle, dark with a century of hands and
  // weather, and the long slender head across its end (two tapered striking faces), rust-brown iron
  // with the faces worn bright. Handle along -z; the head across it, up and down (y), so an overhead
  // smash lands on a face.
  buildSpikeMaul() {
    const group = new THREE.Group();
    this.mesh([
      [rod(0.017, 0.86, 0x4e3824, 8, 0.021), 0, 0, -0.25], // the handle, thicker toward the head
      [rod(0.02, 0.06, 0x3a2818, 8), 0, 0, 0.16], // the knob at the end
    ], group, this.woodMaterial);
    this.mesh([
      [box(0.05, 0.13, 0.055, 0x3a3029), 0, 0, -0.69], // the eye, round the handle's end
      [shade(new THREE.CylinderGeometry(0.019, 0.034, 0.17, 8).translate(0, 0.15, 0), 0x3a3029), 0, 0, -0.69], // the faces, tapering out
      [shade(new THREE.CylinderGeometry(0.034, 0.019, 0.17, 8).translate(0, -0.15, 0), 0x3a3029), 0, 0, -0.69],
      [shade(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8).translate(0, 0.24, 0), 0x8a8a84), 0, 0, -0.69], // worn bright
      [shade(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8).translate(0, -0.24, 0), 0x8a8a84), 0, 0, -0.69],
      [box(0.03, 0.02, 0.03, 0x2a241e), 0, 0.07, -0.69], // the wedge in the eye
    ], group);
    return { group };
  }

  // Session 28: the chainsaw (the sawmill's): a logger's saw, its orange gone dull under oil and
  // sawdust, a long bar out front (along -z), the wrap handle over the top, the rear handle and
  // trigger behind. The chain's teeth are two little runs that slide along the bar (top forward,
  // bottom back) while it's running: updateSaw moves them.
  buildChainsaw() {
    const group = new THREE.Group();
    const ORANGE = 0x6a3014;
    const ORANGE_DARK = 0x4e240e;
    this.mesh([
      [box(0.1, 0.105, 0.21, ORANGE), 0, 0, 0.03], // the engine housing
      [box(0.085, 0.03, 0.15, ORANGE_DARK), 0, 0.065, 0.05], // the top cover
      [box(0.03, 0.025, 0.07, RUBBER), 0, 0.09, 0.075], // the air filter's knob
      [shade(new THREE.CylinderGeometry(0.046, 0.046, 0.022, 12).rotateZ(Math.PI / 2), 0x2a2c2e), -0.06, -0.005, 0.03], // the starter housing
      [box(0.012, 0.02, 0.03, RUBBER), -0.075, 0.03, 0.03], // the pull cord's grip
      [box(0.03, 0.075, 0.1, 0x26282a), 0.06, -0.01, -0.03], // the clutch cover
      [box(0.012, 0.03, 0.04, 0x3a3c3e), 0.05, 0.03, -0.09], // the muffler
      // The wrap handle: up one side, across the top, down the other.
      [box(0.014, 0.014, 0.012, RUBBER), 0, 0, 0],
      [box(0.016, 0.13, 0.016, RUBBER), -0.068, 0.075, -0.05],
      [box(0.15, 0.016, 0.016, RUBBER), 0, 0.14, -0.05],
      [box(0.016, 0.1, 0.016, RUBBER), 0.068, 0.09, -0.05],
      // The rear handle and its guard.
      [box(0.03, 0.03, 0.14, RUBBER), 0, 0.02, 0.2],
      [box(0.03, 0.06, 0.02, RUBBER), 0, -0.005, 0.265],
      [box(0.026, 0.014, 0.16, ORANGE_DARK), 0, -0.04, 0.19],
      [box(0.008, 0.02, 0.012, STEEL), 0, 0.0, 0.17], // the trigger
      [box(0.02, 0.06, 0.012, RUBBER), 0, 0.085, -0.085], // the chain brake's hand guard
      // The bar, and the chain's band round it.
      [box(0.006, 0.062, 0.44, 0x6a7076), 0, -0.012, -0.3],
      [shade(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), 0x6a7076), 0, -0.012, -0.52],
      [box(0.011, 0.01, 0.45, DARK_STEEL), 0, 0.024, -0.3],
      [box(0.011, 0.01, 0.45, DARK_STEEL), 0, -0.048, -0.3],
      [box(0.011, 0.07, 0.01, DARK_STEEL), 0, -0.012, -0.552],
      [box(0.004, 0.03, 0.2, 0x4a4e52), 0, -0.012, -0.24], // the maker's name, worn off
    ], group);
    // The teeth: nine on each run, one spacing apart.
    const spacing = 0.05;
    const run = (y, up) => {
      const g = new THREE.Group();
      const parts = [];
      for (let i = 0; i < 9; i++) parts.push([box(0.013, 0.012, 0.018, 0x8a8e90), 0, y + (up ? 0.008 : -0.008), -0.1 - i * spacing]);
      this.mesh(parts, g);
      group.add(g);
      return g;
    };
    return { group, top: run(0.024, true), bottom: run(-0.048, false), spacing };
  }

  // Session 27: a stick of dynamite held up in the right hand: waxed red paper, the ends crimped,
  // the fuse out of the top (its own mesh: it burns down), and the spark at its end (additive, its
  // own material: no light).
  buildDynamite() {
    const group = new THREE.Group();
    const stick = new THREE.Group();
    stick.rotation.set(0.25, 0, -0.35); // tipped toward the middle, fuse up and away
    group.add(stick);
    this.mesh([
      [shade(new THREE.CylinderGeometry(0.021, 0.021, 0.2, 10), 0x6a2620), 0, 0, 0], // the paper
      [shade(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10), 0x5a4a34), 0, 0.1, 0], // the crimped ends
      [shade(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10), 0x5a4a34), 0, -0.1, 0],
      [shade(new THREE.CylinderGeometry(0.0225, 0.0225, 0.05, 10), 0x4a4236), 0, 0.02, 0], // a paper band (the maker's)
    ], stick);
    const fuse = new THREE.Mesh(shade(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 5).translate(0, 0.045, 0), 0x8a8070), this.material);
    fuse.position.y = 0.105;
    stick.add(fuse);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), sparkMat);
    spark.visible = false;
    stick.add(spark);
    this.sparkMaterial = sparkMat;
    return { group, stick, fuse, spark, hold: stick };
  }

  // Dec 25: a hatchet held up in the right hand (render/hatchetModel.js), its edge forward.
  buildHatchet() {
    const group = new THREE.Group();
    const held = new THREE.Group(); // tipped in his hand: updateHatchet
    group.add(held);
    const mesh = new THREE.Mesh(hatchetGeometry({ look: this.cfg.hatchet.look, light: (nx, ny, nz) => 0.68 + 0.34 * ny - 0.14 * nx + 0.12 * nz }), this.material);
    held.add(mesh);
    return { group, held, mesh, hold: held };
  }

  // Drawn back by his ear as he aims (LT); flung, and the next one brought up from his belt.
  updateHatchet(model, g, weapons) {
    const c = this.cfg.hatchet;
    const z = smooth(weapons.zoom);
    const mix = (a, b) => a + (b - a) * z;
    const r = model.held.rotation;
    r.set(mix(c.rest.pitch, c.back.pitch), mix(c.rest.yaw, c.back.yaw), mix(c.rest.roll, c.back.roll));
    const t = weapons.shotTime;
    const more = weapons.moreHatchets !== false;
    model.mesh.visible = t > c.fling + c.away && more;
    if (t < c.fling) {
      const k = smooth(t / c.fling);
      r.x += (c.thrown.pitch - r.x) * k;
      g.position.z -= c.thrown.reach * k;
      g.position.y += c.thrown.up * Math.sin(k * Math.PI);
      g.position.x -= c.thrown.across * k;
    } else if (t < c.fling + c.away) {
      const k = smooth((t - c.fling) / c.away);
      r.x = c.thrown.pitch;
      g.position.z -= c.thrown.reach * (1 - k * 0.5);
      g.position.x -= c.thrown.across * (1 - k);
      g.position.y -= c.belt * k;
    } else if (!more) g.visible = false;
    else if (t < c.fling + c.away + c.up) g.position.y -= c.belt * (1 - smooth((t - c.fling - c.away) / c.up));
  }

  // M7: the remote detonator: a grey box, a stubby aerial and a red button.
  buildDetonator() {
    const group = new THREE.Group();
    this.mesh([
      [box(0.07, 0.04, 0.13, 0x50545a), 0.02, -0.02, -0.12], // body
      [box(0.012, 0.12, 0.012, 0x2a2c30), 0.045, 0.05, -0.17], // aerial
      [box(0.03, 0.015, 0.03, 0xc02018), 0.02, 0.006, -0.1], // the button
    ], group);
    return { group };
  }

  // Tint the colours by the light the gun would be in (see the header).
  updateLighting(dt, weapons) {
    const l = this.cfg.lighting;
    const tint = this.tint.setRGB(0, 0, 0);
    if (this.sky) {
      const { ambient, light } = this.sky;
      tint.r = ambient.color.r * ambient.intensity + light.color.r * light.intensity * l.sunFactor;
      tint.g = ambient.color.g * ambient.intensity + light.color.g * light.intensity * l.sunFactor;
      tint.b = ambient.color.b * ambient.intensity + light.color.b * light.intensity * l.sunFactor;
      tint.multiplyScalar(l.scale);
    }
    if (this.flashlight?.on) {
      tint.r += this.torchColor.r * l.torchFill;
      tint.g += this.torchColor.g * l.torchFill;
      tint.b += this.torchColor.b * l.torchFill;
    }
    if (weapons.weapon.kind !== 'melee' && weapons.weapon.kind !== 'hatchet' && weapons.shotTime < this.cfg.muzzleFlashSeconds * 2) tint.addScalar(l.flashBoost);
    this.material.color.lerp(tint, Math.min(1, l.response * dt));
    this.woodMaterial.color.copy(this.material.color);
  }

  // weapons: the Weapons system; player: for walk sway.
  update(dt, weapons, player) {
    const c = this.cfg;
    this.updateLighting(dt, weapons);
    // Session 15b (Aaron): digging up a sigil: the shovel, driven in and levered, whatever's in hand.
    if (this.digging) {
      this.updateDig(dt);
      this.arms.update(dt, 'shovel', this.models.shovel.group, this.still);
      this.cases.update(dt);
      return;
    }
    if (this.dugLast) {
      this.dugLast = false;
      this.models.shovel.group.visible = false;
      this.current = null; // show what's in hand again
    }
    const id = weapons.id;
    if (this.current !== id) {
      if (this.current) this.models[this.current].group.visible = false;
      this.models[id].group.visible = true;
      this.current = id;
      this.casePending = -1;
    }
    const model = this.models[id];
    const g = model.group;
    // Session 10b: looking through a scope, the scope view replaces the gun.
    g.visible = weapons.scoped < c.scopeHideAt;
    const melee = weapons.weapon.kind === 'melee';
    const offset = c.offsets?.[id];
    const hip = melee ? c.shovelHip : offset?.hip ?? c.hip;
    const aim = offset?.aim ?? c.aim;
    const z = weapons.zoom;
    const base = {
      x: hip.x + (aim.x - hip.x) * z,
      y: hip.y + (aim.y - hip.y) * z,
      z: hip.z + (aim.z - hip.z) * z,
    };

    // Walk sway, paced like footsteps, damped while aiming.
    const pc = player.cfg;
    const bob = weaponBob(player.onGround ? player.speed : 0, pc.walkSpeed, pc.walkSpeed * pc.sprintMultiplier, c.bob, this.bob);
    this.bobAmount += (bob.amount - this.bobAmount) * Math.min(1, c.bob.response * dt);
    this.bobPhase = player.bobPhase ?? 0; // Dec 22: his own stride (the camera's, and his footsteps')
    const sway = this.bobAmount * (1 - z * c.bob.aimDamping);
    const swayX = Math.sin(this.bobPhase * 0.5) * sway * c.bob.sideRatio;
    const swayY = (Math.cos(this.bobPhase) - 1) * 0.5 * sway; // one dip per step

    // Recoil kick: jumps on a shot, settles back.
    if (weapons.shotTime === 0 && id !== 'hatchet') this.kick = 1;
    this.kick -= this.kick * Math.min(1, c.kickRecover * dt);

    const drop = (1 - weapons.switchProgress) * c.switchDrop;
    g.position.set(base.x + swayX, base.y + swayY - drop, base.z + this.kick * c.kickBack);
    g.rotation.set(this.kick * c.kickRotate, 0, 0);

    if (id === 'dynamite') this.updateDynamite(model, g);
    if (id === 'hatchet') this.updateHatchet(model, g, weapons);
    if (model.breaks) model.breaks.rotation.x = -breakOpen(weapons.shotTime, c.flareBreak) * c.flareBreak.angle;
    if (id === 'chainsaw') this.updateSaw(model, g);
    if (melee && weapons.weapon.swing === 'smash') this.updateSmash(g, weapons);
    else if (melee) this.updateSwing(g, weapons);
    else this.slash.visible = false;
    if (weapons.shotTime === 0) this.shotId = id;
    const sinceShot = this.shotId === id ? weapons.shotTime : Infinity;
    const pumped = model.pump ? pumpBack(sinceShot, c.pump) * c.pump.travel : 0;
    if (model.pump) model.pump.position.z = -0.3 + pumped;
    this.updateMotion(dt, weapons, player, g, id, melee);
    this.updateWork(dt, weapons, player, model, id, sinceShot, pumped, drop);

    // Muzzle flash: a quick additive card at the barrel's end.
    const flashOn = !melee && Boolean(model.muzzle) && weapons.shotTime < c.muzzleFlashSeconds; // Session 27: not off a stick of dynamite
    this.flash.visible = flashOn;
    if (flashOn) {
      // Session 20: alien shells flash purple.
      this.flashMaterial.color.setHex(weapons.cfg.ammoTypes?.[weapons.state.loaded]?.flash ?? weapons.weapon.flash ?? this.cfg.muzzleFlashColor);
      this.flash.position.copy(model.muzzle).applyEuler(g.rotation).add(g.position);
      this.flash.rotation.z = weapons.shotTime * 40;
      const scale = 0.8 + Math.random() * 0.6; // cosmetic only
      this.flash.scale.setScalar(scale);
    }
  }

  // Dec 22 (audit M4, W10): lowered across him at a sprint, held up to be reloaded, and trailing the view as he turns.
  updateMotion(dt, weapons, player, g, id, melee) {
    const sp = this.cfg.sprintPose;
    const l = this.cfg.lag;
    if (!this.root.visible) {
      // A cutscene, a ride: nothing to trail, and it's up when we're back.
      this.lag.reset();
      this.lower = 0;
      this.tilt = 0;
      return;
    }
    const busy = (id === 'chainsaw' && this.saw?.rev > 0.1) || (id === 'dynamite' && this.dyn?.lit);
    this.lower = stepLower(this.lower, !busy && gunCanDrop(player, weapons, sp), dt, sp);
    if (this.lower > 0) {
      const k = smooth(this.lower);
      const p = melee || id === 'chainsaw' ? sp.melee : sp.shortIds.includes(id) ? sp.short : sp.long;
      g.position.x += p.x * k;
      g.position.y += p.y * k;
      g.position.z += p.z * k;
      g.rotation.x += p.pitch * k;
      g.rotation.y += p.yaw * k;
      g.rotation.z += p.roll * k;
    }
    const rl = this.cfg.reloadPose;
    const s = weapons.state;
    this.tilt = s.reloading ? Math.min(1, this.tilt + dt / rl.seconds) : Math.max(0, this.tilt - dt / rl.seconds);
    if (this.tilt > 0) {
      const k = smooth(this.tilt);
      const p = sp.shortIds.includes(id) ? rl.short : rl.long;
      const push = s.reloading ? rl.push * Math.max(0, 1 - Math.abs(s.reloadProgress - reloadSeat(s.cfg.reloadStyle)) / 0.08) : 0;
      g.position.x += p.x * k;
      g.position.y += p.y * k;
      g.position.z += p.z * k;
      g.rotation.x += p.pitch * k + push;
      g.rotation.y += p.yaw * k;
      g.rotation.z += p.roll * k;
    }
    this.lag.step(player.yaw, player.pitch, dt);
    const share = 1 + (l.aim - 1) * weapons.zoom;
    const yaw = this.lag.yaw * share;
    const pitch = this.lag.pitch * share;
    g.rotation.y += yaw;
    g.rotation.x += pitch;
    g.rotation.z -= yaw * l.roll;
    g.position.x -= yaw * l.shift;
    g.position.y += pitch * l.shift;
  }

  // The quality preset: how many spent cases can be about at once.
  setQuality(q) {
    this.cases.cap = Math.min(this.cfg.cases.pool, q.spentCases ?? this.cfg.cases.pool);
  }

  // Dec 22 (audit G2, W11): the bolt, his hands, and the spent case. sinceShot: seconds since this gun fired.
  updateWork(dt, weapons, player, model, id, sinceShot, pumped, drop) {
    const c = this.cfg;
    const w = weapons.weapon;
    const s = weapons.state;
    const p = this.pose;
    p.zoom = weapons.zoom;
    p.drop = drop;
    p.pump = pumped;
    p.bolt = null;
    if (model.bolt) {
      p.bolt = boltPose(s.reloading ? Infinity : sinceShot, w.fireInterval, c.bolt, this.boltNow);
      model.bolt.rotation.z = p.bolt.lift * c.bolt.turn;
      model.bolt.position.z = p.bolt.back * c.bolt.travel;
      model.group.position.y += c.bolt.aim.y * p.bolt.hand * p.zoom;
      model.group.position.z += c.bolt.aim.z * p.bolt.hand * p.zoom;
      const k = model.bolt.knob;
      p.knob.copy(k).applyAxisAngle(FORWARD_AXIS, model.bolt.rotation.z).sub(k);
      p.knob.z += model.bolt.position.z;
    }
    p.reload = null;
    if (s.reloading) {
      p.reload = this.reloadNow;
      p.reload.p = s.reloadProgress;
      p.reload.style = s.cfg.reloadStyle;
    } else if (model.breaks && weapons.moreFlares) {
      // Dec 23: the next flare into the flare gun, while it's broken open.
      const f = c.flareBreak;
      const k = (sinceShot - f.from) / (f.open + f.hold + f.shut);
      if (k > 0 && k < 1) {
        p.reload = this.reloadNow;
        p.reload.p = k;
        p.reload.style = 'single';
      }
    }
    this.arms.update(dt, id, model.hold ?? model.group, p);
    // The case: as the bolt's drawn back, the pump's back, or with the shot.
    const port = c.cases.ports[id];
    if (weapons.shotTime === 0 && port) this.casePending = port.on === 'bolt' ? c.bolt.open * w.fireInterval : port.on === 'pump' ? c.pump.back : 0;
    if (port && this.casePending >= 0 && weapons.shotTime >= this.casePending) {
      this.casePending = -1;
      if (model.group.visible && this.root.visible) this.throwCase(port, model.group, player);
    }
    this.cases.update(dt);
  }

  throwCase(port, group, player) {
    const cam = this.root.parent;
    const at = this.caseAt.fromArray(port.at);
    group.updateMatrix();
    at.applyMatrix4(group.matrix).applyMatrix4(cam.matrixWorld);
    cam.matrixWorld.extractBasis(...this.axes);
    const floor = !player.platform && player.ground ? player.ground.heightAt(at.x, at.z) : player.position.y;
    this.cases.eject(port.kind, at, ...this.axes, player.velocity.x, player.velocity.z, floor);
  }

  // Session 15b: the dig. Blade down in front; each stroke drives it in
  // (with a push), levers the handle back, then lifts it out.
  updateDig(dt) {
    const d = this.cfg.dig;
    if (!this.dugLast) {
      for (const m of Object.values(this.models)) m.group.visible = false;
      this.digTime = 0;
      this.dugLast = true;
      this.current = null;
    }
    this.flash.visible = false;
    this.slash.visible = false;
    const g = this.models.shovel.group;
    g.visible = true;
    this.digTime += dt;
    const t = (this.digTime / d.stroke) % 1;
    const thrust = t < 0.35 ? smooth(t / 0.35) : t < 0.6 ? 1 : 1 - smooth((t - 0.6) / 0.4);
    const lever = t > 0.4 && t < 0.85 ? Math.sin(((t - 0.4) / 0.45) * Math.PI) : 0;
    g.position.set(d.x, d.y - thrust * d.thrust, d.z - thrust * d.reach);
    g.rotation.set(d.pitch + lever * d.lever, d.yaw, d.roll);
  }

  // Session 10b (Aaron: "a Fruit Ninja style slice"): a quick wind-up, a
  // fast diagonal sweep across the view, then back to rest. Swings
  // alternate direction (right to left, then left to right), and a bright
  // trail streaks across behind the blade.
  updateSwing(g, weapons) {
    const sl = this.cfg.slash;
    // A new swing: flip the direction.
    if (weapons.swingTime < this.lastSwingTime) this.swingDir = -this.swingDir;
    this.lastSwingTime = weapons.swingTime;
    const t = Math.min(1, weapons.swingTime / sl.seconds);
    const rest = sl.rest;
    const d = this.swingDir;
    if (t >= 1) {
      // At rest: carried upright, blade by the shoulder.
      g.rotation.x += rest.pitch;
      g.rotation.y = rest.yaw;
      g.rotation.z = rest.roll;
      g.position.x += rest.x;
      g.position.y += rest.y;
      this.slash.visible = false;
      return;
    }
    const start = sl.start;
    const end = sl.end;
    // Pose blend: rest -> start (wind-up), start -> end (the slash), end -> rest.
    // The rest pose doesn't mirror; the swing poses do.
    let from;
    let to;
    let k;
    if (t < sl.windup) {
      from = null;
      to = start;
      k = smooth(t / sl.windup);
    } else if (t < sl.strike) {
      from = start;
      to = end;
      k = easeOutCubic((t - sl.windup) / (sl.strike - sl.windup));
    } else {
      from = end;
      to = null;
      k = smooth((t - sl.strike) / (1 - sl.strike));
    }
    const mirrored = (key) => key === 'yaw' || key === 'roll' || key === 'x';
    // A pose's value as applied: swing poses mirror with the direction, rest doesn't.
    const pick = (pose, key) => (pose ? pose[key] * (mirrored(key) ? d : 1) : rest[key]);
    const mix = (key) => pick(from, key) + (pick(to, key) - pick(from, key)) * k;
    g.rotation.x += mix('pitch');
    g.rotation.y = mix('yaw');
    g.rotation.z = mix('roll');
    g.position.x += mix('x');
    g.position.y += mix('y');

    // The trail: its head follows the blade across during the slash; after
    // the strike its tail catches up with the head and it fades out.
    const head = Math.max(0, Math.min(1, (t - sl.windup) / (sl.strike - sl.windup)));
    const after = t < sl.strike ? 0 : Math.min(1, (t - sl.strike) / sl.fadeAfter);
    this.slash.visible = head > 0 && after < 1;
    this.slash.scale.x = d; // mirrored for a left-to-right swing
    this.slashUniforms.uHead.value = t < sl.strike ? head : 1 + sl.tail * smooth(after);
    this.slashUniforms.uFade.value = 1 - smooth(after) * 0.6;
  }

  // Session 27: the stick in hand (this.dyn, from combat/Dynamite.js: { lit, fuse 0..1, thrownAgo,
  // cooldown, empty }). Lit: held up, a tremble, the fuse burning down to the spark. Thrown: flung
  // forward out of view, then the next one comes up from below.
  updateDynamite(model, g) {
    const d = this.dyn ?? { lit: false, fuse: 1, thrownAgo: Infinity, cooldown: 0.6, empty: false };
    const t = d.thrownAgo;
    const now = performance.now() / 1000; // cosmetic only
    g.visible = !d.empty || t < 0.25;
    if (t < 0.22) {
      const k = t / 0.22;
      g.position.z -= 0.35 * k;
      g.position.y += 0.18 * Math.sin(k * Math.PI) + 0.1 * k;
      g.rotation.x -= 1.4 * k;
      if (k > 0.85) g.visible = false;
    } else if (t < d.cooldown) {
      const k = smooth((t - 0.22) / Math.max(0.05, d.cooldown - 0.22));
      g.position.y -= 0.3 * (1 - k);
    }
    if (d.lit) {
      g.position.y += 0.05;
      g.position.x += Math.sin(now * 31) * 0.002 * (2 - d.fuse);
    }
    model.fuse.scale.y = Math.max(0.05, d.lit ? d.fuse : 1);
    model.spark.visible = d.lit && t >= 0.22;
    model.spark.position.y = 0.105 + 0.09 * model.fuse.scale.y;
    const flick = 0.8 + 0.7 * Math.abs(Math.sin(now * 41)) + (d.fuse < 0.3 ? 0.8 : 0);
    model.spark.scale.setScalar(flick);
  }

  // Session 28: the chainsaw in hand (this.saw, from combat/Chainsaw.js: { rev 0..1, cutting,
  // stalled, running, time }). It hangs across the body at rest, the engine shaking it a little;
  // revved it comes up level and forward; in a cut it bucks and digs in; stalled it sags.
  updateSaw(model, g) {
    const c = this.cfg.saw;
    const v = this.saw ?? { rev: 0, cutting: false, stalled: false, running: false, time: 0 };
    const k = smooth(v.rev);
    g.rotation.y = c.rest.yaw + (c.revved.yaw - c.rest.yaw) * k;
    g.rotation.x += c.rest.pitch + (c.revved.pitch - c.rest.pitch) * k;
    g.rotation.z = c.rest.roll + (c.revved.roll - c.rest.roll) * k;
    g.position.x += c.revved.x * k;
    g.position.y += c.revved.y * k - (v.stalled ? c.stallDrop : 0);
    g.position.z += c.revved.z * k - (v.cutting ? c.cutPush : 0);
    const amp = !v.running ? 0 : v.cutting ? c.cutShake : c.idleShake + (c.shake - c.idleShake) * k;
    const t = v.time * 60;
    g.position.x += Math.sin(t * 1.7) * amp;
    g.position.y += Math.sin(t * 2.3 + 1) * amp;
    if (v.cutting) g.rotation.x += Math.sin(t * 0.9) * 0.03;
    // Round 2: felling a tree, the bar goes over on its side and across.
    const fell = v.fell ?? 0;
    if (fell > 0.001) {
      g.rotation.z += c.fell.roll * fell;
      g.rotation.y += c.fell.yaw * fell;
      g.position.x += c.fell.x * fell;
      g.position.y += c.fell.y * fell;
    }
    // The chain: the top run forward, the bottom run back.
    const slide = v.running ? (v.time * c.chainSpeed * 0.44 * (0.15 + 0.85 * k)) % model.spacing : 0;
    model.top.position.z = -slide;
    model.bottom.position.z = slide - model.spacing;
  }

  // Session 27: the spike maul's overhead smash: lifted slowly over the right shoulder, dropped
  // fast to the middle, held a beat where it landed (a jolt on the impact), hauled back to rest. No
  // trail and no mirroring: every swing is the same blow.
  updateSmash(g, weapons) {
    this.slash.visible = false;
    const sm = this.cfg.smash;
    const t = Math.min(1, weapons.swingTime / sm.seconds);
    const pose = smashPose(sm, t);
    g.rotation.x += pose.pitch;
    g.rotation.y = pose.yaw;
    g.rotation.z = pose.roll;
    g.position.x += pose.x;
    g.position.y += pose.y;
  }

  dispose() {
    this.cases.dispose();
    this.arms.dispose();
    this.root.traverse((o) => o.geometry?.dispose());
    this.root.removeFromParent();
    this.material.dispose();
    this.woodMaterial.dispose();
    this.grain.dispose();
    this.flashMaterial.dispose();
    this.slash.material.dispose();
    this.sparkMaterial?.dispose();
  }
}
