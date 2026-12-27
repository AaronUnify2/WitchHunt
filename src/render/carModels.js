// The cars made ahead of time (Dec 27; docs/VEHICLES_PLAN.md; tools/rooms/cars.py -> public/rooms/sedan.*, wagon.*, pickup.*,
// police.*, army.*). You can see into them: seats, a dash, a real engine under the hood; about one in three has something
// left behind in it (tools/rooms/leavings.py), and a small red light blinks on the dash of one whose alarm's still armed
// (Aaron's pick 1A). A car more than a few steps off is drawn plainly, from the file's 'far' group.
//
// render/VehicleRenderer.js owns the vehicles' looks (paint, wear, where each lid is) and hands a type over (add) once its
// file's here; till then, or without it, its old models stand in.

import * as THREE from 'three';
import { buildRoom, whenRoom } from './rooms.js';
import { softTorch } from './torchSoft.js';

export const CAR_FILES = ['sedan', 'wagon', 'pickup', 'police', 'army'];
const LIDS = ['bonnet', 'boot', 'door', 'door2'];
const isPane = (name) => name === 'pane' || name.endsWith('Pane');

// The middle of each window: where a crack or a hole can be.
export const WINDOWS = {
  sedan: [[0.3, 1.16, 0.5], [-0.3, 1.16, 0.5], [0, 1.18, -1.3], [0.73, 1.15, 0.05], [-0.73, 1.15, 0.05], [0.73, 1.15, -0.75], [-0.73, 1.15, -0.75]],
  wagon: [[0.3, 1.16, 0.5], [-0.3, 1.16, 0.5], [0, 1.18, -2.14], [0.73, 1.15, 0.05], [-0.73, 1.15, 0.05], [0.73, 1.15, -1.55], [-0.73, 1.15, -1.55]],
  police: [[0.3, 1.18, 0.5], [-0.3, 1.18, 0.5], [0, 1.2, -1.35], [0.75, 1.17, 0.05], [-0.75, 1.17, 0.05], [0.75, 1.17, -0.8], [-0.75, 1.17, -0.8]],
  pickup: [[0.35, 1.5, 0.52], [-0.35, 1.5, 0.52], [0, 1.5, -0.6], [0.82, 1.48, 0.05], [-0.82, 1.48, 0.05]],
  army: [[0.48, 1.86, 2.04], [-0.48, 1.86, 2.04]],
};
// The little light on top of the dash, left of its middle as he looks in from ahead.
export const DASH = { sedan: [0.12, 0.945, 0.5], wagon: [0.12, 0.945, 0.5], police: [0.12, 0.96, 0.52], pickup: [0.14, 1.225, 0.5], army: [0.1, 1.515, 1.9] };

// Where things get left. seat: on the front seat, the side nobody's driving from; back: on the rear one; dash; mirror; shelf.
const SPOTS = {
  sedan: { seat: [-0.36, 0.545, 0.1], back: [-0.32, 0.565, -0.9], dash: [-0.28, 0.93, 0.52], mirror: [0, 1.29, 0.2], shelf: [0.3, 0.962, -1.34] },
  wagon: { seat: [-0.36, 0.545, 0.1], back: [-0.32, 0.565, -0.86], dash: [-0.28, 0.93, 0.52], mirror: [0, 1.29, 0.2], shelf: [0, 0.61, -1.65] },
  pickup: { seat: [-0.42, 0.775, -0.12], dash: [-0.32, 1.215, 0.52], mirror: [0, 1.69, 0.28] },
};
export const LEAVINGS = {
  childSeat: ['back'], map: ['dash'], lead: ['seat'], bracelet: ['mirror'], bags: ['back'], rabbit: ['shelf'], cake: ['seat'], thermos: ['seat'], dress: ['back'], letters: ['dash'],
};

// What's left in which: { vehicle id: [thing, spot] }: about `share` of the family cars and pickups, never the same thing twice.
export function pickLeavings(vehicles, rng, share) {
  const out = {};
  const things = Object.keys(LEAVINGS);
  for (let i = things.length - 1; i > 0; i--) {
    const j = Math.floor(rng.range(0, i + 1));
    [things[i], things[j]] = [things[j], things[i]];
  }
  for (const v of vehicles) {
    if (!SPOTS[v.type] || v.bloody || !rng.chance(share)) continue;
    const k = things.findIndex((t) => LEAVINGS[t].some((s) => SPOTS[v.type][s]));
    if (k < 0) continue;
    const [thing] = things.splice(k, 1);
    out[v.id] = [thing, LEAVINGS[thing].find((s) => SPOTS[v.type][s])];
  }
  return out;
}

const VERTEX = `attribute vec4 aWear;
attribute vec4 aWear2;
attribute float aOn;
varying vec3 vLocal;
varying vec3 vLocalNormal;
varying float vPaint;
varying float vLens;
varying vec4 vWear;
varying vec4 vWear2;`;

