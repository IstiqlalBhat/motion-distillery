"""A band in a box: recorded instruments, chords that lead into each other, and an arrangement that goes somewhere.

    from band import *
    song = Song(HERE, feel='sunny', key='D', bpm=112, form=[('open', 2, 0), ('lift', 2, 1), ('drop', 6, 3), ('calm', 2, 0), ('final', 3, 3), ('end', 1, 'end')])
    song.play(); song.map(); song.foley(); song.finish()

Compose first. map() writes music.js, and the film places its moves on it. foley() comes last and plays the film's contacts in key.
"""
import json, re, subprocess
from pathlib import Path
import numpy as np
from scipy import signal
from synth import *
from synth import _write
import synth
from space import Space
BANK = Path(__file__).resolve().parent / 'bank'; INDEX = json.loads((BANK / 'bank.json').read_text()); _pcm = {}
def _load(p):
    if p not in _pcm: raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(BANK / p), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True).stdout; _pcm[p] = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)
    return _pcm[p]
def hit(name, pitch=0., d=None, soft=0.):
    """A recorded hit. pitch in semitones, d to cut it short, soft 0 to 1 rolls the top off"""
    x = _load(f'hit/{name}.flac')
    if pitch: r = 2 ** (pitch / 12); q = np.arange(0, len(x) - 1, r); x = np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    if d and d * SR < len(x): x = fade(x[:int(d * SR)], 0, min(.05, d / 3))
    return filt(x.T, 'lp', 16000 * (1 - .9 * soft)).T if soft else x
def note(inst, n, d=1., vel=1., rel=.12):
    """One note of a recorded instrument, n a MIDI number"""
    I = INDEX[inst]; i = int(np.argmin([abs(n - q) for q in I['notes']])); a = int(i * I['slot'] * SR) + max(0, I['start'][i] - 40); x = _load(inst + '.ogg')[a:int((i + 1) * I['slot'] * SR) - 200]; r = 2 ** ((n - I['notes'][i]) / 12)
    m = min(int((d + rel) * SR), int((len(x) - 2) / r)); q = np.arange(m) * r; y = np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1); k = min(int(rel * SR), m); y[m - k:] *= (np.linspace(1, 0, k) ** 1.6)[:, None]
    if vel < .85: y = filt(y.T, 'lp', 1500 + 13000 * vel ** 2).T
    return y * vel

# harmony ------------------------------------------------------------------
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
pc = lambda s: (PC[s[0].upper()] + s.count('#') - s[1:].count('b')) % 12
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '9': [4, 7, 10, 2], 'maj9': [4, 7, 11, 2], 'm9': [3, 7, 10, 2], 'add9': [0, 2, 4, 7], 'madd9': [0, 2, 3, 7], '6': [0, 4, 7, 9], '69': [4, 7, 9, 2], 'm11': [3, 10, 2, 5], '13': [4, 10, 2, 9], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '9sus4': [5, 7, 10, 2], '7sus4': [0, 5, 7, 10], 'dim': [0, 3, 6], 'm7b5': [0, 3, 6, 10]}
class Chord:
    def __init__(self, s):
        m = re.fullmatch(r'([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?', s); assert m and m[2] in QUAL, f'Unknown chord {s}'
        self.name, self.root = s, pc(m[1]); self.bass = pc(m[3]) if m[3] else self.root; self.pcs = [(self.root + q) % 12 for q in QUAL[m[2]]]; self.triad = [(self.root + q) % 12 for q in ([0, 3, 7] if m[2].startswith('m') and not m[2].startswith('maj') else [0, 4, 7])]
def lead(chords, centre=62, size=4):
    """Voice each chord as close as possible to the one before, so the hands barely move"""
    out, prev = [], None
    for c in chords:
        best = None; p = c.pcs[:size]
        for lo in range(centre - 11, centre + 4):
            v = sorted({next(n for n in range(lo, lo + 12) if n % 12 == q) for q in p}); gap = min(np.diff(v)) if len(v) > 1 else 9; mv = sum(min(abs(a - b) for b in prev) for a in v) if prev else 0; cost = mv + .35 * abs(np.mean(v) - centre) + (3 if gap < 2 and v[1] - v[0] < 2 else 0)
            if best is None or cost < best[0]: best = (cost, v)
        prev = best[1]; out.append(prev)
    return out
MODES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10]}

