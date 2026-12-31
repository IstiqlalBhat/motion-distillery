"""Score for Supabase. 112.5 bpm, E major. The row is a glazed tile on wood, and its three values are three notes: B, E, F sharp. Every shot replays them in its own way, and the chord changes when the picture does."""
import sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[1] / 'engine/audio'))
from synth import *
M = load_marks(HERE / 'marks.json'); D = M['dur']; s = Session(D, M['bpm']); at = lambda n: n * s.b; F = {x['name']: x['from'] for x in M['shots']}; Z = {x['name']: x['to'] for x in M['shots']}; NOTE = ['B4', 'E5', 'F#5']; i_ = 0; g = np.random.default_rng(12)
def tile(n='E5', d=.5, hard=1.):
    """A glazed tile set down on wood: a dry contact, a pitched body that does not quite agree with itself, a short wooden floor"""
    t = T(d); f = hz(n); y = sum(a * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t * k) for r, a, k in ((1, 1, 9), (2.01, .28, 17), (2.76, .34 * hard, 30), (5.4, .20 * hard, 70))); y += .55 * np.sin(phase(150 + 120 * np.exp(-t * 60))) * np.exp(-t * 38); y[:int(.02 * SR)] += .5 * hard * filt(noise(.02), 'hp', 2200) * np.exp(-T(.02) * 260); return fade(y * .62, .0004)
def felt(f=170):
    t = T(.16); return fade(np.sin(phase(f + 60 * np.exp(-t * 50))) * np.exp(-t * 30) + .35 * filt(noise(.16), 'lp', 900) * np.exp(-t * 60) + .2 * noise(.16) * np.exp(-t * 500), .0004)
# in front -----------------------------------------------------------------
for m in M['marks']:
    t, k, n = m['t'], m['kind'], m.get('n', 0); i_ += 1; p = .3 * np.sin(i_ * 2.4); v = 1 + .03 * np.sin(i_ * 1.7)
    if k == 'cut':
        if m['shot'] == 'table': continue
        s.add('fore', felt(150 * v), t, .62); s.add('fore', tick(2100 * v), t, .40, p); s.add('air', whoosh(.30, 260, 2600, .93), t - .28, .26)
    elif k == 'lay': s.add('fore', tile(NOTE[n]), t, .72, -.25 + .25 * n)
    elif k == 'word':
        s.add('fore', drip(330 * v, 1.5, .08), t, .42, p); s.add('fore', tick(2500 * v), t, .22, p)
        if t < F['table']: s.add('fore', zip_(.34, 300, 3400, False), t - .05, .30)
    elif k == 'spread': [s.add('fore', tile(x, .3, .7), t + .035 * j, .34 - .03 * j, (-1) ** j * .4) for j, x in enumerate(('E4', 'F#4', 'B4', 'E5', 'F#5'))]
    elif k == 'keys': s.add('fore', key(), t, .26 + .08 * g.random(), .2 * g.uniform(-1, 1))
    elif k == 'press': s.add('fore', click(), t, .60); s.add('fore', tile('E5'), t + .012, .55)
    elif k == 'tick': s.add('fore', tick(2300 * v), t, .42, p); s.add('fore', felt(240), t, .2)
    elif k == 'deny': s.add('fore', click(), t, .42, .25); s.add('fore', felt(92), t + .01, .85); s.add('fore', felt(82), t + .11, .55)
    elif k == 'chord': [s.add('fore', tile(x, .7), t, .42, (j - 1) * .7) for j, x in enumerate(NOTE)]
    elif k == 'open': s.add('fore', zip_(.32, 320, 5200), t, .42); s.add('fore', felt(120), t, .7); s.add('fore', click(), t, .3)
    elif k == 'shut': s.add('fore', zip_(.18, 400, 4200, False), t - .15, .34); s.add('fore', tile('E5'), t, .6); s.add('fore', click(), t, .45)
    elif k == 'gather': s.add('fore', tile(NOTE[n], .4), t, .5, -.3 + .3 * n); s.add('fore', zip_(.16, 500, 3800, False), t, .14)
    elif k == 'stack': s.add('fore', felt(120 + 9 * n), t, .72); s.add('fore', tile(('E4', 'F#4', 'G#4', 'B4', 'C#5', 'E5', 'F#5')[n], .35), t, .46, -.3 + .1 * n)
    elif k == 'collapse': s.add('fore', zip_(.2, 260, 5200), t - .2, .42); s.add('fore', click(), t, .5); s.add('fore', thud(58), t, .8)
    elif k == 'step': s.add('fore', tile(('B4', 'E5', 'F#5', 'B5')[n], .45), t, .55, -.45 + .3 * n); s.add('fore', felt(180), t, .3)
    elif k == 'fly': s.add('air', whoosh(1.1, 160, 2600, .5), t, .42)
    elif k == 'bloom': s.add('fore', thud(46), t, .85); [s.add('fore', tile(x, .5, .6), t + .06 * j, .40 - .025 * j, (-1) ** j * min(.8, .12 * j)) for j, x in enumerate(('E4', 'B4', 'E5', 'F#5', 'B5', 'E6', 'F#6'))]
    elif k == 'slide': s.add('fore', click(), t, .5); s.add('fore', zip_(.2, 400, 3600, False), t, .34); s.add('fore', felt(130), t + .2, .55)
    elif k == 'split': s.add('fore', bite(.8)[:int(.2 * SR)], t, .34); s.add('fore', tile('B4', .9), t, .5, -.5); s.add('fore', tile('F#5', .9), t, .5, .5)
    elif k == 'name': s.add('fore', tile('E5', .9), t, .62); s.add('fore', drip(494, 1.4, .14), t, .3)
