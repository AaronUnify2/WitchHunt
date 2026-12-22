// What the Pile's made of besides its people (Dec 22, to Aaron's concept art, docs/concept-art/pile-eyes.jpg):
//  - PileShade: the light on all of it: the green of its eyes from in front, and the lamp behind it along its edges.
//    Worked out in its own materials, so no light's added to the scene (a new one recompiles every shader).
//  - PileHeap: the sculpted heap and its wound (tools/people/pileheap.py), breathing, its hollows lit green.
//  - PileEyes: round, glowing, a slit in each; meat for lids; all in one draw call, and their glow in the fog in another.
//  - PileTendrils: smooth tubes bent in the shader, thick at the root, an ivory spear at the tip. One draw call.

import * as THREE from 'three';
import { buildPerson } from './people.js';
import { softTorch } from './torchSoft.js';

export class PileShade {
  constructor(look) {
    this.uniforms = {
      uEyesAt: { value: new THREE.Vector3() }, // in the world: just in front of its eyes
      uEyesColor: { value: new THREE.Color(look.glow) },
      uEyesLight: { value: 0 },
      uLampAt: { value: new THREE.Vector3() },
      uLampColor: { value: new THREE.Color(look.lamp ?? 0xffffff) },
      uLampLight: { value: 0 },
      uFlash: { value: 0 },
      uFill: { value: 0 },
    };
  }

  // wet: how much it shines, 0..1; fill: how much of the grey light all round it takes (it's to be seen without a torch).
  apply(s, wet, fill) {
    Object.assign(s.uniforms, this.uniforms);
    softTorch(s, { knee: 0.25, top: 0.7, spread: 1.8 });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uEyesAt, uEyesColor, uLampAt, uLampColor;\nuniform float uEyesLight, uLampLight, uFlash, uFill;')
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(vViewPosition);
          outgoingLight += diffuseColor.rgb * vec3(0.82, 0.93, 1.0) * uFill * ${fill.toFixed(2)} * (0.3 + 0.7 * max(0.0, dot(normal, V)));
          vec3 toE = (viewMatrix * vec4(uEyesAt, 1.0)).xyz + vViewPosition;
          float dE = length(toE);
          toE /= dE;
          float fall = uEyesLight / (1.0 + dE * dE * 0.55);
          float shine = pow(max(0.0, dot(reflect(-toE, normal), V)), 18.0) * ${(wet * 1.6).toFixed(3)};
          outgoingLight += uEyesColor * fall * (diffuseColor.rgb * (0.35 + 1.5 * max(0.0, dot(normal, toE))) + shine);
          vec3 toL = normalize((viewMatrix * vec4(uLampAt, 1.0)).xyz + vViewPosition);
          float edge = pow(1.0 - max(0.0, dot(normal, V)), 2.2) * smoothstep(-0.25, 0.7, dot(normal, toL));
          float gleam = pow(max(0.0, dot(reflect(-toL, normal), V)), 14.0) * ${wet.toFixed(3)};
          outgoingLight += uLampColor * uLampLight * (edge * (0.07 + diffuseColor.rgb * 1.9) + gleam);
          outgoingLight += diffuseColor.rgb * uFlash;
        }
        #include <opaque_fragment>`);
  }
}

// ---- the heap ----------------------------------------------------------------------------------------------------------

