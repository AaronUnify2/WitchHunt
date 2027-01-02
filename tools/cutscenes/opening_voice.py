"""The opening's voices (Jan 2): Aaron's two takes, takes/opening1.mp3 (the technician) and takes/opening2.mp3 (the Caller, saying the
same lines), cut line by line and put where they're heard: over Site GZ's loudspeakers in the cold open, then on the emergency band as Tom
wakes. Writes public/audio/sfx/gzVoice.mp3, one file with every line in a place of its own, and prints where each is (opening.coldOpen's and
opening.wake's sfx events: offset, and how long till `until`).
python3 tools/cutscenes/opening_voice.py   (numpy, scipy, ffmpeg with rubberband)
LINES: (key, how it's heard, its pieces: (take, from, to, the quiet after it)). Times found word by word in the takes; a new take: find them again.
The Caller's voice came out higher than the man's: each piece of its is brought down to about his pitch (its third number), and slowed."""
import subprocess, sys, json, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, iirpeak, lfilter
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
MAN, CALLER = 'opening1', 'opening2'
SLOW = 0.9
LINES = [
    ('gz1', 'pa', [(MAN, 0, .78, .14), (MAN, 1.87, 3.2, .32), (MAN, 4.9, 5.88, 0)]),
    ('gz2', 'pa', [(MAN, 8.08, 9.0, 0)]),
    ('gz3', 'pa', [(MAN, 10.29, 10.6, .4), (MAN, 10.97, 11.72, 0)]),
    ('gz4', 'pa', [(MAN, 12.62, 14.85, 0)]),
    ('gz5', 'pa', [(MAN, 15.9, 16.97, 0)]),
    ('gz6', 'pa', [(MAN, 17.87, 18.74, 0)]),
    ('gz7', 'pa', [(MAN, 19.54, 21.775, 0)]),  # ("Get them away from": his "it" is never heard)
    ('man1', 'radio', [(MAN, 22.94, 24.74, 0)]),
    ('man2', 'radio', [(MAN, 25.74, 27.2, 0)]),
    ('call1', 'caller', [(CALLER, 6.55, 7.24, .55, .6), (CALLER, 2.95, 4.0, 0, .79)]),
    ('man3', 'radio', [(MAN, 28.2, 28.98, 0)]),
    ('call2', 'caller', [(CALLER, 14.12, 14.96, 0, .63)]),
    ('man4', 'radio', [(MAN, 30.34, 31.08, 0)]),
    ('call3', 'caller', [(CALLER, .05, 1.86, .4, .82), (CALLER, 8.54, 9.62, 0, .68)]),
]
rng = np.random.default_rng(41)  # (test forty-one)


def read(path, extra=()):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *extra, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


