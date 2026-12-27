# The in-game media: the plan

*Dec 24. Aaron's doc, "Witch Hunt: in-game media ideas" (his; the scripts and Suno prompts are in it word for word, so read them there). His picks: A for all three (the end). Built so far: Captain Porchlight 1, the Western made deadpan, the trail cams cut; the training film's part-built. **Dec 25: the training film, Earl's tape and the Unlit Room are all in the story, on subtitles, waiting for his takes.***

**His aim:** players are glad to see another cutscene, and would watch these out of context. Every few seconds it turns into something you didn't expect. Useful, never
required. Played straight. As many as will fit go in Part One.

**(his)** is in his doc. **(mine)** is a proposal he can change.

## What checking it against the game changed

| | What I found | So |
|---|---|---|
| **"Tomorrow"** | The film's last line is "Tomorrow, we open the door all the way", and the next thing on screen is the door going wrong | The caption "three weeks earlier" goes, not "Tomorrow". The cut says it better than words would, there's one less piece of text, and his take is used as it is **(mine)** |
| **"He won't say your name"** | When Junie's taken, the voice in the woods says: "Junie. Come here, Junie." | **The Captain's rule is what gets her taken.** She learnt it at school, and the thing in the woods knows her name. The names don't clash: they're the tragedy, and nobody says so. (She sang that line on camera at first. Aaron, later that day: the family's mouths don't sing, so one of the puppets does) |
| **"Count to ten, then count some more"** | The dead search for exactly ten seconds where they last saw Tom | Already true |
| **"Lights down low"** | The torch makes Tom easier to spot | Already true (his) |
| **"When the dogs go quiet"** | Nothing goes quiet | Make it true: the night's crickets stop a few seconds before each of Night 2's waves. It's then a warning he can use **(mine)** |
| **Earl's TV and the generator** | Shutting the generator off is one of the ways to clear the moths | The TV runs off a car battery on the floor beside it, jump leads and all. He'd have rigged it that way, the player knows what a car battery is by then, and with the power off it's the one light in the house **(mine)** |
| **Clutter at the farmhouse** | Three things to look at: the mailbox, the drawings, the beds | The tape takes the mailbox's place. The drawings (DADDYS FRIEND) and the open window earn theirs **(mine)** |
| **Earl's map** | On both walls its marks are spread about; the film says they bunch up | Repaint both, bunched round the end of the old road. His paper (`earlMaps`) already says "They always bunched up" |
| **Earl's kitchen** | His own tape is at his kitchen table, and Tom's standing in that kitchen | Same table, same window, twelve years on. When it ends, the player's looking at the real one |
| **The opening's length** | 29 + 27.5 + 31 s before he has control | The film has already said the door's opening, so Ground Zero's first two shots lose about 5 s. Same words. About 82 s in all, and each part can be skipped |
| **The road that leads nowhere** | It's there: the road runs on west 320 m past the tunnel's turning, dead straight | The TV stands 40 m past the turning (60 till it was tried: the mist hid it): at the turning it's a flicker at the edge of the fog, and a vibraphone |
| **The astronaut reel** | The Men in Black's compound (the Car Armory) already has a file that plays a nine-second film of the programme | That's its place |

## 1. The training film (about 43 s; full screen; New Run)

*Its shots are made (Dec 24): `src/render/trainingFilm.js`, `tools/rooms/training.py`, `tools/people/staff.py`. His take's in (Dec 26: `training.mp3`), all of it timed to that, with a new end: docs/TRAINING_FILM_NOTES.md has the words and pictures as they are now. In a New Run, before the cold open, since Dec 25.*

**Aaron's notes on it (Dec 25): docs/TRAINING_FILM_NOTES.md.** Points to hit, not a rewrite. He's recording the voice again; the new script (a draft) is there too. **The new shots are built (Dec 25)** on guessed timings; what's in each is in that doc, and it replaces the table below where they differ. The call centre and break room: `src/render/trainingCalls.js`, `tools/rooms/calls.py`.

Late-90s corporate video: soft focus, smooth wipes, everyone smiling at the lens a second too long.

| Words (his) | Picture (mine) |
|---|---|
| Welcome to the programme. Why this forest? Because here, the wall is thin. | The forest from the air. A smiling agent among the trees puts his palm flat on nothing. The air dents |
| We built the listening array. And we heard singing. | White dishes in a clearing, every one of them turned to face the ground. A row of desks. **Ellen at the back, headset on, writing.** On "singing" her pen stops |
| Our reviewers have advised us to stop listening. We thank them for their input. | A review table, everybody smiling but Ellen. Then her empty desk, and a fruit basket with a bow on it |
| If you hear a voice you recognize, do not answer it. | A phone rings. A man reaches for it. A colleague gently holds his hand down. Both keep smiling at us |
| Tomorrow, we open the door all the way. | The ring, with a ribbon across it, and a pair of giant scissors. They close, and it cuts to CAM 02 |

