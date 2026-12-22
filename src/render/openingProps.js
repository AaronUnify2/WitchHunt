// The opening's small props (Dec 21, docs/OPENING_PLAN.md).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The base-station radio's fist microphone, for a hand to hold (a cutscene actor, kind 'mic', held by a bone:
// story/Cutscenes.js): a dark body with a chrome grille, its button, and a curl of cord. About 11 cm tall.
export function buildMic() {
  const paint = (g, hex) => {
    const c = new THREE.Color(hex);
    const n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3])), 3));
    g.deleteAttribute('uv');
    return g.toNonIndexed();
  };
  const parts = [paint(new THREE.BoxGeometry(0.056, 0.092, 0.034), 0x17191b), paint(new THREE.BoxGeometry(0.044, 0.044, 0.006).translate(0, 0.016, 0.019), 0x8f969a), paint(new THREE.BoxGeometry(0.01, 0.036, 0.02).translate(0.031, 0.01, 0), 0x9a3a28)];
  const turns = 5;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: turns * 8 }, (_, i) => new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2) * 0.011, -0.05 - i * 0.0045, Math.sin((i / 8) * Math.PI * 2) * 0.011)));
  parts.push(paint(new THREE.TubeGeometry(curve, turns * 12, 0.0028, 4), 0x101112));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return g;
}
