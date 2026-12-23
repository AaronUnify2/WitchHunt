// Dec 23 (docs/HANGED_PLAN.md): a twisted rope, for a tube's sides: three strands winding round it (u round it, v along it, one
// turn to a repeat). around: how many repeats along v (a noose's ring).
import * as THREE from 'three';

const W = 32;
const H = 64;
const STRANDS = 3;

export function ropeTexture(along = 1) {
  const px = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const across = (((x / W) * STRANDS + (y / H) * STRANDS) % 1) * 2 - 1; // -1..1 over a strand
      const round = Math.sqrt(1 - across * across); // lit on its crown, dark where two meet
      const fibre = 0.86 + 0.14 * Math.sin((x / W) * 2 * Math.PI * 7 - (y / H) * 2 * Math.PI * 9 + 2 * across);
      const v = 255 * (0.22 + 0.78 * round) * fibre;
      px.set([v, v * 0.98, v * 0.94, 255], (y * W + x) * 4);
    }
  const t = new THREE.DataTexture(px, W, H);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.repeat.set(1, along);
  t.needsUpdate = true;
  return t;
}
