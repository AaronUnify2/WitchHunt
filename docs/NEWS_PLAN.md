# The TV news (Dec 21, 2026)

Aaron: "I want the cutscenes to really add variety to the style of the game and the atmosphere... our first chance
for a cutscene is probably inside the ranger station at the comms terminal. Maybe we could do a breaking news
routine where we introduce a newscaster reporting on the situation that's unfolding in the world outside of the
region. And maybe we could have Ellen, Wyatt, and Junie comment on the news stories as you watch them, as a way to
add a little bit of character building for them too."

## How the plan was reached

**First draft:** at Dawn 1 the monitors come back to life with breaking news; a studio anchor, intercut with the
family watching; about 45 s.

**Critique:**
1. DESIGN keeps the truth back ("everything else is a surprise"), so the news gives the government's **cover story**,
   never the portal: dramatic irony (the player saw the cold open; Ellen worked at the facility). Her reaction is the
   character beat.
2. A studio alone is flat. A **news helicopter's pictures** of the real forest (rendered from the world, with the
   broadcast's graphics) tie the outside world to the station (Junie: "That's our tower!").
3. Variety of style: 2003 cable news is a look the game hasn't got (bright blues, BREAKING NEWS, a caption bar, the
   ticker, a logo, a cleaner picture than the CCTV's 12 fps). The ticker is the world's humour (the weather balloon,
   Bigfoot); the family's lines stay serious (DESIGN "The family": tone).
4. Pacing: Dawn 1 is when Ellen sends Tom to the gas station, so the report waits on the watch button (as the tapes
   do) rather than starting by itself.
5. A setup: the anchor saying the road north is open makes Day 3's caved-in tunnel a betrayal.
6. "Routine": a short series that gets worse each time (the cover story; a strained follow-up; the station off the
   air) makes losing the news a "nobody's coming" beat of its own.

**Aaron's picks** (multiple choice, all the recommendations): Dawn 1; build report 1 and plan the series; cut into
the TV (full screen) between shots of the family; the cover story a chemical release; the watch prompt; yes to the
road north; Ellen guarded; about 45-50 s. Then the script, talked through before building (his ask): Junie gets both
lines; the anchor polished, small cracks showing; **a normal sign-off** (the picture dying is kept for report 3); the
names kept (Tri-State 6, Dale Whitcomb, Alder County, Route 9). He'll make the intro sting and the anchor's voice in
Suno (docs/AUDIO_CUES.md, test 4).

## The script (rebuilt Dec 21 to Aaron's take; every line a draft)

Aaron made the anchor's voice in Suno as one take, with the intro music folded under it ("despite the fact that I
requested the speech not to have any music in the background ... it's worked out in our favor"), and gave a shot list
on its timestamps. The take (`public/audio/sfx/news1.mp3`) plays whole from the title card, cut 0.5 s from its end
(noise). It has no gaps, so the family's reactions moved (his pick, "Hybrid"): only Junie's cry plays over the
broadcast, the TV turned down under it; the rest is a conversation in the room after the sign-off. Junie's
"He keeps looking at someone off camera" is cut (his pick: the shot of the man in black says it).

