// Part Two: what the alien wristband draws (combat/AlienShield.js), all in one Points and one thin line:
//  - send(): something Tom's killed. A few bits of light lift off the body and run to his wrist.
//  - glint(): the small star on the tree or post the hook would catch.
//  - throwLine() / line(): the hook's line, out to what it's caught, for as long as it's pulling him.
// No lights of its own.

import * as THREE from 'three';

const ease = (t) => t * t * (3 - 2 * t);

export class BandWisps {
  constructor(cfg, scene) {
    this.cfg = cfg;
    this.scene = scene;
    const n = cfg.max + 1; // the last is the glint
    this.live = [];
    this.pos = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color(cfg.color) }, scale: { value: 900 } },
      vertexShader: `attribute float size; uniform float scale;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size > 0.0 ? clamp(size * scale / max(0.3, -mv.z), 2.0, 90.0) : 0.0; }`,
      fragmentShader: `uniform vec3 color;
        void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0; if (d > 1.0) discard; float c = pow(1.0 - d, 2.4); gl_FragColor = vec4(mix(color, vec3(1.0), c * 0.7) * c * 1.5, c); }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
    this.rod = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.lineMat = new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.lineMesh = new THREE.Mesh(this.rod, this.lineMat);
    this.lineMesh.visible = false;
    this.lineMesh.frustumCulled = false;
    scene.add(this.lineMesh);
    this.hooked = null;
    this.dir = new THREE.Vector3();
    this.glintAt = null;
  }

  send(x, y, z, worth) {
    const c = this.cfg;
    const n = Math.min(c.bits, c.max - this.live.length);
    if (n <= 0) {
      this.late = (this.late ?? 0) + worth; // no room to show it: it still counts
      return;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.live.push({ x: x + Math.sin(a) * 0.3, y: y + (Math.random() - 0.5) * 0.5, z: z + Math.cos(a) * 0.3, t: -0.07 * i, seconds: c.seconds[0] + (c.seconds[1] - c.seconds[0]) * Math.random(), worth: worth / n, side: (Math.random() - 0.5) * 2.4 });
    }
  }

  // eye: his; onArrive(worth): each bit as it reaches his wrist.
  update(dt, eye, onArrive) {
    const c = this.cfg;
    if (this.late) {
      onArrive(this.late);
      this.late = 0;
    }
    if (!this.live.length && !this.glintAt) {
      this.points.visible = false;
      return;
    }
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const w = this.live[i];
      w.t += dt;
      if (w.t < w.seconds) continue;
      this.live.splice(i, 1);
      onArrive(w.worth);
    }
    for (const w of this.live) {
      const k = Math.max(0, w.t / w.seconds);
      const e = ease(k) ** 1.6;
      const up = Math.sin(Math.min(1, k * 1.4) * Math.PI) * c.rise;
      this.pos[n * 3] = w.x + (eye.x - w.x) * e + Math.sin(k * Math.PI) * w.side * 0.3;
      this.pos[n * 3 + 1] = w.y + (eye.y - c.wrist.down - w.y) * e + up * (1 - k);
      this.pos[n * 3 + 2] = w.z + (eye.z - w.z) * e + Math.sin(k * Math.PI) * w.side * 0.2;
      this.size[n] = w.t < 0 ? 0 : c.size * (1 - 0.6 * k);
      n++;
    }
    if (this.glintAt) {
      this.pos.set([this.glintAt.x, this.glintAt.y, this.glintAt.z], n * 3);
      this.size[n] = c.glint * (0.8 + 0.2 * Math.sin(performance.now() / 160));
      n++;
    }
    this.geo.setDrawRange(0, n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    this.points.visible = n > 0;
  }

  // at: { x, y, z, r } the thing it'd catch, or null; from: him (the glint's on his side of it).
  glint(at, from) {
    if (!at) {
      this.glintAt = null;
      return;
    }
    const d = Math.hypot(from.x - at.x, from.z - at.z) || 1;
    this.glintAt = { x: at.x + ((from.x - at.x) / d) * (at.r + 0.08), y: at.y, z: at.z + ((from.z - at.z) / d) * (at.r + 0.08) };
  }

  throwLine(to, from, seconds) {
    this.hooked = { to, from, t: 0, seconds };
  }

  line(dt) {
    const h = this.hooked;
    if (!h) return;
    h.t += dt;
    if (h.t > h.seconds + 0.06) {
      this.hooked = null;
      this.lineMesh.visible = false;
      return;
    }
    const e = h.from();
    this.lineMesh.position.set(e.x, e.y - this.cfg.wrist.down, e.z);
    this.dir.set(h.to.x, h.to.y, h.to.z);
    this.lineMesh.lookAt(this.dir);
    this.lineMesh.scale.set(this.cfg.line, this.cfg.line, Math.max(0.1, this.dir.distanceTo(this.lineMesh.position)));
    this.lineMesh.visible = true;
  }

  clear() {
    this.live.length = 0;
    this.late = 0;
    this.glintAt = null;
    this.hooked = null;
    this.points.visible = false;
    this.lineMesh.visible = false;
  }

  dispose() {
    this.scene.remove(this.points, this.lineMesh);
    this.geo.dispose();
    this.mat.dispose();
    this.rod.dispose();
    this.lineMat.dispose();
  }
}