# Feels. Drums are sixteen steps: X loud, x normal, o ghost. Bass steps: 1 root, 5 fifth, 8 octave, a walks to the next root, - holds. Comp steps are chord hits.
# hook: four bars in scale degrees, eighth notes. ' up an octave, , down. - holds, . rests. Its rhythm repeats and its last bar answers: that is what makes it a tune.
FEELS = {
 'sunny': dict(bpm=(104, 118), mode='major', swing=.08, chords='IVmaj9 Vadd9 iii7 vi9', kit=dict(kick='kick_room', snare='snare_live', clap='clap_room', hat='hat', open='hat_open', shake='shaker', perc='conga_hi'),
   drums=dict(kick='X.....x...X.....', clap='....X.......X...', hat='x.o.x.o.x.o.x.oo', open='..............x.', shake='x.x.x.x.x.x.x.x.', perc='...o..x....o..x.'), bass=('finger', '1--.1.8.5--.1.a.'), comp=('muted', 'x..x..x.x..x.xx.'), bed=('rhodes', 'x-----x---------'), hook=('marimba', "5 . 3 5 . 6 5 . | 3 . 2 3 . 5 - . | 5 . 3 5 . 6 7 . | 7 . 6 5 - - . ."), double='flute', lead_oct=5),
 'house': dict(bpm=(120, 126), mode='minor', swing=.04, chords='i9 VImaj9 IIIadd9 VII6', kit=dict(kick='kick_house', snare='snare_dub', clap='clap', hat='hat_808', open='hat_open', shake='cabasa', perc='conga_mute'),
   drums=dict(kick='X...X...X...X...', clap='....X.......X..o', hat='..x...x...x...xo', open='..x...x...x...x.', shake='o.xoo.xoo.xoo.xo', perc='...x..o...x..x..'), bass=('synth', '..1.1..1..1.8..5'), comp=('stab', 'x..x..x...x..x..'), bed=('rhodes', 'x---------x-----'), hook=('pluck', "5 . . 5 . 3 . 4 | 5 . . 5 . 7 - . | 5 . . 5 . 3 . 4 | 2 . 1 - . . . ."), double='vibes', lead_oct=5),
 'pocket': dict(bpm=(84, 98), mode='dorian', swing=.30, chords='i9 IV13 VIImaj9 v7', kit=dict(kick='kick_jazz', snare='snare', clap='snap', hat='hat_jazz', open='hat_foot', shake='shaker', perc='rim'),
   drums=dict(kick='X......o..X..x..', clap='....X.......X...', hat='x.xox.x.x.xox.xo', open='................', shake='..o...o...o...o.', perc='.......o.o......'), bass=('upright', '1--..1.5--1..a..'), comp=('rhodes', 'x-----..x--x----'), bed=('rhodes', 'x---------------'), hook=('vibes', "5 - . 7 1' - . . | 6 5 . 4 5 - - . | 5 - . 7 1' - 2' . | 1' 7 . 5 4 - . ."), double='flute', lead_oct=5),
 'garage': dict(bpm=(128, 134), mode='minor', swing=.22, chords='VImaj9 v7 i9 iv9', kit=dict(kick='kick_tight', snare='snare_dub', clap='clap', hat='hat', open='hat_open', shake='cabasa', perc='wood'),
   drums=dict(kick='X.........x.....', clap='....X.......X...', hat='x.xx.xx.x.xx.xxo', open='..........x.....', shake='..x...x...x...x.', perc='.o....x..o....x.'), bass=('synth', '1-..5..1..8-..a.'), comp=('rhodes', '..x..x....x..x..'), bed=('pad', 'x---------------'), hook=('kalimba', "1' . 7 5 . . 7 . | 1' . 7 5 . 4 5 . | 1' . 7 5 . . 7 . | 1' . 7 4 - . . ."), double='pluck', lead_oct=5),
 'pulse': dict(bpm=(112, 126), mode='major', swing=0., chords='Iadd9 V/3 vi7 IVmaj9', kit=dict(kick='kick_soft', snare='tom_mid', clap='clap', hat='hat', open='ride', shake='shaker', perc='block'),
   drums=dict(kick='X.......X.....x.', clap='....x.......X...', hat='..x...x...x...x.', open='................', shake='xoxoxoxoxoxoxoxo', perc='x..o..x...o.x...'), bass=('upright', '1-----1-1-----8-'), comp=('pizz', 'x.xx.xx.x.xx.xx.'), bed=('strings', 'x---------------'), hook=('harp', "3 5 1' 5 2' 5 1' 5 | 2 5 7 5 2' 5 7 5 | 1 3 6 3 1' 3 6 3 | 1 4 6 4 1' - - ."), double='celesta', lead_oct=5),
 'night': dict(bpm=(136, 148), mode='minor', swing=0., chords='i9 VImaj7 iv9 v7', kit=dict(kick='kick_808', snare='snare', clap='clap', hat='hat_808', open='hat_open', shake='cabasa', perc='triangle_mute'),
   drums=dict(kick='X.....x....x....', clap='........X.......', hat='x.x.x.xxx.x.xoxo', open='......x.........', shake='................', perc='............x...'), bass=('synth', '1-----1----5----'), comp=('piano_soft', 'x-------x--x----'), bed=('choir', 'x---------------'), hook=('piano', "1' - - 7 5 - - . | 6 - - 5 3 - - . | 1' - - 7 5 - 3' - | 2' - - - 7 - . ."), double='celesta', lead_oct=5),
}
ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii']; NAMES = 'C Db D Eb E F Gb G Ab A Bb B'.split()

