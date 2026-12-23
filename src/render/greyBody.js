// The greys as sculpted (Dec 23; docs/ALIEN_PLAN.md, docs/concept-art/grey-alien-2.jpg): one small wizened body with a
// great head, and everything any of them wears or holds, in one file made ahead of time (tools/people/grey.py ->
// public/people/grey.bin and .webp). An outfit is a choice of its pieces: they all share the file's vertices, and only
// the triangles drawn differ. The file's `kit` sorts each piece's triangles by which clothes hide them, so what's under a
// coat is never drawn. One picture, one material, one draw call each.
//
// The material's own three things: whatever is painted LIT (the crew's piping, the mechanics' collars) glows; the
// eyes are wet, with a glint that slides as the head turns; and their lids come down (blink(material, 0..1)).

import * as THREE from 'three';
import { buildPerson, hasPerson } from './people.js';
import { softTorch } from './torchSoft.js';

const BARE = ['head', 'trunk', 'legs', 'armL', 'armR', 'handL'];
const COWBOY = ['hat', 'bandana', 'gripR', 'shotgun'];
const SLINGER = ['bandana', 'vest', 'belt', 'holsterR', 'holsterL', 'trousers', 'boots', 'gripR', 'shotgun'];

// By KIT_STAGES' ids (render/alienModel.js), and the one in the resin.
export const WEAR = {
  none: ['handR'],
  plain: ['gripR', 'pistol'],
  hat: COWBOY,
  belt: [...COWBOY, 'belt', 'holsterR', 'trousers'],
  gunslinger: ['hat', ...SLINGER],
  mechanic: ['padded', 'gripR', 'wrench'],
  crew: ['suit', 'gripR', 'pistol'],
  crewOff: ['suit', 'handR'], // hands free
  sheriff: ['white', 'star', ...SLINGER],
  sheriffOff: ['white', 'star', 'bandana', 'vest', 'belt', 'trousers', 'boots', 'handR'], // locked up: they took his guns
};

export const holds = (id) => ['pistol', 'shotgun', 'wrench'].find((w) => WEAR[id]?.includes(w)) ?? null;
export const hasGrey = () => hasPerson('grey');

const dressed = new Map(); // outfit id -> its geometry

// { geometry, joints, inverses, map, header } in this outfit, or null till the file's come.
export function greyBody(id, height) {
  const body = buildPerson('grey', { height });
  if (!body) return null;
  const { geometry: all, header } = body;
  if (!all.attributes.eyeAt) {
    all.setAttribute('eyeAt', eyesOf(all, header, height / 1.7));
    dressed.clear();
  }
  if (!dressed.has(id)) {
    const on = [...BARE, ...(WEAR[id] ?? WEAR.plain)];
    const mask = header.covers.reduce((m, name, i) => (on.includes(name) ? m | (1 << i) : m), 0);
    const src = all.index.array;
    const index = [];
    for (const piece of on) for (const [hidden, from, count] of header.kit[piece]) if (!(hidden & mask)) for (let i = from; i < from + count; i++) index.push(src[i]);
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(all.attributes)) g.setAttribute(name, a);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
    g.boundingBox = all.boundingBox;
    g.boundingSphere = all.boundingSphere;
    dressed.set(id, g);
  }
  return { ...body, geometry: dressed.get(id) };
}

// Where each vertex of its head is from its nearer eye's middle: along the eye, up it, out of it (the sculpted size, so
// the shader can tell to the hair what's between the lids). Far off for everything else.
function eyesOf(g, header, k) {
  const { at, look } = header.eye;
  const [from, count] = header.parts.head;
  const out = new Float32Array(g.attributes.position.count * 3).fill(9);
  const p = g.attributes.position;
  for (const i of new Set(g.index.array.subarray(from, from + count))) {
    const d = [Math.abs(p.getX(i)) / k - at[0], p.getY(i) / k - at[1], p.getZ(i) / k - at[2]];
    for (let j = 0; j < 3; j++) out[i * 3 + j] = d[0] * look[0][j] + d[1] * look[1][j] + d[2] * look[2][j];
  }
  return new THREE.BufferAttribute(out, 3);
}

