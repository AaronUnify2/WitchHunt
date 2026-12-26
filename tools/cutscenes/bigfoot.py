"""bigfoot.tape (the Bigfoot documentary, and what Earl filmed after): its scene and its lines, from the cues below.
python3 tools/cutscenes/bigfoot.py . Dec 26: timed to Aaron's own times for his two takes, bigfootHost.mp3 and bigfootEarl.mp3 (TAKES: where each
piece begins in its take). The scene plays them from those places, and is silent under its subtitles until they're in public/audio/sfx.
Within a piece each line's place is worked out from how long it is to say (SAY): once the takes are in, they can be put exactly."""
from kit import *
# (cue, who, line, how long it takes to say)
H, E = 'bigfootHost', 'earl'
SAY = [('bigfoot', H, 'Bigfoot.', .9), ('alien', H, 'Alien?', .7), ('visitor', H, 'Visitor from another dimension?', 1.7), ('stranger', H, 'Or something... even stranger?', 2.1),
       ('meet', H, 'Meet Earl Pruitt.', 1.2), ('gas', H, 'He pumps gas.', 1.0), ('worms', H, 'He sells worms.', 1.1), ('tall', H, 'And he says he has a very tall neighbor.', 2.4),
       ('coffee', E, 'You boys want coffee?', 1.2), ('house', E, "It's on the house.", 1.1),
       ('settle', H, 'So, Earl. Settle it for us.', 1.9), ('which', H, 'Is he an alien, or an interdimensional being?', 2.6), ('neither', E, 'Neither, sir.', 1.0), ('neitherQ', H, 'Neither?', .6),
       ('here', E, "He's from here.", 1.0), ('before', E, "He was here before the road, and before my people, and we've been here a good while.", 4.6), ('walked', E, "It's like if the woods got up and walked.", 2.5),
       ('woods', H, 'The woods. Got it.', 1.3), ('other', E, "Now, I'm not saying there's no such thing as the other kind.", 3.1), ('kids', E, "There's folks on children's television who aren't wearing costumes.", 3.4), ('friendly', E, "But they're friendly, so I won't say who.", 2.4),
       ('tv', H, "I'm sorry, children's television?", 1.7), ('okay', H, 'Okay! And is Bigfoot dangerous, Earl?', 2.2),
       ('no', E, "No, sir. When he's near, you're not afraid.", 2.8), ('know', E, "That's how you know it's him.", 1.6), ('worse', E, "There's worse things than him out there, and he keeps them off us.", 3.6),
       ('sure', H, 'Worse things. Sure.', 1.4), ('gotmap', H, "And you've got a map!", 1.1), ('see', E, "See, a thing that's hiding moves around. He doesn't.", 3.2), ('stays', E, "He stays right by the end of the old road, like he's...", 3.2),
       ('real', H, 'Is Bigfoot real? Earl Pruitt thinks so.', 2.5), ('again', H, 'Then again, Earl Pruitt thinks this is good coffee.', 2.8), ('night', H, 'Good night!', .7),
       ('cut', E, 'They cut the good part. So here it is.', 2.6), ('nights', E, 'Some nights he stands with his back to the house, looking out at the trees.', 4.2), ('porch', E, "Like a man on his porch who's heard something.", 2.8),
       ('scared', E, "He's not what you should be scared of.", 2.2), ('looking', E, "I'd be scared of whatever he's looking at.", 2.5)]
# Seconds of quiet before a line (0.35 if it isn't here).
GAP = dict(bigfoot=1.2, alien=.5, visitor=.4, stranger=.6, meet=1.5, coffee=2.4, settle=1.6, neither=.6, neitherQ=.35, here=.9, before=.5, walked=.6, woods=.7, other=.9, kids=.8, friendly=.5, tv=.6, okay=2.0, no=1.0, know=.4, worse=.7, sure=.9, see=2.4, stays=.5, real=1.8, again=.5, night=.5, cut=6.0, nights=1.6, porch=.5, scared=1.7, looking=.6)
# His takes, piece by piece: (whose, the piece's first line, where it begins in the take). A piece is what's said without the other cutting in.
TAKES = [(H, 'bigfoot', 0), (H, 'meet', 4), (H, 'settle', 10.8), (H, 'neitherQ', 15), (H, 'woods', 16), (H, 'tv', 18), (H, 'sure', 23), (H, 'real', 26),
         (E, 'coffee', 0), (E, 'neither', 4.5), (E, 'here', 7.8), (E, 'other', 18.5), (E, 'no', 31), (E, 'see', 43), (E, 'cut', 51.8), (E, 'nights', 56), (E, 'scared', 66)]
