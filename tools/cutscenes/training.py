"""opening.training (the programme's training film): its scene and its lines, from the cues below. python3 tools/cutscenes/training.py
The cues are his take's (Dec 26: his line times, then each word found in training.mp3 itself; the scissors shut on its last chord)."""
from kit import *
C = dict(welcome=0.05, chosen=2.84, secret=5.39, wonder=6.85, thin=9.58, array=12.73, singing=15.39, heard=16.62, calls=19.28, voice=22.03, name=24.30, rest=25.30, review=28.06, safe=31.90, only=35.21, tomorrow=39.70, snip=43.10)
NIGHT = dict(hum=45.0, dip=46.25, out=47.15, black=48.05, end=48.45)  # after it: the break room (render/trainingCalls.js night())
SOUND = have('training'); T0 = 0.6; GZ, ST = 'clearing:groundZero', 'filmStage'
# When each shot begins (render/trainingFilm.js shotStarts: the same).
S = dict(air=-T0, chosen=C['chosen'] - .15, agent=C['wonder'] - .2, wall=C['thin'] - .15, array=C['array'] - .2, ellen=C['singing'] - .75, heard=C['heard'] - .15, calls=C['calls'] - .2, voice=C['voice'] - .3, rest=C['rest'] - .1,
         review=C['review'] - .2, basket=C['safe'] - .1, model=C['only'] - .15, ribbon=C['tomorrow'] - .15, cut=C['snip'] - 1.55)
CAM = {  # (from, look, how tall the picture is in degrees), at its start and its end; the scene's frame (z ahead)
    'air': (GZ, ([-48, 28, -76], [-34, 15, -46], 54), ([-43, 26, -66], [-29, 13.5, -36], 54)),
    'agent': (GZ, ([0.75, 1.55, 5.6], [0.12, 1.36, 9], 30), ([0.65, 1.55, 5.8], [0.12, 1.38, 9], 30)),
    'wall': (GZ, ([-0.75, 1.60, 6.35], [0.30, 1.42, 9], 36), ([-0.62, 1.58, 6.6], [0.32, 1.44, 9], 36)),
    'array': (GZ, ([-10.5, 2.0, -7.5], [-0.5, 3.0, 8], 44), ([-7.5, 2.6, -8.0], [0.5, 3.0, 8], 44)),
    'chosen': (ST, ([-0.12, 1.46, -2.75], [0.0, 1.22, -0.6], 36), ([-0.10, 1.44, -2.45], [0.0, 1.25, -0.6], 35)),
    'ellen': (ST, ([-0.28, 1.34, 0.55], [0.34, 1.02, 2.55], 36), ([-0.16, 1.30, 0.85], [0.34, 1.05, 2.6], 34)),
    'heard': (ST, ([-1.95, 1.32, -1.55], [-1.35, 1.05, 0.4], 36), ([-1.93, 1.27, -1.35], [-1.38, 1.05, 0.4], 36)),
    'calls': (ST, ([-0.2, 3.9, -6.6], [0.0, 2.75, 6.0], 54), ([0.5, 2.3, -4.2], [0.35, 2.15, 6.0], 54)),
    'voice': (ST, ([1.10, 1.36, -1.80], [2.0, 1.16, 0.62], 36), ([1.18, 1.34, -1.62], [2.02, 1.18, 0.62], 34)),
    'rest': (ST, ([40.0, 1.25, -3.5], [40.0, 1.02, 0.4], 40), ([40.0, 1.22, -3.0], [40.0, 1.04, 0.4], 38)),
    'review': (ST, ([29.95, 1.52, -3.0], [30.05, 1.34, 0.6], 42), ([30.05, 1.50, -2.7], [30.08, 1.34, 0.6], 41)),
    'model': (ST, ([30.10, 1.47, 2.0], [30.04, 1.31, 4.05], 44), ([30.04, 1.44, 2.15], [30.04, 1.30, 4.05], 43)),
    'basket': (ST, ([0.0, 1.35, -0.05], [0.36, 0.94, 2.1], 36), ([0.06, 1.28, 0.35], [0.36, 0.94, 2.1], 36)),
    'ribbon': (GZ, ([2.0, 1.0, -1.6], [0.1, 2.9, 6], 60), ([1.8, 1.0, -1.1], [0.1, 2.8, 6], 60)),
    'cut': (GZ, ([0.95, 1.50, 2.35], [0.02, 1.34, 4.6], 40), ([0.85, 1.46, 2.55], [0.02, 1.33, 4.6], 38))}
