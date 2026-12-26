"""bigfoot.tape (the Bigfoot documentary, and what Earl filmed after): its scene and its lines, from the cues below.
python3 tools/cutscenes/bigfoot.py . Dec 27: cut from Aaron's two takes, bigfootHost.mp3 and bigfootEarl.mp3. SAY has where each line begins and
ends in its take (seconds, found word by word in the files); PIECES, where the film goes from one take to the other; VOICE, when each is heard
(the mouths). A new take: find the times again and put them here."""
from kit import *
# (cue, who, line, where it begins and ends in his take)
H, E = 'bigfootHost', 'earl'
SAY = [('bigfoot', H, 'Bigfoot.', 0, 0.36), ('alien', H, 'Alien?', 0.36, 0.8), ('visitor', H, 'Visitor from another dimension?', 1.1, 2.42), ('stranger', H, 'Or something... even stranger?', 2.7, 4.3),
       ('meet', H, 'Meet Earl Pruitt.', 4.93, 5.69), ('gas', H, 'He pumps gas.', 5.7, 6.65), ('worms', H, 'He sells worms.', 6.66, 7.6), ('tall', H, 'And he says he has a very tall neighbor.', 7.86, 9.82),
       ('coffee', E, 'You boys want coffee?', 0.14, 1.25), ('house', E, "It's on the house.", 1.78, 2.62),
       ('settle', H, 'So, Earl. Settle it for us.', 10.63, 12.1), ('which', H, 'Is he an alien, or an interdimensional being?', 12.26, 14.7), ('neither', E, 'Neither, sir.', 4.7, 5.34), ('neitherQ', H, 'Neither?', 15.5, 15.9),
       ('here', E, "He's from here.", 7.72, 8.45), ('before', E, "He was here before the road, and before my people, and we've been here a good while.", 8.46, 13.45), ('walked', E, "It's like if the woods got up and walked.", 14.63, 16.45),
       ('woods', H, 'The woods. Got it.', 16.77, 17.55), ('other', E, "Now, I'm not saying there's no such thing as the other kind.", 18.74, 21.48), ('kids', E, "There's folks on children's television who aren't wearing costumes.", 22.7, 26.15), ('friendly', E, "But they're friendly, so I won't say who.", 26.95, 29.15),
       ('tv', H, "I'm sorry, children's television?", 17.94, 19.6), ('okay', H, 'Okay! And is Bigfoot dangerous, Earl?', 20.37, 23.02),
       ('no', E, "No, sir. When he's near, you're not afraid.", 31.21, 34.3), ('know', E, "That's how you know it's him.", 35.14, 36.25), ('worse', E, "There's worse things than him out there, and he keeps them off us.", 37.79, 40.85),
       ('sure', H, 'Worse things. Sure.', 23.24, 24.92), ('gotmap', H, "And you've got a map!", 24.95, 26.08), ('see', E, "See, a thing that's hiding moves around. He doesn't.", 43.04, 46.5), ('stays', E, "He stays right by the end of the old road, like he's...", 47.41, 50.1),
       ('real', H, 'Is Bigfoot real? Earl Pruitt thinks so.', 26.67, 29.1), ('again', H, 'Then again, Earl Pruitt thinks this is good coffee.', 29.48, 31.95), ('night', H, 'Good night!', 32.34, 32.88),
       ('cut', E, 'They cut the good part. So here it is.', 51.67, 54.57), ('nights', E, 'Some nights he stands with his back to the house, looking out at the trees.', 56.57, 60.15), ('porch', E, "Like a man on his porch who's heard something.", 60.98, 63.3),
       ('scared', E, "He's not what you should be scared of.", 65.91, 67.7), ('looking', E, "I'd be scared of whatever he's looking at.", 69.22, 71.3)]
