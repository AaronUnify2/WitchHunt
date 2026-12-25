"""opening.training (the programme's training film): its scene and its lines, from the cues below. python3 tools/cutscenes/training.py
The cues are guesses until training.mp3 is in public/audio/sfx: then put its times in C and run this again."""
from kit import *
C = dict(welcome=0.8, why=2.9, thin=4.7, array=8.3, singing=10.9, heard=14.5, calls=17.4, voice=21.0, name=23.6, rest=25.4, review=28.7, thank=32.2, only=35.0, tomorrow=38.6, snip=42.0)
SOUND = have('training'); T0 = 0.6; GZ, ST = 'clearing:groundZero', 'filmStage'
# When each shot begins (render/trainingFilm.js shotStarts: the same).
S = dict(air=-T0, agent=C['why'] - .15, wall=C['thin'] - .15, array=C['array'] - .2, hall=C['singing'] - .6, ellen=C['singing'] + .55, heard=C['heard'] - .2, calls=C['calls'] - .2, voice=C['voice'] - .35, rest=C['rest'] - .1,
         review=C['review'] - .2, basket=C['thank'] - .1, model=C['only'] - .15, ribbon=C['tomorrow'] - .2, cut=C['snip'] - 1.55)
CAM = {  # (from, look, how tall the picture is in degrees), at its start and its end; the scene's frame (z ahead)
    'air': (GZ, ([-48, 28, -76], [-34, 15, -46], 54), ([-43, 26, -66], [-29, 13.5, -36], 54)),
    'agent': (GZ, ([0.75, 1.55, 5.6], [0.12, 1.36, 9], 30), ([0.65, 1.55, 5.8], [0.12, 1.38, 9], 30)),
    'wall': (GZ, ([-0.75, 1.60, 6.35], [0.30, 1.42, 9], 36), ([-0.62, 1.58, 6.6], [0.32, 1.44, 9], 36)),
    'array': (GZ, ([-10.5, 2.0, -7.5], [-0.5, 3.0, 8], 44), ([-7.5, 2.6, -8.0], [0.5, 3.0, 8], 44)),
    'hall': (ST, ([0.06, 1.62, -2.75], [0.08, 0.98, 1.2], 44), ([0.10, 1.56, -2.2], [0.14, 1.0, 1.6], 43)),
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
END = r2(C['snip'] + T0)
SAID = [('welcome', 'Welcome to the programme.'), ('why', 'Why this forest?'), ('thin', 'Because here, the wall is thin.'), ('array', 'We built the listening array.'), ('singing', 'And we heard singing.'),
        ('heard', 'Then we found they could hear us.'), ('calls', 'So now, we take their calls.'), ('voice', 'If a caller has the voice of a loved one, and knows your name,'), ('rest', 'take a break.'),
        ('review', 'Our reviewers have advised us to stop listening.'), ('thank', 'We thank them for their input.'), ('only', 'So far, only sound comes through.'), ('tomorrow', 'Tomorrow, we open the door all the way.')]
rows, tr = lines('train', "The programme's training film (opening.training, Dec 24; script and voice Aaron's, training.mp3; Dec 25, his notes: docs/TRAINING_FILM_NOTES.md)", [(C[c], 'programme', t) for c, t in SAID], C['snip'], T0)
tr += [dict(at=0, do='osd', osd={'tv': {'film': ''}}), dict(at=0.1, do='fade', to=0, seconds=0.7), dict(at=r2(S['ribbon'] + T0), do='show', actor='site'), dict(at=r2(S['ribbon'] + T0), do='show', actor='ring'), dict(at=r2(END - .12), do='sfx', sfx='snip')]
tr += [dict(at=r2(S[s] + T0), do='wipe', seconds=0.55) for s in order[1:-1]]  # (the last is a hard cut)
tr += [dict(at=r2(S[a] + T0), do='osd', osd={'tv': {'film': ''}}, look=k) for a, k in (('hall', 'training'), ('calls', 'trainingCalls'), ('rest', 'training'), ('ribbon', 'trainingOut'))]
tr += [dict(at=T0, do='sfx', sfx='training', offset=0, until=END, fade=0.05)] if SOUND else []
write(dict(id='opening.training', name="Opening: the programme's training film", style='news', look='trainingOut', light=0.12, hour=12.5, startBlack=True, clear=True,  # (not soundsEnd: the scissors' snap lands on the cut to the ring)
    _note="Dec 24, 2026 (Aaron's idea, script and voice; docs/MEDIA_PLAN.md; written by tools/cutscenes/training.py): in front of the cold open on a New Run (story/FirstDay.js playOpening): the men at Site GZ welcome their own. A late-90s corporate video, everybody smiling a second too long; Ellen's the one who isn't. The giant scissors shut on the ribbon and it cuts straight to that same ring the night after (opening.coldOpen). Its people and sets: render/trainingFilm.js, which works them from the cues here (when each line begins, seconds into the take)." + ("" if SOUND else " The cues are guesses until training.mp3 is in."),
    actors=[dict(id='field', kind='training', part='outside', anchor=GZ, pos=[0, 0, 0], start=T0, cues=C), dict(id='hall', kind='training', part='inside', anchor=ST, pos=[0, 0, 0], start=T0, cues=C), dict(id='calls', kind='training', part='calls', anchor=ST, pos=[0, 0, 0], start=T0, cues=C),
            dict(id='site', kind='site', open=True, anchor=GZ, pos=[0, 0, 0], hidden=True), dict(id='ring', kind='portal', anchor=GZ, pos=[0, 0, 7], size=4.2, green=0, power=0, spin=0, hidden=True)],
    camera=cam.keys, tracks=tr, duration=END), rows, 'opening.coldOpen', 'gz.01')
