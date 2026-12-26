# The people's workshop

Makes the family and the Men in Black ahead of time: each is sculpted, painted and saved to `public/people/<id>.bin` and `<id>.webp`.
The game only loads them (`src/render/people.js`); nothing here runs in it. Without the files, the old figure (`render/familyLooks.js`) stands in.

## Making one

    python3 -m venv venv && . venv/bin/activate
    pip install numpy scipy scikit-image trimesh xatlas fast-simplification opencv-python-headless pillow
    python ellen.py              # about 35 s, into public/people/
    python ellen.py some/folder  # or somewhere else, to look at first
    ONLY=head,hair python ellen.py some/folder  # some of the pieces, quicker

## What's here

- `kit.py`: the sculpting (smooth shapes blended together), the skeleton and which bone moves what, painting and shading, saving.
- `head.py`: a head from a picture. The front of the face is the shape measured in the concept art (`faces.json`); the skin is the art's own,
  with its light evened out so the game's light can do the work. `lit` says which side the art is lit from; `age` draws the lines of the years.
- `parts.py`: hands, shoes, buttons, seams, and `build()`.
- `clothes.py`: what's shared: jumpers, trousers, a suit with its shirt and tie; `Placed` puts a head at someone's own height and size.
- `lids.py`: finds the eyes' openings and the skin beside them, for the lids the game closes over them (a face from a picture has its eyes open).
- `ellen.py`, `wyatt.py`, `junie.py`: their measurements, colours, clothes. A new person is a file like these.
- `agents.py`: the three Men in Black. There's no art of them: their faces are mixed from the family's and reshaped (`head.Blend`, `man`).
- `townsfolk.py`: the six small people on the Pile (`pile1`..`pile6`, about 2,500 triangles each); their tops are painted pale and dyed in the game.
- `staff.py`: everybody in the training film: its staff, the two reviewers beside Ellen, and five small ones for the call centre's crowd (`python staff.py [out] [names]`). `films.py`: Earl in 1991, the cable show's host and the Unlit Room's (`suited` puts one of the agents' suits on somebody else in other colours; `Beard` and `Tache`). `python films.py ../../public/people earl` makes one; `SIZE=512` a smaller picture.
- `campers.py`: the four campers, alive (the camcorder's tape) and as the Hanged: the same face, hair and clothes both ways. `Coat` makes a checked shirt, a fleece, a field jacket or a work coat; `ripped` ages any cloth; `Noose` ties a rope round a neck and writes where the game's rope goes on (`knot`).
- `pileheap.py`: the Pile's heap, its wound, its eyes' sockets and the thirty places its people go. Its `EYES` must match `config.pile.seams.at`. `SIZE=1024` makes it quicker.
- `witch.py`: the witch (Dec 26): roots melted into one body, hollow at the ribs; crown, claws and thorns as thin tubes. No picture: `uv` says how open each point is to the light and how much of her eyes' red falls on it (`src/render/witchBody.js`). Her strips are made in the game (`src/render/witchStrips.js`).
- `news.py`: Tri-State 6's two newsreaders (Dec 26): Dale Whitcomb and Linda Price, an agent's suit in other colours, faces with the brows lifted for the camera. Their mouths go on Aaron's takes (`src/data/newsWords.json`); the studio's lamps are `studioLit` in `src/render/FamilyRenderer.js`.
- `worms.py`: the clothes of the worm people her sigils raise (Dec 26): a coat and hat, a suit, a checked shirt and cap, with nobody in them. The worms are made in the game (`src/render/wormBody.js`, `docs/WORM_PEOPLE_PLAN.md`).
- `prickle.py`: the prickle zombie, on the mutant's skeleton (`JOINTS` must match `src/render/mutantModel.js`). It writes where each prickle grows, its sore and its eyes; the prickles themselves are drawn by the game.
- `grey.py`: the aliens: one body and everything any of them wears or holds, in one file (`JOINTS` must match `ALIEN_JOINTS` in `src/render/alienModel.js`). `COVERS` says which clothes hide which skin. Its guns are the game's own, at the size of the ones in Tom's hands. About 90 seconds and a bit at `SIZE=2048`, the size it's shipped at.
- `elite.py`: their armoured one, on `ELITE_JOINTS`. Anything painted `LIT` glows in the game.
- How they hold a gun (`HOLDS` in `src/render/greyBody.js`, `LEVELLED` and `PORTED` in `eliteModel.js`) was worked out so both hands land on it. Change a gun's size or its `LEAN` and those need doing again.
- `faces.json`: 478 points on each face in `docs/concept-art/<id>-2.jpg` (measured once with MediaPipe's face mesh).

## A new person

1. Copy `ellen.py` (or, for a man in a suit, add to `agents.py`), change the head's settings and the clothes, and build.
2. Add the id to `PEOPLE` in `src/render/people.js`. `tests/people.test.js` then checks the file, the skeleton and the poses.
3. Look at them sitting, kneeling, walking and lying down: cloth that crosses the hips needs its weights right (`SEAT` and `skirt_weights` in `ellen.py`).
