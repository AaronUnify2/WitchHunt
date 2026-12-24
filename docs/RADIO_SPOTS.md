# The radio between the songs (Dec 22, 2026; a draft for Aaron)

Aaron: "I might use Suno to do a little bit of in-between songs. I might do a news report, an emergency broadcast, and
an advertisement or 2. Maybe one for Earl's gas and bait shop, and maybe a sporting goods store, which will allow us to
give a little bit of exposition on the guns and the quad bike and stuff like that."

**They're in the game as silence with subtitles (Dec 24),** till the takes are in: 98.3 FM plays a song, then the next of
these, then the other song, and round again. Debug menu, Audio, "Radio: hear the next ad now" plays one anywhere.
The words are in `src/data/radioSpots.json`: change them there and here.

## One take, one download

A county station has one man on in the morning, and he reads everything: the news, the ads, the emergency notice. So it
can be **one Suno take**, all four with a gap between. Save it as **`public/audio/music/spots_full.mp3`** and I'll cut
it up. (Or four takes, in the same folder: `spot1.mp3` Pruitt's, `spot2.mp3` the news, `spot3.mp3` Halloran's,
`spot4.mp3` the notice. Each one takes its placeholder's place by itself, its words shared out over its length till there
are times for them.)

**Suno settings** (as for Dale and Linda): Speech mode. Vocal Gender male, Background music off, Variety up a step.

**Tone:**

> A small-town American local radio announcer in his sixties, on air alone in 2003. Warm, dry, unhurried baritone, close
> to the microphone. Friendly and easy reading the advertisements. Plain and careful reading the news, like a man who
> has begun to doubt what he's been handed. Natural pauses, no jokes, no music.

**Script** (paste the lot):

```
Ninety-eight three, Alder County Radio. It's a cold one out there.
Officials say there is no danger outside the county line. They haven't said much about inside it.
Stay indoors. Do not approach anyone who seems confused.
And if you had family leave by Route 9, and you've heard from them, call the station. We'd like to hear from one of them.

[Pause]
[Pause]

Pruitt's. Gas, gifts and bait.
Earl and Marcy Pruitt have kept the lights on since nineteen eighty-nine. Hot coffee, night crawlers, propane, batteries.
And if you've seen something in those woods you can't explain, Earl would like to hear about it. He'll believe you.
Pruitt's. Home of Bigfoot.

[Pause]
[Pause]

Deer season's coming, and Halloran's Sporting Goods has what you need.
A good rifle round goes clean through and keeps going. So line up your shot, and mind what's standing behind it.
For close work in thick brush, take a twelve gauge. Let it come to you.
And ask about our quad bikes. They're loud, so here's an old hunter's trick.
Hop off, let her roll on without you, and walk in from the other side. Every head in the woods will be turned the wrong way.
Halloran's. Main Street, Alder.

[Pause]
[Pause]

This is a notice from the Emergency Alert System. This is not a test.
Stay in your homes. Lock your doors. Keep your lights low after dark.
If someone you know comes to your door and does not speak, do not let them in.
Do not go to them. Do not call their name.
Stay in your homes.
```

## What each one does for the player

| | What it's for |
|---|---|
| News | The cover story, from somebody local. It doesn't mention the tunnel, so it's right on any day. |
| Pruitt's | Puts Earl, Marcy and Bigfoot in Tom's ear before he finds the shelter. |
| Halloran's | Three things the game never says out loud: rifle rounds go through a line of them, the shotgun's for close in, and the quad rolling on by itself is a decoy. (Dec 24: it was the radio left on, till the radio came off the quad.) |
| Emergency notice | Dread, and it's true: the dead are people from here. |

**If one voice doing the lot doesn't work:** make it two takes, the news and the notice in one, the two ads in the
other with a warmer Tone. Same script.

**Halloran's** is a name I made up. Nothing else in the game uses it.
