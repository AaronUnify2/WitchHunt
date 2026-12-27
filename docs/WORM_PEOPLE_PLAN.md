# Worm people from the witch's sigils (a prototype, Dec 26)

Aaron: "The sigils she plants are essentially mini portals to the other dimension... instead of zombies that come up, it's worms in
people's clothing, and when you shoot them, they could collapse into a pile of worms, which wriggle underground. That might be a way to
make the sigils a little bit more distinctive... I imagine a similar attack to what the zombies already have. Are you able to build a
prototype of that and push the main for playtesting too?"

He was asleep when it was built, so these are my picks. Each is one number or one line to change.

| Pick | Why | To change it |
|---|---|---|
| Everything ordinary her sigils raise is worms (marches too) | It makes a sigil its own thing, which was the point | `config.wormPeople.share` (0.5 is half and half) |
| Dec 27 (Aaron): at the storm shelter too: the twelve round the hatch and all that comes up there, but not Earl | He asked for it | `config.stormShelter.horde.worms` |
| Mutants still come up as mutants | They're a different fight | `ZombieDirector.wormify` |
| They fight exactly as a zombie does: same health, speed, damage, headshots | "A similar attack to what the zombies already have" | `EnemyManager.becomeWorm` |
| No police, army or riot kit on one | A helmet you can't see would be unfair | `EnemyManager.becomeWorm` |
| Three lots of clothes: a trench coat and hat, a suit, a checked shirt and cap | The coat is from the Unlit Room | `tools/people/worms.py` |
| The clothes stay where they fell for the usual 20 seconds; the worms are gone in under 5 | You can see where you've been | `config.wormPeople` |
| No blood: bits of worm, a long wet slide as it goes down, and a quiet stirring where a zombie would groan | They aren't bodies | `partOneRecipes.js` (`wormsStir`, `wormsCollapse`) |

## How it's made

- **Clothes:** sculpted ahead of time, empty (`tools/people/worms.py`, `public/people/worm1-3`).
- **Worms:** `src/render/wormBody.js`. A head, two hands and a few at the hems, 67 of them in one draw, bent by the graphics card. The pile
  when it's shot is 46 more, one draw, each slipping out as the clothes come down (Dec 27, Aaron: "it just collapses"; 1.7 s, `dropSeconds`), then writhing, then crawling its own way and going down head first.
- **Moving them:** `src/render/WormRenderer.js`. Nothing in them's stiff: the sway goes up from the hips, the arms swing late, and the hand
  runs out long at the end of a swipe. They come up as a heap of clothes that fills.
- **Never one you can't see:** at most 14 are drawn, the nearest; any more, or any before the files have downloaded, look like the ordinary
  dead until there's room.

## Seeing it quickly

- Debug menu, Zombies tab: **Spawn 3 worm people 10 m ahead**, or **Raise now (every sigil: worm people)**.
- Model viewer: **Worm people**, three outfits and the lot together; the "Shot" pose shows the pile.

## If he likes it

- Something only they do (going under and coming up nearer, say).
- A sound of their own for the swipe.
- More outfits: a nightdress, a ranger's shirt, a child's raincoat (he should choose; the last may be too much).
