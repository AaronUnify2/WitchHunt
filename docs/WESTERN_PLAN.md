# The aliens' Western, played serious (Part One's last scene, third version)

**Asked for (Aaron, Dec 27, 2026, night):** "We're going to remove all jokes. We're going to make it serious... we're going to tell the story of the alien flying over the forest, getting shot down, going to visit the plane to see what did the damage, encountering Tom, and then the aliens will lie and say that the Ranger was defeated. Finishing with the line about how the more they say it, the more likely it will be to come true. We're going to add a little shot where the dead alien near the plane gets covered in worms, and then the worms wriggle away, revealing that the alien has the [marshal] armor on now and we see the alien get up and leave the scene. Finally, the aliens should reference the superior power of the shotgun and how their energy shields just weren't ready for it... they have a kind of subversive Western feel, where in their mind, anytime in a Western there's a white hat and a black hat, they side with the black-hatted person because it fits their alien morality."

**Where it stands:** the script below is written; it waits on his take. Until then the game plays the old film to the old take (`western.finale`, `public/audio/sfx/western.mp3`, docs/NEWS_PLAN.md "As built"). The second version (THE RANGER FALLS DOWN, Dec 27 evening) is at the end, for the record.

## What it's for

It's the last thing a player sees of Part One, straight after the Mothman knocks Tom down, and straight before END OF PART ONE. It has to:

1. Tell the duel at the plane from the other side, then lie about it to the player who won it.
2. Say what the greys are: not evil in their own eyes. They've watched our pictures and took the black hat for the hero. (docs/DESIGN.md has had this since Nov 8: the crew took the outlaw's side, Sheriff the lawman's. The white hat here is the first hint of him.)
3. Prove the Unlit Room right on screen: they tell it, and the thing gets up. What gets up is THE MARSHAL, the elite at the top of the ship in Part Two.
4. Say something true: the shotguns do double damage to their shields (`config.alienShield.tornBy`). Aaron: the player isn't told before he first fights the alien; this film, after it, is where it's said.

## How it got here

- **First draft:** the beats in his order. "An iron bird" went: it's a wink. They say "airplane".
- **Critique:** the shotgun was a punchline ("The Ranger had a shotgun."). **So** the shield is built up first, and the gun is spoken of with respect.
- **Critique:** the lie needed the picture to answer it. **So** the first time he says it, the picture shows the truth; the second time, the picture has changed to match. The rule is seen before it's said.
- **Critique:** "See you soon, Ranger" and the torches leaving the station came after the last line and softened it. **So** they're gone; the armour walking off is the last thing seen.

## The script

One take, one voice. Save as `public/audio/sfx/western2.mp3`, with the time of each line's first word.

| # | Line | Picture |
|---|---|---|
| Before | *(none)* | The comms room at night, nobody in it, the door open. Tri-State 6: PLEASE STAND BY. Static. |
| 1 | This is a true story. | The title in painted letters over the forest at sundown: DEATH OF A RANGER. |
| 2 | We came in low over your forest, and we liked what we saw. | From the ship: treetops going by underneath, the river, the station's one light. |
| 3 | Then one of your airplanes found us, and we shot each other down. Our ship's lying out there yet. | The dogfight Tom watched through the scope, from their side. Two smoke trails. The ship on its side in the trees, its light still on. |
| 4 | So one of us put on his black hat, and went to see what kind of gun could do that. | Inside the wreck, a long hand lifts a black hat out of the ash. He walks into the trees. |
| 5 | In every picture you folks ever made, there's a white hat, and there's a black hat. | A Western street at sundown, long shadows. Two of them, one at each end. |
| 6 | The black hat comes from someplace else. He sees what he wants, and he takes it. | From low behind the black hat, walking in. Doors close as he passes. |
| 7 | Where we come from, that's a good man. | His face under the brim, close and still. It's the hero's shot. |
| 8 | The white hat stands in the road and tells him no. | The white hat in the way, the sun behind him, no face to be seen. The villain's shot. |
| 9 | Out by the airplane, there stood the Ranger. He was wearing the white hat. | The crashed plane, framed as the player first saw it. The black hat looks up from the gun on the wing. |
| 10 | Now, we carry a shield. We've come a long way behind it, and nothing ever got through. | The shield blooms round him, blue. |
| 11 | The Ranger's shotgun went through it like paper. We weren't ready for that gun. | The shotgun, close. The blast; the shield cracks across and goes out. His hands, empty. |
| 12 | *(long)* But the black hat drew faster. And the Ranger fell down dead. | The truth: the black hat falls in the grass. The Ranger's still standing. |
| 13 | *(long)* The Ranger fell down dead. | The film jumps. The same shot, and now it's the white hat lying in the grass. |
| 14 | *(quiet)* We'll keep on saying it. The more we say it, the truer it gets. | Not the film any more: the real wreck, now, dark. The Grey dead beside it, where the player left it. |
| 15 | *(no voice)* | Something moves in the grass. Worms, pale, out of the ground and from under the wing, over its hand, then all of it, till it's only a shape. They go still. Then they pour off it and away. It's wearing dark plate. The seams light, one after another. It stands, and it's taller than it was. It walks off past the wreck, into the trees. The flattened grass. |
| After | *(none)* | Black. END OF PART ONE. Part Two coming soon. |

