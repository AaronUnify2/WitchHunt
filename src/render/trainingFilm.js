// The programme's training film (Dec 24; Aaron's idea, script and voice; docs/MEDIA_PLAN.md): how the men at Site GZ
// welcome their own, in a late-90s corporate video, before a new run's cold open. Everybody smiles at the lens a second
// too long. Nobody on it knows there's anything wrong; Ellen's the one who isn't smiling.
//
//  - Its sets and props are made ahead of time (tools/rooms/training.py, public/rooms/training.*), its people too
//    (tools/people/staff.py; Ellen's her own). This stands them in it and works them.
//  - Everything's worked out from the film's own time and the cues (the actor's `cues`: when each line begins), so it's
//    retimed by changing them, and can be run to any moment.
//  - Two parts, an actor each (kind 'training'): `inside`, the hall and the review on a stage of their own, lit by their
//    own paint; and `outside`, in the real clearing at Ground Zero by day: the man at the wall, the array, the ribbon.
//
// Its frame, both parts: x right, y up from the floor, z toward the camera.

import * as THREE from 'three';
import { buildRoom } from './rooms.js';
import { buildPerson } from './people.js';
import { FilmActor } from './filmActor.js';
import { filmGroup } from './filmFiles.js';
import { config } from '../config.js';

const ID = 'training';
export const STAFF = ['staff1', 'staff2', 'staff3'];
export const FILES = { rooms: [ID], people: STAFF }; // (Ellen's always here)
export const SHOTS = ['air', 'agent', 'wall', 'array', 'hall', 'ellen', 'review', 'basket', 'phone', 'ribbon', 'cut'];

const tall = (id) => (config.people[id] ?? config.family.people[id]).height;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => {
  const k = clamp((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
};

// Which shot time t is in. Each begins on its line, or a moment before (the cues; tests hold cutscenes.json's camera to it).
export function shotStarts(c) {
  return {
    air: 0, agent: c.why - 0.15, wall: c.thin - 0.15, array: c.array - 0.2, hall: c.singing - 0.6, ellen: c.singing + 0.55,
    review: c.review - 0.2, basket: c.thank - 0.1, phone: c.voice - 0.6, ribbon: c.tomorrow - 0.2, cut: c.snip - 1.55,
  };
}
export function shotAt(t, cues) {
  const starts = shotStarts(cues);
  let at = 'air';
  for (const s of SHOTS) if (t >= starts[s]) at = s;
  return at;
}

// The air where he puts his hand on it: pressed in, and rings going out from it (0..1 pressed; seconds since).
export function dentAt(t, cues) {
  const on = cues.thin + 1.35;
  return { press: ease(t, on, on + 0.35), since: Math.max(0, t - on) };
}

// Indoors: a bright, flat, even light, a little from the front and above. (Its own: no lamp of the world's.)
function insideMaterial(map, vertexColors) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors, fog: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFilmN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\nvFilmN = mat3( modelMatrix ) * objectNormal;\n#else\nvFilmN = mat3( modelMatrix ) * normal;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFilmN;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 fn = normalize( vFilmN );
      diffuseColor.rgb *= vec3( 0.62, 0.63, 0.66 ) + vec3( 0.60, 0.57, 0.50 ) * max( 0.0, dot( fn, normalize( vec3( -0.45, 0.75, 0.70 ) ) ) ) + vec3( 0.10, 0.13, 0.16 ) * max( 0.0, dot( fn, normalize( vec3( 0.9, 0.2, 0.3 ) ) ) );`,
    );
  };
  m.customProgramCacheKey = () => 'training-inside';
  return m;
}

// The dent: rings pushed into nothing, seen by the light they turn: bright on one side of each, dark on the other.
function dentMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uPress: { value: 0 }, uSince: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uPress;
      uniform float uSince;
      void main() {
        float r = length( vP );
        vec2 d = vP / max( r, 1e-4 );
        // How steep it is there: the hollow under his hand, then the rings, slowing and dying as they go out.
        float hollow = 5.2 * ( r / 0.17 ) * exp( -r * r / ( 2.0 * 0.17 * 0.17 ) );
        float front = 0.62 * sqrt( uSince ) + 0.05;
        float ring = 2.6 * sin( ( r - front ) * 34.0 ) * exp( -pow( ( r - front ) / 0.20, 2.0 ) ) * exp( -uSince * 0.55 );
        float slope = ( hollow + ring ) * uPress;
        float lit = slope * dot( d, normalize( vec2( -0.55, 0.83 ) ) ) * 0.17;
        float a = clamp( abs( lit ), 0.0, 0.62 ) * smoothstep( 1.25, 0.7, r );
        gl_FragColor = vec4( lit < 0.0 ? vec3( 0.97, 1.0, 1.0 ) : vec3( 0.05, 0.10, 0.10 ), a );
        #include <colorspace_fragment>
      }`,
  });
}

