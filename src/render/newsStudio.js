// Tri-State 6's news studio (Dec 21, the news, news.report1; Aaron's picks: a breaking-news report on the comms
// room's monitors, cutting into the TV: 2003 cable news). A cutscene actor ({ kind: 'studio' }) set far above the
// map, where nothing of the world gets into the shot: the anchor's desk (its front painted with the station's
// name), the backdrop behind him (a small river city at night through the studio's glass, the station's big 6 in
// its ring), a wall of monitors to his right, a glossy floor. Unlit, so the game's hour and fog don't touch it;
// the anchor himself is a figure actor sat at the desk (render/familyLooks.js newsAnchor, pose 'anchor').
//
// Its frame (the actor's own, like every figure's): +z toward the camera, the anchor's chair at the origin.
// The painting is pure canvas work, done once per play (paintBackdrop, paintDeskFront: tested for size).

import * as THREE from 'three';

// The set's measurements (metres): the desk in front of the chair, the backdrop behind it.
export const STUDIO = {
  desk: { w: 2.4, h: 0.9, z: 0.55, depth: 0.62 }, // its top under the anchor's forearms
  backdrop: { radius: 4.2, height: 3.8, z: -2.2, arc: 1.5 },
  monitors: { x: 1.65, y: 1.55, z: -1.2, cols: 3, rows: 2, w: 0.42, h: 0.32, gap: 0.04 },
};

const NAVY = '#0a1a3c';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// The station's mark: a 6 in a ring, TRI-STATE round its top. g: a 2d context; at (x, y), radius r.
export function drawLogo(g, x, y, r) {
  g.save();
  const ring = g.createLinearGradient(x - r, y - r, x + r, y + r);
  ring.addColorStop(0, '#f4f8ff');
  ring.addColorStop(0.5, '#8aa4c8');
  ring.addColorStop(1, '#e8eef8');
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = '#123a8a';
  g.fill();
  g.lineWidth = r * 0.12;
  g.strokeStyle = ring;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `italic 900 ${Math.round(r * 1.35)}px Arial, Helvetica, sans-serif`;
  g.fillText('6', x + r * 0.04, y + r * 0.1);
  g.fillStyle = '#d02a2a';
  g.fillRect(x - r * 0.95, y + r * 0.55, r * 1.9, r * 0.32);
  g.fillStyle = '#ffffff';
  g.font = `bold ${Math.round(r * 0.24)}px Arial, Helvetica, sans-serif`;
  g.fillText('TRI-STATE', x, y + r * 0.72);
  g.restore();
}

