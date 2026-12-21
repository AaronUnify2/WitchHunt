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
    small('AND', 170, 26, 74) + type('TOM HALE', { y: 296, size: 96, width: 560, arc: 24 }) + rule(336, 170) + small('AS THE RANGER', 390, 36, 320) + small('(HE WAS NOT AVAILABLE)', 440, 22, 310),
  end: () => type('THE END', { y: 318, size: 132, width: 620, arc: 34, depth: 12 }) + rule(372, 200) + small('OF THE RANGER', 424, 30, 270),
};

export const FILM_CARDS = Object.keys(CARDS);

// A card's SVG, or '' for none (or one there isn't).
export function filmCard(name) {
  const card = CARDS[name];
  if (!card) return '';
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="${FONT}"><defs><linearGradient id="film-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="#fff08a"/><stop offset="0.55" stop-color="#ffc21c"/><stop offset="1" stop-color="#f2600c"/></linearGradient></defs>${card()}</svg>`;
}
