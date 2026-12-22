# Part One: the evaluation (Dec 22, 2026)

Aaron: a big evaluation first, broken down by category, of the low-hanging fruit that can be done without asking him; he confirms the
list, then it's all coded. **Reasonable effort against lots of things**, not a lot of effort on one.

How it was done: five read-throughs of the code (movement and weapons; enemies and nights; vehicles, places and saving; screens, options
and sound; story and text) and a look round Part One in frames at day, dusk, night and dawn. Each item was checked against the
decisions in DESIGN, OPEN_QUESTIONS and STATUS. **[seen]** = confirmed by running it or in a frame, or by reading the exact lines twice;
the rest are from one careful read, to be confirmed as each is built.

Size: **S** under about 40 lines, **M** a bit more, **L** the few big ones. Tick them off as they're done.

## 1. Bugs (first)

- [x] **B1. Night 1 can go dead after a reload** [seen]. S. Save during Night 1 (walking into a clearing does it), reload, and no waves,
  no camera six and no sigil until dawn: `phase:night` is never sent again (`Game.applySave`, as dusk's is). Send it; a test.
- [x] **B2. Night 2 can be lost after it's been won** [seen]. S. The moment it ends, a leftover zombie in the comms room counts as an overrun again: THE STATION FELL. The guard
  stays up till the scene after it's finished, and what's left inside the wire goes back into the ground.
- [x] **B3. Stretched zombies** [seen]. S. Kill a Screamer mid-strike and the next zombie to use its place is up to 30% too tall, its head above where shots land.
- [x] **B4. Five guns make no sound when fired** [seen]. S. The hunting rifle and the pistol in Part One; the SMG, thermal rifle and auto shotgun
  after it. `Sfx` has recipes only for `rifle` and `shotgun`. A recipe each, and a test that every gun has one.
- [x] **B5. The quad keeps Tom's last look speed and zoom.** S. Mount with a zombie near the crosshair and the look stays at under half speed for the
  whole ride; mount while aiming and the view stays zoomed. `Weapons.holster()` as he gets on.
- [x] **B6. The shovel hits through walls and from the top of the tower** [seen]. S. `meleeTarget` ignores height and walls.
- [x] **B7. The outpost's hint names the wrong button** [seen]. S. "Y: the hunting rifle" fires a flare. It's RB.
- [x] **B8. The quad's engine drones on while paused** [seen]. S.
- [x] **B9. The campground fight can stall.** S. It waits for every last zombie with no marker and no timeout. Star the nearest one; a 150 s
  timeout, as Night 1 has.
- [x] **B10. The wrong objective after retrying from dusk on Day 1.** S. "Go inside. Junie wants to talk to you", and she doesn't.
- [x] **B11. The tunnel's collapse can be found on Day 2,** a day before Ellen sends Tom to see. S. The oak across the road north stays till her call.
- [x] **B12. Messages run out behind the pause menu.** S. Toasts, hints and radio lines wait instead (`messagesHeld`).
- [x] **B13. "(draft)" is printed on papers and monitor cards** [seen]. S. 24 places.
- [x] **B14. The dead pilot is LT. D. HALE** [seen], Tom's surname. S. LT. D. KEANE.
- [x] **B15. Wyatt calls his father "Tom"** in two alarm lines [seen]. S.
- [x] **B16. Junie's Screamer tip is out of date.** S. Hitting it no longer stops the scream.
- [x] **B17. Earl's scanner calls "Checkpoint Two"** [seen]; the outpost is Checkpoint 7 everywhere else. S.
- [x] **B18. The store sign says 1971; Earl's diary opens it in 1989** [seen]. S.

## 2. Movement

- [x] **M1. The camera bobs twice as fast as the gun** [seen]. S. 4 a second walking, 6.5 sprinting; the gun steps at 1.8 and 2.3 (the pace
  Aaron asked for on the gun). One shared step.
- [x] **M2. Footsteps, and a landing.** M. Neither exists. Soft steps on that same beat, different on grass, dirt, boards and road, near silent crouched;
  a thud and a small dip on landing. (The dead hear Tom's steps already; the player can't.)
- [x] **M3. Early presses count.** S. A jump just before landing, a trigger pull just before the gun's ready, a reload during a swap: all dropped now.
- [x] **M4. Sprint feels like sprint.** S. The view eases about 6% wider; the gun lowers and tilts across, and snaps back to fire.
- [x] **M5. A stamina bar.** S. There's none: sprint just stops. A thin line under health, only while it isn't full; Tom's breath when it's gone.

## 3. Weapons and combat

- [x] **W1. Where a hit came from.** S-M. Every hit is the same red edge. A red arc on the side it came from; the edge's strength by the
  damage; greyer when the armour took it.
- [x] **W2. Low ammo.** S. The count turns amber at a quarter of a magazine, red at none.
- [x] **W3. The crosshair shows the gun's spread.** S. The rifle and the shotgun have the same one now.
- [x] **W4. A helmet stopped it.** S. A headshot on a helmet shows the ordinary hit marker; a grey one.
- [x] **W5. Aiming slows the look a little** on the rifle and shotgun, by how far they zoom. S. Only scopes do now.
- [x] **W6. Aim assist lets go when it should.** S. Off with the shovel out, off while sprinting (it halves turning as Tom flees), and no pull toward
  zombies he can't see behind a wall. Its strength unchanged.
- [x] **W7. Aim cancels a shotgun reload** once a shell's in. S. Up to 2.2 s of nothing now.
- [x] **W8. The shovel strikes what's there.** S. A clank and dust on a tree, wall or car.
- [x] **W9. Healing answers.** S. "Health is full" / "Nothing to heal with"; a reminder of the button when Tom's badly hurt.
- [x] **W10. The gun trails the view slightly** as he turns. S.
- [x] **W11. Spent cases** thrown from the rifle and shotgun. S.
- [x] **W12. Controller rumble,** if the tablet's browser has it: shots, hits, explosions, a mutant's slam. S. Off switch in the settings.

## 4. Enemies

- [x] **E1. The dead make a sound as they swing.** S. The half second before a swipe is silent, and so are a mutant's slam and backhand. A short growl, close up
  only and sparingly (he had the enemies quietened).
- [x] **E2. A zombie that's shot comes for him.** S. One that's hit but not killed can stroll on now if the noise alone didn't turn it.
- [x] **E3. Swipes don't land through walls.** S.
- [x] **E4. Walking backwards doesn't beat every ordinary zombie.** S. They stop dead to swing and Tom's already out of reach. A step in as they swing. *Slightly harder.*
- [x] **E5. The outpost's soldiers climb up** instead of popping into view on their feet. S.
- [x] **E6. The grey's shots can be seen,** and its arcs stop at the wreck instead of passing through it. S.
- [x] **E7. The Pile's wind-ups can be heard.** S.
- [x] **E8. The Hanged show why they won't die.** S-M. Shots only hurt them; the hearts keep them up, and nothing says so. A green pulse climbs the rope as one
  heals, and an open heart beats aloud. The hearts still aren't lit from outside.
- [x] **E9. The dead under the home tower go for the fence** instead of milling below him to be shot. S. (The outpost's tower stays as it is: that's meant.)

## 5. Nights and the station

- [x] **N1. A breach at home can't be missed.** S. It's a small message and a sound that dies at 35 m, with the far fence 56 m off. "EAST FENCE DOWN" with an arrow for 5 s, and the sound carries.
- [x] **N2. Night 2's second mutant announces itself.** S. A roar from the trees; it just turns up now.
- [x] **N3. A dead fence lasts longer.** S. Ten zombies take a panel down in about 6 s with the power off; his note on it says "an evening, not minutes". Their claws at 40% on defences.
  *Easier on Nights 1 and 2.*

## 6. Vehicles (the quad)

- [x] **V1. Triggers drive it.** S. RT gas, LT brake and reverse, as well as the stick.
- [x] **V2. Its controls line only the first two times** he gets on. S.
- [x] **V3. The view leans and widens with speed,** and dust or wet leaves come off the back wheels. S-M.

## 7. Places, flow and saving

- [x] **P1. Pause when the controller drops or the app's put away,** and the sound stops. S. The dead keep coming now.
- [x] **P2. New Run asks twice** before it wipes a save (and B on the death screen). S. "This erases your saved run. Press again."
- [x] **P3. The full map fits Part One.** M. The opening area is a sixth of the screen's width; it zooms to it until the checkpoint's crossed.
- [x] **P4. A retry never starts empty.** S. A floor of about 10 rifle rounds and 6 shells for guns he owns.
- [x] **P5. A way out during Day 1 and Night 1.** S. "Quit to menu: continue from (place)", now those saves exist.
- [x] **P6. The signs at unbuilt clearings** say "Sigil ground (placeholder)" and "Story beat 9: built in M13" [seen]. S. Plain Forest Service signs.
- [x] **P7. The pause menu says where things stand:** day, time and the current objective. S.

## 8. Graphics

- [x] **G1. The zombies, redrawn** [seen]. L, **the best value on this list.** Still sprites, still the palette swap, one draw call, the same sheet.
  But the drawing is a trapezium with a head floating over it: no neck, no shoulders, no feet, straight legs, and from the front the reaching arms are two circles on
  its chest. After his concept art (`zombie-1`, `zombie-2-police`, `zombies-crowd`): a neck and sloped shoulders, a hunch, bent elbows and fingers, knees, boots, folds and
  torn cloth, sunken eyes and a slack jaw, a dragging walk. Every variant gets it, since they share the figure.
- [x] **G2. Tom's hands on the guns** [seen]. M. They float; his concept art has hands. Forearms in the ranger's sleeves on the rifle, shotgun, pistol, hunting rifle and shovel.
- [ ] **G3. The forest floor.** M. Tufts of grass, ferns, twigs and leaf clumps near Tom, one draw call, bent by the same wind, thinning into the fog. Counted by the quality preset.
- [ ] **G4. Blood on the ground.** S. None now: a stain spreading under the fallen, spots behind a shot, fading as the bodies go.
- [ ] **G5. Autumn leaves coming down** by day, more in a gust. S.
- [ ] **G6. The gusts move the trees.** S. The gust sound plays and nothing stirs; the wind in the trees' shader rises with it.
- [ ] **G7. Clouds.** S. The sky's a plain gradient: thin moving cloud by day, across the moon by night.
- [ ] **G8. Breath in the cold** at night and dawn: Tom's, faintly. S.
- [ ] **G9. Pale things under the torch** (the bleaching just fixed on the family): a check of the other people and props up close. S.

## 9. Story and text (no new lines; those are below, for him)

- [x] **T1. American words** where characters and prompts slip into Australian and British: torch, bonnet, boot (of a car), flat battery, "round the". S. About 30 strings; "quad bike" stays.
- [x] **T2. "The dead", not "zombies" or "put down",** in the watch and the dawn report, as the story says it. S.
- [x] **T3. Two spoilers in the objectives.** S. "Something's in the dead oak" gives away the Mothman before he's seen; "the turret is at the Car Armory".
- [x] **T4. Why go south at night.** S. The objective only says to go. "The checkpoint is open. Go south and find the plane. Someone may be alive in it."
- [x] **T5. "I won't miss this time" lost its setup** in the dialogue cut. S. One line on the lever-action's card: Earl let Wyatt shoot it once, at a can on a post. He missed.
- [x] **T6. Button names match what's in his hands** in the goals, the ledger and the weapon cross. S. "(D-pad down)" shows on a keyboard.

## 10. Screens and options

- [x] **U1. A settings screen** in the pause and main menus ("coming later" now). M. Look speed, invert, field of view, brightness, sound and music volume, subtitle
  size, camera shake and bob, aim assist strength, rumble, quality. Kept between runs.
- [x] **U2. One-handed options** in it, all off by default. M. **Aim: hold or tap. Tap instead of hold** for every "Hold X". **Auto-sprint** after a moment's walking. **Hold to keep firing** on
  the rifle and shotgun. **Look steering**: walking turns the view gently, so one stick gets Tom about.
- [x] **U3. Subtitles clear of the health bar and the kit line** [seen]. S.
- [x] **U4. The messages at the top stop overlapping** [seen]. S-M. One column in the middle for toasts, hints and alerts; the objective keeps the left.
- [x] **U5. The time of day under the minimap.** S. DESIGN wants it always shown; it isn't outdoors.
- [x] **U6. A controls page** for the controller and the keyboard; the title stops listing the debug menu. S-M.
- [x] **U7. Small text up a size** (the objective's label is about 11 px). The kit line hides what he has none of. S.

## 11. Sound (synthesised here; nothing for him to record)

- [x] **A1. Far sounds sound far.** S. Only quieter now: they lose their top end with distance, behind him, and through walls.
- [x] **A2. Voices first.** S. Music and the forest dip while a line's on screen; a limiter so a big fight can't crackle.
- [x] **A3. A heartbeat** when Tom's badly hurt. S.
- [x] **A4. Menus, map and ledger** make small sounds. S.
- [x] **A5. A low night bed** until his own night music exists. S. `night.mp3` is wired up but missing, so nights have no music at all.

## For Aaron (not in the confirm-and-go list)

- **New family lines** (he likes to talk dialogue first). Nobody speaks when Tom's badly hurt, and Wyatt can never be talked to at home. Seven optional short lines are drafted below.
- **Rain** on one of the days or nights: a mood decision.
- **Levels** of the new sounds: they'll need his ear.

| Who, when | Draft |
|---|---|
| Ellen, home, Night 1 | "They were dead before you shot them, Tom. Remember that." |
| Wyatt, home, Night 1 | "I counted the rounds twice, Dad. It isn't enough." |
| Junie, home, after the witch at the gas station | "She looked right at you, Dad. Does she know where we live?" |
| Ellen, home, after Earl | "Every week I bought gas from Earl, and I never asked him what he'd seen." |
| Wyatt, home, after Night 2 | "I keep counting the ones I hit. Some of them had name tags." |
| Junie, radio, Tom badly hurt (once) | "Dad? You're breathing wrong." |
| Ellen, home, Tom hurt | "Sit down, Tom. Let me see it." |