export class PileHeap {
  constructor(group, look, shade) {
    const body = buildPerson('pileheap');
    this.seats = body?.header.seats ?? null; // [pose, x, y, z, the way out from its middle], in the order they fill
    this.uniforms = { uTime: { value: 0 }, uBeat: { value: 0 }, uGlow: { value: 0 }, uBare: { value: 0 }, uRed: { value: new THREE.Color(0, 0, 0) }, uMeat: { value: new THREE.Color(look.flesh[1]) } };
    let geometry = body?.geometry;
    if (geometry) {
      // 1 on the wound's meat, which shines and glows; 0 on the heap.
      const n = geometry.attributes.position.count;
      const meat = new Uint8Array(n);
      const [from, count] = body.header.parts.meat;
      for (let i = from; i < from + count; i++) meat[geometry.index.array[i]] = 255;
      geometry = geometry.clone();
      geometry.setAttribute('aMeat', new THREE.BufferAttribute(meat, 1, true));
    } else {
      geometry = new THREE.IcosahedronGeometry(2, 3).translate(0, 2, 0); // (without the files: a plain lump of the right size)
      geometry.setAttribute('aMeat', new THREE.BufferAttribute(new Uint8Array(geometry.attributes.position.count).fill(255), 1, true));
    }
    this.material = new THREE.MeshPhongMaterial({ map: body?.map ?? null, color: body ? 0xffffff : look.flesh[1], shininess: 45, specular: 0x1c1414 });
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aMeat;\nvarying float vMeat;\nvarying vec3 vOwn;\nuniform float uTime, uBeat;')
        // It breathes, slowly; its wound swells with its heartbeat.
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vMeat = aMeat;
          vOwn = position;
          float swell = sin(uTime * 1.7 + position.y * 1.9 + position.x * 1.3) * 0.03 + sin(uTime * 2.9 + position.x * 4.1 - position.y * 3.3) * 0.012 * (1.0 + aMeat);
          transformed += normal * (swell + aMeat * uBeat * 0.05);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vMeat;\nvarying vec3 vOwn;\nuniform float uGlow, uBare, uTime;\nuniform vec3 uRed, uMeat;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          // As its people go, the meat shows between what's left of them.
          float rag = 0.5 + 0.25 * sin(vOwn.x * 5.3 + 2.0 * sin(vOwn.y * 3.1)) + 0.25 * sin(vOwn.z * 4.7 + 2.0 * sin(vOwn.x * 2.3 + vOwn.y * 4.9));
          float bared = (1.0 - vMeat) * smoothstep(rag - 0.12, rag + 0.12, uBare * 1.1);
          float grey = dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, uMeat * (0.4 + grey * 9.0), bared);
          float hollow = vMeat * smoothstep(0.02, 0.16, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
          float isMeat = max(vMeat, bared);
          diffuseColor.rgb *= mix(1.0, 0.6, vMeat * (1.0 - hollow));`)
        // Wet and stringy, finer than it's sculpted.
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 w = vOwn * 23.0 + 2.5 * sin(vOwn.yzx * 9.0);
          normal = normalize(normal + (0.06 + 0.3 * isMeat) / (1.0 + 0.09 * length(vViewPosition)) * vec3(sin(w.x + w.y * 0.6), sin(w.y * 0.9 + w.z), sin(w.z + w.x * 0.7)) * (0.6 + 0.4 * sin(vOwn.y * 41.0 + w.x)));`)
        .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength = 0.12 + 0.88 * isMeat;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * hollow * uGlow + uRed * (0.35 + 0.65 * isMeat) * (0.2 + grey);');
      shade.apply(s, 0.3, 2.4);
    };
    this.material.customProgramCacheKey = () => 'pile-heap';
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ---- its eyes ----------------------------------------------------------------------------------------------------------