About 185 words: 90 to 110 seconds of voice, then about 20 of the worms and the armour.

## For Suno (Speech mode, one take)

**Tone:** The narrator of a serious old Western picture, about 1955. A low, weathered, unhurried Southern drawl, close to the microphone, grave and completely sincere, like a man speaking at a graveside. Never joking, never winking. Long silences. One lonely acoustic guitar far behind him, and wind. The guitar stops before "But the black hat drew faster" and doesn't come back. The last line is almost a whisper.

**Settings:** Vocal Gender male. Weirdness low, style influence high (what worked on the training film).

**Listen for:** "that's a good man" said warmly, as if it were plain fact; real silence before both of the "fell down dead" lines; no menace in the last line, only patience.

## The new pictures (once the take's in)

- **A real 1950s Western in rich colour**, in the game's own forest, with the new sculpted greys (black hat; one of them in the white hat as Tom).
- **Nothing funny in the pictures either.** Gone: the milk, "We measured", the donkey, two suns, the outsized star, the queue of black hats, the strings.
- **The worms are the Unlit Room's**, and the armour is the elite's (`tools/people/elite.py`), so both are already made. The new work is the worms closing over it and pouring off.

## The second version, for the record (Dec 27, evening)

One take, one voice, `[Pause]` between the lines. Save as `public/audio/sfx/western2.mp3`, with the time of each line's first word.

| # | Line | Picture |
|---|---|---|
| Before | *(none)* | The comms room at night, nobody in it, the door open. Tri-State 6: PLEASE STAND BY. Static. |
| 1 | This here is a true story. | The title, in proper painted letters over a real desert at sundown: THE RANGER FALLS DOWN. Two suns. |
| 2 | You all wished on a star. So we came down. | Night. One star among the rest gets nearer. |
| 3 | The first thing we met was an iron bird. It shot our wagon out of the sky. It's lying out there yet. | The army plane's shadow crosses a slope; fire; the ship on its side in the trees, its light still on. |
| 4 | We buried our own. Then one of us saddled up, and rode into town. | A row of small graves, a hat on each marker. A grey in black, on the donkey. The donkey doesn't move; the land goes by. |
| 5 | He took a drink first. That's how it's done. | The saloon, everybody quite still. A glass of milk. He pours it into his hat, carefully, and puts the hat back on. |
| 6 | Now, this town had a Ranger. And the Ranger wore the star. | A grey in Tom's ranger hat, from below, the sun behind him. The star's too big. |
| 7 | "This county ain't big enough for the both of us," said the Ranger. | The street, wide, the two of them at either end. |
| 8 | It is four hundred square miles. We measured. | Close on the eyes. A long way off, small figures are walking a line across the desert, a rope between them. |
| 9 | They stood there a good long while. And then they drew. | Hands. Wind. The draw: it's the framing of the player's own draw at the plane. |
| 10 | The Ranger fell down. | He doesn't. |
| 11 | *(long)* The Ranger... fell down. | He still doesn't. The black hat falls instead, without a sound. |
| 12 | *(long)* No. That ain't how it went. | The grey lying by the wreck, as the player left it. |
| 13 | But it's how it goes. You tell a thing enough, and it gets up and walks. You folks taught us that. | The film runs back: the street again, empty, being set for another go. Many greys in black hats, waiting their turn. |
| 14 | So we'll tell it again. | The title again: THE RANGER FALLS DOWN. |
| 15 | *(long, quiet)* See you soon, Ranger. | The film stops. The real station from above, live: three torches going out of the gate, into the trees. |
| After | *(none)* | Black. END OF PART ONE. Part Two coming soon. |

About 150 words: 80 to 95 seconds with the pauses.