def answer(here, beat, hits, say=True):
    """keys.json is the plan picture and sound share: every keyframe that matters. Here the music answers it: `at` is the counted time, `heard` is where the ear will really meet it. The picture goes to `heard`"""
    p = Path(here) / 'keys.json'
    if not p.exists(): return
    K = json.loads(p.read_text()); was = json.dumps(K)
    for k in K:
        t = float(k['beat']) * beat; k['at'] = round(t, 3); near = [h for h in hits if abs(h[0] - t) <= .75 * beat and h[1] >= .7]; k.pop('heard', None)
        if k.get('sound', 'hit') == 'hit':
            if t < .05: k['heard'] = round(t, 3) # the film and its sound begin together
            elif near: k['heard'] = round(max(near, key=lambda h: h[1] - 1.2 * abs(h[0] - t) / beat)[0], 3)
            elif say: print(f'The music strikes nothing near "{k.get("what", "")}" at {t:.2f} s. Move this keyframe onto a hit in music.accents, or write the hit into the score')
        if 'to' in k: k['until'] = round(float(k['to']) * beat, 3)
    if json.dumps(K) != was: p.write_text('[\n' + ',\n'.join('  ' + json.dumps(k, ensure_ascii=False) for k in K) + '\n]\n')
def retell(song, f):
    """What the picture is told comes from the finished file, not from the parts before they were mixed: the hits in music.js, and `heard` in keys.json"""
    J = song.here / 'music.js'
    if Path(f).resolve() != (song.here / 'score.wav').resolve() or not (song.here / 'keys.json').exists(): return
    from take import accents, load
    song.truth = [(t, v) for t, v in accents(load(str(f))) if v >= .7]; answer(song.here, song.b, song.truth)
    if J.exists(): a, b = J.read_text().split('export default ', 1); d = json.loads(b.rstrip().rstrip(';')); d['accents'] = [[round(t, 3), round(v, 2)] for t, v in song.truth]; J.write_text(a + 'export default ' + json.dumps(d) + ';\n')