export class PileEyes {
  constructor(group, look, count, shade) {
    const ball = new THREE.SphereGeometry(1, 20, 14);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = ball.index;
    for (const [k, a] of Object.entries(ball.attributes)) geometry.setAttribute(k, a);
    // [how open 0..1, how bright 0..1, 1 = the red one, its own wobble]
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aEye', this.state);
    const c = (h) => ({ value: new THREE.Color(h) });
    const uniforms = { uIris: c(look.iris), uCore: c(look.irisCore), uRim: c(look.irisRim), uHeart: c(look.heartBright), uHeartCore: c(look.heartCore), uHeartRim: c(look.heartDim), uPupil: c(look.pupil), uLid: c(look.lid) };
    const material = new THREE.MeshPhongMaterial({ shininess: 80, specular: 0x1c1c1c });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aEye;\nvarying vec4 vEye;\nvarying vec3 vBall;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = aEye;\nvBall = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vEye;\nvarying vec3 vBall;\nuniform vec3 uIris, uCore, uRim, uHeart, uHeartCore, uHeartRim, uPupil, uLid;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 b = normalize(vBall);
          float r = length(b.xy);
          // The ball: bright in the middle, deepening to its rim, faint threads running in; a short upright slit.
          float thread = sin(atan(b.y, b.x) * 19.0 + 3.0 * sin(r * 9.0 + vEye.w)) * 0.5 + 0.5;
          vec3 iris = mix(mix(uCore, uIris, smoothstep(0.1, 0.62, r)), uRim, smoothstep(0.62, 0.98, r) + 0.18 * thread * smoothstep(0.35, 0.8, r));
          vec3 red = mix(mix(uHeartCore, uHeart, smoothstep(0.05, 0.5, r)), uHeartRim, smoothstep(0.55, 0.98, r) + 0.25 * thread * smoothstep(0.3, 0.8, r));
          vec3 ball = mix(iris, red, vEye.z) * mix(0.22, 0.72, vEye.y) * mix(0.62, 1.0, smoothstep(3.0, 12.0, length(vViewPosition))); // (close to, they'd burn out)
          float slit = length(vec2(b.x / mix(0.17, 0.2, vEye.z), b.y / mix(0.52, 0.66, vEye.z)));
          ball = mix(uPupil, ball, smoothstep(0.86, 1.06, slit));
          if (b.z < 0.0) ball = uRim * 0.2;
          // Its lids: they part from the middle, their edge wet.
          float edge = vEye.x * 1.12 * sqrt(max(0.0, 1.0 - b.x * b.x * 0.75));
          float shut = b.z < -0.2 ? 0.0 : smoothstep(edge - 0.02, edge + 0.03, abs(b.y + b.x * 0.12));
          float lid = b.y + b.x * 0.12;
          float ridge = 0.85 + 0.2 * sin(b.x * 13.0 + 2.0 * sin(lid * 5.0)) * smoothstep(0.75, 0.1, abs(lid));
          ridge *= 0.12 + 0.88 * smoothstep(0.02, 0.2, abs(lid - 0.05 * sin(b.x * 5.0))); // (shut: the dark line where they meet, puckered)
          diffuseColor.rgb = mix(ball * 0.1, uLid * ridge, shut);
          totalEmissiveRadiance = ball * (1.0 - shut);
          specularStrength = mix(0.4, 0.5 * ridge, shut);`);
      shade.apply(s, 0.35, 2.5);
    };
    material.customProgramCacheKey = () => 'pile-eyes';
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    // The glow of each in the air: a soft disc facing him, over what's behind it, unlit.
    const halo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(2, 2);
    halo.index = quad.index;
    for (const [k, a] of Object.entries(quad.attributes)) halo.setAttribute(k, a);
    halo.setAttribute('aEye', this.state);
    const glow = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    glow.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEye;\nvarying vec4 vEye;\nvarying vec2 vAt;\nvarying float vNear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = aEye;\nvAt = position.xy;\ntransformed = vec3(position.xy * 2.6, 1.15);\nvNear = smoothstep(3.0, 13.0, length((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz));');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vEye;\nvarying vec2 vAt;\nvarying float vNear;\nuniform vec3 uIris, uHeart;')
        .replace('#include <map_fragment>', 'float d = max(0.0, 1.0 - length(vAt));\ndiffuseColor.rgb = mix(uIris, uHeart, vEye.z) * d * d * d * vEye.x * vEye.y * mix(0.06, 0.3, vNear);');
    };
    glow.customProgramCacheKey = () => 'pile-eye-glow';
    this.halo = new THREE.InstancedMesh(halo, glow, count);
    this.halo.instanceMatrix = this.mesh.instanceMatrix;
    this.halo.renderOrder = 2;
    for (const m of [this.mesh, this.halo]) {
      m.frustumCulled = false;
      m.count = count;
      group.add(m);
    }
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = new THREE.Matrix4();
    this.t = new THREE.Matrix4();
    this.up = new THREE.Vector3(0, 1, 0);
    this.v = new THREE.Vector3();
  }

  // Eye i at `at`, `size` metres across its middle to its rim, looking at `to`; tilt: its slit off upright (radians).
  set(i, at, size, to, open, bright, heart, tilt = 0) {
    this.m.lookAt(this.v.set(to.x, to.y, to.z), at, this.up).multiply(this.t.makeRotationZ(tilt)); // (+z at him)
    this.m.scale(this.v.setScalar(size)).setPosition(at.x, at.y, at.z);
    this.mesh.setMatrixAt(i, this.m);
    this.state.setXYZW(i, open, bright, heart ? 1 : 0, i * 2.4);
  }

  show(on) {
    this.mesh.visible = this.halo.visible = on;
    if (!on) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.state.needsUpdate = true;
  }
}

// ---- its tendrils --------------------------------------------------------------------------------------------------------

const RINGS = 26;
const SIDES = 7;
export const MAX_TENDRILS = 24;

export class PileTendrils {
  constructor(group, look, shade) {
    // A tube, as (how far round, how far along): the shader puts it on its curve.
    const at = [];
    const index = [];
    for (let k = 0; k <= RINGS; k++) for (let i = 0; i <= SIDES; i++) at.push(i / SIDES, k <= 20 ? (k / 20) * 0.9 : 0.9 + ((k - 20) / (RINGS - 20)) * 0.1, 0);
    for (let k = 0; k < RINGS; k++) for (let i = 0; i < SIDES; i++) {
      const a = k * (SIDES + 1) + i;
      index.push(a, a + SIDES + 1, a + 1, a + 1, a + SIDES + 1, a + SIDES + 2);
    }
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(at.length).fill(1), 3));
    const own = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX_TENDRILS * n), n).setUsage(THREE.DynamicDrawUsage);
    this.p = [0, 1, 2, 3].map(() => own(3));
    this.p.forEach((a, i) => geometry.setAttribute(`aP${i}`, a));
    this.w = own(4); // [its width at the root, where it is in its writhing, how much it writhes, 1 = a spear at its tip]
    geometry.setAttribute('aW', this.w);
    geometry.instanceCount = 0;
    this.geometry = geometry;
    const c = (h) => ({ value: new THREE.Color(h) });
    const uniforms = { uSinew: c(look.sinew), uSinewLight: c(look.sinewLight), uBone: c(look.bone) };
    const material = new THREE.MeshPhongMaterial({ shininess: 45, specular: 0x241f1a });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      bent(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTube;\nvarying float vSpear;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = tubeAt;\nvTube = vec2(position.x, position.y);\nvSpear = aW.w;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTube;\nvarying float vSpear;\nuniform vec3 uSinew, uSinewLight, uBone;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float turn = vTube.x * 6.2832;
          float gnarl = 0.5 + 0.5 * sin(turn * 2.0 + vTube.y * 46.0 + 1.5 * sin(vTube.y * 23.0));
          float ring = 0.5 + 0.5 * sin(vTube.y * 150.0 + 2.0 * sin(turn));
          vec3 sinew = mix(uSinew, uSinewLight, 0.4 * gnarl * gnarl + 0.12 * ring + 0.12);
          float bone = vSpear * smoothstep(0.893, 0.905, vTube.y);
          diffuseColor.rgb = mix(sinew, uBone * (0.72 + 0.28 * smoothstep(0.9, 0.99, vTube.y) - 0.12 * ring), bone);`);
      shade.apply(s, 0.22, 1.2);
    };
    material.customProgramCacheKey = () => 'pile-tendril';
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.mesh.customDepthMaterial.onBeforeCompile = (s) => {
      bent(s);
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = tubeAt;');
    };
    this.mesh.customDepthMaterial.customProgramCacheKey = () => 'pile-tendril-depth';
    group.add(this.mesh);
  }

  begin() {
    this.geometry.instanceCount = 0;
  }

  // From a to d, leaving a toward b and coming into d from c. ({ x, y, z } each.)
  add(a, b, c, d, width, phase, wig = 1, spear = true) {
    const i = this.geometry.instanceCount;
    if (i >= MAX_TENDRILS) return;
    this.geometry.instanceCount++;
    this.p[0].setXYZ(i, a.x, a.y, a.z);
    this.p[1].setXYZ(i, b.x, b.y, b.z);
    this.p[2].setXYZ(i, c.x, c.y, c.z);
    this.p[3].setXYZ(i, d.x, d.y, d.z);
    this.w.setXYZW(i, width, phase, wig, spear ? 1 : 0);
  }

  // From a to b, arching up in the middle (arch, times its length).
  arc(a, b, width, arch, phase, spear = true, wig = 1) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const up = Math.hypot(dx, dy, dz) * arch * 0.33;
    this.add(a, { x: a.x + dx * 0.33, y: a.y + dy * 0.33 + up, z: a.z + dz * 0.33 }, { x: a.x + dx * 0.67, y: a.y + dy * 0.67 + up, z: a.z + dz * 0.67 }, b, width, phase, wig, spear);
  }

  end() {
    this.mesh.visible = this.geometry.instanceCount > 0;
    for (const a of [...this.p, this.w]) a.needsUpdate = true;
  }
}

