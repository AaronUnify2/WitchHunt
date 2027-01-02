# The dozer at Laurel Gap and the ute at the outpost: the plan

*Dec 27, 2026. Aaron: "I'm thinking I'm gonna take a little development pause once part 1's finished. So, could you put the ute with the turret in the outpost area as something the player can find and interact with there? And could you go ahead and put the bulldozer at the Laurel tunnel we might need to make it that you can push the debris out the way, go into the cave where the Mothman lives, but maybe you hit an invisible barrier, and we'll just say coming in part 2."*
**His picks (Dec 27): all A.** Their new models are in docs/VEHICLES_PLAN.md (the ute's is picked; the dozer keeps its own for now).

## What's there already

- The road north ends at the Laurel Gap tunnel. Just before the barrier, on the east side, is Bigfoot's cave, its mouth packed with brush that only a dozer's blade shifts, a piece at a time. In Part Two the Mothman has it. All of that works today; the dozer just isn't there till Part Two.
- He's at the tunnel on the morning of Day 3 (the witch, the Pile). Nothing else happens until the farm late that afternoon.
- The outpost's the last big fight of Part One. After it there's only the road to the plane, the Grey, and END OF PART ONE.
- The ute drives, and its gun works, but only from the debug menu before Part Four.

## The plan (third draft)

**The dozer (Day 3)**
1. It stands on the shoulder by the army's barrier: it's what they buried the tunnel with. The engine's still ticking over, a lamp on, the driver dead beside it. Nobody has to say it works.
2. Its nose points at the cave. The rock they pushed has slid down over the mouth with the brush, and there's black between the stones, and three big prints going in.
3. It's no use to him while the Pile's up. With the Pile dead: hold X, climb on, push it all out of the way.
4. He walks in with the torch. Rock, claw marks, then the egg room: the clutches glowing faintly, asleep. (That half of the cave gets proper walls: it's still a rough stand-in.)
5. Past the eggs he can't go on. Deep in the dark, two red eyes open and look at him. COMING IN PART TWO. They close. He walks back out.
6. The dozer's his for the rest of Part One, saved where he leaves it.

**The ute (the outpost)**
7. It's in the compound behind the barricade, where the soldiers were working on it: somebody's farm ute, plate steel welded on, a heavy gun in the tray. He can see it from the watchtower.
8. Once the outpost's clear: hold X, get in. It turns over, dies, turns over, catches, and every one of the dead for half a mile hears it. One last wave comes out of the trees, and he's on the gun.
9. Then it's his, for the road to the plane.
10. **Near the plane the engine cuts out and the lights die**, the ute's or the dozer's. That's what's always said to happen to cars near those things. He walks the last of it, and the Grey's fight stays the fight it is.

## What the critique changed

- *First draft:* a key, a dead battery and a box of tools for each. The game's done those. **So** the dozer's running and the ute just needs starting.
- *First draft:* a sign or a line from Wyatt telling him to use the dozer on the rocks. His rule: if it needs explaining, change it. **So** it's running, it's pointing at the rocks, and there's a hole behind them. The old message about the brush ("It would take a machine to shift this") goes.
- *Second draft:* the ute at the start of the outpost. The gun has no end of rounds; the soldiers and the cocoons would last a minute, and the creeping round he liked would be gone. **So** it comes after, with a fight made for it.
- *Second draft:* he drives the ute to the plane and shoots the Grey with it from the road. **So** the engines die.
- *Third draft:* an invisible wall in a cave is a wall in a video game. **So** something's looking at him when he reaches it. He'll see those eyes again that evening, in the oak at the farm.
- *Third draft:* Part Two gives him the dozer from the army's camp, and Part Four the ute from the Car Armory. **So** those stay as they are for now, and are looked at again when he's back from his pause (he may have both already by then).

## His picks

1. **When can you use the ute?** A (recommended): after the outpost's cleared. Starting it brings one last wave, and you're on the gun; then you drive it to the plane. B: from the start, to use on the soldiers. The outpost gets a lot easier.
2. **The end of the cave?** A (recommended): two red eyes open in the dark and look at you, then COMING IN PART TWO. B: just the wall and the words.
3. **The dozer afterwards?** A (recommended): it's yours for the rest of Part One. B: it stays at the tunnel.

He picked A for all three (Dec 27).

## Changed (Jan 2)

Aaron, after playing it: "It doesn't seem to be driving correctly, and when you jump in the Ute, after a moment it puts you on the turret... I think honestly we can skip that. Let's just let the player play with the Ute." **So** the bad starter, the last wave and being put on the gun are gone: it starts, and it's his. The engine dies nearer the plane than it did, and holding the stick back gets it going again to back out.

## As built (Dec 27)

- **The dozer:** as planned. The rubble is sixteen loose rocks and boughs that roll aside and stay where they end up (`data/laurelRubble.json`). An ammo crate by the dozer was moved: its prompt took the button.
- **The cave:** painted hands, soldiers and a deer wrapped and hung, the eggs. The eyes at about 3 seconds, the words at 6.
- **The ute:** nose toward the checkpoint, welding bottles, a cut plate on trestles, a drum, ammunition round it (`tools/rooms/utework.py`). The starter: turns over and dies, catches and dies, catches. Then groans from all round, and he's up at the gun; he can get down again if he likes.
- **The wave:** the first lot comes from where the gun's pointing, the next from the road, the next from behind, then all three.
- **Changed on the way:** the dead could walk into the parked ute and stand under the gun. Now they stop at its sides.
- **Near the plane:** the engine misses, the lamps going with it, for about 30 m; then it, the lamps, the radio and the clock are all dead and it rolls to a stop.
- **Left out:** towing the quad behind the dozer.
