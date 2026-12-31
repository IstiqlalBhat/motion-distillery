"""The small sounds of the things on the screen, played into the music of the film. Each landing, press and catch has its own touch on its exact frame, on a note the music is playing at that moment, and the music makes room for it. They are one more player, never a layer on top.
The craft is measured (research/SFX.md): a pop that bends into its note within 10 ms, a tick, a soft note under it, 12 dB gone in 20 to 60 ms, never the same twice. What a touch is made of is the film's own: "touch" in sound.json.

song.foley() calls it. The marks come from the film (marks.json). A mark may say `weight` 1 to 3, `note` (a degree of the key), `of` (another body), or `mute`."""
from groove import *
from space import Space
# what a thing is made of: where its tone lands (Hz), how far below it starts, how fast it bends, partials beside it (ratio, level), seconds to fall 12 dB, how much tick, how dull
BODY = dict(drop=(850, .62, .011, (), .034, 1., 9000), felt=(420, .84, .012, ((2.0, .12),), .042, .45, 3200), wood=(640, .97, .004, ((2.57, .34), (4.2, .10)), .024, .8, 7000), glass=(1180, .99, .004, ((2.32, .30), (4.25, .14)), .055, .9, 11000), shell=(700, .72, .010, ((2.3, .25),), .034, .9, 8500), rubber=(330, .55, .017, ((2., .18),), .046, .5, 4500))
BIG = dict(land=2, drop=3, click=2, grab=2, snap=2, pop=2, open=1); SMALL = ('tick', 'key', 'word')
MOVES = ('slide', 'travel', 'move', 'drag', 'rise', 'fall', 'dive', 'whoosh', 'pluck') # what only travels has no hit
def body(b): return BODY[b] if isinstance(b, str) else (b['tone'], 1 - b['bend'], .010, tuple(map(tuple, b.get('partials') or ())), b['ring'], b['tick'], b['dull'])
def touch(b, w, g):
    """One contact, about a fifth of a second, peak 1. No two calls are alike"""
    f, low, tau, more, fall, tick, dull = body(b); f = f * {1: 1.12, 2: 1., 3: .74}[w] * g.uniform(.86, 1.16); fall = .55 * fall * {1: .8, 2: 1., 3: 1.6}[w] * g.uniform(.85, 1.2); low = 1 - (1 - low) * g.uniform(.7, 1.3); tau *= g.uniform(.7, 1.4); t = T(.3)
    hz_ = f * (1 - (1 - low) * np.exp(-t / tau)); y = np.sin(phase(hz_) + g.uniform(0, .6)) + sum(a * g.uniform(.6, 1.4) * np.sin(phase(hz_ * r * g.uniform(.985, 1.015))) * np.exp(-t * r * 6) for r, a in more); y *= np.exp(-t * 1.38 / fall) * np.minimum(1, t / .0012); y = filt(y, 'lp', dull)
    y /= abs(y).max(); lo = g.uniform(150, 230); y += g.uniform(.12, .5) * np.sin(phase(lo * (.6 + .4 * np.exp(-t / .012)))) * np.exp(-t * 52) * np.minimum(1, t / .0015) # a little weight under it, that bends the other way
    if w == 3: y += .8 * np.sin(phase(92 * (1 + .35 * np.exp(-t / .02)))) * np.exp(-t * 15) * np.minimum(1, t / .004) # the largest have a floor under them
    n = T(.012); k = filt(filt(g.uniform(-1, 1, len(n)), 'hp', 3800), 'lp', 12500) * np.exp(-n * g.uniform(420, 800)); y /= abs(y).max(); y[:len(k)] += tick * 10 ** (g.uniform(-7, 3) / 20) * k / abs(k).max(); return fade(y / abs(y).max(), .0004, .02)