**Ellen, on the ride out after the tower (his):** "A training exercise, they told everyone. I sat on their review team for two years. Every report I wrote said stop listening. They thanked me for my input."

## 2. Captain Porchlight 1 (as long as his song; the comms room's monitors; Day 2, dusk)

**Built Dec 24, twice.** The first was an old episode about brushing your teeth, with the song over it. Aaron: "I think this will play better if we abandon the teeth theme and instead make it like a proper informational video for children, instructing them what to do about zombies... like the Men in Black have created this movie as a piece of social engineering to try to keep the children safe, but the end result is super creepy." His picks, all A: the song stays as it is; only a silent felt man in a dark suit gives away who made it; Junie says "We watched this at school."

- **When:** Tom comes home with Earl's rifle and Junie calls him in. Dusk waits while it's on. If he goes straight up the tower instead, the night starts as it does now. Wyatt's up the tower already, so it's Junie and Ellen in the room.
- **The idea:** the programme made it to keep children safe, and mean it kindly. Every line is a rule, and the picture shows how. Nobody in it's afraid, and children who do as they're told get gold stars.
- **The man in the suit:** at the very back in the first shot, behind the fence with the dog, at the window for one day while the children count. Nobody mentions him. He's the only one with no rods to him. At the end he's at the front.

| Song (his, final) | Picture |
|---|---|
| Hello, neighbors! It's Captain Porchlight! | A sunny porch, the Captain and two felt children, a printed sign: "When They Come Home" |
| When the dogs go quiet and the sky goes red | The dog stops in the middle of a bark and stares past us. A painted red sky is wound down on a crank |
| Come in, come in, and get under the bed | They trot in and slide under it, side by side, smiling |
| If Grandma's out standing alone in the rain | At the window: gone grey, smiling, one button eye hanging, blue wool rain on strings |
| Don't tap back on the windowpane | She taps. The girl lifts her hand; he lowers it, gently, and puts a gold star on her |
| Lights down low and lock the door | The boy turns the lamp down and slides the bolt. A gold star |
| Count to ten, then count some more | Under the bed, counting. The clock goes round and round; it's night, day, night, day; they haven't moved |
| If it's Daddy's face, but he won't say your name | He waves at the door. The face is a separate piece of felt, sewn on. His mouth opens once, in the take's one quiet beat (34.5 s), and nothing comes out |
| Leave him on the porch. He's not the same | She shuts the door on him. His shadow goes on waving on the blind |
| (the child who sings it alone, 39 s) | **The felt girl, close, singing it to us,** a syllable at a time (`SOLO` in the writer: nothing else is playing), with his shadow still waving behind her. Then the blind, close: on the next note the hand stops, flat on the glass |
| Good job, neighbors | Dusk. The children clap, covered in gold stars |
| Someone will come for you soon | Headlights go across the porch, and the man's at the front, holding out his hand. The last hit (48.1 s) cuts it off |

