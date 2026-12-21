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

## The script (as built; every line a draft)

| Shot | What happens / what's said |
|---|---|
| Room | The monitors flick from static to the SPECIAL REPORT card. **Junie:** "Mom! It's coming on!" |
| TV | The title card (the 6 in its ring, SPECIAL REPORT wiping in) and the sting. |
| Studio | LIVE; BREAKING NEWS: CHEMICAL RELEASE AT FEDERAL SITE. **Dale:** "Good morning. We're following a developing story in northern Alder County." |
| Studio | The hazard box over his shoulder. **Dale:** "Overnight, an accident at a federal research site released what officials are calling an industrial chemical." |
| Room, Ellen | **Ellen** (to the kids, steady): "See? They know what it is." |
| Room, Tom's view | She turns to him, a look only he sees, and back to the screens. |
| Sky 6 | EARLIER, over the compound in the morning fog, the tower. **Dale:** "Our helicopter took these pictures before the airspace was closed." **Junie:** "That's our tower!" |
| Studio | RESIDENTS TOLD: STAY INDOORS. **Dale:** "Residents should stay indoors. There are reports of people acting confused, even violent. Do not approach them." |
| Room, Wyatt | **Wyatt:** "Confused. ...Is anyone coming to get us?" |
| Room | Ellen turns to him. **Ellen:** "When it's safe. They'll come when it's safe." |
| Studio | The Route 9 shield. **Dale:** "If you're leaving the area, Route 9 north through the Laurel Gap tunnel remains open." |
| Room | **Wyatt:** "The tunnel, Mom. We could get out." **Ellen:** "Not with those things on the road. Gas station first." |
| Studio, close | **Dale:** "Officials stress there is no danger to the wider... to the wider public." He glances off camera. |
| Room, Junie | **Junie:** "He keeps looking at someone off camera." |
| Studio | **Dale:** "Stay indoors, and stay with Tri-State 6. We'll bring you more as we have it." |
| Room | The card again; Ellen turns away first. Black, and back up with everyone in their places. |

About 71 s at the subtitles' reading pace (the anchor's lines are long; the voice will set the real timing). Before
it: Junie's call ("Dad! The TV's working! Come and see!") a few quiet seconds into Dawn 1. After it, on Day 3, Ellen's
tunnel call remembers it ("The news said the Laurel Gap tunnel was open...").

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
- **Sounds:** `newsIntro` (a sting), `tvOn`, `chopper` (a loop) and the anchor's lines `dale1a`-`g`: Suno, to come;
  silent until then.

## Checked headless

Frames from Skip intro (Dawn 1), Tom in the comms room, the report played and stepped (the scratchpad's `shots.cjs`;
render only when capturing). Fixed on the way: the letterbox bars covering the TV picture's top; the subtitles over
the ticker (the picture raised); the hazard box's radiation sign (a chemical release: a warning triangle); the
anchor's suit washed grey (the studio's actor light, 0.04); the helicopter shot all fog (the world's view ends at the
draw distance, 80 m on the default preset: the shot is close over the compound, 25-45 m out, at 9 o'clock's light);
the desk below his forearms (0.9 m); his shirt front a bib (a narrow V). A flow check: the call heard in the yard, the
prompt only in the comms room and taken back outside it, the family hidden and back, the flag, never offered again.

## The series (planned, not built)

- **Report 2** (Day 3 or Night 2's dawn): strained. A different anchor or Dale tired; contact lost with the Guard unit
  at the cordon; the crawl repeats; the lights in the sky are "a weather balloon" again. Ellen stops pretending.
- **Report 3** (later in Part One): the station goes off the air: PLEASE STAND BY, then the emergency card, then
  static. The family's reaction is the "nobody's coming" beat; the monitors stay on the emergency band from then on.