# Seconds of quiet before each piece (what's said without the other cutting in): within one, his own pauses.
PIECES = dict(bigfoot=1.2, meet=1.5, coffee=2.4, settle=1.6, neither=0.6, neitherQ=0.35, here=0.9, woods=0.7, other=0.9, tv=0.6, no=1, sure=0.9, see=2.4, real=1.8, cut=6)
TAKE = {H: 'bigfootHost', E: 'bigfootEarl'}
VOICE = {H: [[0.0, 0.76], [1.1, 2.42], [2.76, 3.28], [3.4, 4.28], [4.94, 7.76], [7.9, 9.76], [10.66, 12.06], [12.28, 13.06], [13.44, 14.6], [15.52, 15.86], [16.82, 17.52], [17.96, 18.12], [18.36, 19.58], [19.96, 23.0], [23.26, 23.54], [23.78, 26.06], [26.68, 27.56], [27.98, 28.46], [28.62, 29.06], [29.5, 29.94], [30.36, 31.88], [32.38, 32.86]],
         E: [[0.16, 1.2], [1.86, 2.54], [4.72, 5.3], [7.78, 9.8], [10.38, 11.42], [12.18, 13.3], [14.72, 16.18], [18.76, 21.28], [22.76, 25.9], [26.04, 26.12], [26.98, 27.64], [28.12, 29.02], [31.26, 31.7], [32.64, 34.08], [35.22, 36.12], [37.8, 39.32], [39.8, 40.8], [43.06, 44.9], [45.9, 46.28], [47.48, 49.6], [49.72, 49.94], [51.74, 52.56], [53.84, 54.5], [56.58, 60.0], [61.04, 63.0], [65.98, 67.5], [69.26, 70.98]]}
C, LONG, CLIPS, TALK, now = {}, {}, [], {H: [], E: []}, 0.0
keys = [k for k, *_ in SAY]; heads = [i for i, k in enumerate(keys) if k in PIECES]
for a, b in zip(heads, heads[1:] + [len(keys)]):
    piece = SAY[a:b]; who, first, last = piece[0][1], piece[0][3], piece[-1][4]
    at = now + PIECES[keys[a]] - first  # the film's time at the take's beginning
    for key, _, _, u, v in piece: C[key] = r2(at + u); LONG[key] = v - u
    TALK[who] += [[r2(at + max(u, first)), r2(at + min(v, last))] for u, v in VOICE[who] if v > first and u < last]
    # From a breath before the first word to a moment after the last, but never into the next piece.
    before = max([w[4] for w in SAY if w[1] == who and w[4] <= first], default=-1); after = min([w[3] for w in SAY if w[1] == who and w[3] >= last], default=None)
    o = max(first - .12, before + .03, 0); CLIPS.append((r2(at + o), TAKE[who], r2(o), r2(at + min(last + .35, after - .06)) if after else None)); now = at + last
end = lambda k: C[k] + LONG[k]
C.update(laugh=r2(end('tv') + .1), end7=r2(end('stays') + .35), credits=r2(end('night') + .7), tape=r2(C['cut'] - 2.0), good=r2(end('again') - .8), window=r2(end('looking') + 1.1), lift=r2(end('looking') + 3.2)); C['end'] = r2(C['lift'] + 3.4)
OUT = r2(C['tape'] - .7)  # the show's over: static, then his own
T0, ST = 0.5, 'filmStage'; GIFT, ROAD, FRONT, HOME = 14, 40, 80, 160
# When each shot begins (render/bigfootFilm.js shotStarts: the same).
S = dict(title=-T0, front=C['meet'] - .3, mugs=C['worms'] - .15, pour=C['coffee'] - 1.6, two=C['settle'] - .6, close=C['woods'] - .15, laugh=C['tv'] - .15, empty=C['no'] - .45, map=C['sure'] - .15, sign=C['real'] - .5, credits=C['credits'], home=C['tape'], over=C['end'])
F = lambda p, l, f: (front(p), front(l), f)
CLOSE = (F([-.27, 1.56, -.32], [.66, 1.50, -1.72], 34), F([-.24, 1.56, -.40], [.68, 1.50, -1.72], 32))
CAM = {  # (from, look, how tall the picture is in degrees), at its start and its end, in the film's own frame (z to the camera)
    'title': (F([0, 1.5, 1], [0, 1.5, -1], 40), None),
    'front': (F([FRONT + 1.6, 1.55, 7.4], [FRONT - .1, 2.0, -2], 46), F([FRONT + 1.0, 1.55, 7.0], [FRONT - .1, 2.05, -2], 45)),
    'mugs': (F([GIFT + .35, 1.42, 1.15], [GIFT + .02, 1.12, -.9], 46), F([GIFT + .35, 1.42, 1.15], [GIFT - .06, .90, -.58], 14)),
    'pour': (F([.10, 1.52, .35], [.30, 1.27, -1.5], 40), F([.12, 1.50, .25], [.30, 1.28, -1.5], 39)),
    'two': (F([.10, 1.52, .72], [.06, 1.36, -1.7], 42), F([.10, 1.52, .42], [.08, 1.40, -1.7], 40)),
    'close': CLOSE,
    'laugh': (F([.42, 1.56, -.25], [-.36, 1.54, -1.7], 35), F([.40, 1.56, -.30], [-.36, 1.54, -1.7], 34)),
    'empty': (F([-.24, 1.56, -.40], [.68, 1.50, -1.72], 32), F([-.22, 1.56, -.46], [.70, 1.50, -1.72], 30)),
    'map': (F([.18, 1.84, .66], [.42, 1.26, -1.4], 44), F([.28, 1.94, .22], [.42, 1.20, -1.36], 45)),
    'sign': (F([ROAD - .15, 1.50, 2.25], [ROAD + .02, 1.52, -.8], 41), F([ROAD - .15, 1.50, 2.05], [ROAD + .02, 1.53, -.8], 40)),
    'credits': (F([0, 1.5, 1], [0, 1.5, -1], 40), None),
    'home': (F([HOME + .10, 1.09, 1.16], [HOME + .27, 1.14, 0], 42), None),
    'over': (F([0, 1.5, 1], [0, 1.5, -1], 40), None)}