def voice(b, n, d):
    """The note under a touch, made of the same stuff as the thing itself: its partials, its bend, its brightness. So no two films share an instrument here"""
    f, low, tau, more, fall, tick, dull = body(b); f = hz(n); t = T(d); at = f * (1 - .25 * (1 - low) * np.exp(-t / tau)); y = np.sin(phase(at)) * np.exp(-t / (d * .42))
    for r, a in ((2., .4 * dull / 9000), (3., .25 * dull / 9000), *((r, 1.6 * a) for r, a in more)): y += a * np.sin(phase(at * r)) * np.exp(-t * r ** .7 / (d * .42))
    y = filt(y, 'lp', float(np.clip(dull, 1500, 12000))); return fade(.232 * y / np.sqrt((y[:int(.2 * SR)] ** 2).mean()), .0015, .02) # every material equally loud
def speck(b, g):
    """One of a run of small things: a letter, a tooth of a ratchet"""
    f = body(b)[0] * g.uniform(1.5, 2.6); t = T(.03); y = np.sin(2 * np.pi * f * t) * np.exp(-t * 260); y += .8 * filt(filt(g.uniform(-1, 1, len(t)), 'hp', 2600), 'lp', 9500) * np.exp(-t * 700); return fade(y / abs(y).max(), .0004, .005)
def sounding(x, t, scale=None):
    """The three pitch classes that are clearest in the music from t on. A generated piece has no chord sheet, so the notes are read out of its sound"""
    a = int(max(0, t - .05) * SR); s = x[a:a + int(.55 * SR)].mean(1); n = 1 << 16
    if len(s) < 4800 or abs(s).max() < 1e-4: return sorted(scale or [0, 4, 7])[:3]
    F = abs(np.fft.rfft(s * np.hanning(len(s)), n)); f = np.fft.rfftfreq(n, 1 / SR); pk, _ = signal.find_peaks(F, distance=6); pk = pk[(f[pk] > 160) & (f[pk] < 1800)]; pk = pk[np.argsort(-F[pk])[:14]]; m = 69 + 12 * np.log2(f[pk] / 440); C = np.zeros(12) # only what stands out as a tone: a drum sweeps through every note
    np.add.at(C, np.round(m).astype(int) % 12, F[pk] * (abs(m - np.round(m)) < .3))
    if scale: C *= [1. if i in scale else .1 for i in range(12)]
    return [int(i) for i in np.argsort(-C)[:3] if C[i] > .12 * C.max()]
def key_of(x):
    """The seven notes a piece is made of, from its own sound: the diatonic set that holds most of it"""
    C = np.zeros(12)
    for t in np.arange(.3, len(x) / SR - .6, .5):
        for r, i in enumerate(sounding(x, t)): C[i] += 3 - r
    sets = [[(k + q) % 12 for q in (0, 2, 4, 5, 7, 9, 11)] for k in range(12)]; return max(sets, key=lambda s: C[s].sum())
def in_key(song, scale):
    """The seven notes from the first degree up, so that a note given as a degree fits what is really played: in the key that was ordered if the piece kept to it, otherwise in the one it is in"""
    f = song.here / 'sound.json'; k = str((json.loads(f.read_text()).get('music') or {}).get('key') or '').split() if f.exists() else []; have = [int(q) for q in scale]
    root = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}.get(k[0][:1].upper()) if k else song.tonic if getattr(song, 'keyed', True) else have[0]
    if root is None: root = have[0]
    if k: root = (root + k[0].count('#') - k[0][1:].count('b')) % 12
    if root not in have: root = have[0]
    i = have.index(root); return have[i:] + have[:i]
def played(marks, dur):
    """The marks that are heard. Two things in the same instant are one sound, the heavier"""
    out = []; w = lambda m: int(m.get('weight', BIG.get(m['kind'], 2)))
    for m in sorted(marks, key=lambda m: m['t']):
        if m.get('mute') or m['kind'] in MOVES or not 0 <= m['t'] < dur - .02: continue
        p = out[-1] if out else None
        if p and 'keys' not in (m['kind'], p['kind']) and m['t'] - p['t'] < .045:
            if w(m) > w(p): out[-1] = {**m, 't': p['t']}
            continue
        out.append(m)
    return out
