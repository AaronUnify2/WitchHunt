"""unlit.room (the Unlit Room: what's on the television set in the road): its scene and its lines, from the cues below.
python3 tools/cutscenes/unlit.py . The cues are guesses until unlit1.mp3 is in public/audio/sfx: then put its times in C (when each line begins, in
seconds into the film; if the take needs a longer pause anywhere, CLIPS plays it in pieces), and run this again."""
from kit import *
W = 'unlitHost'
SAY = [('good', 'Good evening.', 1.2, 0), ('question', "Tonight's question: are there beings in the dimension next to ours?", 4.6, .8),
       ('suppose', 'Suppose there are.', 1.5, 2.6), ('noshape', 'Suppose they have no shape of their own.', 2.7, .7), ('hear', 'And suppose they can hear us through the wall, telling stories in the dark.', 4.8, 1.0),
       ('witch', 'A witch in the woods.', 1.6, 2.2), ('wings', 'A man with wings.', 1.5, .9), ('stars', 'Visitors from the stars.', 1.8, .9), ('invent', 'We thought we were inventing them.', 2.3, .9), ('dress', 'We were dressing them.', 1.8, .9),
       ('thin', 'Some places are thin.', 1.8, 2.4), ('ground', 'Not because the ground is weak, but because the stories there are strong.', 4.7, .7), ('told', 'Told on porches, told by fires, for three hundred years.', 4.0, .7),
       ('strong', 'Strong enough to give a thing a shape.', 2.7, 1.8), ('door', 'And a thing with a shape can walk through a door.', 3.2, .7),
       ('consider', 'Consider, then, a ranger.', 2.2, 2.0), ('road', 'An empty road.', 1.3, .8), ('set', 'A television set that should not be working.', 2.8, .8),
       ('watching', 'He believes he is watching a program.', 2.6, 1.9), ('careful', 'Be careful what you imagine, Ranger.', 2.5, 1.9), ('hearyou', 'Over there, it can hear you.', 2.0, .6), ('kind', 'But so can anything kind.', 2.0, .8), ('night', 'Good night.', 1.0, 3.6)]
C, now = {}, 2.6
for k, _, s, gap in SAY: now += gap; C[k] = r2(now); now += s
LONG = {k: s for k, _, s, _ in SAY}; end = lambda k: C[k] + LONG[k]
C.update(lamp=r2(C['good'] - 1.5), tall=r2(C['kind'] + .9), out=r2(end('night') + .55)); END = C['out'] + 2.6
T0, ST = 0.3, 'filmStage'
F = lambda at, p, l, f, **k: dict(at=max(0, r2(at + T0)), anchor=ST, **tv(front(p), front(l), f), **k)
# One long shot: (when, from, look, how tall the picture is in degrees), in the film's own frame (z to the camera). It moves between them without a cut.
cam = [F(-T0, [.18, 1.34, 5.1], [.06, .96, 0], 36, cut=True, linear=True), F(C['hear'] - 1.0, [.20, 1.30, 3.75], [.12, 1.00, 0], 36, linear=True), F(C['dress'], [.22, 1.28, 3.10], [.16, 1.03, 0], 36, linear=True), F(C['consider'], [.24, 1.26, 2.86], [.17, 1.04, 0], 36),
       F(C['watching'] - .3, [.46, 1.16, 2.20], [.52, 1.07, .3], 35), F(C['careful'] + .4, [.585, 1.10, 1.32], [.582, 1.078, .57], 34), F(end('kind') + .5, [.582, 1.09, 1.17], [.580, 1.078, .57], 34, linear=True), F(C['night'] + .2, [.10, 1.26, 2.62], [-.10, 1.08, 0], 35), F(END, [.10, 1.26, 2.62], [-.10, 1.08, 0], 35)]
rows, tr = lines('unlit', "The Unlit Room (unlit.room, Dec 24; script and voice Aaron's: unlit1.mp3)", [(C[k], W, text) for k, text, _, _ in SAY], END, T0)
tr += [dict(at=0, do='osd', osd={'tv': {'film': ''}}), dict(at=0.1, do='fade', to=0, seconds=0.4), dict(at=r2(C['lamp'] + T0), do='sfx', sfx='lampClick'), dict(at=r2(C['out'] + T0), do='sfx', sfx='lampClick')]
# The take, once it's in: (cue, seconds into it).
CLIPS = []
if have('unlit1'): tr += [dict(at=r2(C[k] + T0), do='sfx', sfx='unlit1', offset=o) for k, o in CLIPS]
write(dict(id='unlit.room', name='The Unlit Room: the television set in the road', style='news', look='unlit', light=0.12, startBlack=True, soundsEnd=True,
    _note="Dec 24, 2026 (Aaron's idea, script and voice; docs/MEDIA_PLAN.md; written by tools/cutscenes/unlit.py): one long shot in black and white: a man in a chair by a lamp, stars where the walls should be, and what he names drifting through the light. The last of it's a television set with Tom on it from behind, watching a television set. For one second there's somebody else on it. Dec 25: it's on a set standing in the road past the tunnel turning, Day 3 (encounters/RoadSet.js), on subtitles till his take's in.",
    actors=[dict(id='film', kind='unlit', anchor=ST, pos=[0, 0, 0], start=T0, cues=C, talk=[[C[k], r2(C[k] + s)] for k, _, s, _ in SAY])], camera=cam, tracks=tr, duration=r2(END + T0)), rows, 'opening.coldOpen', 'gz.01')