| Take time | Shot | What's said |
|---|---|---|
| (before) | The room: the monitors come on (`tvOn`). | **Junie:** "Mom! It's coming on!" |
| 0 | The SPECIAL REPORT card, over the take's intro music. | |
| 1.5 | The studio, LIVE: CHEMICAL RELEASE AT FEDERAL SITE. | **Dale:** "Good morning! We're following a developing story in northern Alder County." |
| 5.4 | Closer; the hazard box over his shoulder. | **Dale:** "Overnight, an accident at a federal research site released what officials are calling an industrial chemical." |
| 10 | EARLIER: the outpost's compound from the ground, its flatbeds, containers and trucks. | |
| 13.5 | EARLIER, Sky 6: over the outpost (the chopper loop). | **Dale:** "Our helicopter took these pictures before the airspace was closed." |
| 17.9 / 19 | Sky 6 over the station. | **Dale:** "Residents should stay indoors." **Junie** (19.5, the TV down under her): "That's our tower!" |
| 22 | VIEWER VIDEO, handheld: a horde shuffling up the outpost's road toward the camera. | **Dale:** "There are reports of people acting confused, even violent. Do not approach them." |
| 25 | FILE: the Laurel Gap tunnel, open (its fall and the barrier hidden for the shot); the travel board builds as he says it: ROUTE 9 NORTH (27), LAUREL GAP TUNNEL (28), OPEN (30). | **Dale:** "If you're leaving the area, Route 9 north, through the Laurel Gap tunnel, remains open." |
| 31 | The studio. He glances off to camera-left (33). On "um" (34) the camera drifts off him to a man in black standing in the dark just off the set; a cut back for "to the wider public". | **Dale:** "Officials stress there is no danger to the wider... um... to the wider public." |
| 36 | The sign-off, widening. | **Dale:** "Stay indoors, and stay with Tri-State 6. We'll bring you more as we have it!" |
| 39.5 | The room, the card on the monitors. | **Ellen** (to the kids): "See? They know what it is." Then, in Tom's view, her look at him. **Wyatt:** "Confused. ...Is anyone coming to get us?" **Ellen:** "When it's safe. They'll come when it's safe." **Wyatt:** "The tunnel, Mom. We could get out." **Ellen** (turning to Tom): "Not with those things on the road. Gas station first." Black. |

About 59 s. Line 7's start (36) is estimated (Aaron's list stops at 34); the rest are his. Before it: Junie's call
("Dad! The TV's working! Come and see!") a few quiet seconds into Dawn 1. After it, on Day 3, Ellen's tunnel call
remembers it ("The news said the Laurel Gap tunnel was open...").

The first build's script (before the take; about 71 s at reading pace) cut to the family between Dale's lines.

## As built

- **The story side** (`story/NewsReports.js`, `config.news`): the report's window (from `day2`, gone at
  `gasStationVisited`, done at `news1Seen`), Junie's call, the watch button only in the comms room, Tom stood behind
  the family (only from the comms room), the station's family hidden and shown again, the flag. `Tunnel.updateCall`
  picks `tunnel.call.ellen.news` once it's set.
- **The cutscene** (`news.report1`, built by a script kept out of the repo): a new style, `news` (keyed cameras, no
  sweep treatment), cutting between three anchors: `newsRoom` (the cabin's middle, on its floor), `newsStudio` (the
  set, 400 m over the station) and `home` (the helicopter). `rewatch`: it goes on the monitors.
