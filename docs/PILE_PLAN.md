# The Pile, rebuilt to Aaron's concept art: the plan

*Dec 22. Aaron: "turn your attention to the pile, i've uploaded some conce0t art that we got close too but didn't quite reach. Want to take a shot at achieving the vision?"*
The art is `docs/concept-art/pile-eyes.jpg`. **Not built: waiting on his three picks (below).** The fight itself (attacks, damage, health, the charges, 30 bodies) stays as it is, whichever he picks.

## What the art has that ours doesn't

| | The art | Ours now |
|---|---|---|
| **The people** | Solid, in their own coloured clothes, standing on it, reaching, holding on to each other | Flat sprites, near black, few of them to be seen |
| **The shape** | A heap as wide as the road with a ragged skyline, its foot on the ground | A round ball held up high |
| **The meat** | One torn wound: wet folds with depth, green light down inside it | Seven smooth red balls |
| **The eyes** | Five round, glowing, different sizes, close together, off centre | Flat slits in an even ring |
| **The tendrils** | Smooth and thick, swelling and tapering, an ivory spear at the tip | Thin, bending at hard corners |
| **The light** | Dark fog, one lamp behind it, its green pooled on the wet road | Grey morning |

## The plan (third draft)

1. **The people.** Six to eight made ahead of time in the people's workshop (`tools/people/`), small enough to have thirty: townsfolk mostly, a few soldiers, grey-skinned, dusted with rubble. Each saved in
   several poses (standing and reaching, clutching the next one, hanging, crawling, carrying from beneath) with the pose moving between two ends, so arms reach and hands grab. Instanced: one draw call a model.
2. **The heap.** Sculpted ahead of time: backs, arms and faces half sunk in it so it's solid with people between the thirty. The wound on its front: wet folds, a hollow, green down inside.
3. **The eyes.** Round, lit from inside, a slit in each, no two the same size, turning together to follow Tom.
4. **The tendrils.** One smooth curved tube each, bent in the shader: swelling at the root, an ivory spear at the tip.
5. **Its light.** The light it already has, brighter, and a green pool on the road (as the mega night's red one). No new lights.
6. **The mega night's Pile** gets the same body, with its red heart as now.
7. **After:** `pile.emerge` framed again for the new shape; what a shot can hit moved to match what's seen; before and after pictures; measured against the old one for the tablet.

## What the critique changed

- *First draft:* the family's models used as they are. Thirty of them is half a million triangles. **So** small bodies of their own.
- *First draft:* bodies stood still. It would look like a statue. **So** each pose moves between two ends.
- *Second draft:* all 3D. He wants zombies kept as sprites. **So** they're solid only while they're on it and in the air; as one lands and gets up it's the usual zombie, under the dust of its fall.
- *Second draft:* the extra people sunk in the heap would hide the count going down. **So** those are only backs and arms, dark, deep in it; the thirty in coloured clothes are the count, one for one, and the heap
  shrinks and its meat shows as they go.
- *Second draft:* the look only. The eyes are weak spots and the meat is what he shoots at. **So** `Pile.eyeSpots`, the mass and the charge's place all come from the new shape, and the tests check they line up.

## His picks

1. **How it gets about.** A (recommended): as in this picture, no great legs: the people under it carry it, long tendrils plant and haul, and fling it up for its leap. B: keep the four great legs from his other
   picture (`pile-legs.jpg`), remade smooth and gnarled.
2. **The air.** A (recommended): as it climbs out, the morning goes dark and the fog closes in on the tunnel road, one army lamp burning behind it; it lifts when the Pile dies. B: leave the grey morning.
3. **The red eye.** A (recommended): five yellow-green eyes as in the picture; the red one opens in the wound only after a charge goes off in it, so red means shoot here. B: always showing, as now.
