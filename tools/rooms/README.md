# The rooms' workshop

The indoor places, made ahead of time: the ranger station, Earl's store, the Pruitts' farmhouse (Dec 24; the plan and why:
`docs/ROOMS_PLAN.md`). Each is one mesh and one picture, with its shade worked out, in `public/rooms/<id>.bin` and `.webp`;
the game reads them with `src/render/rooms.js`.

    pip install numpy pillow scipy scikit-image fast-simplification embreex xatlas mapbox-earcut
    cd tools/rooms && python3 farmhouse.py        # about half a minute; or station.py, store.py

- `kit.py`: shapes (box, panel, lathe, tube, sheet, sculpt ...), `Thing` (a piece), `Room` (what's in one, and `bake()`).
- `paint.py`: what things are made of (wood, painted wood, metal, cloth, wallpaper ...) and `Sign` for lettering.
- `pieces.py`: the furniture and the small things all three places share. `prints.py`: maps, photographs, children's drawings.
- `carving.py`: Earl's Bigfoot.
- `calls.py`: the training film's call centre and break room, for `src/render/trainingCalls.js`.
- `porchlight.py`, `training.py`, `bigfoot.py`, `unlit.py`: film sets, for `src/render/porchlightFilm.js`, `trainingFilm.js`, `bigfootFilm.js` and `unlitFilm.js`; each says its own frame at the top. A group in
  the room's `ghosts` isn't always there, so it leaves no shade on anything.
- `quad.py`, `cars.py` (five of them, and what's under their hoods), `leavings.py` (what's left in them), `ute.py`; `vehicles.py` is what they share. An origin on the
  ground under the middle, its nose to +z.
- `camp.py`: the campers' camp, the one place out of doors. In the campground's frame, its x turned round (`at_()` does it). `before` and `after` are what the attack changed.
- `laurel.py` (the rubble at the tunnel, each rock its own), `cave.py` (the Mothman's cave behind it), `utework.py` (what the soldiers had round the ute at the outpost, in the ute's own frame).
- `station.py`, `store.py`, `farmhouse.py`: the places. Metres, y up, yaw in degrees as three.js has it, a piece's front to +z.
  The station's x and z are its cabin's; the store's and the farmhouse's x is their clearing frame's turned round.

What to know:

- **Everything in a room has to say what it is from where he stands.** If a thing can't, it's bigger, or it's out.
- A group of its own (`group='seat'`) is something the game moves, takes away or lights: 'glow...' isn't shaded, 'pane' is
  the windows' glass (tinted with the hour), 'fire' and 'dial' are a stove's and a stereo's.
- `eyes((x0, x1, z0, z1), ...)` is where Tom can be: what can't be seen from there is left out, and the picture's detail goes
  to what's near him.
- What he can't walk through is the game's (`src/render/stationInterior.js`, `GasStationProps.js`, `pruittFarmModel.js`), and
  so is anything searched that opens (`ajar` in the place's data, `src/render/SearchLids.js`): move a piece and move them too.
- `tests/rooms.test.js` holds the files to what the game expects of them.
