// Mutant zombies (DESIGN.md "Mutants (3D)"). Dec 23: the prickle zombie, to Aaron's concept art (docs/PRICKLE_PLAN.md): a
// body sculpted and painted ahead of time (tools/people/prickle.py, public/people/prickle.*) on the same skeleton, so all
// the poses below are its own; its prickles are drawn by render/prickles.js. Till its file has come (or without it, in
// the tests) the old model stands in.
//
// Session 13: the real model
// (render/mutantModel.js): a skinned giant, one mesh and one draw call per
// mutant (at most four), plus the torch's shadow. All of them share one
// geometry; each has its own skeleton and its own material (for its hit
// flash and its weak spot's throb).
//
// Posed procedurally each frame from the zombie's state, blending toward
// each new pose so it never snaps:
//  - walk: a heavy, lurching walk, the club arm swinging low;
//  - charging: low, galloping, knuckling on the club;
//  - attack: rears up with the club overhead through the wind-up, then
//    slams it down;
//  - stagger: rocks back; dying: drops to its knees, then topples; corpse:
//    lies where it fell, sinking;
//  - rise: claws up out of the ground;
//  - dormant (for the gas station's authored mutant): crouched and folded
//    over, twitching; wake: unfolds to its full height (z.timer of
//    look.wakeSeconds).
// Its weak spot, a throbbing raw sac on its back (8x damage), glows in the
// dark (and catches the bloom); it goes dark when it dies.

import * as THREE from 'three';
import { buildMutantGeometry, buildMutantBones, JOINTS } from './mutantModel.js';
import { buildPerson, hasPerson } from './people.js';
import { growths, pluck, PrickleMesh } from './prickles.js';
import { softTorch } from './torchSoft.js';

const BONES = JOINTS.length;
// A pose: x, y, z rotations per bone, then the root's drop and its slide
// back (a fallen body is pulled back over its own spot).
const ROOT_Y = BONES * 3;
const ROOT_Z = BONES * 3 + 1;
const POSE_SIZE = BONES * 3 + 2;
const B = Object.fromEntries(JOINTS.map(([name], i) => [name, i]));

const WHOLE = { grown: 1, snapped: 0, hitAt: null };
const TMP = new THREE.Vector3();
const OUT = new THREE.Vector3();

const GLOW_VERTEX = /* glsl */ `
  attribute vec2 aGlow;
  varying vec2 vGlow;
`;

const GLOW_FRAGMENT = /* glsl */ `
  varying vec2 vGlow;
  uniform vec3 uSpotColor;
  uniform float uSpot;
  uniform vec3 uEyeColor;
  uniform vec3 uThermalNear;
`;

export class MutantRenderer {
  constructor(mutantConfig, zombieConfig) {
    this.cfg = mutantConfig;
    this.zombieCfg = zombieConfig;
  }

  init(scene) {
    const c = this.cfg;
    const look = c.look;
    this.scene = scene;
    this.thermalNear = new THREE.Vector3(1, 0, 1);
    // Dark, as the zombies' sprites are (the torch blows out anything light).
    this.base = new THREE.Color();
    this.flashColour = new THREE.Color(...look.hitFlash);
    this.time = 0;
    this.tmpPose = new Float32Array(POSE_SIZE);
    this.prickles = new PrickleMesh(scene, c.prickles, c.poolSize * 70 + c.prickles.pool);
    this.build();
  }

  // The bodies: sculpted, once the file's here; else the old ones.
  build() {
    const c = this.cfg;
    const look = c.look;
    this.clear();
    const k = c.height / look.modelHeight;
    this.body = hasPerson('prickle') ? buildPerson('prickle', { height: 1.7 * k }) : null;
    if (this.body) {
      this.geometry = this.body.geometry;
      this.growths = growths(this.body.header, this.body.joints, k, c.prickles.look);
      const at = ([x, y, z, r]) => new THREE.Vector4(x * k, y * k, z * k, r * k);
      this.sore = at(this.body.header.sore);
      this.eyes = this.body.header.eyes.map(at);
    } else {
      this.geometry = buildMutantGeometry(look).geometry;
      this.geometry.scale(1, k, 1);
    }
    if (this.body) this.base.fromArray(look.sculpted);
    else this.base.setScalar(look.albedo);
    this.pool = Array.from({ length: c.poolSize }, () => (this.body ? this.makeSculpted(this.scene) : this.makeOne(this.scene)));
    this.meshes = this.pool.map((m) => m.mesh);
    if (this.thermal) this.setThermal(...this.thermal);
  }