class Song(Session):
    def __init__(self, here, feel='sunny', key='C', form=(), bpm=None, seed=1, tail=0., **over):
        self.here = Path(here); f = {**FEELS[feel], **over}; self.f = f; self.feel = feel; self.kit = f['kit']; self.g = np.random.default_rng(seed); self.mode = f['mode']; self.tonic = pc(key)
        synth._rng = np.random.default_rng(seed + 6) # the same song every time, however many are written in one run
        bpm = 3600 / round(3600 / (bpm or sum(f['bpm']) / 2)); # every beat is a whole number of frames at 60 fps
        self.form = []; b = 0
        for name, bars, energy in form: self.form.append(dict(name=name, bar=b, bars=bars, energy=energy)); b += bars
        self.bars = b; super().__init__(b * 4 * 60 / bpm, bpm, tail); self.scale = [(self.tonic + q) % 12 for q in MODES[self.mode]]; prog = f['chords'].split(); self.chords = [Chord(self._roman(prog[i % len(prog)])) for i in range(int(np.ceil(b)))]; self.voices = lead(self.chords, 62); self.rnd = 0
    def _roman(self, s):
        """'vi9' in this key to a real chord. A plain name such as 'Am9' passes through"""
        m = re.match(r'(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(?![a-z]*[A-Z])', s)
        if not m or re.match(r'[A-G]', s): return s
        d = ROMAN.index(m[1].lower()); q = s[m.end():]; bass = ''
        if '/' in q: q, t = q.split('/'); bass = '/' + NAMES[self.scale[(d + int(t) - 1) % 7]]
        if m[1].islower() and not q.startswith('m') : q = 'm' + q
        return NAMES[self.scale[d]] + q + bass
    # time
    def at(self, bar, beat=0.): return (bar * 4 + beat) * self.b
    def step(self, bar, s): sw = self.f['swing'] * self.b / 4 if s % 2 else 0; return self.at(bar, s / 4) + sw
    def human(self, ms=5): return float(np.clip(self.g.normal(0, ms), -2 * ms, 2 * ms)) / 1000
    def chord(self, t): return self.chords[int(np.clip(t / self.at(1), 0, len(self.chords) - 1))]
    def section(self, bar): return next(s for s in reversed(self.form) if bar >= s['bar'])
    def pitch(self, tok, octave=5): up = tok.count("'") - tok.count(','); d = int(re.sub(r"[',]", '', tok)) - 1; k = MODES[self.mode]; return 12 * octave + self.tonic + k[d % 7] + 12 * (d // 7) + 12 * up + (0 if self.tonic < 7 else -12)
    # sounds that are not recorded
    def voice(self, inst, n, d, vel=1.):
        if inst == 'pluck': y = pluck(hz_name(n), min(d + .25, .6), 1500 + 3000 * vel, .3) * .9; m = mallet(hz_name(n), .3, .6) * .25; y[:len(m)] += m[:len(y)]; return y * vel
        if inst == 'synth': return sub(hz_name(n), d, None, 2.2) * vel
        return note(inst, n, d, vel)
    # parts, one bar each
    def drums(self, b, parts, vel=1., fill=False):
        F = {'X': 1., 'x': .74, 'o': .34}; lv = dict(kick=1., snare=.8, clap=.78, hat=.42, open=.32, shake=.28, perc=.30); pan = dict(hat=.18, open=.22, shake=-.35, perc=.4)
        for p in parts:
            for s, c in enumerate(self.f['drums'].get(p, '')):
                if c == '.' or (fill and s >= 12 and p in ('kick', 'hat', 'open')): continue
                v = F[c] * vel * (1 if p in ('kick', 'clap') else self.g.uniform(.82, 1.08)); t = self.step(b, s) + (0 if p == 'kick' else .004 if p == 'clap' else self.human(3)); n = self.kit[p]; d = {'open': .16, 'hat': .12}.get(p)
                self.add('drums', hit(n, self.g.uniform(-.4, .4) if p not in ('kick', 'clap') else 0, d), t, lv[p] * v, pan.get(p, 0), duck=p == 'kick')
                if p == 'clap' and c == 'X': self.add('drums', hit(self.kit['snare'], 0, .3), t, .42 * v)
    def bass(self, b, vel=1.):
        inst, pat = self.f['bass']; c = self.chords[b]; nx = self.chords[(b + 1) % self.bars]; r = 36 + c.bass if c.bass < 6 else 24 + c.bass; q = 36 + nx.bass if nx.bass < 6 else 24 + nx.bass
        for s, ch in enumerate(pat):
            if ch in '.-': continue
            ln = 1
            while s + ln < 16 and pat[s + ln] == '-': ln += 1
            n = {'1': r, '5': r + 7 if r < 33 else r - 5, '8': r + 12, 'a': q + (2 if q < r else -2 if q - 2 >= 24 else 1)}[ch]
            if ch == 'a' and n % 12 not in self.scale: n += 1 if (n + 1) % 12 in self.scale else -1
            d = (ln + .75) * self.b / 4; t = self.step(b, s); v = vel * (1 if s % 4 == 0 else .84); self.add('bass', self.voice(inst, n, d * .92, v), t, .95 if inst == 'synth' else .62)
            if inst != 'synth': self.add('sub', sub(hz_name(n), d * .8, None, 1.5) * v, t, .34)
    def comp(self, b, vel=1., which='comp'):
        inst, pat = self.f[which]; V = self.voices[b]; k = 0; pan = -.22 if which == 'comp' else .12
        for s, ch in enumerate(pat):
            if ch in '.-': continue
            ln = 1
            while s + ln < 16 and pat[s + ln] == '-': ln += 1
            d = max(.12, ln * self.b / 4 * (.9 if ln > 1 else .7)); t = self.step(b, s); v = vel * (.95 if s % 8 == 0 else self.g.uniform(.66, .84)); k += 1; bus = 'comp' if which == 'comp' else 'bed'
            if inst == 'stab': self.add(bus, stab([hz_name(n) for n in V], .26, 1500 + 2600 * vel), t, .34 * v, 0)
            elif inst == 'pad': self.add(bus, pad([hz_name(n) for n in V], d + .3, 900 + 900 * vel, .15), t, .26 * v)
            elif inst in ('pizz', 'muted'): self.add(bus, note(inst, V[(k * 3) % len(V)] + (12 if k % 4 == 3 else 0), d, v), t + self.human(4), .5, pan); (s % 8 == 0) and [self.add(bus, note(inst, n, d, v * .7), t + .006 * i, .3, pan) for i, n in enumerate(V)]
            else: [self.add(bus, note(inst, n, d, v), t + .007 * i + abs(self.human(3)), .36 / len(V) ** .4, pan + .12 * (i - 1.5)) for i, n in enumerate(V)]
    def tune(self, a, bars, vel=1., inst=None, octave=0, only=None, notes=None):
        """The hook over bars a to a + bars. only: how many bars of it to play"""
        name, text = self.f['hook']; inst = inst or name; B = [x.split() for x in (notes or text).split('|')]; e = self.b / 2
        for i in range(bars):
            if only and i % 4 >= only: continue
            row = B[i % len(B)]
            for j, tok in enumerate(row):
                if tok in '.-': continue
                ln = 1
                while j + ln < len(row) and row[j + ln] == '-': ln += 1
                n = self.pitch(tok, self.f['lead_oct']) + 12 * octave; t = self.step(a + i, j * 2) + abs(self.human(3)); v = vel * (1 if j % 4 == 0 else .82); x = self.voice(inst, n, ln * e * .95 + .1, v); self.add('lead', x, t, .55, .06); self.add('echo', x, t + 1.5 * self.b / 2 * 1., .13, .5 if j % 2 else -.5)
    def into(self, b, big=True):
        """The bar before a lift: the drums step aside, a roll and a rising breath lead into the next downbeat"""
        T0 = self.at(b + 1); n = 2 * self.b; V = self.voices[min(b + 1, len(self.voices) - 1)]; [self.add('fx', note('strings', q, n, .8, .02) * (np.linspace(0, 1, 1 + int((n + .02) * SR))[:int((n + .02) * SR), None] ** 2), T0 - n, .34 if big else .2) for q in V]
        for i, s in enumerate((12, 13, 14, 15) if big else (14, 15)): self.add('drums', hit(self.kit['snare'], i * .6, .2), self.step(b, s), .22 + .1 * i, -.1 + .1 * i)
    def drop(self, b, big=True):
        """The downbeat of a lift: a low hit, everything together. No cymbal wash: it reads as a whoosh"""
        t = self.at(b); big and self.add('fx', hit('impact', -5, .8, .5), t, .34); big and self.add('sub', sub(hz_name(24 + self.chords[b].bass + (12 if self.chords[b].bass < 4 else 0)), .7, None, 1.4), t, .4)
    def play(self):
        """Arrange the form. Energy 0: tune and chords, no drums. 1: pulse and bass arrive. 2: full band. 3: full band, tune doubled above. 'end': one last chord"""
        F = self.form
        for i, s in enumerate(F):
            a, n, e = s['bar'], s['bars'], s['energy']; nx = F[i + 1]['energy'] if i + 1 < len(F) else None; up = isinstance(e, int) and isinstance(nx, int) and nx > e; before = F[i - 1]['energy'] if i else None
            if e == 'end':
                t = self.at(a); V = self.voices[a] = lead([self.chords[a - 1], Chord(NAMES[self.tonic] + ('add9' if self.mode == 'major' else 'madd9'))])[1]; self.chords[a] = Chord(NAMES[self.tonic] + ('' if self.mode == 'major' else 'm')); bi = self.f['bed'][0]; bi = 'rhodes' if bi in ('pad', 'strings', 'choir') else bi
                [self.add('end', note(bi, q, 2.6, .9, .6), t + .012 * j, .30) for j, q in enumerate(V)]; [self.add('end', self.voice(self.f['hook'][0], self.pitch(d, 5), 1.6, .9), t + .09 * j * 1.5, .34) for j, d in enumerate(("1", "3", "5", "1'"))]; self.add('end', sub(hz_name(24 + self.tonic + (12 if self.tonic < 4 else 0)), 1.6, None, 1.4), t, .5); self.add('drums', hit(self.kit['kick']), t, .8); self.add('fx', hit('crash_soft', 0, .9), t, .2); continue
            if i and isinstance(before, int) and e > before: self.drop(a, e - before > 1 or e == 3)
            for b in range(a, a + n):
                last = b == a + n - 1; v = .8 + .07 * e
                if last and up: self.into(b, nx - e > 1)
                self.comp(b, (.88, .74, .8, .92)[e], 'bed')
                if e >= 1: self.comp(b, .5 + .14 * e); self.bass(b, .8 + .06 * e)
                if e == 1: self.drums(b, ['kick', 'shake', 'perc'], .72, last and up)
                elif e >= 2: self.drums(b, ['kick', 'clap', 'hat', 'shake', 'perc'] + (['open'] if e == 3 else []), v, last and (up or b % 4 == 3))
                if e >= 2 and last and not up and i + 1 < len(F): [self.add('drums', hit(x, 0, .3), self.step(b, q), .34, p) for q, x, p in ((13, 'tom_hi', .3), (14, 'tom_mid', 0), (15, 'tom_lo', -.3))]
            if e == 0: self.tune(a, n, .95, only=n if i else 2)
            elif e == 1: self.tune(a, n, .7, only=2)
            else: self.tune(a, n, .86); e == 3 and self.tune(a, n, .5, self.f['double'], 1 if self.f['double'] in ('celesta', 'vibes') else 0)
        return self
    def map(self):
        """music.js: where the bars, sections and drops are, for the film to move on"""
        d = dict(bpm=round(self.bpm, 6), beat=self.b, bars=self.bars, dur=round(self.dur, 6), feel=self.feel, sections=[dict(name=s['name'], bar=s['bar'], bars=s['bars'], energy=s['energy'], **{'from': round(self.at(s['bar']), 6), 'to': round(self.at(s['bar'] + s['bars']), 6)}) for s in self.form], chords=[c.name for c in self.chords])
        if self.bus: from take import accents; d['accents'] = [[round(t, 3), round(v, 2)] for t, v in getattr(self, 'truth', None) or accents(sum(self.bus.values())[:int(self.dur * SR)]) if v >= .7]; answer(self.here, self.b, d['accents'], False) # where the ear hears a hit, which is not everywhere the beat is counted
        text = '// Written by score.py. Change the music there.\nexport default ' + json.dumps(d) + ';\n'; p = self.here / 'music.js'
        if not p.exists() or p.read_text() != text: p.write_text(text)
        return d
    # the picture, played by the band
    def tone(self, t, i=0, octave=5): q = self.chord(t).triad; return 12 * octave + q[i % 3] + 12 * (i // 3) - (12 if q[i % 3] > 7 else 0)
    made = None
    def has(self, kind): return [n for n, v in (self.made or {'sounds': {}})['sounds'].items() if kind in v['for'] and v.get('score', 10) >= 4.5 and (self.here / f'sound/{n}.flac').exists()]
    def clip(self, kind):
        """A generated sound for this kind of moment, or None. More than one is used in turn"""
        q = self.has(kind)
        if not q: return None
        self.turns = getattr(self, 'turns', {}); i = self.turns[kind] = self.turns.get(kind, -1) + 1; n = q[i % len(q)]; return _load(self.here / f'sound/{n}.flac') * self.made['sounds'][n].get('gain', 1)
    def picture(self, name):
        """A track of motion.json at audio rate / 64, or None before the film has been drawn"""
        if not hasattr(self, '_mo'): p = self.here / 'motion.json'; self._mo = json.loads(p.read_text()) if p.exists() else None
        if not self._mo: return None
        v = np.array(self._mo[name], float); return np.interp(np.arange(self.n // 64 + 1) * 64 / SR, (np.arange(len(v)) + .5) / self._mo['fps'], v)
    def where(self, t, wide=70., d=1.):
        """Where on the screen the movement is at t, as a place around the listener"""
        x, y = self.picture('x'), self.picture('y'); i = min(int(t * SR / 64), len(x) - 1) if x is not None else 0; return (wide * float(x[i]), -30 * float(y[i]), d) if x is not None else (0, 0, d)
    def foley(self, marks=None, level=1.):
        """What is touched on the screen, played into the music: see touch.py. A kind of mark that has a sound of its own in sound.json gets that one. Nothing sounds that is not seen: no bed, no struck chord, no air"""
        p = self.here / 'marks.json'; marks = marks if marks is not None else json.loads(p.read_text())['marks'] if p.exists() else []; S = self.space = Space(self.n); seen = {}
        rank = dict(drop=9, land=8, open=6, slide=6, click=5, grab=5, snap=5, pop=4, word=3, tick=2, key=2, keys=1)
        for m in marks:
            if m.get('mute') or not self.has(m['kind']): continue
            t = float(m['t']); r = rank.get(m['kind'], 4)
            if t < self.dur - .05 and r > seen.get(t, (0,))[0]: seen[t] = (r, m)
        for k, (t, (r, m)) in enumerate(sorted(seen.items())): az, el, d = (m['x'] * 70, -m['y'] * 30, 1.) if 'x' in m else self.where(t); S.put(self.clip(m['kind']) * (1 + .12 * np.sin(k * 2.4)), int(t * SR), (az, el, d), (.6 if r > 2 else .3) * level)
        f = self.here / 'sound.json'; j = json.loads(f.read_text()) if f.exists() else {}; b = j.get('touch'); say = j.get('marks') or []; marks = [{**m, **next(({k: v for k, v in q.items() if k != 't'} for q in say if abs(float(q['t']) - m['t']) < .06), {})} for m in marks] # the composer's word on a mark wins
        if b and b != 'none' and marks: import touch; touch.play(self, [m for m in marks if not self.has(m['kind'])], b, level)
    def surround(self, lv):
        """Seat the band around the listener: chords at the sides, the bed behind, the tune ahead and above, its echo circling. Kick, bass and half of everything stay in the plain mix, so speakers and phones keep the song"""
        S = Space(self.n); turn = np.arange(self.n // 64 + 1) * 64 / SR * 12; ix = lambda t: np.minimum((np.asarray(t) * SR / 64).astype(int), len(turn) - 1); lap = 16 * self.b
        seat = dict(comp=lambda s: lambda t: (s * 72 + 0 * t, 0 * t, 1 + 0 * t), bed=lambda s: lambda t: (s * 118 + turn[ix(t)] * .25, 15 + 0 * t, 1.1 + 0 * t), lead=lambda s: lambda t: (s * 14 + 62 * np.sin(2 * np.pi * t / lap), 24 + 0 * t, 1 + 0 * t), echo=lambda s: lambda t: (s * 60 + turn[ix(t)], 10 + 0 * t, 1.1 + 0 * t))
        for k, f in seat.items():
            if k not in self.bus: continue
            x = self.bus[k] * lv.get(k, 1); x = self.duck(x) if k in ('comp', 'bed') else x; [S.put(x[:, c], 0, f(s), .8, doppler=False) for c, s in ((0, -1), (1, 1))]; self.bus[k] = self.bus[k] * .4
        self.bus['space'] = S.ears(); music = sum(x * dict(lv, space=1.25).get(k, 1) for k, x in self.bus.items() if k not in ('foley', 'sub', 'fx', 'place', 'touch')); self.sits = {}
        for k, name, under in (('space', 'contacts', lv['under']),):
            if hasattr(self, k): self.bus[name], self.sits[name] = beneath(getattr(self, k).ears(), music, under)
        if 'place' in self.bus: self.bus['place'] = beneath(self.bus['place'], music, lv['under'] + 3)[0]
    def shape(self, lv):
        """Hold every section to its place: calm bars well under the full ones, the last chord just under the peak. Only ever turns down"""
        mix = sum(x * lv.get(k, 1) for k, x in self.bus.items()); db = lambda s: 20 * np.log10(np.sqrt((mix[int(self.at(s['bar']) * SR):int(self.at(s['bar'] + s['bars']) * SR)] ** 2).mean()) + 1e-6); real = [db(s) for s in self.form]
        full = [v for s, v in zip(self.form, real) if s['energy'] in (2, 3)]
        if not full: return
        top = max(full); pts = []; want = {'stop': 0, 0: -9, 1: -4.5, 2: -1.5, 3: 0, 'end': -2.5}
        for s, v in zip(self.form, real): g = 10 ** (min(0, top + want[s['energy']] - v) / 20); a = self.at(s['bar']); pts += [(a - .004, g) if not pts else (a, g), (self.at(s['bar'] + s['bars']) - .03, g)]
        self.arc(pts)
    def weigh(self, lv):
        """mix.json: music against effects as they go into the file, for the reviewer. over: how far the loudest effect stands over the music around it, in dB. Below 0 is under"""
        self.touched = [[round(t, 3), w] for t, w in getattr(self, 'hits', [])]; fx = [x * lv.get(k, 1) for k, x in self.bus.items() if k in ('contacts', 'foley', 'place')]; band = [x * lv.get(k, 1) for k, x in self.bus.items() if k not in ('contacts', 'foley', 'place', 'sub', 'fx', 'touch')]
        if not band or not self.here.is_dir(): return
        if not fx or max(abs(x).max() for x in fx) < 1e-4: (self.here / 'mix.json').write_text(json.dumps(dict(music=round(float(loudness(sum(band))), 1), effects=None, over=None, touches=self.touched))); return # the score and nothing else
        f, m = heard(sum(fx), .05), heard(sum(band), .4); whole = 10 * np.log10(np.mean(10 ** (m / 10)) + 1e-12); d = f - np.maximum(m, whole - 14); i = int(d.argmax()); self.over = float(d[i]); (self.here / 'mix.json').write_text(json.dumps(dict(music=round(float(loudness(sum(band))), 1), effects=round(float(loudness(sum(fx))), 1), over=round(float(d[i]), 1), at=round(i / 100, 2), touches=self.touched)))
    def finish(self, path=None, lufs=-14., stems=False, **levels):
        """Seat, shape, mix and limit. space: level of the band around the listener. under: how many dB the effects stay below the music that is playing at that moment"""
        lv = dict(under=6., contacts=1., track=1., drums=.78, bass=.48, sub=.72, comp=.74, bed=.62, lead=.80, echo=1., fx=.62, foley=.62, end=.95); lv.update(levels); self.surround(lv); lv['space'] = levels.get('space', 1.25); self.shape(lv); self.weigh(lv)
        for k, amt in dict(comp=.55, bed=.6, lead=.22, echo=.5, foley=.3, end=.4, drums=.10).items(): # width: a short late copy of the upper half, opposite on the two sides, so mono stays intact
            if k in self.bus: x = self.bus[k]; m = filt(x.mean(1), 'hp', 260); q = int(.0113 * SR); late = np.concatenate([np.zeros(q), m])[:len(m)]; self.bus[k] = x + amt * np.stack([late, -late], 1)
        L = self.master(path or self.here / 'score.wav', levels=lv, sends=dict(space=.10, drums=.05, comp=.22, bed=.22, lead=.20, echo=.45, fx=.25, foley=.22, end=.35), ducks=('bass', 'sub', 'bed', 'comp', 'pad'), lufs=lufs, stems=stems, lead=self.feel != 'score' or bool(getattr(self, 'plan', None)), air=0. if self.made is not None else 1.5 if self.feel == 'score' else 5.5); retell(self, path or self.here / 'score.wav'); print(f'score.wav {self.dur:.2f} s, {self.feel} at {self.bpm:.2f} bpm, {L:.1f} LUFS' + (f'. Loudest effect {self.over:+.0f} dB against the music' if getattr(self, 'over', None) is not None else '')) # a finished track already has its top; return L
def heard(x, win=.1, hop=480):
    """Loudness as the ear weighs it, every 10 ms, in dB"""
    x = x if x.ndim == 2 else np.stack([x, x], 1); y = signal.sosfilt(signal.butter(2, 90, 'hp', fs=SR, output='sos'), x, axis=0); y = y + .58 * signal.sosfilt(signal.butter(1, 1500, 'hp', fs=SR, output='sos'), y, axis=0); p = (y ** 2).sum(1); n = len(p) // hop + 1; p = np.pad(p, (0, n * hop - len(p))).reshape(n, hop).mean(1); k = max(1, int(win * SR / hop)); return 10 * np.log10(np.convolve(p, np.ones(k) / k, 'same') + 1e-12)
def beneath(x, music, under):
    """Holds effects this far below the music that plays around them. Only ever turns down, in time for the attack. Returns the sound, and how far under its loudest moment ends up"""
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d
    m = heard(music, .4); whole = 10 * np.log10(np.mean(10 ** (m / 10)) + 1e-12); m = np.maximum(gaussian_filter1d(m, 20), whole - 12); e = maximum_filter1d(heard(x, .05), 5); g = gaussian_filter1d(minimum_filter1d(np.minimum(0, m - under - e), 15), 3)
    y = x * 10 ** (np.interp(np.arange(len(x)), np.arange(len(g)) * 480 + 240, g) / 20)[:, None]; loud = heard(y, .05); q = loud > loud.max() - 40; return y, (float((m - loud)[q].min()) if loud.max() > -70 else None)
class Track(Song):
    """The same film, on music and sounds made by compose. Reads sound.json for the form and sound/ for the chosen takes. play, map, foley and finish are the band's"""
    keyed = False # what a generated piece really plays is read out of its sound
    def __init__(self, here, **o):
        here = Path(here); m = json.loads((here / 'sound.json').read_text())['music']; f = here / 'sound/index.json'
        if not (here / 'sound/music.flac').exists(): raise SystemExit(f'No music yet. Run: node engine/cli.mjs compose {here}')
        super().__init__(here, form=[tuple(x[:3]) for x in m['form']], bpm=m['bpm'], **o); self.made = json.loads(f.read_text()); self.feel = 'track'; seen = {q.get('name') for q in json.loads((here / 'sound.json').read_text()).get('sounds') or [] if q.get('seen')}; self.made['sounds'] = {n: v for n, v in self.made['sounds'].items() if n in seen} # a sound whose cause nobody can point at is not played
    def play(self):
        from take import even
        x = even(_load(self.here / 'sound/music.flac'))[:self.n].copy()
        for s in self.form: # a stop that was ordered: everybody out, and what is left of the chord rings on, because a full band after pure silence makes people jump
            if s['energy'] == 'stop': a, z = int(self.at(s['bar']) * SR), min(len(x), int(self.at(s['bar'] + s['bars']) * SR)); ring = signal.sosfiltfilt(signal.butter(2, (200, 2000), 'bp', fs=SR, output='sos'), x[a:z], axis=0); u = np.arange(z - a) / SR; r_ = lambda q: float(np.sqrt((q ** 2).mean())) if len(q) else 0.; keep = float(np.clip(.4 * r_(x[max(0, a - 2 * SR):a]) / (r_(ring) + 1e-9), .35, 2.)); x[a:z] = x[a:z] * np.exp(-u / .12)[:, None] + ring * (keep * (1 - np.exp(-u / .12)))[:, None] # what the players already let ring is not turned down again
        self.add('track', x, 0, 1.); self.places(); return self
    def places(self):
        """The sound of each place in the film, laid under the sections it was ordered for, and crossed with the next"""
        spans = {s['name']: (self.at(s['bar']), self.at(s['bar'] + s['bars'])) for s in self.form}
        for n, v in self.made['sounds'].items():
            f = self.here / f'sound/{n}.flac'
            for d in v.get('during') or []:
                if not f.exists() or not (isinstance(d, list) or d in spans): continue
                a, z = d if isinstance(d, list) else spans[d]; a, z = max(0., a - .25), min(self.dur, z + .25); x = _load(f); m = int((z - a) * SR); y = np.tile(x, (m // len(x) + 1, 1))[:m]; k = min(m // 2, int(.6 * SR)); w = np.ones(m); w[:k] = np.sin(np.linspace(0, np.pi / 2, k)); w[m - k:] = np.cos(np.linspace(0, np.pi / 2, k)); self.add('place', y * w[:, None], a, .5 * v.get('gain', 1))
    def shape(self, lv): pass # its loud and quiet are the players' own
    def finish(self, path=None, lufs=-16., stems=False, **levels): return super().finish(path, lufs, stems, **levels) # louder than this and the limiter begins to press on the players
def hz_name(n): return int(n)
