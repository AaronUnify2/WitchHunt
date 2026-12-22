// What the mega night's dead carry and throw (Dec 22; ai/SiegeDead.js says
// where it all is), in three instanced draws:
//  - the riot shields: bowed sheets of scuffed clear plastic with a pale rim,
//    held up in front (they turn with their owner, rock back off a round, hang
//    aside after a blast, punch out in a shove) or lying where they fell;
//  - the green fire: soft unlit glows facing the camera: in a thrower's hands
//    (gathering, with motes drawn in to it), in the air with a trail, and as
//    tongues of flame where it's landed;
//  - the glow on the ground: a ring where the next one will come down, with
//    another closing in to its middle as it falls; the light under a fire.
// No scene lights: the fire's its own colour, added.

import * as THREE from 'three';
import { lobAt } from '../ai/siegeFire.js';

const SHIELDS = 48; // the most drawn at once: held and lying
const GLOWS = 220;
const DISCS = 24;
const TRAIL = 7;
const FLAMES = 11; // to a patch

export class SiegeDeadRenderer {
  constructor(cfg, zombieCfg) {
    this.cfg = cfg;
    this.zombieCfg = zombieCfg;
  }

  init(scene, ground) {
    this.ground = ground;
    this.time = 0;
    this.bursts = []; // { x, y, z, t }
    this.group = new THREE.Group();
    this.group.name = 'siege dead';
    scene.add(this.group);
    const k = this.cfg.thrower.look;
    this.fire = new THREE.Color(k.fire);
    this.core = new THREE.Color(k.core);
    this.deep = new THREE.Color(k.deep);
    this.spark = new THREE.Color(k.fire).multiplyScalar(2);
    this.colour = new THREE.Color();
    this.initShields();
    this.initGlows();
    this.initDiscs();
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3(1, 1, 1);
    this.up = new THREE.Vector3(0, 1, 0);
    this.n = new THREE.Vector3();
    this.tmp = { x: 0, y: 0, z: 0 };
  }

