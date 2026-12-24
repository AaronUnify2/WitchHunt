# The in-game media: the plan

*Dec 24. Aaron's doc, "Witch Hunt: in-game media ideas" (his; the scripts and Suno prompts are in it word for word, so read them there). His picks: A for all three (the end). Built so far: Captain Porchlight 1.*

**His aim:** players are glad to see another cutscene, and would watch these out of context. Every few seconds it turns into something you didn't expect. Useful, never
required. Played straight. As many as will fit go in Part One.

**(his)** is in his doc. **(mine)** is a proposal he can change.

## What checking it against the game changed

| | What I found | So |
|---|---|---|
| **"Tomorrow"** | The film's last line is "Tomorrow, we open the door all the way", and the next thing on screen is the door going wrong | The caption "three weeks earlier" goes, not "Tomorrow". The cut says it better than words would, there's one less piece of text, and his take is used as it is **(mine)** |
| **"He won't say your name"** | When Junie's taken, the voice in the woods says: "Junie. Come here, Junie." | **The Captain's rule is what gets her taken.** She learnt it, she sang it, and the thing in the woods knows her name. The names don't clash: they're the tragedy, and nobody says so. She sings along to that line, on camera **(mine)** |
| **"Count to ten, then count some more"** | The dead search for exactly ten seconds where they last saw Tom | Already true |
| **"Lights down low"** | The torch makes Tom easier to spot | Already true (his) |
| **"When the dogs go quiet"** | Nothing goes quiet | Make it true: the night's crickets stop a few seconds before each of Night 2's waves. It's then a warning he can use **(mine)** |
| **Earl's TV and the generator** | Shutting the generator off is one of the ways to clear the moths | The TV runs off a car battery on the floor beside it, jump leads and all. He'd have rigged it that way, the player knows what a car battery is by then, and with the power off it's the one light in the house **(mine)** |
| **Clutter at the farmhouse** | Three things to look at: the mailbox, the drawings, the beds | The tape takes the mailbox's place. The drawings (DADDYS FRIEND) and the open window earn theirs **(mine)** |
| **Earl's map** | On both walls its marks are spread about; the film says they bunch up | Repaint both, bunched round the end of the old road. His paper (`earlMaps`) already says "They always bunched up" |
| **Earl's kitchen** | His own tape is at his kitchen table, and Tom's standing in that kitchen | Same table, same window, twelve years on. When it ends, the player's looking at the real one |
| **The opening's length** | 29 + 27.5 + 31 s before he has control | The film has already said the door's opening, so Ground Zero's first two shots lose about 5 s. Same words. About 82 s in all, and each part can be skipped |
| **The road that leads nowhere** | It's there: the road runs on west 320 m past the tunnel's turning, dead straight | The TV stands about 60 m past the turning: at the turning it's a flicker at the edge of the fog, and a vibraphone |
| **The astronaut reel** | The Men in Black's compound (the Car Armory) already has a file that plays a nine-second film of the programme | That's its place |

## 1. The training film (about 29 s; full screen; New Run)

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

**Built Dec 24** (`show.porchlight1`; `src/render/porchlightFilm.js`; the stage and puppets are made by `tools/rooms/porchlight.py`). His take is `public/audio/sfx/porchlight1.mp3`, on his timestamps, each moved by up to a second onto the voice itself. What changed in the building:

- **Wyatt's not in the room:** he's up the tower by then, waiting for the rifle. So Junie says it: "It's the one about teeth." Then it isn't.
- **Dad's mouth opens once, wide, and nothing comes out,** in the take's one quiet beat (34.5 s), straight after "he won't say your name".
- **The child who sings alone (39 s)** is heard over Junie singing it; then the smallest one, close, blinks.
- **The Captain's slumped on the rail** through "Leave him on the porch": there's no hand in him. His voice goes on.
- **The last hit (48.1 s)** cuts the picture off. In the last shot the smallest one's gone and the door behind is open.
- **The crickets stop 2.6 s before each wave** of Night 2, the night music too.

- **When:** Tom comes home with Earl's rifle and Junie calls him in: she used to watch this. Dusk waits while it's on. If he goes straight up the tower instead, the night starts as it does now.
- **Everything on screen is an old episode about brushing your teeth.** None of the pictures know what the song's about.

