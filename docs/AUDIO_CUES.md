# Audio cue sheet

## The vehicles' radio (Dec 22)

Any song, whole: `public/audio/music/radio1.mp3`, then `radio2.mp3`, `radio3.mp3` (LB / RB: on, off; they play one after another, round again). Between them, in turn: `spot1.mp3`, `spot2.mp3` ... in the same folder (a news bulletin, an advertisement). They're streamed, so
length doesn't matter, and the game makes them sound like a small speaker: upload the clean version. The site is public, so only
songs you've the right to share. `radio1` and `radio2` are in (Dec 22). With none the radio plays static. Also made in code: `zombieWonder` (one stopping to look). The alien shield and flit (Dec 22), all in code: `shieldUp`, `shieldDown`, `shieldHit`, `shieldBurst`, `flit`; a file of the same name in `public/audio/sfx/` replaces any of them. The mega night's Pile (Dec 22): `pileHit`, a hit on it (a dull thud into the bodies on it, wetter and sharper the fewer there are; a file would be the same sound at every size). The mothership's elite, in code too: `eliteLand` (it drops onto the steel deck, the deck ringing), `eliteWind` (its wind-up before it runs Tom down: climbs for 0.7 s, 0.5 near the end, and cuts off as it goes: a file for it should be 0.7 s).

## The sets with films on them (Dec 25)

Made in code: `roadSet` (the television in the road: an old waltz a long way off, our own tune, under hiss), and `tapeHum` for Earl's. A file `roadSet.mp3` in `public/audio/sfx` (a loop) takes over from it.
The training film's take is in (`training.mp3`, Dec 26: made in song mode, with **Weirdness low and Style Influence high**, which kept it talking). So is the Unlit Room's (`unlit1.mp3`, Dec 26). In code with the first: `tvOff`, an old set losing its power. The Bigfoot film's two are in as well: `bigfootHost.mp3`, `bigfootEarl.mp3` (Dec 27).

## Made in code, no file needed (Dec 22, the Part One pass)