- **The broadcast's graphics** (`Cutscenes.setTv`, `updateTv`; CSS `.cs-tv`): an `osd` with `tv` puts a 4:3 picture
  between black (the subtitles sit under it), with `card`, `live` / `tag` + `where`, `ots` (`hazard`, `road`),
  `lower` (`tab`, `title`, `sub`), `ticker` and `clock` (the game's real time). The look `broadcast` grades it.
- **The studio** (`render/newsStudio.js`; actor kind `studio`): unlit painted panels (the backdrop's river city at
  night and the big 6, the desk's front, a wall of monitors). **Dale** is the figure kit's `newsAnchor` (a navy suit,
  red tie, greying temples) in a new pose, `anchor` (sat at the desk, forearms on it, small nods).
- **New cutscene tool:** `gaze` { actor, target: 'camera' | 'player' } / { toward: actor, y } / { anchor, pos }; none:
  eyes front. Turns a figure's head (within `config.family.look`).
- **The monitors** (`render/alertCrawl.js`): a spec with `news: 'card' | 'anchor' | 'chopper'` draws the report at
  CRT size (the title card, the anchor at his desk, the helicopter's treetops), the ticker as its crawl.
- **Sounds (Aaron's, Suno):** `news1` (the take: the intro music and Dale's seven lines, played whole, timed: no
  random pitch), `tvOn`, `chopper` (a loop, at 0.45 under him). A timed cutscene sound can be turned up or down as it
  plays (`{ do: 'sfx', level: name, to, seconds }`; `Sfx.playSample` returns a handle). Dale's speaker is `silent`.
- **Dec 21, the take's shots:** the outpost (its anchor), the station (`home`), the horde (zombie actors marked
  `ground`: stood on the ground where they are, not at their anchor's height), the tunnel (`newsTunnel`: the
  headwall's face, from `world.map.roadNorth`; the cutscene emits `news:tunnel` { intact } and
  `RoadNorthProps.setIntact` hides its fall, the rubble on the road, the barricades, their lamps and boards; the
  bore's end is black), the travel board (`osd.tv.route` { rows, status }), the man in black (`mib`, in the studio,
  which now has a dark surround: off the set isn't sky).

## Checked headless

Frames from Skip intro (Dawn 1), Tom in the comms room, the report played and stepped (the scratchpad's `shots.cjs`;
render only when capturing). Fixed on the way: the letterbox bars covering the TV picture's top; the subtitles over
the ticker (the picture raised); the hazard box's radiation sign (a chemical release: a warning triangle); the
anchor's suit washed grey (the studio's actor light, 0.04); the helicopter shot all fog (the world's view ends at the
draw distance, 80 m on the default preset: the shot is close over the compound, 25-45 m out, at 9 o'clock's light);
the desk below his forearms (0.9 m); his shirt front a bib (a narrow V). A flow check: the call heard in the yard, the
prompt only in the comms room and taken back outside it, the family hidden and back, the flag, never offered again.

Dec 21, rebuilt to the take: the outpost's first framings were fog (moved in close: the compound's flatbeds from 12-15 m,
Sky 6 at 11-12 m up over the motor pool); a container hid the horde (moved up the road past the first helmet); the pan
on "um" missed the man in black and showed the sky past the set (he moved to the desk's camera-left end, the lens
widened to 38, and the studio got a dark surround). After Aaron's play: the tunnel "still appeared to be caved in": with the fall
hidden, the arch showed the cliff's rock face behind the headwall, fogged pale grey. The arch now takes a painted open
bore (`RoadNorthProps.openBore`, `paintBore`: black, unlit and out of the fog, lamps receding to the far portal),
shown only while the shot has the tunnel intact.

## The series (planned, not built)

- **Report 2: built Dec 21 to Aaron's take** (`news.report2`; see "Report 2" below).
- **Report 3** is now the opening of the aliens' Western (below): the station goes off the air, PLEASE STAND BY, static.

## Report 2 (scripted Dec 21; built the same day to Aaron's take)

**The family's lines changed Dec 22** (Aaron: "they're acting like maybe this was foul play when we've just seen very clearly that it was"; his pick). After
the sign-off, in the room: **Wyatt** "The army blew that tunnel, Mom. Dad was standing there." **Junie** "Then why did she say rockslide?" **Ellen** "Because
they're not keeping us safe, sweetheart. They're keeping us in." Then a look to Tom. Over the radio, once he's outside: **Ellen** "Those families on Route 9.
That thing you fought at the tunnel. That was them, wasn't it." The exchange about Dale is gone.

**Aaron's picks** (draft, critique, revise, then multiple choice): the first dawn after the tunnel (`tunnelCleared`: the
player has seen it brought down on purpose, and the Pile was the people buried with it, so the news's "rockslide" is a
lie they catch); a **new anchor, Linda Price** (the morning desk, mid-40s, polished, a red blazer, reading what she's
handed; Dale "is not with us this morning": ominous, and a second Suno take wouldn't match his voice); **Ellen guarded
in front of the kids, honest with Tom alone** (a radio line once he steps out); the hotline card kept; **Wyatt** calls
Tom in. Strained, not broken: the studio half lit, report 1's footage replayed, the ticker repeating. The breakdown is
report 3's.

| # | Shot | Linda (the take) |
|---|---|---|
| Before | The yard or the cabin. | **Wyatt** (calling Tom in, flat): "Dad. The news is on. You should see this." |
| 1 | The SPECIAL REPORT card, shorter; the studio half lit. | "Good morning. I'm Linda Price. Dale Whitcomb is... not with us this morning." |
| 2 | Report 1's Sky 6 pictures, replayed, tagged FILE. | "Officials say the release at the federal site has now been contained." |
| 3 | The caved-in tunnel at a long lens from far behind the army's barriers; COURTESY U.S. ARMY. | "Overnight, a rockslide closed Route 9 north at the Laurel Gap tunnel." |
| | (The TV down under him.) | **Wyatt:** "Rockslide." |
| 4 | A hotline card: 1-800-555-0136. | "Families who left the county by Route 9 are asked to call the number on your screen." |
| 5 | The ticker repeating itself. | "Lights reported over the county have been identified as a weather balloon." |
| 6 | The studio. | "The National Guard asks residents to stay in their homes. Help is on the way." |
| 7 | The sign-off, curt. | "This is Tri-State 6. Stay inside." |
| After (Dec 22: replaced, below) | The room. | **Junie:** "Where's the other man? Dale?" **Ellen** (to the kids): "He's probably just tired, sweetheart. Everyone's tired." **Wyatt:** "It wasn't a rockslide, Mom. Someone brought it down." **Ellen** (a look to Tom, steady for the kids): "Then we stay put. Like they said. Help's on the way." |
| Later | Tom steps out of the cabin: the radio. | **Ellen:** "Tom. It's me. The kids can't hear. ...Those families on Route 9. That was them, wasn't it? At the tunnel. ...Nobody's coming, are they." |

Open when building: its window's end (the next morning's objective); the tunnel's long-lens shot (the real caved-in
tunnel, the barrier in front, from far down the road); the hotline card's look; the half-lit studio (dim the set's
panels); whether Linda gets her own figure (the kit's suit in red, a woman's hair).