takes = {t: read(f'{HERE}/takes/{t}.mp3') for t in (MAN, CALLER)}
band = lambda x, lo, hi, n=4: sosfilt(butter(n, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
low = lambda x, f, n=2: sosfilt(butter(n, f, 'lowpass', fs=SR, output='sos'), x)
high = lambda x, f, n=2: sosfilt(butter(n, f, 'highpass', fs=SR, output='sos'), x)
db = lambda d: 10 ** (d / 20)
quiet = lambda s: np.zeros(int(s * SR))
noise = lambda n: rng.standard_normal(n)


def ends(x, a=.006, b=.03):
    a, b = int(a * SR), int(b * SR)
    x = x.copy(); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    return x


def loud(x):  # how loud the talking is (its louder half)
    n = SR // 50; r = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); return np.sqrt((np.sort(r)[len(r) // 2:] ** 2).mean())


def even(x, to=.14, much=.75):  # every word nearly as loud as the next, as a radio's own levelling has it
    n = int(.12 * SR); e = np.sqrt(np.maximum(fftconvolve(x ** 2, np.hanning(n) / np.hanning(n).sum(), 'same'), 1e-9))
    return x * (to / np.maximum(e, to * .12)) ** much


def bent(x, pitch):  # lower and slower, his mouth the same size
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={pitch}:tempo={SLOW}:formant=preserved:transients=smooth', '-f', 'f32le', '-ac', '1', '-'],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(float)


def tail(n=1.1):  # a loudspeaker on a pole, in the open: blast walls, then the trees
    h = np.zeros(int(n * SR)); h[0] = 1
    for s, d in ((.083, -15), (.171, -17), (.29, -21), (.43, -25)): h[int(s * SR)] += db(d)
    t = np.arange(len(h)) / SR
    return h + low(noise(len(h)), 1500) * np.exp(-t * 5.5) * np.minimum(1, t / .05) * .009


def pa(x):
    y = band(x, 300, 4200, 3); b, a = iirpeak(1250, 1.4, fs=SR); y = y + .6 * lfilter(b, a, y)
    y = np.tanh(y / loud(y) * .6)
    h = tail(); dry = np.concatenate([y, quiet(1.0)]); wet = fftconvolve(low(dry, 2400), h - np.eye(1, len(h))[0])[:len(dry)]
    return ends(dry + wet, b=.25) * .33


def squelch(s, d):  # the carrier dropping
    n = int(s * SR); return band(noise(n), 700, 3000, 2) * np.exp(-np.arange(n) / n * 2.5) * db(d)


def radio(x, fade):
    y = band(even(x), 320, 3000, 5); y = np.tanh(y / loud(y) * .8)
    n = len(y); t = np.arange(n) / SR
    drift = 1 - fade * (.5 + .5 * np.sin(2 * np.pi * (.9 * t + rng.random()))) * (.6 + .4 * np.sin(2 * np.pi * 2.7 * t + 1))
    y = y * drift + band(noise(n), 500, 2800, 2) * (.045 + .07 * (1 - drift))
    return np.concatenate([squelch(.035, -14), ends(y, .002, .004), squelch(.13, -9)]) * .36


def caller(x):  # no carrier, no hiss, all of his voice: too near. A second of it, a hair behind and a hair flat.
    y = high(x, 130); y = low(y, 4600, 3); y = y + .5 * low(y, 260, 1)
    y = y / loud(y)
    second = np.concatenate([quiet(.017), bent_pitch(y, .985)])[:len(y)]; second = np.pad(second, (0, len(y) - len(second)))
    return ends(np.tanh((y + .38 * second) * .55) * .46, .01, .06)


def bent_pitch(x, pitch):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={pitch}:formant=preserved', '-f', 'f32le', '-ac', '1', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(float)


out, at, where = [], 0.0, {}
FADE = dict(man1=.55, man2=.45, man3=.25, man4=.15)  # (he comes in clearer as she listens)
for key, how, pieces in LINES:
    bits = []
    for take, a, b, after, *pitch in pieces:
        p = ends(takes[take][int(a * SR):int(b * SR)])
        if pitch: p = bent(p, pitch[0])
        bits += [p / loud(p) * .14, quiet(after)]
    x = np.concatenate(bits); said = len(x) / SR
    y = pa(x) if how == 'pa' else caller(x) if how == 'caller' else radio(x, FADE[key])
    if key == 'gz1': y = np.concatenate([ends(band(noise(int(.05 * SR)), 900, 3500, 2) * .2, .001, .02), y])
    if key == 'gz7': y = y[:int(said * SR)]; y[-int(.008 * SR):] *= np.linspace(1, 0, int(.008 * SR)); y = y * 1.15
    where[key] = dict(offset=round(at, 2), said=round(said, 2), long=round(len(y) / SR, 2))
    slot = np.ceil((len(y) / SR + .12) * 20) / 20
    out.append(np.pad(y, (0, int(round(slot * SR)) - len(y)))); at += slot
mix = np.concatenate(out); mix = np.clip(mix, -.97, .97)
dest = sys.argv[1] if len(sys.argv) > 1 else f'{HERE}/../../public/audio/sfx/gzVoice.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', dest], input=mix.astype(np.float32).tobytes(), check=True)
print(json.dumps(where)); print(f'{len(mix) / SR:.2f} s, {os.path.getsize(dest) // 1000} kB, peak {abs(mix).max():.2f}')
