// The comms room's monitors showing an emergency alert (Dec 18, the opening, opening.wake; Aaron's pick: an
// emergency-alert crawl on the three CRTs). An EAS-style card: a red band with the alert's name, a big
// instruction on blue, and a crawl of the alert's text along the bottom, drawn small on a canvas (blocky, like a
// character generator) and shown through a CRT's scanlines, flicker and roll. One texture for all three screens.
// StationRenderer.setCrawl swaps it onto the screens and back to their static ('station:crawl'; a cutscene's
// crawl ends with it).

import * as THREE from 'three';
import { drawLogo } from './newsStudio.js';

// The canvas: small, drawn without smoothing and shown with nearest filtering (the pixel-font look).
export const CRAWL_W = 160;
export const CRAWL_H = 124;

// Where the crawl's text starts at time t (canvas pixels from the left edge): it comes in from the right at
// speed px/s and goes round again once its last letter is off the left (textWidth: the text's width in px).
export function crawlX(t, speed, textWidth, width = CRAWL_W) {
  const lap = textWidth + width;
  const run = (Math.max(0, t) * speed) % lap;
  return width - run;
}

// The crawl's text from its parts: joined with the bullets broadcasters put between items, upper case.
export function crawlText(parts) {
  return (parts ?? []).map((p) => String(p).trim().toUpperCase()).filter(Boolean).join('  \u2022  ');
}

// Which of the big middle lines shows at time t (each for `every` seconds, round and round).
export function cardAt(t, cards, every = 3) {
  if (!cards?.length) return null;
  return cards[Math.floor(Math.max(0, t) / every) % cards.length];
}

const FRAGMENT = `uniform sampler2D uMap;
uniform float uTime;
uniform float uLevel;
varying vec2 vUv;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main() {
  vec2 uv = vUv;
  uv.x += ( h( vec2( floor( uv.y * 124.0 ), floor( uTime * 30.0 ) ) ) - 0.5 ) * 0.004; // a little line jitter
  vec3 c = texture2D( uMap, uv ).rgb;
  float lines = 0.78 + 0.22 * sin( vUv.y * 124.0 * 3.14159 );
  float roll = 0.9 + 0.1 * smoothstep( 0.0, 0.1, abs( fract( vUv.y + uTime * 0.17 ) - 0.5 ) - 0.36 );
  float snow = h( floor( vUv * vec2( 96.0, 72.0 ) ) + floor( uTime * 24.0 ) * vec2( 7.0, 13.0 ) );
  float vignette = smoothstep( 0.8, 0.35, length( vUv - 0.5 ) );
  float flicker = 0.94 + 0.06 * sin( uTime * 53.0 );
  vec3 v = ( c * 1.25 + 0.05 * snow ) * lines * roll * vignette * flicker;
  gl_FragColor = vec4( v * uLevel, 1.0 );
}`;

const VERTEX = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';

// spec: { header, cards: [text] (the big middle lines, taking turns), crawl: [text] (the crawl's items), speed
// (px a second) }. Dec 21 (the news, news.report1): or news: 'card' | 'anchor' | 'chopper', the TV news on the
// screens at CRT size (Tri-State 6's title card, the anchor at his desk, the helicopter's picture), its ticker the
// crawl; the cutscene emits a new spec at each cut.
export class AlertCrawl {
  constructor(spec = {}) {
    this.spec = spec;
    this.header = String(spec.header ?? 'EMERGENCY ALERT').toUpperCase();
    this.cards = (spec.cards ?? ['SHELTER IN PLACE']).map((c) => String(c).toUpperCase());
    this.text = crawlText(spec.crawl ?? ['A civil emergency is in effect']);
    this.speed = spec.speed ?? 34;
    this.time = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = CRAWL_W;
    this.canvas.height = CRAWL_H;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.font = 'bold 11px monospace';
    this.textWidth = this.ctx.measureText(this.text).width;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.uniforms = { uMap: { value: this.texture }, uTime: { value: 0 }, uLevel: { value: 1 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT });
    this.draw();
  }

