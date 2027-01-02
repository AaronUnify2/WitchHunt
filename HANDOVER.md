# Handover

**Two standing rules (Aaron, Dec 22; docs/DESIGN.md):** every piece of on-screen text must fight for its existence; and if a mechanic can't be
explained through an affordance, consider revising the mechanic before adding explanatory text.

## The ute, just to play with (Jan 2, 2027)

On the branch; waiting on his yes for main. PLAYTEST round 171, OPEN_QUESTIONS #1255-1256. Tests: `tests/outpostUte.test.js`.

- The outpost's ute starts first time and is his (`OutpostUte.js`; flag `outpostUte` is set as it starts). No wave, and he's never put on the gun.
- **`DyingEngines`**: closer to the plane, and not for good. A vehicle says `backing` (the stick held back); dead, it catches after `dyingEngines.back` seconds and runs till he's `nearer` metres closer again.

## The opening's voices (Jan 2, 2027)

On main (he said yes, Jan 2). PLAYTEST round 170, OPEN_QUESTIONS #1252-1254. Tests: `tests/openingWake.test.js`. docs/OPENING_PLAN.md, "His voices in".

- Aaron's two Suno takes (the technician; the Caller saying the same lines) are in `tools/cutscenes/takes/`; `tools/cutscenes/opening_voice.py` makes `public/audio/sfx/gzVoice.mp3` from them, one file for both scenes, played a piece at a time (`sfx` events' `offset`/`until`).
- The Caller now gives back "Please. Is anyone there?" and "Who is this?", then answers his second "Who is this?" with "This is Site GZ. Is any...". `opening.wake` is 3.8 s longer.
- Nobody but Aaron can judge the sound: checked here only by measuring (levels against the training film, the hum and the surge; how clear the words stay; pitch). Waiting on his ear.

## Aaron's playtest notes (Dec 27, last)

On main (he said yes, Dec 27). PLAYTEST round 169, OPEN_QUESTIONS #1248-1251. Tests: `tests/playtestDec27.test.js`, `pile.test.js`.