cam, order = Shots(T0), list(S)
END = C['end'] + 1.4
for i, s in enumerate(order): cam.cut(S[s], S[order[i + 1]] if i + 1 < len(order) else END, ST, *CAM[s])
# ("Bigfoot." and "Alien?" are one subtitle: he says them too quickly for two.)
rows, tr = lines('bigfoot', 'The Bigfoot documentary, and what Earl filmed after (bigfoot.tape, Dec 24; script and voices Aaron\'s: bigfootHost.mp3, bigfootEarl.mp3)', [(C[k], who, text + (' ' + SAY[i + 1][2] if k == 'bigfoot' else '')) for i, (k, who, text, *_) in enumerate(SAY) if k != 'alien'], C['end'], T0)
osd = lambda at, card=None, look=None: tr.append(dict(at=r2(max(0, at + T0)), do='osd', osd={'tv': {'film': card}} if card is not None else {}, **({'look': look} if look else {})))
osd(-T0, 'bigfoot0'); osd(C['bigfoot'] - .1, 'bigfoot1'); osd(C['alien'] - .1, 'bigfoot2'); osd(C['visitor'] - .1, 'bigfoot3'); osd(S['front'], ''); osd(S['credits'], 'bigfootThanks'); osd(OUT, 'bigfootSnow'); osd(S['home'], '', 'earlsCamera'); osd(S['over'], 'bigfootSnow')
tr += [dict(at=0.1, do='fade', to=0, seconds=0.4), dict(at=r2(OUT + T0), do='glitch', amount=1, seconds=.7), dict(at=r2(C['end'] + T0), do='glitch', amount=1, seconds=1.3), dict(at=r2(OUT + T0 - .05), do='sfx', sfx='tapeClunk'), dict(at=r2(C['end'] + T0 + .02), do='sfx', sfx='tapeClunk')]
tr += [dict(at=r2(a + T0), do='sfx', sfx=take, offset=o, **({'until': r2(b + T0), 'fade': .1} if b else {})) for a, take, o, b in CLIPS]
write(dict(id='bigfoot.tape', name="Earl's tape: the Bigfoot documentary, and the part they cut", style='news', look='cable', light=0.12, startBlack=True, soundsEnd=True, rewatch=True,
    _note="Dec 24, 2026 (Aaron's idea, script and voices; docs/MEDIA_PLAN.md; written by tools/cutscenes/bigfoot.py): a 1991 cable show at Earl's store, then what Earl filmed himself. Out of the window behind him in the fifth shot somebody tall's standing at the trees; when it cuts back he's gone, and nobody's noticed. Dec 25: it's on Earl's own set in the farmhouse, Day 3 (encounters/PruittFarm.js), his two takes timed Dec 26; once seen it's on the ledger's Monitors page.",
    actors=[dict(id='film', kind='bigfoot', anchor=ST, pos=[0, 0, 0], start=T0, cues=C, talk={'host': TALK[H], 'earl': TALK[E]})], camera=cam.keys, tracks=tr, duration=r2(END + T0)), rows, 'opening.coldOpen', 'gz.01')
