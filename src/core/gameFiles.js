// What the game downloads, and in what order (Dec 25; Aaron, on slow internet: the training film "didn't load on the first
// time"). Everything used to come at once, so what the opening needed shared the line with 17 MB he'd not see for an hour. Now
// each file has a turn (RANK), in the order the story comes to it; core/downloads.js fetches a turn at a time.
//
// Nothing here needs three.js: main.js starts the first of it before the game itself has arrived.

export const PEOPLE = ['ellen', 'wyatt', 'junie', 'agent1', 'agent2', 'agent3']; // the family and the Men in Black
export const CAMPERS = ['camperDan', 'camperJess', 'camperMarcus']; // on the camcorder's tape
export const HANGED = ['hangedA', 'hangedB', 'hangedC', 'hangedD']; // and what she made of them, and of Kyle who held it (encounters/FamilyPlot.js)
export const PILE_PEOPLE = ['pile1', 'pile2', 'pile3', 'pile4', 'pile5', 'pile6']; // the ones on the Pile (render/pileBodies.js)
export const PILE_FILES = [...PILE_PEOPLE, 'pileheap']; // (and what they're on: render/pileParts.js)
export const WORM_CLOTHES = ['worm1', 'worm2', 'worm3']; // what the worms her sigils raise go about in (render/WormRenderer.js)
export const NEWS_PEOPLE = ['newsAnchor', 'lindaPrice']; // Tri-State 6's two (story/NewsReports.js): Dale the first morning, Linda after the tunnel
export const ROOMS = ['station'];

export const RANK = {
  first: 0, // the family and the station: before there's anything to see
  now: 1, // something's waiting for it on screen
  title: 2, // the title's music
  opening: 3, // the training film
  near: 4, // Tom's walking up to it
  sounds: 5, // the everyday ones
  later: 6, // + the place in LATER: 6.00, 6.01 ...
  shelf: 8, // put by on the tablet for later on, not into the game's memory
};

// What comes while he plays, in the order he's likely to meet it: Earl's store at the first dawn (and his mutant), the campground
// and its tape, the Hanged, the Pile, the farmhouse, the crash and the outpost's greys.
export const LATER = [
  { room: 'quad' }, // (in the yard from the first minute; its plain one stands there till then)
  { person: 'newsAnchor' }, // (on the news as the first night ends)
  ...['sedan', 'pickup', 'police', 'wagon', 'army', 'leavings'].map((room) => ({ room })), // (the cars along the roads: he passes them on his way to the store)
  { room: 'store' },
  { room: 'camp' }, // (the campers' camp, the next place after it)
  { person: 'witch' }, // (she's at the trees as he leaves it)
  ...WORM_CLOTHES.map((person) => ({ person })), // (and what comes up at the sigils she plants after)
  { person: 'prickle' },
  ...CAMPERS.map((person) => ({ person })),
  ...HANGED.map((person) => ({ person })),
  ...PILE_FILES.map((person) => ({ person })),
  { room: 'laurel' }, // (what's shoved over the cave by the tunnel, and the cave: the same place)
  { room: 'cave' },
  { room: 'utework' }, // (what the soldiers had round the ute at the outpost)
  { person: 'lindaPrice' }, // (the news again, once he's been to the tunnel)
  { room: 'farmhouse' },
  { person: 'grey' },
  { person: 'elite' },
  { room: 'ute' }, // (with a gun in its tray: the outpost, and Part Two)
];

// Sounds a scene can't start without, long ones: they come in the story's order too, not with the everyday ones.
export const LONG_SOUNDS = ['news1', 'porchlight1', 'news2', 'bigfootHost', 'bigfootEarl', 'unlit1', 'western'];

// The training film's voice (Dec 26): it's the first thing he hears in a New Run, so it comes with the film.
// Jan 2: and the technician's (and the Caller's), in the two scenes straight after it.
export const OPENING_VOICES = ['training', 'gzVoice'];

// Put by on the tablet once all that's in: the films on the sets, each let go of after it's been shown.
export const SHELF = { rooms: ['porchlight', 'unlit', 'bigfoot'], people: ['lamplit', 'earl', 'mystery'] };

const BARE = ['witch']; // no picture: she's a shadow (render/witchBody.js)
export const personFiles = (id) => (BARE.includes(id) ? [`people/${id}.bin`] : [`people/${id}.bin`, `people/${id}.webp`]);
export const roomFiles = (id) => [`rooms/${id}.bin`, `rooms/${id}.webp`];
export const filesOf = ({ rooms = [], people = [], borrowed = [] }) => [...rooms, ...borrowed].flatMap(roomFiles).concat(people.flatMap(personFiles));

// The turn a sound's file has (path: 'sfx/news1.mp3').
export function soundRank(path) {
  const name = path.replace(/^.*\//, '').replace(/(_\d+|_set)?\.\w+$/, '');
  if (path.startsWith('music/title') || name === 'titleShriek') return RANK.title;
  if (OPENING_VOICES.includes(name)) return RANK.opening;
  const i = LONG_SOUNDS.indexOf(name);
  return i < 0 ? RANK.sounds : RANK.later + 0.005 + i * 0.03;
}
