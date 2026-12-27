// The family's figures (Session 13, #148): Ellen, Wyatt and Junie, built
// with the figure kit (render/familyLooks.js). One skinned mesh and one draw
// call each, in config.story.family's order, so FamilyTalk can have them talk and
// float its markers over their heads as before.
//
// Posed procedurally, blending into each new pose:
//  - stand: breathing, shifting their weight, each in their own way (Ellen
//    with her arms folded, Wyatt with his hands in his pockets, Junie
//    hugging her rabbit); their heads turn to look at you when you're near;
//  - walk, kneel, down: for cutscenes (setPose); sit: a passenger (Session 33: Junie on the quad);
//    desk, chair (Dec 18, the opening): at the radio in the desk chair, turned round in it; bunk, propped (Dec 22):
//    asleep in their bunks, up on an elbow.
// Lit like the world; through the heat scope they glow (setThermal).

import * as THREE from 'three';
import { buildFigure, buildBones } from './figureKit.js';
import { familySpec } from './familyLooks.js';
import { buildPerson } from './people.js';
import { softTorch } from './torchSoft.js';
import { faceShader } from './faceShader.js';

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const grip = { knot: new THREE.Vector3(), way: new THREE.Vector3(), from: new THREE.Vector3(), hand: new THREE.Vector3(), to: new THREE.Vector3(), turn: new THREE.Quaternion(), up: new THREE.Quaternion() };
const GRIPS = { haul: 'LR', perch: 'L', swing: 'L', dangle: 'L' }; // Dec 23 (the Hanged): the hands on the rope, as posed (the knot's side)

// Each person's body is built once and shared (the station, the viewer,
// cutscenes): { geometry, joints } by id. Kept for the page's life.
// Dec 22: whoever's been made ahead of time (render/people.js) wears that body instead.
const BUILT = new Map();
function bodyOf(id, person) {
  const made = buildPerson(id, person);
  if (made) return made;
  if (!BUILT.has(id)) BUILT.set(id, buildFigure(familySpec(id, person)));
  return BUILT.get(id);
}

