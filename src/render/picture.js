// A painted picture (.webp) from its bytes, for the people and the rooms made ahead of time (core/downloads.js fetches them).

import * as THREE from 'three';

export async function pictureFrom(bytes, type = 'image/webp') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  try {
    return await new THREE.TextureLoader().loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
