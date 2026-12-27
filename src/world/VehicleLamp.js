// One headlamp between everything Tom drives (Dec 27). Every light in the scene is worked out for every bit of the
// screen, lit or not, and adding one later rebuilds the shaders (a hitch): the quad, the ute, its gun, the dozer and the
// greys' quad had one each. He's only ever on one of them. So there's one real spotlight, here from the start, and each
// of theirs is a stand-in (`lend`): where it's fixed, which way it looks, and how bright it wants to be (`intensity`,
// set by the vehicle as if it were the light). The real one goes to the one he's on, else to one that's been left lit.
// The lenses are the vehicles' own: they glow whether they have the light or not.

import * as THREE from 'three';

export class VehicleLamp {
  init(scene) {
    this.light = new THREE.SpotLight(0xffffff, 0, 60, 0.5, 0.6, 1.4);
    this.light.name = 'vehicle lamp';
    this.light.castShadow = false;
    scene.add(this.light, this.light.target);
    this.lent = [];
  }

  // parent: what it's fixed to. h: { color, distance, angle (degrees), penumbra, decay }. at, aim: [x, y, z] in the
  // parent's frame. vehicle: whose ({ riding, stored }). first: ahead of its vehicle's other one (the gun's).
  lend({ parent, h, at, aim, vehicle, first = false }) {
    const lamp = { intensity: 0, parent, h, at: new THREE.Vector3(...at), aim: new THREE.Vector3(...aim), vehicle, first };
    lamp.dispose = () => {
      this.lent = this.lent.filter((l) => l !== lamp);
    };
    this.lent.push(lamp);
    return lamp;
  }

  // Whose it is now, or null.
  pick() {
    let best = null;
    let bestK = 0;
    for (const l of this.lent) {
      if (!(l.intensity > 0) || l.vehicle.stored || l.vehicle.gone) continue;
      const k = (l.vehicle.riding ? 4 : 0) + (l.first ? 2 : 0) + 1;
      if (k > bestK) {
        bestK = k;
        best = l;
      }
    }
    return best;
  }

  // Each frame, once they've moved.
  update() {
    const l = this.pick();
    this.light.intensity = l?.intensity ?? 0;
    if (!l) return;
    if (this.on !== l) {
      this.on = l;
      const { light } = this;
      light.color.set(l.h.color);
      light.distance = l.h.distance;
      light.angle = (l.h.angle * Math.PI) / 180;
      light.penumbra = l.h.penumbra;
      light.decay = l.h.decay;
    }
    l.parent.updateWorldMatrix(true, false);
    this.light.position.copy(l.at).applyMatrix4(l.parent.matrixWorld);
    this.light.target.position.copy(l.aim).applyMatrix4(l.parent.matrixWorld);
  }

  dispose() {
    this.light?.removeFromParent();
    this.light?.target.removeFromParent();
    this.light?.dispose();
  }
}
