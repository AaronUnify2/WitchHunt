// The Pile's gloom (Dec 22, Aaron's pick, as in his concept art docs/concept-art/pile-eyes.jpg): as it climbs out of the
// rubble the morning goes dark and the fog closes in on the tunnel road, one army lamp burning behind it; it lifts when
// the Pile dies. The dark and the fog are the sky's (render/Sky.js `gloom`); the lamp here is a mast, a lit face and its
// glow in the fog, unlit, so what stands in front of it is seen against it (no light: a new one recompiles every shader).

import * as THREE from 'three';

export class Gloom {
  // cfg: config.tunnel.gloom; ctx: { scene, sky, ground, lamps? (how lit the road's
  // own lamps are, 1 to 0: they die as it comes up, so there's only the one) }.
  constructor(cfg, { scene, sky, ground, lamps = null }) {
    this.cfg = cfg;
    this.lamps = lamps;
    this.sky = sky;
    this.ground = ground;
    this.k = 0;
    this.t = 0;
    const L = cfg.lamp;
    this.group = new THREE.Group();
    this.group.visible = false;
    const steel = new THREE.MeshLambertMaterial({ color: 0x23272a });
    const box = (w, h, d, x, y, z, turn = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel);
      m.position.set(x, y, z);
      m.rotation.z = turn;
      this.group.add(m);
    };
    const H = L.at[1];
    box(0.09, H, 0.09, 0, H / 2, 0);
    for (const s of [-1, 1]) box(0.05, 1.3, 0.05, s * 0.4, 0.55, 0, s * 0.6);
    box(0.9, 0.4, 0.2, 0, H, -0.08);
    this.face = new THREE.MeshBasicMaterial({ color: L.color, fog: false });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), this.face);
      m.position.set(s * 0.22, H, 0.03);
      this.group.add(m);
    }
    const n = 64;
    const px = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const d = Math.min(1, Math.hypot((i % n) - (n - 1) / 2, Math.floor(i / n) - (n - 1) / 2) / (n / 2));
      px.fill(Math.round(255 * (1 - d) ** 1.9), i * 4, i * 4 + 4);
    }
    this.map = new THREE.DataTexture(px, n, n);
    this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
    this.map.needsUpdate = true;
    this.glows = [L.glow, L.core].map((size) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, color: L.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(0, H, 0.12);
      s.scale.setScalar(size * 2);
      this.group.add(s);
      return s;
    });
    this.at = { x: 0, y: 0, z: 0, k: 0 }; // (the Pile's `lamp`: where it's lit from behind)
    scene.add(this.group);
  }

  // on: the Pile's out. at: the barrier { x, z }.
  update(dt, on, at) {
    const [close, lift] = this.cfg.seconds;
    this.k = Math.max(0, Math.min(1, this.k + (on ? dt / close : -dt / lift)));
    this.t += dt;
    const k = this.k * this.k * (3 - 2 * this.k);
    this.sky.gloom = k > 0 ? Object.assign((this.said ??= { ...this.cfg }), { k }) : null;
    this.lamps?.(this.k <= 0 ? 1 : on ? Math.max(0, 1 - this.k * 3) * (Math.sin(this.t * 37) > -0.3 ? 1 : 0.2) : 1 - Math.min(1, this.k * 3));
    this.group.visible = k > 0 && Boolean(at);
    if (!this.group.visible) {
      this.at.k = 0;
      return;
    }
    const L = this.cfg.lamp;
    const x = at.x + L.at[0];
    const z = at.z + L.at[2];
    const g = this.ground?.heightAt?.(x, z) ?? 0;
    this.group.position.set(x, g, z);
    // It's on a failing generator: a dip now and then.
    const dip = Math.sin(this.t * 1.7) * Math.sin(this.t * 0.61) > 0.93 ? 0.45 : 1;
    const lit = Math.min(1, this.k * 2.2) * dip * (1 - L.blink * (0.5 + 0.5 * Math.sin(this.t * 31)));
    this.face.color.set(L.color).multiplyScalar(0.15 + 0.85 * lit);
    this.glows[0].material.opacity = L.bright * 0.95 * lit * k;
    this.glows[1].material.opacity = L.bright * lit;
    Object.assign(this.at, { x, y: g + L.at[1], z, k: lit * k });
  }

  // Gone at once (a load, a new run).
  clear() {
    this.k = 0;
    this.update(0, false, null);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
      o.material?.dispose?.();
    });
    this.map.dispose();
    if (this.sky.gloom === this.said) this.sky.gloom = null;
  }
}
