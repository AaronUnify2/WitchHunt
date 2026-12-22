# The trail cam scenes: plan

**Built (Dec 22), with Aaron's picks: 1A (Earl walks back in dead and stands on his hatch) and 2A (the family say almost nothing).** PLAYTEST round 136, OPEN_QUESTIONS #1036-1039. What changed from the plan: the camera's light became a real lamp (Tom's torch's, lent), and the fifth at the plot is a dark shape against the lit branches, not a lit one.

Aaron, Dec 22: the trail cam cutscenes are "probably the weakest part of part one ... the rest of the game's come up in standard since they were made."
**Nothing here is built.** Three play in Part One: Night 1's (camera six), Earl's tape (camera four), and the family plot's (camera seven).

## What's wrong now (each played back frame by frame, Dec 22)

1. **You can't see anyone.** The witch and Earl are flat white shapes, burned out by the camera's own light. The sigil's glow is a white plate on the ground.
2. **She's tiny.** On Night 1 she's about a fifth of the picture's height, in the middle of a wide shot.
3. **Camera seven shows an empty field.** Watched from home, as it usually is, the willow and headstones aren't drawn (Tom's too far off for `FamilyPlot` to show them). She
   crosses bare grass with a grey box in it. A bug.
4. **Watched near dawn, camera seven is burned out white.** It plays at whatever time it happens to be. A bug.
5. **The two cameras disagree.** Night 1's feed and Earl's tape show the same moment, six minutes apart on their clocks. A bug.
6. **The family talk over the pictures.** Earl's tape has 81 words on it, and the last lines run on over an empty picture. Some of it's telling what could be shown.
7. **Fireflies and stars** burn out into big white balls.

## All three

- **The look:** the light turned down so faces, cloth and branches have shape; it falls off with distance; no fireflies, no stars; a sigil's glow is light in the grass.
- **The cameras come in close and low,** the way people strap them to trees. (Camera six and camera seven move in the world too, so they're where he finds them.)
- **Nothing moves on screen unless it means something.** Held pictures, a click, and something's different.
- **Near silent.** The click and the hiss. No whoosh when she moves: a trail cam wouldn't have it. Earl's is a tape, so it has a VCR's hum.
- **She's never clear for long.** Close, but in bursts: half a second of her, then the next picture.

## Night 1: camera six (about 18 s)

| | Picture | Words |
|---|---|---|
| 1 | The hatch, empty. Two seconds of nothing | Ellen: Tom, camera six. |
| 2 | *Click.* Two eyes at the treeline | |
| 3 | *Click.* She's standing halfway, looking at the lens | |
| 4 | *Click.* She's kneeling close to us, arms out over the dirt | Ellen: She's burying something. |
| 5 | Green comes up through the grass and lights her from underneath | |
| 6 | **A torch beam falls across her, from somewhere out of the picture.** She stops. Her head snaps round to it | Wyatt: What's she looking at? |
| 7 | *Click.* She's gone. The beam swings away through the trees and is gone too | |
| 8 | The glow, on its own. The dirt heaves, once | Junie: It's still glowing. |

The torch is Earl's, and nobody says so. The dirt only heaves, as now: a hand coming up would give away what the family work out on Day 2.

## Earl's tape: camera four (about 32 s)

| | Picture | Words |
|---|---|---|
| 1 | JUN 2003. Trees. Something goes by too fast to be anything | |
| 2 | AUG 2003. She's at the treeline, a long way back, standing | |
| 3 | SEP 2003. She's right in front of the camera | |
| 4 | OCT 2003, the same second as Night 1's. She's kneeling at the hatch. Earl walks in and stops. **She hasn't seen him** | Wyatt: That's Earl. |
| 5 | He looks back the way he came. He could go. **He lifts his torch and shines it on her** | |
| 6 | She turns, far too fast. He runs. She goes after him | |
| 7 | The hatch and the glow. Nobody | Junie: He ran the wrong way. That's away from the farm. |
| 8 | | Ellen: He knew that, Junie. |
| 9 | The clock jumps on three hours. **Earl walks back in, slowly, and stands on the hatch with his back to us.** He stays there. The tape ends | *Nobody says anything* |

- The three older pieces show what Ellen's longest line told ("He was filming her for months").
- The torch is the payoff for Night 1: Tom's already seen the light, and now he sees who was holding it and that he meant to.
- The end says why Tom found him where he did. How he died still isn't shown.
- Wyatt's last line goes: the family have worked out what the sigil does by then.

## The family plot: camera seven (about 12 s, no words)

Ellen's call before it stays ("The Pruitts' plot. She buried another").

| | Picture |
|---|---|
| 1 | The tree (Dec 22: the tall dead one; it was the willow). Four bodies hang in it. Only the branches move |
| 2 | *Click.* There are five |
| 3 | *Click.* The fifth has turned its head to look at us |
| 4 | *Click.* Four again. Under them, green comes up through the grass by the headstones |

It's the first time he sees the tree, the night before he has to walk up to it. If he's already been and cut any down, only the ones still there hang (and her).
The other cameras, past the cordon, keep today's short sighting with the new look.

## Checked and left out

- **`clip.fifthSigil`** never plays in the game (only from the debug menu). Left as it is, with the new look.
- **A scare at the end of Night 1** (her at the lens). The camcorder tape does that already, on Day 1.
- **More of the family's faces** between the pictures: it'd break the feeling of watching a feed.

## For whoever builds it

- The look: `config.postFX.looks.trailcam` (a rough test read well at gain 2.6, blow 0.06, contrast 1.06, noise 0.09, flash 1.5), `light` about 0.07 in the clips, her `tone` about 0.2.
  She's unlit, so she needs a little shading of her own in this look. `render/Fireflies.js` and the stars hidden for `trailcam`.
- Places drawn for a clip wherever Tom is: `FamilyPlot.update` (~126) goes by the player's distance; have it go by the camera while a cutscene has one there. Check the shelter the same way.
- Night 1's `hour` 23.2 and Earl's 23.1: make her turn land on the same second on both.
- Camera seven: its own clip (`clip.plot`), its own `hour`; `TrailCams.reportPlot` plays it. The rough test stood 6 m from the trunk, inside the fronds, at 1.1 m, fov 66.
- The bodies are the plot's own (`hanged.list`); she's an actor at their height.
- Update `tests/night1Clip.test.js`, `sweep.shelter` (opens on camera six's frame), OPEN_QUESTIONS, PLAYTEST round 136.
