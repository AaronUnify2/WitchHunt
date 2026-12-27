// The worms that wear people's clothes (Dec 26; Aaron: "worm creatures wearing human clothing, which upon being shot sort of pop
// into a pile of worms which wriggle away"; docs/WORM_PEOPLE_PLAN.md). Two things, each one draw call and worked out by the card:
//  - buildWormBody: what's in the clothes and shows: a head of them winding round each other, two hands of them, a few at the hems.
//    Each worm's a line (LINE below) with a tube round it, on one of BONES.
//  - buildWormPile: what's left when it's shot: they fly out, land in a heap, writhe, then each crawls off its own way and goes
//    down into the ground head first, its body after it.
// The clothes are made ahead of time (tools/people/worms.py).

import * as THREE from 'three';
import { softTorch } from './torchSoft.js';

export const BONES = ['skull', 'throat', 'handR', 'handL', 'ankleR', 'ankleL'];
const HEAD = 0;
const TAU = Math.PI * 2;

// The same numbers every time.
function seeded(n) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Round a line: the tube, its ends rounded off, and which way it faces.
const TUBE = `
  vec3 wormAt; vec3 wormN;
  void wormTube( float thick ) {
    float q = aOn.x; wormAt = wormLine( q ); vec3 way = wormLine( q + 0.02 ) - wormLine( q - 0.02 ); way /= max( 0.00001, length( way ) );
    vec3 side = cross( way, abs( way.y ) < 0.92 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ); side /= max( 0.0001, length( side ) ); vec3 over = cross( side, way );
    float end = min( q, 1.0 - q ) / 0.10; float taper = end < 1.0 ? sqrt( max( 0.0, 1.0 - ( 1.0 - end ) * ( 1.0 - end ) ) ) : 1.0;
    wormN = side * cos( aOn.y ) + over * sin( aOn.y ); wormAt += wormN * thick * taper; wormN = normalize( wormN + way * ( q > 0.5 ? 1.0 : - 1.0 ) * ( 1.0 - taper ) );
  }`;

// kind: 1 wound round the head, 2 hanging out of a cuff or a hem, 3 up the throat.
const LINE = `
  attribute vec2 aOn; attribute vec4 aWorm; attribute vec2 aKind; uniform float uTime; varying vec3 vWorm;
  vec3 wormLine( float q ) {
    float s = aWorm.w; float t = uTime * ( 0.75 + 0.5 * fract( s * 7.13 ) ) + s * 31.0;
    if ( aKind.x < 1.5 ) {
      float to = fract( s * 13.7 ) < 0.5 ? - 1.0 : 1.0; float a = aWorm.x + to * ( q * 2.4 + t * 0.32 );
      float b = clamp( aWorm.y + aWorm.z * ( q - 0.5 ) + 0.12 * sin( q * 9.0 + t * 1.6 ), - 1.5, 1.5 );
      float off = fract( s * 5.31 ) > 0.6 ? smoothstep( 0.60, 1.0, q ) : 0.0; b += off * 0.55 * sin( t * 1.7 + s * 9.0 );
      return vec3( 0.074 * cos( b ) * sin( a ), 0.106 * sin( b ), 0.087 * cos( b ) * cos( a ) ) * ( 1.0 + off * ( 0.42 + 0.16 * sin( t * 2.3 ) ) );
    }
    float free = max( 0.0, q - 0.22 ) / 0.78; float up = aKind.x > 2.5 ? 1.0 : - 1.0;
    return vec3( aWorm.x * ( 1.0 + 0.9 * free ) + 0.024 * free * sin( t * 2.1 + q * 5.0 ), up * aWorm.z * q, aWorm.y * ( 1.0 + 0.7 * free ) + 0.026 * free * sin( t * 1.7 + q * 4.0 + 2.0 ) );
  }`;