- **`render/shovelModel.js`**: one shovel for everywhere (his hands, the garage, the quad's rack, Earl's, the sawmill's). Pass `light` for his hand (no lights there); without it the colours are dimmed for the torch.
- **The quad's model is told when nobody's riding** (`Quad.update`): it was only updated while driven, so Tom's hands stayed on the bars.
- **`Station.seatFamily(seats)`**: where the family are at home, if it isn't the comms room. `placeFamily(i, null)` goes there. Day 1 till dark it's the lounge (`FamilyStations.placeLounge`).
- **The Pile's charges** pick their place as they come up (`Pile.placeCharge`: side, angle, high), instead of one fixed side.

## The dozer at Laurel Gap and the ute at the outpost (Dec 27, late)

On main (he said yes, Dec 27). The plan and what was built: docs/PART_ONE_MACHINES_PLAN.md. PLAYTEST round 168, OPEN_QUESTIONS #1238-1247. Tests: `tests/laurelDozer.test.js`, `outpostUte.test.js`, the end of `experimentalVehicles.test.js`.

- **Part One borrows the Part Two dozer and the Part Four ute** (one of each in the game). `lent()` / `lent` is "till `planeDone`"; after that `CordonDozer` and `UteChase` have them as before. Flags `laurelDozer` and `outpostUte`: his, stood where he leaves it.
- **`encounters/LaurelDozer.js`**, the rubble (`data/laurelRubble.json`, `RoadNorth.js`), and the cave behind it (`BigfootCave.js`: in Part One it ends in two eyes and COMING IN PART TWO).
- **`encounters/OutpostUte.js`**: where it stands, and its one turn of the key. (The bad starter and the last wave went on Jan 2: see the top.)
- **`world/DyingEngines.js`**: near the crashed plane the ute's and the dozer's engines miss, then die (`stalled`). Not the quad: he rides that to the ship.
- **`world/VehicleLamp.js`: one real headlamp between all the vehicles**, lent to the one he's on, else to one left lit. Don't give a vehicle a light of its own: each one costs on every surface, lit or not.
- **A ute stood still with him in it is solid now** (`Ute.standOrGo`, `config.ute.standing`): the dead used to walk into it, under the gun, where he couldn't shoot them. That helps the ute chase too.
- The black box round the cave (`caveShell`) is there because daylight came through where two rocks meet.
- **Not done:** the quad can't be towed. If he takes the ute, the quad stays at the outpost; Part Two takes the quad wherever it is.

## The vehicles and the campground, made ahead of time (Dec 27, late)

On main (he said yes, Dec 27). PLAYTEST round 167, OPEN_QUESTIONS #1233-1237. Tests: `tests/quadModel.test.js`, `carModels.test.js`, `uteModel.test.js`, `camp.test.js`.

- **All from `tools/rooms/`** (`vehicles.py` what they share, `quad.py`, `cars.py`, `leavings.py`, `ute.py`, `camp.py`), into `public/rooms/`. Each comes while he plays (`core/gameFiles.js` `LATER`), and the old plain one stands in till then. So anything that changes one's shape has to leave both working.
- **The cars** (`render/carModels.js`): the whole thing near, a plain one from the same file further off, none once it's lost in the fog. `pickLeavings` never puts the same thing in two cars.
- **The ute** (`render/uteModel.js`): while he's in it the flashlight's beam is put away with a little spill left (`config.ute.torchLeft`; `Flashlight.stowed` may be a number), and its lamps come on by themselves in the dark. The dozer's too.
- **The campground** (`render/CampsiteProps.js`): groups `before` and `after` are what the attack changed; `asItWas(true)` while `clip.camcorder` plays, called off the cutscene's start and end in `Campsite.js`. The blood is drawn in code from `campsite.json` `props.blood`, and hidden on the tape. **Move a piece in `camp.py` and move its search, collider or lid in `campsite.json` too.**
- **`ajar.made`** in a place's data names a lid's model in that place's file (`SearchLids.dress`).
- The wood, the table and the stump stop Tom only (`playerOnly`): a zombie chasing him doesn't step round things, so one square on to a wall stands there (it did that at the log wall already).

## His three picks from it, and the Western's third script (Dec 27, night)

On main (he said yes, Dec 27). PLAYTEST round 166, OPEN_QUESTIONS #1227-1232. Tests: `tests/threePicks.test.js`.

- **The shield's cracks** (`render/shieldCracks.js`, `config.crashedPlane.encounter.boss.cracks`): how many and how far they've run comes from the shield's share alone, so refilling closes them with no code of its own. Only the Grey at the plane has them; the Marshal and Tom's own shield could use the same class.
- **The children** (`PruittFarm.updateKids`, line `farm.kids.ellen`): after the journal's line, 2.5 quiet seconds after he's looked at the beds, or once he's outside.
- **Wyatt's barricade** (`story/WyattBarricade.js`): he's placed out by the torn panel once Tom has the campers' battery, and goes home, only while Tom can't see. Goal step `barricade`, flag `day1Barricade`; Junie's `day1.13` waits on it; night doesn't (`nightfall.timeout`). `station.freeBarricade` is what makes that one free. The tower's lookout puts Wyatt home on a run's first tick, so he checks and goes out again.
- **The shotguns tear alien shields** (`config.alienShield.tornBy`, `tears()` in `greyBoss.js`): x1.5 while the shield's up (x2 at first; he thought it a bit much). **Never tell the player before he first fights the Grey** (Aaron); the Western, straight after it, is where it's said. A test keeps it out of the dialogue.
- **The Western, third version:** docs/WESTERN_PLAN.md. Waiting on `public/audio/sfx/western2.mp3` and its line times; then the pictures. What gets up at the end is Part Two's Marshal.

## Can a first-time player follow it? (Dec 27, evening)

On main (he said yes, Dec 27). PLAYTEST round 165, OPEN_QUESTIONS #1213-1226. Tests: `tests/newPlayer.test.js`.

- **What was done:** three agents who knew nothing about the game played Days 1, 2 and 3 through the controller, seeing only the screen and its words. Their small stops are fixed; the bigger ones are picks for Aaron (#1222-1226).
- **One goal at a time** (`story/Objectives.js`): a goal waits for the clip that shows why; nothing's asked during a film.
- **Prompts said once, at the moment** (`FirstDay.updatePrompts`): RB (`weapons.swapped` says he's done it), the flashlight.
- **`weapons.nextUp`:** a weapon the moment needs; the next RB or LB brings it out. Only the watchtower uses it (`Outpost.updateDogfight`).
- **`witch.leaves()`:** true while he's clearing the outpost: she doesn't see, hear or fight him (set in `Game.js`).
- **The farm's moths** (`PruittFarm.updateMoths`): the generator off and the flashlight off, and they all go, flying or not; the last two give up. `moths.roof()`: he's indoors, so they stay over the roof.
- **The checkpoint's gate** (`world/Gates.js`): `outpostCleared` lets him raise it (hold X, or ride up on the quad), and `checkpointRaised` keeps it up.
- **The end of Part One** is a card, and the run stops there; Part Two is still in the debug menu's story starts. **The Western's new script** is docs/WESTERN_PLAN.md: waiting on `public/audio/sfx/western2.mp3` and its line times.

## Aaron's notes of Dec 27 (Part One, by voice)

On main (he said yes, Dec 27). PLAYTEST round 164, OPEN_QUESTIONS #1203-1212.

- **Captain Porchlight's secret** (docs/MEDIA_PLAN.md, "What he is"): he's a creature from another dimension posing as a puppet, working for the government. The reveal isn't written. `faceAt` in `render/porchlightFilm.js` works his face from `FACES`, `FEELING` (what he feels, by cue) and `BLINKS`; his eyes, lids and brows are pieces of their own (`capEye/Lid/Low/Brow` + R/L, `tools/rooms/porchlight.py`; the lids are made shut, so what's baked on them is right when they show). His strings are `STRINGS`. Nobody else has any of this: keep it so.
- **Worm people at the shelter:** `StormShelter.asWorms` (`config.stormShelter.horde.worms`), never Earl. The director's exemption for Night 1's own sigil is gone.
- **The collapse:** `config.wormPeople.dropSeconds`; `becomeWorm` makes `deathSeconds` the same, or it'd be a corpse before it's down. `sagging()` in `wormBody.js` is the shape of it, for the clothes and for the worms slipping out. `pileLift` keeps the pile above a road's surface (they'd been under it).
- **Ellen:** `softer` and `Soft` in `tools/people/ellen.py`. The agents' tool imports her head: they weren't rebuilt.
- **Earl's cap:** `WornCap` in `tools/people/campers.py` measures the head it's on. Dan's (the Hanged) is still the old `cap_on`; give him `worn=True` if he's rebuilt.
- **`config.family.soft`** holds down any light close to one of them (`render/torchSoft.js`), in scenes and out.
- **Hatchets** at Earl's house, the shelter and the outpost: `data/hatchets.json`; `initHatchets` runs after those places exist.

## The night of Dec 26: the witch, worm people, the newsreaders, Bigfoot

All on main (he said yes to all four, Dec 26, before he slept). PLAYTEST rounds 160-163, OPEN_QUESTIONS #1194-1202.

- **The witch** (docs/WITCH_PLAN.md, "As built"): `tools/people/witch.py` makes `public/people/witch.bin` (no picture: how open each point is to the light, and to her eyes, is in the file); `render/witchBody.js` bends and lights it; `render/witchStrips.js` is her strips and roots. Until it's downloaded the old figure stands in. `tests/witchBody.test.js`.
- **Worm people** (docs/WORM_PEOPLE_PLAN.md; a prototype): `EnemyManager.becomeWorm` sets `z.worm`; `ZombieDirector.wormify` says which. `render/WormRenderer.js` runs before `ZombieRenderer` and sets `z.wormShown`; any it can't draw (the files not in, or more than 14) is drawn as an ordinary zombie. The worms and the pile are `render/wormBody.js`. `tests/wormPeople.test.js`.
- **The newsreaders:** `tools/people/news.py` (`newsAnchor`, `lindaPrice`); `config.people.<id>.studio` lights them by the studio's lamps whatever the hour (`studioLit`, `FamilyRenderer.js`); `data/newsWords.json` is when each mouth's going, found word by word in his takes (pocketsphinx). A new take: find them again. `tests/newsreaders.test.js`.
- **Bigfoot:** `tools/cutscenes/bigfoot.py` cuts the film from his two takes (in since Dec 27): `SAY` is where each line begins and ends in its take, `PIECES` the quiet before each change of speaker, `VOICE` when each is heard (the mouths). Within a piece his own pauses are kept. A new take: find the words again (pocketsphinx) and put the times in.

## The Unlit Room: the worms, the hole, the sandwich (Dec 26)

On main (he said yes, Dec 26). PLAYTEST round 159, OPEN_QUESTIONS #1186-1193, `tests/films.test.js`.

- **His take is `public/audio/sfx/unlit1.mp3`** (122 s, music under it). It plays whole from the start; the cues and when he's talking are in `SAY` and `C` in `tools/cutscenes/unlit.py`, found word by word in the file. The lamp goes out on the last chord (115.6). He dropped "Suppose there are", "Over there," and "But so can anything kind".
- **The other side is `src/render/unlitBeyond.js`:** 240 worms, 14 points each, worked out from the film's clock and bent into tubes on the graphics chip (one draw). A shape is a line for each worm on the thing's own bones (`SHAPES`: witch, moth, hat, body); when they do it is `gathering()` in `unlitFilm.js`. About 0.9 ms a frame here at the most.
- **The hole** isn't a picture: anything past its plane is only drawn where a line from the camera goes through it (`HOLE`, `notThere`). It's round, then as tall as he is, then a door (`uSquare`).
- **The sandwich** is `sandwich` and `pupil` in `tools/rooms/unlit.py` (in colour; the film's black and white is only the look), `eyes` in the room's header says where its eyes are, and `pupilAt` how the pupils swing. He wants it again in another scene, not told yet: ask him where. For that, put it in a room of its own so the whole lamp room needn't come down.
- **The coat's walk** is `wearing()`: into the light, back in through the hole, and out of the door and by behind the lamp.

## The training film's voice, and the room it's playing in (Dec 26)

On main (he said to, Dec 26). PLAYTEST round 158, OPEN_QUESTIONS #1180-1185, `tests/films.test.js`.

- **His take is `public/audio/sfx/training.mp3`** (46.9 s, music under it; her last word's gone by 43.05 and a chord rings from 43.10). `C` in `tools/cutscenes/training.py` has each cue: his line times, then the words themselves found in the file (pocketsphinx, aligned to the script: good to a few hundredths; handy for the next takes). Its download turn's with the film (`gameFiles.js` `OPENING_VOICE`).
- **The join** is `opening.training`'s last 5 s, not a scene of its own: `NIGHT` in `training.py` (hum, dip, out, black, end), the shot `night` (`trainingCalls.js` `stillOn`, `setAt`, the light in `NIGHT`), the set on its trolley in `tools/rooms/calls.py` (`cart`, `left_on`). No window on the screen there and no tape look (`config.postFX.looks.breakRoom`): that's what says it's real.
- **The picture on that set** is a frame of the film (`tools/rooms/art/training_end.png`). If the ribbon shot changes, retake it as the scissors shut, then run `calls.py`.
- The office's first wide shot ('hall') is gone: 'chosen' shows the room now.

## Junie's secret (Dec 25)

- The end of `show.porchlight1`, in `tools/cutscenes/porchlight.py` (after the song; run it again to change it). While the film's on Junie's moved round beside Ellen: a head only turns `config.family.look.maxYaw`, and from her place at the front she couldn't look at her.
- **Still to decide, with him:** whether anything later answers it. Nothing does yet.

## Slow internet, and the road's lounge (Dec 25)

- **What comes when** is `src/core/gameFiles.js`: `RANK` (first, now, title, opening, near, sounds, later, shelf), `LATER` (people and rooms in story order), `SHELF` (put by on the device, not opened). **A new person or room goes in one of these.** A sound's place is `soundRank`.
- **Fetching** is `src/core/downloads.js` (`downloads.getFile(path, rank)`): strict turns, 6 at once (3 for sounds and later), tries again at 1, 3, 8, 20 and 40 s, gives up a line that's been silent 25 s. In the built game it keeps files in the browser's cache `witchhunt-files`, by what's in them, and clears old ones. People, rooms and sounds all go through it; don't `fetch` them yourself.
- **`vite.config.js`** lists every file's size and hash (`virtual:game-files`) and puts a squeezed `<file>.bin.pack` beside each `.bin` in a build. (Not `.gz`: some servers open those on the way.)
- **`src/main.js` is a tiny page** that starts the first files and the countdown, then brings in `src/start.js`, the game.
- **The countdown** is `src/ui/FilmLeader.js`. `Cutscenes.waits` holds a film behind it till its files and long sounds (`config.cutscenes.longSound`) are in, with no time limit; it stops only if every try has failed, and then `onDone(skipped, missed)` says `missed` and nothing's marked watched.
- **The lounge** is all in `tools/rooms/roadset.py`; its header's `solid` is what he walks round. The picture on the Unlit Room's own set (`tools/rooms/art/unlit_road.png`) is a frame of it: retake it if the lounge changes, then run `unlit.py`.

## The three films, where they are in the story (Dec 25)

**docs/MEDIA_PLAN.md** (his picks, all A). In on subtitles; each take drops in later by its times (below, "Next: the in-game media"). On main (he said yes, Dec 25). PLAYTEST round 154, OPEN_QUESTIONS #1161-1168, `tests/filmsInStory.test.js`.

- **The training film** opens a New Run: `FirstDay.playOpening` (`opening.training`, `opening.coldOpen`, `opening.wake`), its files fetched while the start screen's up (`fetchOpening`). The cold open lost 4 s off its front and starts on the cut, with no black. If `training.mp3` changes the film's length, nothing else needs moving.
- **Earl's tape** is on his set in the farmhouse (`tools/rooms/farmhouse.py` `earls_set`; `PruittFarm.updateTape`, `playTape`; flag `earlTapeSeen`). It took the mailbox look's place. Off a car battery, so the generator's nothing to it.
- **The Unlit Room's set** is `src/encounters/RoadSet.js` (`config.roadSet`; its model `tools/rooms/roadset.py`): 40 m past the turning, from `tunnelCall` till `planeSeen`. `unlit.in` goes in through the glass, then `unlit.room`; flag `unlitSeen`; it's not there once he's 85 m off.
- **For another set with a film on it:** `src/encounters/OldSet.js` (files near and far, sound, light, watch button) and `src/render/oldScreens.js` (the pictures: `paused`, `flicker`, `snow`, `dead`).
- **To see them:** debug menu, "Opening: play it again", "The Pruitt farm: in the house, at Earl's set", "Day 3: the set in the road".

## The training film: his notes (Dec 25)

**docs/TRAINING_FILM_NOTES.md.** Points to hit, not a rewrite (his words: it "already does quite well"). He's recording the voice again; the new script's there, a draft until he's happy with the words. **The new shots are built, on subtitles and guessed timings** (that doc lists them). On main (he said yes, Dec 25). PLAYTEST round 153, OPEN_QUESTIONS #1155-1160.

- `src/render/trainingCalls.js` (new): the call centre and the break room. The crowd is five small people, each set in a few poses once and drawn as many times as wanted; `seatOf(i)` says who's at which desk, `reds` which lamps turn. `trainingFilm.js`: the office, the review room and the room behind its glass, the clearing.
- Sets: `tools/rooms/calls.py` (new), `training.py`. People: `tools/people/staff.py` (`rev1`, `rev2`, `caller1`-`caller4`, `guard`).
- **His take's in (Dec 26):** the section at the top.

## Hatchets to throw (Dec 24; his notes on them Dec 25)

- **His notes, built (Dec 25):** `config.hatchets.damage` is the shovel's (a test holds them together); a throw at one that hasn't noticed him is a sure kill whatever it wears or holds, judged as he throws (`h.sure`); the eye by the crosshair is `stealth.js` `throwEye` through `Combat.throwEye`, and never promises what a throw won't do; the tape is in `hatchetModel.js`, its shine in the torch `HatchetRenderer.inBeam` and `config.hatchets.look.torch`.
**On main since Dec 25.** PLAYTEST round 151, OPEN_QUESTIONS #1142-1147, `tests/hatchets.test.js`.
- `src/combat/Hatchets.js` (finding, throwing, striking, picking up, saving), `src/combat/hatchetFlight.js` (pure), `src/render/hatchetModel.js` (one shape for the hand and the world), `src/render/HatchetRenderer.js`; numbers in `config.hatchets`, in the hand `config.viewModel.hatchet`.
- **To hide another: one line in `src/data/hatchets.json`** (he sees about 20 in the end), and something drawn for it to be in or on. A new kind of place needs a line in `Game.initHatchets`' `place`.
- **The kill makes no noise and nobody reacts** (his words: "nearby zombies shouldn't react at all", "totally silent"). There's no setting for it, on purpose. A quiet kill sets `silenced` on the zombie: the gas station's pack asks for that.
- **Later, his ideas, not started:** dead worth sneaking up on; a bow (about 15 kills; arrows pulled back out of bodies, the rest gone after a while so the game isn't keeping track of them); a silenced SMG at the end (it's heard 50 m off now: `config.weapons.smg.noise`).
- **The outpost is rebuilt (Dec 25; docs/OUTPOST_PLAN.md, his picks, all A), on main:** 22 soldiers standing at their posts and no waves; the machine gun draws every one of them in and blows up; two dozen cocoons at C-9 hatch till the charge burns them. PLAYTEST round 152: his notes wanted.

## The radio between its songs (Dec 24)

**docs/RADIO_SPOTS.md** (the script and the file names). In as silence with subtitles till his takes come. **On main since Dec 25.** PLAYTEST round 150, OPEN_QUESTIONS #1139-1141.
- `src/data/radioSpots.json`: the words, in the order they're played; `at` (seconds, one a line) once he's given times. `VehicleRadio.read` runs them; `Subtitles.overhear` shows them, under everything said to Tom.
- **When `spots_full.mp3` comes:** cut it at its three gaps into `public/audio/music/spot1.mp3` (Pruitt's), `spot2` (news), `spot3` (Halloran's), `spot4` (notice), and take the full one out.

## Next: the in-game media (Dec 24)

**docs/MEDIA_PLAN.md**, from Aaron's own doc of ideas (the training film, Captain Porchlight, the Unlit Room, the Bigfoot documentary, the Western made deadpan). His picks: all A. PLAYTEST rounds 148 and 149, OPEN_QUESTIONS #1123-1138, `tests/films.test.js`. **On main** (he said yes, Dec 24); his playtest notes and his audio are next.
- **None of the family sings on camera** (his note, Dec 24: their mouths don't move like that). A puppet does, or it's off screen.
- **In the game:** Captain Porchlight 1 (made again to his notes: a safety film, the plan's section 2), the Western played straight, the trail cams cut.
- **Every shot made, with subtitles and guessed timings, in the story since Dec 25** (the first section) and in the debug menu's Cutscenes list (he asked for this the night of Dec 24: "get the shots... And then we can put it all together using the audio and timestamps in the morning"): the training film (`opening.training`), Earl's tape (`bigfoot.tape`), the Unlit Room (`unlit.room`).
- **To put one together when its audio's in** `public/audio/sfx/`: its times go in `C` at the top of `tools/cutscenes/training.py`, `bigfoot.py` or `unlit.py` (when each line begins, in seconds), then run it from the repo's root. Everything else follows from those: the cameras, the people, their mouths, what drifts by. `CLIPS` plays a take in pieces, where the picture needs a longer pause than the voice leaves.
- **Into the game: done, Dec 25.** Ellen's `tower.light.ellen` line is in too (she sat on their review team).
- **How the films are made:** sets in `tools/rooms/` (`training.py`, `bigfoot.py`, `unlit.py`), people in `tools/people/` (`staff.py`, `films.py`), and a film each in `src/render/` that stands them in it and works them from the clock. `filmPaint.js` is their light (no lamps of the world's), `filmActor.js` their poses (`hold` puts a hand round something), `filmFiles.js` fetches a film's files and lets them go.
- **Earl's model is `earl`** (`tools/people/films.py`), in 1991: the storm shelter's tape can use him too.
- **The picture on the Unlit Room's little set** is `tools/rooms/art/unlit_road.png`: taken in the game, on the road where the TV will stand.
- **A picture on the TV is a 4:3 window,** 74% of the screen's height and a little above its middle (`.cs-tv` in style.css). `tv()` in `tools/cutscenes/porchlight.py` turns a shot framed for the window into the camera that gives it: frame anything new for the monitors with it.

## The indoor places, made again (Dec 24)

**docs/ROOMS_PLAN.md**, "As built". His picks: all A. **On main** (he said yes when he asked for it, Dec 24). He's played it: "incredible... No negative notes of any sort". PLAYTEST round 147, OPEN_QUESTIONS #1111-1122, `tests/rooms.test.js`.
- Made in `tools/rooms/` (its README says how): `station.py`, `store.py`, `farmhouse.py`, half a minute to a minute each, into `public/rooms/`. `src/render/rooms.js` reads them: the station's before the start, the other two while he plays (`whenRoom`).
- **Move a piece there and move what stops him in the game too:** `stationLayout.js` `cabinLayout().furniture`, `GasStationProps.js`, `pruittFarmModel.js` ("inside"). What opens when it's searched is the data's `ajar` (`SearchLids.js`: `frame`, `shelves`, `hinge`, `rest`).
- What's in a group of its own is the game's to move or light: the comms chair, Earl's note, Marcy's journal, the shotgun, the stove's fire, the stereo's dial, the windows (`windowLight`, by the hour).
- **Earl's stereo** (`PruittFarm.stereo`): `VehicleRadio.sets`; it's on when Tom first comes, runs off the generator, and draws nothing. `config.vehicleRadio.stereo` is how it sounds. **The quad has no radio now** (`vehicles` in `Game.js`); rolling on by itself it still draws them by its engine (`rolls`).
- **The quad out in the yard on Day 1** faces the gate wherever it's put (`stationLayout.js` works it out).
- He has more ideas for how the radio comes into the game: ask him.

## The Hanged's models (Dec 23)

**docs/HANGED_PLAN.md**, "As built". His picks: all A. **On main** (he said yes, Dec 23); his playtest notes are next. PLAYTEST round 146, OPEN_QUESTIONS #1104-1110, `tests/campers.test.js`.
- The bodies: `tools/people/campers.py` (`four()` says who's who; one `make` for alive and dead). About 50 seconds each. The noose must stay the last piece (`FamilyRenderer.untie`).
- They come after the start (`people.js` `LATER`); the old figures stand in, and `FamilyPlot` hangs them again once all four have come, if he hasn't woken them.
- `person.hung` (config `people.hangedA`...) turns on the eyes (`setEyes`), the soft torch and the hold on the rope (`holdRope`). Numbers: `config.family.hung`.
- Lying or crawling, its head and shoulders are their own hit shape a metre off (`ground.headAt`, as the prickle zombie's `headAt`).
- An actor in a cutscene can have `fire` (how strong): campfire light on them (`Cutscenes.personModel`).
- The rope's drawn to the sculpted knot (`knotOf`: `knot` in the file's header). `Hanged` takes each body's own height and where its noose is (`body.height`, `body.neck`).

## Aaron's notes from replaying Part One (Dec 23)

PLAYTEST round 145, OPEN_QUESTIONS #1097-1103, `tests/partOneDec23.test.js`, `tests/campsiteHorde.test.js`. **On main** (he said yes, Dec 23). He may send more as he plays.
- Campground: `Campsite.updateCar` (the car opened: alarm, horde), `clearWave` (the battery asked for), `FirstDay` `vehicles.bonnetsShut` and `hordeDown`.
- Flare gun: a weapon of kind `flare` (`Weapons.js`), its slot kept by `Flares.updateSlot`. The action `flare` is gone; `other` (Y) is the vehicles' own.
- Talking: `FamilyRenderer.setTalking` / `speak` (`config.family.talk`); the mouth's place is in each `.bin`'s header (`tools/people/lids.py`). Cutscenes use it too, by who the subtitle's speaker is.
- Faces: `Head(clear=, slim=, flatter=)` in `tools/people/head.py`.

## The aliens' models (Dec 23)

**docs/ALIEN_PLAN.md**, "As built". His picks: all A. **On main** (he said yes, Dec 23). PLAYTEST round 144.
- The bodies: `tools/people/grey.py`, `elite.py` (skeletons must match `ALIEN_JOINTS`, `ELITE_JOINTS`). Outfits, eyes, material, how they hold guns: `render/greyBody.js`. They come after the start (`people.js` `LATER`), the old models standing in: `AlienRenderer.sculpt`, `EliteRenderer.wearElite`, `whenPerson` for what's built once.
- A new outfit: pieces in `grey.py`, a line in `WEAR`, a stage in `KIT_STAGES` (add at the end: the ship's posts go by number). `<id>Off` is the same one with its hands empty (`a.unarmed`).
- `westernFilm.js` keeps the old `alienSpec` on purpose.

## The prickle zombie (the mutant; Dec 23)

**docs/PRICKLE_PLAN.md**, "As built". His picks: all A. **On main** (he said yes, Dec 23); his playtest notes are next (PLAYTEST round 143).
- The body: `tools/people/prickle.py`. The prickles: `ai/prickles.js` (what they do), `combat/FlyingPrickles.js` (off it), `render/prickles.js` (drawn). Numbers: `config.mutant.prickles`, `.moves.throw`, `.headAt`.
- `z.noThrow`: set it for one somewhere with no way out of the fan (the gas station does).
- The Hollow is `kind: 'mutant'` too but has no `moves`, so no prickles.

## The Pile, rebuilt to his concept art (Dec 22)

**docs/PILE_PLAN.md**, "As built". His picks: all A. **On main** (he said yes, Dec 22); his playtest notes are next (PLAYTEST round 141). Dale and Linda stay as they are for now (his call: the Pile instead).
- Made by `tools/people/townsfolk.py` (its people) and `pileheap.py` (the heap; about two minutes; `SIZE=1024` for a quick look). Move an eye there and move it in `config.pile.seams.at` too.
- `render/PileRenderer.js` decides where everything goes; `pileBodies.js` the people and their poses; `pileParts.js` the heap, eyes, tendrils and the light on them; `gloom.js` the dark (through `Sky.gloom`).
- Without the files (the tests) it's a plain lump: `tests/pileArt.test.js` loads them itself.
- **Anything pale and solid that Tom can shine his torch on** needs `render/torchSoft.js` in its material and a circle in the torch's glare check (`Game.update`, by `flashlight.update`), or it burns out white.
- If the tablet struggles: fewer waving tendrils (`look.idle`), or smaller bodies (`townsfolk.py`'s triangle counts).

## The people, made to look real (Dec 22)

His picks: **1A** faces from his concept art; **2A** the agents to my design (two or three pale, stern faces, real suits, sunglasses that sit on the face); **3A** Ellen first, then his notes, then
Wyatt, Junie and the agents the same way. **All of them are in the game** (on main, with his Part One notes: he said yes, Dec 22). How they're made: `tools/people/README.md`.

- `render/people.js` loads them before `game.init` (`main.js`); `FamilyRenderer.bodyOf` uses one if it's there, else the old figure (the tests, a failed fetch).
- They're sculpted arms out, so `buildPerson` gives its own `inverses`: bind with those, not with the bones as they stand.
- `FamilyRenderer.lampLit`: a scene's camera lamp (the material's emissive) in their own colours; `people[i].own.value` 0 makes it flat (the heat scope).
- **Eyelids:** faces from pictures have their eyes open, so `lampLit` draws lids over them (`.bin` header `lids`, from `tools/people/lids.py`); `people[i].shut.value` 0..1; they blink (`config.family.blink`) and sleep.
- **The agents** (`agent1..3`, `config.mibAgents.men`): `MibRenderer` gives each his own body, and the weapon a mesh of its own on `wristR` (`mibModel.js`: `WEAPONS`' grip and rake, `holdOf` the wrists' frames in the weapon's); `hold()` aims the weapon, then reaches both hands to it.
- **Still old:** Dale and Linda (`familyLooks.js`), left for now by his choice. Dead agents (sawmill, holler) are low bodies in the sets; zombies stay sprites.

## His Part One notes, built (Dec 22)

PLAYTEST round 139, OPEN_QUESTIONS #1065-1076. **Waiting on him:** a new spot for camera six's clip (the witch burying; out of Night 1 for now), the radio spots' take
(docs/RADIO_SPOTS.md, `public/audio/music/spots_full.mp3`, to cut into spot1-4). (The opening's takes came Jan 2.)
- The bunks are in the comms room (`stationInterior.js` `BUNKS`); the opening's kids lie in them (`FamilyRenderer` 'bunk', 'propped').
- The Hanged: `ai/Hanged.js`, the tree in `familyCemeteryModel.js`; shoot the rope to drop one.

## Part Two, built so all of it can be played (Dec 22)

**docs/PART_TWO_PLAN.md** has all of it, his five ideas included. **It's tentative (Aaron):** good enough to build to the point where Part Two can be play-tested, which is where
his next ideas will come from; he expects to change some of the structure after. Don't treat the order, the parts or the numbers as settled.
PLAYTEST round 137, OPEN_QUESTIONS #1040 on. **Waiting on:** his Part One notes.

**What starts what** (one flag each): `cellAsked` -> `planeCellFitted` -> `shipAsked` (Ellen; the beam opens) -> `shipEntered` -> `shieldTaken` (the gate up opens) -> `shipCoreTaken`
(the elite wakes) -> `shipElite` (the lift comes down) -> `quadReturned` (dusk; held till he's home) -> `shipCoreFitted` (the night) -> `megaNightDone` (dawn; the plan).

- **The band** (`combat/AlienShield.js`): 'player:kill' { zombie } feeds it; anything new that Tom can kill has to emit that (and get a worth in `config.alienShield.drink`).
- **Aboard:** `Mothership.checkpoint('band' | 'core')`; loaded, `comeBack()` puts him up there. `comms:changed` has `ship: true` when it's the beam that did it.
- **The siege dead** (`game.siegeDead.spawn('riot' | 'thrower' | 'hollow', x, z, { facing, mode })`): give a thrower or Hollow no mode near home, they run themselves.
- **After the night:** she calls him at home (`zapper.flares`, `encounters/BugZapper.js`) and in the cave (`cave.lair`, `ai/lairMoth.js`, the fight, pure). The alien quad rides home behind
  the army's dozer (`CordonDozer.tow`, `alienQuad.carried`). The fence refills by day with the big core in (`StationState.refill`).
- **The valley's light** is `sky.valley` (ambient, fog, horizon), not a light. `config.megaNight.valley.night` x the fence's charge.
- **Debug menu, Story:** a start for every beat; the mega night's next wave, from wave 5 or 8, end it. Enemies: each new kind to meet alone.
- **There's one clock now**, under the map, inside and out (`ui/timeLeft.js`; `InteriorHud` is gone).

## Before that: the trail cam scenes rebuilt (Dec 22)

Night 1, Earl's tape and the family plot (`clip.night1`, `clip.pruittTape`, `clip.plot`), docs/TRAILCAM_PLAN.md. PLAYTEST round 136, OPEN_QUESTIONS #1036-1039.

- **An infrared look brings its own lamp:** `Cutscenes.lamps()` -> `Flashlight.lend(ir, torch)`, handed back the frame the clip's over. A clip's `ir: { k, back, her }`
  tunes it. **A torch in any trail cam scene:** the `torch` event (from a point, or an actor in a hand; `toward` an actor; `on: false`).
- **A camera's clock runs on from the hour an `osd` event gives it**, and an osd can have its own `date`. The two films of Night 1 must agree: a test checks.
- **A place is drawn for the camera that's looking**, not for Tom (`FamilyPlot.update`'s `seenFrom`). Any other place filmed from afar needs the same.
- **`shelterShut`** on a clip: the hatch as it was before Tom came. A camera's `clip` in openingCluster.json: its own scene, not `clip.sighting`.
- Poses: `torch`, `torchLow`, `torchWalk`, `torchRun` (FamilyRenderer).

## Before that: a faster, longer flit (Dec 22)

18 m in 0.2 s (`config.alienShield.flit`: `metres`, `seconds`, `ease`, `round`, `fov`), and he goes round trunks (`Player.slipRound`). PLAYTEST round 135,
OPEN_QUESTIONS #1035. Any other dash: `Player.startDash({ x, z, metres, seconds, ease, round })`.

## Before that: the text audit's picks, built (Dec 22)

All five of Aaron's picks from docs/TEXT_AUDIT.md (1A to 5A), and the shield and flit x3. PLAYTEST round 134, OPEN_QUESTIONS #1026-1034.
**On main** with everything below. **Waiting on:** his play.

- **Before adding a word, look here first:** `render/SearchLids.js` (a search's `ajar` in its place's data: a box, drawer or door a little open, wide once
  searched), `render/batteryTray.js` (the one look for "this wants a car battery"), `config.vehicles.ajar`, `StationRenderer.buildStakes` (where a barricade could go).
- **A hint takes a `done()`** (`Toast.show(text, seconds, done)`): it goes the moment he does it and never shows if he has. `FirstDay.did` keeps what he's done.
- **A prompt of '…'** is a hold bar with no words (`underWay` in `ui/Hud.js`). **An objective of ''** is a star with no banner.
- **The witch before the checkpoint** (`Witch.shrugs`, `unhurt` set in Game): no harm, no health bar, 'witch:shrugged', she rushes.
- **Hand-ins happen by themselves** (`Lore.update`, `atDesk`). **The snare** takes the stick, not A. **RB** skips empty guns (`hasRounds`).
- **Near a sigil** the background's hushed (`config.ambience.sigilHush`); dug up, `crickets`.

## Before that: more notes from Aaron's big play-test (Dec 22)

PLAYTEST round 132, OPEN_QUESTIONS #1014-1022. **The news** (`story/NewsReports.js`): a report called is the objective (`step()`, read by
`Objectives`), stays on past its turn (`until`) to its `gone` flags, is called again coming home, shows on the monitors
(`station:crawl { news: 'card' }`), goes first on the watch button (`WatchQueue` `first`), and missed goes on the ledger (`news:missed`).
Report 2 now runs from `tunnelCleared`; the farm call waits for it (`NewsReports.holding`, `PruittFarm.updateCall`). `Cutscenes.play` takes
`lines: { id: id }` (say this one instead). **The forest floor** is loaded ahead of its reach, nearest first (`GroundCover`). **The army's crates**
at the tunnel open for ammunition (`world/RoadNorth.js`, saved). **The night music** is off in 'news' cutscenes and under the end card.
**Tom's hands** (round 133, #1023-1025; `player/hands.js`, `Arms.js`, `config.viewModel.hands`): new proportions, the thumb closes on what's
held (`wrapThumb`), every hold re-posed so no wrist bends past 60 degrees held or aimed (`gunInHand.test.js` keeps it so); a weapon can have its
own elbows (`elbows`, `elbowsAim`).
**Part One's text audit** (docs/TEXT_AUDIT.md): 34 cuts, shorter objectives, six things to show instead, six mechanics to change: built since, above.
**Next numbers: OPEN_QUESTIONS #1061, PLAYTEST round 138.**

## Before that: the first notes from Aaron's big play-test (Dec 22)

Six fixes (PLAYTEST round 131, OPEN_QUESTIONS #1010-1013; more notes are coming as he plays): the breaker man in `opening.coldOpen`
faces his box; `config.vehicleRadio.speaker` down; no shadow from either quad; `day2.screamer` lit by `sweep:torch`, which now takes
`bright` (x the torch's light, `Flashlight.brighten`); `sfx.recipeGain` stepWood / stepRoad 0.5; `music.tracks.night.volume` 0.16.

## Before that: the alien shield and flit (Dec 22)

Planned with Aaron, then built to his picks (LB for both; driving is free; he can shoot from inside it): DESIGN "The alien shield and flit",
PLAYTEST round 130, OPEN_QUESTIONS #1000-1009. Debug menu only (Player).
**Waiting on:** his play. Next to talk over with him: how Tom comes by it in the story, and an enemy that makes it needed (one that shoots).

- **Where it lives:** `combat/AlienShield.js` (the battery, the shield, what a flit hits), `Player.startDash` / `updateDash` (the movement, in 0.2 m
  steps so nothing solid's gone through), `Combat.hurtPlayer` (asks the shield first), `Hud.updateShield`. Numbers: `config.alienShield`.
- **A flit hits anything in `Weapons.targets()`.** Set `noRam: true` on a target it should pass by (dynamite, Milo), `ramAs` on one thing in
  several pieces (the Pile). Anything that holds Tom by the leg should add its release to `alienShield.releases` (Game.initExperimental).
- `Combat.shielded` is not this: it's the cutscenes' "nothing can hurt him".

## Before that: stealth, the radio, the jump off the quad (Dec 22)

Built to Aaron's picks after he asked for stealth and a vehicle radio: DESIGN "Movement, flashlight and stealth" and "Vehicles Tom
drives", PLAYTEST round 129, OPEN_QUESTIONS #990-999. **Waiting on:** his play.
His two songs (`radio1.mp3`, `radio2.mp3`) and a full-length `night.mp3` are in.

- **Where it lives:** who a silent kill works on and the eye, `combat/stealth.js`; the kill itself, `Weapons.markTakeDowns` / `takeDown`; "What was
  that?" and staring at a radio, `ZombieBrain` (`wonders`, `startle`, `stare`); standing with their backs turned, `linger: { facing, unaware }`
  in `spawnZombie`; the radio, `world/VehicleRadio.js`; the jump and the roll, `Quad.bail` / `roll`.
- **`enemies.startle` is not `enemies.alert`:** startle turns heads (a small noise), alert brings them running.

## Before that: the Part One pass, all 84 items (Dec 22)

Aaron asked for a big evaluation of Part One, approved the whole list and said to push each batch to main. All of it is built:
`docs/PART_ONE_AUDIT.md` (ticked, with the why of each), DESIGN "The Part One pass" (what's true now), PLAYTEST round 128,
OPEN_QUESTIONS #972-989. **Waiting on:** his play. The things only he can judge are in round 128: the new sounds (nobody's heard them),
the rumble, the one-handed options' speeds, and **the frame rate on his tablet** (it was about 57).

**What's new to know:**
- **Where things live:** `core/settings.js` + `core/inputAssist.js` (settings and the one-handed options), `ui/ControlsPage.js`, `ui/buttonWords.js`
  (write prompts in controller names; it turns them into keys), `core/Rumble.js`, `player/stride.js` (one stride for the view, the gun and his boots),
  `player/footing.js` (what he's walking on), `story/HurtLines.js`, `audio/Mixer.js`, `audio/partOneRecipes.js`, `audio/uiSounds.js`,
  `render/zombieFigure.js` + `zombiePoses.js` + `figurePainter.js` (the zombies' drawing), `player/Arms.js` + `hands.js` + `gunMotion.js` +
  `SpentCases.js`, `render/GroundCover.js` + `world/groundCover.js`.
- **If the tablet's slower:** `config.quality.presets.medium`'s ground cover count first, then the leaves; each is one draw call.
- **Starting up isn't covered by the tests** (no test makes a whole Game): after touching `Game.init*`, open it in a browser once. Two slips
  this time were caught only that way.
- The station's ledger exists only after `station.init`.

## Before that: the opening's upgrade, built with subtitles (Dec 22)

`opening.coldOpen` (27.5 s) and `opening.wake` (30.7 s) to Aaron's locked script: docs/OPENING_PLAN.md ("As built", and how his voice goes
in). His voices went in on Jan 2 (top of this file). DESIGN has a "Tone" section: the game
plays it straight. PLAYTEST round 127; OPEN_QUESTIONS #968-971.

## Before that: the aliens' Western, Part One's last scene (Dec 21)

`western.finale` (97 s), built to Aaron's script, take (`western.mp3`) and timestamps, in Technicolor with Western title
cards as he asked: docs/NEWS_PLAN.md, "As built". It plays from `CrashedPlane.blackout` between `plane.blackout` and END OF
PART ONE. **What's new to know:** `render/westernFilm.js` is one actor holding four sets, every pose a function of the
film's time (`userData.film(t)`, called by `Cutscenes.updateActors` with the cutscene's time less the actor's `start`): change a
beat there, a camera in `cutscenes.json`. `ui/filmCards.js` is the lettering (osd `tv.film`). A cutscene filmed at home while
Tom's far off now finds the station drawn (`Game.update`, `seenFrom`); a `face` line in one needs `radio: false`. Headless
frames: set `postFX.staticFlash = 0` before the capture, or a glitch's static stays on the picture. **Played: "You nailed it"** (one fix since: the gate opens for the family, `station:gate`;
PLAYTEST round 126; OPEN_QUESTIONS #962-967).

## Before that: the TV news, report 2 (Dec 21)

`news.report2` (about 51 s), built to Aaron's Suno take of the new anchor Linda Price (`public/audio/sfx/news2.mp3`,
played whole from the card) and his timestamps; the shot table is in docs/NEWS_PLAN.md ("Report 2 as built"). It's on
from the farm call (`farmCall`) till the Pruitts' farm (`farmVisited`) on Day 3, Part One's last time at home (it was
the dawn after the tunnel: hardly anyone would be home for it); Wyatt calls Tom in within 130 m of home (`news2.call`,
`callWithin`).  After it, once Tom's out of the cabin (`outside()`, zoneOf <= 1) for `config.news.tellAfter` seconds
with the world quiet, Ellen's radio line plays (`REPORTS[].after`, `news2Told`). Each report's call now waits its own
quiet moment (`quietFor`). New: `familyLooks.lindaPrice` (`config.people.lindaPrice`), `buildNewsStudio({ dim, dead })`
(actor `dim`, `dead`), `osd.tv.hotline` (CSS `.tv-hotline`), the OTS `balloon` icon, speaker `linda` (silent). Build
script: the scratchpad's `news/build3.py` (holds written into dialogue.json, as build2.py). Debug: "News: watch news2
now". PLAYTEST round 125; OPEN_QUESTIONS #954-961.

## Before that: the TV news, report 1 (Dec 21), rebuilt to Aaron's take

**Later on Dec 21:** Aaron's sounds are in (`tvOn`, `chopper`, and Dale's seven lines as one Suno take with the
intro music under it: `news1.mp3`, cut 0.5 s from its end), and he gave a shot list on the take's timestamps.
`news.report1` was rebuilt to it (about 59 s; the shot table: docs/NEWS_PLAN.md). His picks: the family "Hybrid"
(Junie's cry over the broadcast, the rest after), the army base = the outpost up close, the tunnel shown open, Junie's
off-camera line cut. New: `{ do: 'sfx', level: name, to, seconds }` (a timed sound turned up or down as it plays;
`Sfx.playSample` returns a handle); actor `ground: true`; `RoadNorthProps.setIntact` (the `news:tunnel` event);
`osd.tv.route` (the travel board); the studio's dark surround. The build script is the scratchpad's
`news/build2.py` (it also writes the lines' holds into dialogue.json so each subtitle's gone before the next is due).
PLAYTEST round 124; OPEN_QUESTIONS #946-953.
Debug menu (Aaron): First day & campsite > "News: watch news1 now, from the comms room" (`NewsReports.debugWatch`: puts Tom at his place in the comms room and plays it, whatever the day; it sets the seen flag, as watching does).


**Where things stand:** on `claude/nifty-turing-916eib`. **1751 tests pass**, the build is clean. Earlier the same day (on `main`): the out-of-ammo prompt names the weapon cross; the Hanged's hearts at a fifth of their health. Then Aaron asked for cutscene work: a breaking-news routine at the comms terminal with the family commenting. Planned with him (draft, critique, revise, his picks in multiple choice, then the script talked through before building: his ask), then built: **`news.report1`** (docs/NEWS_PLAN.md). **Waiting on:** his play (PLAYTEST round 123; OPEN_QUESTIONS #934-945) and **his Suno files** (the intro sting and the anchor's voice: docs/AUDIO_CUES.md test 4). When they come: set `silent: true` on `config.story.speakers.dale` and retime the scene to the takes.

**Next:** his notes on report 1; then reports 2 (strained) and 3 (off the air), planned the same way (NEWS_PLAN "The series"). The Dec 18 schedule below still stands for the rest (`campsite.horde`, `sweep.outpostEast`).

**What's new to know (Dec 21):**
- **Cutscene style `news`:** keyed cameras like a sweep's, no sweep grade; cut between anchors in other frames freely.
- **TV graphics:** an `osd` with `tv` { card, live | tag + where, ots { title, icon }, lower { tab, title, sub }, ticker, clock } (`Cutscenes.setTv`, `updateTv`); hides the CCTV OSD and the letterbox bars and shows a 4:3 picture (CSS `.cs-tv`; subtitles sit under it). Use look `broadcast` with it. An `osd` with no `tv` (and `look: null`, `hour: null`) is back in the room.
- **`gaze`** { actor, target: 'camera' | 'player' } / { toward, y } / { anchor, pos } / {} (eyes front): a figure's head, within `config.family.look` (5 m, 63°). Behind someone, turn them too (`face` toward 'player').
- **The studio** (actor kind `studio`, `render/newsStudio.js`) is unlit; anchor it at `newsStudio` (400 m over the station). Lit figures in it need a low actor light (`actorLight.broadcast` 0.04) and the osd's `hour: 12`.
- **The world's view ends at the draw distance** (80 m on the default preset; fog to it): an aerial shot must be within about 50 m of what it shows.
- **The monitors** take `station:crawl` { news: 'card' | 'anchor' | 'chopper', header, crawl }; emit one at each cut.
- **`story/NewsReports.js`** holds the report list (`REPORTS`: flag, window, call, cutscene); add reports 2 and 3 there.
- **Headless:** the scratchpad's `news/shots.cjs` (Skip intro, Tom into the comms room, `cutscenes.play('news.report1')`, step and render only when capturing) and `news/build.py` (writes the cutscene into `cutscenes.json` as text: the file's formatting is mixed, so never re-dump it whole). Neither is in the repo.

**Logging:** PLAYTEST round 123; OPEN_QUESTIONS #934-945.

## Before that: the Act One enemy rework (Dec 9), the plot's sweep and `opening.wake` (Dec 18)

**Where things stand:** on `main` (and `ccr-eb75153a-dwf2kt`; Dec 18's `opening.wake` is on the branch only, not merged). **1736 tests pass** and the build is clean; the Dec 9 build deployed to the live page. Dec 9 was off the schedule below: Aaron's Claude Doc "Act One Enemy Rework Notes", workshopped with him, then built in one day (the Screamer, the Pile, the Hanged in two passes). DESIGN "Act One enemy rework" (under Enemies) has the design and the as-built notes; STATUS's Dec 9 entries have the detail. **Waiting on:** his play of all three (PLAYTEST rounds 117-121). Dec 18: the family plot's sweep re-checked against the willow (two camera keys moved inside the curtain; round 121), this section written; then **`opening.wake` rebuilt** to Aaron's picks (schedule step 2; round 122).

**The schedule (Dec 18):**
1. **Aaron's notes:** rounds 85-122 open; take them when he offers (he's one-handed for now: **ask in multiple choice**).
2. ~~**The next opening cutscene: `opening.wake`**~~ **Built Dec 18** (Aaron's picks: about 20 s, the band as subtitles plus a crawl on the monitors, shelter in place / Site GZ / the cordon, the kids asleep; about 23 s as built): **waiting on his play (PLAYTEST round 122; OPEN_QUESTIONS #923-933).** Next: the rest of the Dec 1 shortlist below (`campsite.horde`, `sweep.outpostEast`), planned with him the same way (beats, his picks in multiple choice, then headless frames after every change).
3. **Suno:** test 3 still not uploaded. Sounds for the reworked enemies (the Pile's throw and bonus charge, the Hanged's swoop, heart and debris): **later, Aaron's call (Dec 18)**; they borrow sounds till then.
4. **Parked:** the mothership and the runway.

**Working method (Aaron, Dec 18):** the session directs and fresh subagents do each task (build, check, write-up); the director reviews their work and reports to Aaron.

**What's new to know (Dec 18, `opening.wake`):**
- **The scene's people are its own actors** (Ellen in the desk chair, the kids on the floor); `FirstDay.wireOpening` hides the station's family on `cutscene:started` for it and restores them exactly on `cutscene:ended` (skip included; `story/openingWake.js` `holdFamily`/`restoreFamily`). Their places, colliders and FamilyTalk are never touched. Named anchors `commsRoom` (the cabin's middle) and `ellenChair` (the layout's new `cabin.chair`), both on the floor (`dy`), so the debug menu's replay places it too.
- **New poses** (`FamilyRenderer`): `desk` (sat at a desk, leaning in, a hand on the radio's dial), `chair` (sat back, turned to talk), `asleep` (on the floor against a wall, knees up, head fallen toward the one beside; Junie keeps her rabbit). The seated ones drop the body for a chair about 0.5 m high.
- **New cutscene tools** (first person): `eye` { height, seconds } (Tom's eye height; the player's own update brings it back after); `fov` { to, seconds } (put back as it ends, skipped or not); `face` takes `seconds` (an eased turn) and `toward: 'player'`; `lookAt` takes a point (`anchor`, `pos`) or an actor (`actor`, `y`). A cutscene's **`handBack`** (seconds): ending on black, it fades back up after control returns (`Cutscenes.updateHandBack`, called from `Game`), so the world can change under the black.
- **The monitors' alert crawl** (`render/alertCrawl.js`; `StationRenderer.setCrawl(spec)`): emit `station:crawl` { header, cards, crawl, speed } from a cutscene; it swaps the three screens' static for an EAS card and goes back (disposed) when any cutscene ends.
- **A line's own `hold`** (dialogue.json; seconds up once typed, in place of its words' time): the band's fragments use 1.8. New speaker `band` (EMERGENCY BAND).
- **Tom's waking spot** moved to 1.3 m west, 2.6 m from the back wall (`config.firstDay.wake`): Wyatt's own place stood right in front of the old one.
- **Headless:** the scratchpad's `wakecheck` plays the real opening (`activate('new')`, the cold open stopped, `opening.wake` via FirstDay); capture at times, rendering only then.

**What's new to know (Dec 9):**
- **The Screamer** (`ai/Screamers.js` `risePoints`, `config.screamer.rise`): its dead rise 5-9 m round Tom, never within 70 degrees of his line to it, and chase him (`brain.chase`); with Tom inside the fence or up the tower they rise 3-7 m outside the wire nearest him and march. Hits no longer put its scream back (`hitDelayWithin: 0`). `screamer:screamed` carries `chase`. The mega night's Screamers (`MegaNight.js`) are their own and unchanged.
- **The Pile** (`ai/Pile.js`): far off (12-30 m past its edge) it throws bodies 4-6 m behind Tom, led by his velocity (`config.pile.attacks.fling` `far`, `farRange`, `behind`, `lead`, `every`), or leaps half the time (`leapShare`); `flingCool` holds it. Close in, a slam's or grab's wind-up shows a **bonus charge** (`Pile.bonus`, `bonusCharge`, `blastBonus`; `config.pile.bonus`): shot, a full blast at half the hurt to Tom, then none for 10 s. **Tests that park Tom far off need `pile.flingCool = 99`** or the throws change the count.
- **The Hanged** (`ai/Hanged.js`, rewritten): each swings on a rope from its own heart in a weeping willow. States hang, wake, reel, perch, swoop, dangle, heal, fall, dead. **Hearts are the targets** (`h.heart`, group `heartTarget`; reachable only from under the canopy, 6.5 m): open (at 240 damage, healing 7 s), 60 kills; shut, 200 forces it open. Ropes are no longer targets. Out of every rope's reach: thrown debris. Events `hanged:woke`, `hit`, `swoop`, `heal`, `heartOpen`, `throw`, `killed`, `allDead`.
- **The willow** (`render/familyCemeteryModel.js` `willow`, `fronds`; `config.familyPlot.willow`): replaces the oak. The fronds are one vertex-coloured mesh swayed in its shader (`model.update(t)` from `FamilyPlot`). **The curtain hangs 2.6-6.6 m from the trunk: a camera there sees only fronds.** Keep cutscene cameras outside it or inside 2.5 m (Dec 18: `sweep.plot` fixed that way).
- **New body poses** (`FamilyRenderer`): `haul`, `perch`, `swing`, `dangle`; `Hanged.leanOf` leans a body about its neck.
- **Hearts are drawn in `FamilyPlot`** (`buildHeart`: core, veins, five husk petals that open), with the ropes (heart to neck) and the debris.
- **Headless:** set `familyPlot.swept = true` to skip the sweep; `hang them again` (debug) resets it.

**Logging:** PLAYTEST rounds 117-122; OPEN_QUESTIONS #909-933.

## Before that: back on the handover schedule (Dec 1)

**Where things stand:** on `main` (and `ccr-047469b2-w4q0hx`). **1655 tests pass** and the build is clean. Nov 25-26 were spent outside the schedule (Aaron's play-through notes, Day 3's tunnel and the Pile, the concept art, the mothership tower and runway). Dec 1 caught up the write-up and set the schedule back on its track. No game code changed on Dec 1.

**The schedule (from the Nov 24 handover), and where each step is:**
1. **Aaron's notes first** (rule 10): **skipped for now, Aaron's call (Dec 1).** PLAYTEST rounds 85-107 are all open; don't push him through them. Take notes when he offers them. The camcorder tape has changed since round 85 (its new ending, round 87), so ask about the tape as it is now.
2. **Suno test 3** (`docs/AUDIO_CUES.md`): **not uploaded yet** (nothing new in `public/audio` since Nov 23). When the files arrive: pull, check each (sets split cleanly, else `config.sfx.slices`; loops; levels in `config.sfx.fileGain`), then write the next batch (guns and hits, the gas station's own sounds, Earl's scanner voice). The Pile has no sounds of its own (AUDIO_CUES lists what it borrows; OPEN_QUESTIONS #864): ask whether it joins a batch.
3. **The next opening cutscenes:** **`clip.night1` done Dec 1** (below); the rest of the shortlist is next, Aaron's pick. The method that worked: draft, critique, revise, his picks, then build with headless frames looked at after every change. No doc said which; on Dec 1 the Part One cutscenes were surveyed against DESIGN and Aaron gets this shortlist to pick from (**plan with him before building**: draft, critique, revise, his questions, as docs/CAMCORDER_PLAN.md was):
   - **`clip.night1`** (Night 1, camera six, 14 s): the only Part One cutscene still `placeholder: true`. It plays right after the camcorder tape and could use the tape's tools (flits, smear, her face). Check it against the Nov 25 story (the campers as Hanged, Earl alone).
   - ~~**`sweep.shelter`**~~ **done Dec 1 (late):** camera six's view by day, one up out of the sigil, Earl's red cap (PLAYTEST round 112). Was: (7 s, one line, unchanged since Session 16): the oldest, shortest sweep in the opening group (the Nov 24 sweeps run 12-14 s). DESIGN wants the horde standing on the hatch; Earl's new note (gone up to get the shelter ready) makes finding him held at his own hatch a moment.
   - **`sweep.outpostEast`** (7 s, no events, no line): DESIGN's reveal (the outpost's overrun) is now said at the tunnel on Day 3 (`tunnel.seen.ellen`), so Night 3's arrival needs a new idea.
   - **`campsite.horde`** (7.4 s, Nov 16): since the campground went quiet (Nov 25) it's the player's first sight of the dead; its `_note` still describes the old battery trigger.
   - **`opening.wake`** (6 s: a fade and one line): DESIGN's opening wants Ellen at the radio with emergency broadcasts crackling; the opening has about 48 s of its minute left. (Or: a camera-seven clip for Night 2 at the family plot, now generic `clip.sighting`.)
   - Small fix on the way: `sweep.plot`'s note says three dead; there are four Hanged since Nov 25. Check the fourth is in frame.
4. **Parked (Aaron, Dec 1):** the mothership and the runway (Nov 26 section below), until his notes on the climb and the ride come in.

**Night 2's Screamer death scene (Dec 3; what's new to know):** `Zombie.lastStand` (a one-shot callback that can take a killing blow: the zombie stays up on 1 health) is the hook for any boss's death scene. `NightTwo.killScene` / `updateKillScene` / `wyattShot` drive it; `TowerSniper.shootAt` is Wyatt's scripted shot; `z.sceneLit` lights a zombie through `Station.updateFloodlit`. **New cutscene tools (Dec 4):** a camera key with `across: true` glides from the previous key even in another anchor's frame (`arc` lifts the move); a `flash` event flashes the whole screen a colour (`color`, `seconds`, `opacity`). **Cutscene gotchas:** a camera key's `track` only follows a *visible* actor (use a tiny `glow` speck as an aim point); a live zombie in a scene walks back to its goal unless pinned each frame; at night 70 m out nothing's lit (the `moonlit` look).

**The family's noses (Dec 3) and Wyatt's mouth (Dec 4; what's new to know):** sculpted from the head with the figure kit's `deform` (a field pushing the surface out along its normal), not added pieces: `noseHeight`, `sculptNose`, `noseShade`, `NOSES` in `render/familyLooks.js`. A face feature that should blend can be done the same way; the head needs a finer sphere (`seg` on the mass) for it.

**Clearing checkpoints (Dec 1, night; what's new to know):**
- **Every clearing saves as Tom comes in** (`core/clearingCheckpoints.js` `ClearingWatch`: pure, once a visit; `Game.updateClearingSave` each frame; `Game.saveAtPlace(label, spot)` writes the run's save and the checkpoint). Silent. `applySave` re-seeds the watch, so a run loaded inside a clearing doesn't save again at once.
- **A place that isn't a clearing** emits `checkpoint:here` { label, x, z, yaw } (the tunnel does, 70 m out); one that needs clearings kept off it answers `holdsSaves(x, z)` (the tunnel's beat; add others to `updateClearingSave`).
- **New bosses:** the retry is the clearing's edge, before any cutscene (Aaron's pick), so make a boss's cutscene skippable and its fight rebuild from its flags.
- **Day 3:** `PruittFarm.updateRace` runs the day fast after the generator call (stateless: from `farmCall`, `farmVisited` and the clock).

**The witch raises the Pile (Dec 1, evening; what's new to know):**
- **She waits at the tunnel** (`Tunnel.updateWitch`, `witchSpot`, `config.tunnel.witch`): her own `WitchRenderer`, made by `makeWitch` in `Game` (the game's witch is in her hut by day). Shown from `tunnelCall` until `tunnelSeen`, never once `pileSeen`. She's a weapons target (`Tunnel.witchTarget`, in `weapons.extraTargets`) that can't be hurt: a hit sets `provoked` and the next `updateSee` plays the cutscene.
- **`pile.emerge`** takes two anchors from `Tunnel.updateSee`: `pile` and `witch`. A **`sigil` actor** (`buildSigil` in `story/Cutscenes.js`: the game's glyph, `makeGlyphTexture`, now exported from `render/SigilRenderer.js`) is revealed from its middle out by **`burn`** { to, glow, seconds }; `to: 0` fades its glow.
- **Headless:** `import('/src/debug/storyStart.js')` then `startAtPile(g, { quiet: true })`; teleport within 30 m of the barrier to start it. Teleporting far down the road can land in the trees: the road north bends.
- **The other cutscene shortlist items** (sweep.shelter, sweep.outpostEast, campsite.horde, opening.wake) are still open; Aaron's pick.

**Night 1's trail cam (Dec 1, later; what's new to know):**
- **Cutscene events:** `skip` { seconds } holds the picture while time runs (a motion-triggered camera; `holdFrame`), unlike `freeze`, which stops time. `underlight` { actor, color, amount, height, seconds } lights a witch actor from below (`WitchRenderer.setUnderlight`: a uniform on her material, off everywhere else). A `move` with `lift: true` eases its height above the ground too (moves otherwise snap to the end's height).
- **Actors:** `mound` (a low hump of dirt; sink it below the ground and lift it); `eyes` takes `size`.
- **A clip with `veilSigils: true`** hides the world's sigils while it plays (`SigilRenderer.veiled`, set in `Game.step`): Night 1's sigil is planted before its clip.
- **The trail-cam look is infrared** (`ir`, `keep`, `flash`, `flashY`, `noShafts`: new look numbers, off for every other look). `noShafts` hides the moonlight shafts (`Atmosphere.noShafts`, set in `Game`). Black on black: in it, a near-black witch is seen by eye-shine or the underlight; a toned one (`tone` 0.1 or more) comes out pale.
- **Headless frames** (scratchpad harness, not in the repo): `startScreen.activate('skip')`, stop the loop, `skipToPhase('night')`, `cutscenes.play(id)`, step `update(1/30)` and render only when capturing. Rendering every step crashed Chromium for memory. The cutscene camera isn't `player.camera`.
- **Camera six's geometry:** the hatch's sigil is about 16 m out on camera six's line of sight; Earl walks in 20-30 m out behind it.

**Nov 25, caught up (what's new to know):**
- **Day 3 is the tunnel, not a fade** (`encounters/Tunnel.js`, `config.tunnel`; flags `tunnelCall`, `tunnelSeen`, `pileSeen`, `tunnelCleared`). Ellen's call 8 s into the dawn after Night 2; the talk 130 m out; the Pile's cutscene (`pile.emerge`) within 30 m of the army's barrier; then the day runs on to the Pruitts' generator call (`PruittFarm.updateCall`), and the clock holds short of dusk until the tunnel's done (`PruittFarm.updateClock`). `fade.afternoon` is no longer used.
- **The Pile** (`ai/Pile.js`, pure of three.js; `render/PileRenderer.js` via `makeView`; `config.pile`): bodies (size and stage) and magic (health; charges and eyes only). Events `pile:emerge`, `pile:fight`, `pile:charge`, `pile:blast`, `pile:shed`, `pile:reclaimed`, `pile:cut`, `pile:attack`, `pile:dead` (Tunnel sets `tunnelCleared` on it). Its fallen are ordinary EnemyManager zombies (at most `maxLoose`). Its targets go in `weapons.extraTargets`. A respawn stops it; it comes up whole, without the cutscene (`pileSeen`). Tuned twice to Aaron's play (OPEN_QUESTIONS #857, #861): **he found it first too easy, then unbeatable**, so move its numbers in small steps.
- **Story changes** (all drafts): campground quiet on Day 1 (`campsite.json` `fireGroup.off`); the horde starts on the tape (`wave.startsOn: "tape"`); the tape ends with the campers as four Hanged; `Cutscenes` `OWN_GAIT` keeps `dead`/`shamble`/`lope` poses while an actor moves; four Hanged at the plot (`hangedD`); Earl alone at the shelter, the kids with Marcy.
- **The spiked ram** (`world/Quad.js`; flags `ramPart`, `quadRam`; `config.quad.ram.spiked`, `ramFitSeconds`; `data/holler.json` `jaws`).
- **Debug:** Start from "Day 3: the Pile at the tunnel (boss fight)" (`startAtPile`); Story, "Day 3: the Pile at the tunnel (fight it now)" and "Day 3: back from the tunnel, late afternoon".
- **The record:** DESIGN "Day 3: the Laurel Gap tunnel and the Pile"; STATUS's entries marked "written up Dec 1"; OPEN_QUESTIONS #854-867; PLAYTEST rounds 86-95; MORNING's top section for the concept art.

**Lesson for off-schedule work:** Nov 25 shipped about 25 commits with only PLAYTEST rounds. However a session starts, write STATUS, DESIGN, OPEN_QUESTIONS and this file's top section before it ends.

**Logging:** next numbers OPEN_QUESTIONS #909, PLAYTEST round 117.

## Before that: the mothership as a low-gravity tower climb (Nov 26)

**Where things stand:** on `main` (and `ccr-a731960e-o2vv56`). **1644 tests pass** and the build is clean. A second pass followed (Aaron's picks: picture 1's detail in the wells, the saucer recoloured to match; PLAYTEST round 104, OPEN_QUESTIONS #833-837). Aaron sent four concept pictures for the mothership (`docs/concept-art/mothership-corridor.jpg`, `-core-hall`, `-lounge`, `-workshop`) and answered questions one picture at a time; the plan and his answers are docs/MOTHERSHIP_PLAN.md. **He said the story beats come after the dungeon's settled:** the lines aboard are placeholders. **Waiting on:** his climb of it (PLAYTEST round 103).

**What's new to know:**
- **Floors at every height** (`world/towerShape.js`): a space as solids (`box`, `ramp`, `cyl`, `ring` sectors; flags `walk`, `shots`, `see`). `stepBody(body, wish, jump, dt, tower, phys, push)` is the one low-gravity step: the Player uses it (`Player.updateTower`, when the room platform has `tower`) and the tests climb with it, so a route the test climbs is one Tom can.
- **The ship's layout is data** (`world/mothershipTower.js` `buildShipTower()`): change it there and both the collision and the model follow. Angles go from +z toward +x (`atan2(x, z)`). The lift is a solid whose `y1` the encounter moves (`Mothership.setLift`).
- **A room platform can carry a tower** (`tower`, `physics`, `physicsAt`): the torch's glare (`Flashlight.towerHit`) and the weapons (`spaceRays`) read it.
- **Gravity by zone** is a hook (`config.mothership.gravityZones`, `Mothership.physicsAt`): empty. Aaron may want taking the core to make it flicker.
- **The greys aboard:** roles `worker`, `guard`, `lounger`, `mechanic` (posts in the layout); zones alert (`alertZone`); a shot alerts its zone and greys within 16 m (`weapon:fired`). Two new kits (`crew`, `mechanic`) come after `gunslinger` in `KIT_STAGES`: **pick a kit by id, not by `length - 1`** (Sheriff was).
- **The ride** is `ShipRide` in `encounters/Mothership.js`: a `Player.riding` object (`drive`, `eject`) on the tower's floor; reaching the beam calls `takeQuad`, which leaves and mounts Tom on the alien quad outside.
- **The Earth and stars** behind the windows are drawn first round the camera without depth (`buildEarthSky`); anything see-through there would draw over the ship (three.js draws transparent things last), so it's all opaque.
- **Debug:** Story, "The mothership: go up", and "The mothership: put me on" each deck and room.
- **Wall details are data too** (`details` in the layout: `hatch`, `junction`, `vent`, `sealed`, `pipe`, `sparks`), drawn by `drawDetail`; junctions and sparks are spark emitters (`buildSparks`), and the model calls `onSpark(p)` on each burst (the encounter plays `shipSpark` near Tom).

**Aaron's notes on the runway (Dec 1, latest):** the hall's far walls were open night sky (the camera's far plane was the draw distance + 20 m) and the quad aboard looked colourless (a cyan emissive on every material). Now `config.mothership.hallView` gives the hangar and hall a 330 m far plane and longer fog, eased by `Mothership.updateHallView` (`hallK`); the interior def's `light` is a getter and its new `far()` is read in `Game.update` after the draw distance (camera only: the world's draw distance is untouched). The quad aboard has its own underglow `PointLight` (`quadGlow`) and `ShipRide.glow` animates its neon. `ShipRide` has a `speed` setter (Game zeroes `riding.speed` in a freezing cutscene). PLAYTEST round 108. Also: the railway cutting's sweep played under the runway (encounters trigger by ground distance; interiors sit under their entrance): the location encounters get `outdoors` (playing, alive, not in an interior) in `Game.update`. **A new location encounter should take `outdoors` too.**

**The quad's escape down the runway (Nov 26; Aaron will play-test and iterate on it):** `buildRunway` in `world/mothershipTower.js` lays the track like a turtle (deck, ramp, slope, gap, turn, checkpoint) and builds the hall round it; change the course there (the bot test, `tests/runway.test.js`, tells you if it's still beatable, needs the boost where it should, and doesn't cross itself). The ride is `ShipRide` in `encounters/Mothership.js` on the pure `stepRide` (`encounters/shipRide.js`); debug: "The mothership: ride the runway from" each checkpoint. The runway is gravity zone `runway` (normal gravity). PLAYTEST round 107, OPEN_QUESTIONS #846-853.

**The core hall after Aaron's new picture (Nov 26):** `docs/concept-art/mothership-core-hall-2.jpg` is the reference now (the spider on its reactor is for a later session, Aaron's call). **Pillars, ribs and pipes on the walls come from the layout** (`hullPillars`, `wallRibs`, `hullPipes`), cut round `clearZones` (every detail with a `CLEAR` size, every wall light, every opening): add a new wall detail kind to `CLEAR` or pillars will cross it. The reactor's plasma is a `ShaderMaterial` (`plasmaMaterial`: uniforms `time`, `power`); the decks' grating is a code-made `DataTexture` on its own mesh (`grateM`). PLAYTEST round 106, OPEN_QUESTIONS #839-845.

**Fixed after Aaron's play (Nov 26):** the greys aboard were invulnerable: `onEnter` runs after `load` and its reset (`resetGrey`) switched their targets off. If you add a reset, keep `target.targetable` true while `this.model` exists. Testing a fight headless means firing a real weapon (`weapons.select`, input `attack`), not just casting the ship's ray: the first check cast the ray and missed this.

**Headless gotchas (new):** a new game's opening cutscene freezes the world: stop it (`g.cutscenes.stop(true)`) on every step, or greys and the Player never update. The layout module is shared: `import('/src/encounters/Mothership.js')` in the page gives the game's own `SHIP`.

**What the next session does:** ask Aaron for his notes on the climb (rule 10). Then the story beats aboard, with him. Left for the design session: docs/MOTHERSHIP_PLAN.md "Left for the design session".

**Logging:** PLAYTEST rounds 103-107, OPEN_QUESTIONS #812-853. Next numbers: OPEN_QUESTIONS #854, PLAYTEST round 109 (Dec 1: now #877 and round 110).

## Before that: Aaron's gas station notes, debug spawns, Bigfoot carved, the camcorder's tape rebuilt (Nov 24)

**Where things stand:** everything is on `main`. **1556 tests pass** and the build is clean. (Late Nov 24 also: the witch flits on the trail cams; the Pruitt house pared down, its roof righted, and its scarecrow, `render/scarecrowModel.js`.) (Late Nov 24: Day 2's dawn Screamer stays at the fire until it's taken 500: `config.campsite.dawnFigure`. Keep-out areas for the dead (`EnemyManager.addKeepOut`): the gas station's shop.) Aaron play-tested and sent notes all day; every one is built and pushed (PLAYTEST round 85, OPEN_QUESTIONS #789-796). **Waiting on:** his play of the new camcorder tape, and his Suno credits for **test 3** (`docs/AUDIO_CUES.md`: the tape's nine sounds, `tomBreath`, and test 2's gaps).

**Done today (STATUS's top entries have the detail):**
- **The gas station:** the mutant's punches and charge don't set the pumps off (`config.gasStation.pumps.mutantSetsOff`: the leap only; impacts carry a `kind`). A **police zombie** stands by the road's cruiser (the sheriff's pistol) to lure Tom (`config.gasStation.policeZombie`). **The mutant down:** a beat after the kill, Tom looks at the body, then an eased swivel to the witch, who stands at the first spot round the treeline in clear sight of him (`encounters/gasWitchSpot.js`), facing him through the sting; 9.6 s. **Earl's carved Bigfoot** is the real Bigfoot's figure in wood (`render/bigfootStatue.js`).
- **Debug:** every enemy summonable (the Hollow, the Hanged, the grey's boss fight added); the summoned dozer comes with its keys and battery.
- **DESIGN's enemy roster** refreshed against the build.
- **The camcorder's tape** (`clip.camcorder`, `docs/CAMCORDER_PLAN.md`): planned with Aaron (draft, critique, his four answers), then built: 23 s + a freeze. The cutscene system gained the witch's `swipe`/`summon` and `tone`, `smear`, `spray`, `freeze`, `face`, camera `roll` and `ground`, campers as figure-kit people with `log`/`wave`/`cower`/`dead` poses and a blend `rate`.

**What's new to know:**
- **Cutscene `lookAt` can take `seconds`** (an eased turn of exactly that long, then it holds); first-person only.
- **A witch actor** can `pose` `swipe` / `summon` (timed on the pose: `config.cutscenes.witchSwipe`, `witchSummonSeconds`), take `tone` (0-1, her black toward grey) and `smear` (`{ do: 'smear', actor, color, opacity, on }`).
- **Cutscene people** take any FamilyRenderer pose (`stand`, `walk`, `kneel`, `down`, `sit`, `aim`, `log`, `wave`, `cower`, `dead`), with `rate` on the pose event. New people need a look in `render/familyLooks.js` and colours in `config.people`.
- **Camera keys:** `roll` (degrees), `ground: true` (height above the ground under the camera).
- **`freeze`** stops the tape's time (its `seconds` add to the real length); **`spray`** needs an actor (or anchor/pos) and optionally `from`.
- **The campsite's world props are in its cutscenes:** the tents, chairs, the pack (-2.8, -2.2), the reflector wall (0, 0.15), the fire (0, 1.5). Don't duplicate them as actors, and keep low cameras' lines clear of them.
- **Placeholders:** `hasPlaceholder(name)` (exported from `audio/Sfx.js`) for tests; `STAND_IN` maps a name to another's sound.
- **Black-on-black:** the witch model is an unlit silhouette; at night she needs something lit behind her (the firelight pool) or `tone`.

**Headless gotchas (new):**
- **The dev server stops between turns:** start it with `run_in_background` (or `setsid`) each time you need it.
- **`page.screenshot` can time out** late in a long cutscene under swiftshader: render, then read `canvas.toDataURL()` in the same `evaluate` (`/home/claude/checks/tape_canvas.cjs` did this; the checks folder isn't in the repo).
- **Debug items by label** need the whole name (`/Dozer: put me on it/`, not `/put me on it/`).
- **The gas station's mutant:** teleport Tom to frame (3.3, -7.4) to wake it.
- **The camcorder tape** plays with `game.campsite.playClip()`.

**What the next session does:** ask Aaron for notes first (rule 10), above all on the tape (how much of her shows, length, the ground shot on the tablet) and the gas station's swivel. When test 3's files arrive: pull, check each (sets split cleanly, else `config.sfx.slices`; `campFire` is already in `config.sfx.loops`; levels in `config.sfx.fileGain`: the enemies' are at 60%, so start the claws and screams there and judge), then write the next batch (guns and hits, the gas station's own sounds, Earl's scanner voice). Aaron said the next opening cutscenes are next after the camcorder.

**Logging:** PLAYTEST round 85 (still open), OPEN_QUESTIONS next #797.

## Before that: real audio (Suno), the title screen, the cold open's portal, the objective pop-up (Nov 22-23)

**Where things stand:** everything is on `main`. **1517 tests pass** and the build is clean. (Nov 23 evening: Aaron's first two notes built: Day 2's dawn and checkpoints. Nov 24: his third, the mutant's punches no longer blow the pumps. PLAYTEST round 85, OPEN_QUESTIONS #784-789.) Aaron is play-testing on the tablet with headphones and sending notes as he plays; every note so far is built and pushed. **Waiting on:** his Suno credits to refresh for the next batch of files. Before this: Nov 17, **the end of Part One** (`config.release.part` 1: the Mothman's knockdown at the crashed plane ends the game; Part Two on the menu, greyed out; STATUS "Nov 17").

**Read first:** DESIGN.md "Audio direction" (the section "Real audio (Suno), as built": how it works, the files in, **what's left**), then `docs/AUDIO_CUES.md` (every file name and Suno prompt). STATUS's top entries have the detail.

**What's new to know:**
- **Audio files are in the repo** (`public/audio/sfx`, `music`, `voice`; `disabled/` is ignored), uploaded by Aaron on GitHub. The build lists them (`vite.config.js`, `virtual:audio-files`); **a file named after a sound replaces that sound's recipe** in `Sfx.play`, and anything without a file keeps its synthesised placeholder. Takes `name_1`, `name_2`; sets `name_set.mp3` cut at silences or at `config.sfx.slices`; loops (`config.sfx.loops`) made seamless on load; levels in `config.sfx.fileGain`. Helpers are pure and tested in `audio/audioFiles.js`. **A new sound needs nothing but a recipe name**: the file can come later.
- **Music** (`audio/Music.js`): looping tracks with a crossfaded join, `sting(name, bus)`, per-track levels (`config.music.tracks`).
- **Background sound** (`audio/Ambience.js`, `config.ambience`): day/night beds, the gas station shop's bed (from the mutant's cutscene on), calls and gusts at random, indoors through the walls (the station's cabin via `zoneOf`; the shop before the mutant), quiet in CCTV/black cutscenes and at the menu; night music built, no file. Wired in `Game.update` (`ambienceState`).
- **Cutscene sound:** each cutscene has its own bus (`Sfx.bus`; a skip fades it). `sfx` events can loop (`"loop": true`, stopped by `{ "do": "sfx", "stop": name }`) or be timed to the picture (`offset`, `fadeIn`, `until`, `fade`); a `music` event plays a sting; `"soundsEnd": true` cuts the rest at the end (the cold open only).
- **The cold open** is a 6 s portal (`render/portalFx.js`: a `portal` actor and event; the look `groundZero`).
- **The title screen:** the game opens on **Press Start or tap to begin** (the press that lets audio play), then the menu with `music/title.mp3`.
- **Engines from recordings:** `ENGINE_FILES` in `Sfx.js` (the quad: idle and revs loops, crossfaded by rpm; the revs are set aside, so the idle plays alone, pitched). The ute, dozer and chainsaw are still synthesised.
- **The objective pop-up** top left (`ui/ObjectiveBanner.js`, `config.objectiveBanner`), on `objective:changed`.
- **Dormant enemies don't groan** (`Combat.updateGroans`).
- **Checkpoints (Nov 23 evening):** permadeath is gone (`config.save.checkpoints`). `core/checkpoints.js` and `Game.writeCheckpoint` / `retryFromCheckpoint` / `clearSaves`: a second slot written at every autosave and every dusk; death or the station falling copies it into the run's save and offers the retry (B: a new run). Clear saves with `clearSaves()` (both slots), not `saves.clear()`, except where only the run's save should go (`station:overrun`). A checkpoint save carries `checkpoint: { label, phase, day, retried }`; a dusk one re-emits `phase:dusk` in `applySave`.
- **Day 2's dawn is the Screamer's sighting again** (`config.campsite.dawnFigure`; the mutant's set-up kept as `mutantFigure`).
- **Debug menu, Audio:** sound files on / off; play an ambience call now.
- **Headless: debug items by label** need the whole name: `/put me on it/` finds *Alien quad: put me on it* first (`/Dozer: put me on it/`). Items are `{ label, onSelect }`; tabs are rows with `sub`.
- **The Pruitts' family plot (Nov 24 night):** `encounters/FamilyPlot.js`, `render/familyCemeteryModel.js`, `ai/Hanged.js` (the Hanged: a state machine per body; bodies are FamilyRenderer people with the `hang`, `wake`, `crouch`, `lope`, `claw`, `climb` poses; each body and each rope is a weapons target). Its sweep `sweep.plot`. `config.familyPlot`.
- **`sweep:torch`:** a cutscene emit that turns Tom's torch on, held from the cutscene camera (Game), restored at `cutscene:ended`.
- **The Pruitt shotgun's flag is `farmShotgun`** (not `shotgunFound`, the campsite's).
- **Cutscene `lookAt` can take `seconds` (Nov 24):** an eased turn of exactly that long, then it holds on the target (`easeTurn`, `angleBetween` in `story/Cutscenes.js`); without it the old steady `rate`.
- **The mutant's impacts have a `kind` (Nov 24):** `mutant:impact` carries `slam`, `backhand`, `spin`, `leap` or `charge`; the pumps listen only to `config.gasStation.pumps.mutantSetsOff` (the leap alone: Aaron spared them the charge too). Vehicles still take any.

**Headless gotchas (new):**
- **The first screen is Press Start now:** `game.startScreen.activate('new')` still works straight off (the playbot's way), but clicking a `.start-choice` needs a tap first (it shows the menu after the press). After the press the audio context is running in headless Chromium.
- **`sfx.engineMuted` is on during any cutscene** (the menu's feed is one): unmute it to test an engine there.
- **Playwright's `page.evaluate` counts as a user gesture**, so a "browser refused the sound" path can only be tested by stubbing (`sfx.unlock` then `ctx.suspend()`).
- **The dev server lists the audio files when it starts:** restart it after adding or moving one.
- **A retry reloads the page** (`run:retryRequested`): wait for the navigation, then `game.onStartChoice('begin')` (the "tap to begin").
- **To get the gas station's mutant going headless:** after `activate('new')`, teleport Tom to frame (3.3, -7.4) (in the centre aisle, inside `wake.aisle` of it); (1.9, -6.6) is short of the wake line. Step `game.update` yourself: the cutscene's world runs, so the throw happens in those steps.
- **Headless runs slowly:** cutscene time lags real time unless you step `game.update(1/30)` yourself; render every step if you screenshot post effects (the glitch's static decays in `render`).

**Logging:** Nov 22-23's audio went straight into STATUS, DESIGN and AUDIO_CUES. From the Nov 23 evening session on, notes go in **PLAYTEST round 85** and **OPEN_QUESTIONS from #784** (#784: Day 2's dawn is the Screamer's sighting again, Aaron: the mutant was too intense; `config.campsite.mutantFigure` keeps it, off). MORNING.md stops at Nov 16. Next numbers: OPEN_QUESTIONS #812 (Nov 26: #803-804, Milo after the concept art, PLAYTEST round 96; #805-806, the mutant, round 97; #807, Ellen, round 98; #808, Wyatt, round 99; #809, Junie, round 100; #810, the woollen jumpers, round 101; #811, the witch, round 102).

**What the next session does:** ask Aaron for any notes from his play (rule 10; fix those first). Then, when his Suno credits refresh: hook up each new upload (check sets split cleanly: read the loudness, cut at `config.sfx.slices` where they don't; check loops; set levels), in the order DESIGN "Audio direction" lists under **Still to do** (the night music and the batch's gaps first, then guns and hits, then the gas station's own sounds and Earl's scanner voice). Write him new prompts for each batch as multi-take sets (`docs/AUDIO_CUES.md` shows the wording that works). Otherwise, whatever he asks for.

## Before that: the first third's cutscenes and fights (Nov 16; with Nov 17's story-start fix)

The plan Aaron approved is docs/FIRST_THIRD_PLAN_3.md; what to try is PLAYTEST round 84; the calls are OPEN_QUESTIONS #772-783. What's new to know:
- **Player.push / glideTo / scramble** (`player/Player.js`): a fading shove (walls stop it), a scripted carry for cutscenes, and reversed controls (on foot). Cleared by `clearShoves` (reset, death).
- **Cutscene `caption` event** and `cutscenes.caption(title, sub, s)`: shown only while `Cutscenes.trailerCaptions` (debug menu, Cutscenes) is on.
- **The mutant's moves** (`ai/mutantMoves.js`, config `mutant.moves`): state `'move'` on the Zombie; `scripted: true` makes it a puppet (the gas station's cutscene, the Screamer's strike). EnemyManager reports `mutant:impact` (cars, pumps), `mutant:landed`, `mutant:move`; `enemy:strike` carries `hit` { damage, push, hop }.
- **Retry points** (`Game.checkpoint`, `retryPoint`): only Day 1's campground uses one. A death with one offers "try again" (pending choice `'retry'` across the reload).
- **The Screamer's strike** has two atlas columns (`ZOMBIE_FRAMES.strikeRear`, `strikeLunge`; count 13); `z.stretch` scales a sprite's height.
- **The grey** (`encounters/greyBoss.js`) runs from the quick draw; `Hud.boss(fraction, { name, shield })`, `Hud.scramble(left, of)`.
- **Debug story starts reload now** (Nov 17): every "Continue story" / "Outpost cleared" item reloads the same map and starts fresh from its point (`Game.jumpTo`, pending choice `jump:<point>`, then "tap to begin"). Before, a point only added flags to the run there was: used after a later one, the grey stayed dead at the plane and the quad stayed missing.
- Headless checks: a small harness took screenshots of each scene (not committed); `tools/playbot.cjs 1234 step:plane` still runs clean.

## Before that: the dialogue cut (Nov 14)

Players said the in-game talk was overwhelming (the cutscenes are fine). In-game dialogue is down 60% by words. **Keep it down:** a new line has to earn its place, and nothing nudges the player where the objective and map already do.
- `"cut": true` on a line in `dialogue.json`: never said, never picked; if it has a `"next"`, that plays in its place (`Dialogue.uncut`, `show`; `dialoguePicker.playable`). Delete the field to bring it back.
- Every `hint.*` is cut. `Objectives.breadcrumb` still runs but finds nothing to say.
- Ellen's board answers (`board.<step>`) say "It's on your map" where the step has a place. New steps need a `board.<step>` line (tests/round2.test.js checks the first third).
- Her board (`storyBoard.json`) runs to `sheriffHome` now. The free spots left on the cork, if a card is wanted: about (0.11, 0.11), (0.31, 0.11), (0.77, 0.11), (1.85, 0.11), (2.25, 0.11) in board metres, 0.17 x 0.13 each.
- The list of every change: docs/DIALOGUE_CUT_NOV14.md. OPEN_QUESTIONS #766-771, PLAYTEST round 83, MORNING.

## Before that: the build queue, done Nov 12 (items 1-7), kept for the record

*Superseded: the queue is done and Aaron's play-test has moved on (see the sections above). Branch names, test counts and wake-up ids below are as they were then. The wake-ups have all expired.*

**Where things stand:** everything is on `main` (and `ccr-6a92a61d-p69ruf`). 1332 tests pass and the build is clean. The story plays from Day 1 to `sheriffHome` (Sheriff in his garage). All seven queue items were built in one sitting on Nov 12, each run headless from start to end, **none played by hand or on the tablet**. For Aaron: MORNING.md (a section an item), PLAYTEST rounds 76-82, OPEN_QUESTIONS #691-765.

**What the next session does:** ask Aaron for his play-test notes (rule 10; fix the small things first), then take whichever encounter he wants to design and debug with him. Each item below names its encounter file, its end flag and its "Continue story" point; "Notes from the items done" says what each left as placeholder and how its parts work. The debug menu's first section lists all 22 "Continue story" points (`debug/storyStart.js` `STORY_POINTS`). **Since Nov 17 each one reloads the map and starts fresh from its point** (`Game.jumpTo`); before that they only set flags on the run there was.

**The queue as it was run** (kept for the record; the steps and the items):

**Play-testing is paused.** Aaron's words: "Let's build items 1-7... then the big play test will happen." "My favourite is when we play test and design as we go. So I'm entirely happy for you to build in some limited cutscenes/placeholders for the moment." "Could you add a continue story option for each main story encounter to the debug menu." "I'd like to do a dedicated debug and design session for each encounter once the scaffolding is in place."

**So each item is scaffolding, about an hour:** the beat playable from its start to its end, with its flags, goals, lines (drafts) and a debug start point; placeholder sets and short cutscenes are fine; depth, tuning and polish wait for the session Aaron does on that encounter. Six one-off wake-ups, 70 minutes apart, bring this session back for items 2 to 7 (their ids are on this section's last line).

**Each scheduled session:**
1. Read this section and "Just finished". Take the **first unticked item**. If the one before it was left half done, finish that first.
2. Read its DESIGN.md section and what it plugs into ("To carry" below is the working method).
3. **Don't ask Aaron anything.** Build from DESIGN.md. Where it says *(proposed)* or "Open:", take the proposal or the simplest thing that fits, mark new lines `"draft": true`, and log each call in OPEN_QUESTIONS (continuing the numbering) so the encounter's own design session can change it. Never use a blocking question.
4. Tests for the pure parts, one headless run of the beat end to end with a look at the screenshots, then push to `main` (and this session's branch). **`main` stays green:** never push with a failing test or a broken build. What can't be made to work in the hour is left out and listed under "Not done".
5. **A "Continue story" item in the debug menu for the beat** (`debug/storyStart.js`: add the point to `STORY_POINTS` and `laterFlags`, and its placing to `startFromLater`): it puts the run at the start of that beat, everything before it done. The next item starts from the end of this one, so add that end as the next point too.
6. A short write-up: a STATUS section, a PLAYTEST round (what to try, from which Continue story item), OPEN_QUESTIONS, a line or two in DESIGN ("as scaffolded"), a section at the top of MORNING (newest first), and this file: tick the item, note what's placeholder, add to "To carry".

**The queue** (DESIGN.md "The story spine after the outpost"):

- [x] **1. The family's plan and the military's dozer** *(done: `encounters/CordonDozer.js`; ends at flag `dozerHome`, start point `dozerHome`)* (beat 6, the start of 7). At home once Junie's back and Ellen's asked for the cell: the Keeper is Earl's Bigfoot; Earl's maps (the storm shelter's corkboard) point at the cave; the Mothman has him pinned, so: a flare to call it, and the army's dozer with its winch to hold it. Then the cordon strip to the clearing crew's camp (`storySpine.json` `cordonDozer`; set: `render/dozerCampModel.js`, `world/DozerCampSite.js`): the crew's dead, the keys, a battery, and driving the dozer home (`world/Dozer.js`, a spike until now). The quad stays where Tom left it (item 4).
- [x] **2. The bug-zapper night at the station** *(done: `encounters/BugZapper.js`; ends at flag `mothmanZapped`, start point `cave`)* (beat 7, stage 1). The fence at 1000; the lure flares in a cutscene; Wyatt's rifle from the tower (proposed: Ellen on the floodlights, Junie calling where it's coming from); the dozer's hook on the Mothman, the winch fight; it falls on the fence, the fence drained to zero; it flies off toward the gas station; Ellen puts its path on Earl's maps.
- [x] **3. The Bigfoot cave** *(done: `encounters/BigfootCave.js`; ends at flag `blessingBuried`, start point `megaNight`)* (beat 7, stage 2). The brush at the road's north end (`world/RoadNorth.js` has the barrier, the brush and the mouth) cleared with the dozer; an interior (tunnels, chambers, dark); eggs and beetles; the lair's moths; the wounded Mothman killed; Bigfoot cut out of the cocoon (`render/bigfootModel.js`); the Blessing buried at the station (`blessingBuried`: +20 security, comms reach the south, the Caller gone); the nature armour.
- [x] **4. The missing quad and the mega night** *(done: `encounters/MegaNight.js`; ends at flag `megaNightDone`, start point `ufo`)* (beat 8). The scorched ring where the quad was, its map icon gone; the radio erupting on the way home; about 150 zombies at the station; the Hollow, the Screamer and the Hanged; Ellen's ask for the ship's big core.
- [x] **5. The crashed UFO and the mothership** *(done: `encounters/Mothership.js`; ends at flag `shipCoreFitted`, start point `armory`)* (beat 9). The crashed ship's set and its beam; the mothership interior in its own look; the cowboy-drift greys; the core room and the big core; the hangar and the alien quad (`world/AlienQuad.js`); back down the beam; the core fitted at the fence box.
- [x] **6. The Car Armory and Sheriff** *(done: `encounters/CarArmory.js`; ends at flag `sheriffFreed`, start point `ute`)* (beat 10, first half). The base's set; Men in Black zombies; the survivors who shoot on sight and the stealth past them; documents 1-5; the loot (the one turret, the restocking explosives crate); Sheriff in his cage; freeing him.
- [x] **7. The ute chase and the garage** *(done: `encounters/UteChase.js`; ends at flag `sheriffHome`, start point `sheriffHome`)* (beat 10, second half). The alarms; the ute out of the motor pool (`world/Ute.js`) with Sheriff on the tray's gun; Sheriff hurt; the three-bay garage at the station, Sheriff living in it, a first list of upgrades, the turret placed.

**Notes from the items done** (what the next item needs to know):
- **Item 1:** the dozer is `game.dozer`, in the story now: `locked`, `saveState`/`loadState`; at the end it stands at home (`dozerHome`) and the holding goal is `zapperPrep` in `Objectives.js` (replace it). The fence's capacity is 1000 once the cell's fitted (`station.state.capacity`). The Mothman at the plane was `flyer.send({ script, story: true, unbeatable: true })` (`ai/Flyer.js`); the dozer's winch is `Dozer.updateWinch` / `winchTarget` (it hooks cars and the dead: the Mothman needs adding as a target). An encounter's lines chain with `"next"`. The "Continue story" points only set flags (they don't clear them): test each from a fresh page. Headless: `startFromLater(g, 'dozerHome')` after importing `/src/debug/storyStart.js`; kill zombies with `enemies.damage(z, 1e6, 'body', {}, z, z)`; hold X by calling the encounter's `updateInteraction(dt, { activeDevice: 'gamepad', isDown: (a) => a === 'interact' })`, with one call where nothing is held between holds.
- **Item 2:** ends with `mothmanZapped`, the fence at 0, the dozer at home, and the holding goal `caveGo` in `Objectives.js` (replace it; it wants `roadNorth`'s mouth as its place: `game.roadNorth.layout.mouth`). The Mothman for the cave: `flyer` again, or a grounded fight; `Flyer.tether` and `flyer.hit` show how a story owns its health. A prompt placed where the station already offers one (the fence box) never shows: the station's is `busy`. Give it its own spot.
- **Item 3:** ends with `blessingBuried` (security +20, comms everywhere, the Caller silent) and the holding goal `afterBigfoot` pointing at `g.quad` (replace it). The dozer is wherever Tom left it (usually at the cave's mouth); the quad is wherever he left it when he took the dozer (`quad.x`, `quad.z`, saved). Inside an interior, move Tom in a test by setting `player.position`, never `teleport` (that leaves the interior). An interior needs: `interiors.define`, a platform with `room` and `space`, `weapons.spaceRays.set(id, fn)`, `sfx.muffled = 1` on enter, a `config.maps.noneIn` entry, and its beetles stepped by the encounter (`beetles.update(dt, true)`). A prompt beside a parked vehicle: add the encounter's hud to `rideFree` in `Game`.
- **Item 4:** ends with `megaNightDone` and the holding goal `ufoGo` pointing at the `crashedUfo` clearing (replace it). The quad is gone (`quad.gone`) until item 5 calls `game.megaNight.returnQuad()` (sets `quadReturned`; item 5 should hand back the alien quad instead: `world/AlienQuad.js`). To stop a set piece ending the run: `station.overrunEnabled = false` for its length. Many zombies at once: `enemies.spawnPlanned({ type: 'single', count: 1 }, cx, cz, { ringMin, ringMax, mix: world.variantMixAt(x, z), mode: 'chase', faceX, faceZ })`; a mutant: `spawnZombie(x, z, { kind: 'mutant', mode: 'chase' })`. In a headless run with the dead about, step at `1/15` and expect about 250 ms a simulated second.
- **Item 5:** ends with `shipCoreFitted` (fence capacity 3000) and the holding goal `armoryGo` pointing at the `carArmory` clearing (replace it). Tom has the alien quad (`game.alienQuad`, not saved, not on the map). A new interior in a line: `sectionShape(sections)` gives everything the platform and the set need (`world/sectionShape.js`); `buildMothership` shows a baked mesh plus an unlit glow mesh built from `{ geo, color }` pieces. Greys that shoot: `greyStep` (pure) and one `AlienRenderer` with `init(scene, n)`; each needs `look.stage` and its own extra target. The Men in Black have a zombie look already (`variant: 'mib'`) and `render` figures for agents (the sawmill's dead agents; `idle: 'clasped'` in `FamilyRenderer`).
- **Item 6:** ends with `sheriffFreed` and the holding goal `uteGo` pointing at `armorySite.spots.ute` (replace it). Sheriff is `game.carArmory.sheriff` (an `AlienRenderer` look: move him by setting x, z, facing, state), stood at `spots.out`. The ute's bay is `spots.ute` (model x 13, z -13, under the canopy); the gate is `spots.gate`; the set's frame converts with `armorySite.toWorld(x, z)` and `carArmory.toModel(p)`. The ute is `game.ute` (experimental: `place`, `mount`, a tray gun on Y), not saved. `turretFound` is set; the station's turret code is `base/Turret.js`. The survivors stop once `sheriffFreed`.
- **Item 7:** ends with `sheriffHome`: the garage (`game.uteChase.garage`, `garageAt`, `bays`, `sheriffSpot`), the turret installed, three upgrade flags. The ute is saved (`save.ute`). Sheriff is one `AlienRenderer` look owned by the Car Armory and moved by whoever has him (`carArmory.sheriffAway`). A caption chained with `"next"` after a radio line is shown as radio: start it with its own `dialogue.play` instead. The next stretch (items 8-10: the killdozer, Ground Zero, the realm of stories, the hut) is not scheduled: it waits on the play-test and Aaron's design.

**After the play-test, not scheduled** (Aaron cut the queue at 7): 8. the killdozer and Ground Zero; 9. the realm of stories (DESIGN says it waits on his design); 10. the hut and the ending joined to the story. Also: a debug and design session with Aaron on each scaffolded encounter; the tablet; audio; achievements; art; balance.

**The wake-ups** (six one-shots into this session, set for 13:19 to 19:09 UTC on Nov 12, switched off once the queue was finished early; ids, in case one is still listed): item 2 `trig_01TQeubtSGxEwvHb6b2Yd9wY`, 3 `trig_01Nb2vcimKgjuzx1GBJDdGsy`, 4 `trig_017gHy5hdiLb2wb3uEsGPRir`, 5 `trig_016pK14rmwtjx95hRCfNdxV7`, 6 `trig_01JnEnBedDCa2XgxfJ3gbUpS`, 7 `trig_01GrwuQE9K6124tWQgsWNJQB`. The earlier three-hourly task (`trig_018ek1DQMXB7yS3QWqCA1qZF`) is switched off.

## After the queue: Session 34's old plan (Aaron's play-test, then the story)

*Superseded (kept for the record): the first third was rebuilt Nov 13-17 and the story stops at the end of Part One for now.*

**Where things stand:** everything to date is on `main` (and `ccr-6a92a61d-p69ruf`). 1272 tests pass and the build is clean. **Aaron is partway through the big play-test.** Two sittings so far (the opening to the place beyond; the place beyond to Junie home): twenty notes, all built (Sessions 32 and 33). The optional places and the mine are still to play.

**1. His notes first** (rule 10). Ask for the next sitting's notes if they aren't in the conversation. He narrates as he plays and changes his mind as he goes: take his last word, and ask where two notes pull apart. If he says "no need to code now", write the notes up as a work list in this file with questions, as Session 32's end did (commit 65bda76). He may also paste answers from the questions page (https://claude.ai/artifact/2DHTACWcCPjqXFAckJ5qB2, #436-645) as "#612: ..." lines: log each in OPEN_QUESTIONS. Fix the small things first. **Open from Session 33** (ask once, or take what his notes say):
- the lines cut from the wake-up scene: any he wants back (#670);
- the wisp of light on the grey's drop: too much of a game marker (#686);
- Junie too dark by day (#678); the fuel can sharing her seat (#681);
- his rewrites of the draft lines (#687, #689);
- the static by ear: can the calling path still be told in the place beyond (#676), and should the Caller's radio lines hiss too (#677).

**2. After his notes, the story's next stretch**, confirmed with him first: DESIGN.md "Build plan" M12, Bigfoot (beats 6-7), its first part: the family's plan and Earl's maps, and the military's dozer on the cordon strip. Where it plugs in:
- **The dozer exists as a spike** (`world/Dozer.js`, `world/dozerParts.js`; debug menu): it drives, shoves cars and trees, and has a winch. It needs its place in the story.
- **Its clearing is on the map:** `data/storySpine.json` `cordonDozer` (beat 7), a placeholder on the cordon strip (`world/cordon.js`).
- **The family's plan** is a scene at home once Junie's back (`junieHome`). Ellen's ask for the power cell (Session 33, `Stairs.updateCellAsk`, flag `cellAsked`) already plays there, 2.5 s after the homecoming: the plan should follow it, not talk over it.
- **Start points for testing:** `debug/storyStart.js` now has the grey down, the plane done, Junie found and Junie home (`startFromLater(game, point)`, `laterFlags`). Add the next one the same way.

**How to work** (as Sessions 26 to 33 did):
- Config and data first: an encounter's texts go in its own `data/<place>.json`, and new JSON entries go in each data file's own one-line style, so the diff stays small.
- Complete files and small modules.
- No lights added or removed while playing: glows and unlit parts instead.
- Dull colours (the glare rule).
- One draw call where you can.
- Tests for what you build.
- Saves go through story flags.
- Scenes staged as cutscenes, with each line timed to its reading length.
- A sound for every moment (`audio/Sfx.js`).
- Check every batch headless, look at the screenshots critically, then push it to `main`.
- Write it up at the end: STATUS, PLAYTEST from round 76, OPEN_QUESTIONS from #691, DESIGN as built, MORNING, and this file.

## Before that: Session 33 (Level & Encounter Designer + AI Programmer): Aaron's play-through notes, part 2

**Status:** all of it is on `main` and on `ccr-6a92a61d-p69ruf`, in three batch commits and the write-up. 1272 tests pass and the build is clean. Checked headless on seeds 1234 and 7; **none of it played on the tablet, and the new sounds not heard**. For Aaron: PLAYTEST round 75; OPEN_QUESTIONS #669-690; MORNING.md. His notes as he gave them, with his answers, are in this file's previous version (commit 5155fce). His four answers at the start: Save and quit stays at home; trim the wake-up scene; keep the standoff's zoom; keep the quick draw's half second.

**Done, by batch** (STATUS "Session 33" has the detail):
1. **The wake-up scene trimmed; no map in the place beyond or the mine; voices of radio static; the Caller quiet on the walk home.**
2. **Junie's shine, and Junie on the back of the quad.**
3. **The power cell's beat:** the grey's drop seen and said; Ellen's ask after the reunion; the fence-box goal; riding through the gate; the debug start points.

**Not done or not checked:**
- **The tablet**, and any of it played by hand.
- **The static by ear** (the headless browser has no sound): only that the right bursts are asked for.
- **Junie's seat overlaps the quad's fuel can** (#681).
- **The corpse moves on a load:** after Save and Continue the grey lies at the wing's `cover` spot, not where it fell (it always did; the drop goes with it).
- **From Session 32:** the smashed radio's leftover code and data; the ferns in the place beyond.

**To carry (Session 33):**
- **A place with no map:** add its interior id and words to `config.maps.noneIn`. `Game` sets `mapUi.dark` from it each frame; dark also stops the fog of war updating, which anything underground wants.
- **A voice that isn't notes:** `Sfx.staticCall(out, pitch, long)` plays `staticCallPlan`'s bursts. Any other "voice on a dead channel" should use it.
- **Silencing the Caller for a stretch of story:** add the case to `callerQuiet` (pure, tested); `Caller.quiet` gates the timer, `fromTrees` and `callFrom`, and ends a call under way.
- **A figure the torch blows out:** two fixes, both needed: a darker material colour (pass `{ ...cfg.family, albedo }` to its renderer), and a circle `{ x, z, r, base, top }` pushed into the torch's glare check in `Game` (`Stairs.glareCircle`).
- **A passenger on a vehicle:** make the figure the vehicle mesh's child (it pitches and rolls with it), `rotation.y = Math.PI` if the vehicle's front is -z, the `'sit'` pose, and pass `null` as the renderer's look-at (its head-turn works in world space). Keep it at least half a metre behind the rider's eye or the camera goes inside it when he looks round. Put it down beside the rider when he gets off (`stepOffSpot`), never across the vehicle from him.
- **An encounter trigger must be checked on the riding branch too:** `updateFollow` returned early while riding, so the homecoming never fired from the saddle.
- **Something on the ground that must be seen:** an unlit core, an additive shell (`fog: false`), and an additive open cone standing off it; flash it on a timer (`dropAt`). By day at 14 m the core and shell alone were a speck.
- **A line that follows another whoever says it:** chain it with `"next"` in `dialogue.json`; `Dialogue.show` plays the chain (`plane.drop.wyatt`).
- **A line a few seconds after a cutscene, once, surviving a save:** a flag, a countdown that only runs while playing and no cutscene is up, and wait for `subtitles.busy` to clear (`Stairs.updateCellAsk`).
- **Trimming a clip:** rebuild its tracks from the kept lines' reading lengths with a script and splice only that scene's text back into `cutscenes.json` (re-serialising the whole file rewrites 800 lines).
- **My headless harness** (the scratchpad, not kept): as Session 31's, on the dev server (`window.game`). New: import `/src/debug/storyStart.js` in the page and call `startFromLater(game, point)`; listen on `'dialogue:line'` to see chained lines (wrapping `deliver` only sees the first); a third-person shot by moving `player.camera` and calling `renderer.render` without stepping; `page.locator('.minimap canvas').screenshot()`. The subtitle box on screenshots doesn't advance when stepping by hand.

## Before that: Session 32 (Level & Encounter Designer + AI Programmer): Aaron's play-through notes, part 1

**Status:** all of it is on `main` and on `ccr-2ebd0b15-khy2cs`, in five batch commits and the write-up. 1241 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. For Aaron: PLAYTEST round 74; OPEN_QUESTIONS #646-668; MORNING.md. His notes as he gave them are in this file's previous version (commit 30b81cc).

**Done, by batch** (STATUS "Session 32" has the detail):
1. **Small fixes:** the first aid box's prompt, the crossing sign, traps and the quad, the stairs' facing.
2. **The crashed plane:** the arrival sweep and its radio lines, the longer standoff, the pistol, the Mothman who can't be driven off, the power cell a quiet drop.
3. **Junie taken** told where Tom wakes: the account, then the clip by itself, no trip home.
4. **The old church:** the door shut, the capsule beside it.
5. **The stairs:** eight moths keep them; old growth round the clearing and in the place beyond (`render/oldGrowth.js`).

**Not done or not checked:**
- **The tablet**, and any of it played by hand.
- **The smashed radio's code and data** (`radioSmashed`, `plane.radioSmashed`, the face-to-face account, the spare handset) are left in for old saves; nothing triggers them now. Delete them when it's safe to.
- **The ferns in the place beyond** barely show.

**To carry (Session 32):**
- **A prompt hidden where the player spawns:** hide it until he's stepped away once (`aidBoxOffered(hurt, beenAway)`), not by a condition that may never come true.
- **Anything that tests Tom's steps** (traps, lines) must ask whether he's riding (`player.riding`): on a vehicle he can't answer a prompt.
- **A prompt that must never be blocked** (the way out of a trap): call the interaction even when `canInteract` is false, and keep the vehicles from offering (`rideFree` in `Game`).
- **Text on a painted board:** `fitText(ctx, text, x, y, maxWidth, size, weight, family)` (`render/RoadNorthProps.js`).
- **A set that should face the way in:** `pathFrame(map, key)` (`world/clearingFrame.js`) gives the pathway's entrance and yaw. The unit tests' map isn't the game's: check the facing headless on a real seed.
- **A model's spots aren't where its comments suggest:** print them in the model's own frame from the running game before writing camera keys (the plane's bench is at z 7 to 9, not at the origin).
- **A first-person scene on something far off:** set `player.fovMultiplier` from the encounter while it plays (the standoff's `zoom`), and give the cutscene a live target (`cutscenes.liveTargets.set(name, () => ({ x, y, z }))`) if the thing moves.
- **A scene's clock in config, its length in the cutscene:** keep them equal and test it (`standoff.end` and `plane.standoff`'s duration).
- **A boss that can't be beaten here:** `flyer.send({ script, story: true, unbeatable: true })`: his health stops above the point he'd leave, and the script's last move repeats.
- **Something that plays by itself after lines finish:** `whenQuiet(fn)` then a short countdown (`JunieTaken.clipIn`).
- **Shutting a doorway in a baked set:** a wall across the gap in the colliders and a prompt at the door's spot; moving a thing means moving its `pushOnGround` frame (its spots go with it) and the graveyard's keep-clear box.
- **A fight that gates a prompt:** a flag for "dealt with", a `guarded` getter, send the swarm once per visit, and treat `moths.living === 0` after sending as done (`Stairs.updateMoths`).
- **Trees for more than one place:** `render/oldGrowth.js`: geometry with a `role` per vertex, `paint(geometry, palette)` for the place, drawn instanced. `ringStand` puts a ring of them round a clearing with the way in left open.
- **My headless harness:** as Session 31's. New: `game.plane` is the crashed plane's encounter, `game.church` the old church's, `game.stairs`, `game.stairsSite`, `game.crashSite`, `game.world.railway`. `skipToPhase('day')` in the harness still looks like dawn.

## Before that: Session 31 (Level & Encounter Designer + AI Programmer): the mineshaft, the bottom and the way out

**Status:** all of it is on `main` and on `ccr-2ebd0b15-khy2cs`, in four commits (one per batch, then the write-up). 1222 tests pass and the build is clean. Checked headless on three seeds; **none of it played on the tablet**. Aaron's answers at the start: no notes yet; the seam a glowing crack; the cocoon hung, split, 4 m; a 20 second fuse that kills; the ride up played, then a cutscene. For Aaron: PLAYTEST rounds 71-73; OPEN_QUESTIONS #605-645; MORNING.md.

**Done, by batch** (STATUS "Session 31" has the detail):
1. **The bottom** (`render/mineCavernModel.js`, `encounters/MineBottom.js`, `config.mineshaft.bottom`; `world/mineTrack.js` `roofAt`, `shutAt`): the bulkhead, the cavern, the seam, the cocoon, the charges, the foreman and his logbook, the dynamite, the drill's head, the cavern's roost.
2. **The way out** (`MineBottom` `push` to `finish`, `world/MineCart.js` `runUp`, `MineFight` `startEscape`, `config.mineshaft.escape`, the cutscene `mine.out`): the fuse, the cart back up, the fire, the miners on the rails, the closing cutscene, the mine sealed.
3. **The family's lines** (`dialogue.json` `mine.*`, `encounters/Mineshaft.js`), and no radio underground (`story/Comms.js` `deep`).

**Not done or not checked:**
- **The tablet**, for all of it (the tunnel is about 29,200 triangles in one draw call, fifteen small pieces, six balls of fire; then 22 moths and the dead).
- **Any of it played by hand:** the way out's numbers are guesses (#622, #628-630).
- **The surface doesn't change** once it's blown: only the lamps and the prompts (#637).
- **The count in the cart is small** (#624); **Tom isn't seen in the cutscene** (#635).
- **A miner's own art** and **the tunnel's dressing**: as Session 30 left them.
- **The killdozer** isn't built, so the drill's head is a card and a lore item.
- **The sounds** are placeholders (synthesised), like every sound in the game.

**To carry (Session 31):**
- **A wider, higher room at the end of a swept tunnel:** add a leg to the track, a `wide` entry and a `high` entry (`roofAt(track, s)`); `ringProfile` scales its wall points with the roof. Dress it from its own module with the tunnel's builder (`dressCavern(kit)`: `kit.pushAt(builder, s, lat, up, yaw, flat)` puts a frame on the track; `kit.builder(seed)` gives a builder for a piece that changes in play). Run `tests/mineTrack.test.js` after: the mine must stay under its clearing.
- **A door in a swept tunnel:** bake its frame; give the leaf shut and the leaf open their own meshes and show one; set `track.shutAt` so shots stop there (`shutBetween`); add a block across the room box until it's open.
- **One room box for a space of several widths:** make the box as wide as the widest part and narrow it with blocks (`sideBlocks(track, s0, s1, mid, hx)`). It only works where the track's straight and level.
- **A glow without a light:** an unlit mesh for the thing itself, plus a second unlit mesh of the same shape drawn several times wider at a few per cent opacity, added on (`seamHalo`). Layers that overlap fall away from the middle by themselves.
- **Firelight without a light:** an interior's light is read every frame (`Sky`), so hand `Interiors.define` a `light` object of your own and change its `ambientDay`, `ambientColor` and `fogColor` as the fire nears (`MineBottom.setGlow`).
- **A cutscene inside an interior** needs `"indoors": true` in its data, or its camera is lit as the world outside is (grey fog at 1,200 m down). Give it anchors of your own through `cutscenes.play(id, { anchors: { name: { x, z, yaw, dy } } })`: `dy` is the height above the map's ground there (very negative in a pocket). An anchor's "ahead" is (-sin yaw, -cos yaw), its x to the right of that.
- **Staging a cutscene from the encounter:** the cutscene's `emit` events reach the bus (`mine:out`), and the encounter runs its own clock while `playing` is false (`MineBottom.updateCine`, called from `MineRide.update`'s `cine` phase). Set the flags when it starts, and finish in `onDone`, so a skip or a quit mid-scene ends in the same place.
- **Leaving an interior partway through a frame** (a cutscene's end, a bus event) disposes the model: return from the rest of that frame's update (`if (!this.below || !this.model) return`). The tests caught this; the headless run didn't.
- **A vehicle run backward:** `MineCart.runUp(stop, speedOf)` sets `dir = -1`; `rollUp` is its own small loop. `mount(true)` faces Tom the other way. `due` and `rammed` in `MineFight` take the direction.
- **The moths told to leave without biting:** a habitat whose `hc` has `dartEvery` huge and `dartCount` 0, then re-roll each active moth's `slot` (`streamSlot`). Their stream follows `tomS(ride)`: the cart, or Tom's feet when he's off it.
- **The radio's reach has a fourth state:** `comms.state === 'deep'` while `game.mineRide.below`. Add to the `deep` function in `Game` for any other place far underground (the Bigfoot cave may want it). A line that must cut in over what's being said: `subtitles.clear(); dialogue.show(line, {}, true); dialogue.heard.add(line.id)`.
- **A line played once by an encounter:** `if (!dialogue.heard.has(id)) dialogue.play(id)`. A line the radio drops isn't marked heard, so it's tried again next time.
- **The run's end, not a respawn:** killing Tom (`combat.hurtPlayer(9999)`) ends the run with the end screen; nothing that isn't a flag comes back.
- **My headless harness** (the scratchpad, not kept): Session 30's, plus: stop the game's own loop with `cancelAnimationFrame(game.rafId); game.loop = () => {}` and step `game.update(1/30)`; step a cutscene to a time with `while (game.cutscenes.current?.t < t) game.update(1/30)`; close a card with `game.card.choose('read' | 'keep', game.input)` and a paper with `game.paper.close(game.input)`; call `saveAndQuit()` from a `setTimeout` so the page's reload doesn't kill the call that asked for it; wrap `game.dialogue.deliver` to list which lines played and which the radio dropped. Seed 7 has the mine north of the comms line; 1234 and 99 have it south.

## Before that: Session 30 (Level & Encounter Designer + AI Programmer): the mineshaft, the way down

**Status:** all of it is on `main` and on `ccr-0df28e11-vknf7t`, in four commits (one per batch, then the write-up). 1189 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. Aaron's answers at the start: no notes yet; two sessions, the way down first; an ordinary car battery; my other defaults. For Aaron: PLAYTEST rounds 67-70; OPEN_QUESTIONS #565-604; MORNING.md.

**Done, by batch** (STATUS "Session 30" has the detail):
1. **The surface** (`render/mineshaftModel.js`, `world/MineshaftSite.js`, `encounters/Mineshaft.js`, `data/mineshaft.json`, `config.mineshaft`): the set, the sweep, six searches, the battery at the control box.
2. **The cage, the mine and the turret cart** (`world/mineTrack.js`, `render/mineModel.js`, `world/MineCart.js`, `encounters/MineRide.js`), and enemies, strikes, loot and shots working inside an interior.
3. **The ride's fight** (`encounters/MineFight.js`, `config.mineshaft.fight`), a miner zombie look, and the moths' real behaviour (`ai/Moths.js`).

**Not done or not checked:**
- **The tablet**, for all of it (the tunnel is about 23,750 triangles in one draw call, six small pieces, the cart; then the dead, up to eight beetles and 32 moths).
- **A ride played by hand:** the headless runs fired straight down the rails or not at all. Every number in `config.mineshaft.fight` is a guess (#602).
- **The second half** (above).
- **The family's lines** for the mine (#572).
- **A miner's own art:** he wears the army zombie's shapes (#591).
- **The tunnel's dressing** between the stops (#579).
- **The sounds** are placeholders (synthesised), like every sound in the game.

**To carry (Session 30):**
- **A big space below ground is an interior** (`world/Interiors.js`): `define({ id, load, platform, spawn, exit, light, onEnter, onLeave })`, `enter(id)`, `leave()`. Its pocket is 1,200 m under the map. Every platform you give the player down there needs `room: id` and `space: id`, or `Interiors.update` takes him for gone and unloads it. `sfx.muffled` is set for a quiet room: set it back to 1 in `onEnter` if things happen in there.
- **A space built along a line** (`world/mineTrack.js`): legs in config, then `pointAt(track, s)`, `trackPoint(track, s, lat, up)`, `nearest`, `halfAt`. Sweep the walls along it as rings (`render/mineModel.js`), and cut room platforms from it for where the player walks (`MineRide.zone`: a box in the track's own frame, with blocks for what stands in it).
- **Enemies inside an interior:** `enemies.spaces.set(id, { floorAt(x, z, y), confine(pos, y, r) })`, then `spawnZombie(x, z, { space: id, y })`. They don't collide with the map's trees or stand on its ground. **They can't see or hear Tom** (he's unseen inside an interior, which is what keeps the forest's dead off him), so the encounter tells them: `enemies.brain.chase(z, x, z, seconds)` every half second for the near ones (`MineFight.updateMiners`). Remove one outright with `z.state = 'free'; z.tier = null`.
- **Shots inside an interior:** `combat.weapons.spaceRays.set(id, (origin, dir, max) => distance)`. Without it, a shot fired below the map's ground stops at once.
- **Beetles inside an interior:** `beetles.spawn(x, z, facing, { space, y, floorAt, confine, speedScale })`. A second `Beetles` (its own renderer and pool of eight) is the mine's.
- **Moths:** `moths.setHabitat({ hc, slot(m, t, out), clamp(m), floorAt(m), speed(), dartSpeed(), away(m, out) })`, then `roost(points, group)`, `wake(group, scatter)`, `dismiss()`. `'moths:roostHit' { group }` says a roost was shot into. One pool of 32 for the whole game: `clear()` and `setHabitat(null)` when you're done.
- **A ride that drives itself** (`world/MineCart.js`): `player.riding = this`, with `drive(dt, input, player)`, `placeCamera(player)`, `eject()`, `strikeScale()` and a `hud`. Game passes locked input to the weapons while he rides, and encounters get `canInteract` false, so pass your own (`Mineshaft.update` does: `canInteract || player.riding === ride.cart`). Add the vehicle's turn to `player.yaw` each frame or his aim stays pointing at the world.
- **The torch a hand's breadth from a model blows it out white:** give that model a dark material colour (`buildCart`: 0x8a8a8a on the body, 0x5a5a5a on the gun) and keep the eye well back (0.8 m) and up (0.5 m) from it.
- **A wall that has to be seen moving in the dark** (the shaft's sleeve): an unlit material with the baked dull colours. Scroll it slower than the real speed, or it strobes at 30 frames a second.
- **A clearing's radius** in `data/encounters.json` moves other things on some seeds: 24 broke the railway cutting's store on one; 22 didn't. Run the whole suite after changing one.
- **My headless harness** (the scratchpad, not kept): Session 29's, plus `g.mineRide.jump('landing' | 'points' | 'fall' | 'bottom')`, `board()`, `release()`, `clear(id)`; the fight's state from `g.mineFight.overlayLine()` and `g.moths.overlayLine()`; counting `'weapon:hit'`, `'moths:nipped'` and `'mine:rammed'` on `g.bus` over a whole ride. Continue after Save and quit puts Tom at home in this harness whatever was saved: check the saved spot with `g.collectSaveOutside().player` instead.

## Before that: Session 29 (Level & Encounter Designer + AI Programmer): the moonshiners' holler

**Status:** all of it is on `main` and on `ccr-1c14ff0f-m44tn6`, in four commits (one per batch, then the write-up). 1129 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. Aaron's answers at the start: no notes yet; the holler; go with my defaults (the auto shotgun: yes). For Aaron: PLAYTEST rounds 64-66; OPEN_QUESTIONS #538-564; MORNING.md.

**Done, by batch** (STATUS "Session 29" has the detail):
1. **The ground and the set** (`world/hollerGround.js`, `render/hollerModel.js`, `world/HollerSite.js`, `config.map.holler`, `config.holler`).
2. **The traps and the wire cutters** (`combat/hollerTraps.js`, `config.holler.traps`, `trapRules`).
3. **The beat** (`encounters/Holler.js`, `data/holler.json`), with a moonshiner zombie look.

**Not done or not checked:**
- **The tablet**, for all of it (about 22,000 triangles in eight draw calls, then seven dead).
- **A real fight played by hand:** the family were killed by debug. The still's clock (160 s) and the family's size are guesses (#554-557).
- **The tool belt has no display,** so the wire cutters are a flag and a line (#551).
- **A snared zombie is held standing,** not hoisted; **a blown still has no wreck model.**
- **The killdozer** isn't built, so the worm is a card and a lore item.
- **The sounds** are placeholders (synthesised), like every sound in the game.

**To carry (Session 29):**
- **A clearing changed into a hollow** (`world/hollerGround.js`): lift from the floor's edge outward (`offFloor`: the distance off a winding floor and past a headwall), noses before the mouth, gullies for the other pathways. Every pathway meets at the clearing's middle, so keep the narrow part away from it, or accept gaps there.
- **Forest back on lifted ground:** `GroundField.closeHoller()` multiplies the open and dirt masks down where the ground's lifted (after the clearings and paths are rasterised). The forest's trees and undergrowth then grow there by themselves, matching the woods round them; no set trunks needed.
- **Grime blacks out anything flat on the ground** (Session 28's lesson again): bake those pieces through a second `SetBuilder` with no `baseAt` and `mergeGeometries` the two baked geometries, so it stays one draw call.
- **Looks that swap in play** (a trap armed or sprung): bake each look as its own run of one mesh and zero out the runs not shown (`hollerModel.js` `setTrap`, as the sawmill's risers).
- **A trap the dead walk into:** keep each zombie's last position (`HollerTraps.deadLast`) and test its step against the trap. Hold one where it stands with `z.slowTimer = s; z.slow = 0` (EnemyManager already multiplies its moveScale by `slow`).
- **Lines that a jump clears:** `player.onGround` false while airborne; test the step segment against the line (`segmentsCross`).
- **Authored zombies that wait:** `spawnZombie(x, z, { mode: 'linger', linger: { x, z, r }, authored })`; `enemies.alert(x, z, r)` sets them chasing. **Spawn an encounter's group once per reset** (a flag in memory): checking "is the list empty?" respawns them the moment the last one dies (the headless run caught this).
- **A blast of your own size:** `explosives.blast(x, y, z, { radius, damage, playerDamage, edge, knockback, shake, alert })`.
- **A paper drawing from config:** `ui/paperDrawings.js` can import config, so a map drawn from the real layout always matches the set (`trapMap`).
- **My headless harness** (the scratchpad, not kept): Session 28's, plus `g.cutscenes.current.t` for the sweep's clock, `g.combat.godMode = true` before standing among the dead for long X holds (the family killed Tom mid-hold and the beat stopped updating), and `page.screenshot({ timeout: 180000 })` (SwiftShader frames with many dead can take a minute and a half).

## Before that: Session 28 (Level & Encounter Designer + AI Programmer): the sawmill, the chainsaw, the workbench

**Status:** all of it is on `main` and on `ccr-bb490e1e-s6lk6t`, in five commits (one per batch, then the write-up). 1083 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. Aaron's answers at the start: no notes yet; go with my three defaults (what happened at the mill; loggers get up first, then the agents; Tom carries all three melee weapons). For Aaron: PLAYTEST rounds 60-63; OPEN_QUESTIONS #510-537; MORNING.md.

**Done, by batch** (STATUS "Session 28" has the detail):
1. **The set** (`render/sawmillModel.js`, `world/SawmillSite.js`, `config.sawmill`).
2. **The chainsaw** (`combat/Chainsaw.js`, `combat/chainsawState.js`, `config.chainsaw`).
3. **The workbench** (`config.station.workbench`, `base/Station.js` `benchOffer`).
4. **The beat** (`encounters/Sawmill.js`, `data/sawmill.json`), with a logger zombie look.

**Not done or not checked:**
- **The tablet**, for all of it. The set is about 25,000 triangles in six draw calls; then sixteen dead.
- **A real fight played by hand:** the headless runs killed the waves by debug. The wave sizes and timings are guesses (#529), and so are the chainsaw's numbers (#517-522).
- **The killdozer** isn't built, so the head saw is a card and a lore item, as the cowcatcher and Milo's horn are.
- **The workbench** only sharpens the chainsaw (DESIGN's idea of Sheriff's upgrades there is open).
- **The sounds** are placeholders (synthesised), like every sound in the game.

**To carry (Session 28):**
- **Dead bodies that get up:** build each with its own `SetBuilder`, bake them one after another into one mesh and remember each one's run of vertices (`risers[i].start`, `count`). Folding a body away is setting that run of positions to zero (`hideRiser`); a copy of the laid-out positions puts them back (`showRisers`). The encounter spawns a zombie with `rise: true` at the body's spot.
- **Grime blacks out anything lying on the ground:** `bakeParts`'s `baseAt` darkens everything within `grimeHeight` of the ground. The sawmill's is 0.16 for that reason; the risers bake with no `baseAt`.
- **Model +x is the walker's left** in a set placed with `CrashSite.toWorld` and a path frame's yaw. A cutscene anchor's x is the walker's right, so a sweep's camera x is the model's x negated (`sweep.sawmill`).
- **A weapon with its own trigger:** give it a kind `Weapons.updateFiring` skips (`thrown`, `saw`) and run it from its own system after `combat.update` (the order matters: `Weapons` resets `player.moveMultiplier` each frame, so a system that slows Tom takes the `Math.min` afterwards).
- **A second held engine note:** `Sfx.engine(on, speed, throttle, voice, boost, channel)` keeps its nodes under `channel`; `Sfx.saw(on, rev, load)` is the chainsaw's. A voice's `boost` can be negative (it bogs down in a cut) with `boostOpen` for the filter.
- **A zombie look without new art:** `config.zombies.texture.looks.<name>` with `as: '<variant>'` borrows that variant's sprite blocks; `hairs` limits the hairstyles; its own `shirt` / `trousers` palettes are added to the palette table. It needs a `variants.<name>` (health) and a table in `data/loot.json` (a test checks).
- **A station fixture you can use:** add it to `stationLayout`'s `furniture` (it gets a collider), draw it in `render/stationInterior.js`, and offer it in `Station.pickInteraction`. An offer with `stroke: seconds` plays `fileStroke` on that beat while X is held.
- **A caption that isn't the family or the Caller:** a `dialogue.json` line with `channel: "caption"` and a speaker in `config`'s speakers (`dispatch`), played with `dialogue.play(id)`.
- **A HUD state set after the line that reads it throws** (the headless run caught `sawText`): the unit tests don't draw the HUD, so run a headless pass after touching `ui/Hud.js`.
- **My headless harness** (the scratchpad, not kept): Playwright from the global install; `document.removeEventListener('pointerlockchange', game.onPointerLockChange)`; `startScreen.activate('skip')`; cancel the loop and step `game.update(1/30)`; draw with `game.renderer.render(dt)`; hold an action by wrapping `input.isDown` (`held.add('attack')`); look from a model point to a model point with `player.teleport` and `player.yaw = atan2(-dx, -dz)`; kill a wave with `enemies.damage(z, 9999, ...)`; Save and Continue as `saveAndQuit()`, wait for the reload, `startScreen.activate('continue')`.

## Before that: Session 27 (Level & Encounter Designer + AI Programmer): the railway cutting, the spike maul, dynamite

**Status:** all of it is on `main` and on `ccr-32834d0b-9inowu`, in six commits (one per batch, the family's lines, then the write-up). 1031 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. Aaron's answers at the start: skip his notes until the big play-test, the defaults, dynamite blows up in your hand, scarce, the sawmill next, and "detailed work rather than finish early; fun comes first". For Aaron: PLAYTEST rounds 57-59; OPEN_QUESTIONS #488-509; MORNING.md.

**Done, by batch** (STATUS "Session 27" has the detail):
1. **The cutting and the train:** the banks in the ground (`world/railCutting.js`); the set (`render/railwayCuttingModel.js`, `world/RailwayCuttingSite.js`).
2. **The spike maul** (`config.weapons.spikeMaul`, the cleave, `smashPose`).
3. **Dynamite** (`combat/Dynamite.js`, `combat/dynamiteFlight.js`).
4. **The beat** (`encounters/RailwayCutting.js`, `data/railwayCutting.json`), then the family's lines on the hand-ins.

**Not done or not checked:**
- **The tablet**, for all of it. The set is 23-34k triangles, depending on the seed's banks, in one draw call plus about ten small ones; then 17 dead and the dynamite's fireballs.
- **A real fight played by hand:** the headless runs killed the waves by debug. The wave sizes and timings are guesses (#506).
- **The killdozer** isn't built, so the cowcatcher is a card and a lore item, as Milo's horn is.
- **Dynamite elsewhere:** only the powder store gives it so far (the mineshaft is meant to as well).
- **The sounds** are placeholders (synthesised), like every sound in the game.

**To carry (Session 27):**
- **Changing a clearing's ground:** a pure module that gives a lift at (x, z), added in `GroundField.heightFormula` after the railway's grade (`world/railCutting.js` `liftAt`; `GroundField.cutting` holds its frame). Everything that asks for the ground's height follows it. The ground's grid is 4 m, so shapes need to be 8 m or more across; dress the faces with set pieces laid on the real slope.
- **Rooms in the world** (not interiors): `player.setPlatform({ room, aboard: true, x, z, y, hx, hz, rx, rz, fx, fz, roofY, blocks }, x, z)` keeps Tom inside a box with blocks (the coaches). `setPlatform(null, x, z)` puts him back on the ground. `RailwayCutting.board` and `leave` show how.
- **A heavy melee weapon:** `swing: 'smash'` in its config uses the view model's `smashPose` instead of the slash. `cleave`, `cleaveKeep`, `slowSeconds`, `shake` and `thudShake` are all config. `weapon:swing` and `weapon:hit` now carry `id` (the director's noise and the sounds use it).
- **A thrown weapon:** `kind: 'thrown'`. `Weapons` doesn't fire it; its own system reads RT (`combat/Dynamite.js`). `Weapons.setSlot(id, present)` keeps it in hand while there's something to throw.
- **Something that goes up when it's knocked:** `game.dynamite.addHazard({ x, y, z, r, h, blast, onBlow })`. It's a target for shots and swings, and nearby blasts chain into it. `removeHazard(h)`.
- **Extra targets** (`weapons.extraTargets`) take melee swings too, and the maul's cleave can catch them.
- **The view model's muzzle flash** now needs a `muzzle` on the model (a weapon without one never flashes).
- **My headless harness** (the scratchpad, not kept) is Sessions 25-26's: Playwright from the global install, presses through a wrapped `input.readKeyboardMouse`, `game.update` stepped by hand, then `game.renderer.render(dt)`. New in this session: close the night forecast with `nightWatch.forecastDue = false; nightWatch.closeForecast()` after `skipToPhase`; the torch with `flashlight.setOn(true)`; and Save and Continue as `saveAndQuit()`, wait for the reload, then `startScreen.activate('continue')`. Mind the cutting's boulders when lining up a test shot.

## Before that: after Session 26 (Aaron's asks)

1. **Start from a story point** (debug menu, first section; `debug/storyStart.js`): the outpost cleared (the compound to explore, or explored). It builds on Skip intro, sets the flags and loads each opening encounter's end state through its own `loadState`. Add later start points the same way (the plane's end, Junie home) when they'd help testing.
2. **Milo redone** (`render/miloModel.js`): the clown a baggy, ruffled, wild-green-haired creepy clown with glowing eyes and too-long fingers, 1.45 m (a foot shorter: funnier); the man in loose clothes with a belt that fits, **1.75 m** (Aaron: it'll be funnier, trust him). The figure kit's masses take a `lo` flag (coarse spheres, for many small pieces). OPEN_QUESTIONS #476-479.
3. **Milo's barn** (`render/miloBarnModel.js`, `world/MiloBarnSite.js`, `encounters/MiloBarn.js`, `config.milosBarn`; PLAYTEST round 56; OPEN_QUESTIONS #480-487): the siege, the car gates, the act, thrown out for shooting him, the morning after, the donkey's stare. Notes for whoever touches it:
   - The barn's model space has **+x on the walker's left** (three.js turns +z ahead with +x left); its config is in the frame (x right), negated in the model; `MiloBarnSite.modelToWorld()` and `site.at(x, z)` (frame) convert.
   - The swinging cars keep their collider keyed in the grid at the hinge with a reach covering the swing (`SpatialGrid` never moves an entry): copy that for anything else that moves.
   - The encounter's timers run on game time (`later()`), not `setTimeout`.
   - Not checked: the tablet; a long stay at the barn at night by torch.

## Before that: Session 26 (on its own, Aaron at work): Junie taken, the Caller, the old church, the stairs, Junie home

**Status:** all of it is on `main` and on `ccr-0f2c285b-r1djeq`, in six commits (one per batch, then the write-up). 976 tests pass and the build is clean. Checked headless; **none of it played on the tablet**. For Aaron: PLAYTEST rounds 51-55; my calls: OPEN_QUESTIONS #449-475; MORNING.md.

**Done, by batch** (STATUS "Session 26" has the detail):
1. **Junie is taken** (`encounters/JunieTaken.js`): both plane endings end at dawn (driven off, the radio's smashed mid-line: `plane.radioSmashed`); Junie gone from home, her rabbit on the bunk; the family's account (radio, or face to face at home and the spare handset); the south path camera's clip (`clip.junieTaken`); Find Junie. Head south.
2. **The Caller and comms in the south** (`story/Comms.js`, `story/Caller.js`, `ui/RadioStatus.js`, `render/wrongFog.js`): the comms line with hysteresis, Ellen's warning, NO SIGNAL; 25 draft lines in the family's voices over the radio and from the trees (positional, with which way); the tell; the fog that moves wrong.
3. **The old church and the time capsule** (`render/oldChurchModel.js`, `world/OldChurchSite.js`, `encounters/OldChurch.js`): the set; the sweep; the Caller inside the church and the cracked bell; the plaque, the stones, the dig, the copper box, the 1903 account with Amos Pruitt's drawing (`ui/paperDrawings.js`); the stairs on the map.
4. **The stairs, the place beyond, Junie home** (`render/stairsModel.js`, `world/StairsSite.js`, `encounters/Stairs.js`, `encounters/PlaceBeyond.js` promoted): the first sight, the climb, the place beyond's look and Junie's voice, the find, Junie following, the homecoming.
5. **Checked headless:** each batch on seeds 1234 and 7; the whole stretch on both seeds with Save and Continue after every beat; no page errors.

**Not done or not checked:**
- **The tablet**, for all of it (the church is about 15,000 triangles; the place beyond's look is the spike's draw calls, recoloured).
- **The fog that moves wrong by torch at night** (checked by day, and by the numbers).
- **The sounds** are placeholders (synthesised), like every sound in the game.
- **The Blessing** (`blessingBuried`) ends the Caller's hold on the south: nothing sets it yet (M12, the Bigfoot cave).

**To carry (Session 26):**
- **The radio's reach is `game.comms`** (`ok`, `dead`, `south`). A family line over the radio is dropped when it can't reach (`Dialogue.deliver`, `Comms.blocks`). A line with `caller: true` always comes through and shows the tell; give the Caller's lines `callerPool` (`radio`, `trees`, `beyond`, `beyondLoop`) to put them in its pools.
- **Someone not at home:** `Station.setPresent(i, present)` (figure and collider) and `Dialogue.absent(speaker)` (their face and radio lines; captions on clips still show).
- **A call from a place:** `game.caller.callFrom({ x, z }, lineId, 'From inside the church')` (the voice, the line with its direction, the fog).
- **The fog that moves wrong:** set `atmosphere.wrongFog` to `{ id, x, z, tx, tz, inhale, exhale, radius, speed, amount, reverse, gather, spread, bank }` (or null); `Caller.fogAt(t, cfg)` gives the timing.
- **A paper can have a drawing:** a page's `"drawing": "<id>"` (`ui/paperDrawings.js`, inline SVG). New paper kinds: `plaque`, `rubbing`, `letter1903`.
- **A set:** `render/setBuilder.js`'s `SetBuilder` (the crash site's Builder, shared). A world site module places it in its clearing (`world/OldChurchSite.js` is the shortest example) and adds its key to `config.landmarks.built`.
- **A secret clearing's name:** `hiddenAs` and `revealedBy` (a flag) in `encounters.json`; lift its fog with `mapUi.fog.reveal(x, z, r)`.
- **The place beyond in the story:** `placeBeyond.enter({ story: true })`, `leave()`; it emits `beyond:found` { x, z, yaw, dy } (dy puts a cutscene anchor on the pocket's floor, which is far below the ground).
- **A follower:** `encounters/Stairs.js` `followStep` and a one-person `FamilyRenderer` (Junie walking home).
- **Cutscene timing:** time a scene's lines to their reading length (letters at 45 a second, plus 1.4 s, plus 0.28 s a word, plus the 0.25 s gap), or the captions lag behind the action. Session 26 placed each line after the last one's length and hung the moves off them.
- **Start from a story point** (debug menu, first section; `debug/storyStart.js`, Aaron's ask after Session 26): "Outpost cleared" (the compound to explore, or explored). It builds on Skip intro, sets the flags (`OUTPOST_CLEARED_FLAGS`) and loads each opening encounter's end state through its own `loadState`. When a later beat is done, add the next start point the same way (the flags, the encounters' states, what Tom carries, where he stands).
- **My headless harness** (the scratchpad, not kept): Session 25's (draw with `game.renderer.render(dt)`, presses by wrapping `input.readKeyboardMouse`), plus Playwright loaded from the global install (`createRequire('/opt/node22/lib/node_modules/')`), `saveContinue()` (save and quit, wait for the reload, re-wrap, Continue), and waiting on cutscenes long enough (a 54 s clip outlasts a 40 s wait).

## Before that: Session 25, Aaron's play-through list, the giant moths, the crashed plane

**Status:** all of it is on `main` and on `ccr-c4151e90-199ypg`, in eight commits (one per batch). 936 tests pass and the build is clean. I checked it headless, but **none of it has been played on the tablet**. For Aaron: PLAYTEST rounds 42-49; my calls: OPEN_QUESTIONS #412-445; MORNING.md. Aaron's notes as he gave them are in this file's previous version (commit 7f5de33).

**Done, by batch:**
1. **Quick fixes:** no aid box prompt at full health; A / Enter closes the night forecast (`NightWatch.handleDismiss`, before the player reads the press); the mutant wakes at 2 m; cutscenes: no noise carries and distant chasers forget Tom (`EnemyManager.quiet`, `forgetPlayer`); Tom's head stays under a room's roof (`Player.updateVertical`); the donkey's and the pony's ears attached.
2. **Cameras, sound, dressing:**
   - the tower's UFO (`day1.tower`);
   - the gas station's west sweep;
   - `witchRush`;
   - Earl's tape in the VCR;
   - the pole sign moved off the power line;
   - Earl's signs: `fitText` and duller paints;
   - **nothing on the roads**: `placeVehicles` refuses the asphalt; the wrecks are on the shoulder; C-7 moved; `tests/vehiclesOffRoad.test.js`.
3. **Vehicles:**
   - the ute's gun dips to -0.8 over the sides (`pitchFloor`); no hands on its wheel;
   - duller, wider lamps (numbers only);
   - **the dozer breaks loose rocks** (`Terrain.breakRock`; `LandClearing.rocksNear` / `breakRock`, saved as `clearing.rocks`);
   - a winched car stops short of the dozer (`Dozer.carClear`).
4. **Every gun carried:**
   - `Weapons.take` always carries; `rack` and `belt` are kept empty, and old saves hand their guns back.
   - The gun-choice panel is deleted.
   - **The weapon cross** (`ui/WeaponCross.js`, `config.weapons.cross`). Round 2, after Aaron played it: RB / LB / the wheel rotate through the kinds (`Weapons.rotate`, `config.weapons.rotation`), each kind bringing out its last pick. The camp now sits round its heat shield, and the debug menu has an Enemies section with tabs (PLAYTEST round 50).
   - The rack is decoration (`weapons.found`).
5. **Models:** Milo redone to `docs/reference/milo-lone-clown.jpg` (`WRIST`, `dotAt`, the smock, the wig dome, the collar, the shoes; 1.75 m); trousers for the belted grey (`KIT_STAGES.trousers`).
6. **The survival camp:** the `leanto` kind in `CampsiteProps`, `props.reflector`, `props.tripod`; colliders for both; "shelters" in the lines.
7. **Giant moths, a debug spike** (`ai/Moths.js`, `config.spikes.moths`): the cloud, darts, nips; extra targets; death and corpses; leaving.
8. **The crashed plane** (`encounters/CrashedPlane.js`, `config.crashedPlane.encounter`):
   - the standoff (`plane.standoff`, the world running), the quick draw, the hop into cover and the shootout;
   - the drops and the pilot's log (`papers.json` `pilotLog`), the cell fitted at the fence box (`Station.fitPlaneCell`);
   - the signal flare (`plane.flare`) and the Mothman (`Flyer.send({ script, story })`);
   - the 10% floor, then `plane.blackout` and the wake at dawn, or he's driven off.
   - Flags `planeStandoff` to `planeDone`, and `mothmanMet`. Objectives cover it.
9. **Checked headless:**
   - the plane end to end on seeds 1234, 7 and 4242 (quick draw and shootout);
   - Save and Continue at each step of it;
   - an opening smoke run on seeds 1234 and 7 (new game, tower, every place's arrival, a night): no page errors.

**Not done or not checked:**
- **The tablet**, for all of it: frame rate with a moth swarm, at the plane, and the weapon cross by touch.
- **A full opening play-through** like Session 23's: this session's was a smoke run (arrivals by teleport).
- **The grey's model** holds a shotgun but drops the pilot's pistol (#438).
- **Pistol sounds:** there's no own sound for the pistol in Tom's hands (it uses the existing gun sounds).

**To carry (Session 25):**
- **The debug menu has tabs** (`menu.tab(DEBUG.enemies, ENEMY_TABS.x)`). Every spawn-anywhere enemy tool goes in the Enemies section's tab for it.
- **A new encounter** on a spine place: copy `CrashedPlane`'s shape. That means `init(ctx)` with a `hud`; `update(dt, controls, playing, canInteract)`; flags for every beat; `reset()` from the flags, called in `init`, on `player:respawned` and after `Game.applySave` (Game calls `plane.reset()` there).
- **Named cutscene anchors** an encounter sets: `cutscenes.namedAnchors.set(name, () => ({ x, z, yaw, dy }))`. A first-person cutscene with `"world": "run"` lets the encounter's own actors move while it plays.
- **Skipping the clock** (`Game.skipToPhase`) runs every phase event on the way, so close the forecast after it (see `skipToDawn`).
- **The weapon cross holds the world** like the pause menu. Anything new that pauses should check `weaponCross.isOpen` where it checks `pauseMenu.isOpen`.
- **A gun found** goes straight to Tom (`combat.giveWeapon`); there's no choice panel any more.
- **My headless harness** is in the scratchpad (not kept). It's Session 23's approach with two changes: draw with `game.renderer.render(dt)`, not `game.loop()` (which restarts the requestAnimationFrame loop); and inject presses by wrapping `input.readKeyboardMouse`. Close cards with `card.choose('keep')` and papers with `paper.close()`.

## Before that: Session 24, Graphics Engineer / Technical Artist: models for the next stretch

**Status: everything is on `main` (live)** and on `ccr-970e6328-5u9z1d`. 912 tests pass (was 858); the build is clean. **Everything on the session's list is built.** All of it was checked headless (the model viewer under the torch, the crash site by day on two seeds); none of it on the tablet by me.

**Aaron at the start:** round 36 and his glare list not yet (still owed). The order: the Mothman, then the plane's set, giant moths, Bigfoot and the cocoon, Milo and his animals. The Mothman: "go with your gut", pushed to `main` for him to play from the debug menu (**PLAYTEST round 37**; OPEN_QUESTIONS #393-397).

**Done so far: the Mothman's model** (`render/mothmanModel.js`, `render/MothmanRenderer.js`, `config.mothman`; STATUS "Session 24"). One skinned mesh, one draw call, about 19,000 triangles, no lights; twelve poses; in the model viewer; the flyer spike (`ai/Flyer.js`) wears him.

**Done: the crashed plane's set** (`render/crashedPlaneModel.js`, `world/CrashSite.js`, `config.crashedPlane`; **PLAYTEST round 38**; OPEN_QUESTIONS #398-402). One baked mesh, one draw call, about 19,000 triangles; in its clearing on every seed, solid; its signpost gone. Not checked by torch at night in the world, nor on the tablet.

**Done: giant moths** (Aaron: dog sized, a swarm; `render/mothModel.js`, `render/MothRenderer.js`, `config.moths.giant`; **PLAYTEST round 39**; #403-404). One instanced mesh: a swarm is one draw call. Model only.

**Aaron (Nov 10, mid-session):** he played what was pushed (the Mothman, the crash site): **zero issues, no real feedback**; keep pushing on; a big play-test with notes comes before bed.

**Done: Bigfoot and his cocoon** (`render/bigfootModel.js` on `render/PosedFigure.js`, `config.bigfoot`; **PLAYTEST round 40**; #405-407). Model only.

**Done: Milo and his animals** (`render/miloModel.js`, `render/barnAnimals.js`, `config.milo`, `config.barnAnimals`; **PLAYTEST round 41**; #408-411). The clown and the man; the donkey (the stare), the pony, the turkey, the python. Models only. **Aaron attached The Lone Clown afterwards and the models were corrected to it** (OPEN_QUESTIONS "Corrected from the story"): the polka-dot suit, no nose, no ruff, three knives; the man dark-haired and broad; the donkey grey (and a she), the pony burnt caramel. **For Session 28 (the barn), from the story:** the heat lamp's amber light, the python in a glass tank on a wooden table, coiled round a branch; clean straw, full troughs, hay feeders; the wall of knife holes in the outline of a person; twelve paces; the knives land right shoulder, left shoulder, then over the head, each humming a note; a wooden chest of blankets by the door; his white van with a small wooden crucifix on the mirror; his clown voice is high, musical and bouncing, his own voice warm; a wet, rounded, bouncing chuckle. **Aaron also settled #404: a swarm of moths is 16 to 32.**

### Unfinished

- **Aaron's play-test notes:** rounds 36-38 came back clean; **rounds 39-41** (giant moths, Bigfoot, Milo and the animals) and **his glare list** are still to come (a big play-test with notes, he said, before bed). Ask first; fix the small ones.
- **Not checked by me:** the crash site by torch at night in the world; any of it on the tablet (frame rate).
- **Models only:** the moths have no behaviour designed (#404: how many is a swarm); Bigfoot's cave is M12; Milo's barn is Session 28.
- **From before:** the cave doesn't load yet (M12); the south's biome (below); the trail behind the gas station's draw calls (#302); the common pickups' first-time introductions (#348); the card's turning item is a CSS placeholder (#346).

**For Session 25 (the crashed plane's encounter):**
- `game.crashSite.spots` (world space): `work` (where the grey stands, in front of the wing, facing it), `cover` (behind the wing), `bench` (the wing's top, with the gun laid out), `cockpit`, `kit` (the flare pistol: the signal flare), `log` (the knee-board: the pilot's log). `game.crashSite.place` is `{ x, z, yaw }`; `toWorld(place, x, z)` turns model coordinates into the world's.
- The model's origin is the clearing's middle, in the gouge behind the wreck; the plane heads model +z. Tom comes up the gouge from -z.
- The set has no state and saves nothing. Pickups (the pistol, the shells, the med kit, the power cell) and the grey are the encounter's.

**To carry:**
- **Wings and other membranes** are the figure kit's `sheets` (`render/figureKit.js`): your own grid geometry with uv, painted through `paint(key, p, out, colours, uv)`, skinned from `bone` to `other` between `from` and `to`. The giant moths can reuse `forewingPoint` / `hindwingPoint`'s approach.
- **The Mothman's renderer** takes `{ active, x, y, z, facing, state, timer, flap, pitch, roll, look, flash }`. Standing states are placed by his feet; the `FLYING` ones by his middle (`config.mothman.middle` x his height). `look` turns his head (radians from straight ahead). A wing bone turned about y closes the wings (in flight: beats them); about z sweeps them down his body.
- **Unfogged glow in one draw call:** his shader keeps the colour from before `fog_fragment` and mixes it back by `aGlow` (no second mesh for the eyes).
- **The torch is strong up close:** his colours pass the glare test (luma under 0.45) and are still multiplied by `albedo` 0.3; at 0.8 he came out pale lavender at 4 m.
- **A new character is a spec and a pose function:** `new PosedFigure({ spec, pose, albedo, poseRate })`, then `update(m, dt)`; the pose function gets `h.set / add / rise / tip` and reads `m.state`, `m.timer`, `m.walked`, `m.look`. Use it rather than writing another renderer (the older ones, the Mothman's included, each carry their own copy of this).
- **A swarm in one draw call:** `MothRenderer` is an `InstancedMesh` whose vertex shader turns the wing vertices (`aWing`: -1, 0, 1) about the hinge by each instance's `aBeat` (lift, fold, glow). A wing sheet whose u and v run the other way round (the hindwing's fan) needs its winding flipped, or it shows its dark side (a test checks every wing face).
- **A set as one mesh with a matrix stack:** `crashedPlaneModel.js`'s `Builder` (`push` / `pushOnGround` / `pop`, `put`, `box`, `spot`, `wall`, `post`) builds tilted sub-assemblies (a rolled hull with its wing) in their own frames, on the real ground, and collects colliders and spots through the same frames. Reuse it for the next sets.
- **A place's sign goes when its set is built:** add its key to `config.landmarks.built` (cluster and spine places).
- **Midday for screenshots:** `game.skipToPhase('day')` is dawn light; then set `game.clock.phaseElapsed = game.clock.currentPhase.seconds * 0.5` and pause the clock.
- **My headless viewer harness:** open the viewer (`game.viewer.open(index)`), set `viewer.lightIndex` and `applyLight()`, hide `viewer.el`, `setPose(i)`, set `viewer.orbit.yaw / distance / height`, step `game.update(1/30)` about 40 times (the poses blend), then one `game.loop()` to draw.

## Before that: Session 23, QA & Balance: the opening with the new systems (M10 closed)

**Status: everything is on `main` (live)** and on `ccr-0414acc9-p7wutx`. 858 tests pass (was 845); the build is clean. Aaron was at work during the session (no tablet play): the play-through was headless.

**Aaron's notes** (OPEN_QUESTIONS "Session 23"): the place beyond, the flyer and the dozer's parts hold **about 57 fps** on the tablet, dipping to 40 when hectic: in DESIGN.md's spike table, **M10.3 closed**. Round 35 good. Ammo: he **never ran short** (#391: leave it). Wandering into the outpost early is fine (#392). Glare list: later. Push to `main` as you go.

**What was done:**
1. **The opening played through headless** on seeds 1234, 7 and 4242, Day 1 to past the cordon (every beat, in order), with **Save and quit and Continue** at dawn 2, after the gas station, in the shelter's room, after the outpost and past the cordon. No page errors.
2. **Fixed: the dawn autosave missed dawn's own flags** (`day2`, `shelterCall`'s back-up), so Continue from it left the gas station trail shut another day. `StoryProgress.settle()` / `replay()`.
3. **Fixed: the safe's hunting rifle went to the rack by itself** every run, so the outpost's dogfight was skipped. **Aaron's pick: a choice.** `ui/GunChoice.js`, for any gun found with its slot full.
4. **The gun rack shows its guns** (#343): `render/rackGuns.js`.

M10's "done when" is met (the opening on every seed, a mid-run save that continues, every spike measured); **Aaron's round 36 confirms it on the tablet.**

### Unfinished

- **Aaron's PLAYTEST round 36** (the gun choice, the rack, Continue after closing the browser at dawn) and **his glare list**: ask for both first.
- **From before:** the cave doesn't load yet (M12); the south's biome (below); the trail behind the gas station's draw calls (#302); the common pickups' first-time introductions (#348); the card's turning item is a CSS placeholder (#346).

## Designed for a future session: the south of the railway (Aaron, Session 21)

DESIGN.md "the 1903 railway line" says the south is "more open and less structured". Aaron's pick from four ideas: **a mix of burn country and government ground**, so crossing the line feels like a biome change. Workshop the details with him first (rule 10). The ideas as offered:

- **Burn country:** an old wildfire scar. Sparse, blackened standing trunks, ash-grey ground and young growth coming back. It's open, so you see further and feel exposed (the witch and the dead see you sooner too). Fog lies low in the open: good round the crashed UFO and Ground Zero.
- **Government ground:** forest the portal programme cleared and lost. Stumps in rows, survey stakes with faded tape, straight access tracks between the Car Armory and Ground Zero, a toppled radio mast. Newer scars than the railway's, and more open.
- **How they might mix** (a proposal to confirm): the railway's regrown country just south of the line, giving way to burn country through the south band, and government ground (the cleared rows, the tracks) round the Car Armory and Ground Zero, burnt at its edges. Southness or distance from the spine's places can drive the blend.
- **Where it touches the code:** `world/forestLayout.js` (tree and undergrowth density by a south factor; a burnt-snag tree kind; stumps in rows), `render/treeSprites.js` (blackened trunks, new growth), `world/GroundField.js` and the terrain shader's floor (ash and churned ground by region), `config.forest` and `config.terrain.floor`, `render/Atmosphere.js` (low fog in the open), detection (sight further where it's open?), the map image's colours. Keep the cluster's land untouched (fixed seed north of the cordon) and **mind the draw-call and sprite budgets on the tablet**.
- Open: whether it's open enough to change how fights and the witch play (sight lines), whether the government tracks become pathways on the map, and which session builds it (an art/graphics session after the spikes fits).

### Gotchas and decisions to carry

- **Config and data first** (rules 5 and 9), complete files, small modules. **No lights added or removed while playing.** One idea at a time over the radio.
- **The map:** the spine's positions are data (`storySpine.json`); changing one moves it on every seed, so **bump `SAVE_VERSION`** when the map moves. The cave and the road north are cluster (fixed seed) land. Nothing but the railway cutting sits on the railway.
- **Interiors:** a new interior is one `define()`; its space goes in the pocket under its entrance (Tom's x, z stay the entrance's, so the minimap and the cordon checks are right). Anything that spawns enemies inside one must give them `space: <id>`, or the tier pass sends them abstract. Its light is `light: { ambientDay, ambientNight, ambientColor, fogColor, fogNear, fogFar }` (the scene's materials expect outdoor-strength light: the shelter needs ambientDay 3.2 to read).
- **Saving:** use `collectSaveOutside()` for any new save path.
- **Things that need the shovel ask `combat.weapons.has('shovel')`.** Guns found later go through `combat.giveWeapon(id, rounds)`. A special item found later goes through `game.card.show(...)`. Story-gated loot uses `"after"` in `loot.json`.
- **Demo mode** (`demo/DemoMode.js`): anything new that runs on its own each frame (story beats, the witch, NightWatch) must stay off while `game.demo.active`; Demo mode swaps `game.saves` for a store that keeps nothing, and `endRun()` respawns instead. Its time of day is set straight (`setTime`), never through phase events.
- **Dynamic resolution:** `Renderer.setScale()` only marks the size dirty; the resize happens at the start of `render()`. Never resize the canvas between a draw and the browser showing it (that was the flicker).
- **Spikes are debug only** (the Spikes category): `PlaceBeyond`, `Flyer` and the dozer's parts aren't in the story. The camera's far plane closes in to the fog inside an interior, so anything meant to be seen in one must sit within `fogFar` + 20 m of Tom.
- **Guns found later** go through `combat.giveWeapon(id, rounds)`; Session 25: always carried (the gun choice is gone).
- **Dawn's flags:** anything that saves on `phase:dawn` must call `progress.settle()` first (`Game.autosave()` does).
- **The rack's guns** are placeholder shapes from data (`config.station.gunRack.show`, `render/rackGuns.js`): a new rack-able gun needs an entry (a test checks every long gun and sidearm has one). Session 25: the rack shows the guns found (`weapons.found`); the weapon cross draws its icons in `ui/WeaponCross.js` `drawIcon()`.
- **My headless harness** (Sessions 19-23; Session 23's is the fullest: it drives the opening start to end, `scratchpad/h/lib.mjs` style): stop the page's loop (`cancelAnimationFrame(game.rafId)`) and step `game.update(1/30)` yourself, rendering once at the end; inject actions by wrapping `input.readKeyboardMouse` (add to `input.down`) and movement by wrapping `input.computeMove`; **remove `game.onPointerLockChange`** first (headless loses the mouse lock and the pause menu opens, silently stopping everything); Save and quit reloads the page, so wait for `load`, re-wrap, then `startScreen.activate('continue')`; carry a save between runs by dumping `localStorage` and restoring it in `addInitScript`. Older notes: Playwright on `localhost:5173?seed=…` with `game.startScreen.activate('skip')` (or `'new'`, then stop cutscenes until none is active); daylight with `game.skipToPhase('day')` and `game.clock.setPaused(true)`; debug items by label (`game.debugMenu.categories[].items[]`: `label` may be a function, call `onSelect()`); `game.player.teleport()`; swiftshader runs at about 5 frames a second, so hold keys with `waitForFunction` on the state; restart the dev server after editing a module you also import from the page. Demo mode: `game.startScreen.activate('demo')`, then `game.demo.send(n)`, `game.demo.setTime('night')`; the zombies' cost is `game.combat.enemies.simMs` and `lodLine()`.

### Open questions for Aaron

- **Session 29:** #538-564 (the hollow and the set #538-545, the traps and the cutters #546-551, the beat #552-564).
- **Session 28:** #510-537 (the set #510-516, the chainsaw #517-525, the workbench #526-527, the beat #528-537).
- **Session 27:** #488-509 (the cutting and the train #488-492 and #507, the maul #497-499, dynamite #500-505 and #508, the beat #493-496, #506 and #509).
- **Session 26:** #449-475 (Junie taken #449-456, the Caller #457-461, the old church #462-468, the stairs and Junie home #469-475).
- **Session 25:** #412-445; #446-448 settled.
- **Session 24:** #393-411: the Mothman (#393-397), the crashed plane's set (#398-402), giant moths (#403-404), Bigfoot and his cocoon (#405-407), Milo and his animals (#408-411: answered from the story; the blue suit settled). #404 settled (16 to 32).
- **Session 23:** #390 (the gun choice's default). #391-392 settled; round 36 played, no issues.

- **Session 22:** #377-389 (#377, #379, #381, #384 and #389 settled), in particular #382 (the verdict's lines; 57 fps reads Runs great), #378 (the place beyond's look), #385-386 (the flyer's and the parts' looks and numbers).
- **Session 21:** #353-376 (#354, #357, #367, #368 and #370 settled), in particular #353 (the spine's places), #363/#365 (the cave's hints), #371 (the clock inside), #375 (the Day 1 red light), and the south's biome (above).
- **Session 20:** #340-352 (#344, #345, #347 and #349 settled), and his glare list.
- **Session 19:** #282-320, to check in play (#300, #308, #311, #317 and #319 are settled). In particular #302, the draw calls.
- **The experimental vehicles:** #321-339.
- **From the Nov 8 design** (DESIGN.md "Open questions"): the endgame's design; Milo's killdozer part; the heat-scope rifle's spot; the four named-only optional encounters.
- **From before:** #257-281, #225-256, #213-224, #185-197, #171-184, #161-170, #155-160, #143, #136-137, #140-141.

## Session kickoff prompt for the next session (updated Dec 1)

```
You are picking up Witch Hunt after Dec 1. Nov 25-26 were off the handover schedule (Day 3's Laurel Gap tunnel and the Pile, story changes, the spiked ram, the concept art, the mothership tower and runway); Dec 1 wrote them up and put the schedule back on track. Read HANDOVER.md's top section first ("back on the handover schedule"): the schedule's steps and where each stands, Nov 25's what's-new-to-know, and the cutscene shortlist. Then the Nov 26 and Nov 24 sections for their gotchas.
The next work is the next opening cutscenes: clip.night1 was rebuilt Dec 1 (ask Aaron how it plays: PLAYTEST round 109); sweep.shelter was rebuilt Dec 1 too (PLAYTEST round 112); he picks the next from the shortlist (sweep.outpostEast, campsite.horde, opening.wake). Plan each with him before building, as docs/CAMCORDER_PLAN.md was: draft, critique, revise, then his clarifying questions. If his Suno test 3 files have arrived in public/audio (main), hook those up first (docs/AUDIO_CUES.md). Aaron chose to skip the open play-test rounds for now: take notes when he gives them and fix those first, but don't ask him to work through rounds 85-107. The mothership and runway are parked until his notes on them.
When a request is vague or brief, especially for code: draft a plan, critique it, revise it, then ask Aaron's clarifying questions before building.
Work as before: config and data first, complete files, small modules, no lights added or removed while playing, tests for what you build (npx vitest run, npx vite build), check it headless and look at what you capture critically, push each change to main before the next (main stays green).
Write it up as you go, even off-schedule: STATUS (top entry), DESIGN as built, docs/AUDIO_CUES.md, PLAYTEST from round 117, OPEN_QUESTIONS from #909, and this file's top section for the session after.
```
