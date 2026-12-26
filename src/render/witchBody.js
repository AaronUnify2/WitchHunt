// The witch's body (Dec 26; Aaron: "go with all your picks and build the witch"; docs/WITCH_PLAN.md): one sculpted figure grown
// out of twisted wood (tools/people/witch.py), hollow at the ribs and the waist, bent by her own bones. render/WitchRenderer.js
// still decides how she stands, glides, plants, strikes and dies: this follows it, joint by joint, and adds what the old figure
// couldn't: fingers that open, a crown that spreads before she strikes, legs that only hang, strips that stream (witchStrips.js).
//
// She's still a shadow. The middle of her is as black as she always was; only her outline catches the light that's about (the
// sky, a fire, the torch), thinly, never brighter than `edge.cap`, and not from far off. Her eyes light her own face, a little.

import * as THREE from 'three';
import { buildPerson } from './people.js';
import { WitchStrips } from './witchStrips.js';

const HEIGHT = 1.7; // (as people.js has it: she's sculpted at her own size, so this keeps her there)
const WAIST = 1.15; // the waist joint's height, standing (WitchRenderer.js)

const EDGE_PARS = /* glsl */ `
uniform vec3 uShadow;
uniform vec4 uEdge; // how thin the line is; how much of the lamps and the sky; its brightest
uniform vec2 uEdgeFar; // metres: it starts to go; it's gone
uniform vec3 uEyeRed;
uniform vec3 uUnder;
uniform float uUnderAmt;
uniform float uUnderGround;
uniform float uUnderTop;
uniform vec4 uLampAt[2];
uniform vec4 uLampTo[2];
uniform vec3 uLampCloth;
varying vec3 vWorld;
varying vec2 vWood; // how open it is to the light; how much of her eyes' red falls on it
`;

// What the light does on her. A light behind her or beside her draws the line as well as one in front.
const EDGE = /* glsl */ `
vec3 toEye = normalize( vViewPosition );
float facing = abs( dot( normal, toEye ) );
float away = length( vViewPosition );
float thin = length( fwidth( normal ) ); // (what's finer than a dot of the picture stays black: lit, it'd sparkle)
float line = pow( 1.0 - facing, mix( uEdge.x, 1.6, smoothstep( 2.0, 11.0, away ) ) ) * ( 1.0 - smoothstep( 0.7, 1.5, thin ) ) * vWood.x * ( 1.0 - smoothstep( uEdgeFar.x, uEdgeFar.y, away ) );
vec3 on = reflectedLight.directDiffuse * uEdge.y * smoothstep( 0.4, 2.6, away ) + reflectedLight.indirectDiffuse * uEdge.z;
float most = max( on.r, max( on.g, on.b ) );
on *= uEdge.w / ( uEdge.w + most );
vec3 outgoingLight = uShadow + line * on + uEyeRed * vWood.y * ( 1.0 - 0.7 * smoothstep( 3.0, 12.0, away ) );
outgoingLight = mix( outgoingLight, uUnder * ( 0.25 + 0.75 * vWood.x ), uUnderAmt * ( 1.0 - smoothstep( 0.0, uUnderTop, vWorld.y - uUnderGround ) ) );
if ( uLampAt[0].w + uLampAt[1].w > 0.0 ) {
  vec3 lampN = inverseTransformDirection( normal, viewMatrix );
  float lit = 0.0;
  for ( int i = 0; i < 2; i ++ ) {
    vec3 L = uLampAt[i].xyz - vWorld;
    float d = max( length( L ), 0.5 );
    L /= d;
    float cone = uLampTo[i].w <= -1.0 ? 1.0 : smoothstep( uLampTo[i].w, mix( uLampTo[i].w, 1.0, 0.5 ), dot( -L, uLampTo[i].xyz ) );
    lit += uLampAt[i].w * cone * max( dot( lampN, L ), 0.0 ) * min( 1.0, 0.25 + d * 0.15 ) / ( 1.0 + d * d * 0.005 );
  }
  outgoingLight += uLampCloth * lit * ( 0.12 + 0.2 * vWood.x + 0.55 * line ); // (dark wood, even in a lamp: not bone)
}
`;

// Dec 26: hers alone. uniforms: WitchRenderer's (its under- and lamplight); shadow: her black (a Color, shared).
export function shadowWood(cfg, shadow, uniforms) {
  const e = cfg.edge;
  const m = new THREE.MeshLambertMaterial({ color: e.color, side: THREE.DoubleSide });
  const own = {
    uShadow: { value: shadow },
    uEdge: { value: new THREE.Vector4(e.thin, e.lamps, e.sky, e.cap) },
    uEdgeFar: { value: new THREE.Vector2(...e.far) },
    uEyeRed: { value: new THREE.Color(cfg.eyes).multiplyScalar(e.eyesOnFace) },
  };
  m.userData.uniforms = own;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec2 vWood;')
      .replace('#include <project_vertex>', `// Far off she's drawn a finger thicker: her neck and her twigs would be finer than a dot of the picture, and she'd come apart.\ntransformed += normalize( objectNormal ) * 0.013 * smoothstep( 6.0, 24.0, - ( modelViewMatrix * vec4( transformed, 1.0 ) ).z );\n#include <project_vertex>\nvWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvWood = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${EDGE_PARS}`)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('saturate( dot( geometryNormal, directLight.direction ) )', '( 0.5 + 0.5 * dot( geometryNormal, directLight.direction ) )'))
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', EDGE);
  };
  m.customProgramCacheKey = () => 'witch-shadow-wood';
  return m;
}

