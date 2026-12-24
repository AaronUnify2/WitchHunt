// The title cards of the aliens' Western (Dec 21; Aaron: "old school Technicolor film ... the title screen of a
// Western, they're very particular"; render/westernFilm.js is its picture): big wood-type letters on an arc, chrome
// yellow running to orange with a deep red block shadow, over the painted desert. SVG, so they're sharp at any size,
// each line held to a width (textLength) so it fits whatever the font does. The lettering's Rye (src/fonts, SIL Open
// Font License). Shown by a cutscene's osd: { tv: { film: '<card>' } }; film: '' is the picture with no lettering.

const W = 800;
const H = 600;
const FONT = "Rye, 'Rockwell Extra Bold', Rockwell, Georgia, serif";

// One line of type: its block shadow (copies stepping down and right), then its face. arc: how far its middle rises.
function type(text, { y, size, width, arc = 0, face = 'url(#film-gold)', edge = '#fff2c0', shadow = '#7a0c10', depth = 9, x = W / 2 }) {
  const id = `film-${text.replace(/[^a-z]/gi, '')}-${y}`;
  const path = `<path id="${id}" fill="none" d="M${x - width / 2} ${y} Q${x} ${y - arc * 2} ${x + width / 2} ${y}"/>`;
  // Along the curve: a little longer than its width.
  const run = width + (8 * arc * arc) / (3 * width);
  const word = (attrs) => `<text font-size="${size}" ${attrs}><textPath href="#${id}" textLength="${run.toFixed(0)}" lengthAdjust="spacingAndGlyphs">${text}</textPath></text>`;
  let out = path;
  for (let i = depth; i > 0; i--) out += `<g transform="translate(${i} ${i})">${word(`fill="${i === depth ? '#1c0406' : shadow}"`)}</g>`;
  return `${out}${word(`fill="${face}" stroke="${edge}" stroke-width="${size > 60 ? 2 : 0.8}" paint-order="stroke"`)}`;
}

// A small line: cream, one soft shadow.
function small(text, y, size, width) {
  return type(text, { y, size, width, face: '#fff4d2', edge: '#fff4d2', shadow: '#3a0a0c', depth: 3 });
}

// A rule with a diamond in its middle.
function rule(y, half) {
  return `<g fill="#ffd24a" stroke="#5a0a0c" stroke-width="1.5"><path d="M${W / 2 - half} ${y} L${W / 2 - 16} ${y - 3} L${W / 2 - 16} ${y + 3} Z"/><path d="M${W / 2 + half} ${y} L${W / 2 + 16} ${y - 3} L${W / 2 + 16} ${y + 3} Z"/><path d="M${W / 2 - 10} ${y} L${W / 2} ${y - 9} L${W / 2 + 10} ${y} L${W / 2} ${y + 9} Z"/></g>`;
}

const CARDS = {
  present: () => small('WE, THE PEOPLE FROM ABOVE,', 190, 38, 560) + small('HAVE MADE', 262, 28, 190) + type('A MOTION PICTURE', { y: 372, size: 62, width: 640, arc: 0, depth: 6 }),
  title: () =>
    type('THE RANGER', { y: 226, size: 104, width: 660, arc: 52 }) +
    type('FALLS DOWN', { y: 352, size: 118, width: 700, arc: 0, depth: 11 }) +
    rule(402, 250) +
    small('A TRUE STORY', 448, 34, 290) +
    small('IN ALL OF THE COLORS', 566, 22, 300),
  hero: () => small('STARRING', 180, 28, 180) + type('THE HERO', { y: 306, size: 96, width: 560, arc: 24 }) + rule(346, 170) + small('AS THE HERO', 400, 36, 270),
  ranger: () =>
    small('AND', 170, 26, 74) + type('TOM HALE', { y: 296, size: 96, width: 560, arc: 24 }) + rule(336, 170) + small('AS THE RANGER', 390, 36, 320),
  end: () => type('THE END', { y: 318, size: 132, width: 620, arc: 34, depth: 12 }) + rule(372, 200),
};

