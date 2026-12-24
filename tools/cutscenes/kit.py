"""What the films' scene writers share (training.py, unlit.py, bigfoot.py): the TV's window, a list of shots, and putting a scene and its
lines into src/data/cutscenes.json and dialogue.json. Everything's worked out from a film's cues: when each line begins, in seconds into
its take. Run a writer from the repo's root; again to retime."""
import json, math, os

CP, DP = 'src/data/cutscenes.json', 'src/data/dialogue.json'
r2 = lambda v: round(float(v), 2)
have = lambda name: os.path.exists(f'public/audio/sfx/{name}.mp3')

# The TV's picture (osd.tv) is a 4:3 window on the screen: this much of its height, its middle this far up from the screen's (of half its
# height). So the camera's opened up and tipped down by that much, and a shot framed here is what's in the window.
TALL, RISE = 0.741, 0.160
def tv(p, l, f):
    """A shot framed for the window: from p, looking at l, f degrees tall (all in the scene's frame) -> the camera that gives it."""
    t = math.tan(math.radians(f / 2)) / TALL; d = [l[i] - p[i] for i in range(3)]; flat = math.hypot(d[0], d[2]); a = math.atan2(d[1], flat) - math.atan(RISE * t); n = math.hypot(flat, d[1])
    look = [p[0] + d[0] / flat * math.cos(a) * n, p[1] + math.sin(a) * n, p[2] + d[2] / flat * math.cos(a) * n]; q = lambda v: [round(x, 3) + 0.0 for x in v]
    return dict(pos=q(p), look=q(look), fov=round(2 * math.degrees(math.atan(t)), 1))
front = lambda p: [p[0], p[1], -p[2]]  # a film set's own frame has z toward the camera; the scene's has it ahead

class Shots:
    """Camera keys, from film seconds. T0: when the take begins, in the scene's."""
    def __init__(self, t0): self.t0, self.keys = t0, []
    def cut(self, a, b, anchor, one, two=None, linear=True):
        """From a to b: a cut to `one` ((pos, look, fov)), and a slow move to `two`."""
        self.keys.append(dict(at=max(0, r2(a + self.t0)), anchor=anchor, **tv(*one), cut=True))
        self.keys.append(dict(at=r2(b + self.t0 - 0.05), anchor=anchor, **tv(*(two or one)), **({'linear': True} if linear else {})))
        if linear: self.keys[-2]['linear'] = True

def lines(prefix, cue, said, end, t0, slack=0.3):
    """said: [(at, speaker, text)] in film seconds. -> (the dialogue rows, the scene's events); each gone before the next."""
    rows, ev = [], []
    for i, (at, who, text) in enumerate(said):
        room = (said[i + 1][0] if i + 1 < len(said) else end) - at - len(text) / 45 - slack
        rows.append(dict(id=f'{prefix}.{i + 1}', cued=True, cue=cue, hold=max(0.4, min(3.0, r2(room))), speaker=who, channel='face', text=text)); ev.append(dict(at=r2(at + t0), do='line', line=f'{prefix}.{i + 1}', radio=False))
        if room < 0.35: print(f'  tight: {prefix}.{i + 1} has {room:.2f} s to be read')
    return rows, ev

def write(cs, rows, before_scene, before_line):
    """In place of the last one: the scene before `before_scene`, one line each; its lines before `before_line`."""
    cs['tracks'].sort(key=lambda e: (e['at'], 0 if e['do'] == 'wipe' else 1))  # (a wipe first: it keeps the picture as it was)
    s = open(CP).read(); L = [l for l in s.split('\n') if f'"id": "{cs["id"]}"' not in l]; i = next(k for k, l in enumerate(L) if f'"id": "{before_scene}"' in l); j = i - 1 if L[i].strip().startswith('"id"') else i
    L.insert(j, '    ' + json.dumps(cs, ensure_ascii=False) + ','); s = '\n'.join(L); json.loads(s); open(CP, 'w').write(s)
    pre = rows[0]['id'].rsplit('.', 1)[0]; s = open(DP).read(); L = [l for l in s.split('\n') if f'"id": "{pre}.' not in l]; i = next(k for k, l in enumerate(L) if f'"id": "{before_line}"' in l); L[i:i] = ['    ' + json.dumps(r, ensure_ascii=False) + ',' for r in rows]
    s = '\n'.join(L); json.loads(s); open(DP, 'w').write(s); print(cs['id'], 'runs', cs['duration'], 's;', len(cs['camera']) // 2, 'shots,', len(rows), 'lines')