const ease = (x) => x * x * (3 - 2 * x);

export class WitchBody {
  // rig: the WitchRenderer whose joints she follows; rng: for her strips' shapes.
  constructor(rig, rng) {
    this.rig = rig;
    const cfg = rig.cfg;
    const src = buildPerson('witch', { height: HEIGHT });
    this.material = shadowWood(cfg, rig.material.color, { ...rig.underUniforms, uLampAt: rig.lampUniforms.uLampAt, uLampTo: rig.lampUniforms.uLampTo, uLampCloth: rig.lampUniforms.uLampCloth });
    this.group = new THREE.Group();
    const names = Object.keys(src.joints);
    this.bones = {};
    for (const n of names) {
      const { parent, p } = src.joints[n];
      const b = new THREE.Bone();
      b.name = n;
      b.rotation.order = 'YXZ';
      b.position.copy(p);
      if (parent) {
        b.position.sub(src.joints[parent].p);
        this.bones[parent].add(b);
      } else this.group.add(b);
      this.bones[n] = b;
    }
    this.rest = Object.fromEntries(names.map((n) => [n, this.bones[n].position.clone()]));
    this.mesh = new THREE.SkinnedMesh(src.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false; // (its box would be worked out from every vertex, each frame)
    this.group.add(this.mesh);
    this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(names.map((n) => this.bones[n]), src.inverses), new THREE.Matrix4());
    // Her eyes, set back under the brow.
    const e = cfg.eyeSize;
    const g = new THREE.SphereGeometry(1, 12, 8);
    this.eyes = new THREE.Group();
    const head = src.joints.head.p;
    this.eyeGeometry = g;
    for (const [x, y, z] of src.header.eyes) {
      const m = new THREE.Mesh(g, rig.eyeMaterial);
      m.scale.set(...e);
      m.position.set(x - head.x, y - head.y, z - head.z);
      m.rotation.set(0, Math.sign(x) * 0.35, Math.sign(x) * 0.32);
      this.eyes.add(m);
    }
    this.bones.head.add(this.eyes);
    // From far off they'd be less than a dot of the picture: they're drawn a little bigger the further she is.
    this.eyesFar = 0;
    const seen = new THREE.Vector3();
    this.eyes.children[0].onBeforeRender = (_r, _s, camera) => {
      this.eyesFar = seen.setFromMatrixPosition(this.eyes.matrixWorld).distanceTo(this.at.setFromMatrixPosition(camera.matrixWorld));
    };
    rig.root.add(this.group);
    this.strips = new WitchStrips(rig.root, this.bones, this.material, rng);
    this.crown = 0; // how far it's spread (-1 folded in .. 1 wide)
    this.hands = 0.4; // how open (0 shut .. 1 spread)
    this.q = new THREE.Quaternion();
    this.half = new THREE.Quaternion();
    this.wind = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.lastAt = null;
  }

  // What she's about to do, as her crown and her hands say it.
  mood(w) {
    const p = w.actionProgress;
    if (w.flinch > 0) return { crown: -1, hands: 0.1, fast: 16 };
    if (w.state === 'dead') return { crown: -0.8, hands: 1, fast: 6 };
    if (w.state === 'rising') return { crown: 0.8, hands: 1, fast: 6 };
    if (w.state === 'planting') return { crown: -0.35, hands: 0.55, fast: 4 };
    if (w.state === 'fleeing') return { crown: -0.7, hands: 0.35, fast: 5 };
    if (w.state === 'attacking') {
      if (w.action === 'hex') return p < 0.6 ? { crown: ease(Math.min(1, p * 2.4)), hands: 0.95, fast: 14 } : { crown: 0, hands: 1, fast: 9 };
      if (w.action === 'swipe') return w.struck ? { crown: -0.2, hands: 0.55, fast: 14 } : { crown: 1, hands: 1, fast: 9 };
      if (w.action === 'summon') return { crown: 1, hands: 1, fast: 6 };
      return { crown: 0, hands: 0.75, fast: 5 };
    }
    return { crown: 0, hands: 0.4, fast: 3 };
  }

