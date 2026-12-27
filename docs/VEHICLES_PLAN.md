# The quad, the cars and the ute: the plan

*Dec 27, 2026. Aaron: "do you mind taking a look at the 3D model for the quad, the ute with the turret on it, and the cars that are in the game? Again, all work done by an older model, and I'm sure that you can step up the quality."*
How they are now: `docs/concept-art/before-vehicles-dec27.jpg`. He took all three as recommended (Dec 27: "go ahead and do all your picks on the cars").

## What's off

| | Now | It should be |
|---|---|---|
| **The quad's body** | Flat planks for fenders, a box for a tank, gaps you can see through | Moulded plastic: curved fenders over the wheels, a sculpted tank, a padded seat |
| **The quad from the saddle** | Bare handlebars that steer themselves; two green planks; a pale grey bar the torch whites out | The view he has for most of the ride: his hands, the fenders, the front tyres turning |
| **The cars' windows** | Black, painted on. Nobody ever sat in there | Glass, dusty, with seats and a wheel behind it |
| **Under a hood** | A black hole with a battery floating in it | An engine, hoses, the battery on its tray |
| **An open trunk or door** | A black hole | A trunk's floor and carpet; a cabin |
| **Wheels** | Blank white discs | Steel wheels, hubcaps (one missing), tread, flat tyres that sag |
| **Bodies** | One smooth colour with orange specks | Faded paint, dents, rust along the bottoms, dust, pine needles where they'd gather |
| **Variety** | 18 of the 34 cars on a map are the same sedan; the sheriff's is that sedan again | Different cars, each with its own damage |
| **A burnt-out car** | The same car painted black, white hubcaps and all | Bare scorched metal, no glass, wheels down on their rims |
| **The ute** | The best of them in shape. Its panels are flat, and the hood goes pale mint in the torch | The same truck, with real panels, plate steel that was welded on, and a proper gun |

Where they are: the quad, all of Part One; the cars, everywhere from Day 1; the army trucks, the outpost; the ute, Part Four.

## The plan (third draft)

1. **Made ahead of time in the rooms' workshop**, like the farmhouse and the store: real shapes, painted surfaces, the shade worked out, one picture each. New file: `tools/rooms/vehicles.py`.
2. **The quad first.** It's the one he looks at most. A nineties ranger-district workhorse: the same olive and yellow stripe, the same rope, jerry can, bedroll and tool box, so it's still his. Front wheels that steer, a suspension that moves.
3. **The cars.** No real makes: a big square American sedan, a work pickup, the sheriff's car (its own car now: push bar, spotlight, a cage behind the seats), the army truck with a canvas that sags. Left out for a week, not twenty years: dust, needles, a smashed window, mud up the sides. The old ones wear old rust.
4. **Openings that open on something:** an engine bay, a trunk, a cabin.
5. **A dash light that blinks red on a car whose alarm is armed.** Nothing warns him now. No text: he looks through the glass first, and learns it.
6. **Each car says one thing about who left it**, from a short list, dealt out by the map: a child's seat, a road map open on the dash, bags packed to the roof, a dog's lead, a hospital bracelet on the mirror. No prompt, no word from anyone.
7. **The burnt ones are their own model.**
8. **The ute last**, keeping what it is (right-hand drive, bull bar, snorkel, the gun in the tray). Plate steel shield with weld lines, a belt that feeds from the can, sandbags round the gunner's feet, mud.
9. **The game's numbers don't move:** the same sizes, the same places to stand, loot, batteries, alarms, speeds and hit places.

## What the critique changed

- *First draft:* all of them at once, the ute first because it's the showpiece. He won't see it till Part Four, and he's on the quad in the first five minutes. **So** quad, cars, ute.
- *First draft:* full insides on every car. 34 cars on the map, and a tablet. **So** two versions of each: the whole thing within about 25 m, and a plain one beyond, where the glass is too dark to see in. Today all 34 are drawn in full wherever he is (138,000 triangles); this should cost less, not more.
- *Second draft:* rust and wreckage all over. The world ended last week. **So** it's dust and hurry: doors left open, a wheel in the ditch. Rust only on what was old already.
- *Second draft:* shiny new paint and glass would glare in the torch, which he dislikes. **So** dusty paint, dark colours, and the glass shows a faint streak, not a flare. Checked at 1, 3 and 8 metres.
- *Third draft:* something left behind in every car. By the tenth it's a gimmick. **So** about one in three, and never the same thing twice on a map.
- *Third draft:* the cars' loot is under different rules from what's seen inside. If he sees a bag, he'll want it. **So** nothing on show looks like something he can take.
- *Slow internet:* about half a dozen new files. **So** they come after the start, the quad first, and today's models stand in until they land.

## His picks

1. **Looking inside the cars?** A (recommended): yes. Seats, dash and an engine, now and then something left behind, and a red light blinking on the dash if the alarm's armed. B: dark glass, outsides only.
2. **More kinds of car?** A (recommended): one more, a family station wagon with a loaded roof rack, so the map isn't half the same sedan. B: just the ones there are now.
3. **His hands on the quad?** A (recommended): Tom's hands on the handlebars, turning with them, his thumb on the throttle. B: bare handlebars, as now.

## Not in this unless he asks

The alien quad, the dozer. (If the quad's frame changes, the greys' rebuilt one ought to match it later.)

## As built (Dec 27)

His picks: all A. The quad, five kinds of car (the wagon's new) and the ute, in `public/rooms/`, each with the plain old one standing in till it's downloaded.
Pictures: `docs/concept-art/before-vehicles-dec27.jpg`, `after-cars-dec27.jpg`, `after-ute-dec27.jpg`.

- About two in five family cars have something left in them (the plan said one in three).
- The flashlight's put away in the ute: at arm's length it burned everything to white, whatever the paint. A little of its spill's left.
- The ute's gunner has Tom's hands; its driver has none (he'd asked for that).
