// Cracks in an energy shield (Dec 27, Aaron's pick: "it cracks and dims as you hit it, then visibly heals"). Each is a
// jagged star of thin glowing ribbons on the ball, spreading from where a round struck. How many and how far they've
// run is the shield's damage and nothing else, so as it refills they draw back in and close.
// Used by encounters/greyBoss.js.

import * as THREE from 'three';

// How far crack k of n has run (0..1) with `share` of the shield left: one after another as it wears down (pure).
export function crackExtent(k, n, share) {
  return Math.max(0, Math.min(1, (1 - share) * n - k));
}

// One crack on the unit sphere, its middle at +z: the quads sorted from the middle out, so a draw range grows it.
// cc: { arms: [least, most], reach (radians), width }. rand: () => 0..1.
export function crackGeometry(cc, rand) {
  const quads = [];
  const point = (theta, phi) => new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta));
  const arm = (theta0, phi0, length, width, steps, forks) => {
    let theta = theta0;
    let phi = phi0;
    let p = point(theta, phi);
    for (let i = 0; i < steps; i++) {
      theta += (length / steps) * (0.7 + rand() * 0.6);
      phi += ((rand() - 0.5) * 0.34) / Math.max(0.2, Math.sin(theta));
      const q = point(theta, phi);
      const side = q.clone().sub(p).cross(p).normalize();
      const w0 = (width * (1 - i / steps)) / 2;
      const w1 = (width * (1 - (i + 1) / steps)) / 2;
      quads.push({ at: theta, v: [p.clone().addScaledVector(side, w0), p.clone().addScaledVector(side, -w0), q.clone().addScaledVector(side, -w1), q.clone().addScaledVector(side, w1)] });
      if (forks && i > 0 && rand() < 0.45) arm(theta, phi + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.4), length * 0.4, width * 0.6, 3, false);
      p = q;
    }
  };
  const arms = cc.arms[0] + Math.floor(rand() * (cc.arms[1] - cc.arms[0] + 1));
  const turn = rand() * Math.PI * 2;
  for (let i = 0; i < arms; i++) arm(0.012, turn + ((i + (rand() - 0.5) * 0.5) / arms) * Math.PI * 2, cc.reach * (0.6 + rand() * 0.4), cc.width, 6, true);
  quads.sort((a, b) => a.at - b.at);
  const pos = new Float32Array(quads.length * 12);
  const index = [];
  quads.forEach(({ v }, i) => {
    v.forEach((p, j) => p.toArray(pos, i * 12 + j * 3));
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

export class ShieldCracks {
  // cc: config (crashedPlane.encounter.boss.cracks). radius: the ball's. color: the shield's own (they heal in it).
  constructor(cc, radius, color, rand = Math.random) {
    this.cc = cc;
    this.rand = rand;
    this.group = new THREE.Group();
    this.hot = new THREE.Color(cc.color);
    this.cool = new THREE.Color(color);
    this.material = new THREE.MeshBasicMaterial({ color: cc.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.from = new THREE.Vector3(0, 0, 1);
    this.list = Array.from({ length: cc.count }, () => {
      const mesh = new THREE.Mesh(crackGeometry(cc, rand), this.material);
      mesh.scale.setScalar(radius * 1.03);
      mesh.visible = false;
      this.group.add(mesh);
      return { mesh, ext: 0 };
    });
  }

  // A round from that way (a vector from the ball's middle): the next crack starts there.
  hit(x, y, z) {
    this.from.set(x, y, z).normalize();
  }

  // share: of the shield left. heal: 0..1, how far it's into closing up. strength: x its light.
  update(share, heal, strength) {
    this.material.color.lerpColors(this.hot, this.cool, heal * 0.35);
    this.material.opacity = Math.min(1, this.cc.opacity * (1 + heal * 0.6)) * strength;
    this.list.forEach((c, k) => {
      const ext = crackExtent(k, this.list.length, share);
      if (ext > 0 && c.ext <= 0) this.place(c.mesh);
      c.ext = ext;
      c.mesh.visible = ext > 0;
      if (ext > 0) c.mesh.geometry.setDrawRange(0, 6 * Math.max(1, Math.round((c.mesh.geometry.index.count / 6) * ext)));
    });
  }

  place(mesh) {
    const s = this.cc.spread;
    const to = new THREE.Vector3((this.rand() - 0.5) * s, (this.rand() - 0.5) * s, (this.rand() - 0.5) * s).add(this.from).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to);
  }

  reset() {
    for (const c of this.list) {
      c.ext = 0;
      c.mesh.visible = false;
    }
  }

  dispose() {
    for (const c of this.list) c.mesh.geometry.dispose();
    this.material.dispose();
    this.group.removeFromParent();
  }
}
