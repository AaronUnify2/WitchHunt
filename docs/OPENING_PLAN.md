# The opening, upgrade pass (Dec 21; script locked by Aaron; built Dec 22; his two voice takes in, Jan 2)

**Aaron's picks:** both scenes (`opening.coldOpen`, `opening.wake`); the last camera shows just the trees; something answers on
the radio; **dread, no jokes** ("the game itself plays it straight").

**What's wrong now:** Ground Zero goes wrong before we know what right looks like (6 s, one camera, nobody speaks, the
CLASSIFIED stamp across the portal). In the waking, "emergency" is said three times (radio, monitors, Ellen), the radio is
silent text over placeholder sounds, Ellen's line sits about 10 s on one still face, and the end's fade moves everyone.

**The idea:** one voice joins the two scenes. The technician we hear lose the portal is the man on the emergency band when Tom
wakes; and something out there has already learned to talk like him (the Caller, planted long before it uses Tom's voice).

## 1. Ground Zero (about 24 s; government CCTV, 02:06)

| # | Camera | Picture | The technician (PA) |
|---|---|---|---|
| 1 | CAM 02, the crater, wide | Floodlights, cables, trucks; four agents stood round the ring, still. The ring dark, then it lights: steady blue. | "Site GZ control. Test forty-one. The field is open." |
| 2 | CAM 01, the platform, close | The blue turning slowly. An agent's back, near the lens, his coat stirring. | "Holding steady." |
| 3 | CAM 01 | A thread of green in the middle. The agent leans in to look. | "Wait. That isn't us." |
| 4 | CAM 02 | Green spreading. The agents step back. | "Shut it down. Shut it down." |
| 5 | CAM 03, the generator | A man throws the breaker. The floodlights go out, bank by bank. The green light stays on his face. | "Power is off." |
| 6 | CAM 02, no floodlights | The ring, all green, the only light there is. Nobody moves. The hum drops to almost nothing. | "It's still open." |
| 7 | CAM 01 | The surge, the shriek. The agent's gone from the frame. | "Get away from it! Get them away from..." |
| 8 | CAM 01, 02, 03 | Each camera whites out and dies, one after another. | |
| 9 | CAM 04, the treeline | The trees, lit green from behind us. No sound. Two seconds. Then every branch leans toward the light. The feed dies. | |

## 2. Tom wakes (about 28 s; first person, 07:00)

| # | Picture | Sound |
|---|---|---|
| 1 | Black. | The last feed's static becomes the radio's. The technician, faint, worn out: "This is Site GZ. Is anyone there?" |
| 2 | Tom's eyes open. Ellen's back, the desk lamp. She's gone still. | |
| 3 | Past her: the three monitors, SHELTER IN PLACE (the only place it's said now). Then the kids asleep against the wall. | "Please. Is anyone there?" |
| 4 | Back to Ellen. She picks up the microphone to answer him. | |
| 5 | Close on her hand, the button not yet pressed. | The same voice, too slow, too close: "Is anyone there?" |
| 6 | She doesn't press it. | The technician: "Who is this?" Then the other: "Who is this?" |
| 7 | She switches it off. The squeal; Junie wakes, and Wyatt puts an arm round her. | The hiss cut dead. |
| 8 | Ellen turns to Tom. | "Tom. Wake up." "Something's happened at the facility." |
| 9 | Her hand on the dead phone; the kids getting up behind her. | "I tried my old lab line. Nothing. Every channel's static except the emergency band." |
| 10 | Tom stands, and the player has him: no fade, everyone where they are. | "Climb the tower, Tom. Tell me what's out there." |

Locked (Aaron): Ellen never says what she heard, then or later; the technician's last line at Ground Zero is cut off mid-sentence. Her words are unchanged, only split across the shots.

## The take (one Suno speech download; `public/audio/sfx/opening1.mp3`)

Everything the technician says, in order, music off. With silence between the lines they're cut apart here and placed one by one,
so no timestamps are needed and Suno's pacing doesn't matter. The "other" voice is made here from his own "Is anyone there?" and
"Who is this?" (slower, closer, slightly wrong).

Script: Site GZ control. Test forty-one. The field is open. [Pause] Holding steady. [Pause] Wait. That isn't us. [Pause] Shut it down.
Shut it down! [Pause] Power is off. [Pause] It's still open. [Pause] Get away from it! Get them away from it! [Long pause] This is Site GZ. Is
anyone there? [Pause] Please. Is anyone there? [Pause] Who is this?

(He says "from it!" whole; the surge cuts him off in the edit.)

**Jan 2: two takes (Aaron's idea): the man, and the Caller saying the exact same lines**, to stitch together. Song mode, Weirdness low,
Style Influence high. Both asked for clean and dry: the radio's put on here. Lines in order with silence between, so no timestamps.
- `opening1.mp3`, the technician: the script above, "Who is this?" twice (wary, then scared).
- `opening2.mp3`, the Caller, made from a Persona of the first so it's the same man: "This is Site GZ. Is anyone there? / Please. Is anyone
  there? / Is anyone... there? / Who is this? / Who... is this?" Too slow, too calm, too close.
- If the two voices don't match, the Caller's made from the man's own lines, as first planned. The scene as it stands uses two of the
  Caller's lines (`opening.gz.3`, `.5`); with all of them recorded it could copy more of him (ask him once it's in).

**If Suno can't do it:** (1) music under him: ask again with the music off, or use it for Ground Zero only (the hum covers it) and
get the radio lines clean another way; (2) the wrong mood in the last lines: a second script of only those three; (3) Aaron, or anyone,
records the ten lines on a phone: the PA and radio treatment hides the room and the microphone; (4) no voice: subtitles with the
PA's crackle, and the other voice's lines as text a beat too slow. The scene's built so any of these drops in.

## As built (Dec 22; subtitles and blips for now, Aaron: "go ahead and build it all using subtitles")

- **Ground Zero, 23.6 s** (`opening.coldOpen`; 27.5 till Dec 25, when the training film went before it and cuts straight in). Its set is `render/siteGZ.js` (actor kind `site`): the pad, four floodlight masts, blast
  walls, trucks, cables, the generator and its breaker. Its light is worked out in the materials (no three.js lights added, so
  no hitch): four floods that die one by one, and the ring's, blue to green, on faces and concrete, with the men's shadows thrown
  away from it. The treeline (CAM 04) is the game's own trees on bending cards, 420 m up out of the world's sight.
  `site` events: `flood` [4], `lever`, `lean`, `seconds`. The clearing's signpost is hidden while it plays.
- **Tom wakes, 30.7 s** (`opening.wake`). The technician is `gzRadio`; the other is `gzOther`: the same name and colour on purpose,
  lower, typed at 8 letters a second (a line's new `rate`), opening on the Caller's breath in place of the crackle. The
  microphone is held by a bone (an actor's `hold`). The phone's off its hook on the desk for good.
- **No fade:** the station's own family take the scene's places as it ends (`FirstDay.placeOpeningFamily`, `openingSpots`), Ellen in her
  chair (which now turns with whoever's in it), and keep them till Tom's out of the cabin (`FamilyStations.release`). The alert
  stays on the monitors till the tower's view (`keep`). The torch dims on the family's faces up close (`Station.familyGlare`).
- **Placeholder sounds** still synthesised: `breaker`, `lampOut`, `treesLean`, `bandStatic`, `bandSqueal`, `radioClick` (docs/AUDIO_CUES.md).

## His voices in (Jan 2, 2027)

- **The takes** are kept whole in `tools/cutscenes/takes/` (not in `public/`, so nobody downloads them). `tools/cutscenes/opening_voice.py`
  cuts them line by line, treats each for where it's heard, and writes one file, `public/audio/sfx/gzVoice.mp3` (395 kB), every line in a
  place of its own; it prints each line's offset for the scenes' `sfx` events. A new take: find the words' times again, edit `LINES`, run it.
- **Ground Zero** (now 24.2 s): a loudspeaker on a pole, with the blast walls' slap and the trees' tail. Suno's long gaps in the first line are
  closed; the first camera's shot is 0.55 s longer for it. "Get them away from" is cut dead as the first camera dies (19.5).
- **The radio:** the man narrow, worn and fading (he comes in clearer as she listens), a squelch at either end. The Caller has no hiss, no
  carrier and all of its voice: too near. Its take was higher than the man's (about 115-160 Hz to his 92), so each line is brought down
  to about his, its mouth's shape kept, and slowed to 0.9; a second of it runs a hair behind and a hair flat.
- **The exchange** (`opening.wake`, now 34.5 s): "This is Site GZ. Is anyone there?" / "Please. Is anyone there?" / *"Please. Is anyone there?"* /
  "Who is this?" / *"Who is this?"* / "Who is this?" / *"This is Site GZ. Is any..."*: asked who it is, it answers as him, and she switches
  it off mid-word. From its second line we creep in past her shoulder on the set's dial.
- Blips off for the three speakers (`silent`). The file is fetched with the training film's (`OPENING_VOICES`) and waited for on a slow line
  (`cutscenes.longSound`).
