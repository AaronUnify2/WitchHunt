// The comms room's monitors showing an emergency alert (Dec 18, the opening, opening.wake; Aaron's pick: an
// emergency-alert crawl on the three CRTs). An EAS-style card: a red band with the alert's name, a big
// instruction on blue, and a crawl of the alert's text along the bottom, drawn small on a canvas (blocky, like a
// character generator) and shown through a CRT's scanlines, flicker and roll. One texture for all three screens.
// StationRenderer.setCrawl swaps it onto the screens and back to their static ('station:crawl'; a cutscene's
// crawl ends with it).

import * as THREE from 'three';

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
// (px a second) }.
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