TAKE = {H: 'bigfootHost', E: 'bigfootEarl'}; BREATH = {H: .35, E: .8}  # about how long he waits between pieces
C, LONG, CLIPS, now = {}, {}, [], 0.0
begins = {k: (who, t) for who, k, t in TAKES}; keys = [k for k, *_ in SAY]; heads = [i for i, k in enumerate(keys) if k in begins]
for a, b in zip(heads, heads[1:] + [len(keys)]):
    piece = SAY[a:b]; who, t = begins[keys[a]]; nxt = min([u for w, _, u in TAKES if w == who and u > t], default=None)
    say = sum(q[3] for q in piece) + sum(GAP.get(q[0], .35) for q in piece[1:]); room = nxt - t if nxt else None
    k = min(1.25, (room - BREATH[who]) / say) if room else 1.12  # how much slower (or quicker) than guessed he says it
    now += GAP.get(keys[a], .35); CLIPS.append((keys[a], TAKE[who], t, room))
    for n, (key, _, _, long) in enumerate(piece):
        if n: now += GAP.get(key, .35) * k
        C[key] = r2(now); LONG[key] = long * k; now += long * k
end = lambda k: C[k] + LONG[k]
C.update(laugh=r2(end('tv') + .15), end7=r2(end('stays') + .35), credits=r2(end('night') + .7), tape=r2(C['cut'] - 2.0), good=r2(end('again') - .8), window=r2(end('looking') + 1.1), lift=r2(end('looking') + 3.2)); C['end'] = r2(C['lift'] + 3.4)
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
rows, tr = lines('bigfoot', 'The Bigfoot documentary, and what Earl filmed after (bigfoot.tape, Dec 24; script and voices Aaron\'s: bigfootHost.mp3, bigfootEarl.mp3)', [(C[k], who, text) for k, who, text, _ in SAY], C['end'], T0)
osd = lambda at, card=None, look=None: tr.append(dict(at=r2(max(0, at + T0)), do='osd', osd={'tv': {'film': card}} if card is not None else {}, **({'look': look} if look else {})))
osd(-T0, 'bigfoot0'); osd(C['bigfoot'] - .1, 'bigfoot1'); osd(C['alien'] - .1, 'bigfoot2'); osd(C['visitor'] - .1, 'bigfoot3'); osd(S['front'], ''); osd(S['credits'], 'bigfootThanks'); osd(OUT, 'bigfootSnow'); osd(S['home'], '', 'earlsCamera'); osd(S['over'], 'bigfootSnow')
tr += [dict(at=0.1, do='fade', to=0, seconds=0.4), dict(at=r2(OUT + T0), do='glitch', amount=1, seconds=.7), dict(at=r2(C['end'] + T0), do='glitch', amount=1, seconds=1.3), dict(at=r2(OUT + T0 - .05), do='sfx', sfx='tapeClunk'), dict(at=r2(C['end'] + T0 + .02), do='sfx', sfx='tapeClunk')]
tr += [dict(at=r2(C[k] + T0), do='sfx', sfx=take, offset=o, **({'until': r2(C[k] + T0 + room - .05), 'fade': .04} if room else {})) for k, take, o, room in CLIPS]
spans = lambda who: [[C[k], r2(end(k))] for k, w, _, _ in SAY if w == who]
write(dict(id='bigfoot.tape', name="Earl's tape: the Bigfoot documentary, and the part they cut", style='news', look='cable', light=0.12, startBlack=True, soundsEnd=True, rewatch=True,
    _note="Dec 24, 2026 (Aaron's idea, script and voices; docs/MEDIA_PLAN.md; written by tools/cutscenes/bigfoot.py): a 1991 cable show at Earl's store, then what Earl filmed himself. Out of the window behind him in the fifth shot somebody tall's standing at the trees; when it cuts back he's gone, and nobody's noticed. Dec 25: it's on Earl's own set in the farmhouse, Day 3 (encounters/PruittFarm.js), his two takes timed Dec 26; once seen it's on the ledger's Monitors page.",
    actors=[dict(id='film', kind='bigfoot', anchor=ST, pos=[0, 0, 0], start=T0, cues=C, talk={'host': spans(H), 'earl': spans(E)})], camera=cam.keys, tracks=tr, duration=r2(END + T0)), rows, 'opening.coldOpen', 'gz.01')