  update(w, dt, wild) {
    const { rig, bones: b, rest } = this;
    const c = rig.cfg;
    const t = rig.time;
    const flee = rig.fleeing;
    // How far she's sunk down (0 standing .. 1).
    const sunk = Math.max(0, Math.min(1, 1 - rig.waist.position.y / WAIST));
    b.waist.position.copy(rig.waist.position);
    b.hips.position.copy(rig.waist.position);
    this.halve(rig.waist.quaternion);
    b.waist.quaternion.copy(this.half);
    b.chest.quaternion.copy(this.half);
    this.halve(rig.neck.quaternion);
    b.neck.quaternion.copy(this.half);
    b.head.quaternion.copy(this.half);
    const big = 1 + 0.9 * THREE.MathUtils.smoothstep(this.eyesFar, 3, 14);
    for (const m of this.eyes.children) m.scale.set(c.eyeSize[0] * big, c.eyeSize[1] * big, c.eyeSize[2]);
    // Her hips go a little with her back; her legs trail as the old cloak did.
    b.hips.rotation.set(rig.waist.rotation.x * 0.3, rig.waist.rotation.y * 0.4, 0);
    const trail = rig.skirt.rotation.x;
    const mood = this.mood(w);
    const k = Math.min(1, dt * mood.fast);
    this.crown += (mood.crown - this.crown) * k;
    this.hands += (mood.hands - this.hands) * k;
    [-1, 1].forEach((side, i) => {
      const s = side < 0 ? 'R' : 'L';
      const arm = rig.arms[i];
      b[`shoulder${s}`].quaternion.copy(arm.shoulder.quaternion);
      b[`elbow${s}`].quaternion.copy(arm.elbow.quaternion);
      b[`wrist${s}`].quaternion.copy(arm.wrist.quaternion);
      // Fingers: they never hold quite still.
      for (let f = 0; f < 5; f++) {
        const thumb = f === 4;
        const o = this.hands + Math.sin(t * (1.1 + f * 0.13) + f * 1.9 + i * 2) * 0.09 * (1 + (wild - 1) * 0.6);
        const spread = [1, 0.35, -0.4, -1, -0.8][f] * side * (o - 0.4) * 0.34;
        b[`f${f}a${s}`].rotation.set((0.42 - o * 0.95) * (thumb ? 0.6 : 1), 0, spread);
        b[`f${f}b${s}`].rotation.set(0.62 - o * 0.95, 0, 0);
      }
      // Legs: only ever hanging, one a little behind the other. Sunk down, they fold out under her.
      const lag = Math.sin(t * 0.9 + i * 2.1) * 0.05 + (i ? 0.1 : -0.02);
      const fold = ease(Math.min(1, sunk * 1.75));
      b[`hip${s}`].rotation.set(trail * 0.85 + lag * (1 - fold) - fold * 1.75 - 0.1 * (1 - flee), 0, side * (0.03 + fold * 0.75));
      b[`knee${s}`].rotation.set(0.2 + 0.25 * flee + (i ? 0.28 : 0.05) * flee + trail * 0.3 + fold * 1.95, 0, 0);
      b[`ankle${s}`].rotation.set(0.25 - fold * 1.3, 0, 0);
    });
    // The crown: each side leans out and the back leans back as it spreads.
    const open = this.crown * c.crown.spread + Math.sin(t * 0.8) * 0.012 * wild;
    for (let i = 0; i < 5; i++) {
      const n = b[`crown${i}`];
      n.position.copy(rest[`crown${i}`]);
      n.rotation.set(i === 2 ? -open * 1.1 : -open * 0.25, 0, -(i - 2) * open * 0.62);
    }
    // The strips feel the air she's moving through; posed on the spot, they're blown as if she were.
    const r = rig.root;
    r.updateWorldMatrix(true, false);
    const e = r.matrixWorld.elements;
    this.at.set(e[12], e[13], e[14]);
    const went = this.lastAt && dt > 0 ? Math.min(20, Math.hypot(this.at.x - this.lastAt.x, this.at.z - this.lastAt.z) / dt) : 0;
    this.lastAt = (this.lastAt ?? new THREE.Vector3()).copy(this.at);
    const should = Math.max(flee * c.strips.fleeSpeed, rig.motion * c.glide.fullSpeed * c.strips.drift);
    const l = Math.hypot(e[8], e[10]) || 1;
    const blow = Math.max(0, should - went) * c.strips.wind;
    this.wind.set((-e[8] / l) * blow, Math.min(1, flee) * 2.2, (-e[10] / l) * blow);
    this.strips.update(dt, wild, this.wind, e[13] - (r.position.y - w.y)); // (the ground: she floats this far over it)
  }

  // Half a turn, for a joint that shares it with the next.
  halve(q) {
    this.half.identity().slerp(q, 0.5);
  }

  dispose() {
    this.strips.dispose();
    this.group.removeFromParent();
    this.mesh.skeleton.dispose();
    this.eyeGeometry.dispose();
    this.material.dispose();
  }
}
