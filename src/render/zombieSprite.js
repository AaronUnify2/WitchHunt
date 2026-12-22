// The zombie sprite atlas, painted at load. Doom-style: 8 facing
// angles, 45 degrees apart (0 faces the viewer, 4 shows its back), one
// column per animation frame (see ZOMBIE_FRAMES in ai/Zombie.js). Angles
// 1-3 face image-right; 5-7 are their mirror images, so only rows 0-4 are
// stored (Session 13: the shader mirrors the rest, 37% less atlas). One
// block of 5 rows per variant and hairstyle (zombieLook.js atlasBlocks),
// the blocks laid out in a grid (atlasLayout).
//
// Session 13 (#144): a palette swap. The shirt, trousers, hair and skin
// are painted grey (shaded) in the picture, and a second texture, the
// mask, says how much of each texel is shirt (red), trousers (green), hair
// (blue) and skin (alpha). The renderer colours each zombie in with its
// own palette (ZombieRenderer). The forearm is in both the shirt and the
// skin: long sleeves or short, per zombie. The mouth's blood, the eyes and
// kit (belts, boots, bandages, the army's helmet and webbing, the Men in
// Black's suit, tie and sunglasses) keep their own colours.
// The blood on the body is the renderer's, different on each zombie.
//
// Dec 22 (Part One's graphics list, G1): the drawing's new, everything above
// is as it was. It was flat canvas shapes (a trapezium, a head floating
// over it, two circles for hands); now each frame's a posed body of rounded
// shapes painted in code: zombiePoses.js (how it stands),
// zombieFigure.js (its body and clothes), figurePainter.js (the painter,
// which writes the picture and the mask together, a texel at a time).

import * as THREE from 'three';
import { ZOMBIE_FRAMES } from '../ai/Zombie.js';
import { atlasBlocks, atlasLayout } from './zombieLook.js';
import { FigurePainter } from './figurePainter.js';
import { blockFigure, drawZombie } from './zombieFigure.js';

export const ANGLES = 8;
export const ATLAS_ROWS = 5; // stored: angles 0-4
const GROUND = 2; // texels between the soles and the bottom of the frame

// The atlas's texels: { picture, mask (RGBA bytes, the bottom row first), blocks, layout }. Pure.
export function paintZombieAtlas(t) {
  const blocks = atlasBlocks(t);
  const { frameWidth: w, frameHeight: h } = t;
  const blockW = w * ZOMBIE_FRAMES.count;
  const blockH = h * ATLAS_ROWS;
  const layout = atlasLayout(blocks.length, blockW, blockH, t.atlasMaxSize);
  const picture = new Uint8Array(layout.width * layout.height * 4);
  const mask = new Uint8Array(layout.width * layout.height * 4);
  const painter = new FigurePainter(w, h, h - GROUND);
  blocks.forEach((block, b) => {
    // A bare block is its variant without its hat (an army zombie that's lost its helmet).
    const kit = { ...(t.looks[block.variant] ?? {}), hair: block.hair };
    if (block.bare) kit.hat = undefined;
    const figure = blockFigure(t, kit, block.variant, b);
    const bx = (b % layout.cols) * blockW;
    const by = Math.floor(b / layout.cols) * blockH;
    for (let row = 0; row < ATLAS_ROWS; row++) {
      for (let col = 0; col < ZOMBIE_FRAMES.count; col++) {
        drawZombie(painter, figure, (row * Math.PI) / 4, col);
        painter.write(picture, mask, layout.width, layout.height, bx + col * w, by + row * h);
      }
    }
  });
  return { picture, mask, blocks, layout };
}

// The atlas's textures: { map (the picture), mask, blocks, layout }. Both share the layout, so one UV reads both.
export function makeZombieAtlas(cfg) {
  const { picture, mask, blocks, layout } = paintZombieAtlas(cfg.texture);
  const texture = (data) => {
    const tex = new THREE.DataTexture(data, layout.width, layout.height, THREE.RGBAFormat);
    // Doom-style: crisp pixels up close, smooth mipmaps far away.
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
  const map = texture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, mask: texture(mask), blocks, layout };
}