// A soft shade on the ground under what stands on it (nothing out there throws one of its own).
function shade(rx, rz) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext?.('2d');
  if (g?.createRadialGradient) {
    const k = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    k.addColorStop(0, 'rgba(10,14,8,0.62)');
    k.addColorStop(0.55, 'rgba(10,14,8,0.36)');
    k.addColorStop(1, 'rgba(10,14,8,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, 64, 64);
  }
  const map = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.y = 0.06;
  m.renderOrder = 1;
  return m;
}

// The grass it all stood on, three weeks ago: mown, green, and gone at its edge into the clearing's own ground.
function lawn() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext?.('2d');
  if (g?.createImageData) {
    const im = g.createImageData(512, 512);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 512 * 512; i++) {
      const x = (i % 512) / 512 - 0.5;
      const y = Math.floor(i / 512) / 512 - 0.5;
      const mown = Math.sin(x * 150) > 0 ? 1.07 : 0.95;
      const v = mown * (0.72 + 0.5 * rnd());
      im.data.set([92 * v, 132 * v, 52 * v, 255 * clamp((0.5 - Math.hypot(x, y) - 0.05 * rnd()) * 9)], i * 4);
    }
    g.putImageData(im, 0, 0);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(48, 48, 48, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }));
  m.position.set(0, 0, -9); // (laid on the ground by `lay`)
  return m;
}

// The array: where each dish stands from the clearing's middle. (All of them look at the ground.)
export const DISHES = [[-4.6, -4.5], [4.4, -5.2], [-0.4, -10.5], [-9.6, -11.5], [8.8, -12.0], [3.4, -17.5], [-5.4, -18.0]];

export const buildTrainingFilm = (spec) => filmGroup(FILES, (group) => assemble(group, spec));

