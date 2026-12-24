# The indoor places: the plan

*Dec 24. Aaron: "use your updated 3D modeling capabilities to do a pass over the ranger station, the Bigfoot gas station, Earl Pruitt's shop that is, and the farmhouse... the indoor spaces can be a little bit clustered, not everything that's in the spaces reads as what it's meant to, so it just sort of seems like vague stuff. Maybe you could redo these spaces a little bit more intentionally."*

He's said to push to main when it's finished. How they are now: `docs/concept-art/before-rooms.png`. Now: `after-rooms.png`; side by side: `rooms-before-after.png`. **Built (Dec 24); his picks: all A.** What came out different is at the end.

## What's wrong with them now

- **Everything's a box.** A kettle, a coat, a loaf and a teddy bear are all plain blocks in one flat colour, with nothing printed, grained or worn. Up close they're guesses.
- **Too many small things, evenly spread.** Around thirty kinds of thing in the store, more in the farmhouse. Nothing's the main thing, so the eye slides over all of it.
- **Nothing sits on anything.** No shade where a thing meets the floor or the wall, so it all floats.
- **Some of it's simply wrong:**

| Where | What |
|---|---|
| Store | Earl's wall of Bigfoot photos faces into the wall: nobody's ever seen it. The wall over his souvenirs is bare |
| Store | The LIVE BAIT sign is eight pale squares. The price list's board and the clock are sunk in the wall; only bits show |
| Farmhouse | From inside, the windows are curtains on a blank wall. A mirror and a sampler hang across one, a shelf of jars across another |
| Farmhouse | Earl's armchair, his boots and his radio are in the children's bedroom |
| Farmhouse | Earl's map is a blank sheet with dots on it |
| Station | The fire poster, the family photographs and the big wall map are blocks of colour |
| Station | All the living's crammed in the west half; the east half is a couch in the dark |

## The plan (third draft)

**Four rules for every room.**
1. **One job, one first look.** Each room has one thing you see first from its door, and the light falls there.
2. **Fewer things, in groups, with bare space between.** A big piece, what belongs with it, then nothing. Small things only where someone was using them.
3. **Whatever stays is made properly:** its true outline (turned, bent, sewn, sagging), a painted surface (grain, rust, print, labels), and shade where it touches the floor and walls.
4. **If you can use it, it looks like it.** What Tom searches or takes stands clear of the dressing.

**The ranger station: a home that's become a command post.**
- *First look:* Ellen's board and the station plan, lit, on the wall facing the door.
- *West, the kitchen:* the woodstove, the table and four chairs, one counter with a sink, a stove and a fridge.
- *East, the family's corner* (pick 3): the couch turned in, a lamp, a rug, the bookshelf, photographs with the family in them.
- *By the front door:* coats and boots, and nothing else.
- *The comms room:* the desk, the radio, the three screens; the gun rack; a real map of the district; the bunks and Junie's drawings.
- *Goes:* the antlers, the snowshoes, the bear poster, the roster, the calendar, the notices, the binders, the fire sign, half the kitchen.

**Earl's store: a gas station that turned into a Bigfoot shop.**
- *First look:* the carved Bigfoot (pick 2), Earl's photo wall lit up behind him.
- *Left:* the counter, the till, the phone, cigarettes behind. One table of souvenirs: plush Bigfoots, mugs, shirts.
- *Right:* two aisles of groceries you can name (tins, crackers, bread, motor oil), each kind together on its shelf, with bare shelves where it's been picked over. The drinks coolers, with drinks in them.
- *Back:* the bait chest and the rods, under a sign that can be read.
- *The office:* Earl's desk with his note under the lamp. *The stockroom:* the safe, the boxes, the scanner.
- *Goes:* the pennants, the gumball machine, the postcard spinner, the magazine rack, the paper stand, the shirt rail, the coffee counter, the litter all over the floor (the knocked-over shelf keeps its one spill).

**The farmhouse: a family that got up from the table.**
- *First look:* supper on the table under the lamp, Marcy's journal beside it, one chair on its side.
- *Along the back:* the cookstove with the shotgun over it, the sink under a real window, the fridge with the children's drawings.
- *The front corner:* Earl's chair, back where it belongs, with his radio, his boots, and the photographs over it.
- *The children's room:* two beds, and the open window with a chair pulled up to it. That window is the story, so the room's light comes from it.
- *Goes:* the mirror, the sampler, the candlesticks, the kite, the toy chest, the flypaper, the herbs, the lunch boxes, the second shelf.

**What doesn't change.** The walls and doors, the fight in the store's aisle, every search and what's in it, what Tom can look at, the shotgun, the journal, the safe, the workbench, the opening scene in the comms room. No new words on screen. No new lights: the ones there are get moved.

## How it got here

- **First draft:** remake every item as it is, but better. *Wrong:* it'd be the same clutter, better made. He said "more intentionally".
- **Second draft:** cut it down and build the pieces in the game's code, as now. *Wrong:* no shade where things touch, so they'd still float; and three places would each get their own chair.
- **Third draft (this one):** one workshop of pieces (`tools/rooms/`, beside the people's), used by all three places, each room put together there with its shade worked out ahead of time, as one mesh and one picture. *Checked against:* the tablet (fewer things to draw than now, not more), the torch (dull surfaces: no glare), the mutant's way out of the aisle, the dead's way through the station, and the opening scene, which needs the comms room there from the first second.

## The picks

1. **How much goes?** A (mine): about half the things, and what's left made properly. B: keep nearly everything, remade. C: down to the bare furniture.
2. **Earl's carved Bigfoot?** A (mine): move him to the far end of the middle aisle, facing the door: a tall dark shape before you know what it is, with the real monster round the corner. B: leave him by the front window.
3. **The station's empty east end?** A (mine): the family's corner. B: a second work area, with the workbench and the guns out where you can see them.

## As built (Dec 24)

His picks: **1A, 2A, 3A.** All three places, in `tools/rooms/` (its README says how to make them again), read by `src/render/rooms.js`.

- **Every search, note, gun and look is where it was or a step from it**, and gives what it gave.
- **The store is the plan's other way round** as you come in: the counter and the souvenirs on the right, the drinks and the groceries on the left. It's how the building always was.
- **The farmhouse's floor:** a board of the old one stood 10 cm over it, and everything in the house was sunk to its ankles in it. Gone.
- **Earl's radio is a stereo** (Aaron, while it was being built): a tuner, a tape deck, a turntable, two big speakers, his records underneath. On when Tom first gets there.
- **The children's lamp is off.** Their room's light is what comes in at the open window, power or none.
- **The pantry's door stands open** on its shelves, so you see there's something in it.
- **How much there is to draw is about what it was** (pieces, then thousands of triangles, on much the same views): the station 86 and 234 before, 90 and 252 now; the store 131 and 295 before, 127 and 301 now; the farmhouse 108 and 258 before, 103 and 258 now.