  clear() {
    for (const one of this.pool ?? []) {
      one.mesh.removeFromParent();
      one.mesh.skeleton.dispose();
      one.material.dispose();
    }
    if (this.geometry && !this.body) this.geometry.dispose();
  }

  // One of the sculpted ones. Its sore back and its eyes glow by where they are on it.
  makeSculpted(scene) {
    const c = this.cfg;
    const { joints, inverses, map } = this.body;
    const list = JOINTS.map(([name]) => Object.assign(new THREE.Bone(), { name }));
    JOINTS.forEach(([name, parent], i) => {
      list[i].position.copy(joints[name].p);
      if (!parent) return;
      list[i].position.sub(joints[parent].p);
      list[B[parent]].add(list[i]);
    });
    const material = new THREE.MeshLambertMaterial({ map });
    const uniforms = {
      uSpotColor: { value: new THREE.Color(c.weakSpot.color) },
      uSpot: { value: 1 },
      uEyeColor: { value: new THREE.Color(c.look.eyesLit) },
      uEyes: { value: 1 },
      uThermalNear: { value: this.thermalNear },
      uSore: { value: this.sore },
      uEyeAt: { value: this.eyes },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      softTorch(shader, { knee: 0.12, top: 0.42, spread: 1.2 });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec4 uSore, uEyeAt[2];\nuniform vec3 uSpotColor, uEyeColor, uThermalNear;\nuniform float uSpot, uEyes;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance *= mix(uThermalNear.x, 1.0, smoothstep(uThermalNear.y, uThermalNear.z, length(vViewPosition)));
          float sore = 1.0 - smoothstep(0.55, 1.05, length(vRest - uSore.xyz) / uSore.w);
          totalEmissiveRadiance += uSpotColor * uSpot * sore * (0.1 + 2.4 * pow(diffuseColor.r * 3.0, 1.6));
          float eye = max(step(length(vRest - uEyeAt[0].xyz), uEyeAt[0].w * 1.06), step(length(vRest - uEyeAt[1].xyz), uEyeAt[1].w * 1.06));
          totalEmissiveRadiance += uEyeColor * uEyes * eye;`,
        );
    };
    material.customProgramCacheKey = () => 'prickle-zombie';
    const mesh = new THREE.SkinnedMesh(this.geometry, material);
    mesh.add(list[0]);
    mesh.bind(new THREE.Skeleton(list, inverses), new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, material, uniforms, bones: list, root: list[0] };
  }

  // One mutant's mesh: its skeleton and its own material.
  makeOne(scene) {
    const c = this.cfg;
    const { root, list } = buildMutantBones();
    // Bones are in model units: stretched to the configured height with the geometry.
    for (const b of list) b.position.y *= c.height / c.look.modelHeight;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const uniforms = {
      uSpotColor: { value: new THREE.Color(c.weakSpot.color) },
      uSpot: { value: 1 },
      uEyeColor: { value: new THREE.Color(c.look.eyesGlow) },
      uThermalNear: { value: this.thermalNear },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${GLOW_VERTEX}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLOW_FRAGMENT}`)
        // The spot is raw, wet and dark where it doesn't glow.
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - vGlow.x * 0.7;')
        .replace(
          '#include <emissivemap_fragment>',
          // Session 10b: the heat scope's glow fades up close; the spot and eyes glow on top.
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(uThermalNear.x, 1.0, smoothstep(uThermalNear.y, uThermalNear.z, length(vViewPosition)));\ntotalEmissiveRadiance += vGlow.x * uSpotColor * uSpot + vGlow.y * uEyeColor;',
        );
    };
    material.customProgramCacheKey = () => 'mutant-skinned';
    const mesh = new THREE.SkinnedMesh(this.geometry, material);
    mesh.add(root);
    mesh.bind(new THREE.Skeleton(list));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // posed every frame; at most four
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, material, uniforms, bones: list, root };
  }

  // zombies: the whole pool; only active mutants are drawn. flying: the prickles off it (combat/FlyingPrickles.js).
  update(zombies, dt = 0, flying = null) {
    const c = this.cfg;
    if (!this.body && hasPerson('prickle')) this.build();
    this.prickles.begin();
    const w = c.weakSpot;
    this.time += dt;
    const throb = w.pulseMin + (1 - w.pulseMin) * (0.5 + 0.5 * Math.sin(this.time * w.pulseSpeed * Math.PI * 2));
    let n = 0;
    for (const z of zombies) {
      if (!z.active || z.kind !== 'mutant' || z.siege || z.tier === 'abstract' || n >= this.pool.length) continue; // M6: abstract ones have no mesh; a Hollow has its own (HollowRenderer)
      const one = this.pool[n++];
      this.pose(one, z, dt);
      const dead = z.state === 'dying' || z.state === 'corpse';
      one.uniforms.uSpot.value = dead ? 0 : throb; // the spot goes dark once it's dead
      const f = z.flash > 0 ? z.flash / this.zombieCfg.hitFlashSeconds : 0;
      one.material.color.copy(this.base).lerp(this.flashColour, this.body ? f * 0.4 : f);
      // Rising, burrowing and corpses sink by up to the body's height (lying down, less).
      const depth = dead ? c.look.lyingDepth : z.height;
      one.mesh.position.set(z.x, z.y - z.sink * depth + (z.air ?? 0), z.z);
      one.mesh.rotation.set(0, z.facing, 0);
      one.mesh.visible = true;
      if (this.body) this.bristle(one, z, dt, dead, flying);
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].mesh.visible = false;
    if (flying) this.prickles.loose(flying.list);
    this.prickles.end();
  }

  // Its prickles: how far they stand, which are gone.
  bristle(one, z, dt, dead, flying) {
    const l = this.cfg.prickles.look;
    const mv = z.state === 'move' ? z.move : null;
    let want = l.calm;
    if (dead || z.state === 'dormant') want = 0;
    else if (mv?.kind === 'throw') want = mv.phase === 'windup' ? 1 : l.fighting;
    else if (mv || z.state === 'attack' || z.state === 'wake' || z.charging) want = l.fighting;
    else if (z.mode === 'chase') want = l.chasing;
    if (!z.barbs || z.barbs.life !== z.life) z.barbs = { life: z.life, stand: want, off: new Set() };
    const b = z.barbs;
    b.stand += (want - b.stand) * Math.min(1, dt * (want > b.stand ? 9 : 3));
    one.uniforms.uEyes.value = dead ? 0 : z.state === 'dormant' ? 0.35 : 1;
    one.mesh.updateMatrixWorld(true);
    const p = z.prickles ?? WHOLE;
    for (const i of pluck(this.growths, one.bones, p, b.off)) {
      const g = this.growths[i];
      if (!flying || (g.kind === 'arm' && p.grown < 0.4)) continue;
      const at = TMP.copy(g.at).applyMatrix4(one.bones[g.bone].matrixWorld);
      const out = OUT.set(0, 1, 0).applyQuaternion(g.out).transformDirection(one.bones[g.bone].matrixWorld);
      flying.chip(at.x, at.y, at.z, out.x, out.y, out.z, g.long * 0.85, g.thick);
    }
    this.prickles.body(this.growths, one.bones, p, b.stand, b.off, this.time);
  }

  // Blend the mutant's pose (kept on it, so it follows that zombie) toward
  // the one its state wants, and set the bones.
  pose(one, z, dt) {
    const target = this.tmpPose;
    target.fill(0);
    this.targetPose(z, target);
    if (!z.mutantPose) z.mutantPose = Float32Array.from(target);
    const cur = z.mutantPose;
    const k = Math.min(1, dt * this.cfg.look.poseRate);
    for (let i = 0; i < POSE_SIZE; i++) cur[i] += (target[i] - cur[i]) * k;
    for (let i = 0; i < BONES; i++) one.bones[i].rotation.set(cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2]);
    one.root.position.y = cur[ROOT_Y];
    one.root.position.z = cur[ROOT_Z];
  }

  // ---- poses (radians; + x swings a hanging limb back, a torso forward) -------------------

  targetPose(z, p) {
    const zc = this.zombieCfg;
    const t = this.time + (z.lookSeed ?? 0) * 1.7; // each one breathes out of step
    const set = (bone, x = 0, y = 0, zr = 0) => {
      const i = B[bone] * 3;
      p[i] = x;
      p[i + 1] = y;
      p[i + 2] = zr;
    };
    const add = (bone, x = 0, y = 0, zr = 0) => {
      const i = B[bone] * 3;
      p[i] += x;
      p[i + 1] += y;
      p[i + 2] += zr;
    };
    switch (z.state) {
      case 'walk': {
        this.poseWalk(z, p, set, add, t);
        break;
      }
      case 'attack': {
        this.poseIdle(t, set);
        const up = ease(Math.min(1, z.timer / z.attackWindup));
        const down = z.struck ? Math.min(1, (z.timer - z.attackWindup) / this.cfg.look.slamSeconds) : 0;
        // Wind-up: rear back, the club up overhead, the wasted arm out for balance.
        set('shoulderR', -2.7 * up + 2.3 * down, 0, -0.25 * up);
        set('elbowR', -0.5 * up + 0.4 * down);
        set('chest', -0.3 * up + 0.75 * down);
        set('spine', -0.15 * up + 0.35 * down);
        set('neck', -0.1 * up + 0.2 * down);
        set('head', -0.2 * up + 0.4 * down);
        set('shoulderL', -0.6 * up, 0, 0.5 * up);
        set('elbowL', -0.4 * up);
        set('hipR', -0.35 * up);
        set('kneeR', 0.25 * up);
        set('hipL', 0.15 * up);
        break;
      }
      case 'move':
        this.poseMove(z, p, set, add, t);
        break;
      case 'stagger':
        this.poseIdle(t, set);
        set('chest', -0.4);
        set('spine', -0.15);
        set('head', -0.45, 0, 0.2);
        set('shoulderR', 0.2, 0, -0.5);
        set('shoulderL', 0.3, 0, 0.6);
        set('hipL', 0.25);
        set('kneeL', 0.2);
        break;
      case 'dying':
      case 'corpse': {
        const k = z.state === 'corpse' ? 1 : Math.min(1, z.timer / zc.deathSeconds);
        this.poseFall(k, set, p);
        break;
      }
      case 'rise': {
        // Clawing up out of the ground, arms reaching.
        this.poseIdle(t, set);
        set('shoulderR', -2.2 + Math.sin(t * 6) * 0.25, 0, -0.3);
        set('shoulderL', -2.5 + Math.sin(t * 7 + 1) * 0.3, 0, 0.3);
        set('elbowL', -0.4 + Math.sin(t * 9) * 0.3);
        set('chest', -0.2 + Math.sin(t * 5) * 0.08);
        set('head', -0.5);
        break;
      }
      case 'dormant':
        this.poseDormant(t, set, p);
        break;
      case 'wake': {
        // Unfolding from the crouch to its full height, with a jerk.
        const k = Math.min(1, z.timer / this.cfg.look.wakeSeconds);
        const a = new Float32Array(POSE_SIZE);
        const b = new Float32Array(POSE_SIZE);
        this.poseDormant(t, makeSetter(a), a);
        this.poseIdle(t, makeSetter(b));
        const e = ease(Math.min(1, k * 1.15)) + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.12; // a little overshoot
        for (let i = 0; i < POSE_SIZE; i++) p[i] = a[i] + (b[i] - a[i]) * e;
        if (k < 0.6) add('head', 0, Math.sin(t * 23) * 0.15 * (1 - k), Math.sin(t * 17) * 0.2 * (1 - k));
        break;
      }
      default:
        this.poseIdle(t, set);
        break;
    }
  }

  // Nov 16: its moves (ai/mutantMoves.js): z.move { kind, phase, t, windup }.
  poseMove(z, p, set, add, t) {
    const mv = z.move;
    this.poseIdle(t, set);
    if (!mv) return;
    const m = this.cfg.moves;
    const spec = m?.[mv.kind] ?? {};
    const wind = mv.phase === 'windup' ? ease(Math.min(1, mv.t / mv.windup)) : 1;
    const struck = mv.phase !== 'windup';
    const after = mv.phase === 'strike' ? Math.min(1, mv.t / (this.cfg.look.slamSeconds * 1.5)) : struck ? 1 : 0;
    const settle = mv.phase === 'recover' ? Math.min(1, mv.t / (spec.recover ?? m?.recover ?? 0.8)) : mv.phase === 'chain' ? 0.3 : 0;
    const k = (v) => v * (1 - settle);
    switch (mv.kind) {
      case 'slam': {
        // As the old swipe: the club overhead, then down into the ground in front, the body following.
        const up = struck ? 1 - after : wind;
        const down = struck ? after : 0;
        set('shoulderR', k(-2.8 * up + 2.4 * down), 0, k(-0.25 * up));
        set('elbowR', k(-0.6 * up + 0.3 * down));
        set('chest', k(-0.35 * up + 0.85 * down));
        set('spine', k(-0.2 * up + 0.45 * down));
        set('head', k(-0.25 * up + 0.4 * down));
        set('shoulderL', k(-0.7 * up), 0, k(0.6 * up));
        set('hipR', k(-0.4 * up - 0.5 * down));
        set('kneeR', k(0.3 * up + 0.6 * down));
        set('hipL', k(0.2 * up + 0.3 * down));
        p[ROOT_Y] = k(-0.25 * down);
        break;
      }
      case 'backhand': {
        // The club drawn across its body to the left, then flung out wide to the right.
        const draw = struck ? 1 - after : wind;
        const fling = struck ? after : 0;
        set('chest', k(0.15 * draw), k(0.9 * draw - 1.1 * fling), 0);
        set('spine', 0, k(0.35 * draw - 0.5 * fling), 0);
        set('shoulderR', k(-1.4 * draw - 1.3 * fling), k(0.9 * draw - 0.4 * fling), k(0.9 * draw - 1.4 * fling));
        set('elbowR', k(-1.2 * draw - 0.1 * fling));
        set('shoulderL', k(-0.5 * fling), 0, k(0.8 * fling));
        set('head', 0, k(0.5 * draw - 0.6 * fling), 0);
        set('hipL', k(-0.3 * draw));
        set('kneeL', k(0.35 * draw));
        p[ROOT_Y] = k(-0.12 * draw);
        break;
      }
      case 'spin': {
        // Wound up (twisted, low), then arms flung out wide as it spins; dizzy, swaying, arms hanging.
        if (mv.phase === 'windup') {
          set('chest', 0.3 * wind, 1.0 * wind, 0);
          set('spine', 0.2 * wind, 0.6 * wind, 0);
          set('shoulderR', -0.6 * wind, 0, 0.8 * wind);
          set('shoulderL', -0.4 * wind, 0, -0.6 * wind);
          set('hipL', -0.5 * wind);
          set('hipR', -0.5 * wind);
          set('kneeL', 0.7 * wind);
          set('kneeR', 0.7 * wind);
          p[ROOT_Y] = -0.25 * wind;
        } else if (mv.phase === 'spin') {
          set('shoulderR', -0.3, 0, -1.5);
          set('elbowR', -0.1);
          set('shoulderL', -0.2, 0, 1.4);
          set('chest', -0.15, -0.3, 0);
          set('head', 0.2, 0, 0.3);
          const s = mv.t * 18;
          set('hipL', -0.4 * Math.sin(s));
          set('hipR', 0.4 * Math.sin(s));
          p[ROOT_Y] = -0.08;
        } else {
          const sway = Math.sin(t * 5);
          set('chest', 0.25, 0.2 * sway, 0.25 * sway);
          set('spine', 0.15, 0, 0.15 * sway);
          set('head', 0.5, 0.4 * Math.sin(t * 3.3), 0.4 * sway);
          set('shoulderR', 0.2, 0, -0.2);
          set('shoulderL', 0.3, 0, 0.2);
          set('kneeL', 0.25);
          set('kneeR', 0.15);
          p[ROOT_Y] = -0.08;
        }
        break;
      }
      case 'throw': {
        // Down into a hunch, the bad arm drawn right back across it, shaking with it; then whipped round and out.
        const back = struck ? Math.max(0, 1 - after * 1.6) : wind;
        const whip = struck ? after : 0;
        const shiver = struck ? 0 : Math.sin(this.time * 47) * 0.05 * wind;
        set('hips', k(0.22 * back));
        set('spine', k(0.3 * back + 0.1 * whip), k(0.35 * back - 0.45 * whip));
        set('chest', k(0.42 * back + 0.15 * whip) + shiver, k(0.7 * back - 0.95 * whip), shiver);
        set('head', k(-0.55 * back) + shiver, k(-0.75 * back + 0.7 * whip), 0);
        set('shoulderR', k(-1.15 * back - 1.35 * whip) + shiver, k(0.75 * back - 0.2 * whip), k(0.7 * back - 0.75 * whip));
        set('elbowR', k(-1.0 * back - 0.1 * whip));
        set('shoulderL', k(0.45 * back - 0.6 * whip), 0, k(0.5 * back + 0.5 * whip));
        set('elbowL', k(-0.7 * back));
        set('hipL', k(-0.75 * back - 0.5 * whip));
        set('kneeL', k(0.8 * back + 0.5 * whip));
        set('hipR', k(-0.45 * back + 0.3 * whip));
        set('kneeR', k(0.7 * back + 0.15 * whip));
        p[ROOT_Y] = k(-0.16 * back - 0.05 * whip);
        break;
      }
      case 'leap': {
        if (mv.phase === 'windup') {
          // Down low, the club cocked back, coiled.
          set('hips', 0.6 * wind);
          set('hipL', -1.5 * wind);
          set('hipR', -1.4 * wind);
          set('kneeL', 1.9 * wind);
          set('kneeR', 1.8 * wind);
          set('ankleL', -0.4 * wind);
          set('ankleR', -0.4 * wind);
          set('chest', 0.3 * wind);
          set('shoulderR', 0.9 * wind, 0, -0.3 * wind);
          set('shoulderL', 0.7 * wind, 0, 0.4 * wind);
          set('head', -0.5 * wind);
          p[ROOT_Y] = -0.5 * wind;
        } else if (mv.phase === 'air') {
          // Tucked, the club raised over its head to bring it down as it lands.
          set('hipL', -1.2);
          set('hipR', -0.9);
          set('kneeL', 1.4);
          set('kneeR', 1.1);
          set('chest', -0.2);
          set('shoulderR', -2.9, 0, -0.2);
          set('elbowR', -0.4);
          set('shoulderL', -1.6, 0, 0.6);
          set('head', -0.3);
        } else {
          // Landed: crouched over the club, driven into the ground.
          set('hipL', k(-1.3));
          set('hipR', k(-1.1));
          set('kneeL', k(1.6));
          set('kneeR', k(1.4));
          set('chest', k(0.8));
          set('spine', k(0.4));
          set('shoulderR', k(-0.4), 0, k(-0.1));
          set('shoulderL', k(-0.2), 0, k(0.7));
          set('head', k(0.3));
          p[ROOT_Y] = k(-0.45);
        }
        break;
      }
      default:
        break;
    }
  }

  // Standing: breathing heavily, the head lolling.
  poseIdle(t, set) {
    const breath = Math.sin(t * 1.6);
    // Dec 23: the sculpted one stoops, as in the picture: its head pushed forward, low between its shoulders.
    const stoop = this.body ? this.cfg.look.stoop : 0;
    set('spine', 0.02 * breath + stoop * 0.5);
    set('chest', 0.04 * breath + stoop * 0.5);
    set('neck', 0.05 * Math.sin(t * 0.7) + stoop * 0.4);
    set('head', 0.04 * Math.sin(t * 0.9) - stoop * 1.2, 0.18 * Math.sin(t * 0.4), 0.06 * Math.sin(t * 0.55));
    set('shoulderR', 0.05 * Math.sin(t * 1.6 + 1) - stoop, 0, -0.04);
    set('shoulderL', 0.06 * Math.sin(t * 1.3) - stoop, 0, 0.05);
    set('elbowL', -0.15);
  }

  // Walking (a lurching limp) or charging (low, galloping on the club).
  poseWalk(z, p, set, add, t) {
    const zc = this.zombieCfg;
    const charge = Boolean(z.charging);
    const s = z.walked * zc.walkFrameRate * Math.PI;
    const amp = charge ? 0.75 : 0.45;
    const lean = charge ? this.cfg.charge.lean + 0.15 : 0.1;
    const sin = Math.sin(s);
    const stoop = this.body && !charge ? this.cfg.look.stoop : 0;
    // The hips lean, so the legs lean back by as much to stay under it.
    set('hips', lean, sin * 0.12, sin * 0.09);
    set('hipL', -sin * amp - lean);
    set('hipR', sin * amp * 0.8 - lean); // the limp: the right leg swings short
    set('kneeL', (0.5 + 0.5 * Math.sin(s - 1.2)) * amp * 1.5);
    set('kneeR', (0.5 + 0.5 * Math.sin(s + Math.PI - 1.2)) * amp * 1.3);
    set('ankleL', -0.2 * sin);
    set('ankleR', 0.2 * sin);
    set('spine', 0.05 + stoop * 0.5, -sin * 0.06);
    set('chest', charge ? 0.2 : 0.05 + stoop * 0.5, -sin * 0.12, -sin * 0.05);
    set('neck', charge ? -0.35 : -0.05 + stoop * 0.4);
    set('head', 0.06 * Math.sin(2 * s) - (charge ? 0.2 : stoop * 1.2), 0.08 * Math.sin(t * 0.5));
    if (charge) {
      // The club reaches forward and pounds the ground like a gorilla's knuckles.
      set('shoulderR', -0.6 - sin * 0.55, 0, -0.15);
      set('elbowR', -0.25);
    } else {
      set('shoulderR', -sin * 0.3 - stoop, 0, -0.05);
      set('elbowR', -0.1);
    }
    set('shoulderL', sin * 0.4 - stoop, 0, 0.08);
    set('elbowL', -0.25 - Math.max(0, sin) * 0.3);
    // Bobbing down as each foot lands (a heavy body).
    p[ROOT_Y] = -Math.abs(Math.cos(s)) * (charge ? 0.1 : 0.06);
  }

  // Killed: drops to its knees, then topples forward and over (k 0..1).
  poseFall(k, set, p) {
    const a = ease(Math.min(1, k / 0.45));
    const b = ease(Math.max(0, (k - 0.45) / 0.55));
    set('hipL', -1.35 * a);
    set('hipR', -1.25 * a);
    set('kneeL', 2.2 * a);
    set('kneeR', 2.1 * a);
    set('chest', 0.3 * a + 0.2 * b);
    set('spine', 0.1 * a);
    set('head', 0.4 * a, 0, 0.3 * b);
    set('shoulderR', 0.2 * a - 0.9 * b, 0, -0.3 * b);
    set('shoulderL', 0.3 * a - 1.2 * b, 0, 0.5 * b);
    set('elbowL', -0.5 * b);
    // Toppling about its knees: the root (at its feet) tips forward and to its club side.
    set('root', b * 1.25, 0, -b * 0.45);
    p[ROOT_Y] = -0.42 * a;
    p[ROOT_Z] = -0.75 * b;
  }

  // Crouched and folded right over, the arms hanging to the floor; now
  // and then a twitch (the head, the fingers).
  poseDormant(t, set, p) {
    const twitch = (k, size) => snap(t, this.cfg.look.twitchesPerSecond, k) * size;
    set('hips', 0.9);
    set('hipL', -2.2);
    set('hipR', -2.1);
    set('kneeL', 2.45);
    set('kneeR', 2.4);
    set('ankleL', -0.5);
    set('ankleR', -0.5);
    set('spine', 0.35 + 0.02 * Math.sin(t * 1.2));
    set('chest', 0.4 + 0.03 * Math.sin(t * 1.2));
    set('neck', 0.3);
    set('head', 0.4 + twitch(1, 0.25), twitch(2, 0.5), twitch(3, 0.4));
    set('shoulderR', -1.45, 0, -0.2);
    set('elbowR', -0.3);
    set('shoulderL', -1.55 + twitch(4, 0.15), 0, 0.25);
    set('elbowL', -0.5 + twitch(5, 0.6));
    p[ROOT_Y] = -0.6;
  }

  // Session 10b: through the heat scope it glows white-hot.
  // t: config.viewModel.thermal (the glow fades up close: Aaron).
  setThermal(on, t) {
    this.thermal = [on, t];
    for (const one of this.pool) one.material.emissive.setScalar(on ? t.glow : 0);
    this.thermalNear.set(on ? t.nearGlow : 1, t.nearMetres, t.farMetres);
  }

  dispose() {
    this.clear();
    this.prickles.dispose();
  }
}

// A pose setter writing into array a.
function makeSetter(a) {
  return (bone, x = 0, y = 0, z = 0) => {
    const i = B[bone] * 3;
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
  };
}

function ease(x) {
  return x * x * (3 - 2 * x);
}

// A twitch: now and then a quick jerk to a new angle (-1..1) and back.
// Cosmetic (hashed from the time).
function snap(t, rate, key) {
  const x = t * rate + key * 0.37;
  const i = Math.floor(x);
  const f = x - i;
  const h = Math.sin(i * 12.9898 + key * 78.233) * 43758.5453;
  const r = h - Math.floor(h);
  if (r < 0.6) return 0; // most moments, still
  return Math.sin(Math.min(1, f * 4) * Math.PI) * (r * 2 - 1.6);
}