// The backdrop: blue night, a river city's skyline with lit windows, the bridge, the studio glass's mullions, and
// the big 6 on the right. Deterministic (its own little hash), so every play looks the same.
export function paintBackdrop(c = canvas(1024, 512)) {
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#06102a');
  sky.addColorStop(0.55, '#14306a');
  sky.addColorStop(1, '#0a1a3c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // The city: blocks of buildings along the horizon, windows lit at random.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const horizon = H * 0.68;
  for (let x = 0; x < W; ) {
    const w = 18 + rand() * 46;
    const h = 30 + rand() * (x > W * 0.3 && x < W * 0.55 ? 170 : 90);
    g.fillStyle = `rgb(${12 + rand() * 10}, ${22 + rand() * 14}, ${52 + rand() * 20})`;
    g.fillRect(x, horizon - h, w, h);
    for (let wy = horizon - h + 6; wy < horizon - 4; wy += 8)
      for (let wx = x + 4; wx < x + w - 4; wx += 7) {
        if (rand() < 0.35) {
          g.fillStyle = rand() < 0.8 ? 'rgba(255, 214, 140, 0.85)' : 'rgba(200, 230, 255, 0.8)';
          g.fillRect(wx, wy, 3, 4);
        }
      }
    x += w + rand() * 4;
  }
  // The river and the bridge's lights.
  g.fillStyle = '#081634';
  g.fillRect(0, horizon, W, H - horizon);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255, 210, 140, ${0.15 + rand() * 0.25})`;
    g.fillRect(rand() * W, horizon + 6 + rand() * (H - horizon - 10), 8 + rand() * 20, 1.5);
  }
  g.strokeStyle = 'rgba(140, 170, 220, 0.7)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W * 0.05, horizon - 4);
  g.quadraticCurveTo(W * 0.3, horizon - 50, W * 0.55, horizon - 4);
  g.stroke();
  for (let i = 0; i <= 20; i++) {
    g.fillStyle = 'rgba(255, 240, 200, 0.9)';
    const t = i / 20;
    const bx = W * (0.05 + 0.5 * t);
    const by = horizon - 4 - 46 * 4 * t * (1 - t);
    g.fillRect(bx - 1.5, by - 1.5, 3, 3);
  }
  // A soft blue glow over it all (the glass), then the mullions.
  const glow = g.createRadialGradient(W * 0.45, H * 0.4, 20, W * 0.45, H * 0.4, W * 0.6);
  glow.addColorStop(0, 'rgba(90, 140, 255, 0.25)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#26344e';
  for (const x of [0.18, 0.4, 0.62]) g.fillRect(W * x - 5, 0, 10, H);
  g.fillRect(0, H * 0.12 - 4, W * 0.7, 8);
  // The right panel: a brushed blue wall with the big 6.
  const panel = g.createLinearGradient(W * 0.7, 0, W, 0);
  panel.addColorStop(0, '#1a3c8a');
  panel.addColorStop(1, '#0e2458');
  g.fillStyle = panel;
  g.fillRect(W * 0.7, 0, W * 0.3, H);
  g.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let y = 0; y < H; y += 6) g.fillRect(W * 0.7, y, W * 0.3, 2);
  g.fillStyle = '#c8d4e8';
  g.fillRect(W * 0.7 - 6, 0, 12, H);
  // (The wall's seen from inside its curve, which turns the picture round: the mark's drawn backwards, to read right.)
  g.save();
  g.translate(W * 0.85, 0);
  g.scale(-1, 1);
  drawLogo(g, 0, H * 0.4, H * 0.2);
  g.restore();
  return c;
}

// The desk's front: silver-blue, a red stripe, TRI-STATE 6 NEWS in the middle.
export function paintDeskFront(c = canvas(1024, 320)) {
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const face = g.createLinearGradient(0, 0, 0, H);
  face.addColorStop(0, '#dfe6f2');
  face.addColorStop(0.18, '#8a9ab4');
  face.addColorStop(0.2, '#1a3c8a');
  face.addColorStop(1, '#0c1e4a');
  g.fillStyle = face;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#c4161c';
  g.fillRect(0, H * 0.22, W, H * 0.05);
  drawLogo(g, W * 0.38, H * 0.6, H * 0.26);
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `italic bold ${Math.round(H * 0.2)}px Arial, Helvetica, sans-serif`;
  g.fillText('NEWS', W * 0.46, H * 0.62);
  return c;
}

// The monitors' picture: the station's mark on blue (one texture for all six).
export function paintMonitor(c = canvas(128, 96)) {
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#2a5ac8');
  bg.addColorStop(1, '#0c2470');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  drawLogo(g, c.width / 2, c.height / 2, c.height * 0.32);
  return c;
}

// The set, as a Group in the actor's frame. Its textures and materials go with dispose (the actor's: it disposes
// every geometry and material it holds; the textures are freed here). Dec 21 (report 2: the studio half lit, the
// morning after): dim (the set's light, 0..1: the backdrop takes it all, the desk and floor half) and dead (the
// monitors that are off, by index, row by row).
export function buildNewsStudio({ dim = 1, dead = [] } = {}) {
  const group = new THREE.Group();
  const textures = [];
  const basic = (opts) => new THREE.MeshBasicMaterial({ fog: false, ...opts });
  const tex = (c) => {
    const t = texture(c);
    textures.push(t);
    return t;
  };
  const S = STUDIO;
  // The backdrop: a shallow curve of wall behind the chair.
  const b = S.backdrop;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(b.radius, b.radius, b.height, 32, 1, true, Math.PI - b.arc / 2, b.arc), basic({ map: tex(paintBackdrop()), side: THREE.BackSide }));
  wall.position.set(0, b.height / 2, b.z + b.radius);
  wall.material.color.multiplyScalar(dim);
  group.add(wall);
  // The floor: dark, glossy-looking blue.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), basic({ color: 0x0a1428 }));
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);
  // Dec 21 (the man in black, just off the set): the studio's dark beyond the set, not the sky it's built in.
  const dark = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24).translate(0, 5.9, 0), basic({ color: 0x0e1420, side: THREE.BackSide }));
  group.add(dark);
  // The desk: its painted front, a top with a pale edge, a dark body behind.
  const d = S.desk;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), basic({ map: tex(paintDeskFront()) }));
  front.position.set(0, d.h / 2, d.z);
  group.add(front);
  const top = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.06, 0.05, d.depth), basic({ color: 0x1e2c48 }));
  top.position.set(0, d.h + 0.025, d.z - d.depth / 2 + 0.02);
  group.add(top);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.07, 0.02, 0.02), basic({ color: 0xc8d4ea }));
  edge.position.set(0, d.h + 0.04, d.z + 0.02);
  group.add(edge);
  const body = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, d.depth - 0.04), basic({ color: 0x0c1830 }));
  body.position.set(0, d.h / 2, d.z - d.depth / 2);
  group.add(body);
  // His script: a few pale pages on the desk.
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.006, 0.3), basic({ color: 0xe8e4d8 }));
  paper.position.set(0.05, d.h + 0.055, d.z - 0.28);
  paper.rotation.y = 0.08;
  group.add(paper);
  // The wall of monitors to his right (screen left), on a dark frame.
  const m = S.monitors;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(m.cols * (m.w + m.gap) + m.gap, m.rows * (m.h + m.gap) + m.gap, 0.06), basic({ color: 0x141c2c }));
  frame.position.set(-m.x, m.y, m.z - 0.04);
  group.add(frame);
  const screen = basic({ map: tex(paintMonitor()) });
  screen.color.multiplyScalar(dim);
  const off = basic({ color: 0x06080e });
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < m.cols; c++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), dead.includes(r * m.cols + c) ? off : screen);
      s.position.set(-m.x + (c - (m.cols - 1) / 2) * (m.w + m.gap), m.y + (r - (m.rows - 1) / 2) * (m.h + m.gap), m.z);
      group.add(s);
    }
  if (dim < 1) for (const mesh of [floor, front, top, edge, body, paper, frame]) mesh.material.color.multiplyScalar((1 + dim) / 2);
  group.userData.dispose = () => textures.forEach((t) => t.dispose());
  return group;
}

export { NAVY };