  instanced(geometry, material, count, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.frustumCulled = false; // they move every frame
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  // ---- the shields ------------------------------------------------------------------------------

  initShields() {
    const s = this.cfg.riot.shield.look;
    const g = new THREE.PlaneGeometry(s.width, s.height, 10, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (s.width / 2);
      p.setZ(i, -s.bow * u * u); // round its owner
    }
    g.computeVertexNormals();
    this.shieldLit = new THREE.InstancedBufferAttribute(new Float32Array(SHIELDS), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aLit', this.shieldLit);
    this.shieldMap = shieldTexture(s);
    const material = new THREE.MeshLambertMaterial({ map: this.shieldMap, color: new THREE.Color().setScalar(s.albedo), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const uniforms = { uShine: { value: s.shine }, uGlint: { value: new THREE.Color(s.rim).multiplyScalar(s.glint) }, uLit: { value: new THREE.Color(this.zombieCfg.floodlit.color).multiplyScalar(this.zombieCfg.floodlit.strength * 0.4) } };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLit;\nuniform float uShine;\nuniform vec3 uLit;\nuniform vec3 uGlint;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim = smoothstep(0.65, 0.9, diffuseColor.a);\ntotalEmissiveRadiance += diffuseColor.rgb * (uShine * rim + uLit * vLit);')
        // Far off the whole of it catches what light there is, over the fog: a line of pale slabs coming across the dark.
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          float away = length(vViewPosition);
          float far = smoothstep(14.0, 32.0, away);
          gl_FragColor.rgb += uGlint * far * smoothstep(85.0, 45.0, away);
          gl_FragColor.a = max(gl_FragColor.a, far * 0.32 * step(0.05, gl_FragColor.a));`);
    };
    material.customProgramCacheKey = () => 'riot-shield';
    this.shields = this.instanced(g, material, SHIELDS, 'riot shields');
    this.shields.castShadow = false;
  }

  drawShields(dead, dt) {
    let n = 0;
    const c = this.cfg.riot.shield;
    const mid = (c.bottom + c.top) / 2;
    for (const z of dead.all) {
      const s = z.shield;
      if (!s?.up || !z.active || z.siege !== 'riot' || z.tier === 'abstract' || n >= SHIELDS) continue;
      // How it's being held: out in front (fwd), to its side, turned, tipped back, dropped, rolled.
      const h = (s.hold ??= { fwd: s.ahead, side: 0, yaw: 0, tip: 0, down: 0, roll: 0 });
      let fwd = s.ahead;
      let side = 0;
      let yaw = 0;
      let tip = 0.05 + Math.sin(z.walked * 5) * 0.025;
      let down = Math.abs(Math.sin(z.walked * 5)) * 0.03;
      let roll = Math.sin(z.walked * 5) * 0.03;
      if (s.aside > 0) {
        fwd = 0.12;
        side = 0.62;
        yaw = 1.25;
        down = 0.32;
        roll = 0.35;
      } else if (z.state === 'attack') {
        const w = z.timer / z.attackWindup;
        if (!z.struck) {
          fwd = s.ahead - 0.24 * Math.min(1, w * 1.6);
          tip = 0.24 * Math.min(1, w * 1.6);
          yaw = -0.3 * Math.min(1, w * 1.6);
        } else if (z.timer < z.attackWindup + 0.28) {
          fwd = s.ahead + 0.5;
          tip = -0.14;
        }
      } else if (z.state === 'stagger') {
        tip = 0.3;
        side = 0.16;
      }
      const rocked = s.rock > 0 ? s.rock / s.rockFor : 0;
      const k = Math.min(1, dt * (z.struck ? 26 : 13));
      h.fwd += (fwd - h.fwd) * k;
      h.side += (side - h.side) * k;
      h.yaw += (yaw - h.yaw) * k;
      h.tip += (tip - h.tip) * k;
      h.down += (down - h.down) * k;
      h.roll += (roll - h.roll) * k;
      const f = z.facing;
      const out = h.fwd - rocked * 0.1;
      this.p.set(z.x + Math.sin(f) * out + Math.cos(f) * h.side, z.y + mid - h.down - z.sink * 1.9, z.z + Math.cos(f) * out - Math.sin(f) * h.side);
      this.e.set(-(h.tip + rocked * 0.22), f + h.yaw, h.roll);
      n = this.putShield(n, z.lit ?? 0);
    }
    for (const d of dead.dropped) {
      if (n >= SHIELDS) break;
      const k = Math.min(1, d.t / 0.45);
      const e = k * k * (3 - 2 * k);
      const last = Math.max(0, d.t - (c.liesFor - 2)) / 2;
      this.p.set(d.fromX + (d.x - d.fromX) * e, d.y + mid + (0.09 - mid) * k * k - last * 0.3, d.fromZ + (d.z - d.fromZ) * e);
      this.e.set(-Math.PI * 0.485 * e, d.facing + d.spin * e, 0.05 * e);
      n = this.putShield(n, 0);
    }
    this.finish(this.shields, n);
    if (n) this.shieldLit.needsUpdate = true;
  }

  putShield(n, lit) {
    this.q.setFromEuler(this.e);
    this.s.set(1, 1, 1);
    this.shields.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
    this.shieldLit.array[n] = lit;
    return n + 1;
  }

  // ---- the fire ----------------------------------------------------------------------------------

  initGlows() {
    const g = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vCol;
        varying float vTall;
        varying float vSeed;
        void main() {
          vUv = uv;
          vCol = instanceColor;
          vec2 size = vec2( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ) );
          vTall = step( 1.25, size.y / size.x );
          vSeed = instanceMatrix[3].x * 7.0 + instanceMatrix[3].z * 3.0;
          vec4 p = viewMatrix * vec4( instanceMatrix[3].xyz, 1.0 );
          p.xy += position.xy * size;
          p.z += 0.2;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vCol;
        varying float vTall;
        varying float vSeed;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          // A tongue of flame: fat at the bottom, thin and waving at the top.
          float h = vUv.y;
          vec2 q = vec2( ( p.x + sin( h * 7.0 - uTime * 9.0 + vSeed ) * 0.28 * h ) / ( 1.05 - h * 0.85 ), p.y * 0.92 - 0.06 );
          p = mix( p, q, vTall );
          float g = max( 0.0, 1.0 - length( p ) );
          g = g * g * ( 0.6 + 1.6 * g );
          gl_FragColor = vec4( vCol * g + vCol.ggg * g * g * 0.35, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glows = this.instanced(g, material, GLOWS, 'green fire');
    this.glows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GLOWS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.glows.renderOrder = 3;
  }

  glow(x, y, z, w, h, colour, strength) {
    const n = this.glowCount;
    if (n >= GLOWS || strength <= 0) return;
    this.glows.setMatrixAt(n, this.m.makeScale(w, h, 1).setPosition(x, y, z));
    this.glows.instanceColor.setXYZ(n, colour.r * strength, colour.g * strength, colour.b * strength);
    this.glowCount = n + 1;
  }

  drawFire(dead, dt) {
    this.glowCount = 0;
    this.discCount = 0;
    const c = this.cfg.thrower;
    const k = c.look;
    const t = this.time;
    for (const z of dead.all) {
      const lob = z.lob;
      if (!lob || z.siege !== 'thrower' || !z.active || lob.glow < 0.02) continue;
      const gather = lob.state === 'gather' ? Math.min(1, lob.t / c.windup) : 0;
      const up = lob.state === 'gather';
      const f = z.facing;
      const out = up ? 0.05 : lob.state === 'thrown' ? 0.6 : 0.36;
      const y = z.y + (up ? c.hands : lob.state === 'thrown' ? 1.65 : 1.34);
      const x = z.x + Math.sin(f) * out;
      const zz = z.z + Math.cos(f) * out;
      const beat = 0.88 + 0.12 * Math.sin(t * 17 + z.x) * Math.sin(t * 7.3);
      // (Bigger from far off, where it's all there is to find it by; close to, it's not to hide the thing holding it.)
      const off = Math.hypot(z.x - dead.player.position.x, z.z - dead.player.position.z);
      const size = k.hand * (0.7 + gather * 1.3) * beat * Math.max(0.45, Math.min(1.25, off / 24));
      this.glow(x, y, zz, size, size, this.core, lob.glow * 1.5);
      this.glow(x, y, zz, size * (4 + gather * 4), size * (4 + gather * 4), this.fire, lob.glow * 0.8);
      if (up) {
        // Motes drawn in from all round, faster and brighter.
        for (let i = 0; i < 6; i++) {
          const q = (t * (0.9 + gather) + i / 6 + z.x) % 1;
          const r = (1 - q) * 1.5;
          const a = i * 1.05 + q * 2.6 + t;
          this.glow(x + Math.cos(a) * r, y + Math.sin(a * 1.3) * r * 0.55 - r * 0.25, zz + Math.sin(a) * r, 0.13, 0.13, this.fire, q * 1.2 * gather + 0.2);
        }
        this.disc(z.x, z.y, z.z, 3.2, 1, 0, this.deep, gather * 0.55);
      }
    }
    for (const o of dead.orbs) {
      const size = k.orb * (0.92 + 0.12 * Math.sin(t * 23 + o.seed));
      this.glow(o.x, o.y, o.z, size * 1.5, size * 1.5, this.core, 2);
      this.glow(o.x, o.y, o.z, size * 5, size * 5, this.fire, 0.75);
      for (let i = 1; i <= TRAIL; i++) {
        const s = o.t - i * 0.055;
        if (s < 0) break;
        lobAt(o, s, c.flight.gravity, this.tmp);
        const w = size * (1.7 - i * 0.16);
        this.glow(this.tmp.x + Math.sin(i * 2 + o.seed) * 0.05, this.tmp.y, this.tmp.z, w, w, this.fire, 1 - i / (TRAIL + 1));
      }
      const near = Math.min(1, o.t / o.seconds);
      this.disc(o.tx, o.ty, o.tz, o.at === 'tower' ? 1.9 : c.radius, 0, near, this.fire, 0.45 + near * 0.55);
    }
    for (const f of dead.patches) {
      const left = c.patch.seconds - f.t;
      const on = Math.min(1, f.t / 0.15, left / 1.1);
      for (let i = 0; i < FLAMES; i++) {
        const a = i * 2.4 + f.seed;
        const r = Math.sqrt((i + 0.5) / FLAMES) * c.patch.radius * 0.92;
        const lick = 0.75 + 0.25 * Math.sin(t * 13 + i * 1.9 + f.seed);
        const h = (0.62 + ((i * 7) % 5) * 0.13) * lick * on;
        const x = f.x + Math.cos(a) * r;
        const z = f.z + Math.sin(a) * r;
        this.glow(x, f.y + h * 0.42, z, h * 0.62, h * 1.25, i % 3 ? this.fire : this.core, on * 0.95);
      }
      this.disc(f.x, f.y, f.z, c.patch.radius * 1.45, 1, 0, this.fire, on * (0.5 + 0.06 * Math.sin(t * 19 + f.seed)));
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.t += dt;
      const q = b.t / 0.4;
      if (q >= 1) {
        this.bursts.splice(i, 1);
        continue;
      }
      const w = 1.5 + 4 * Math.sqrt(q);
      this.glow(b.x, b.y + 0.4, b.z, w, w * 0.8, this.core, (1 - q) * 1.6);
    }
    this.finish(this.glows, this.glowCount);
    if (this.glowCount) this.glows.instanceColor.needsUpdate = true;
    this.finish(this.discs, this.discCount);
    if (this.discCount) {
      this.discs.instanceColor.needsUpdate = true;
      this.discShape.needsUpdate = true;
    }
  }

  // It's come down at (tx, ty, tz).
  burst(o) {
    this.bursts.push({ x: o.tx, y: o.ty, z: o.tz, t: 0 });
  }

  // ---- the light on the ground ---------------------------------------------------------------------

  initDiscs() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.discShape = new THREE.InstancedBufferAttribute(new Float32Array(DISCS * 2), 2).setUsage(THREE.DynamicDrawUsage); // 0 a mark or 1 a pool of light; how near it is to landing
    g.setAttribute('aShape', this.discShape);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec2 aShape;
        varying vec2 vP;
        varying vec3 vCol;
        varying vec2 vShape;
        void main() {
          vP = uv * 2.0 - 1.0;
          vCol = instanceColor;
          vShape = aShape;
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( position, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vP;
        varying vec3 vCol;
        varying vec2 vShape;
        float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float noise( vec2 p ) {
          vec2 i = floor( p );
          vec2 f = fract( p );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
        }
        void main() {
          float r = length( vP );
          if ( r > 1.0 ) discard;
          // The mark: the ground smouldering green in a ragged ring, and the ring filling inward as it falls.
          float smoulder = noise( vP * 4.0 + uTime * vec2( 0.5, -0.35 ) ) * 0.6 + noise( vP * 11.0 - uTime * vec2( 0.9, 0.6 ) ) * 0.4;
          float inner = 0.85 * ( 1.0 - vShape.y );
          float edge = smoothstep( 1.0, 0.8, r + 0.16 * smoulder );
          float filled = smoothstep( inner - 0.3, inner + 0.15, r + 0.2 * ( smoulder - 0.5 ) );
          float mark = edge * filled * ( 0.25 + 1.1 * smoulder * smoulder + 0.55 * smoothstep( 0.5, 0.85, r ) );
          float pool = pow( 1.0 - r, 1.6 );
          gl_FragColor = vec4( vCol * mix( mark, pool, vShape.x ), 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    });
    this.discs = this.instanced(g, material, DISCS, 'green fire on the ground');
    this.discs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DISCS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.discs.renderOrder = 2;
  }

  // Laid on the slope of the ground at (x, z). pool: 1 for a pool of light, 0 for the mark it'll land in.
  disc(x, y, z, r, pool, near, colour, strength) {
    const n = this.discCount;
    if (n >= DISCS) return;
    const g = this.ground;
    const flat = Math.abs(y - g.heightAt(x, z)) > 1.5; // up on the tower's platform
    if (flat) this.n.set(0, 1, 0);
    else this.n.set(g.heightAt(x - 1, z) - g.heightAt(x + 1, z), 2, g.heightAt(x, z - 1) - g.heightAt(x, z + 1)).normalize();
    this.q.setFromUnitVectors(this.up, this.n);
    this.p.set(x, y + 0.12, z);
    this.s.set(r, 1, r);
    this.discs.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
    this.discs.instanceColor.setXYZ(n, colour.r * strength, colour.g * strength, colour.b * strength);
    this.discShape.setXY(n, pool, near);
    this.discCount = n + 1;
  }

  // ---- each frame ----------------------------------------------------------------------------------

  finish(mesh, n) {
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  // dead: the SiegeDead.
  update(dt, dead) {
    this.time += dt;
    this.glows.material.uniforms.uTime.value = this.time;
    this.discs.material.uniforms.uTime.value = this.time;
    this.drawShields(dead, dt);
    this.drawFire(dead, dt);
  }

  dispose() {
    for (const mesh of [this.shields, this.glows, this.discs]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.shieldMap.dispose();
    this.group.removeFromParent();
  }
}

// The shield's sheet, painted a texel at a time: clear and bluish, a pale worn rim with rounded corners, a slot to see
// through edged darker, scratches, a star where something hit it once, old blood and mud.
function shieldTexture(s) {
  const W = 96;
  const H = 192;
  const data = new Uint8Array(W * H * 4);
  const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const glass = rgb(s.glass);
  const rim = rgb(s.rim);
  const scratch = rgb(s.scratch);
  const grime = rgb(s.grime);
  let h = 7919;
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
    h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
  };
  const put = (x, y, c, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    if (data[i + 3] === 0 && a < 255 && !data[i]) return; // outside the sheet
    const k = a / 255;
    for (let j = 0; j < 3; j++) data[i + j] = Math.round(data[i + j] + (c[j] - data[i + j]) * Math.max(k, 0.5));
    data[i + 3] = Math.max(data[i + 3], a);
  };
  const sheen = (d) => Math.max(0, 1 - Math.abs(d - 12) / 9) + 0.6 * Math.max(0, 1 - Math.abs(d + 14) / 5);
  const corner = 7;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = Math.max(corner - x, x - (W - 1 - corner), 0);
      const dy = Math.max(corner - y, y - (H - 1 - corner), 0);
      const d = corner - Math.hypot(dx, dy); // how far in from the edge
      if (d < 0) continue;
      const edge = Math.min(x, W - 1 - x, y, H - 1 - y, dx || dy ? d : 99);
      const i = (y * W + x) * 4;
      const inRim = edge < 3.4 + 1.2 * Math.sin(x * 0.31 + y * 0.17); // chipped and worn
      const c = inRim ? rim : glass;
      const worn = 0.5 + 0.5 * Math.sin(y * 0.09 + 1) * Math.sin(x * 0.11 + y * 0.05);
      const tone = inRim ? 0.35 + 0.65 * worn + rand() * 0.2 : 0.86 + 0.22 * Math.sin(x * 0.08 + y * 0.03) + rand() * 0.06;
      for (let j = 0; j < 3; j++) data[i + j] = Math.max(1, Math.min(255, c[j] * tone));
      data[i + 3] = inRim ? 235 : Math.round(255 * s.opacity * (0.8 + 1.5 * sheen(x * 0.9 - y * 0.42))); // (two broad streaks of light across it)
    }
  }
  const line = (x, y, a, len, c, alpha) => {
    for (let i = 0; i < len; i++) put(Math.round(x + Math.cos(a) * i), Math.round(y + Math.sin(a) * i), c, alpha);
  };
  for (let i = 0; i < 46; i++) line(8 + rand() * 80, 8 + rand() * 176, -0.9 + rand() * 0.7 + (rand() < 0.3 ? 1.6 : 0), 6 + rand() * 34, scratch, 120 + rand() * 90);
  // Two bars across the middle where the arm's strapped to it behind.
  for (const y of [84, 108]) for (let x = 26; x < 70; x++) for (let k = 0; k < 4; k++) put(x, y + k, [22, 24, 26], 160);
  // A star of cracks.
  for (let i = 0; i < 9; i++) line(64, 140, i * 0.7 + rand() * 0.4, 7 + rand() * 9, scratch, 225);
  // Mud along the bottom (v runs up), a smear of blood.
  for (let i = 0; i < 900; i++) put(6 + Math.floor(rand() * 84), 6 + Math.floor(rand() * rand() * 60), grime, 150 + rand() * 80);
  for (let i = 0; i < 260; i++) {
    const t = rand();
    put(Math.round(26 + t * 26 + (rand() - 0.5) * 9), Math.round(152 - t * 34 + (rand() - 0.5) * 12), [58, 8, 8], 200);
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