- **After it, the secret** (Dec 25, Aaron: "What if Junie says we watch Captain Porchlight at school, and then she looks at Ellen and says, but we're not supposed to tell our parents?"; his picks 1A, 2B, 3A). They watch the dead screen; Junie looks up at Ellen and says, flat, a school rule like any other: "We're not supposed to tell you." Ellen looks at her, then at Tom, says nothing, and it cuts. It replaced "I like the Captain." No audio of his changes. Nobody explains it: the player's seen Ellen in the training film. **Dec 27** (Aaron: "By that point, the player's forgotten that she even said that, so we need to put those lines together"): "We watched this at school." comes at the end too, straight before it; the show starts two seconds sooner.
- **The crickets stop** 2.6 s before each wave that night, the night music too.
- **What he is** (Dec 27, Aaron: "he is not actually a puppet, he's actually an interdimensional being, who's posing as a puppet and working on behalf of the government"; to be revealed later, how isn't settled): given away here and never remarked on. He's on strings from above where the rest have rods from below; he blinks, though his eyes are bubbles; his face feels what he sings, most of all "He's not the same"; and when the man in the suit comes he goes as blank as the others, and blinks once. And (his pick, Dec 27) as he salutes in his close-up the string to that hand goes slack, and his arm stays up (`slackAt`).
- **Made by:** `tools/rooms/porchlight.py` (the stage and everyone on it, `public/rooms/porchlight.*`), `tools/cutscenes/porchlight.py` (his timestamps, the shots, the lines: run it again to retime), `src/render/porchlightFilm.js` (works them). His take is `public/audio/sfx/porchlight1.mp3`.

## 3. The Unlit Room (about 80 s; a TV in the road; Day 3; optional)

**Done (Dec 26): his take's in** (`unlit1.mp3`), with his changed words and his picture of the other side. What plays now:

| At | Words (his) | Picture |
|---|---|---|
| 4.2 | Good evening. | The lamp clicks on |
| 7.8 | Tonight's question: are there beings in the dimension next to ours? | A hole opens in the dark by the lamp, the ring's swirl in it. It thins: worms |
| (13 to 17) | | In toward it. They draw back, and **a sandwich with googly eyes** comes up and looks at us |
| 17.3 | Suppose they have no shape of their own. | It goes under again. Nothing but worms |
| 21.3 | And suppose they can hear us through the wall, telling stories in the dark. | The little lit porch. They stop crawling, and their ends lift toward it |
| 31.5 | A witch in the woods. A man with wings (34.3). Visitors from the stars (37.0). | They come out and wind into the stick woman, the moth, the hat; each closes up into the thing itself |
| 40.7 | We thought we were inventing them. We were dressing them (44.1). | The empty coat on its hanger. They climb up inside it. It goes back in through the hole |
| 49.0 | Some places are thin. Not because the ground is weak, but because the stories there are strong (52.6). | Antlers. A staircase going nowhere |
| 59.8 | Told on porches, told by fires, for three hundred years. | The porch again, six of them, far off |
| 69.0 | Strong enough to give a thing a shape. And a thing with a shape can walk through a door (71.8). | The hole, tall; it's standing in there. The hole goes square, a door. It walks out, no face, and by behind the lamp |
| 81.4 | Consider, then, a ranger. An empty road (86.2). A television set that should not be working (88.9). | The ranger's hat; the television, with Tom on it from behind |
| 95.9 | He believes he is watching a program. Be careful what you imagine, Ranger (101.2). It can hear you (107.3). | In to it. On the road past Tom, a dark heap gets up into a man in a hat |
| 114.5 | Good night. | The lamp goes out on the last chord. Worms cross the stars till there are none |

*As first planned and built, Dec 24 (some of this has changed):*

*Its shot is made (Dec 24): `src/render/unlitFilm.js`, `tools/rooms/unlit.py`, `lamplit` in `tools/people/films.py`. Two lines had no picture here: "told on porches" brings the little porch back, six of them, far off; on "walk through a door" the coat goes by behind the lamp. Waiting for `unlit1.mp3`. The TV's on the road since Dec 25 (`src/encounters/RoadSet.js`), 40 m past the turning, not 60: at 60 the mist hid it.*

- **Seen from the turning,** it's a grey flicker on the tarmac straight ahead, and music. No marker, no line about it, nothing on the map. It's on from Ellen's tunnel call till it's watched, so it's there on the way back too.
- **Up close:** an old set standing on the centre line. Its cord lies on the road, plugged into nothing. D-pad down, and the camera goes in through the glass.
- **The look:** black and white. A lamp clicks on: a chair, a man in a dark suit, his face never quite in the light, and stars where the walls should be. **Our own host and our own room**, nobody else's. It's one long shot, and each thing drifts through the lamplight as he names it.

| Words (his, shortened here) | Drifting through |
|---|---|
| Are there beings in the dimension next to ours? | Nothing. An empty coat on a hanger |
| They can hear us through the wall, telling stories | A lit porch, a tiny one, with a rocking chair going |
| A witch. A man with wings. Visitors from the stars | A bundle of sticks. A moth the size of a plate. A tiny cowboy hat |
| We were dressing them | The empty coat again. It's got a shape in it now |
| Some places are thin | Antlers. A staircase going nowhere |
| Consider, then, a ranger | A ranger's hat, turning over slowly |
| A television set that should not be working | **A TV. On it, the road, and Tom from behind, now.** He's watching a TV |
| But so can anything kind | Behind Tom on that little screen, far back in the trees, something tall. One second |
| Good night | He switches off the lamp |

- Then Tom's back on the road, the set's dead, and there's nobody behind him.

## 4. The Bigfoot documentary (about 90 s, then Earl's own tape, about 30 s; the farmhouse; Day 3, dusk)

*Its shots are made (Dec 24): `src/render/bigfootFilm.js`, `tools/rooms/bigfoot.py`, `earl` and `mystery` in `tools/people/films.py`. By day the real store and sign were dark, foggy and derelict, so those shots have sets of their own; the kitchen's the real one. Waiting for `bigfootHost.mp3` and `bigfootEarl.mp3`; The TV's at the farmhouse since Dec 25 (`PruittFarm.playTape`); the film's on the ledger's Monitors page once it's been seen.*

His ten shots, as written, in the places themselves: Earl's store, the sign on the road, the Pruitts' kitchen. 1991 cable tape: soft, the reds bleeding.

- **Earl gets a proper model,** made in the people's workshop: forties, red cap. The tape at the storm shelter can use him too, so he's one man all through.
- **The host** gets one: blazer, moustache, big microphone.
- **The set:** Earl's armchair faces an old TV with a video recorder under it. The tape's box is on top, in his writing: "They cut the good part." It's paused when Tom walks in, on a blur between two trees. The stereo stops when it plays.
- **The shape in the window** stays a blur, so the cave's still the first look at him.
- **The last shot** is the kitchen window from the table. He lifts his mug to somebody outside. The tape ends on the real room, dark, and the same window.

## 5. The aliens' Western, deadpan

**Dec 27: superseded by docs/WESTERN_PLAN.md** (a new, serious script; Aaron's re-recording it as `western2.mp3`). The film below plays till then.

- **His cuts:** the BANG flag, BANK (MONEY) and signs like it, "(he was not available)".
- **More of the same kind (mine; pick 3):** the brackets on "The End (of the Ranger)"; the pull-back to the crewman winding the scenery; the hand that comes in and sets the saucer straight; the bank falling over; the Ranger looking off camera for help. He stands quite still instead, and lies down the second time he's told.
- **Kept:** the milk in the hat, "We measured" and the tape measure, the donkey that never moves, the strings, the saucer's hat, "starring The Hero as the Hero".
- His take isn't touched, and nor is the length.

## 6. The trail cams (pick 1)

| Now | Length | What I'd do |
|---|---|---|
| The campers' camcorder, Day 1 | 26 s | Stays (his) |
| Camera six, Night 1 | 19 s | Already out since Dec 22. It stays out |
| **Earl's tape, Day 2** | 39 s | **Stays, cut to about 25 s:** only the night he shone his torch on her to draw her off, and walked back in dead. A day later the film shows him alive and laughed at. Each makes the other hit harder |
| Camera seven, the family plot, Night 2 | 13 s | Goes. Ellen still says it over the radio, and the tree's better met in person |

## The later pieces (to talk over before any are written)

| Piece | Where I'd put it (mine) |
|---|---|
| More of the Unlit Room | Part Two, on the way to the stairs (his) |
| Captain Porchlight 2 | Part Two, as he gets home with the core (his). The man in the suit's nearer the front |
| The witch's tape | Part Three, the dusk before the Mothman's night. That's the night Wyatt won't go up alone. Tri-State 6 never comes back after the Western, so yes, it replaces the news |
| The interrogation, the astronaut reel | The Men in Black's compound, in Part Four |
| Captain Porchlight 3 | Part Four, before the hut |

## The sound

All in `public/audio/sfx/`. Until a take's in, that piece plays with subtitles.

| File | What | |
|---|---|---|
| `porchlight1.mp3` | The Captain's song | In |
| `training.mp3` | The training film, the full take | **In (Dec 26)** |
| `unlit1.mp3` | The Unlit Room's host | **In (Dec 26)** |
| `bigfootHost.mp3` | The film's host | In (Dec 27) |
| `bigfootEarl.mp3` | Earl | In (Dec 27) |

The scripts in his doc are ready to paste. Where the lines have silence between them I can cut them apart myself; for the song I'll try to find the times, and ask only if I can't.

## The order

1. **What already has a voice:** Captain Porchlight 1, the training film and Ellen's line, the Western, the trail cams.
2. **The Bigfoot documentary,** with Earl's new model. Then **the Unlit Room.**
3. Full tests, every piece watched frame by frame, docs, the branch; then ask about main.

New work it needs: puppets and people in the people's workshop (Earl, two hosts); sets for the training film and the lamp room; the TV and
recorder in `farmhouse.py`; the TV on the road. Each piece's files load while he plays and are let go after it, so the tablet only ever holds one. No new lights in the world: the sets are lit by their own paint.

## The picks

1. **Trail cams.** A: as section 6. B: all three go, Earl's tape too. C: keep Earl's whole, 39 s.
2. **The Captain.** A: a felt sea captain, lantern-yellow, big white moustache, brass buttons, and a little bulb in his cap that lights when he talks (never quite in time with the words). B: a big felt moth in a captain's coat, always looking up at the porch light. C: a porch lantern with a face.
3. **The Western.** A: his cuts and section 5's others. B: only the ones he listed.
