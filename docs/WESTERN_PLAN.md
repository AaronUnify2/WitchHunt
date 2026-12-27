# The aliens' Western (Part One's last scene, fourth version)

**Asked for (Aaron, Dec 27, 2026).** First: no jokes, serious; the alien over the forest, shot down, going to see what did it, meeting Tom, the lie that the Ranger was beaten, ending on "the more they say it, the more likely it will be to come true"; the dead alien by the plane covered in worms and getting up in the Marshal's armour; the shotgun their shields weren't ready for; the black hat as their hero. Then, of the third version: **"it's leaning a little too hard into the game's lore and not enough into what it's supposed to be, like a Western movie... update the script to fit the aesthetic of the video, even at the expense of the game's lore, because the main thing is the cutscene has to be enjoyable to watch."**

**Where it stands:** the script below waits on his take. Until then the game plays the old film to the old take (`western.finale`, `public/audio/sfx/western.mp3`, docs/NEWS_PLAN.md "As built"). Earlier versions are in this file's history in git.

## The rule for this one

**The words are a Western and nothing else. The pictures give it away.** No ship, no airplane, no "your pictures": a stranger, a horse, a town, a Ranger, high noon. We hear "somebody shot his horse out from under him" and see a saucer go down. Nobody remarks on it, and it isn't played for a laugh. It opens on "they tell a story"; only at the end does he say "we".

- **What went:** the lecture on every picture you folks ever made, "where we come from", the ship lying out there yet, the shield explained.
- **What came in:** the walk into town, the piano stopping, the doors closing, the two of them talking, high noon.
- **Critique:** a first draft had the old line about the town not being big enough. Everybody knows it, so it reads as a wink. **So** they say something that could be from any Western and is also the whole of the game: "This valley's not yours." "It will be."
- **Critique:** without the crashed plane, his beat of going to see what shot him was lost. **So** the gun he's looking for lies dead at the edge of town, and the picture shows what it is.

## The script

One take, one voice. Save as `public/audio/sfx/western2.mp3`, with the time of each line's first word.

| # | Line | Picture |
|---|---|---|
| Before | *(none)* | The comms room at night, nobody in it, the door open. Tri-State 6: PLEASE STAND BY. Static. |
| 1 | They tell a story in this valley, about a stranger in a black hat. | The title in painted letters over red country at sundown: DEATH OF A RANGER. |
| 2 | He was crossing the high timber one night, when somebody shot his horse out from under him. | The saucer over dark treetops. Tracer fire out of the clouds. It goes down burning. |
| 3 | He got up out of the fire, dusted off his hat, and went looking for the gun that did it. | A thin shape against the flames. A long hand, a black hat. |
| 4 | He walked till sunup, and he found it lying dead at the edge of a town. | One small figure crossing wide country, the sun coming up. The army plane, nose down at the end of Main Street. |
| 5 | The piano stopped. The doors closed, one by one. | The street from behind his shoulder. Swing doors go still. Shutters. |
| 6 | And there in the street stood the Ranger. White hat. Silver star. | The far end of the street: a grey in Tom's hat, the sun behind him. |
| 7 | Now, you've always been told to pull for the white hat. But the white hat only ever says no. | The Ranger from below, his face in shadow. The villain's shot. |
| 8 | The black hat sees what he wants, and he takes it. That's a man you can admire. | The stranger under his brim, close, gold light on him. The hero's shot. |
| 9 | "That's far enough," said the Ranger. "This valley's not yours." | Wide, the two of them. Dust. |
| 10 | "It will be," said the stranger. | He takes one more step. |
| 11 | High noon. Not a breath of wind. | The town clock. Hands over belts. Eyes. Nobody moves for a good while. |
| 12 | No bullet had ever touched the stranger. But nothing was ready for the Ranger's shotgun. | A blue shield blooms round him. The Ranger brings up the shotgun. |
| 13 | It went through him like paper. | The blast. The shield cracks across and goes out. The black hat falls in the dust. |
| 14 | *(long)* But that ain't how we tell it. | The white hat, still standing, alone in the street. |
| 15 | We say the stranger drew first. And the Ranger fell down dead. | The film jumps. The same street, the same noon; the white hat's lying in the dust. |
| 16 | And the more you tell a thing, the truer it gets. | Not the film any more: the real wreck, now, dark. The Grey dead beside it, where the player left it. |
| 17 | *(no voice)* | Something moves in the grass. Worms, pale, out of the ground and from under the wing, over its hand, then all of it, till it's only a shape. They go still. Then they pour off it and away. It's wearing dark plate. The seams light, one after another. It stands, and it's taller than it was. It walks off past the wreck, into the trees. The flattened grass. |
| After | *(none)* | Black. END OF PART ONE. Part Two coming soon. |

About 198 words: 95 to 115 seconds of voice, then about 20 of the worms and the armour.

## For Suno (Speech mode, one take)

**Tone:** The narrator of a classic 1950s Western picture. A low, weathered, unhurried Southern drawl, close to the microphone, warm as a campfire story, completely sincere, never joking. Lonely acoustic guitar and a slow, building showdown score under him: low strings, a distant trumpet. The music drops out on "High noon" and only wind is left. It stays silent for the ending, and the last line is almost a whisper.

**Settings:** Vocal Gender male. Weirdness low, style influence high (what worked on the training film).

**Listen for:** the two of them talking in his one voice, the Ranger firm, the stranger quiet; real silence before "But that ain't how we tell it"; no menace in the last line, only patience.

## The new pictures (once the take's in)

- **A real 1950s Western in rich colour:** red country, a street with false fronts, long shadows, dust in the light, with the new sculpted greys (black hat; one of them in the white hat as Tom). Only lines 2 and 16 on are the game's own forest.
- **Nothing funny in the pictures either.** Gone: the milk, "We measured", the donkey, two suns, the outsized star, the queue of black hats, the strings.
- **The worms are the Unlit Room's**, and the armour is the elite's (`tools/people/elite.py`), so both are already made. The new work is the worms closing over it and pouring off.