const f = (n) => Number(n).toFixed(5);

// The shader's piece for its eyes: wet between the lids, the lids coming down. (long, high, low: the opening's half
// length, and up and down to its lids.)
const wetEyes = ([long, high, low]) => `
    if (abs(vEyeAt.x) < ${f(long)} && vEyeAt.z > -0.02) {
      float u = vEyeAt.x / ${f(long)};
      float open = pow(1.0 - pow(abs(u), 2.1), 0.85);
      float up = ${f(high)} * open;
      float down = ${f(low)} * open;
      float wet = smoothstep(0.0012, -0.0004, max(vEyeAt.y - up, -down - vEyeAt.y));
      float lid = mix(up + 0.002, -down * 0.92, uShut);
      float over = smoothstep(lid - 0.0005, lid + 0.0005, vEyeAt.y) * wet;
      float fold = 1.0 - 0.45 * exp(-pow((vEyeAt.y - lid) / 0.0016, 2.0)) - 0.25 * exp(-pow((vEyeAt.y - mix(up, lid, 0.35)) / 0.0014, 2.0)) * uShut;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.17, 0.092, 0.07) * fold, over);
      vec3 away = reflect(-normalize(vViewPosition), normal);
      float glint = pow(max(dot(away, normalize(vec3(-0.35, 0.62, 0.7))), 0.0), 150.0) * 2.0 + pow(max(dot(away, normalize(vec3(0.5, 0.25, 0.8))), 0.0), 14.0) * 0.03;
      diffuseColor.rgb += vec3(0.85, 0.95, 1.0) * glint * wet * (1.0 - over);
    }`;

// top: how bright the torch can make it (render/torchSoft.js); glow: { value }, how bright what's lit is (0: dark glass);
// albedo: what its colours are held down to (config.aliens.grey.albedo).
export function greyMaterial(body, { top = 0.5, glow = { value: 0.9 }, albedo = 0.3 } = {}) {
  const material = new THREE.MeshLambertMaterial({ map: body.map });
  const shut = (material.userData.shut = { value: 0 });
  const eyes = body.header.eye ? wetEyes(body.header.eye.slit) : ''; // (the elite has a helmet on)
  material.onBeforeCompile = (s) => {
    s.uniforms.uShut = shut;
    s.uniforms.uGlow = glow;
    if (eyes) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 eyeAt;\nvarying vec3 vEyeAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeAt = eyeAt;');
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${eyes ? 'varying vec3 vEyeAt;\nuniform float uShut;\n' : ''}uniform float uGlow;`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float greyLit = smoothstep(0.3, 0.5, sampledDiffuseColor.b - sampledDiffuseColor.r);
        diffuseColor.rgb *= 1.0 - 0.85 * greyLit;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // (What's laid on it, its watch's glow or the heat scope's, goes by the picture: its bones and hollows stay.)
        totalEmissiveRadiance *= 0.2 + 2.6 * dot(sampledDiffuseColor.rgb, vec3(0.333));
        totalEmissiveRadiance += sampledDiffuseColor.rgb * greyLit * uGlow;
        ${eyes}`,
      );
    softTorch(s, { top, skin: albedo * 0.3 });
  };
  material.customProgramCacheKey = () => `grey-${top}-${albedo}-${Boolean(eyes)}`;
  return material;
}

// Its lids: 0 open .. 1 shut.
export function blink(material, k) {
  if (material.userData.shut) material.userData.shut.value = k;
}

// How far shut they are at time t (seconds): slow, and seldom. seed: so no two blink together.
export function blinkAt(t, seed = 0) {
  const every = 5.5 + ((seed * 7.31) % 4);
  const s = (t + seed * 3.7) % every;
  if (s > 0.62) return 0;
  return s < 0.2 ? s / 0.2 : s < 0.3 ? 1 : 1 - (s - 0.3) / 0.32;
}