// The tube's vertex on its curve: `tubeAt`, and its normal.
function bent(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 aP0, aP1, aP2, aP3;
      attribute vec4 aW;
      vec3 tubeAt, tubeOut;
      vec3 along(float t) {
        float u = 1.0 - t;
        vec3 p = u * u * u * aP0 + 3.0 * u * u * t * aP1 + 3.0 * u * t * t * aP2 + t * t * t * aP3;
        vec3 way = aP3 - aP0;
        vec3 side = normalize(vec3(-way.z, 0.0, way.x) + vec3(1e-4, 0.0, 0.0));
        float len = length(way), loose = sin(min(t / 0.9, 1.0) * 3.1416) * len * 0.06 * aW.z;
        return p + side * sin(t * 8.5 - aW.y) * loose + vec3(0.0, cos(t * 7.0 - aW.y * 0.8) * loose * 0.7, 0.0);
      }
      void bendTube() {
        float t = position.y, e = 0.006;
        // (its spear's straight)
        vec3 p = along(t), T = normalize(along(min(t, 0.9) + e) - along(min(t, 0.9) - e));
        if (aW.w > 0.5 && t > 0.9) p = along(0.9) + T * (t - 0.9) * (4.2 + aW.x * 16.0);
        vec3 way = aP3 - aP0;
        vec3 N = normalize(cross(T, normalize(vec3(-way.z, 0.0, way.x) + vec3(1e-4, 0.0, 0.0)))); // (it bends up and out: never along this)
        vec3 B = cross(N, T);
        float a = position.x * 6.2832;
        // Swelling where it leaves the heap, tapering, a knot here and there; then the spear: a collar, and to a point.
        float r = aW.x * (1.0 + 0.9 * exp(-t * 11.0)) * mix(1.0, 0.36, smoothstep(0.0, 0.9, t)) * (1.0 + 0.07 * sin(t * 31.0 + aW.y * 0.1) + 0.08 * sin(a * 2.0 + t * 24.0));
        if (t > 0.9) r = aW.w > 0.5 ? (aW.x * 0.3 + 0.045) * (t < 0.93 ? mix(0.75, 1.0, (t - 0.9) / 0.03) : (1.0 - t) / 0.07) : r * (1.0 - t) * 10.0;
        tubeOut = N * cos(a) + B * sin(a);
        tubeAt = p + tubeOut * r;
      }`)
    .replace('void main() {', 'void main() {\nbendTube();')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = tubeOut;');
}