// Its rings, the paler band an earthworm has, no two quite the same colour; darker where it's turned in to the rest of them.
const SKIN_PARS = 'varying vec3 vWorm; uniform vec3 uPale; uniform vec3 uDeep;';
const SKIN = `
  { float rings = 0.5 + 0.5 * sin( vWorm.x * 95.0 ); float band = smoothstep( 0.10, 0.07, abs( vWorm.x - 0.30 ) );
    diffuseColor.rgb = vWorm.y < 0.0 ? uDeep * 0.22 : mix( uDeep, uPale, 0.25 + 0.75 * vWorm.y ) * ( 0.76 + 0.24 * rings ) * ( 1.0 + 0.30 * band ) * vWorm.z; }`;

function skinned(look, uniforms, key, vertex) {
  const material = new THREE.MeshLambertMaterial();
  Object.assign(uniforms, { uPale: { value: new THREE.Color(look.pale) }, uDeep: { value: new THREE.Color(look.deep) } });
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vertex(shader.vertexShader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SKIN_PARS}`).replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN}`);
    softTorch(shader, { knee: 0.1, top: 0.34 });
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// ---- in the clothes ---------------------------------------------------------------------------------------------------------

export function wormBodyMaterial(look, phase = 0) {
  const uniforms = { uTime: { value: phase } };
  const material = skinned(look, uniforms, 'worm-body', (v) =>
    v
      .replace('#include <common>', `#include <common>\n${LINE}\n${TUBE}`)
      // (kind 0: the dark middle of the head, so there's no seeing through it.)
      .replace(
        '#include <beginnormal_vertex>',
        `if ( aKind.x < 0.5 ) { wormAt = position; wormN = normal; vWorm = vec3( 0.0, - 1.0, 1.0 ); }
         else { wormTube( aKind.y ); vec3 out_ = aKind.x < 1.5 ? normalize( wormLine( aOn.x ) ) : wormN; vWorm = vec3( aOn.x, fract( aWorm.w * 3.7 ), 0.42 + 0.58 * smoothstep( - 0.5, 0.6, dot( wormN, out_ ) ) ); }
         vec3 objectNormal = wormN;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = wormAt;'),
  );
  material.userData.phase = phase;
  return material;
}

// segs, sides: how finely each is made (fewer for one a long way off).
export function buildWormBody({ segs = 9, sides = 5 } = {}) {
  const rand = seeded(4177);
  const some = (a, b) => a + (b - a) * rand();
  const worms = []; // [bone, kind, thick, x, y, z, seed]
  for (let i = 0; i < 38; i++) worms.push([HEAD, 1, some(0.011, 0.0155), rand() * TAU, some(-1.25, 1.3), some(-1.7, 1.7), rand()]);
  for (let i = 0; i < 7; i++) worms.push([1, 3, 0.013, Math.cos(i * 0.9) * 0.030, Math.sin(i * 0.9) * 0.030, some(0.13, 0.17), rand()]);
  for (const bone of [2, 3]) for (let i = 0; i < 8; i++) worms.push([bone, 2, some(0.0095, 0.0125), ((i % 4) - 1.5) * 0.013, (Math.floor(i / 4) - 0.5) * 0.024, some(0.15, 0.24), rand()]);
  for (const bone of [4, 5]) for (let i = 0; i < 3; i++) worms.push([bone, 2, 0.010, (i - 1) * 0.026, some(0.02, 0.055), some(0.09, 0.13), rand()]);

  const lump = new THREE.IcosahedronGeometry(1, 1);
  const L = lump.attributes.position.count;
  const each = (segs + 1) * sides;
  const n = L + worms.length * each;
  const position = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const on = new Float32Array(n * 2);
  const worm = new Float32Array(n * 4);
  const kind = new Float32Array(n * 2);
  const skinIndex = new Uint8Array(n * 4);
  const skinWeight = new Uint8Array(n * 4);
  const index = [];
  for (let i = 0; i < L; i++) {
    const p = lump.attributes.position;
    position.set([p.getX(i) * 0.064, p.getY(i) * 0.094, p.getZ(i) * 0.076], i * 3);
    normal.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    skinIndex[i * 4] = HEAD;
    skinWeight[i * 4] = 255;
    index.push(i);
  }
  worms.forEach(([bone, k, thick, x, y, z, seed], w) => {
    const at = L + w * each;
    for (let i = 0; i <= segs; i++) {
      for (let j = 0; j < sides; j++) {
        const v = at + i * sides + j;
        on.set([i / segs, (j / sides) * TAU], v * 2);
        worm.set([x, y, z, seed], v * 4);
        kind.set([k, thick], v * 2);
        skinIndex[v * 4] = bone;
        skinWeight[v * 4] = 255;
        if (i === segs) continue;
        const a = at + i * sides + j;
        const b = at + i * sides + ((j + 1) % sides);
        index.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  });
  lump.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aOn', new THREE.BufferAttribute(on, 2));
  g.setAttribute('aWorm', new THREE.BufferAttribute(worm, 4));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true));
  g.setIndex(index);
  return g;
}

// ---- out of them ------------------------------------------------------------------------------------------------------------

export const PILE = 46; // worms in it
export const PILE_SECONDS = 6; // till the last of them's under
// How far down it's come, 0 to 1, u of the way through (Dec 27, Aaron: "like the form is no longer holding, but it doesn't
// explode. It just collapses"): it hangs on, sagging, then goes, and settles. (The shader's sagging() is the same.)
export const sagging = (u) => {
  const k = Math.min(1, Math.max(0, u));
  return 0.16 * Math.min(1, k * 3.2) * (1 - k) + k ** 2.1 * (1 - 0.14 * Math.sin(Math.PI * k));
};

// aFrom: where it was in it (about the middle of the pile), its seed; it comes down with the rest till it slips out. aTo: where it lands, the way it lies and goes, how high in
// the heap; aGo: when it sets off, how far it gets, its length, its thickness. uSlope: the ground's.
const CRAWL = `
  attribute vec2 aOn; attribute vec4 aFrom; attribute vec4 aTo; attribute vec4 aGo; uniform float uAge; uniform float uFall; uniform vec2 uSlope; varying vec3 vWorm;
  float sagging( float k ) { return 0.16 * min( 1.0, k * 3.2 ) * ( 1.0 - k ) + pow( k, 2.1 ) * ( 1.0 - 0.14 * sin( 3.14159 * k ) ); }
  vec3 wormLine( float q ) {
    float s = aFrom.w; float slip = uFall * ( 0.20 + 0.55 * fract( s * 5.3 ) ); float air = clamp( ( uAge - slip ) / ( 0.42 + 0.30 * s ), 0.0, 1.0 ); float down = air * air; float loose = 1.0 - smoothstep( 0.7, 1.0, air );
    float gone = max( 0.0, uAge - aGo.x ); float pull = gone * ( 0.30 + 0.16 * fract( s * 9.7 ) ); pull += 0.018 * sin( gone * 11.0 ) * min( 1.0, gone * 3.0 );
    float along = ( q - 0.5 ) * aGo.z + pull; float still = 1.0 - smoothstep( 0.0, 0.5, gone );
    float bend = sin( along * 34.0 + s * 40.0 ) * 0.016 + still * sin( q * 6.5 + uAge * ( 9.0 + 5.0 * s ) + s * 60.0 ) * mix( 0.034, 0.055, loose ) * smoothstep( 0.0, 0.25, abs( q - 0.5 ) + 0.1 );
    vec2 way = vec2( sin( aTo.w ), cos( aTo.w ) ); float under = max( 0.0, along - aGo.y ); float flat_ = min( along, aGo.y + 0.045 * ( 1.0 - exp( - under / 0.045 ) ) );
    vec2 at = mix( aFrom.xz, aTo.xy, air ) + normalize( aFrom.xz + 0.0001 ) * ( 0.16 + 0.2 * s ) * air * ( 1.0 - air ) + way * flat_ + vec2( way.y, - way.x ) * bend;
    float heap = aTo.z * ( 1.0 - smoothstep( 0.2, 0.9, gone ) ); float writhe = still * ( 0.012 + 0.03 * loose ) * ( 1.0 + sin( q * 7.0 - uAge * 8.0 + s * 20.0 ) );
    float y = mix( max( aFrom.y * ( 1.0 - 0.93 * sagging( clamp( uAge / uFall, 0.0, 1.0 ) ) ), aGo.w ), aGo.w * 0.8 + heap, down ) + writhe - under * 0.95 + dot( at, uSlope );
    return vec3( at.x, y, at.y );
  }`;

export function wormPileMaterial(look) {
  return skinned(look, { uAge: { value: 0 }, uFall: { value: look.dropSeconds }, uSlope: { value: new THREE.Vector2() } }, 'worm-pile', (v) =>
    v
      .replace('#include <common>', `#include <common>\n${CRAWL}\n${TUBE}`)
      .replace('#include <beginnormal_vertex>', 'wormTube( aGo.w * smoothstep( - 0.18, 0.0, uAge - uFall * ( 0.20 + 0.55 * fract( aFrom.w * 5.3 ) ) ) ); vWorm = vec3( aOn.x, fract( aFrom.w * 3.7 ), 0.50 + 0.50 * smoothstep( - 0.5, 0.5, wormN.y ) ); vec3 objectNormal = wormN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = wormAt;'),
  );
}

let tube = null;
function pileTube() {
  if (tube) return tube;
  const segs = 10;
  const sides = 5;
  const on = [];
  const index = [];
  for (let i = 0; i <= segs; i++) for (let j = 0; j < sides; j++) on.push(i / segs, (j / sides) * TAU);
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  tube = { on: new THREE.Float32BufferAttribute(on, 2), position: new THREE.Float32BufferAttribute(new Float32Array((on.length / 2) * 3), 3), index };
  return tube;
}

// One pile: a mesh of its own, hidden till it's wanted. scatter(seed): a new one, from a body `height` tall.
export class WormPile {
  constructor(look) {
    const g = new THREE.InstancedBufferGeometry();
    const t = pileTube();
    g.setAttribute('position', t.position);
    g.setAttribute('normal', t.position);
    g.setAttribute('aOn', t.on);
    g.setIndex(t.index);
    g.instanceCount = PILE;
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(PILE * 4), 4);
    this.to = new THREE.InstancedBufferAttribute(new Float32Array(PILE * 4), 4);
    this.go = new THREE.InstancedBufferAttribute(new Float32Array(PILE * 4), 4);
    g.setAttribute('aFrom', this.from);
    g.setAttribute('aTo', this.to);
    g.setAttribute('aGo', this.go);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2.2);
    this.geometry = g;
    this.material = wormPileMaterial(look);
    this.uniforms = this.material.userData.uniforms;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'worm pile';
    this.mesh.visible = false;
    this.age = Infinity;
  }

  scatter(x, y, z, height, seed, slopeX = 0, slopeZ = 0) {
    const rand = seeded(1 + ((seed * 7919) % 2147483000));
    const some = (a, b) => a + (b - a) * rand();
    for (let i = 0; i < PILE; i++) {
      const a = rand() * TAU;
      const up = i < 20 ? some(0.72, 0.98) : some(0.3, 0.8); // (near half of them were its head and shoulders)
      const r = some(0.02, 0.15);
      this.from.setXYZW(i, Math.sin(a) * r, height * up, Math.cos(a) * r, rand());
      const out = 0.10 + 0.58 * rand() ** 1.25; // (out from under the clothes, most of them)
      this.to.setXYZW(i, Math.sin(a) * out, Math.cos(a) * out, 0.10 * Math.max(0, 1 - out / 0.34) * rand(), a + some(-0.9, 0.9));
      this.go.setXYZW(i, some(2.35, 4.0), some(0.22, 0.62), some(0.15, 0.27), some(0.0095, 0.0145));
    }
    this.from.needsUpdate = this.to.needsUpdate = this.go.needsUpdate = true;
    this.uniforms.uSlope.value.set(slopeX, slopeZ);
    this.mesh.position.set(x, y, z);
    this.age = 0;
    this.uniforms.uAge.value = 0;
    this.mesh.visible = true;
  }

  update(dt) {
    if (this.age === Infinity) return;
    this.age += dt;
    this.uniforms.uAge.value = this.age;
    if (this.age < PILE_SECONDS) return;
    this.age = Infinity;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
