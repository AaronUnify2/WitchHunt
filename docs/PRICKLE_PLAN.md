# The prickle zombie: the plan

*Dec 22. Aaron: "Could you go ahead and redo the mutant zombie next with the spikes on him? Now my son calls this the prickle zombie. So I think we should lean into the prickle side of things, especially because we have the Hollow now, who is kind of a big tank as well."*
The art is `docs/concept-art/mutant-2.jpg`. In the code it stays `mutant`. **Built Dec 23, all A (his picks: "All in", and "Yes, Junie names him"). "As built" is at the end.**

## What the art has that ours doesn't

| | The art | Ours now |
|---|---|---|
| **The body** | A wasted, muscled man's body, leaning into its stride | Balloon shapes joined at the belt, stood straight |
| **The arm** | Boulder shoulder, swollen forearm and a club of a fist, lumpy brown hide | A plain sausage with a ball on the end |
| **The prickles** | Ivory, thick at the root, breaking out through torn hide; about twenty | A dozen thin cones, most of them on the crown |
| **The face** | Small, bald, sunk between the shoulders: white eyes, a skull's nose, a snarl | Hardly to be seen |
| **The skin** | Blotched, bruised, bloody, wet in the wound | One flat green |

## Two big ones, told apart

| | The Hollow | The prickle zombie |
|---|---|---|
| **Seen from far off** | Twice a man's height, thin, smooth, stooped | Broad and lopsided, bristling all down one side |
| **Its chest** | Nothing in it: black, you can see through to the spine | Full: red meat behind bare ribs |
| **It wants** | The fence. Slow, and nothing puts it off | Tom. Quick, leaping, charging |
| **The answer** | Bring it down before it gets to the wire | Get behind something when it bristles, then go for its back |

## The plan (third draft)

1. **The body**, sculpted ahead of time in the people's workshop (`tools/people/`) from the picture, on the skeleton it has now, so every move, cutscene and hit still lines up. Its sore red back stays: that's still where to shoot it.
2. **The prickles are real things on it**, not part of the skin: the picture's twenty big ones, and forty or so smaller down its spine and its bad side. They lie back as it walks and **stand up when it's angry**.
3. **They break off.** Shoot the bad arm and prickles snap away, so it looks more and more beaten. No bar needed.
4. **It throws them** (new; between about 6 and 16 m, where it now only leaps or walks). It stops, hunches, every prickle stands up and **rattles** for most of a second; then it whips the arm round and a fan of them flies. They stick in trees, cars, walls and the ground, and stay a while. Anything solid stops them, and so does the shield. The arm's bare afterwards, and it can't throw again till they've grown back (about 12 s), which you can see.
5. **Keep your hands off:** hit it with the shovel from the front and the prickles hurt Tom a little. From behind, on the bare sore back, they don't.
6. **The gas station's one**, the first he meets, doesn't throw in the shop's aisles, where there's no getting out of the way. Out on the forecourt it does.
7. **Light and weight.** The soft torch on its skin, as the men in black have now. One draw call for the body and one for every prickle on all of them together. Its files come after the game's up, and the old body stands in till they have (what went wrong with the Pile).

## What the critique changed

- *First draft:* the look only. Beside the Hollow it would still be "another big one that hits hard". **So** the prickles do something.
- *First draft:* the spin throws prickles all round as well. Two moves throwing them, and no safe place in either. **So** one move throws them, and it always looks and sounds the same first.
- *Second draft:* prickles as armour, with bullets bouncing off the bad arm. He'd read that as the gun not working. **So** they break off instead: every hit shows.
- *Second draft:* a poison, or slowing him down when one hits. That would need explaining on screen. **So** it's a sharp thing that hurts, and nothing else.
- *Second draft:* extra damage while the arm's bare. A second weak spot to teach, when the red back is there already. **So** bare only means it can't throw.
- *Third draft:* sidestepping a fan is hard with one hand. **So** they fly slowly enough to see (about 16 m/s), aimed where he was when it whipped round, and any tree will do.

## His picks

1. **How far the prickles go in the fight.** A (recommended): it throws them, they break off, and they hurt if you punch it from the front. B: it throws them and they break off, but they don't hurt to touch. C: the new look only, the fight as it is.
2. **Does Junie name it?** Her line at the monitors now is "The big one has a soft spot on its back. It glows." A (recommended): "The prickle one has a soft spot on its back. It glows." B: leave her line as it is.

## As built (Dec 23)

- **The body:** `tools/people/prickle.py` → `public/people/prickle.bin/.webp`, on `mutantModel.js`'s skeleton. `MutantRenderer` puts it on when its file comes (`people.js`, `LATER`); the old model stands in till then. It stoops (`config.mutant.look.stoop`).
- **The prickles:** 67, where the body's file says; drawn by `render/prickles.js`, one draw call for all of them on, flying, stuck and lying about. Calm they lie back; after him they lift; throwing they stand right up and rattle.
- **What they do:** `ai/prickles.js`. Thrown by the move `throw` (`ai/mutantMoves.js`; `config.mutant.moves.throw`): 5.5 to 17 m, 0.95 s of rattle, seven in a fan at 16 m/s, 11 damage each, one or two of them hitting a man who stands still. Grown back in 11 s. In flight and after: `combat/FlyingPrickles.js`.
- **Shot off:** one for every 22 damage, the nearest to the hit. Every six gone, one fewer thrown (never under three).
- **Touch:** 4 damage a swing from the front (`config.mutant.prickles.touch`); nothing from behind.
- **It never throws** in the shop, underground, or at him up the tower.
- **Hit where it's drawn:** stooping put its head 0.6 m in front of its shoulders, so its hit shape has a head of its own there (`config.mutant.headAt`, `combat/hitscan.js`), and its sore's is 13 cm higher.
