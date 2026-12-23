# The aliens: the plan

*Dec 23. Aaron: "And after that, do you want to redo the 3D models for... the alien? The aliens are also a little bit off."*
The art is `docs/concept-art/grey-alien-2.jpg` (the target), `grey-alien.jpg`, and the two in `mothership-workshop.jpg`. **His picks (Dec 23): all A. Built ("As built", at the end); on the branch, waiting for his yes for main.**

## What's off

| | The art | Ours now |
|---|---|---|
| **Skin** | Thin, freckled, creased, veined; ribs and collarbones pushing at it | One flat beige |
| **Face** | Heavy lids, a brow, cheekbones, a small sour mouth | Two black ovals and a line stuck on a ball |
| **Eyes** | Wet and deep, a little blue in them | Flat black |
| **Limbs** | Thin but real: elbows, knobbly knees, shins, bare feet with toes | Broom handles; feet like pegs |
| **Hands** | Long clever fingers, one up at its chin | A rake |
| **Clothes** | Made for it, seams and padding, a lit collar | Coloured tubes; a hat balanced on top |

## Where they are

| Who | Where | How many |
|---|---|---|
| The one at the crashed plane (a boss, seen close, in cutscenes) | Part One | 1 |
| The one in the resin | The outpost | 1 |
| Crew in purple suits | The ship's floor | 3 |
| Hat and bandana, then gun belt, then the whole outfit | Higher up the ship | 13 |
| Mechanics | The ship's workshop | 2 |
| The elite, in plate | The ship's top | 1 |
| Sheriff, the friendly one | The Car Armory | 1 |
| The actors | The Western, at the end of Part One | 3 sets |

## The plan (third draft)

1. **One body**, sculpted from the second picture in the people's workshop (`tools/people/grey.py`), on the skeleton it has now, so every pose, cutscene and hit still lines up. Real hands, real feet, ribs, a creased neck.
2. **The face is where the work goes.** Lids, brow, cheekbones, the small mouth. The eyes are wet: a glint that moves as you move, and a slow blink, seldom.
3. **No two quite alike.** Each has its own skin tone, freckles, height and length of head, from the one body, so eighteen aboard cost no more than now.
4. **Clothes made as clothes**, on the same body: the crew's suit with its lit piping, the mechanic's padded vest with the lit collar (his workshop picture), and the cowboys' hats, bandanas, leather waistcoats, belts, trousers and boots, worn and dusty.
5. **They hold real guns:** the game's own pistol and shotgun, in their hands properly, as the men in black do now.
6. **Sheriff gets his own look:** the white hat and tin star he was always meant to have.
7. **Lighter than now.** About half the triangles (they're 16,700 each today), one draw call each. The files come after the game's up, and the old ones stand in till then, as with the Pile.

## What the critique changed

- *First draft:* a new sculpt for each of the seven outfits. Seven chances to drift apart, and seven downloads. **So** one body, and clothes that go over it.
- *First draft:* the plane's one only, since it's the one seen closest. Then the ship would be full of the old ones, straight after. **So** all of them share the body from the start.
- *Second draft:* put the new ones in the Western as well. He loves that film as it is, and its actors are timed to the narrator to the tenth of a second. **So** the Western isn't touched.
- *Second draft:* mouths that move, brows that act. They never speak, and what's frightening is that you can't read them. **So** only the eyes and the tilt of the head.
- *Third draft:* making them scarier (taller, teeth). The picture is small, curious and wrong, holding a gun it doesn't understand. **So** nothing's added: same size, same moves.
- *Third draft:* the torch. Pale skin is what blazed white last time. **So** the soft torch from the first day, checked at 2, 4 and 8 metres.

## His picks

1. **The skin.** A (recommended): his second picture: warm, freckled, creased, wet dark eyes. B: his workshop picture: smoother and a cold blue-grey.
2. **The hats.** A (recommended): cut to fit their great heads, worn dead straight. B: human hats, too small, perched on top as now.
3. **Who.** A (recommended): all of them, the elite and Sheriff too. B: all but the elite, who stays as he is.

## As built (Dec 23)

- **One file for all of them** (`tools/people/grey.py` -> `public/people/grey.*`, 1 MB): the body, everything any of them wears, and the game's own pistol, pump shotgun and wrench in its fist. `src/render/greyBody.js` picks the pieces for each outfit (`WEAR`) and never draws the skin a coat hides. 9,000 to 14,300 triangles (they were 16,700), one draw call each.
- **Eyes:** wet, a glint that slides as the head turns; a slow blink, seldom and never together; narrowed along a barrel; screwed shut when it's hit; half shut when it's dead.
- **No two alike:** skin and head shape by each one's `seed` (`oneOf`). The one at the plane and Sheriff are the plain one.
- **In the torch** the light's held down instead of the paint (`torchSoft.js` `skin`), so ribs and freckles stay in the beam. The watch's green and the heat scope go by the picture too.
- **The elite** (`tools/people/elite.py`, 14,000 triangles): dark gunmetal plate with worn edges over a ribbed suit, seams of light that go out with its shield, lit eyes, the carbine in both hands, the one old leather gun belt.
- **The one in the resin** hangs curled, its arms drawn up, its eyes shut, and the amber lights it faintly.
- **Sheriff:** the white hat, the tin star, and no guns while he's locked up.
- **Put right on the way:** the ones off duty sat *inside* their sofas; the sofas are cut to their size now, and they get up a step clear of them. The old gun arm bent backwards when it aimed.
- The Western still has the old ones, as picked.
- The debug menu's Model viewer has *Grey alien* (Y: what it's wearing) and *The Marshal* (Y: its shield up or down).