function assemble(group, spec) {
  const cues = spec.cues;
  const outside = spec.part === 'outside';
  const set = buildRoom(ID, { pivots: 'own', soft: null });
  const { meshes } = set;
  const trash = [];
  const own = (x) => (trash.push(x), x);
  // Only this part's of the set is kept; the rest was only read.
  const mine = outside ? ['dish', 'blade1', 'blade2'] : ['room', 'glow', 'basket', 'notes', 'phone', 'pen', 'headset', 'reel'];
  for (const [name, m] of Object.entries(meshes)) if (!mine.includes(name)) m.removeFromParent();
  group.add(set.group);
  const paint = outside ? set.material : own(insideMaterial(set.material.map, true));
  if (outside) paint.fog = true;
  for (const name of mine) {
    const m = meshes[name];
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
    if (name !== 'glow') m.material = paint;
  }
  const more = (name, n) => {
    const all = [meshes[name]];
    while (all.length < n) {
      const m = new THREE.Mesh(meshes[name].geometry, meshes[name].material);
      m.frustumCulled = false;
      set.group.add(m);
      all.push(m);
    }
    return all;
  };

  const cast = {};
  for (const id of outside ? STAFF : [...STAFF, 'ellen']) {
    const body = buildPerson(id, { height: tall(id) });
    const m = own(outside ? new THREE.MeshLambertMaterial({ map: body.map }) : insideMaterial(body.map, false));
    if (outside) {
      m.emissiveMap = body.map;
      m.emissive.setScalar(0.30);
    }
    cast[id] = new FilmActor(body, m, group);
  }
  // A thing worn or held: a place in a bone's own space.
  const at = new THREE.Matrix4();
  const wear = (obj, who, bone, x, y, z, turn = [0, 0, 0]) => {
    who.mesh.updateWorldMatrix(true, true);
    group.updateWorldMatrix(true, false);
    at.copy(group.matrixWorld).invert().multiply(who.bones[bone].matrixWorld).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z));
    at.decompose(obj.position, obj.quaternion, obj.scale);
    obj.visible = true;
  };

  return {
    film: outside ? outdoors() : indoors(),
    dispose: () => {
      set.dispose();
      for (const p of Object.values(cast)) p.mesh.skeleton.dispose();
      trash.forEach((x) => x.dispose());
    },
  };

  // ---- on the stage ---------------------------------------------------------------------------------

  function indoors() {
    const { staff1, staff2, staff3, ellen } = cast;
    const info = set.header;
    const [ex, ez] = info.ellen;
    const [f0, f1] = info.front;
    const reels = more('reel', info.reels.length);
    reels.forEach((m, i) => m.position.set(...info.reels[i]));
    const sets = more('headset', 3);
    const { phone, pen, basket, notes } = meshes;
    phone.position.set(f0[0] + 0.40, 0.75, f0[1] + 0.12);
    phone.rotation.y = -0.12;
    // Where the head's middle between the ears is, over the head's joint.
    const ears = (who) => [0, 0.075 * (who === ellen ? 1 : 1.04), 0.0];
    const listening = (who, i, x, z, dy = 0) => {
      who.sit(x, 0.5, z, 0);
      who.set('spine', 0.05);
      who.set('head', dy, 0, 0);
      wear(sets[i], who, 'head', ...ears(who));
    };
    const ear = new THREE.Vector3();
    const folded = (who, x, z, y = 0.80) => {
      who.reach('L', x + 0.06, y, z, [0.45, -1, -0.35]);
      who.reach('R', x - 0.06, y + 0.01, z + 0.03, [-0.45, -1, -0.35]);
      who.hand('L', [-1, -0.05, 0.35], [0, -1, 0]);
      who.hand('R', [1, -0.05, 0.35], [0, -1, 0]);
    };

    return (t) => {
      const shot = shotAt(t, cues);
      group.visible = ['hall', 'ellen', 'review', 'basket', 'phone'].includes(shot);
      if (!group.visible) return;
      const hall = shot !== 'review';
      const after = shot === 'basket' || shot === 'phone'; // (she's not come back)
      for (const p of Object.values(cast)) p.mesh.visible = false;
      for (const h of sets) h.visible = false;
      reels.forEach((m, i) => (m.rotation.z = -t * (0.9 + 0.17 * (i % 2)) - i));
      basket.visible = after;
      notes.visible = pen.visible = !after;
      const breath = Math.sin(t * 1.5) * 0.006;
      if (shot === 'review') {
        // Four of them at the table. Three are delighted.
        const [a, b, c, d] = info.seats.map((x) => x + info.table);
        const nod = 0.07 * ease(t, cues.review + 1.3, cues.review + 1.6) * (1 - ease(t, cues.review + 1.7, cues.review + 2.1));
        for (const [who, x, turn] of [[staff1, a, 0.10], [staff3, b, 0.03], [staff2, c, -0.03]]) {
          who.sit(x, 0.5, -0.56, 0);
          who.set('spine', 0.06 + breath);
          who.set('head', (who === staff3 ? nod : 0) - 0.02, turn, who === staff2 ? 0.07 : 0);
          folded(who, x, 0.0, 0.79);
        }
        // She looks along the table at them, then down at what she wrote.
        ellen.sit(d, 0.5, -0.56, 0);
        const down = ease(t, cues.review + 1.9, cues.review + 2.5);
        ellen.set('spine', 0.05 + breath);
        ellen.set('neck', 0.06 * down, lerp(-0.45, -0.05, down), 0);
        ellen.set('head', lerp(0.02, 0.34, down), lerp(-0.5, 0, down), 0);
        folded(ellen, d, -0.02, 0.86);
        return;
      }
      if (shot === 'basket') return; // her desk, and nobody at it
      // At the front, listening, and pleased with it.
      const ring = shot === 'phone';
      if (!ring) {
        listening(staff3, 0, f0[0], f0[1] - 0.60);
        staff3.set('head', -0.02, 0.10, -0.05);
        wear(sets[0], staff3, 'head', ...ears(staff3));
        staff3.reach('R', f0[0] - 0.22, 0.90, f0[1] + 0.02, [-1, -0.8, -0.3]);
        staff3.hand('R', [0.1, -0.3, 1], [0, -1, -0.2]);
        staff3.reach('L', f0[0] + 0.30, 0.79, f0[1] - 0.06, [1, -0.8, -0.3]);
        staff3.hand('L', [-0.5, -0.05, 1], [0, -1, 0]);
        listening(staff2, 1, f1[0], f1[1] - 0.60);
        staff2.set('head', 0, -0.10, 0.07);
        wear(sets[1], staff2, 'head', ...ears(staff2));
        folded(staff2, f1[0] - 0.05, f1[1] - 0.10, 0.79);
      } else {
        // It's ringing. He'd like to answer. She'd rather he didn't.
        const go = ease(t, cues.voice + 0.5, cues.voice + 1.5);
        const stop = ease(t, cues.answer - 0.55, cues.answer + 0.05);
        const press = ease(t, cues.answer + 0.1, cues.answer + 0.7);
        const px = phone.position.x;
        const pz = phone.position.z;
        staff3.sit(f0[0], 0.5, f0[1] - 0.60, 0);
        staff3.set('spine', 0.07 + breath);
        const look = ease(t, cues.voice + 0.2, cues.voice + 0.6) * (1 - ease(t, cues.answer, cues.answer + 0.35));
        staff3.set('neck', 0.05 * look, 0.22 * look, 0);
        staff3.set('head', 0.20 * look - 0.02, 0.26 * look, 0);
        const hx = lerp(f0[0] + 0.18, px - 0.06, go);
        const hy = lerp(lerp(0.80, 0.95, Math.sin(go * Math.PI * 0.62)), 0.815, press);
        const hz = lerp(f0[1] - 0.12, lerp(pz - 0.07, pz - 0.16, press), go);
        staff3.reach('L', hx, hy, hz, [1, -0.5, -0.6]);
        staff3.hand('L', [0.05, lerp(-0.15, 0, press), 1], [0, -1, 0]);
        staff3.reach('R', f0[0] - 0.24, 0.80, f0[1] - 0.08, [-1, -0.6, -0.4]);
        staff3.hand('R', [0.6, -0.05, 1], [0, -1, 0]);
        const sx = f0[0] + 0.86;
        staff2.sit(sx, 0.52, f0[1] - 0.56, -0.10);
        staff2.set('spine', 0.06 + breath, 0, 0.05 * stop);
        staff2.set('head', -0.01, 0.10, 0.09 * stop);
        const rx = lerp(sx - 0.16, hx + 0.035, stop);
        const ry = lerp(0.72, hy + 0.055, stop) + 0.10 * Math.sin(stop * Math.PI);
        staff2.reach('R', rx, ry, lerp(f0[1] - 0.12, hz - 0.055, stop), [-0.3, -0.8, -0.6]);
        staff2.hand('R', [-0.75, -0.2, 0.7], [0, -1, 0]);
        staff2.reach('L', sx + 0.16, 0.74, f0[1] - 0.10, [1, -0.6, -0.4]);
        staff2.hand('L', [-0.8, 0, 0.7], [0, -1, 0]);
      }
      if (ring) return;
      // At the back, writing. On "singing" her pen stops; and she listens.
      const stopped = ease(t, cues.singing + 0.95, cues.singing + 1.08);
      const up = ease(t, cues.singing + 1.6, cues.singing + 2.6);
      listening(ellen, 2, ex, ez - 0.60);
      ellen.set('spine', 0.16 - 0.06 * up);
      ellen.set('neck', 0.12 - 0.08 * up);
      ellen.set('head', lerp(0.38, 0.02, up), 0.10 * up, -0.05 * up);
      wear(sets[2], ellen, 'head', ...ears(ellen));
      const w = t - 0.02 * Math.sin(t * 3);
      const along = ((w * 0.09) % 0.13) * (1 - stopped) + 0.07 * stopped;
      const wobble = 1 - stopped;
      const wx = notes.position.x - 0.10 + along + 0.006 * Math.sin(w * 21) * wobble;
      const wz = notes.position.z + 0.06 + 0.005 * Math.sin(w * 27) * wobble;
      ellen.reach('R', wx - 0.05, 0.825, wz - 0.085, [-1, -0.7, -0.4]);
      ellen.hand('R', [0.35, -0.38, 0.9], [0.75, -0.65, 0]);
      pen.position.set(wx, 0.772, wz);
      pen.rotation.set(-0.62, 0, 0.42);
      const cup = ease(t, cues.singing + 1.7, cues.singing + 2.5); // her other hand goes to the cup on her ear
      ellen.mesh.updateWorldMatrix(true, true);
      ear.set(0.125, -0.115, 0.045).applyQuaternion(sets[2].quaternion).add(sets[2].position); // (her wrist, with her fingers on the cup)
      ellen.reach('L', lerp(ex + 0.24, ear.x, cup), lerp(0.79, ear.y, cup), lerp(ez - 0.13, ear.z, cup), [0.7, -1, 0.1]);
      ellen.hand('L', [lerp(-0.6, -0.16, cup), lerp(0, 1, cup), lerp(1, -0.12, cup)], [lerp(0, -1, cup), lerp(-1, -0.1, cup), 0]);
    };
  }

  // ---- in the clearing ------------------------------------------------------------------------------

  function outdoors() {
    const { staff1, staff2, staff3 } = cast;
    const dishes = more('dish', DISHES.length);
    const shades = [];
    const shadeAt = (x, z, rx, rz) => {
      const m = shade(rx, rz);
      m.position.x = x;
      m.position.z = z;
      own(m.geometry);
      own(m.material.map);
      own(m.material);
      group.add(m);
      shades.push(m);
      return m;
    };
    dishes.forEach((m, i) => {
      m.position.set(DISHES[i][0], 0, DISHES[i][1]);
      m.rotation.y = [0.5, -0.6, 0.1, 1.2, -1.3, -2.4, 2.6][i];
      m.userData.shade = shadeAt(DISHES[i][0] + Math.sin(m.rotation.y) * 1.75, DISHES[i][1] + Math.cos(m.rotation.y) * 1.75, 2.1, 2.1);
    });
    const feet = STAFF.map(() => shadeAt(0, 0, 0.55, 0.45));
    const grass = lawn();
    own(grass.geometry);
    own(grass.material.map);
    own(grass.material);
    group.add(grass);
    const dent = new THREE.Mesh(own(new THREE.CircleGeometry(1.25, 48)), own(dentMaterial()));
    dent.renderOrder = 3;
    group.add(dent);
    // The ribbon, two posts, and the scissors.
    const red = own(new THREE.MeshLambertMaterial({ color: 0xc01424, side: THREE.DoubleSide, emissive: 0x400408 }));
    const band = own(new THREE.PlaneGeometry(4.4, 0.13, 40, 1));
    for (let i = 0; i < band.attributes.position.count; i++) {
      const x = band.attributes.position.getX(i);
      band.attributes.position.setY(i, band.attributes.position.getY(i) - 0.05 * (1 - (x / 2.2) ** 2));
      band.attributes.position.setZ(i, 0.012 * Math.sin(x * 9));
    }
    band.computeVertexNormals();
    const ribbon = new THREE.Mesh(band, red);
    ribbon.position.set(0, 1.12, RIBBON);
    const brass = own(new THREE.MeshLambertMaterial({ color: 0xc8a040, emissive: 0x201808 }));
    const pole = own(new THREE.CylinderGeometry(0.028, 0.028, 1.16, 12).translate(0, 0.58, 0));
    const posts = [-2.2, 2.2].map((x) => {
      const m = new THREE.Mesh(pole, brass);
      m.position.set(x, 0, RIBBON);
      return m;
    });
    const scissors = new THREE.Group();
    const { blade1, blade2 } = meshes;
    blade1.position.set(0, 0, 0);
    blade2.position.set(0, 0, 0);
    scissors.add(blade1, blade2);
    scissors.rotation.y = -Math.PI / 2; // points at us
    const ceremony = new THREE.Group();
    ceremony.add(ribbon, ...posts, scissors);
    group.add(ceremony);
    const tip = new THREE.Vector3();

    // The clearing's not flat, and no two games' are the same: what's out there is laid on it, once we're told how it lies
    // (groundAt: story/Cutscenes.js).
    let laid = false;
    const high = (x, z) => group.parent?.userData.groundAt?.(x, z) ?? 0;
    const lay = () => {
      laid = true;
      const at = grass.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) at.setY(i, high(at.getX(i), at.getZ(i) - 9) + 0.045);
      at.needsUpdate = true;
      grass.geometry.computeVertexNormals();
      grass.geometry.computeBoundingSphere();
      for (const d of dishes) {
        d.position.y = high(d.position.x, d.position.z);
        const s = d.userData.shade.position;
        s.y = high(s.x, s.z) + 0.075;
      }
    };

    return (t) => {
      if (!laid) lay();
      const shot = shotAt(t, cues);
      const wall = shot === 'agent' || shot === 'wall';
      const last = shot === 'ribbon' || shot === 'cut';
      group.visible = wall || last || shot === 'array' || shot === 'air';
      for (const p of Object.values(cast)) p.mesh.visible = false;
      for (const f of feet) f.visible = false;
      for (const d of dishes) d.visible = d.userData.shade.visible = shot === 'array';
      ceremony.visible = last;
      grass.visible = !last; // (there it's the pad)
      dent.visible = false;
      const stood = (who, i, x, z, facing) => {
        who.stand(x, 0, z, facing);
        who.set('hipL', 0, 0, 0.05);
        who.set('hipR', 0, 0, -0.05);
        feet[i].visible = true;
        feet[i].position.x = x;
        feet[i].position.z = z;
        feet[i].position.y = last ? 0.06 : high(x, z) + 0.075;
      };
      if (wall) {
        // He smiles at us, and lays his palm on nothing.
        const turned = shot === 'wall' ? 0.42 : 0;
        stood(staff1, 0, WALL[0], WALL[1], turned);
        const k = ease(t, cues.thin + 0.35, cues.thin + 1.35);
        const { press, since } = dentAt(t, cues);
        staff1.set('spine', 0.01 + 0.03 * press);
        staff1.set('head', 0, shot === 'wall' ? -turned * 0.92 : 0, 0);
        const sx = Math.sin(PUSH);
        const cz = Math.cos(PUSH);
        const far = lerp(0.42, 0.60 + 0.035 * press, k);
        const hx = WALL[0] + sx * far + 0.02;
        const hz = WALL[1] + cz * far;
        const hy = lerp(1.02, 1.47, k);
        if (shot === 'wall' && k > 0) {
          staff1.reach('R', lerp(WALL[0] - 0.24, hx, k), lerp(0.92, hy, k), lerp(WALL[1] + 0.1, hz, k), [-0.2, -1, 0.2]);
          const flat = ease(k, 0.25, 0.8);
          staff1.hand('R', [0.1 * (1 - flat), lerp(-0.6, 1, flat), lerp(0.7, -0.06, flat)], [sx, 0, cz]);
        }
        staff1.palm('R', tip);
        dent.visible = shot === 'wall' && press > 0;
        dent.position.set(tip.x + sx * 0.03, tip.y + 0.02, tip.z + cz * 0.03);
        dent.rotation.y = PUSH;
        dent.material.uniforms.uPress.value = press;
        dent.material.uniforms.uSince.value = since;
      } else if (last) {
        // Tomorrow. Two to hold them, one to clap.
        const shut = ease(t, cues.snip - 0.42, cues.snip);
        const open = lerp(0.24, 0.015, shut);
        blade1.rotation.z = -open;
        blade2.rotation.z = open;
        scissors.position.set(0, 1.085, RIBBON - 0.26);
        stood(staff1, 0, -0.42, RIBBON - 0.98, 0.22);
        stood(staff3, 2, 0.44, RIBBON - 0.98, -0.22);
        stood(staff2, 1, 1.30, RIBBON - 0.80, -0.25);
        const y = 0.30 * Math.sin(open) + 0.07;
        staff1.reach('L', -0.07, 1.085 + y, RIBBON - 0.60, [0.3, -1, -0.3]);
        staff1.hand('L', [0.5, -0.1, 0.8], [0.2, -0.9, 0]);
        staff3.reach('R', 0.07, 1.085 - y, RIBBON - 0.60, [-0.3, -1, -0.3]);
        staff3.hand('R', [-0.5, 0.1, 0.8], [0, 1, 0]);
        staff1.set('head', 0, -0.20, 0);
        staff3.set('head', 0, 0.24, 0);
        const clap = Math.max(0, Math.sin(t * 13)) * 0.09;
        staff2.reach('L', 1.27 + 0.03 + clap, 1.22, RIBBON - 0.48, [1, -0.7, 0]);
        staff2.reach('R', 1.23 - 0.03 - clap, 1.20, RIBBON - 0.47, [-1, -0.7, 0]);
        staff2.hand('L', [-0.2, 0.9, 0.5], [-1, -0.1, 0]);
        staff2.hand('R', [0.2, 0.9, 0.5], [1, 0.1, 0]);
        staff2.set('head', 0, 0.2, 0.05);
      }
    };
  }
}

export const WALL = [0, -9]; // where the man with his hand on it stands
const PUSH = 0.62; // which way he pushes on it (from the camera's side of straight ahead)
export const RIBBON = -4.4; // how far ahead of the clearing's middle the ribbon's across (the ring's at -7)