| Song (his, final) | Picture (mine) |
|---|---|
| Hello, neighbors! | The show's title, with a strip of white tape over the episode's name. The Captain pops up on his porch with a toothbrush as long as he is |
| When the dogs go quiet... under the bed | He brushes a big felt dog's teeth. His mouth stops moving halfway through the line |
| If Grandma's out standing... windowpane | A felt grandma shows us her new teeth, delighted |
| Lights down low... count some more | A counting song: ten big teeth, a number on each. It's his only picture that fits, and it's by accident |
| If it's Daddy's face... | A felt dad waves from the porch steps, toothpaste round his mouth. **Cut to the family: Junie's singing it** |
| Leave him on the porch (the children) | The friends sway in a row behind him. **The smallest one, at the back, blinks.** Wet eyes. Nobody's hand could fit in it |
| Good job, neighbors... | They ran out of episode: the first shot again, the wave played twice. The little one isn't in its place |

- After it, nobody says a thing about the little one. Junie: "I like the Captain." Nothing else.
- **The crickets stop** before each wave that night.

## 3. The Unlit Room (about 80 s; a TV in the road; Day 3; optional)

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

His ten shots, as written, in the places themselves: Earl's store, the sign on the road, the Pruitts' kitchen. 1991 cable tape: soft, the reds bleeding.

- **Earl gets a proper model,** made in the people's workshop: forties, red cap. The tape at the storm shelter can use him too, so he's one man all through.
- **The host** gets one: blazer, moustache, big microphone.
- **The set:** Earl's armchair faces an old TV with a video recorder under it. The tape's box is on top, in his writing: "They cut the good part." It's paused when Tom walks in, on a blur between two trees. The stereo stops when it plays.
- **The shape in the window** stays a blur, so the cave's still the first look at him.
- **The last shot** is the kitchen window from the table. He lifts his mug to somebody outside. The tape ends on the real room, dark, and the same window.

## 5. The aliens' Western, deadpan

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
| Captain Porchlight 2 | Part Two, as he gets home with the core (his). The little one's nearer the front |
| The witch's tape | Part Three, the dusk before the Mothman's night. That's the night Wyatt won't go up alone. Tri-State 6 never comes back after the Western, so yes, it replaces the news |
| The interrogation, the astronaut reel | The Men in Black's compound, in Part Four |
| Captain Porchlight 3 | Part Four, before the hut |

## The sound

All in `public/audio/sfx/`. Until a take's in, that piece plays with subtitles.

| File | What | |
|---|---|---|
| `porchlight1.mp3` | The Captain's song | Recorded: to upload |
| `training.mp3` | The training film, the full take. I'll cut it | Recorded: to upload |
| `unlit1.mp3` | The Unlit Room's host | To make: 1 download |
| `bigfootHost.mp3` | The film's host | To make: 1 download |
| `bigfootEarl.mp3` | Earl | To make: 1 download |

The scripts in his doc are ready to paste. Where the lines have silence between them I can cut them apart myself; for the song I'll try to find the times, and ask only if I can't.

## The order

1. **What already has a voice:** Captain Porchlight 1, the training film and Ellen's line, the Western, the trail cams.
2. **The Bigfoot documentary,** with Earl's new model. Then **the Unlit Room.**
3. Full tests, every piece watched frame by frame, docs, the branch; then ask about main.

New work it needs: puppets and people in the people's workshop (the Captain, four friends, the little one, Earl, two hosts); sets for the puppet stage, the training film and the lamp room; the TV and
recorder in `farmhouse.py`; the TV on the road. Each piece's files load while he plays and are let go after it, so the tablet only ever holds one. No new lights in the world: the sets are lit by their own paint.

## The picks

1. **Trail cams.** A: as section 6. B: all three go, Earl's tape too. C: keep Earl's whole, 39 s.
2. **The Captain.** A: a felt sea captain, lantern-yellow, big white moustache, brass buttons, and a little bulb in his cap that lights when he talks (never quite in time with the words). B: a big felt moth in a captain's coat, always looking up at the porch light. C: a porch lantern with a face.
3. **The Western.** A: his cuts and section 5's others. B: only the ones he listed.