  draw() {
    if (this.spec.news) {
      this.drawNews(this.spec.news);
      return;
    }
    const g = this.ctx;
    const W = CRAWL_W;
    const H = CRAWL_H;
    // Blue field, the red band, the crawl's black strip.
    g.fillStyle = '#0c2290';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#c4161c';
    g.fillRect(0, 0, W, 28);
    g.fillStyle = '#05060c';
    g.fillRect(0, H - 26, W, 26);
    g.fillStyle = '#f2f2f2';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = 'bold 15px monospace';
    g.fillText(this.header, W / 2, 15, W - 6);
    // The card: one or two lines, big.
    const card = cardAt(this.time, this.cards, this.spec.every ?? 3) ?? '';
    const words = card.split(' ');
    const half = Math.ceil(words.length / 2);
    const rows = card.length > 10 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [card];
    g.font = 'bold 20px monospace';
    g.fillStyle = '#ffffff';
    const mid = (28 + H - 26) / 2;
    rows.forEach((r, i) => g.fillText(r, W / 2, mid + (i - (rows.length - 1) / 2) * 23, W - 8));
    // The crawl.
    g.textAlign = 'left';
    g.font = 'bold 13px monospace';
    g.fillStyle = '#ffd84a';
    g.fillText(this.text, Math.round(crawlX(this.time, this.speed, this.textWidth, W)), H - 13);
    this.texture.needsUpdate = true;
  }