// The Bigfoot documentary's (Dec 24; tools/cutscenes/bigfoot.py): what a 1991 cable show thought a mystery looked like: a purple
// night, firs, a glow behind them that could be anything, chrome letters with a hard shadow. Whole pictures, nothing behind them.
const SANS = "'Arial Black', 'Roboto', 'Helvetica Neue', Arial, sans-serif";
function firs(y, tall, step, fill, seed) {
  let d = `M0 ${H} L0 ${y}`;
  for (let i = 0, x = 0; x < W + step; i++, x += step) {
    const h = tall * (0.62 + 0.38 * Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453 % 1));
    d += ` L${x} ${y} L${(x + step * 0.2).toFixed(0)} ${(y - h * 0.45).toFixed(0)} L${(x + step * 0.13).toFixed(0)} ${(y - h * 0.45).toFixed(0)} L${(x + step * 0.36).toFixed(0)} ${(y - h).toFixed(0)} L${(x + step * 0.6).toFixed(0)} ${(y - h * 0.45).toFixed(0)} L${(x + step * 0.53).toFixed(0)} ${(y - h * 0.45).toFixed(0)} L${(x + step * 0.76).toFixed(0)} ${y}`;
  }
  return `<path d="${d} L${W} ${H} Z" fill="${fill}"/>`;
}
function chrome(text, y, size, width, depth, face = 'url(#cable-chrome)') {
  const word = (attrs) => `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-style="italic" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" ${attrs}>${text}</text>`;
  let out = '';
  for (let i = depth; i > 0; i--) out += `<g transform="translate(${i} ${i})">${word(`fill="${i === depth ? '#12041c' : '#4a1050'}"`)}</g>`;
  return out + word(`fill="${face}" stroke="#fff6e0" stroke-width="${size > 60 ? 2.4 : 1.2}" paint-order="stroke"`);
}
const cable = (words) => `<defs><linearGradient id="cable-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#150a34"/><stop offset="0.52" stop-color="#4c1a66"/><stop offset="0.78" stop-color="#c24a5c"/><stop offset="1" stop-color="#f0a04c"/></linearGradient><linearGradient id="cable-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0.12" stop-color="#eaf6ff"/><stop offset="0.5" stop-color="#4aa8c8"/><stop offset="0.56" stop-color="#163a66"/><stop offset="0.86" stop-color="#ffd27a"/></linearGradient><radialGradient id="cable-glow"><stop offset="0" stop-color="#c8ffe0" stop-opacity="0.95"/><stop offset="0.4" stop-color="#58d8b0" stop-opacity="0.42"/><stop offset="1" stop-color="#58d8b0" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#cable-sky)"/><ellipse cx="400" cy="452" rx="330" ry="170" fill="url(#cable-glow)"/>${firs(520, 190, 58, '#2a1040', 3)}${firs(600, 230, 84, '#0c0416', 8)}${words}`;
Object.assign(CARDS, {
  bigfoot0: () => cable(''),
  bigfoot1: () => cable(chrome('BIGFOOT:', 214, 128, 640, 12)),
  bigfoot2: () => cable(chrome('BIGFOOT:', 214, 128, 640, 12) + chrome('ALIEN?', 316, 70, 270, 7)),
  bigfoot3: () => cable(chrome('BIGFOOT:', 214, 128, 640, 12) + chrome('ALIEN?', 316, 70, 270, 7) + chrome('VISITOR FROM', 392, 48, 420, 5) + chrome('ANOTHER DIMENSION?', 448, 48, 600, 5)),
  bigfootThanks: () => cable(chrome('OUR THANKS TO', 236, 40, 380, 4) + chrome('EARL PRUITT', 316, 74, 520, 7) + chrome('1991', 392, 34, 90, 4)),
  // The tape with nothing on it: snow.
  bigfootSnow: () => `<defs><filter id="cable-snow" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.42 0.7" numOctaves="1" seed="2"><animate attributeName="seed" values="2;9;4;17;6;23;11;31" dur="0.4s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence><feColorMatrix type="matrix" values="1.6 0 0 0 -0.45 1.6 0 0 0 -0.45 1.6 0 0 0 -0.42 0 0 0 0 1"/></filter></defs><rect width="${W}" height="${H}" fill="#101216"/><rect width="${W}" height="${H}" filter="url(#cable-snow)" opacity="0.8"/>`,
});

export const FILM_CARDS = Object.keys(CARDS);

// A card's SVG, or '' for none (or one there isn't).
export function filmCard(name) {
  const card = CARDS[name];
  if (!card) return '';
  return `<svg${name.startsWith('bigfoot') ? ' class="video"' : ''} viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="${FONT}"><defs><linearGradient id="film-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="#fff08a"/><stop offset="0.55" stop-color="#ffc21c"/><stop offset="1" stop-color="#f2600c"/></linearGradient></defs>${card()}</svg>`;
}