export class CarModels {
  // scene: what they're added to. wearFragment: VehicleRenderer's wear; uniforms: its colours. lidMatrix(v, name, out).
  constructor(cfg, scene, { wearFragment, uniforms, lidMatrix, leavings = {} }) {
    this.cfg = cfg;
    this.scene = scene;
    this.wearFragment = wearFragment;
    this.uniforms = uniforms;
    this.lidMatrix = lidMatrix;
    this.leavings = leavings;
    this.fleets = {};
    this.left = []; // the things left behind: { mesh, v }
    this.m = new THREE.Matrix4();
    this.m2 = new THREE.Matrix4();
    this.white = new THREE.Color(1, 1, 1);
    this.eye = new THREE.Vector3();
    this.time = 0;
  }

  material(map, glass) {
    const m = new THREE.MeshLambertMaterial({ map, transparent: glass, depthWrite: !glass, side: THREE.DoubleSide }); // (thin steel: you see both sides of it)
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX}\nattribute vec3 aMask;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;\nvLocalNormal = normal;\nvPaint = aMask.r + 2.0 * aMask.g;\nvLens = aMask.b * aOn;\nvWear = aWear;\nvWear2 = aWear2;')
        .replace('#include <color_vertex>', 'vColor = vec4( mix( vec3( 1.0 ), instanceColor.xyz, aMask.r ), 1.0 );');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vLens;\n${this.wearFragment}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = vehicleWear( diffuseColor.rgb * ${this.cfg.lift.toFixed(2)} );${glass ? '\ndiffuseColor.a = wGlass;' : ''}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLens * 5.0;');
      softTorch(shader, { knee: 0.2, top: 0.62, spread: 1.8 });
    };
    m.customProgramCacheKey = () => `car-made-${glass ? 'glass' : 'solid'}`;
    return m;
  }

  // A type's vehicles, its file being here: v.look = { base, paint, wear, wear2, extras, burnt, on }.
  add(type, vehicles) {
    const room = buildRoom(type, { pivots: 'own', soft: null });
    const solid = this.material(room.material.map, false);
    const glass = this.material(room.material.map, true);
    const meshes = {};
    const wheels = room.header.wheels;
    for (const [name, one] of Object.entries(room.meshes)) {
      const g = one.geometry;
      g.setAttribute('aMask', g.attributes.color);
      g.deleteAttribute('color');
      const n = vehicles.length * (name === 'wheel' ? wheels.length : 1);
      for (const [key, size] of [['aWear', 4], ['aWear2', 4], ['aOn', 1]]) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
      const mesh = new THREE.InstancedMesh(g, isPane(name) ? glass : solid, n);
      mesh.setColorAt(0, this.white);
      mesh.name = `${type} ${name}`;
      mesh.castShadow = !isPane(name) && name !== 'far';
      mesh.receiveShadow = !isPane(name);
      mesh.count = 0;
      mesh.visible = false;
      if (isPane(name)) mesh.renderOrder = 1;
      meshes[name] = mesh;
      this.scene.add(mesh);
    }
    this.fleets[type] = { type, room, meshes, vehicles, wheels, battery: room.header.battery, solid, glass, near: new Set(), gone: new Set(), dirty: true };
    for (const v of vehicles) {
      const w = v.look.wear2;
      if (w?.[3] > 0.5) { // its cracked window: the nearest of these ones
        const at = WINDOWS[type].reduce((a, b) => (Math.hypot(a[0] - w[0], a[1] - w[1], a[2] - w[2]) <= Math.hypot(b[0] - w[0], b[1] - w[1], b[2] - w[2]) ? a : b));
        v.look.wear2 = [...at, w[3]];
      }
      const left = this.leavings[v.id];
      if (left) whenRoom('leavings', () => this.leave(v, ...left));
    }
    this.buildDash();
  }

  leave(v, thing, spot) {
    if (this.disposed) return;
    this.things ??= buildRoom('leavings', { pivots: 'own', soft: { knee: 0.14, top: 0.42, spread: 1.8 } });
    const mesh = this.things.meshes[thing];
    if (!mesh) return;
    mesh.castShadow = false;
    mesh.position.set(0, 0, 0);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    this.scene.add(mesh);
    this.left.push({ mesh, v, at: SPOTS[v.type][spot] });
    this.fleets[v.type].dirty = true;
  }

  buildDash() {
    const all = Object.values(this.fleets).flatMap((f) => f.vehicles);
    this.dash?.removeFromParent();
    this.dash?.dispose();
    this.dashGeometry ??= new THREE.BoxGeometry(0.016, 0.012, 0.016);
    this.dashMaterial ??= new THREE.MeshBasicMaterial({ color: this.cfg.dashLight.colour });
    this.dash = new THREE.InstancedMesh(this.dashGeometry, this.dashMaterial, Math.max(1, all.length));
    this.dash.count = 0;
    this.dash.frustumCulled = false;
    this.dash.name = 'dash lights';
    this.dashOf = all;
    this.scene.add(this.dash);
  }

  batteryOf(type) {
    return this.fleets[type].battery;
  }

  // Something about v's look has changed.
  touch(v) {
    const f = this.fleets[v.type];
    if (f) f.dirty = true;
  }

  // Each frame, before it's drawn: which are near, which are lost in the fog, and anything that's moved put where it is.
  update(dt, eye) {
    this.time += dt;
    if (eye) this.eye.copy(eye);
    const c = this.cfg.near;
    for (const f of Object.values(this.fleets)) {
      for (const v of f.vehicles) {
        const d = Math.hypot(v.x - this.eye.x, v.z - this.eye.z);
        const gone = d > c.gone;
        if (gone !== f.gone.has(v)) {
          if (gone) f.gone.add(v);
          else f.gone.delete(v);
          f.dirty = true;
        }
        const open = v.open.bonnet > 0.1 || v.ringing;
        const near = d < (open ? c.open : c.shut) + (f.near.has(v) ? c.keep : 0);
        if (near !== f.near.has(v)) {
          if (near) f.near.add(v);
          else f.near.delete(v);
          f.dirty = true;
        }
      }
      if (f.dirty) this.write(f);
    }
    if (this.dash) {
      const d = this.cfg.dashLight;
      let n = 0;
      if (this.time % d.every < d.on) {
        for (const v of this.dashOf) {
          if (!v.alarmArmed || !v.hasBattery || v.wrecked || v.ringing || !this.fleets[v.type].near.has(v)) continue;
          this.dash.setMatrixAt(n++, this.m.copy(v.look.base).multiply(this.m2.makeTranslation(...DASH[v.type])));
        }
      }
      this.dash.count = n;
      this.dash.visible = n > 0;
      if (n) this.dash.instanceMatrix.needsUpdate = true;
    }
  }

  write(f) {
    f.dirty = false;
    const count = {};
    const put = (name, v, matrix) => {
      const mesh = f.meshes[name];
      if (!mesh) return;
      const i = (count[name] ??= 0);
      count[name]++;
      const L = v.look;
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, L.burnt ?? L.paint);
      const { aWear, aWear2, aOn } = mesh.geometry.attributes;
      if (L.burnt) {
        aWear.setXYZW(i, L.wear[0], 1, 1, 0);
        aWear2.setXYZW(i, 0, 0, 0, 3);
      } else {
        aWear.setXYZW(i, ...L.wear);
        aWear2.setXYZW(i, ...L.wear2);
      }
      aOn.setX(i, L.lampsOn ? 1 : 0);
    };
    for (const v of f.vehicles) {
      const base = v.look.base;
      if (!f.near.has(v)) {
        if (!f.gone.has(v)) put('far', v, base);
        continue;
      }
      put('room', v, base);
      if (!v.look.burnt) put('pane', v, base); // (its windows went with the fire)
      for (const name of v.look.extras ?? []) put(name, v, base);
      for (const lid of LIDS) {
        const m = this.lidMatrix(v, lid, this.m);
        put(lid, v, m);
        if (!v.look.burnt) put(`${lid}Pane`, v, m);
      }
      for (const [x, y, z] of f.wheels) {
        this.m2.makeTranslation(x, y, z);
        if (x < 0) this.m2.multiply(this.m.makeRotationY(Math.PI));
        put('wheel', v, this.m.copy(base).multiply(this.m2));
      }
      if (v.hasBattery && v.open.bonnet > 0.05) put('battery', v, this.m.copy(base).multiply(this.m2.makeTranslation(...f.battery)));
    }
    for (const [name, mesh] of Object.entries(f.meshes)) {
      mesh.count = count[name] ?? 0;
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      for (const key of ['aWear', 'aWear2', 'aOn']) mesh.geometry.attributes[key].needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    for (const l of this.left) {
      if (l.v.type !== f.type) continue;
      l.mesh.visible = f.near.has(l.v) && !l.v.look.burnt;
      l.mesh.matrix.copy(l.v.look.base).multiply(this.m2.makeTranslation(...l.at));
      l.mesh.matrixWorldNeedsUpdate = true;
    }
  }

  dispose() {
    this.disposed = true;
    for (const f of Object.values(this.fleets)) {
      for (const m of Object.values(f.meshes)) {
        m.removeFromParent();
        m.dispose();
      }
      f.solid.dispose();
      f.glass.dispose();
      f.room.dispose();
    }
    for (const l of this.left) l.mesh.removeFromParent();
    this.things?.dispose();
    this.dash?.removeFromParent();
    this.dash?.dispose();
    this.dashGeometry?.dispose();
    this.dashMaterial?.dispose();
  }
}
