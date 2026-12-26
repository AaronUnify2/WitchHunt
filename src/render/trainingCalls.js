// The training film's call centre and its break room (Dec 25; Aaron's notes, docs/TRAINING_FILM_NOTES.md): "a military run super
// sci-fi facility where they're operating a call center", full of scientists talking to whatever's on the other side. We never hear
// it; the pictures tell us. "You look into a workplace and you can see what the problems are at a glance, but the people who are in
// it are so deep in it that they can't."
//
//  - The sets: tools/rooms/calls.py (public/rooms/calls.*). Forty desks climbing away from us, a lamp on each: green while
//    they talk; red when it's got their name. Nobody says so.
//  - The crowd: four small people (caller1-4, tools/people/staff.py), each set in a few poses once, and drawn as many times as
//    there are of them, rocking a little where they sit. One's head's in his hands. One's stood up and is looking at nothing. Two
//    chairs are empty. The rest are pleased.
//  - In front: staff2 on a call, till it says her name; staff1's hand on her shoulder. Then she's in the break room, and it's full.
//
// Its frame is the film's: x right, y up, z toward the camera.

import * as THREE from 'three';
import { buildRoom } from './rooms.js';
import { buildPerson } from './people.js';
import { FilmActor } from './filmActor.js';
import { filmPaint, mouthAt, talkingAt, blinkAt } from './filmPaint.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => {
  const k = clamp((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
};

// The light down there: cold, from the ring overhead and the screen behind us; and the break room's, flat and warm.
const CAVERN = { low: [0.52, 0.57, 0.62], lamps: [{ at: [0, 1, 0.25], tone: [0.46, 0.50, 0.53] }, { at: [0.1, 0.25, 1], tone: [0.34, 0.36, 0.36] }] };
export const INDOORS = { low: [0.62, 0.63, 0.66], lamps: [{ at: [-0.45, 0.75, 0.7], tone: [0.6, 0.57, 0.5] }, { at: [0.9, 0.2, 0.3], tone: [0.1, 0.13, 0.16] }] };

// Who's at which desk, in how: [who, pose]. The first desk to the right of the steps is hers.
export const HERS = 1;
const TALK = [['caller1', 'talk'], ['caller2', 'listen'], ['caller3', 'talk'], ['caller4', 'write'], ['caller2', 'talk'], ['caller1', 'write'], ['caller4', 'listen'], ['caller3', 'lean'], ['caller4', 'talk'], ['caller1', 'lean']];
const ODD = { 6: ['caller1', 'wept'], 13: null, 9: ['caller3', 'stood'], 20: ['caller4', 'wept'], 26: ['caller2', 'stood'], 33: null };
export const seatOf = (i) => (i === HERS ? null : i in ODD ? ODD[i] : TALK[(i * 7 + Math.floor(i / 8) * 3) % TALK.length]);

// How they sit (their hips at the origin, half a metre up; the desk ahead of them) or stand.
const POSES = {
  talk(p) {
    p.set('spine', 0.08);
    p.set('head', -0.04, 0.10, 0.05);
    p.reach('R', -0.27, 1.02, 0.36, [-1, -0.8, 0]);
    p.hand('R', [0.1, 0.55, 1], [0.7, 0.6, -0.2]);
    p.reach('L', 0.17, 0.79, 0.40, [0.8, -1, -0.2]);
    p.hand('L', [-0.6, -0.05, 1], [0, -1, 0]);
  },
  listen(p) {
    p.set('spine', 0.12);
    p.set('head', 0.10, -0.12, 0.10);
    p.reach('L', 0.17, 1.10, 0.10, [1, -0.8, 0.1]);
    p.hand('L', [-0.2, 1, -0.1], [-1, -0.1, 0]);
    p.reach('R', -0.12, 0.80, 0.42, [-0.8, -1, -0.2]);
    p.hand('R', [0.5, -0.1, 1], [0, -1, 0]);
  },
  write(p) {
    p.set('spine', 0.22);
    p.set('head', 0.30, 0.05, 0);
    p.reach('R', -0.08, 0.80, 0.44, [-0.9, -0.8, -0.2]);
    p.hand('R', [0.4, -0.25, 1], [0.4, -0.9, 0]);
    p.reach('L', 0.18, 0.79, 0.42, [0.9, -0.8, -0.2]);
    p.hand('L', [-0.7, -0.05, 0.8], [0, -1, 0]);
  },
  lean(p) {
    p.set('spine', -0.10);
    p.set('head', -0.10, 0.22, 0);
    p.reach('R', -0.10, 0.80, 0.30, [-0.6, -1, -0.2]);
    p.hand('R', [0.8, 0, 0.6], [0, -1, 0]);
    p.reach('L', 0.10, 0.81, 0.32, [0.6, -1, -0.2]);
    p.hand('L', [-0.8, 0, 0.6], [0, -1, 0]);
  },
  wept(p) {
    p.set('spine', 0.42);
    p.set('neck', 0.20);
    p.set('head', 0.42);
    p.reach('R', -0.075, 1.02, 0.40, [-0.7, -1, 0.5]);
    p.hand('R', [0.15, 1, -0.15], [0.35, 0.1, -1]);
    p.reach('L', 0.075, 1.02, 0.40, [0.7, -1, 0.5]);
    p.hand('L', [-0.15, 1, -0.15], [-0.35, 0.1, -1]);
  },
  stood(p) {
    p.stand(0, 0, -0.10, 0);
    p.set('hipL', 0, 0, 0.03);
    p.set('hipR', 0, 0, -0.03);
    p.set('head', -0.16, 0.25, 0);
  },
  // In the break room: a mug held in both hands, in the lap.
  mug(p) {
    p.set('spine', 0.02);
    p.reach('R', -0.085, 0.80, 0.27, [-1, -0.7, -0.2]);
    p.hand('R', [0.45, 0.12, 1], [1, 0, -0.3]);
    p.reach('L', 0.085, 0.80, 0.27, [1, -0.7, -0.2]);
    p.hand('L', [-0.45, 0.12, 1], [-1, 0, -0.3]);
  },
  // A soldier, his rifle across him.
  guard(p) {
    p.stand(0, 0, 0, 0);
    p.set('hipL', 0, 0, 0.07);
    p.set('hipR', 0, 0, -0.07);
    p.reach('R', -0.15, 1.02, 0.20, [-1, -0.4, -0.4]);
    p.hand('R', [0.7, 0.3, 0.7], [0.4, 0, -1]);
    p.reach('L', 0.17, 1.16, 0.27, [1, -0.7, 0]);
    p.hand('L', [-0.6, 0.5, 0.5], [0, 0.3, -1]);
  },
};

// Somebody as they're standing now, for good: a plain shape, no bones, to be drawn many times over.
function still(actor) {
  const { mesh } = actor;
  mesh.updateMatrixWorld(true);
  const src = mesh.geometry;
  const n = src.attributes.position.count;
  const position = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(src.attributes.position, i);
    q.fromBufferAttribute(src.attributes.normal, i).multiplyScalar(0.01).add(p);
    mesh.applyBoneTransform(i, p);
    mesh.applyBoneTransform(i, q);
    q.sub(p).normalize();
    p.toArray(position, i * 3);
    q.toArray(normal, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', src.attributes.uv);
  g.setIndex(src.index);
  return g;
}

// The great screen: a voice, drawn as it comes in, over a faint grid; under it, quieter, everybody else's.
function screenPaint() {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uTime;
      float hash( float n ) { return fract( sin( n * 91.73 ) * 43758.55 ); }
      float soft( float x ) { float i = floor( x ); float f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( hash( i ), hash( i + 1.0 ), f ); }
      // How loud it was at x: words, and gaps between them.
      float loud( float x, float s ) { return pow( soft( x * 9.0 + s ), 2.0 ) * smoothstep( 0.35, 0.6, soft( x * 2.6 + s * 3.0 ) ); }
      void main() {
        vec2 p = vP;
        vec3 c = mix( vec3( 0.004, 0.020, 0.030 ), vec3( 0.008, 0.042, 0.056 ), p.y );
        vec2 g = abs( fract( p * vec2( 24.0, 8.0 ) ) - 0.5 );
        c += vec3( 0.010, 0.050, 0.060 ) * smoothstep( 0.47, 0.50, max( g.x, g.y ) );
        // Hers: in columns, as a recording's drawn.
        float col = floor( p.x * 150.0 ) / 150.0;
        float in_ = smoothstep( 0.5, 0.2, abs( fract( p.x * 150.0 ) - 0.5 ) );
        float a = 0.004 + 0.27 * loud( col + uTime * 0.11, 3.0 ) * ( 0.45 + 0.55 * hash( floor( ( col + uTime * 0.11 ) * 150.0 ) ) );
        c += vec3( 0.18, 0.80, 0.86 ) * in_ * smoothstep( a, a - 0.012, abs( p.y - 0.60 ) );
        for ( int i = 0; i < 3; i ++ ) {
          float f = float( i );
          float y = 0.08 + f * 0.085;
          float w = 0.035 * loud( p.x * 1.7 + uTime * ( 0.10 + 0.03 * f ), 11.0 + f * 7.0 ) * sin( p.x * 620.0 + f );
          c += vec3( 0.10, 0.44, 0.40 ) * smoothstep( 0.010, 0.002, abs( p.y - y - w ) );
        }
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
}

// The set in the dark (pure): how bright its picture is, how tall and wide it's drawn (1 whole), and how much light there is from down
// the hall, at t.
export function setAt(t, cues) {
  const dip = (at, long, deep) => deep * ease(t, at, at + 0.05) * (1 - ease(t, at + 0.08, at + 0.08 + long));
  const pulse = 0.72 + 0.28 * Math.sin(t * 11) * Math.sin(t * 4.3 + 1);
  const on = Math.max(0, 1 - dip(cues.dip, 0.45, 0.8) - dip(cues.dip + 0.55, 0.2, 0.6));
  const off = cues.out;
  return {
    on: t < off ? on * (0.97 + 0.03 * Math.sin(t * 47)) : 1.6,
    tall: t < off + 0.36 ? lerp(1, 0.012, ease(t, off, off + 0.09)) : 0,
    wide: lerp(1, 0.02, ease(t, off + 0.10, off + 0.30)),
    hall: ease(t, cues.dip, cues.out + 0.5) * pulse,
  };
}

// The night's light: what comes off the glass, bluish, falling away across the room and only in front of it; and the ring's, from the
// far side of a door behind us.
const NIGHT = /* glsl */ `
        vec3 toTv = uTvAt - vFilmP;
        float far2 = dot( toTv, toTv );
        toTv /= sqrt( far2 );
        float ahead = max( 0.0, dot( - toTv, uTvOut ) );
        vec3 light = vec3( 0.030, 0.038, 0.058 );
        light += vec3( 0.62, 0.78, 0.98 ) * uTv * smoothstep( 0.0, 0.7, ahead ) * ( 0.25 + 0.75 * max( 0.0, dot( fn, toTv ) ) ) * 5.5 / ( 1.2 + far2 );
        light += vec3( 0.05, 0.20, 0.62 ) * uHall * ( 0.25 + 0.75 * max( 0.0, dot( fn, normalize( vec3( -0.75, 0.25, -0.6 ) ) ) ) );
        diffuseColor.rgb *= light;`;

export const LAMP = { green: 0x5cf0a0, red: 0xff3a24, off: 0x1a2426 };

// cues: training.py's. tall(id): how tall somebody is. shotAt: the film's own (render/trainingFilm.js).
export function assembleCalls(group, spec, { shotAt, tall }) {
  const cues = spec.cues;
  const set = buildRoom('calls', { pivots: 'own', soft: null });
  const { meshes } = set;
  const info = set.header;
  const trash = [];
  const own = (x) => (trash.push(x), x);
  group.add(set.group);
  const steel = own(filmPaint({ map: set.material.map, vertexColors: true, low: [0.74, 0.80, 0.86], lamps: [{ at: [0, 1, 0.3], tone: [0.30, 0.33, 0.35] }, { at: [0.1, 0.25, 1], tone: [0.26, 0.28, 0.28] }] }));
  const beige = own(filmPaint({ map: set.material.map, vertexColors: true, ...INDOORS }));
  for (const [name, m] of Object.entries(meshes)) {
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
    if (name !== 'glow') m.material = steel;
  }

  const at = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const ground = info.stations.map(([x, k]) => ({ x, y: info.rows[k][0], z: info.rows[k][1], k }));

  // The desks.
  const many = (geometry, material, n) => {
    const m = own(new THREE.InstancedMesh(geometry, material, n));
    m.frustumCulled = false;
    hall.add(m);
    return m;
  };
  const hall = new THREE.Group();
  const lounge = new THREE.Group(); // the break room's telephone, and who's in it
  const folk = new THREE.Group();
  const late = new THREE.Group(); // ...and at night, what's been left in it
  lounge.add(folk, late);
  group.add(hall, lounge);
  meshes.station.removeFromParent();
  const desks = many(meshes.station.geometry, steel, ground.length);
  ground.forEach((s, i) => desks.setMatrixAt(i, at.makeTranslation(s.x, s.y, s.z)));

  // The crowd: each pose of each person once, then wherever it's wanted.
  const paints = {};
  const paintOf = (id, light, key) => (paints[id + key] ??= own(filmPaint({ map: buildPerson(id, { height: tall(id) }).map, ...light })));
  const pose = (id, name) => {
    const a = new FilmActor(buildPerson(id, { height: tall(id) }), null, group);
    if (name !== 'stood' && name !== 'guard') a.sit(0, 0.5, 0, 0);
    POSES[name](a);
    const g = own(still(a));
    a.mesh.removeFromParent();
    a.mesh.skeleton.dispose();
    return g;
  };
  const seated = new Map();
  ground.forEach((s, i) => {
    const who = seatOf(i);
    if (!who) return;
    const key = who.join(':');
    if (!seated.has(key)) seated.set(key, { who, at: [] });
    seated.get(key).at.push(i);
  });
  const crowd = [...seated.values()].map(({ who: [id, name], at: seats }) => ({ name, seats, mesh: many(pose(id, name), paintOf(id, CAVERN, 'cold'), seats.length) }));

  // The lamp on each desk.
  const bulb = own(new THREE.SphereGeometry(0.046, 12, 8));
  const lamps = many(bulb, own(new THREE.MeshBasicMaterial({ fog: false })), ground.length);
  const colour = new THREE.Color();
  ground.forEach((s, i) => lamps.setMatrixAt(i, at.makeTranslation(s.x + info.lamp[0], s.y + info.lamp[1], s.z + info.lamp[2])));
  // When each goes red: before we came, for the ones who've stopped; two while we watch; hers when it says her name.
  const reds = { 6: -9, 9: -9, 20: -9, 26: -9, [HERS]: cues.name, 17: cues.calls + 1.0, 28: cues.calls + 2.1 };

  // Soldiers: at the foot of the steps, halfway up them, and along the back.
  const posts = [[-0.45, 0, 0.35, 0.12], [0.62, info.rows[2][0], info.rows[2][1] - 0.4, -0.05], [-2.6, info.back[0], info.back[1], 0.1], [2.6, info.back[0], info.back[1], -0.1]];
  const guards = many(pose('guard', 'guard'), paintOf('guard', CAVERN, 'cold'), posts.length);
  const rifles = many(meshes.rifle.geometry, steel, posts.length);
  meshes.rifle.removeFromParent();
  posts.forEach(([x, y, z, facing], i) => {
    at.makeRotationY(facing).setPosition(x, y, z);
    guards.setMatrixAt(i, at);
    rifles.setMatrixAt(i, at.multiply(turn.makeRotationFromEuler(euler.set(-0.42, Math.PI / 2, 0, 'YXZ')).setPosition(0.02, 1.10, 0.25)));
  });

  // The great screen.
  const [sx, sy, sz, sw, sh] = info.screen;
  const screen = new THREE.Mesh(own(new THREE.PlaneGeometry(sw, sh)), own(screenPaint()));
  screen.position.set(sx, sy, sz);
  screen.frustumCulled = false;
  hall.add(screen);

  // Two of the Men in Black, watching from the room in the wall.
  const actor = (id, light) => {
    const body = buildPerson(id, { height: tall(id) });
    return new FilmActor(body, own(filmPaint({ map: body.map, person: body, ...light })), group);
  };
  const watching = [['agent1', -0.9, 1.0], ['agent3', 0.9, 0.75]].map(([id, dz, facing]) => {
    const a = actor(id, CAVERN);
    a.stand(info.gallery[0], info.gallery[1], info.gallery[2] + dz, facing);
    a.reach('R', 0, 0, 0);
    a.stand(info.gallery[0], info.gallery[1], info.gallery[2] + dz, facing);
    hall.attach(a.mesh);
    return a;
  });

  // In front: her, and the one who comes to help.
  const her = actor('staff2', CAVERN);
  const him = actor('staff1', CAVERN);
  const cold = her.mesh.material;
  const warmBody = buildPerson('staff2', { height: tall('staff2') });
  const warm = own(filmPaint({ map: warmBody.map, person: warmBody, ...INDOORS }));
  const head = meshes.headset;
  const wear = (obj, who, bone, x, y, z) => {
    who.mesh.updateWorldMatrix(true, true);
    group.updateWorldMatrix(true, false);
    at.copy(group.matrixWorld).invert().multiply(who.bones[bone].matrixWorld).multiply(turn.makeTranslation(x, y, z));
    at.decompose(obj.position, obj.quaternion, obj.scale);
    obj.visible = true;
  };
  const spans = [[cues.heard, cues.voice + 1.5]]; // she's talking till it says something

  // The break room: everybody who's on a break.
  const REST = info.rest;
  const sat = [['caller1', 0], ['guard', 0.0], ['caller3', 0], null, ['caller4', 0], ['caller2', 0], ['caller3', 0]];
  const cups = [];
  sat.forEach((who, i) => {
    const cup = new THREE.Mesh(meshes.cup.geometry, beige);
    cup.position.set(REST + info.resters[i], 0.812, -0.42 + 0.365);
    cup.rotation.y = 1.2 + i * 2.1;
    cup.frustumCulled = false;
    folk.add(cup);
    cups.push(cup);
    if (!who) return;
    const m = new THREE.Mesh(pose(who[0], 'mug'), paintOf(who[0], INDOORS, 'warm'));
    m.position.set(REST + info.resters[i], 0, -0.42);
    m.frustumCulled = false;
    folk.add(m);
  });
  meshes.cup.removeFromParent();
  const bell = new THREE.Mesh(own(new THREE.SphereGeometry(0.011, 10, 8)), own(new THREE.MeshBasicMaterial({ color: LAMP.red, fog: false })));
  bell.position.set(...info.bell);
  lounge.add(bell);

  // Dec 26 (Aaron: "a little something just to split the two scenes"): that room at night. The film's been playing on a set on a
  // trolley, to nobody. All the light there is comes off its glass; then from down the hall, where they've switched on the ring.
  const { at: foot, yaw, screen: glass } = info.cart;
  const lit = { uTvAt: { value: new THREE.Vector3(), type: 'vec3' }, uTvOut: { value: new THREE.Vector3(), type: 'vec3' }, uTv: { value: 1 }, uHall: { value: 0 } };
  const night = own(filmPaint({ map: set.material.map, vertexColors: true, uniforms: lit, glsl: NIGHT }));
  const stand = new THREE.Group();
  stand.position.set(...foot);
  stand.rotation.y = THREE.MathUtils.degToRad(yaw);
  meshes.cart.position.set(0, 0, 0);
  meshes.cart.material = night;
  const left = meshes.still;
  left.material = own(new THREE.MeshBasicMaterial({ map: set.material.map, fog: false }));
  left.position.set(glass[0], glass[1], glass[2] + 0.004);
  stand.add(meshes.cart, left);
  late.add(stand);
  const leave = (geometry, x, y, z, ...turned) => {
    const m = new THREE.Mesh(geometry, night);
    m.position.set(x, y, z);
    m.rotation.set(...turned);
    m.frustumCulled = false;
    late.add(m);
  };
  for (const [x, z, a] of [[0.36, 0.86, 0.4], [0.24, 1.14, 2.2], [-0.62, 0.84, 4.0]]) leave(meshes.cup.geometry, REST - 0.2 + x, 0.42, z, 0, a, 0);
  leave(meshes.headset.geometry, REST + info.resters[3], 0.535, -0.42, -1.45, 0, 0.5); // hers, on her chair

  return {
    film,
    dispose: () => {
      set.dispose();
      for (const a of [...watching, her, him]) a.mesh.skeleton.dispose();
      trash.forEach((x) => x.dispose());
    },
  };

  function film(t) {
    const shot = shotAt(t, cues);
    const after = shot === 'night';
    const rest = shot === 'rest' || after;
    group.visible = rest || shot === 'calls' || shot === 'voice';
    if (!group.visible) return;
    hall.visible = !rest;
    lounge.visible = rest;
    meshes.room.material = after ? night : rest ? beige : steel;
    folk.visible = !after;
    late.visible = after;
    him.mesh.visible = her.mesh.visible = head.visible = false;
    if (after) return stillOn(t);
    if (rest) return resting(t);

    screen.material.uniforms.uTime.value = t;
    // Everybody rocks a little: more while they talk; the ones who've stopped, hardly.
    for (const { name, seats, mesh } of crowd) {
      const much = { talk: 1, listen: 0.45, write: 0.3, lean: 0.35, wept: 0.14, stood: 0 }[name];
      seats.forEach((i, k) => {
        const s = ground[i];
        const p = i * 2.399;
        const lean = much * (0.040 * Math.sin(t * 2.3 + p) + 0.026 * Math.sin(t * 5.1 + p * 1.7)) + (name === 'wept' ? 0.010 * Math.sin(t * 17 + p) : 0);
        quat.setFromEuler(euler.set(lean, much * 0.14 * Math.sin(t * 1.3 + p * 2.1) + 0.12 * Math.sin(p * 5), 0, 'YXZ'));
        at.compose(pos.set(0, -0.5, 0), new THREE.Quaternion(), one);
        turn.compose(pos.set(s.x, s.y + 0.5, s.z - 0.60), quat, one);
        mesh.setMatrixAt(k, turn.multiply(at));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    ground.forEach((s, i) => {
      const empty = i !== HERS && !seatOf(i);
      const red = i in reds && t >= reds[i];
      colour.set(empty ? LAMP.off : red ? LAMP.red : LAMP.green);
      lamps.setColorAt(i, colour);
    });
    lamps.instanceColor.needsUpdate = true;

    // Her. She's good at this. Then she isn't saying anything; and she's still smiling.
    const s = ground[HERS];
    const talk = talkingAt(t, spans);
    const stop = 1 - talk;
    const lift = ease(t, cues.voice + 1.6, cues.voice + 2.1); // she looks up, at nothing
    const cup = ease(t, cues.name - 0.45, cues.name + 0.35); // her hand goes to her ear
    const z = s.z - 0.60;
    her.sit(s.x, 0.5, z, 0);
    her.mesh.material = cold;
    her.set('spine', lerp(0.10 + 0.02 * Math.sin(t * 2.6), 0.06, stop));
    her.set('neck', 0.03 * talk, 0, 0);
    her.set('head', lerp(0.05 + 0.05 * Math.sin(t * 3.9), -0.07, lift), lerp(0.10 * Math.sin(t * 1.7), 0.05, lift), 0.05 * talk * Math.sin(t * 2.2));
    her.reach('L', lerp(s.x + 0.25 - 0.03 * Math.sin(t * 3.1), s.x + 0.17, stop), lerp(1.0 + 0.035 * Math.sin(t * 4.3), 0.80, stop), z + lerp(0.38, 0.42, stop), [1, -0.8, 0]);
    her.hand('L', [-0.2, lerp(0.55, -0.05, stop), 1], [lerp(-0.7, 0, stop), lerp(0.6, -1, stop), -0.2 * talk]);
    wear(head, her, 'head', 0, 0.078, 0);
    her.reach('R', s.x - lerp(0.20, 0.155, cup), lerp(0.79, 1.115, cup), z + lerp(0.40, 0.085, cup), [-1, -0.8, 0.1]);
    her.hand('R', [lerp(0.6, 0.2, cup), lerp(-0.05, 1, cup), lerp(1, -0.1, cup)], [lerp(0, 1, cup), lerp(-1, -0.1, cup), 0]);
    const face = cold.userData.face;
    face.open.value = 0.8 * mouthAt(t, spans, 1);
    face.shut.value = lift > 0 ? 0 : blinkAt(t, 2);

    // Him: he's been stood there a while. A hand on her shoulder. Time for a break.
    const pat = ease(t, cues.name + 0.2, cues.name + 0.8);
    him.stand(s.x + 0.46, 0, z - 0.36, -0.10);
    him.set('hipL', 0, 0, 0.04);
    him.set('hipR', 0, 0, -0.04);
    him.set('spine', 0.02 + 0.07 * pat);
    him.set('head', 0.10 * pat, 0.10 - 0.42 * pat, 0.10 * pat);
    if (pat > 0) {
      him.reach('R', lerp(s.x + 0.26, s.x + 0.20, pat), lerp(0.95, 1.08, pat) + 0.10 * Math.sin(pat * Math.PI), lerp(z - 0.32, z - 0.03, pat), [-0.8, -0.6, -0.5]);
      him.hand('R', [-0.35 * pat, lerp(-1, -0.25, pat), 0.9 * pat], [-0.4 * (1 - pat), -1, 0]);
    }
  }

  // She's the last one in. They look ahead of them; they've all got a coffee. The telephone's lamp is going.
  function resting(t) {
    const x = REST + info.resters[3];
    const a = ease(t, cues.rest + 0.75, cues.rest + 1.35) * (1 - ease(t, cues.rest + 1.75, cues.rest + 2.35));
    her.sit(x, 0.5, -0.42, 0);
    her.mesh.material = warm;
    POSES.mug.call(null, offset(her, x, -0.42));
    her.set('neck', 0, 0.22 * a, 0);
    her.set('head', 0.05 * a, 0.40 * a, 0);
    wear(head, her, 'head', 0, 0.078, 0);
    head.material = beige;
    warm.userData.face.open.value = 0;
    warm.userData.face.shut.value = blinkAt(t, 5, 2.2);
    bell.visible = Math.floor(t * 2.6) % 2 === 0;
  }

  // Nobody turned it off. The lights go down as the ring comes up; twice, and it's gone: a line, a dot.
  function stillOn(t) {
    const { on, tall: high, wide, hall: down } = setAt(t, cues);
    left.visible = high > 0;
    left.scale.set(Math.max(wide, 1e-3), Math.max(high, 1e-3), 1);
    left.material.color.setScalar(on);
    lit.uTv.value = high > 0.5 ? on : on * 0.12 * wide;
    lit.uHall.value = down;
    stand.updateWorldMatrix(true, false);
    lit.uTvAt.value.set(...glass.slice(0, 3)).applyMatrix4(stand.matrixWorld);
    lit.uTvOut.value.set(0, 0, 1).transformDirection(stand.matrixWorld);
    bell.visible = Math.floor(t * 2.6) % 2 === 0; // (somebody's still ringing)
  }

  // The poses are about the origin: this puts them where she is.
  function offset(who, x, z) {
    return { set: (...q) => who.set(...q), hand: (...q) => who.hand(...q), reach: (side, px, py, pz, pole) => who.reach(side, x + px, py, z + pz, pole) };
  }
}