  // Dec 21: the news, small: a picture for the shot, the ticker along the bottom.
  drawNews(shot) {
    const g = this.ctx;
    const W = CRAWL_W;
    const H = CRAWL_H;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    if (shot === 'captain') {
      this.drawCaptain();
      return;
    }
    if (shot === 'standby' || shot === 'hat') {
      this.drawOffAir(shot);
      return;
    }
    if (shot === 'chopper') {
      // The helicopter's picture: pale morning sky, rows of dark treetops, a far ridge, the lookout tower.
      const sky = g.createLinearGradient(0, 0, 0, H * 0.45);
      sky.addColorStop(0, '#8aa0b8');
      sky.addColorStop(1, '#c8c4bc');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#5a6a6a';
      g.fillRect(0, H * 0.38, W, 8);
      for (let r = 0; r < 6; r++) {
        g.fillStyle = ['#3a4a38', '#33432f', '#2c3a2a', '#263424', '#212c1f', '#1c261a'][r];
        const y = H * 0.42 + r * 11;
        for (let x = -((this.time * 6 * (r + 1)) % 10); x < W; x += 10) {
          g.beginPath();
          g.arc(x + 5, y + 6, 6 + (r % 2), Math.PI, 0);
          g.fill();
        }
        g.fillRect(0, y + 5, W, 12);
      }
      const tx = W * 0.62 - ((this.time * 3) % 40);
      g.fillStyle = '#1a1a16';
      g.fillRect(tx, H * 0.3, 3, 18);
      g.fillRect(tx - 3, H * 0.28, 9, 4);
      g.fillStyle = '#d01820';
      g.fillRect(4, 4, 22, 10);
      g.fillStyle = '#fff';
      g.font = 'bold 8px monospace';
      g.fillText('LIVE', 15, 9.5);
    } else if (shot === 'anchor') {
      // The anchor at his desk: the blue set, the city's lights, his suit and face, the desk's front, the caption bar.
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0a1a44');
      bg.addColorStop(1, '#1c3c80');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = 'rgba(255, 210, 140, 0.7)';
        g.fillRect((i * 37) % W, 40 + ((i * 13) % 22), 2, 2);
      }
      drawLogo(g, W * 0.85, 28, 12);
      const nod = Math.sin(this.time * 3.1) * 0.8;
      g.fillStyle = '#1c2a4a';
      g.beginPath();
      g.ellipse(W / 2, 92, 34, 26, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#c4d4ec';
      g.fillRect(W / 2 - 5, 66, 10, 14);
      g.fillStyle = '#9a1a22';
      g.fillRect(W / 2 - 2, 68, 4, 14);
      g.fillStyle = '#d0a68c';
      g.beginPath();
      g.ellipse(W / 2, 52 + nod, 10, 13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a4c40';
      g.beginPath();
      g.ellipse(W / 2, 43 + nod, 10.5, 6, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#8a9ab4';
      g.fillRect(16, 84, W - 32, 4);
      g.fillStyle = '#1a3c8a';
      g.fillRect(16, 88, W - 32, 10);
      g.fillStyle = '#fff';
      g.fillRect(6, 92, W - 12, 9);
      g.fillStyle = '#d01820';
      g.fillRect(6, 92, 4, 9);
    } else {
      // The title card: the 6 in its ring, SPECIAL REPORT under it.
      const bg = g.createRadialGradient(W / 2, H * 0.4, 4, W / 2, H * 0.4, W * 0.7);
      bg.addColorStop(0, '#2a5ad0');
      bg.addColorStop(1, '#06102e');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      drawLogo(g, W / 2, H * 0.36, 26);
      g.fillStyle = '#d01820';
      g.fillRect(14, H * 0.66, W - 28, 16);
      g.fillStyle = '#fff';
      g.font = 'bold 12px monospace';
      g.fillText(this.header, W / 2, H * 0.66 + 8.5, W - 32);
    }
    // The ticker.
    g.fillStyle = '#0c2470';
    g.fillRect(0, H - 18, W, 18);
    g.textAlign = 'left';
    g.font = 'bold 11px monospace';
    g.fillStyle = '#ffffff';
    g.fillText(this.text, Math.round(crawlX(this.time, this.speed, this.textWidth, W)), H - 9);
    this.texture.needsUpdate = true;
  }

  // Dec 21 (the aliens' Western, Part One's end): Tri-State 6 off the air (bars, PLEASE STAND BY); then, in the
  // snow, a shape: a big smooth head with two black eyes, and a cowboy hat on it.
  // Dec 24: Captain Porchlight's show, the size of a stamp: the house front, him behind his rail, his sign.
  drawCaptain() {
    const g = this.ctx;
    const W = CRAWL_W;
    const H = CRAWL_H;
    const t = this.time;
    const box = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const disc = (c, x, y, r, ry = r) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    box('#c8b688', 0, 0, W, H);
    for (let y = 6; y < 74; y += 8) box('#a8966c', 0, y, W, 1);
    box('#2c7a78', 14, 18, 34, 60);
    box('#a83a30', 18, 22, 26, 56);
    box('#2c7a78', 104, 22, 44, 34);
    box('#7a3e32', 108, 26, 36, 26);
    const x = W / 2 + Math.sin(t * 2.3) * 3;
    const y = 42 + Math.sin(t * 3.7) * 1.5;
    box('#24408c', x - 16, y + 14, 32, 34);
    box('#e0a830', x - 1, y + 18, 2, 24);
    disc('#eab02c', x, y, 15, 16);
    box('#24408c', x - 18, y - 20, 36, 9);
    box('#e0a830', x - 14, y - 12, 28, 3);
    disc(Math.sin(t * 9) > 0 ? '#fff6c8' : '#8a8060', x, y - 18, 3);
    disc('#f4f0e4', x - 6, y - 3, 4);
    disc('#f4f0e4', x + 6, y - 3, 4);
    disc('#0c0c10', x - 6, y - 3, 2);
    disc('#0c0c10', x + 6, y - 3, 2);
    disc('#e8e4da', x, y + 8, 14, 5);
    disc('#e06a28', x, y + 3, 3.5);
    box('#2c7a78', 0, 76, W, 7);
    box('#d8cca8', 0, 83, W, H - 83);
    box('#23468c', 22, 90, W - 44, 28);
    g.font = 'bold 11px monospace';
    g.fillStyle = '#f0c848';
    g.fillText('CAPTAIN', W / 2, 98);
    g.fillStyle = '#f4e8c8';
    g.fillText('PORCHLIGHT', W / 2, 110);
  }

  drawOffAir(shot) {
    const g = this.ctx;
    const W = CRAWL_W;
    const H = CRAWL_H;
    if (shot === 'standby') {
      ['#c4c4c4', '#c4c400', '#00c4c4', '#00c400', '#c400c4', '#c40000', '#0000c4'].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(Math.floor((i * W) / 7), 0, Math.ceil(W / 7), H);
      });
      g.fillStyle = '#05060c';
      g.fillRect(14, 40, W - 28, 44);
      g.fillStyle = '#f2f2f2';
      g.font = 'bold 18px monospace';
      g.fillText('PLEASE', W / 2, 53);
      g.fillText('STAND BY', W / 2, 73);
    } else {
      const k = Math.min(1, this.time / 1.4);
      for (let y = 0; y < H; y += 3)
        for (let x = 0; x < W; x += 3) {
          const v = Math.floor(Math.random() * 150); // cosmetic: not gameplay
          g.fillStyle = `rgb(${v}, ${v}, ${v + 14})`;
          g.fillRect(x, y, 3, 3);
        }
      g.globalAlpha = 0.25 + 0.7 * k;
      g.fillStyle = '#d8d2b8';
      g.beginPath();
      g.ellipse(W / 2, 72, 27, 34, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#050508';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(W / 2 + s * 12, 78, 10, 6, s * -0.5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#1a100a';
      g.beginPath();
      g.ellipse(W / 2, 44, 44, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(W / 2 - 21, 18, 42, 25);
      g.fillStyle = '#c02018';
      g.fillRect(W / 2 - 21, 36, 42, 5);
      g.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }

  // level: the monitors' brightness (the static's own, faint by day).
  update(dt, level = 1) {
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uLevel.value = level;
    this.draw();
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }
}