// No two alike: { tint, head } for the one with this seed: how its skin leans (warm or cold, pale or dark) and its head's
// own width, height and length. The same seed is always the same one.
export function oneOf(seed = 0) {
  const r = (n) => {
    const v = Math.sin((seed + 1) * 127.1 + n * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  if (!seed) return { tint: [1, 1, 1], head: [1, 1, 1] };
  const pale = 1 + 0.13 * r(1);
  const warm = 0.055 * r(2);
  return { tint: [pale * (1 + warm), pale, pale * (1 - warm)], head: [1 + 0.045 * r(3), 1 + 0.05 * r(4), 1 + 0.06 * r(5)] };
}

// ---- how they hold what they hold (rotations by bone; worked out so the hands land on it: tools/people/README.md) ------------

export const HOLDS = {
  // Levelled at its ribs, the left hand under the pump.
  shotgunAim: { chest: [0.08, -0.11, 0], spine: [0.03, 0, 0], shoulderR: [0.9, 0.17, 0.15], elbowR: [-2.11, 0, 0], wristR: [0.6, 0.24, -0.02], shoulderL: [-0.44, -0.14, -0.3], elbowL: [-0.83, 0, 0], wristL: [-0.18, 0.9, -0.28] },
  // In one hand, by the wrist of its stock.
  shotgunLow: { shoulderR: [0.28, 0, -0.1], elbowR: [-0.78, 0, 0], wristR: [0.36, -0.17, 0.13] },
  // Both hands, up in front of its face.
  pistolAim: { chest: [0, -0.45, 0], shoulderR: [-0.86, 1.0, 0.15], elbowR: [-1.36, 0, 0], wristR: [0.6, -0.71, -0.19], shoulderL: [-0.35, 0.2, -0.17], elbowL: [-1.58, 0, 0], wristL: [-0.02, -0.09, 0.23] },
  pistolLow: { shoulderR: [0.22, 0.09, -0.1], elbowR: [-0.62, 0, 0], wristR: [-0.11, -0.07, 0.11] },
  wrenchLow: { shoulderR: [0.05, 0, -0.1], elbowR: [-0.45, 0, 0], wristR: [0.1, 0, 0] },
  // Sat, the shotgun across its lap.
  shotgunSit: { chest: [-0.08, 0.45, 0], spine: [-0.12, 0, 0], shoulderR: [0.9, 0.14, -0.64], elbowR: [-1.97, 0, 0], wristR: [0.45, -0.1, 0.5], shoulderL: [-0.03, 0.07, -0.3], elbowL: [-1.26, 0, 0], wristL: [0.13, 0.9, -0.6] },
};

// The body in one outfit and one pose, as a plain still geometry (the one in the resin). pose: { bone: [x, y, z] }.
export function stillGrey(id, height, pose) {
  const body = greyBody(id, height);
  if (!body) return null;
  const bones = {};
  const list = Object.entries(body.joints).map(([name, j]) => {
    const b = (bones[name] = new THREE.Bone());
    b.position.copy(j.p);
    if (j.parent) {
      b.position.sub(body.joints[j.parent].p);
      bones[j.parent].add(b);
    }
    b.rotation.set(...(pose[name] ?? [0, 0, 0]));
    return b;
  });
  const mesh = new THREE.SkinnedMesh(body.geometry, new THREE.MeshBasicMaterial());
  mesh.add(list[0]);
  mesh.bind(new THREE.Skeleton(list, body.inverses.map((m) => m.clone())), new THREE.Matrix4());
  mesh.updateMatrixWorld(true);
  const p = body.geometry.attributes.position;
  const at = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (const i of new Set(body.geometry.index.array)) mesh.applyBoneTransform(i, v.fromBufferAttribute(p, i)).toArray(at, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('uv', body.geometry.attributes.uv);
  g.setAttribute('eyeAt', body.geometry.attributes.eyeAt);
  g.setIndex(body.geometry.index);
  g.computeVertexNormals();
  mesh.material.dispose();
  return { ...body, geometry: g };
}