def play(song, marks, b, level=1.):
    """Adds a bus `touch` to the song, and lets the music step back a little where each one falls, above the bass only"""
    g = np.random.default_rng(11); Q = played(marks, song.dur); mus = sum(song.bus.values()); hi = np.stack([filt(mus[:, c], 'hp', 500) for c in (0, 1)], 1); from_ = lambda t: float(np.sqrt((hi[int(max(0, t - .2) * SR):int((t + .2) * SR)] ** 2).mean()) + 1e-9); every = [from_(t) for t in np.arange(.3, song.dur - .3, .25)]; mid = float(np.median(every)) if every else .05
    S = Space(song.n); song.hits = []; song.notes = []; notes = {}; prev = None; scale = song.scale if getattr(song, 'keyed', True) else key_of(mus)
    steps = in_key(song, scale)
    for i, m in enumerate(Q):
        t, kind = float(m['t']), m['kind']; of = m.get('of') if m.get('of') in BODY else b; x = float(m['x']) if 'x' in m else song.where(t, 1.)[0]; seat = (70 * x, -20 * float(m.get('y', 0)), 1.); ref = float(np.clip(from_(t), mid * .5, mid * 1.6)); put = lambda y, q, db: S.put(y, int(q * SR), seat, level * ref * 10 ** (db / 20))
        alone = kind in SMALL and min((abs(float(q['t']) - t) for q in Q if q is not m), default=9) > .15 # a small thing by itself is a light contact, not one of a run
        if kind == 'keys': # typing falls into the groove, with holes in it
            s = song.b / (4 if song.b < .62 else 8); k0 = int(np.ceil(t / s - 1e-6))
            for k in range(k0, int((t + float(m.get('dur') or .5)) / s) + 1):
                if k % 5 != 3 and k * s < song.dur - .05: put(speck(of, g), k * s, g.uniform(1, 5))
            continue
        if kind in SMALL and not alone: put(speck(of, g), t, g.uniform(2, 6)); continue
        w = int(np.clip(m.get('weight', 1 if alone else BIG.get(kind, 2)), 1, 3)); P = sorted({12 * o + q for o in (5, 6, 7) for q in sounding(mus, t, scale)}); P = [n for n in P if 72 <= n <= 89] or [76]; run = prev and prev[0] == kind and t - prev[1] < .8
        if m.get('note'): q = str(m['note']); k = int(q.strip("',")) - 1; n = 72 + (steps[0] if steps[0] < 7 else steps[0] - 12) + (steps[k % 7] - steps[0]) % 12 + 12 * (k // 7 + q.count("'") - q.count(','))
        elif run: n = next((q for q in P if q > prev[2]), P[-1] if P[-1] != prev[2] else P[-2 % len(P)]) # things that follow one another climb, like steps
        else: n = min((q for q in P if not prev or q != prev[2]), key=lambda q: abs(q - 79) + g.uniform(0, 4), default=P[0])
        prev = (kind, t, n); db = {1: 11., 2: 15., 3: 17.}[w] + g.uniform(-1, 1); put(touch(of, w, g), t, db); put(voice(of, n, {1: .3, 2: .42, 3: .7}[w] * float(np.clip((body(of)[4] / .04) ** .4, .7, 1.4))), t, db - 4); song.hits.append((t, w)); song.notes.append((t, n))
    touches = S.ears(.05) if S.w.any() else np.zeros((song.n, 2)); late = pong(touches, 3 * song.b / (4 if song.b < .75 else 8), .34, 3, 700, 5000); song.bus['touch'] = touches + .30 * late + .22 * hall(touches, .8, 500, 7000) # the room and the echo of the music, so they stand in it and not in front of it
    e = np.zeros(song.n); T_ = T(.32); shape_ = np.minimum(1, T_ / .004) * np.exp(-(np.maximum(0, T_ - .05) / .08) ** 1.4)
    for t, w in song.hits: a = int(t * SR); q = shape_[:song.n - a] * {1: .2, 2: .36, 3: .42}[w]; e[a:a + len(q)] = np.maximum(e[a:a + len(q)], q)
    for k, v in song.bus.items():
        if k not in ('touch', 'bass', 'sub', 'drums'): song.bus[k] = v - e[:, None] * signal.sosfiltfilt(signal.butter(1, 450, 'hp', fs=SR, output='sos'), v, axis=0) # no phase shift, or it would not step back but smear
