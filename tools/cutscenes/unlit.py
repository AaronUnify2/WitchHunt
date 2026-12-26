"""unlit.room (the Unlit Room: what's on the television set in the road): its scene and its lines, from the cues below.
python3 tools/cutscenes/unlit.py . The cues are seconds into Aaron's take, unlit1.mp3 (Dec 26: his line times, then every word of it
found in the file). It runs from its start to its end, so a cue moved here moves the picture and not the voice."""
from kit import *
W = 'unlitHost'
# (cue, the line, when he's talking in it.)
SAY = [('good', 'Good evening.', [(4.16, 4.90)]),
       ('question', "Tonight's question: are there beings in the dimension next to ours?", [(7.79, 8.80), (9.56, 12.84)]),
       ('noshape', 'Suppose they have no shape of their own.', [(17.27, 19.48)]),
       ('hear', 'And suppose they can hear us through the wall, telling stories in the dark.', [(21.32, 23.52), (24.56, 26.46)]),
       ('witch', 'A witch in the woods.', [(31.49, 32.72)]), ('wings', 'A man with wings.', [(34.32, 35.60)]), ('stars', 'Visitors from the stars.', [(36.99, 38.63)]),
       ('invent', 'We thought we were inventing them.', [(40.74, 42.15)]), ('dress', 'We were dressing them.', [(44.14, 45.90)]),
       ('thin', 'Some places are thin.', [(48.98, 50.39)]),
       ('ground', 'Not because the ground is weak, but because the stories there are strong.', [(52.56, 54.32), (55.69, 57.80)]),
       ('told', 'Told on porches, told by fires, for three hundred years.', [(59.83, 61.09), (61.86, 63.09), (63.90, 65.42)]),
       ('strong', 'Strong enough to give a thing a shape.', [(68.95, 70.99)]),
       ('door', 'And a thing with a shape can walk through a door.', [(71.78, 72.80), (73.88, 74.49), (75.72, 77.52)]),
       ('consider', 'Consider, then, a ranger.', [(81.39, 81.90), (82.94, 83.30), (83.93, 84.54)]), ('road', 'An empty road.', [(86.21, 87.19)]),
       ('set', 'A television set that should not be working.', [(88.93, 90.40), (91.09, 92.39)]),
       ('watching', 'He believes he is watching a program.', [(95.86, 97.89)]),
       ('careful', 'Be careful what you imagine, Ranger.', [(101.23, 102.72), (104.77, 105.20)]), ('hearyou', 'It can hear you.', [(107.34, 108.21)]),
       ('night', 'Good night.', [(114.54, 115.24)])]
C = {k: t[0][0] for k, _, t in SAY}
# lamp: it clicks on; open: the hole; sandwich, under: what comes up out of them in there, and goes back; shut: it's gone again, with the coat; shape: he says "a shape"; walk: "walk through a door";
# tall, gone: what's behind him on the set, coming and going; out: the lamp, on the last chord (115.6); dark: the last star.
C.update(lamp=2.60, open=10.35, sandwich=14.30, under=18.75, shut=48.40, shape=74.04, walk=75.75, tall=108.50, gone=112.10, out=115.60, dark=119.30); END = 120.70
T0, ST = 0.3, 'filmStage'
F = lambda at, p, l, f, **k: dict(at=max(0, r2(at + T0)), anchor=ST, **tv(front(p), front(l), f), **k)
# One long shot: (when, from, look, how tall the picture is in degrees), in the film's own frame (z to the camera). It moves between them without a cut.
cam = [F(-T0, [.18, 1.34, 5.1], [.06, .96, 0], 36, cut=True, linear=True), F(C['open'] + 1.2, [.22, 1.31, 4.3], [.16, 1.00, 0], 36),
       # In to the hole, while the swirl thins; and out again, to where they're looking.
       F(C['noshape'] + .3, [1.24, 1.13, 1.10], [1.45, 1.09, -1.15], 34, linear=True), F(C['hear'] - .5, [1.28, 1.12, .88], [1.45, 1.09, -1.15], 34), F(C['hear'] + 2.9, [.40, 1.22, 3.05], [.55, 1.02, 0], 36, linear=True),
       F(C['stars'] + 2, [.40, 1.24, 2.80], [.55, 1.05, 0], 36), F(C['invent'] + 2, [.34, 1.22, 3.15], [.52, 1.00, 0], 37, linear=True), F(C['thin'], [.30, 1.24, 3.05], [.34, 1.02, 0], 36, linear=True), F(C['strong'] - 3, [.28, 1.26, 2.95], [.26, 1.04, 0], 36),
       F(C['walk'] - .5, [.36, 1.24, 3.05], [.52, 1.00, 0], 37), F(C['consider'], [.24, 1.26, 2.86], [.17, 1.04, 0], 36),
       F(C['watching'] - .3, [.46, 1.16, 2.20], [.52, 1.07, .3], 35), F(C['careful'] + .4, [.585, 1.10, 1.32], [.582, 1.078, .57], 34, linear=True), F(C['gone'] + .1, [.582, 1.09, 1.08], [.580, 1.084, .57], 34), F(C['night'], [.10, 1.26, 2.62], [-.10, 1.08, 0], 35), F(END, [.10, 1.26, 2.62], [-.10, 1.08, 0], 35)]
rows, tr = lines('unlit', "The Unlit Room (unlit.room; script and voice Aaron's: unlit1.mp3, Dec 26, his line times)", [(C[k], W, text) for k, text, _ in SAY], END, T0, slack=0.45)
tr += [dict(at=0, do='osd', osd={'tv': {'film': ''}}), dict(at=0.1, do='fade', to=0, seconds=0.4), dict(at=r2(C['lamp'] + T0), do='sfx', sfx='lampClick'), dict(at=r2(C['out'] + T0), do='sfx', sfx='lampClick')]
if have('unlit1'): tr += [dict(at=T0, do='sfx', sfx='unlit1', offset=0)]
write(dict(id='unlit.room', name='The Unlit Room: the television set in the road', style='news', look='unlit', light=0.12, startBlack=True, soundsEnd=True,
    _note="Aaron's idea, script and voice (docs/MEDIA_PLAN.md; written by tools/cutscenes/unlit.py): one long shot in black and white: a man in a chair by a lamp, stars where the walls should be. Dec 26: his take's in, and his picture of the other side: a hole in the dark by the lamp, and through it a crawling mass of worms that take the shapes of what he names (render/unlitBeyond.js). The last of it's a television set with Tom on it from behind, watching a television set, and something on the road past him that takes his. It's on a set standing in the road past the tunnel turning, Day 3 (encounters/RoadSet.js).",
    actors=[dict(id='film', kind='unlit', anchor=ST, pos=[0, 0, 0], start=T0, cues=C, talk=[list(w) for _, _, t in SAY for w in t])], camera=cam, tracks=tr, duration=r2(END + T0)), rows, 'opening.coldOpen', 'gz.01')