These play now, synthesised (`audio/partOneRecipes.js`; levels in `config.sfx.recipeGain`). A file of the same name in
`public/audio/sfx` takes over from any of them, so none of them needs a Suno download unless one sounds wrong:
`stepDirt`, `stepGrass`, `stepWood`, `stepRoad`, `land`, `winded`, `heartbeat`, `zombieSwing`, `mutantWindup`,
`pileWindup`, `shovelClank`, `hatchetThrow`, `hatchetIn` (into wood), `hatchetDown` (into the ground), `hatchetChop`, `turretWhine` (the outpost's gun waking, 5 s), `turretJam`, `cocoonTear`, `cocoonBurst`, `broodBurn`, `mothmanFar` (his scream from a mile south, about 4 s: **the one here most worth a real recording**), `denied`, `uiMove`, `uiPick`, `uiBack`, and the shots of the hunting rifle, pistol, SMG,
thermal rifle and auto shotgun. The night has a low drone of its own until there's a `music/night.mp3` (`audio/nightBed.js`):
**if one download is spent on this list, `night.mp3` is the one worth it.**

## Test 1: the title screen (done)

The game opens on "Tap to start"; that tap starts the title music, which loops
(its end crossfades into its start) until a choice is picked, then fades out in
under a second. **New Run** also plays a shriek far off in the woods.

| File | Folder | Suno tool | Prompt |
|---|---|---|---|
| `title.mp3` (any length; 2-3 min is ideal) | `public/audio/music` | Normal song, **instrumental** | Spooky Appalachian folk horror, a witch's lament in the dark woods, slow detuned fiddle and fingerpicked banjo over a low droning cello, a faint wordless female hum like a distant witch singing, creaking wood and wind, sparse, haunting, creeping dread, minor key |
| `titleShriek.mp3` (3-5 s) | `public/audio/sfx` | **Sounds**, one-shot | A single distant witch's shriek far away in a dark forest at night, inhuman and piercing, echoing off the hills and trees, long fading reverb tail, no music |

Until they're uploaded: the menu is silent and New Run plays a placeholder shriek.

**Done:** both uploaded. The shriek now plays inside the cold open (below), not on the tap.

## Test 1b: the cold open's portal (done)

6 seconds of government CCTV: the portal's Roswell blue overrun by the witches' green,
then a whiteout and the feed dies. Timeline: **0 s** the hum starts (blue, steady) ·
**1 s** green creeps in · **1.9 s** the surge · **2.2 s** the shriek · **2.3-4 s** fully
green, the agents thrown back · **4.2 s** whiteout · **4.7 s** static · **5.4 s** black.

| File | Folder | Suno tool | Prompt |
|---|---|---|---|
| `portalHum.mp3` LOOP, 6-10 s | `public/audio/sfx` | **Sounds**, loop | Unstable interdimensional portal humming, deep throbbing electrical drone, warbling sci-fi energy field with crackling static and a low pulsing wobble, ominous, no music, seamless loop |
| `portalSurge.mp3` 3-5 s | `public/audio/sfx` | **Sounds**, one-shot | Interdimensional portal violently tearing open, a rising roaring whoosh of energy into a deep bass boom, electric arcs crackling and snapping, otherworldly distorted howl, chaotic, no music |

Until they're uploaded, synthesised stand-ins play in their place.

---

## Test 2: atmosphere, then enemies (18 downloads, 6 spare for retakes)

**Where we are (Nov 22):** made from the first version of this list, under its names,
which all work as they are: `ambDay`, `ambNight`, `ambShopInside`, `dayCall_1`, `dayCall_2`,
`nightCall_1`-`3`, `windGust_1`, `windGust_2`, `stingMutant`, `stingWitch`, the groans and
`charge`. The first groan file has two groans in it, so it goes up as `groan_set.mp3`.
**Still to make:** rows 12-18 below (multi-take sets) and the night music (row 9).

Guns stay as they are for now. Atmosphere first, then enemies, in the order to make
them: if the Suno limit runs out partway, the most useful are done. **Built and waiting
on the files:** each one plays as soon as it's uploaded.

**How the atmosphere works:** a steady bed loops under everything (day, night, or
inside the shop), and separate one-off calls (crows, owls, things far off in the dark)
play at random every 20-60 s, from random directions. So the beds are textures with
nothing distinctive in them (a 10 s loop with a crow in it would caw every 10 s); the
character comes from the calls. Gusts of wind come and go the same way. After dark,
outdoors, the night music creeps in. All of it goes quiet in the CCTV-style cutscenes.

**Sets (several sounds in one download):** a file named `<name>_set.mp3` is cut into
separate takes wherever it goes quiet, and the game picks one at random each time.
Ask Suno for a pause between them (the prompts below do). If it runs them together,
send me timestamps (e.g. "0:01-0:03, 0:05-0:07") and I'll cut it there instead.

**Upload:** rename to the exact name, MP3, into `public/audio/sfx` (the stings and the
night music into `public/audio/music`). Don't worry about length, silence or loudness.

### Atmosphere (9)

| # | File | Suno | Where | Prompt |
|---|---|---|---|---|
| 1 | `ambDay.mp3` | Sounds, **loop** | Outdoors by day, everywhere | Quiet empty forest by day, soft steady wind through pine needles, faint rustling leaves, distant rushing breeze, calm but lonely, no birds, no animals, no music, seamless loop |
| 2 | `ambNight.mp3` | Sounds, **loop** | Outdoors at night, everywhere | Dark forest at night, dense steady crickets and insects, low cold wind, faint creaking trees, eerie stillness, no music, seamless loop |
| 3 | `ambShopInside.mp3` | Sounds, **loop** | Inside the gas station's shop | Inside a dark abandoned convenience store, low hum of a dying refrigerator, faint fluorescent buzz, building creaks, muffled wind outside, tense and still, no music, seamless loop |
| 4 | `dayCall_set.mp3` | Sounds, one-shot | Now and then by day | Three separate distant forest sounds with two seconds of silence between each: a few crow caws echoing, then a dry branch snapping, then a woodpecker knocking far away, no music |
| 5 | `nightCall_set.mp3` | Sounds, one-shot | Now and then at night | Three separate distant night forest sounds with two seconds of silence between each: a lone owl hooting, then an animal screaming fox-like but wrong, then a long low inhuman howl echoing across a valley, no music |
| 6 | `windGust_set.mp3` | Sounds, one-shot | Gusts now and then; the witch leaving | Three separate gusts of wind with two seconds of silence between each, rushing through forest trees, branches creaking, each rising and dying away, no music |
| 7 | `stingMutant.mp3` | Song, **instrumental** (music) | The mutant unfolds in the shop | Horror jump-scare sting, sudden dissonant orchestral stab with screeching strings, then a low pounding drum and fading drone |
| 8 | `stingWitch.mp3` | Song, **instrumental** (music) | The witch watching from across the road | Eerie Appalachian folk horror, a single detuned fiddle and a whispering wordless female hum over a low drone, slow and haunting, fades into wind |
| 9 | `night.mp3` | Song, **instrumental** (music), 2-3 min | Outdoors after dark (quiet, under everything) | Slow dark ambient horror drone, instrumental, very sparse, low sustained cello and bowed bass, distant detuned fiddle harmonics, faint wordless female hum far away, no drums, no beat, no melody, creeping dread, night in the Appalachian woods |

### Enemies (9)

| # | File | Suno | When | Prompt |
|---|---|---|---|---|
| 10 | `groan_set.mp3` | Sounds, one-shot | Zombies nearby | Four separate rotting zombie groans with two seconds of silence between each, low wet gurgling moans, rasping, hungry, each different, no words, no music |
| 11 | `charge.mp3` | Sounds, one-shot | A zombie lunges | Zombie shrieking as it lunges to attack, raspy furious scream, short, no music |
| 12 | `swipe_set.mp3` | Sounds, one-shot | A zombie (or the mutant) swings | Sound effects sample pack: three separate one-shot zombie claw swipes, each isolated and followed by two full seconds of silence. Take 1: a fast clawed swipe through the air with a raspy grunt. Take 2: a heavier lunging slash with a snarl. Take 3: a quick double swipe with a hiss. No music |
| 13 | `rise_set.mp3` | Sounds, one-shot | The dead clawing out of the ground | Sound effects sample pack: three separate one-shot sounds of corpses rising from graves, each isolated and followed by two full seconds of silence. Take 1: earth cracking open and a choked gasp. Take 2: hands clawing up through dirt and roots with a wet groan. Take 3: soil crumbling away and a rattling first breath. No music |
| 14 | `kill_set.mp3` | Sounds, one-shot | A zombie drops | Sound effects sample pack: three separate one-shot sounds of dead bodies collapsing to the ground, each isolated and followed by two full seconds of silence. Take 1: a heavy limp thump on dirt. Take 2: a body crumpling onto gravel with a last wheeze. Take 3: a corpse falling face down with a wet slap. No music |
| 15 | `mutantRoar_set.mp3` | Sounds, one-shot | The mutant unfolding in the cutscene | Sound effects sample pack: two separate one-shot roars of a huge mutated creature, each isolated and followed by two full seconds of silence. Take 1: rising to full height with bones cracking and stretching into a deep guttural bellow. Take 2: a furious wet roar that breaks into a snarl. Terrifying, no music |
| 16 | `mutantGroan_set.mp3` | Sounds, one-shot | The mutant charging and fighting | Sound effects sample pack: three separate one-shot growls of a huge mutant creature, each isolated and followed by two full seconds of silence. Take 1: a deep wet guttural snarl. Take 2: heavy huffing breaths and a low rumble. Take 3: an angry grunt as it charges. Menacing, no music |
| 17 | `mutantSlam_set.mp3` | Sounds, one-shot | The mutant landing a leap | Sound effects sample pack: three separate one-shot impacts of something huge slamming into the ground, each isolated and followed by two full seconds of silence. Take 1: a deep crunching thud on dirt. Take 2: a heavy slam on concrete with debris scattering. Take 3: a booming landing that shakes the ground. No music |
| 18 | `bodyThud_set.mp3` | Sounds, one-shot | Tom thrown out of the shop onto the forecourt | Sound effects sample pack: three separate one-shot sounds of a man thrown hard onto the ground, each isolated and followed by two full seconds of silence. Take 1: hitting concrete with a grunt of pain. Take 2: landing and skidding across gravel. Take 3: a heavy body impact with the wind knocked out of him. No music |

**Already made a file with several takes under a numbered name** (e.g. `groan_1.mp3` with two groans in it)? Rename it to `groan_set.mp3`: the `_set` ending is what tells the game to cut it apart. A file with one sound in it keeps its plain or numbered name.

### The mutant cutscene (5.2 s), as built

| Time | What happens | Sound |
|---|---|---|
| 0 s | The torch finds it at the back of the aisle | the shop's bed (the outside one fades away as he steps in) |
| 0.9 s | It unfolds to full height | `stingMutant` + `mutantRoar` |
| 2.3 s | The jab knocks Tom back down the aisle | `swipe` + Tom's `hurt` |
| 2.75 s | It charges | `mutantGroan` |
| 3.25 s | The backhand throws him out through the door | `swipe` |
| 4.0 s | He hits the forecourt | `bodyThud`; the outside bed fades back in |

The witch's cutscene at the gas station (9.6 s since Nov 24): Tom looks at the dead mutant and breathes out (`tomBreath`, 0.5 s), the camera swivels slowly to her, `stingWitch` and her song as she settles in view (3.6 s), she holds still about 4 s, then runs (`witchRush`, 7.7 s).

---

## Test 3: the camcorder's tape, the gas station's pause, and test 2's gaps (Nov 24)

**The camcorder's tape** (rebuilt Nov 24; docs/CAMCORDER_PLAN.md has it second by second): the campers at their fire,
the witch too fast to see, the camera knocked into the grass, the dead getting up, her face in the lens. Every sound
below already plays a synthesised stand-in, so each file just replaces it. **Upload:** the exact name, MP3, into
`public/audio/sfx` (the night music into `public/audio/music`). Sets: `<name>_set.mp3`, cut where it goes quiet.

In order of use (if the credits run out partway, the top ones matter most):

| # | File | Suno | Where | Prompt |
|---|---|---|---|---|
| 1 | `clawSlash_set.mp3` | Sounds, one-shot | Her claws through a camper (the tape: three times) | Sound effects sample pack: three separate one-shot sounds of monstrous claws slashing through flesh and clothing, each isolated and followed by two full seconds of silence. Take 1: a fast tearing slash with a wet impact. Take 2: a vicious ripping swipe through a jacket and skin. Take 3: a sharp slicing claw strike with a meaty thud. Visceral, horror, no music |
| 2 | `witchDash_set.mp3` | Sounds, one-shot | Her moving faster than anything should (four times) | Sound effects sample pack: three separate one-shot sounds of something inhumanly fast rushing past, each isolated and followed by two full seconds of silence. Take 1: a sharp whooshing rush of ragged cloth and air. Take 2: a violent swish like a blur tearing past the camera. Take 3: a quick gust and flapping rags snapping by. Supernatural, no music |
| 3 | `camperScream_set.mp3` | Sounds, one-shot | The campers (twice: Marcus in the dark, Jess) | Sound effects sample pack: three separate one-shot human screams of terror heard outdoors at night, each isolated and followed by two full seconds of silence. Take 1: a young man's terrified scream from a distance in the woods. Take 2: a young woman's piercing scream that is suddenly cut short. Take 3: a young man's panicked yell breaking into a choked cry. Raw, real, no music |
| 4 | `campFire.mp3` | Sounds, **loop** | Under the whole tape | Small crackling campfire at night in a quiet forest, soft popping wood and steady low flames, close to the microphone, calm, no voices, no music, seamless loop |
| 5 | `camperLaugh_set.mp3` | Sounds, one-shot | The campers at the fire, before (twice) | Sound effects sample pack: three separate one-shot clips of a small group of young friends laughing around a campfire at night, each isolated and followed by two full seconds of silence. Take 1: warm relaxed laughter from three people. Take 2: a burst of laughter at a joke, someone giggling. Take 3: easy chuckles and a short whoop. Outdoors, handheld camera microphone, no words, no music |
| 6 | `camTumble_set.mp3` | Sounds, one-shot | The camcorder flying out of his hands and landing in the grass | Sound effects sample pack: two separate one-shot sounds of a handheld video camera being knocked out of someone's hands, each isolated and followed by two full seconds of silence. Take 1: plastic clattering and tumbling, then a heavy thump onto grass and dirt. Take 2: a sharp knock, the camera spinning through the air, landing hard with a crunch of leaves. Heard from the camera's own microphone, no music |
| 7 | `witchBreath.mp3` | Sounds, one-shot (4-6 s) | Her, right at the lens, at the end | A monstrous creature breathing very close to a camera microphone, slow wet rasping inhale, a long crackling hissing exhale, a faint inhuman whisper underneath, unbearably close, horror, no music |
| 8 | `runBreath.mp3` | Sounds, one-shot (2-3 s) | Kyle running for his life with the camera | A young man running in panic through a forest at night, ragged terrified breathing and gasping right on the microphone, footsteps crashing through leaves and twigs, no music |
| 9 | `tapeChew.mp3` | Sounds, one-shot (2-3 s) | The tape dying at the end | A VHS tape being chewed up by a camcorder, the sound warping and slowing down, mechanical grinding, distorted audio dropping out into harsh static, no music |
| 10 | `tomBreath_set.mp3` | Sounds, one-shot | Tom over the dead mutant at the gas station (before the witch) | Sound effects sample pack: two separate one-shot sounds of an exhausted man catching his breath after a fight, each isolated and followed by two full seconds of silence. Take 1: one long shaky breath out, close. Take 2: a heavy exhale and a low tired grunt. Quiet, intimate, no music |

**The Pruitts' family plot: the Hanged** (Nov 24 night; placeholders now):

| # | File | Suno | Where | Prompt |
|---|---|---|---|---|
| 10a | `ropeCreak_set.mp3` | Sounds, one-shot | A body turning on its rope; one waking | Sound effects sample pack: three separate one-shot sounds of a thick old rope creaking under a heavy hanging weight from a tree branch, each isolated and followed by two full seconds of silence. Take 1: a slow strained creak. Take 2: a sharp creak as the weight jerks. Take 3: a long groaning creak of wood and rope. Night, quiet, no music |
| 10b | `ropeSnap_set.mp3` | Sounds, one-shot | The rope going as one drops | Sound effects sample pack: two separate one-shot sounds of a thick rope snapping under strain, each isolated and followed by two full seconds of silence. Take 1: a sharp crack of fibres tearing. Take 2: a whip-like snap and fraying. No music |
| 10c | `hangedSnarl_set.mp3` | Sounds, one-shot | The Hanged landing and clawing | Sound effects sample pack: three separate one-shot sounds of a hanged corpse come back to life, each isolated and followed by two full seconds of silence. Take 1: a strangled rasping snarl through a crushed throat. Take 2: a wet choking hiss rising to a shriek. Take 3: a guttural gurgling growl. Horror, no music |
| 10d | `branchThrash_set.mp3` | Sounds, one-shot | One leaping back up into the dead oak, or dropping out of it | Sound effects sample pack: two separate one-shot sounds of something heavy crashing through the dry dead branches of a big tree, each isolated and followed by two full seconds of silence. Take 1: branches thrashing and snapping as it climbs fast. Take 2: twigs cracking and a rush as it drops. No music |

(`bodyThud` from test 2's list covers them landing.)

**Still missing from test 2** (one download each, so they come after the tape's):

| # | File | Suno | Where | Prompt |
|---|---|---|---|---|
| 11 | `night.mp3` | Song, **instrumental**, 2-3 min (`public/audio/music`) | Outdoors after dark, quiet under everything | Slow dark ambient horror drone, instrumental, very sparse, low sustained cello and bowed bass, distant detuned fiddle harmonics, faint wordless female hum far away, no drums, no beat, no melody, creeping dread, night in the Appalachian woods |
| 12 | `mutantRoar_set.mp3` | Sounds, one-shot | The mutant unfolding in the gas station's shop | Sound effects sample pack: two separate one-shot roars of a huge mutated creature, each isolated and followed by two full seconds of silence. Take 1: rising to full height with bones cracking and stretching into a deep guttural bellow. Take 2: a furious wet roar that breaks into a snarl. Terrifying, no music |
| 13 | `nightCall_2.mp3` | Sounds, one-shot | Now and then at night (the second of the night calls) | A single distant animal screaming somewhere in a dark forest at night, fox-like but wrong, echoing across a valley, long fade, no music |
| 14 | `quadRev.mp3` | Sounds, **loop** | Earl's quad at speed (the idle file plays alone till then) | A small four-wheeler ATV engine held at steady high revs, constant pitch, no revving up or down, no gear changes, close to the engine, seamless loop, no music |

**Already in from before and used on the tape:** `kill` (bodies dropping), `rise` (the dead getting up),
`windGust`, `witchSummon` (still synthesised: a file named `witchSummon.mp3` would replace it).

**Night 1's trail cam (Dec 1): near-silent by Aaron's pick.** Two synthesised placeholders a file can replace:
`camTrigger.mp3` (a trail camera's relay click as it fires, with the IR lamp's faint high whine; one-shot, under half a
second) and `feedHiss.mp3` (a quiet, steady hiss of a camera feed patched over a radio; a **loop**, add it to
`config.sfx.loops`). Prompts to follow with the next batch. **Dec 22:** and `tapeHum.mp3` under Earl's tape (a VCR's low mains hum
and soft tape hiss; a **loop**).

**The Pile (Day 3's tunnel, Nov 25): no sounds of its own yet.** It borrows `mutantRoar` (coming up, its leap,
its death), `mutantGroan`, `breach` (heaving, blasts), `ropeSnap` (tendrils), `bodyThud` (bodies landing),
`camperScream` (bodies torn off), `cleanse` (its death), `screamer` (its shriek), `fenceHit` and `helmetPing`. Its own
(a wet many-throated roar, tendrils lashing, the charge's beep, the mass squelching) could join a later batch: Aaron's
call (OPEN_QUESTIONS #864). Calls are `Pile.sound(name)` in `src/ai/Pile.js`; a new name needs a recipe in `Sfx.js`.

**The opening's voices (Jan 2): in.** `gzVoice.mp3`, made from Aaron's two takes by `tools/cutscenes/opening_voice.py` (docs/OPENING_PLAN.md). Still
wanted (Dec 22): three new synthesised placeholders: `breaker.mp3` (a big industrial breaker hauled down: a heavy clunk, a spit of sparks;
under half a second), `lampOut.mp3` (a bank of floodlights cutting out: a deep relay thump and a falling hum; half a second) and
`treesLean.mp3` (hundreds of trees leaning at once with no wind: wood creaking and groaning, needles rushing; about 1.5 s, swelling,
cut dead). `alertTone` and `bandTune` aren't used any more.

**The opening's waking scene (Dec 18, `opening.wake`): five synthesised placeholders**, Suno later (Aaron's call, Dec 18).
A file of the same name in `public/audio/sfx` replaces each: `bandStatic.mp3` (the emergency band's static under the
scene, drifting as if between stations; a **loop**, add it to `config.sfx.loops`), `alertTone.mp3` (the emergency alert's
attention signal: two tones together, 853 and 960 Hz, held about 1.5 s, through a small radio speaker), `bandTune.mp3`
(a radio dial turned between stations: a whistle sliding down through the hiss, under a second), `bandSqueal.mp3` (the
band howling into feedback, about a second) and `radioClick.mp3` (an old base-station radio switched off: a click, the
hiss cut dead). Prompts to follow with the next batch.

---

## Test 4: the TV news (Dec 21, `news.report1`): done

Aaron (Dec 21): "I'll use Suno to make us a news intro song, as well as for the voice of the anchor." Uploaded the same
day: `tvOn.mp3`, `chopper.mp3` (a loop) and the anchor in **one take**, the intro music folded under it (Suno's Speech
mode added it; it suited). That take is `public/audio/sfx/news1.mp3` (cut 0.5 s from its end: noise; the upload,
`dale1_full.mp3`, is in git history). The scene plays it whole and is timed to Aaron's timestamps (docs/NEWS_PLAN.md);
`newsIntro` and `dale1a`-`g` aren't needed. Dale's speaker is `silent` (no blips).

**Report 2 (Dec 21):** Linda Price's take, `public/audio/sfx/news2.mp3` (35.06 s; music under it; the last 1.5 s a
fade, not cut), played whole by `news.report2` from its title card, timed to Aaron's timestamps. Her speaker `linda`
is silent.

**The aliens' Western (Dec 21):** the narrator and his music in one take, `public/audio/sfx/western.mp3` (88.03 s), played whole
by `western.finale` (Part One's last scene), timed to Aaron's timestamps (docs/NEWS_PLAN.md). Speaker `western`, silent.

What worked in Suno's Speech mode (Aaron's 20 downloads a month: preview free, download only the keeper): the lines as
one script, `[Pause]` between them, and a Tone with energy (the first, "measured and reassuring", came out robotic):
*An upbeat, energetic American local TV morning news anchor in his fifties, live on air in 2003. Bright, confident and
polished, with a smile in his voice. Punchy, natural delivery with lively pitch and strong emphasis on key words, like
a seasoned showman who loves the camera. Warm baritone.* Punctuation steers it ("Good morning!", "um..." for the
stumble). Advanced: Vocal Gender male, Background music off, Variety up a step.

---

## The radio between the songs (Dec 22; not made yet)

Four spots in one Suno take: the script, the settings and where the file goes are in docs/RADIO_SPOTS.md.

---

## The mega night's dead (Dec 22; placeholders, synthesized)

- `shieldKnock`: a round stopped by a riot shield: a dull, dead knock on thick plastic (not a ring: that's `helmetPing`).
  A few takes. Very short.
- `emberGather`: the witch's green fire gathering in a thrower's hands, 1.7 s, rising to the throw: a sour breath with a
  crackle in it. It's his warning, from up to 90 m off.
- `emberBurst`: it lands: a soft, heavy whump, then two or three seconds of it burning.

Borrowed for now: the throw is `witchHex`; the Hollow is the mutant's (`mutantGroan`, `mutantWindup`; `mutantSlam` for
its footfalls and its fall), with `fenceHit`, `breach` and `carCrash` as the panel goes. Worth its own later: one long,
low, hollow moan (air drawn through an empty chest).

---

## Later: guns and hits (not yet)

`rifle`, `shotgun`, `pump`, `pistol`, `reload`, `loaded`, `empty`, `swing`, `shovelHit`,
`flesh` (x3), `headshot`, `impact` (x2), `hurt` (x2); and the gas station's `door`,
`battery`, `radioStatic`, `gasHiss`, `explosion`, `denied`, `pickup`, `paper`; and Earl's
scanner voice (`voice/gas.scanner.1`, `1b`, `1c`). Prompts for these to follow when we get to them.