**The take (Aaron, Suno Speech mode; what worked for Dale):** one script, `[Pause]` between the lines. Tone: *A polished
American local TV morning news anchor, a woman in her mid-forties, live on air in 2003. Smooth, composed and
professional, but reading a prepared statement she doesn't quite believe: controlled, a little too careful, a
tightness under the warmth. Clear diction, measured pace.* Advanced: Vocal Gender female; Background music as luck
allows (Dale's take came with its intro folded in, and it suited).

### Report 2 as built (Dec 21)

Aaron's take, `public/audio/sfx/news2.mp3` (35.06 s; music under Linda all through, the last 1.5 s a fade: not cut).
He cut the Dale clause from line 1 (Suno wasn't delivering it), so it's just "Good morning. I'm Linda Price."; Junie
still asks after Dale in the room. His timestamps (each line's first word) and the shots on them:

| Take | Shot | Graphics | Line |
|---|---|---|---|
| (before) | The room, wide, the TV coming on (2 s). | | |
| 0 | The title card. | MORNING NEWS | |
| 2.8 | The studio, half lit, two monitors dark; wide, easing in. | Linda Price / Tri-State 6 Morning News | Linda 1 |
| 5 | Sky 6's outpost pictures (report 1's), replayed. | FILE, Sky 6; Officials: release contained | Linda 2 |
| 10 | The tunnel's fall from 25 m down the road, the barricades and boards in front, a slight shake. | COURTESY U.S. ARMY; TRAVEL / Rockslide closes Route 9 north | Linda 3; Wyatt "Rockslide." at 13.5 (the take down to 35%) |
| 14.5 | The hotline, full frame. | FAMILIES WHO LEFT BY ROUTE 9 / 1-800-555-0136 / Tri-State 6 family hotline | Linda 4 |
| 19 | The studio, the box over her shoulder; her eyes drop to the desk at 21.6 and back. | Weather balloon (a balloon icon); Air Force: lights were a weather balloon | Linda 5 |
| 23 | Tighter on her. | NATIONAL GUARD / Stay in your homes / Help is on the way | Linda 6 |
| 29 | The set, wide, pulling back. | Tri-State 6 / Stay inside | Linda 7 |
| 33.6 | The room (the take fading under it). | | Junie, Ellen, Wyatt, Ellen; fade at +14.2 |

**Changed Dec 22 (Aaron missed both reports):** it's on from `tunnelCleared` till `crossedCordon`, Wyatt calls on the ride home, it's the
objective till it's watched, and the farm call waits for it. Report 1 stays on till `tunnelSeen`. OPEN_QUESTIONS #1014-1019. As it was:

About 51 s. The window (moved Dec 21, Aaron's pick; it was the dawn after the tunnel, when Tom's never home): `farmCall` to
`farmVisited`, Day 3 on the way home from the tunnel; a repeat of the morning's report (tag REPEAT). Wyatt's call
(`news2.call`: "Dad, before you go. They're repeating the morning news. You should see this.") waits till Tom's within
130 m of home. Ellen's radio (`news2.ellen.radio`) once it's seen and Tom's been out of the
cabin `config.news.tellAfter` (2) seconds, the world quiet; once (`news2Told`). New: Linda's figure
(`familyLooks.lindaPrice`), the studio's `dim` and `dead` monitors, `osd.tv.hotline`, the OTS `balloon` icon. Built by
the scratchpad's `news/build3.py` (it writes the lines' holds too).

## The aliens' Western: "The Ranger Falls Down" (built Dec 21 to Aaron's script and take)

**Dec 27: superseded by docs/WESTERN_PLAN.md** (a new, serious script; Aaron's re-recording it as `western2.mp3`). The film below plays till then.

**Aaron's idea and picks:** the greys, obsessed with Westerns, broadcast one they made themselves, to round out Part
One. It's the **final scene** (after `plane.blackout`, before the END OF PART ONE card: nobody misses it), a **combo** of the
dogfight, the duel with Tom, and a badly understood Western, told by an **alien narrator** (one Suno take).

**What it's about:** all the broadcasts lie. The news lied for the government; this one lies for the greys. In their film
the army shot first and their man won the duel. The player was at both. Tom's a *park* ranger; they think that means a
lawman. It ends on what they really see: the station, live, from above.

**The look:** greys in the kit's cowboy stages; a cardboard frontier town, two painted suns, strings showing; the staring
donkey as the horse (it never moves: the scenery does); 4:3. It was to be scratched sepia; Aaron, with his take: "old
school Technicolor film ... the title screen of a Western, they're very particular", so it's that. Silly, and played dead straight.

| # | Shot | Narrator (the take) |
|---|---|---|
| Before | The comms room at night, nobody in it, the door open. Tri-State 6: PLEASE STAND BY. Static. Then a cowboy hat. | |
| 1 | The title card, hand-lettered: THE RANGER FALLS DOWN. | "Howdy, humans. This here is a true story." |
| 2 | A model saucer on a string, in a tiny cowboy hat, over cardboard mountains. | "There once was a sky wagon, minding its own business." |
| 3 | A toy plane on a string shoots it. Sparks. Both fall over. | "Then come an iron bird, and shot it in the saddle." |
| 4 | The hero, black hat, on the donkey. The scenery's cranked past. The donkey stares at us. | "So our hero got on his horse, and rode into town." |
| 5 | The saloon. A glass of milk. He pours it carefully into his hat. | "He ordered one milk. He knew what it was for." |
| 6 | The Ranger: a grey in Tom's ranger hat, leaning under an enormous tin star. | "But this town had a Ranger. And the Ranger had a very big star." |
| 7 | The street, wide, the two of them at either end; close on eyes, closer. | "This county ain't big enough, said the Ranger. It is four hundred square miles. We measured." |
| 8 | The draw. The hero's gun pops a flag of smoke. | "They drew. Our hero was faster. Remember that." |
| 9 | The Ranger's still standing. He looks off camera. | "The Ranger fell down." (a pause) "The Ranger... fell down." |
| 10 | He lies down, carefully, and folds his hands. THE END. | "And so the town was ours. The end." |
| 11 | The film stops: the real station from above, live. Three torches going out of the gate, south, into the trees. | "See you soon, Ranger." |
| After | Black. END OF PART ONE. | |

The last shot is Aaron's pick. The torches are the family going out after "Tom's voice" on the radio: Part Two's opening (`junieTaken`) already says so.

**The Suno take:** one script, `[Pause]` between the lines, a longer one before the second "The Ranger". Tone: *An
otherworldly narrator telling a campfire tale, imitating an old Western movie cowboy he has only heard on television.
Slow, gravelly Southern drawl, deadpan and completely sincere, with odd stresses on the wrong words and a slight
metallic warble. Proud of the story. The last line is quiet, calm and cold.* Vocal Gender male; twangy guitar and
theremin under it if it comes. Save as `public/audio/sfx/western.mp3`, with the time of each line's first word.

### As built (Dec 21: `western.finale`, 97 s; the film's 80.3 s of it start at 9)

Aaron's take is `western.mp3` (88.03 s, music all through, played whole). His first-word timestamps, in seconds into it:
howdy 4; sky wagon 14; iron bird 20; horse 26.8; one milk 31.8; what it was for 33; a Ranger 38; big star 41; this
county 46; four hundred 51; we measured 52.6; they drew 55 (run straight into "our hero was faster", 56: he liked it
rushed, so it's one line); remember that 59; fell down 62; fell down 68; ours 73; the end 76; see you soon 81.

- **When:** `CrashedPlane.blackout`: `plane.blackout`, then this, then END OF PART ONE (or the wake, with Part Two
  out). Skippable. Seen from Tom's miles away, so the station is now drawn round the camera that's looking (`Game.update`,
  `seenFrom`), and the narrator's lines are marked `radio: false`.
- **Before the film (9 s):** the empty comms room, colour bars and PLEASE STAND BY (`station:crawl` news `standby`),
  then in the snow a big smooth head in a cowboy hat (`hat`). Family hidden (`NewsReports`, `FINALE`).
- **The film:** `render/westernFilm.js` (actor kind `western`, `start`: the cutscene's time the take begins). Four sets side
  by side, unlit, high over the station (anchor `westernStage`, `config.news.westernHeight`); all of it a function of the
  film's time, on the `FILM` table (his timestamps). Look `technicolor` (warm, soft, a little fringing and weave).
- **The lettering:** `ui/filmCards.js` (SVG; osd `tv: { film: '<card>' }`), in the Rye font (`src/fonts`, SIL Open Font
  License). Cards: "We, the people from above, have made a motion picture"; the title, "a true story", "in all of the colors";
  "starring The Hero as the Hero"; "and Tom Hale as the Ranger (he was not available)"; "The End (of the Ranger)".
- **Jokes added in the building:** the ray the saucer fires back, which the narrator leaves out; a grey hand from above sets
  the crashed saucer straight; the shot pulls back to the crewman cranking the scenery; milk runs down the hero's face;
  a crewman measures the street with a tape; the gun's flag says BANG; the signs (MORE SALOON, BANK (MONEY), JAIL (BAD)); the
  Ranger looks off camera for help, and the hero points at the ground with his gun; the bank falls over.
  **Dec 24 (his cuts, docs/MEDIA_PLAN.md section 5): played dead straight.** The gag flag and signs, the pull-back to the crewman, the hand from above, the
  falling bank, the look off camera and the cards' brackets are all gone.
- **The last shot:** 80.3, look `fromAbove`: the station's gate, three torches going south to the trees. The gate slides open for them (`station:gate`,
  `StationRenderer.setGateShown`: the picture only, whatever the real gate's doing; Aaron saw them walk through it shut).
- Built by the scratchpad's `news/build4.py` (camera, events, and the lines' holds).