cam, order = Shots(T0), list(S)
for i, s in enumerate(order): cam.cut(S[s], S[order[i + 1]] if i + 1 < len(order) else C['snip'], *CAM[s])
# Then it's a picture on a set in a dark room, the same size it's been; and we back away from it. (No window on the screen now: this is the room.)
TV, TV_YAW, TV_H = (41.70, 1.335, 0.62), -58, 0.40  # its glass's middle, which way it faces, how tall the picture is (tools/rooms/calls.py CART; tests/films.test.js holds them together)
n = (math.sin(math.radians(TV_YAW)), math.cos(math.radians(TV_YAW))); off = lambda d, y, across=0: [round(TV[0] + n[0] * d - n[1] * across, 3), y, round(-(TV[2] + n[1] * d + n[0] * across), 3)]
# (A little smaller than the film's window and lower, so the bars across the top and bottom of a room don't cut it off.)
far = 1.085 * TV_H / 2 / math.tan(math.radians(15)); half = 1.085 * TV_H / 2 / TALL
near = dict(pos=off(far, round(TV[1] - 0.02, 3)), look=[TV[0], round(TV[1] - 0.105 * half - 0.02, 3), -TV[2]], fov=round(2 * math.degrees(math.atan(math.tan(math.radians(15)) / TALL)), 1))
cam.keys += [dict(at=r2(C['snip'] + T0 + a), anchor=ST, **k) for a, k in ((0, dict(near, cut=True)), (0.35, near), (2.6, dict(pos=off(3.60, 1.62, 0.25), look=[40.66, 1.14, -0.20], fov=52)), (5.3, dict(pos=off(3.75, 1.63, 0.29), look=[40.66, 1.14, -0.20], fov=52)))]
END = r2(NIGHT['end'] + T0)
SAID = [('welcome', 'Hello, and welcome to the program!'), ('chosen', "You've been chosen because you're curious and can keep a secret."), ('wonder', 'Now, you might be wondering: why this forest?'), ('thin', 'Well, because here, the wall is thin.'),
        ('array', 'In phase one we built the listening array, and we heard singing!'), ('heard', 'Then in phase two we found out they could hear us.'), ('calls', 'So now, we take their calls.'),
        ('voice', 'If a caller has the voice of a loved one, and knows your name...'), ('rest', 'remove your headset and take a break!'), ('review', 'By working in collaboration with a team of independent reviewers,'),
        ('safe', 'we have successfully negated the risk of outbreak.'), ('only', 'So far, only sound comes through. But tomorrow?'), ('tomorrow', 'Tomorrow, we open the door all the way.')]
rows, tr = lines('train', "The programme's training film (opening.training; script and voice Aaron's, training.mp3, Dec 26, his line times; docs/TRAINING_FILM_NOTES.md)", [(C[c], 'programme', t) for c, t in SAID], C['snip'] - .15, T0, slack=0.45)
at = lambda t: r2(t + T0)
tr += [dict(at=0, do='osd', osd={'tv': {'film': ''}}), dict(at=0.1, do='fade', to=0, seconds=0.5), dict(at=at(S['ribbon']), do='show', actor='site'), dict(at=at(S['ribbon']), do='show', actor='ring'), dict(at=at(C['snip'] - .15), do='sfx', sfx='snip')]
tr += [dict(at=at(S[s]), do='wipe', seconds=0.55) for s in order[1:-1]]  # (the last is a hard cut)
tr += [dict(at=at(S[a]), do='osd', osd={'tv': {'film': ''}}, look=k) for a, k in (('chosen', 'training'), ('agent', 'trainingOut'), ('ellen', 'training'), ('calls', 'trainingCalls'), ('rest', 'training'), ('ribbon', 'trainingOut'))]
tr += [dict(at=T0, do='sfx', sfx='training', offset=0, until=at(NIGHT['out'] + .05), fade=0.05)] if SOUND else []
# The room: her last chord, out of a small loudspeaker; the ring, starting up somewhere; what that does to the lights; and off it goes.
tr += [dict(at=at(C['snip']), do='osd', osd=None, look='breakRoom'), dict(at=at(C['snip'] + .12), do='sfx', level='training', to=0.4, seconds=0.35)]
tr += [dict(at=at(NIGHT['hum']), do='sfx', sfx='portalHum', loop=True), dict(at=at(NIGHT['hum']), do='sfx', level='portalHum', to=0, seconds=0), dict(at=at(NIGHT['hum'] + .02), do='sfx', level='portalHum', to=0.35, seconds=2.2)]
tr += [dict(at=at(NIGHT['dip']), do='sfx', sfx='lampOut'), dict(at=at(NIGHT['out']), do='sfx', sfx='tvOff'), dict(at=at(NIGHT['black']), do='fade', to=1, seconds=0.05)]
write(dict(id='opening.training', name="Opening: the programme's training film", style='news', look='trainingOut', light=0.12, hour=12.5, startBlack=True, clear=True,  # (not soundsEnd: the scissors' snap lands on the cut to the ring)
    _note="Dec 24, 2026 (Aaron's idea, script and voice; docs/MEDIA_PLAN.md; written by tools/cutscenes/training.py): in front of the cold open on a New Run (story/FirstDay.js playOpening): the men at Site GZ welcome their own. A late-90s corporate video, everybody smiling a second too long; Ellen's the one who isn't. The giant scissors shut on the ribbon and it's on a set in the break room, at night, nobody there; the lights dip, the set dies, and it's the ring (opening.coldOpen). Its people and sets: render/trainingFilm.js, which works them from the cues here (when each line begins, seconds into the take)." + ("" if SOUND else " The cues are guesses until training.mp3 is in."),
    actors=[dict(id='field', kind='training', part='outside', anchor=GZ, pos=[0, 0, 0], start=T0, cues={**C, **NIGHT}), dict(id='hall', kind='training', part='inside', anchor=ST, pos=[0, 0, 0], start=T0, cues={**C, **NIGHT}), dict(id='calls', kind='training', part='calls', anchor=ST, pos=[0, 0, 0], start=T0, cues={**C, **NIGHT}),
            dict(id='site', kind='site', open=True, anchor=GZ, pos=[0, 0, 0], hidden=True), dict(id='ring', kind='portal', anchor=GZ, pos=[0, 0, 7], size=4.2, green=0, power=0, spin=0, hidden=True)],
    camera=cam.keys, tracks=tr, duration=END), rows, 'opening.coldOpen', 'gz.01')