# behind: one chord for each shot, a wooden pulse, a round bass ---------------
CH = {'one': ('E3', 'B3', 'F#4'), 'table': ('E3', 'B3', 'F#4', 'G#4'), 'api': ('C#3', 'B3', 'E4', 'G#4'), 'only': ('A2', 'E3', 'B3', 'C#4'), 'live': ('E3', 'G#3', 'B3', 'F#4'), 'photo': ('C#3', 'G#3', 'B3', 'E4'), 'meaning': ('A2', 'E3', 'G#3', 'C#4'), 'all': ('B2', 'F#3', 'A3', 'E4'), 'weekend': ('A2', 'E3', 'B3', 'C#4'), 'millions': ('E3', 'B3', 'F#4', 'G#4'), 'host': ('C#3', 'G#3', 'B3', 'E4')}
FALL = next(m['t'] for m in M['marks'] if m['kind'] == 'collapse'); END = F['end']
for name, c in CH.items():
    a, z = F[name], Z[name]; n = round((z - a) / s.b); big = name in ('live', 'all', 'millions', 'weekend'); s.add('pad', pad(c, z - a + .5, 1500 if name == 'millions' else 800, .3), a, .26 if name == 'millions' else .17)
    if name == 'one': s.add('keys', keys(c, 2.4, .7), a, .4); continue
    root = c[0]; low = root if int(root[-1]) < 3 else root[:-1] + '2'
    for b in range(n):
        t = a + at(b)
        if b % 4 == 0: s.add('keys', keys(c, 2.0), t, .42)
        if b % 4 == 2: s.add('keys', keys(c[1:], .9, .7), t + at(.5), .26, .15)
        if name == 'photo': continue
        s.add('drums', kick(.2, .18, 45), t, .42 if name != 'table' else .24, duck=True)
        if b % 2: s.add('drums', rim(), t, .26, .2)
        for q in range(4):
            if q in (1, 2, 3) and (q != 1 or big): s.add('drums', shaker(), t + at(q / 4) + (.010 if q % 2 else 0), (.10, .10, .24, .12)[q], -.3)
        if big or name in ('api', 'meaning'): [s.add('ost', mallet(c[1 + (b * 2 + j) % (len(c) - 1)][:-1] + '4', .3, .5), t + at(o), .17, .35 * (-1) ** j) for j, o in enumerate((.25, .75))]
        s.add('bass', sub(low, .42 if b % 4 else .8, None, 1.6), t, .40 if b % 2 == 0 else .24)
for q in list(s.bus):
    if q not in ('fore', 'air'): s.gate(q, [(FALL - .02, F['weekend']), (END, D)])
s.add('end', keys(['E3', 'B3', 'F#4', 'G#4', 'B4'], 2.8), END + at(2), .55); s.add('end', sub('E2', 1.0, None, 1.6), END + at(2), .42); s.add('end', bell('B5', 1.4), END + at(3.5), .07)
s.arc([(0, .55), (F['table'], .7), (F['api'], .85), (F['live'], 1), (F['photo'] - .02, 1), (F['photo'], .55), (F['meaning'], .8), (F['all'], .85), (FALL, 1), (F['weekend'], .75), (F['millions'] + .5, .7), (F['millions'] + 1.05, 1.15), (F['host'], .9), (D, .9)], ['drums', 'bass', 'pad', 'keys', 'ost'])
L = s.master(HERE / 'score.wav', levels={'fore': 1.0, 'keys': .68, 'bass': .66, 'drums': .66, 'pad': .62, 'ost': .7, 'air': .5, 'end': .95}, sends={'fore': .20, 'keys': .22, 'pad': .25, 'ost': .25, 'air': .15, 'end': .35}, ducks=('bass', 'pad', 'keys'), lufs=-15)
print(f'score.wav {D:.2f}s, {L:.1f} LUFS')