// Dec 22: a camera's lamp on them in a scene (the material's emissive) was one flat grey, and at night they were grey
// cut-outs. It lights them as a lamp by the camera would: in their own colours (lamp.own), with a little grey on
// everything (lamp.grey) so a dark coat still shows, and less where they turn away from it (lamp.edge).
// Dec 22: and their eyelids (lids: render/people.js, or null): drawn shut over the painted eyes as far as shut.value says
// (0 open, 1 closed), skin with the lashes along its edge: they blink, and they sleep with their eyes closed.
// Dec 23: and their mouth (mouth: render/people.js, or null): the jaw drops as far as open.value says (0 shut, 1 as wide
// as they talk: drop, metres), and it's dark between the lips.
// Dec 23 (the Hanged, docs/HANGED_PLAN.md): hung (config people.<id>.hung, or null): a point of the witch's green in each
// eye as far as lit.value says (0..1), and the torch held soft on their pale skin. Dec 27: soft: everyone else's (family.soft).
function lampLit(material, lamp, lids = null, mouth = null, drop = 0, hung = null, soft = undefined) {
  const own = { value: 1 };
  const shut = { value: 0 };
  const open = { value: 0 };
  const lit = { value: hung && lids ? 1 : 0 };
  if (lids || hung) material.customProgramCacheKey = () => ['people', lids && 'lids', mouth && 'mouth', hung && 'hung'].filter(Boolean).join();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOwn = own;
    faceShader(shader, { lids, mouth, drop, shut, open });
    softTorch(shader, hung?.torch ?? soft);
    if (hung && lids) {
      shader.uniforms.uLit = lit;
      shader.uniforms.uLitTone = { value: new THREE.Color(hung.glow).multiplyScalar(hung.bright) };
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uLit;\nuniform vec3 uLitTone;\nvoid main() {').replace(
        '#include <lights_fragment_begin>',
        `if (uLit > 0.0 && vSculpt.z > 0.03) {
          vec4 eye = vSculpt.x < 0.0 ? uEyeAt[0] : uEyeAt[1];
          vec2 lid = vSculpt.x < 0.0 ? uEyeLids[0] : uEyeLids[1];
          float r = length(vSculpt.xy - eye.xy - vec2(0.0, (lid.x - lid.y) * 0.5)) / eye.z;
          totalEmissiveRadiance += uLitTone * uLit * (1.0 - uShut) * (exp(-r * r * 18.0) + 0.02 * exp(-r * r * 0.8));
        }
        #include <lights_fragment_begin>`,
      );
    }
    shader.uniforms.uLamp = { value: new THREE.Vector3(lamp.grey, lamp.own, lamp.edge) };
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uOwn;\nuniform vec3 uLamp;\nvoid main() {').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec3 lampOwn = (uLamp.x + uLamp.y * diffuseColor.rgb / max(diffuse, vec3(0.001))) * mix(uLamp.z, 1.0, clamp(normal.z, 0.0, 1.0));
      totalEmissiveRadiance *= mix(vec3(1.0), lampOwn, uOwn);`,
    );
  };
  return { own, shut, open, lit };
}

// Dec 26 (the newsreaders): lit by a studio's lamps, not the night the studio's set stands in: a soft light all round (low) and
// lamps beside the camera ([across, up, toward it], and how much of each colour).
function studioLit(material, { low, lamps }) {
  const before = material.onBeforeCompile;
  const f = (v) => v.map((x) => x.toFixed(3)).join(', ');
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 studio = vec3( ${f(low)} );
      ${lamps.map(({ at, tone }) => `studio += vec3( ${f(tone)} ) * max( 0.0, dot( normal, normalize( vec3( ${f(at)} ) ) ) );`).join('\n      ')}
      outgoingLight = diffuseColor.rgb / max( diffuse, vec3( 0.001 ) ) * studio;
      #include <opaque_fragment>`,
    );
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key} studio ${f(low)}`;
}

// Junie's rabbit, held to her chest: one arm under him, the other hand on his back (Nov 26), so he shows. Dec 22: worked
// out for the new Junie, and the same wherever she's holding him.
function holdRabbit(set) {
  set('shoulderR', 0.03, 0.55, -0.16);
  set('elbowR', -1.29, -0.54, 0.24);
  set('wristR', 0.35, -0.21, 0.83); // under its bottom
  set('shoulderL', -0.02, -0.61, 0.19);
  set('elbowL', -1.71, 0.19, -0.09);
  set('wristL', 0.07, 0.09, -0.64); // on its back
}

// A pose the other way about: left for right.
function mirrored(pose, names) {
  names.forEach((name, j) => {
    const at = j * 3;
    if (name.endsWith('R')) return;
    const other = name.endsWith('L') ? names.indexOf(`${name.slice(0, -1)}R`) * 3 : at;
    const [x, y, z] = [pose[at], pose[at + 1], pose[at + 2]];
    pose[at] = pose[other];
    pose[at + 1] = -pose[other + 1];
    pose[at + 2] = -pose[other + 2];
    if (other === at) return;
    pose[other] = x;
    pose[other + 1] = -y;
    pose[other + 2] = -z;
  });
}

export class FamilyRenderer {
  // cfg: config.family; ids: who, in order (config.story.family).
  constructor(cfg, ids) {
    this.cfg = cfg;
    this.ids = ids;
  }

  // parent: what they're added to; spots: [{ x, z }] where each stands;
  // floorY: the floor; facing: radians (each faces this way).
  init(parent, spots, floorY, facing) {
    this.time = 0;
    this.people = this.ids.map((id, i) => this.makeOne(id, i));
    this.meshes = this.people.map((p) => p.mesh);
    this.people.forEach((p, i) => {
      const s = spots[i] ?? spots[0];
      p.mesh.position.set(s.x, floorY, s.z);
      p.facing = typeof facing === 'function' ? facing(s) : facing;
      p.mesh.rotation.y = p.facing;
      parent.add(p.mesh);
    });
  }

  makeOne(id, i) {
    const person = this.cfg.people[id];
    const { geometry, joints, inverses, map, lids, mouth, header } = bodyOf(id, person);
    const { root, bones, list } = buildBones(joints);
    const material = map ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshLambertMaterial({ vertexColors: true });
    material.color.setScalar(this.cfg.albedo);
    if (person.hung && map) material.color.multiplyScalar(this.cfg.hung.light);
    const { own, shut, open, lit } = lampLit(material, this.cfg.lamp, lids, mouth, this.cfg.talk?.drop, person.hung ? this.cfg.hung : null, this.cfg.soft);
    if (person.studio && map) studioLit(material, person.studio);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = id;
    mesh.add(root);
    if (inverses) mesh.bind(new THREE.Skeleton(list, inverses.map((m) => m.clone())), new THREE.Matrix4());
    else mesh.bind(new THREE.Skeleton(list));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // posed every frame; three of them
    const names = list.map((b) => b.name);
    // Dec 23 (the Hanged): no two hang alike: each its own time, and the head falls away from the ear the knot's under.
    const eyes = person.hung ? { shut: 0, lit: 1 } : null;
    const knot = header?.knot ?? null; // where the rope's tied on: x, y, z (kit metres), the neck's share, the head's
    return { id, idle: person.idle, mesh, material, own, shut, open, lit, talking: false, talk: 0, bones, list, root, names, pose: 'stand', poseTime: 0, cur: null, target: new Float32Array(names.length * 3 + 2), seed: person.hung ? id.charCodeAt(id.length - 1) * 1.7 : i * 2.3, eyes, knot, mirror: Boolean(knot && knot[0] < 0), headYaw: 0, headPitch: 0 };
  }

  // A pose for one of them (cutscenes, the viewer): 'stand', 'walk',
  // 'kneel' or 'down'; 'aim' (Wyatt on the tower, his rifle up).
  // Nov 24: rate (per second): how fast they go into it (the dead rise slowly), else config's poseRate.
  setPose(i, pose, rate = null) {
    const p = this.people[i];
    if (!p) return;
    p.rate = rate;
    if (p.pose === pose) return;
    p.pose = pose;
    p.poseTime = 0;
  }

  // Dec 23 (Aaron: they "kind of bounce up and down" as they talk): someone talking, or done (see speak).
  setTalking(i, on) {
    const p = this.people[i];
    if (p) p.talking = Boolean(on);
  }

  // Dec 26 (the newsreaders): their mouth open this far (0..1), on the words of a recording; null: by itself, as above.
  setMouth(i, open) {
    const p = this.people[i];
    if (p) p.said = open;
  }

  // lookAt: a point their heads turn to when it's near (the camera), or null.
  update(dt, lookAt = null) {
    this.time += dt;
    for (const p of this.people) {
      p.poseTime += dt;
      const t = p.target;
      t.fill(0);
      this.targetPose(p, t);
      if (p.mirror) mirrored(t, p.names);
      this.speak(p, t, dt);
      if (p.eyes) this.stare(p, dt);
      else p.shut.value = this.lids(p);
      this.lookToward(p, lookAt, dt, t);
      if (!p.cur) p.cur = Float32Array.from(t);
      const k = Math.min(1, dt * (p.rate ?? this.cfg.poseRate));
      for (let j = 0; j < t.length; j++) p.cur[j] += (t[j] - p.cur[j]) * k;
      p.list.forEach((b, j) => b.rotation.set(p.cur[j * 3], p.cur[j * 3 + 1], p.cur[j * 3 + 2]));
      const n = p.list.length * 3;
      p.root.position.y = p.cur[n];
      p.root.position.z = p.cur[n + 1];
      if (p.knot && GRIPS[p.pose]) this.holdRope(p);
    }
  }

  // Talking: small nods and tilts of the head on the words, a fuller breath, the mouth; and, stood there, each in their
  // own way: Ellen (arms folded) leans in and her shoulders go; Wyatt's hand comes up off his side; Junie rocks from foot
  // to foot, holding on to her rabbit. Eased in and out (talk.ease), their feet where they are.
  speak(p, pose, dt) {
    const c = this.cfg.talk;
    if (!c) return;
    if (p.said != null) return void (p.open.value = p.said);
    p.talk += ((p.talking ? 1 : 0) - p.talk) * Math.min(1, dt * c.ease);
    if (p.talk < 0.004) return void (p.open.value = 0);
    const t = this.time + p.seed * 3;
    const wave = (a, b, at = 0) => Math.sin(t * a + at) * 0.6 + Math.sin(t * b + at * 1.7 + 1.1) * 0.4; // -1..1
    const beat = Math.max(0, wave(2.3, 3.9)); // the words they lean on
    const add = (bone, x = 0, y = 0, z = 0) => {
      const j = p.names.indexOf(bone) * 3;
      pose[j] += x * p.talk;
      pose[j + 1] += y * p.talk;
      pose[j + 2] += z * p.talk;
    };
    const phrase = Math.min(1, Math.max(0, wave(1.7, 2.9, 2) + 0.75) * 1.6); // (a breath between them)
    p.open.value = p.talking ? p.talk * phrase * (0.2 + 0.8 * Math.max(0, wave(13, 21))) : 0;
    if (p.pose === 'aim' || p.pose === 'anchor') return;
    add('head', beat * c.nod * 1.4 + wave(5.1, 7.3) * c.nod * 0.3, wave(0.9, 1.7, 1) * c.turn, wave(0.7, 1.9, 3) * c.tilt);
    add('neck', beat * c.nod * 0.6);
    add('chest', -Math.max(0, wave(1.7, 2.9, 2)) * c.breath);
    if (p.pose !== 'stand') return;
    if (p.idle === 'folded') {
      add('spine', c.lean);
      add('shoulderL', -beat * c.hands * 0.25);
      add('shoulderR', -beat * c.hands * 0.25);
      add('chest', 0, wave(0.8, 1.3) * c.turn * 0.6);
    } else if (p.idle === 'hug') {
      const rock = Math.sin(t * 1.5) * c.tilt;
      add('hips', 0, 0, rock);
      add('hipL', 0, 0, -rock);
      add('hipR', 0, 0, -rock);
      add('spine', 0, 0, -rock * 0.6);
      add('head', -c.lean);
    } else {
      const up = Math.max(0, wave(1.1, 1.9, 4) + 0.25);
      add('shoulderR', -up * c.hands * 0.7, 0, -up * c.hands * 0.3);
      add('elbowR', -up * c.hands * 3 - beat * c.hands * 0.8);
      add('wristR', beat * c.hands * 0.8);
      add('chest', 0, wave(0.8, 1.3) * c.turn * 0.6);
    }
  }

  // Dec 23 (the Hanged): their eyes shut so far (0..1), and her green in them (0..1); eased, or at once (now). They don't blink.
  setEyes(i, shut, lit, now = false) {
    const p = this.people[i];
    if (!p?.eyes) return;
    p.eyes.shut = shut;
    p.eyes.lit = lit;
    if (now) this.stare(p, 10);
  }

  stare(p, dt) {
    const k = Math.min(1, dt * 9);
    p.shut.value += (p.eyes.shut - p.shut.value) * k;
    p.lit.value += (p.eyes.lit - p.lit.value) * k;
  }

  // Where the rope's tied on round one's neck, in the world, as it's posed now (null: no rope sculpted on this one).
  knotOf(i, out) {
    const p = this.people[i];
    if (!p?.knot) return null;
    const k = this.heightOf(p);
    const [x, y, z, neck, head] = p.knot;
    p.mesh.updateWorldMatrix(true, true);
    out.set(0, 0, 0);
    for (const [name, w] of [['neck', neck], ['head', head], ['chest', 1 - neck - head]]) {
      const j = p.names.indexOf(name);
      out.addScaledVector(tmp2.set(x * k, y * k, z * k).applyMatrix4(p.mesh.skeleton.boneInverses[j]).applyMatrix4(p.list[j].matrixWorld), w);
    }
    return out;
  }

  // Its hands on its rope: each arm that's up turned at the shoulder till the hand's on the line from the knot at its neck
  // to where the rope's tied (p.ropeTo, a world point; else straight up).
  holdRope(p) {
    const g = grip;
    this.knotOf(this.people.indexOf(p), g.knot);
    if (p.ropeTo) g.way.copy(p.ropeTo).sub(g.knot).normalize();
    else g.way.set(0, 1, 0);
    const ease = Math.min(1, p.poseTime / 0.25);
    for (const side of GRIPS[p.pose]) {
      const s = p.mirror ? (side === 'L' ? 'R' : 'L') : side;
      const arm = p.bones[`shoulder${s}`];
      arm.getWorldPosition(g.from);
      p.bones[`wrist${s}`].localToWorld(g.hand.set(0, -0.09 * this.heightOf(p), 0)).sub(g.from); // (its palm)
      const long = g.hand.length();
      // The point on the rope as far from the shoulder as the hand is.
      g.to.copy(g.knot).sub(g.from);
      const b = g.to.dot(g.way);
      const c = g.to.lengthSq() - long * long;
      if (b * b < c) continue;
      g.to.addScaledVector(g.way, -b + Math.sqrt(b * b - c)).normalize();
      g.turn.setFromUnitVectors(g.hand.normalize(), g.to);
      arm.parent.getWorldQuaternion(g.up);
      g.turn.premultiply(g.up.clone().invert()).multiply(g.up).multiply(arm.quaternion);
      arm.quaternion.slerp(g.turn, ease);
    }
  }

  // Off with the noose (the camcorder's tape: nobody's hung them yet).
  untie(i) {
    const p = this.people[i];
    const part = this.partOf(p, 'noose');
    if (!part) return;
    const all = p.mesh.geometry;
    p.mesh.geometry = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(all.attributes)) p.mesh.geometry.setAttribute(name, a);
    p.mesh.geometry.setIndex(all.index);
    p.mesh.geometry.setDrawRange(0, part[0]); // (it's the last of the pieces)
  }

  partOf(p, name) {
    return p && buildPerson(p.id, this.cfg.people[p.id])?.header.parts[name];
  }

  // How far their eyes are shut (0..1): asleep; or a blink now and then, sometimes two together.
  lids(p) {
    if (p.pose === 'bunk') return 1;
    const b = this.cfg.blink;
    const t = (this.time + p.seed * 1.7) / b.every;
    const n = Math.floor(t);
    const at = (t - n) * b.every - ((Math.sin(n * 12.9898 + p.seed) * 43758.5453) % 1) * b.vary - b.vary;
    const one = (s) => Math.max(0, 1 - Math.abs(s / b.seconds - 0.5) * 2);
    return Math.min(1, 1.6 * Math.max(one(at), n % 4 === 3 ? one(at - b.seconds * 1.6) : 0));
  }

  // ---- poses (radians; + x swings a hanging limb back, a torso forward) -----------------

  targetPose(p, pose) {
    const set = (bone, x = 0, y = 0, z = 0) => {
      const j = p.names.indexOf(bone) * 3;
      pose[j] = x;
      pose[j + 1] = y;
      pose[j + 2] = z;
    };
    const n = p.list.length * 3;
    const t = this.time + p.seed;
    switch (p.pose) {
      case 'walk': {
        const s = p.poseTime * this.cfg.walkRate;
        const sin = Math.sin(s);
        set('hipL', -sin * 0.45);
        set('hipR', sin * 0.45);
        set('kneeL', (0.5 + 0.5 * Math.sin(s - 1.2)) * 0.7);
        set('kneeR', (0.5 + 0.5 * Math.sin(s + Math.PI - 1.2)) * 0.7);
        set('shoulderL', sin * 0.35, 0, 0.05);
        set('shoulderR', -sin * 0.35, 0, -0.05);
        set('elbowL', -0.25);
        set('elbowR', -0.25);
        set('spine', 0.04, sin * 0.06);
        set('chest', 0, -sin * 0.08);
        if (p.idle === 'hug') holdRabbit(set); // (Dec 22: she doesn't let go of him to walk)
        pose[n] = -Math.abs(Math.cos(s)) * 0.025;
        break;
      }
      case 'sit': {
        // Session 33: astride a quad's seat behind the rider, holding on to him: thighs forward and apart,
        // shins down, leaning in a little, both arms out in front. (Junie's rabbit stays pinned to her chest.)
        const sway = Math.sin(t * 2.1) * 0.02;
        set('hipL', -1.3, 0, 0.42);
        set('hipR', -1.3, 0, -0.42);
        set('kneeL', 1.25);
        set('kneeR', 1.25);
        set('spine', 0.05 + sway);
        set('chest', 0.04);
        set('shoulderL', -1.05, 0, -0.12);
        set('shoulderR', -1.05, 0, 0.12);
        set('elbowL', -0.55);
        set('elbowR', -0.55);
        set('head', -0.08, sway * 2);
        break;
      }
      case 'carry': {
        // Dec 27: an armful of boards held out in front of him (story/WyattBarricade.js): forearms level under them.
        const breath = Math.sin(t * 1.4) * 0.012;
        set('spine', -0.06 + breath);
        set('shoulderR', -0.32, 0, -0.1);
        set('shoulderL', -0.32, 0, 0.1);
        set('elbowR', -1.3);
        set('elbowL', -1.3);
        set('neck', 0.04);
        break;
      }
      case 'aim': {
        // Aaron (Nov 14: Wyatt "standing there shooting bullets out of his chest"): a rifle at the shoulder: the
        // right hand back at the grip, the left out under the fore-end, his cheek down on the stock; breathing.
        const breath = Math.sin(t * 1.4) * 0.012;
        set('spine', 0.05 + breath);
        set('chest', 0.04);
        set('shoulderR', 0, 0.56, -0.69); // (Dec 22: worked out for the new Wyatt: the hands on the rifle, not by it)
        set('elbowR', -2.61, -0.09, 0.1);
        set('wristR', 0.66, -0.64, -0.79);
        set('shoulderL', -1.05, 0.13, -0.34);
        set('elbowL', -0.47, 0.41, -0.77);
        set('wristL', -0.24, 0.45, 0.62);
        set('neck', 0.16, 0, 0.1);
        set('head', 0.1, 0, 0.12);
        set('kneeL', 0.1);
        set('hipL', -0.08);
        break;
      }
      // Dec 22 (Earl's tape): a torch in the right hand: low, on the ground ahead, standing (torchLow) or walking
      // (torchWalk); up and out at arm's length, at whatever's there (torch); running with it (torchRun).
      case 'torch':
      case 'torchLow': {
        const breath = Math.sin(t * 1.6) * 0.012;
        const up = p.pose === 'torch';
        set('spine', (up ? -0.04 : 0.05) + breath, up ? -0.12 : 0);
        set('chest', 0.02, up ? -0.1 : 0);
        set('shoulderR', up ? -1.35 : -0.45, 0, up ? 0.12 : -0.06);
        set('elbowR', up ? -0.2 : -0.75);
        set('shoulderL', up ? 0.2 : 0.05, 0, up ? 0.22 : 0.08);
        set('elbowL', up ? -0.5 : -0.2);
        set('head', up ? 0.02 : 0.08);
        set('hipL', -0.1);
        set('kneeL', 0.14);
        break;
      }
      case 'torchWalk':
      case 'torchRun': {
        const run = p.pose === 'torchRun';
        const s = p.poseTime * this.cfg.walkRate * (run ? 1.9 : 1);
        const sin = Math.sin(s);
        const step = run ? 0.95 : 0.45;
        set('hipL', -sin * step - (run ? 0.2 : 0));
        set('hipR', sin * step - (run ? 0.2 : 0));
        set('kneeL', (0.5 + 0.5 * Math.sin(s - 1.2)) * (run ? 1.6 : 0.7));
        set('kneeR', (0.5 + 0.5 * Math.sin(s + Math.PI - 1.2)) * (run ? 1.6 : 0.7));
        set('shoulderL', sin * (run ? 0.9 : 0.3), 0, 0.06);
        set('elbowL', run ? -1.4 : -0.25);
        set('shoulderR', run ? -sin * 0.7 - 0.3 : -0.45, 0, -0.06);
        set('elbowR', run ? -1.1 : -0.75);
        set('spine', run ? 0.32 : 0.05, sin * 0.06);
        set('chest', run ? 0.1 : 0.02, -sin * 0.08);
        set('neck', run ? -0.2 : 0.05);
        pose[n] = -Math.abs(Math.cos(s)) * (run ? 0.05 : 0.025);
        break;
      }
      // Nov 24 (the camcorder's tape): the campers at their fire, and what becomes of them.
      case 'log': {
        // Sat on a log by the fire, leaning in, a stick held out over it (the marshmallows).
        const sway = Math.sin(t * 0.8) * 0.03;
        set('hipL', -1.45, 0, 0.18);
        set('hipR', -1.45, 0, -0.18);
        set('kneeL', 1.5);
        set('kneeR', 1.5);
        set('spine', 0.28 + sway);
        set('chest', 0.1);
        set('shoulderR', -1.1, 0.15, -0.1);
        set('elbowR', -0.35);
        set('shoulderL', -0.35, 0.4, 0.1);
        set('elbowL', -1.2);
        set('head', 0.05, sway * 3);
        pose[n] = -0.5 * this.heightOf(p);
        break;
      }
      case 'wave': {
        // Waving at the camera: the right arm up, the hand going side to side.
        this.poseStand(p, set, t);
        set('shoulderR', -2.6, 0, -0.35 + Math.sin(p.poseTime * 9) * 0.25);
        set('elbowR', -0.5);
        set('head', -0.05, 0, 0.1);
        break;
      }
      case 'cower': {
        // Arms up over the face, turning away, knees going.
        set('spine', 0.35);
        set('chest', 0.2, 0.4);
        set('shoulderR', -2.0, 0.6, -0.2);
        set('elbowR', -2.0);
        set('shoulderL', -2.0, -0.6, 0.2);
        set('elbowL', -2.0);
        set('kneeL', 0.45);
        set('kneeR', 0.3);
        set('hipL', -0.3);
        set('head', 0.4, -0.5);
        pose[n] = -0.08 * this.heightOf(p);
        break;
      }
      case 'dead': {
        // Up again and wrong: the head lolled over, arms hanging dead, a lean, and jerks every so often.
        const jerk = Math.sin(t * 13) > 0.92 ? 0.18 : 0;
        set('spine', 0.18 + jerk * 0.5);
        set('chest', 0.06, 0.15);
        set('neck', 0.35, 0, 0.45);
        set('head', 0.2 + jerk, 0.2, 0.35);
        set('shoulderR', 0.1 + jerk, 0, -0.02);
        set('shoulderL', -0.05, 0, 0.12);
        set('elbowR', -0.05);
        set('elbowL', -0.3);
        set('kneeL', 0.18);
        set('hipL', -0.1);
        break;
      }
      // Nov 24: the Hanged (ai/Hanged.js).
      case 'hang': {
        // Limp on the rope: the head over hard to one side, chin pulled up by the knot; arms dead, a little out;
        // legs hanging together, toes down. (The body's turned on the rope by the caller.)
        const own = Math.sin(p.seed * 5); // (no two alike: how far over it's fallen, and to the front or the back)
        set('neck', -0.1 + own * 0.2, 0, 0.62 + own * 0.1);
        set('head', -0.05 + own * 0.3, 0.2, 0.55 - own * 0.12);
        set('spine', 0.05);
        set('shoulderR', 0.05, 0, -0.12);
        set('shoulderL', 0.05, 0, 0.14);
        set('elbowR', -0.1);
        set('elbowL', -0.15);
        set('hipR', 0.05, 0, 0.02);
        set('hipL', 0.02, 0, -0.02);
        set('kneeR', 0.12);
        set('kneeL', 0.08);
        set('ankleR', 0.7);
        set('ankleL', 0.65);
        break;
      }
      case 'wake': {
        // Its head snapping up, its arms coming up off its sides, its legs drawing up.
        const k = Math.min(1, p.poseTime / 0.3);
        set('neck', 0.15 * k, 0, 0.2);
        set('head', 0.25 * k, 0, 0.15);
        set('shoulderR', -0.9 * k, 0, -0.35);
        set('shoulderL', -0.9 * k, 0, 0.35);
        set('elbowR', -0.8 * k);
        set('elbowL', -0.8 * k);
        set('hipR', -0.5 * k);
        set('hipL', -0.4 * k);
        set('kneeR', 0.9 * k);
        set('kneeL', 0.8 * k);
        break;
      }
      case 'crouch': {
        // Landed: down on its haunches, one hand to the ground, its head up.
        set('hipR', -1.6, 0, 0.25);
        set('hipL', -1.3, 0, -0.25);
        set('kneeR', 2.2);
        set('kneeL', 2.0);
        set('ankleR', -0.5);
        set('ankleL', -0.4);
        set('spine', 0.8);
        set('chest', 0.2);
        set('neck', -0.6, 0, 0.55); // the neck broken: the head cocked over
        set('head', -0.4, 0.2, 0.4);
        set('shoulderR', -1.1, 0, -0.2);
        set('elbowR', -0.3);
        set('shoulderL', -0.5, 0.3, 0.4);
        set('elbowL', -0.9);
        pose[n] = -0.55 * this.heightOf(p);
        break;
      }
      case 'lope': {
        // Bent nearly double, running at you, arms reaching out ahead, too fast.
        const c = p.poseTime * 11;
        const sw = Math.sin(c);
        set('spine', 0.75);
        set('chest', 0.2);
        set('neck', -0.65, 0, 0.55); // the neck broken: the head cocked over
        set('head', -0.45, 0.2, 0.45);
        set('hipR', -0.7 + sw * 0.7);
        set('hipL', -0.7 - sw * 0.7);
        set('kneeR', 0.9 - Math.min(0, sw) * 0.9);
        set('kneeL', 0.9 + Math.max(0, sw) * 0.9);
        set('shoulderR', -1.3 - sw * 0.35, 0, -0.25);
        set('shoulderL', -1.3 + sw * 0.35, 0, 0.25);
        set('elbowR', -0.4);
        set('elbowL', -0.4);
        pose[n] = -0.22 * this.heightOf(p) + Math.abs(Math.cos(c)) * 0.05;
        break;
      }
      case 'shamble': {
        // Nov 25 (Aaron: the campers on the tape "shuffle off after her", cocked heads): upright, the neck broken
        // and the head over on the shoulder, arms dead, a slow dragging walk, one foot scuffing behind the other.
        const c = p.poseTime * 4.2;
        const sw = Math.sin(c);
        set('spine', 0.16);
        set('chest', 0.05, 0.12);
        set('neck', -0.3, 0, 0.75);
        set('head', -0.15, 0.2, 0.55);
        set('hipR', -0.35 + sw * 0.35);
        set('hipL', -0.15 - sw * 0.2); // the dragged leg: less swing
        set('kneeR', 0.3 - Math.min(0, sw) * 0.4);
        set('kneeL', 0.2);
        set('ankleL', 0.45);
        set('shoulderR', 0.1 + sw * 0.08, 0, -0.08);
        set('shoulderL', 0.05 - sw * 0.08, 0, 0.14);
        set('elbowR', -0.1);
        set('elbowL', -0.2);
        pose[n] = -0.03 * this.heightOf(p) + Math.abs(Math.cos(c)) * 0.02;
        break;
      }
      case 'claw': {
        // Up on its toes, one arm up and back, then raked down across.
        const k = p.poseTime;
        const up = Math.min(1, k / 0.3);
        const down = Math.max(0, Math.min(1, (k - 0.3) / 0.15));
        set('spine', 0.35 + down * 0.3);
        set('chest', 0.1, -0.4 * up + 0.8 * down);
        set('neck', -0.4, 0, 0.55); // the neck broken: the head cocked over
        set('head', -0.2, 0.2, 0.4);
        set('shoulderR', -2.6 * up + 2.0 * down, 0, -0.5 + 0.4 * down);
        set('elbowR', -0.8 * up + 0.5 * down);
        set('shoulderL', -1.0, 0, 0.3);
        set('elbowL', -0.6);
        set('hipR', -0.5);
        set('kneeR', 0.6);
        set('hipL', 0.2);
        pose[n] = -0.1 * this.heightOf(p);
        break;
      }
      case 'climb': {
        // Leaping back up: arms flung up over its head, reaching for the branches, legs trailing.
        set('shoulderR', -3.0, 0, -0.2);
        set('shoulderL', -3.0, 0, 0.2);
        set('elbowR', -0.3);
        set('elbowL', -0.3);
        set('spine', -0.15);
        set('neck', 0.4);
        set('head', 0.3);
        set('hipR', 0.3);
        set('hipL', -0.2);
        set('kneeR', 0.6);
        set('kneeL', 0.9);
        set('ankleR', 0.6);
        set('ankleL', 0.6);
        break;
      }
      // Dec 9 (the Act One rework, pass 2): the Hanged on their ropes (ai/Hanged.js). The rope's tied at the neck; the
      // caller hangs the body from it and leans it (Hanged.place).
      case 'haul': {
        // Going up its rope hand over hand, knees drawn up, the head cocked over on the broken neck.
        const c = p.poseTime * 9;
        const sw = Math.sin(c);
        set('shoulderR', -2.9 + sw * 0.35, 0, -0.15);
        set('shoulderL', -2.9 - sw * 0.35, 0, 0.15);
        set('elbowR', -0.5 - Math.max(0, sw) * 0.9);
        set('elbowL', -0.5 - Math.max(0, -sw) * 0.9);
        set('spine', 0.1);
        set('neck', -0.35, 0, 0.6);
        set('head', 0.2, 0.2, 0.4);
        set('hipR', -1.1 - sw * 0.25);
        set('hipL', -1.1 + sw * 0.25);
        set('kneeR', 1.6);
        set('kneeL', 1.6);
        set('ankleR', 0.5);
        set('ankleL', 0.5);
        break;
      }
      case 'perch': {
        // Up among the fronds: balled up on its rope like an ape, one hand up the rope, the other hanging loose,
        // knees to its chest, the head cocked and twitching as it watches.
        const tw = Math.sin(t * 2.1 + p.seed) > 0.9 ? 0.25 : 0;
        const [on, off, g] = p.knot ? ['L', 'R', -1] : ['R', 'L', 1]; // (Dec 23: the hand on the rope: the knot's side)
        set(`shoulder${on}`, -3.0, 0, -0.1 * g);
        set(`elbow${on}`, -0.7);
        set(`shoulder${off}`, -0.6 + Math.sin(t * 1.3 + p.seed) * 0.15, 0.2 * g, 0.45 * g);
        set(`elbow${off}`, -1.2);
        set('spine', 0.55);
        set('chest', 0.15);
        set('neck', -0.5 + tw, 0, 0.65);
        set('head', 0.45, 0.2 + tw, 0.35);
        set('hipR', -2.0, 0, 0.2);
        set('hipL', -1.9, 0, -0.2);
        set('kneeR', 2.3);
        set('kneeL', 2.2);
        set('ankleR', 0.4);
        set('ankleL', 0.4);
        break;
      }
      case 'flail': {
        // Dec 22: its rope shot through: falling, arms and legs flung about.
        const f = Math.sin(t * 17 + p.seed);
        set('shoulderR', -2.0 + f * 0.7, 0, -0.7);
        set('shoulderL', -1.7 - f * 0.7, 0, 0.7);
        set('elbowR', -0.4);
        set('elbowL', -0.5);
        set('spine', -0.25);
        set('neck', -0.4, 0, 0.6);
        set('head', -0.2, 0.2, 0.4);
        set('hipR', -0.7 - f * 0.5);
        set('hipL', -0.4 + f * 0.5);
        set('kneeR', 0.9);
        set('kneeL', 0.7);
        break;
      }
      case 'crawl': {
        // Dec 22: on its belly, dragging itself along by its arms, one after the other, its legs trailing dead behind
        // it, its broken neck bent up so the face is on you.
        const c = p.poseTime * 5;
        const sw = Math.sin(c);
        set('root', 1.36);
        set('spine', -0.22, sw * 0.12, sw * 0.1);
        set('chest', -0.2, sw * 0.18);
        set('neck', -0.55, 0, 0.45);
        set('head', -0.5, 0.15, 0.3);
        set('shoulderR', -2.35 + sw * 0.55, 0, -0.35);
        set('shoulderL', -2.35 - sw * 0.55, 0, 0.35);
        set('elbowR', -0.55 - Math.max(0, -sw) * 1.0);
        set('elbowL', -0.55 - Math.max(0, sw) * 1.0);
        set('hipR', 0.12, 0, -0.1);
        set('hipL', 0.05 + sw * 0.08, 0, 0.14);
        set('kneeR', 0.15);
        set('kneeL', 0.35);
        set('ankleR', 0.7);
        set('ankleL', 0.7);
        pose[n] = 0.17 * this.heightOf(p);
        pose[n + 1] = -0.35 * this.heightOf(p);
        break;
      }
      case 'swing': {
        // Swooping down at you: one hand high on the rope, the other flung out ahead to rake, legs swept back.
        const k = Math.min(1, p.poseTime / 0.25);
        const [on, off, g] = p.knot ? ['L', 'R', -1] : ['R', 'L', 1];
        set(`shoulder${on}`, -3.0, 0, -0.1 * g);
        set(`elbow${on}`, -0.2);
        set(`shoulder${off}`, -1.6 * k, 0, 0.35 * g);
        set(`elbow${off}`, -0.2);
        set('spine', -0.2 * k);
        set('chest', -0.1, 0.25 * k);
        set('neck', -0.3, 0, 0.5);
        set('head', 0.3, 0.2, 0.35);
        set('hipR', 0.5 * k);
        set('hipL', 0.35 * k);
        set('kneeR', 0.9 * k);
        set('kneeL', 1.1 * k);
        set('ankleR', 0.7);
        set('ankleL', 0.7);
        break;
      }
      case 'dangle': {
        // Hanging by one hand at the rope's end beside you, legs kicking, the other arm raking at you over and over
        // (windup 0.32 s, then down, recover: a 1.42 s cycle, as ai/Hanged.js claws).
        const k = p.poseTime % 1.42;
        const up = Math.min(1, k / 0.32);
        const down = Math.max(0, Math.min(1, (k - 0.32) / 0.12));
        const kick = Math.sin(t * 7 + p.seed);
        set('shoulderL', -3.0, 0, 0.1);
        set('elbowL', -0.25);
        set('shoulderR', -2.4 * up + 2.2 * down, 0, -0.45 + 0.35 * down);
        set('elbowR', -0.9 * up + 0.6 * down);
        set('spine', 0.25 + down * 0.25);
        set('chest', 0.05, -0.35 * up + 0.7 * down);
        set('neck', -0.45, 0, 0.6);
        set('head', -0.1, 0.2, 0.45);
        set('hipR', -0.6 + kick * 0.35);
        set('hipL', -0.4 - kick * 0.35);
        set('kneeR', 0.9 + kick * 0.3);
        set('kneeL', 0.7 - kick * 0.3);
        set('ankleR', 0.6);
        set('ankleL', 0.6);
        break;
      }
      // Dec 18 (the opening, opening.wake; Aaron's picks): Ellen at the comms desk's radio, then turned to Tom in
      // her swivel chair. Seated poses drop the body so the hips sit on a chair's
      // seat (about 0.5 m up) where the figure stands.
      case 'desk': {
        // In the desk chair, leaning in to the radio: the left hand on its tuning dial (turning it a little, now
        // and then), the right forearm on the desk.
        const turn = Math.sin(t * 1.3) > 0.2 ? Math.sin(t * 6) * 0.35 : 0;
        set('hipL', -1.5, 0, 0.12);
        set('hipR', -1.5, 0, -0.12);
        set('kneeL', 1.45);
        set('kneeR', 1.55);
        set('spine', 0.3);
        set('chest', 0.08, -0.12);
        set('shoulderL', -1.15, -0.25, 0.1);
        set('elbowL', -0.7);
        set('wristL', 0, turn);
        set('shoulderR', -0.75, 0.3, -0.1);
        set('elbowR', -1.35);
        set('neck', 0.1);
        set('head', 0.12, -0.15);
        pose[n] = -0.43 * this.heightOf(p);
        break;
      }
      // Dec 21 (the opening's upgrade): Ellen gone still at the radio (listen); the microphone up to her mouth, not
      // pressed (mic); reaching to switch the set off (switchoff).
      case 'listen':
      case 'mic':
      case 'switchoff': {
        const breath = Math.sin(t * 1.1) * 0.006;
        set('hipL', -1.5, 0, 0.12);
        set('hipR', -1.5, 0, -0.12);
        set('kneeL', 1.45);
        set('kneeR', 1.55);
        set('spine', (p.pose === 'switchoff' ? 0.36 : 0.24) + breath);
        set('chest', 0.06, p.pose === 'switchoff' ? -0.25 : -0.08);
        set('shoulderL', p.pose === 'switchoff' ? -1.4 : -1.0, -0.25, 0.1);
        set('elbowL', p.pose === 'switchoff' ? -0.3 : -0.8);
        if (p.pose === 'mic') {
          set('shoulderR', -0.85, 0.2, -0.32);
          set('elbowR', -2.05);
          set('wristR', -0.2, 0.3);
        } else {
          set('shoulderR', -0.7, 0.3, -0.1);
          set('elbowR', -1.35);
        }
        set('neck', 0.06);
        set('head', p.pose === 'mic' ? 0.02 : 0.1, p.pose === 'mic' ? 0.12 : 0.2);
        pose[n] = -0.43 * this.heightOf(p);
        break;
      }
      case 'chair': {
        // Sat back in a chair, turned to whoever she's talking to: hands loose in her lap, leaning in a little.
        const breath = Math.sin(t * 1.4) * 0.01;
        set('hipL', -1.5, 0, 0.1);
        set('hipR', -1.5, 0, -0.1);
        set('kneeL', 1.5);
        set('kneeR', 1.5);
        set('spine', 0.1 + breath);
        set('chest', 0.04);
        set('shoulderL', -0.55, -0.2, 0.05);
        set('elbowL', -1.0);
        set('shoulderR', -0.55, 0.2, -0.05);
        set('elbowR', -1.0);
        set('head', -0.04);
        pose[n] = -0.43 * this.heightOf(p);
        break;
      }
      case 'couch': {
        // Dec 27 (the lounge, Day 1): sat waiting for dark. Junie's back in the couch with her rabbit, her feet off the
        // floor, one of them swinging a little; Wyatt's forward in the armchair, elbows on his knees, his hands together.
        const breath = Math.sin(t * 1.3) * 0.01;
        if (p.idle === 'hug') {
          const swing = Math.max(0, Math.sin(t * 0.31)) * Math.sin(t * 2.6) * 0.16;
          set('hipL', -1.52, 0, 0.08);
          set('hipR', -1.52, 0, -0.08);
          set('kneeL', 1.22 + swing);
          set('kneeR', 1.3 - swing * 0.4);
          set('spine', -0.12 + breath);
          set('chest', 0.04 + breath);
          set('neck', 0.08);
          set('head', 0.06);
          holdRabbit(set);
          pose[n] = -0.43 * this.heightOf(p);
          break;
        }
        set('hipL', -1.42, 0, 0.2);
        set('hipR', -1.42, 0, -0.2);
        set('kneeL', 1.5);
        set('kneeR', 1.38);
        set('ankleR', 0.08);
        set('spine', 0.42 + breath);
        set('chest', 0.24 + breath);
        set('shoulderL', -0.85, -0.3, 0.06);
        set('elbowL', -0.95, -0.35, 0);
        set('shoulderR', -0.85, 0.3, -0.06);
        set('elbowR', -0.95, 0.35, 0);
        set('wristL', 0.1);
        set('wristR', 0.1);
        set('neck', -0.22);
        set('head', -0.3);
        pose[n] = -0.43 * this.heightOf(p);
        break;
      }
      case 'anchor': {
        // Dec 21 (the news, news.report1): a newsreader at his desk: sat upright, both forearms on the desk and the
        // hands together on his script, the small nods and tilts of someone reading to camera.
        const nod = Math.sin(t * 3.1) * 0.035 + Math.sin(t * 1.7 + 0.6) * 0.025;
        set('hipL', -1.5, 0, 0.1);
        set('hipR', -1.5, 0, -0.1);
        set('kneeL', 1.5);
        set('kneeR', 1.5);
        // (Dec 26: their chairs wound up to the desk's height, so their forearms are on it, hands together, palms down.)
        const breath = Math.sin(t * 1.5) * 0.008;
        set('spine', 0.06 + breath);
        set('chest', 0.02);
        for (const [side, s] of [['L', 1], ['R', -1]]) {
          set(`shoulder${side}`, -0.85, -0.7 * s, 0.06 * s);
          set(`elbow${side}`, -0.89, -1.15 * s);
        }
        set('neck', -0.02);
        set('head', -0.05 + nod, Math.sin(t * 0.9) * 0.05, Math.sin(t * 1.3) * 0.03);
        pose[n] = -0.43 * this.heightOf(p) + (this.cfg.people[p.id].seat ?? 0);
        pose[n + 1] = -0.1;
        break;
      }
      // Dec 22 (Aaron: the kids in the bunks): asleep on their left side, knees drawn up, facing the room (they face
      // the bunk's foot; it lies along their facing, its middle where they stand).
      case 'bunk':
      case 'propped': {
        const breath = Math.sin(t * 0.9) * 0.015;
        const h = this.heightOf(p);
        if (p.idle !== 'hug') {
          // Dec 27 (Aaron: "he's kind of in a weird position"): Wyatt flat on his back, a knee up against the wall, a hand on his
          // chest, his face to the room. Woken: up on his elbow, looking down over the edge.
          const up = p.pose === 'propped';
          set('root', -Math.PI / 2 + (up ? 0.02 : 0), up ? 0.3 : 0.08, 0);
          set('hipL', -0.04, 0, 0.06);
          set('kneeL', 0.1);
          set('ankleL', 0.35);
          set('hipR', -0.72, 0, -0.1);
          set('kneeR', 1.3);
          set('ankleR', 0.1);
          set('spine', (up ? 0.46 : 0.02) + breath, up ? 0.1 : 0, up ? 0.06 : 0);
          set('chest', (up ? 0.4 : 0.03) + breath, up ? 0.1 : 0, up ? 0.06 : 0);
          if (up) {
            set('shoulderL', 0.66, 0, 0.74);
            set('elbowL', -1.45, 0, 0);
            set('shoulderR', -0.12, 0, -0.06);
            set('elbowR', -0.5, 0.3, 0);
            set('neck', 0.1, 0.35, 0);
            set('head', 0.12, 0.5, 0);
          } else {
            set('neck', 0.14, 0.4, 0);
            set('head', 0.1, 0.55, 0);
            set('shoulderL', -0.1, -1.52, 0.16); // the near arm across his stomach
            set('elbowL', -1.42, 0, 0);
            set('shoulderR', 0.02, 0, -0.14); // the far one along his side
            set('elbowR', -0.22);
          }
          pose[n] = 0.1 * h;
          pose[n + 1] = 0.78 * h;
          break;
        }
        set('root', -1.5, 1.2, 0);
        set('hipL', -1.0, 0, 0.04);
        set('kneeL', 1.5);
        set('hipR', -1.3, 0, 0.12);
        set('kneeR', 1.7);
        set('ankleL', 0.4);
        set('ankleR', 0.4);
        set('spine', 0.14 + breath);
        set('chest', 0.1 + breath);
        set('neck', 0.2, 0, -0.12);
        set('head', 0.16, 0, -0.14);
        holdRabbit(set);
        pose[n] = 0.17 * h;
        pose[n + 1] = 0.78 * h;
        break;
      }
      // Dec 21 (the opening's upgrade): Junie shaken awake: bolt upright, knees up, her rabbit held tight.
      case 'startled': {
        const breath = Math.sin(t * 3.4) * 0.02;
        set('hipL', -2.2, 0, 0.1);
        set('hipR', -2.3, 0, -0.1);
        set('kneeL', 1.75);
        set('kneeR', 1.65);
        set('ankleL', -0.3);
        set('ankleR', -0.3);
        set('spine', -0.02 + breath);
        set('chest', 0.05 + breath);
        set('neck', 0.05);
        holdRabbit(set);
        pose[n] = -0.82 * this.heightOf(p);
        break;
      }
      // The men at Site GZ: bent in to look at the ring (peer); a breaker thrown, the arm up to it and hauled down
      // (breaker: the pull lands 0.75 s in); taken off his feet toward it, arms out ahead of him (taken).
      case 'peer':
        set('spine', 0.3 + Math.sin(t * 0.9) * 0.02);
        set('chest', 0.14);
        set('neck', -0.22);
        set('head', -0.16, Math.sin(t * 0.7) * 0.06);
        set('shoulderR', -0.35, 0, -0.12);
        set('elbowR', -0.5);
        set('shoulderL', -0.1, 0, 0.08);
        set('elbowL', -0.2);
        set('hipL', -0.18);
        set('hipR', 0.12);
        set('kneeL', 0.2);
        break;
      case 'breaker': {
        const k = Math.max(0, Math.min(1, (p.poseTime - 0.6) / 0.16));
        set('spine', -0.05 + 0.42 * k);
        // (Dec 22: his left arm: it's the lever's side as he faces it, and the camera's.)
        set('chest', 0.05, -0.25 + 0.3 * k);
        set('shoulderL', -2.1 + 1.15 * k, 0, 0.08);
        set('elbowL', -0.35 - 0.15 * k);
        set('shoulderR', -0.5, 0, -0.15);
        set('elbowR', -0.7);
        set('hipR', -0.25);
        set('kneeR', 0.3 + 0.2 * k);
        set('head', -0.25 + 0.25 * k);
        break;
      }
      case 'taken': {
        const kick = Math.sin(t * 16);
        set('root', 0.95);
        set('shoulderR', -2.5, 0, -0.35 + kick * 0.12);
        set('shoulderL', -2.3, 0, 0.45);
        set('elbowR', -0.25);
        set('elbowL', -0.4);
        set('hipR', 0.35 + kick * 0.3);
        set('hipL', 0.35 - kick * 0.3);
        set('kneeR', 0.5);
        set('kneeL', 0.7);
        set('head', -0.5);
        pose[n] = 0.25 * this.heightOf(p);
        break;
      }
      case 'kneel':
        this.poseStand(p, set, t);
        set('hipL', -1.5);
        set('hipR', -0.2);
        set('kneeL', 1.55);
        set('kneeR', 2.3);
        set('ankleR', -0.6);
        set('spine', 0.15);
        if (p.idle === 'folded') {
          // Dec 22: Ellen, to Junie home again: both arms out to her, the hands at her shoulders (they stayed folded).
          for (const [s, g] of [['L', 1], ['R', -1]]) {
            set(`shoulder${s}`, -1.42, 0, 0.02 * g);
            set(`elbow${s}`, -0.28);
            set(`wrist${s}`, 0.1, 0, -0.15 * g);
          }
        }
        pose[n] = -0.42 * this.heightOf(p);
        break;
      case 'down':
        // Fallen on their back.
        set('root', -1.48);
        set('shoulderL', -0.3, 0, 0.4);
        set('shoulderR', 0.2, 0, -0.5);
        set('kneeL', 0.4);
        set('hipL', -0.3);
        set('head', 0, 0.4, 0);
        pose[n] = 0.12 * this.heightOf(p);
        pose[n + 1] = 0.4 * this.heightOf(p);
        break;
      default:
        this.poseStand(p, set, t);
        break;
    }
  }

  heightOf(p) {
    return this.cfg.people[p.id].height / 1.7;
  }

  // Standing: breathing, shifting their weight now and then, in their own way.
  poseStand(p, set, t) {
    const breath = Math.sin(t * 1.4);
    const shift = Math.sin(t * 0.23) * 0.5 + Math.sin(t * 0.11) * 0.5; // -1..1, slow
    set('hips', 0, 0, shift * 0.04);
    set('hipL', 0, 0, -shift * 0.04);
    set('hipR', 0, 0, -shift * 0.04);
    set('kneeL', Math.max(0, shift) * 0.12);
    set('kneeR', Math.max(0, -shift) * 0.12);
    set('spine', 0.01 * breath, 0, -shift * 0.02);
    set('chest', 0.015 * breath);
    switch (p.idle) {
      case 'folded': // arms folded across her chest (Nov 26, Aaron's concept art: the forearms flat across it, one over
        // the other, the hands tucked away)
        set('shoulderR', -0.5, 1.35, 0.14);
        set('elbowR', -1.8);
        set('wristR', 0.3, 0, 1.1); // tucked under her other arm
        set('shoulderL', -0.62, -1.3, -0.14);
        set('elbowL', -1.7);
        set('wristL', 0.2, 0, -0.5); // on her other arm
        break;
      case 'pockets': // hands in his jeans pockets
        set('shoulderR', 0.18, 0, -0.14);
        set('elbowR', -0.38);
        set('wristR', 0.2);
        set('shoulderL', 0.18, 0, 0.14);
        set('elbowL', -0.38);
        set('wristL', 0.2);
        break;
      case 'clasped': // hands clasped in front (the Men in Black)
        set('shoulderR', -0.2, 0.55, 0.12);
        set('elbowR', -0.85);
        set('shoulderL', -0.2, -0.55, -0.12);
        set('elbowL', -0.85);
        break;
      case 'hug':
        holdRabbit(set);
        break;
      default:
        set('shoulderR', 0.02 * breath, 0, -0.06);
        set('shoulderL', 0.02 * breath, 0, 0.06);
        set('elbowR', -0.1);
        set('elbowL', -0.1);
        break;
    }
  }

  // Their heads turn to whoever's near (within cfg.look.range), easing,
  // never further than they could turn; the neck takes a share.
  lookToward(p, at, dt, pose) {
    const l = this.cfg.look;
    let yaw = 0;
    let pitch = 0;
    if (at && p.pose !== 'down' && p.pose !== 'bunk' && p.pose !== 'propped') {
      p.mesh.getWorldPosition(tmp);
      const dx = at.x - tmp.x;
      const dz = at.z - tmp.z;
      const d = Math.hypot(dx, dz);
      if (d < l.range) {
        let a = Math.atan2(dx, dz) - p.facing;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        yaw = Math.max(-l.maxYaw, Math.min(l.maxYaw, a));
        const eye = tmp.y + this.cfg.people[p.id].height * 0.93;
        pitch = Math.max(-l.maxPitch, Math.min(l.maxPitch, -Math.atan2(at.y - eye, d)));
      }
    }
    const k = Math.min(1, dt * l.rate);
    p.headYaw += (yaw - p.headYaw) * k;
    p.headPitch += (pitch - p.headPitch) * k;
    const neck = p.names.indexOf('neck') * 3;
    const head = p.names.indexOf('head') * 3;
    pose[neck + 1] += p.headYaw * 0.35;
    pose[head + 1] += p.headYaw * 0.65;
    pose[head] += p.headPitch;
  }

  // Dec 4 (Night 2's Screamer scene: Wyatt on the tower at night): one of them lit faintly (colour hex, 0 for off).
  setSceneGlow(i, hex) {
    const p = this.people[i];
    if (p) p.material.emissive.setHex(hex ?? 0);
  }

  // Through the heat scope they glow (t: config.viewModel.thermal).
  setThermal(on, t) {
    for (const p of this.people) {
      p.material.emissive.setScalar(on ? t.glow * this.cfg.thermalGlow : 0);
      p.own.value = on ? 0 : 1; // (all of them alike: heat, not light)
    }
  }

  dispose() {
    for (const p of this.people) {
      p.mesh.removeFromParent();
      p.mesh.skeleton.dispose();
      p.material.dispose();
    }
  }
}
