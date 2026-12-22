# The Pile, rebuilt to Aaron's concept art: the plan

*Dec 22. Aaron: "turn your attention to the pile, i've uploaded some conce0t art that we got close too but didn't quite reach. Want to take a shot at achieving the vision?"*
The art is `docs/concept-art/pile-eyes.jpg`. **Built, Dec 22** ("go with all your picks and build the pile": 1A, 2A, 3A). The fight itself (attacks, damage, health, the charges, 30 bodies) is as it was. What was built is at the end.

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

## His picks: all three A

1. **How it gets about.** A (recommended): as in this picture, no great legs: the people under it carry it, long tendrils plant and haul, and fling it up for its leap. B: keep the four great legs from his other
   picture (`pile-legs.jpg`), remade smooth and gnarled.
2. **The air.** A (recommended): as it climbs out, the morning goes dark and the fog closes in on the tunnel road, one army lamp burning behind it; it lifts when the Pile dies. B: leave the grey morning.
3. **The red eye.** A (recommended): five yellow-green eyes as in the picture; the red one opens in the wound only after a charge goes off in it, so red means shoot here. B: always showing, as now.

## As built

- **The people** (`tools/people/townsfolk.py`, `public/people/pile1..6`, `render/pileBodies.js`): six bodies, not eight (a man in a jumper, a gaunt one barefoot, an older one in a beanie, two women, a soldier), their
  tops dyed twelve colours, so no two together match. Every body's bones go into one texture, so all thirty are six draw calls. Eleven poses, each moving between two ends.
- **The heap** (`tools/people/pileheap.py`, `render/pileParts.js` `PileHeap`): 56 people half sunk in it, the wound, and the thirty places the bodies stand, sit, cling, hang and carry it from (`seats`, in the file). As
  bodies go it shrinks and the meat shows. **`EYES` there and `config.pile.seams.at` must match** (a test checks), or shots at the eyes miss.
- **The eyes** (`PileEyes`): five on him, blinking one at a time; the sixth, the red one, is a shut lid until a charge goes off. They dim a little close to, so the slits stay readable.
- **The tendrils** (`PileTendrils`): one draw call. Four planted, stepping (`drawHaul`), four waving, and the working ones.
- **It faces Tom:** `Pile.face` comes round to him at `config.pile.turn`, so the wound, the eyes and the charge are always his side.
- **The air** (`render/gloom.js`, `config.tunnel.gloom`): dark and fog over 5 s from the moment it breaks the ground, 9 s to lift. The post's own street lamps die, so the one lamp behind it is the only light.
- **No new lights.** Its eyes' green, the lamp's edge and the torch cap are worked out in its own materials (`PileShade`), and so is a little grey light from all round (`look.fill`), so it can be seen with the torch off.
- **The cost** (headless; not measured on the tablet): its people, heap, eyes and tendrils are 13 to 15 draw calls and 127,000 triangles. The whole view is about 140 to 165 draw calls (it was 213 to 218) and 390,000 to 460,000 triangles
  (it was 337,000). Its people cast no shadows of their own; the heap and tendrils do.
