"""Music under pictures that are replaced whole: the clock of the cuts, and two ways to fill it. Scored lays music that was composed for the film. Swell is a plain stand-in for when nothing can be generated: a few notes on one soft mallet over one held chord.

    from swell import *
    song = Swell(HERE, key='E', bpm=100, worlds=[2, 2, 2, 1, 1, 1, 1, .5, .5, .5, .5], name=3, mark=5, notes="5 2' 1'", voice='piano_soft')
    song.play(); song.map(); song.finish()

worlds: how long each picture stays, in beats, quarters allowed. They should get shorter. name: beats of near silence before the last picture, or 0 when the music plays on through it. mark: beats of the last picture.
notes: the cell, in degrees of the key, ' an octave up. It is this film's own. Every picture that is long enough begins on one of its notes.
With generated music, use Scored, below, in place of Swell.
map() writes music.js with `cuts`, the start of every picture: horizon.js places the film on them.
"""
from band import *
from band import _load
class Swell(Session):
    def __init__(self, here, key='E', mode='major', bpm=100, worlds=(), name=3, mark=5, notes="5 2' 1'", voice='piano_soft', rise=20., seed=1):
        self.here = Path(here); bpm = 3600 / (4 * max(5, round(900 / bpm))); w = [round(q * 4) / 4 for q in worlds]; assert w and min(w) >= .25, 'worlds: beats for each picture, a quarter or more'
        self.cut = np.cumsum([0, *w]) * 60 / bpm; self.T = float(self.cut[-1]); self.beats = sum(w); total = self.beats + name + mark; super().__init__(total * 60 / bpm, bpm); self.M = self.T + name * self.b
        self.key, self.mode, self.tonic, self.row, self.voice, self.rise = key, mode, pc(key), notes.split(), voice, rise; self.g = np.random.default_rng(seed); synth._rng = np.random.default_rng(seed + 6)
    def pitch(self, tok, octave=5): up = tok.count("'") - tok.count(','); d = int(re.sub(r"[',]", '', tok)) - 1; k = MODES[self.mode]; return 12 * octave + self.tonic + k[d % 7] + 12 * (d // 7 + up) - (12 if self.tonic > 6 else 0)
    def strike(self, t, tok, vel, bus='notes'):
        """One note of the cell, on the one instrument that has it, close and soft"""
        self.add(bus, note(self.voice, self.pitch(tok), 2.4, .5 + .2 * vel, .6), t, .19 + .45 * vel if bus == 'notes' else .30, float(self.g.uniform(-.2, .2)))
    def warm(self, n, secs, open_):
        """A held tone with no attack and no player: a few slow, slightly parted partials, whose upper ones come in as it opens. open_: 0 to 1 along the tone"""
        t = np.arange(int(secs * SR)) / SR; o = np.interp(t, np.linspace(0, secs, len(open_)), open_); y = np.zeros((len(t), 2)); f = hz(n)
        for h in range(1, 9):
            if f * h > 2600: break
            g = np.exp(-(h - 1) * (1.7 - 1.15 * o)) / h ** .4
            for c in (0, 1): y[:, c] += g * (1 + .18 * np.sin(2 * np.pi * t * (.11 + .03 * h) + h + 2 * c)) * sum(np.sin(2 * np.pi * f * h * (1 + d) * t + (h if f * h <= 90 else self.g.uniform(0, 6.28))) for d in ((-.0011 * (1 + c), .0013) if f * h > 90 else (0, 0))) / 2 # the lowest is one steady tone, or it would beat
        return y * .25
    def chord(self):
        """Root, fifth, tenth and ninth, wide apart. It never changes: the picture does"""
        r = 24 + self.tonic + (12 if self.tonic < 4 else 0); return ((r, 0., 1.), (r + 12, .1, .55), (r + 19, .3, .34), (r + 24 + (4 if self.mode == 'major' else 3), .45, .26), (r + 38, .62, .16))
    def play(self):
        n = self.n; t = np.arange(n) / SR; T, M, b = self.T, self.M, self.b; j = 0; last = -9.
        for i, (c, z) in enumerate(zip(self.cut[:-1], self.cut[1:])): # the pictures change on the notes of the tune. Once they are shorter than a note can be, the tune keeps its pace and they outrun it
            for q in (c, *(c + k * b for k in range(1 if i else 2, int(round((z - c) / b))))):
                if q - last < .9 * min(b, .55) or (q != c and z - q < .9 * min(b, .55)): continue # a note between never takes the place of the one on the cut
                self.strike(float(q), self.row[j % len(self.row)], float(q / T)); last = q; j += 1
        if M - T < .05: # no stop: the piece plays on, opens a little under the last picture, and ends by itself
            for p, a, g in self.chord(): s = a * T; y = self.warm(p, self.dur - s, np.linspace(.15, .8, 60)); u = np.arange(len(y)) / SR + s; top = 10 ** ((np.clip(u / T, 0, 1) ** 1.1 - 1) * .6 * self.rise / 20); y *= (top * np.clip((u - s) / 1.2, 0, 1) * np.clip((self.dur - u) / min(3., .6 * (self.dur - T)), 0, 1) ** 1.5)[:, None]; self.add('ground' if p < 36 else 'bed', y, s, g)
            for i, q in enumerate(np.arange(T, self.dur - 2 * b, 2 * b)): self.strike(float(q), self.row[(j + i) % len(self.row)], .7 - .5 * (q - T) / (self.dur - T))
            return self
        for p, a, g in self.chord(): # one voice of the chord after another, out of nothing
            s = a * T; k = np.linspace(0, 1, 60); y = self.warm(p, T - s, k * (.15 + .85 * (s / T + k * (1 - s / T)))); u = np.linspace(s / T, 1, len(y)); y *= (10 ** ((u ** 1.1 - 1) * self.rise / 20) * np.clip((u - s / T) * T / 1.2, 0, 1))[:, None]; self.add('ground' if p < 36 else 'bed', y, s, g)
        g = np.where(t < T, 1., np.exp(-np.clip(t - T, 0, None) / .022))[:, None]
        for k in self.bus: self.bus[k] = self.bus[k] * g # everything stops on the name, within a frame or two. Only the room is left, and one note
        self.add('tail', self.room(sum(self.bus[k] for k in ('notes', 'bed') if k in self.bus), 2.4, 3200) * np.where(t >= T, 1, 0)[:, None], 0, .4); self.strike(T, self.row[-1], .2, 'tail')
        p = self.chord()[2][0]; y = self.warm(p, M - T + 1., np.linspace(.1, .5, 60)); q = np.linspace(0, 1, len(y)); w = int(1. * SR); y *= (.03 + .13 * q ** 2)[:, None]; y[-w:] *= np.linspace(1, 0, w)[:, None]; y[:w] *= np.linspace(0, 1, w)[:, None]; self.add('tail', y, T) # the breath is held, not empty: one voice of the chord stays, and leads into what opens
        d = self.dur - M; k = np.linspace(0, 1, 60); o = np.minimum(1, k * d / 1.2) * (1 - .75 * k)
        for p, _, g in self.chord(): y = self.warm(p, d, .7 * o); q = np.arange(len(y)) / SR; self.add('mark', y * (np.sin(np.clip(q / .9, 0, 1) * np.pi / 2) ** 2 * np.exp(-q / d * 2.2))[:, None], M, g * .9)
        for i, at in enumerate((1, 2, 3, 5)): # the cell comes back slowly, and is left open
            if (at + 1) * b < d: self.strike(M + at * b, self.row[i % len(self.row)], .3, 'mark')
        return self
    def touch(self, i, name, gain=.3, pitch=0.):
        """A real sound on the cut into picture i: one of the bank's hits, soft, only where that thing would make it"""
        self.add('touch', hit(name, pitch, None, .4), float(self.cut[i]), gain * (.35 + .65 * float(self.cut[i]) / self.T))
    def map(self):
        s = lambda n, a, z, e: dict(name=n, bar=round(a / self.b / 4, 4), bars=round((z - a) / self.b / 4, 4), energy=e, **{'from': round(a, 6), 'to': round(z, 6)}); d = dict(bpm=round(self.bpm, 6), beat=self.b, bars=round(self.dur / self.b / 4, 4), dur=round(self.dur, 6), feel='swell', cuts=[round(float(c), 6) for c in self.cut[:-1]], struck=[round(float(c), 6) for c, z in zip(self.cut[1:-1], self.cut[2:]) if z - c > .55 and c <= .55 * self.T], sections=[s('worlds', 0, self.T, 2), *([s('name', self.T, self.M, 0)] if self.M - self.T > .05 else []), s('mark', self.M, self.dur, 'end')])
        if self.bus: from take import accents; d['accents'] = [[round(t, 3), round(v, 2)] for t, v in getattr(self, 'truth', None) or getattr(self, 'ear', None) or accents(sum(self.bus.values())[:int(self.dur * SR)]) if v >= .7 and t < self.dur]; answer(self.here, self.b, d['accents'], False)
        text = '// Written by score.py. Change the music there.\nexport default ' + json.dumps(d) + ';\n'; p = self.here / 'music.js'
        if not p.exists() or p.read_text() != text: p.write_text(text)
        return d
    def finish(self, path=None, lufs=-15., **levels):
        lv = dict(notes=.62, ground=1.25, bed=.95, touch=.8, mark=.38, tail=.95); lv.update(levels); L = self.master(path or self.here / 'score.wav', levels=lv, sends=dict(notes=.35, bed=.12, touch=.3, mark=.2), ducks=(), lead=True, lufs=lufs); retell(self, path or self.here / 'score.wav'); print(f'score.wav {self.dur:.2f} s, {len(self.cut) - 1} pictures at {self.bpm:.1f} bpm, stop at {self.T:.2f}, mark at {self.M:.2f}, {L:.1f} LUFS'); return L
class Scored(Swell):
    """The same film on music composed for it (sound.json, made by cli.mjs compose). The generated piece brings the players and the hall, this brings the picture's clock:
    with name=0 it is laid as it was composed, from its first note to its last. With a stop (name above 0), its summit is laid on the stop, everything ends there within a frame, its arrival is laid on the mark, and it is made to grow the whole way.

        song = Scored(HERE, bpm=100, worlds=[2.5, 2, 1.5], name=0, mark=8)     # the same beats as in sound.json
        song.play(); song.map(); song.finish()          # song.scene(3, 'hum') and song.touch(5, 'latch') only for a sound that was ordered

    scene(i, name): the place heard inside picture i, or 'last'. A loop from sound.json. touch(i, name): one sound on the cut into picture i, where the thread stands."""
    def __init__(self, here, bpm=None, worlds=(), name=3, mark=5, grow=20., way=(.04, .72), seed=1, **o):
        here = Path(here); m = json.loads((here / 'sound.json').read_text())['music']; f = here / 'sound/music.flac'
        if not f.exists(): raise SystemExit(f'No music yet. Run: node engine/cli.mjs compose {here}, or use Swell, which plays the built-in instruments')
        super().__init__(here, key=(m.get('key') or 'D').split()[0], mode='minor' if 'min' in (m.get('key') or '') else 'major', bpm=bpm or m['bpm'], worlds=worlds, name=name, mark=mark, seed=seed)
        if abs(self.bpm / m['bpm'] - 1) > .006: raise SystemExit(f"The music was made at {m['bpm']} bpm and this score says {self.bpm:.2f}. They have to be the same")
        self.missed = []; self.long = 0; self.grow, self.way, self.space = grow, way, Space(self.n); self.beds = Space(self.n); self.track = _load(f); self.own = here / 'sound'; self.lead = False; self.music = None
    def clip(self, name): f = self.own / f'{name}.flac'; return _load(f) if f.exists() else hit(name, 0, None, .4)
    def play(self):
        x = self.track; T, M, b = self.T, self.M, self.b; h = 480
        if M - T < .05: y = x[:self.n].copy(); z = int(min(1.5, .4 * (self.dur - T)) * SR); y = np.concatenate([y, np.zeros((max(0, self.n - len(y)), 2))]); y[-z:] *= (np.cos(np.linspace(0, np.pi / 2, z)) ** 2)[:, None] if len(x) > self.n + .2 * SR else 1; self.arrives = True; self.add('rise', y, 0); self.meet(); return self # it is a whole piece already
        h = 480; e = 10 ** (heard(x, .08, h) / 10); c = np.r_[0, np.cumsum(e)]; mean = lambda a, z: (c[np.clip(z, 0, len(e))] - c[np.clip(a, 0, len(e))]) / np.maximum(1, z - a)
        k = np.arange(int(max(0, T - 1.6 * b) * 100), int(min(len(e) / 100, T + 1.6 * b) * 100)) # where does it really let go? Loud just before, much less just after
        if len(k): fall = 10 * np.log10(mean(k - 60, k) + 1e-9) - 10 * np.log10(mean(k + 4, k + 34) + 1e-9) - 3 * np.abs(k / 100 - T) / b; i = int(fall.argmax()); top = k[i] / 100 if fall[i] > 5 else T
        else: top = T
        off = round((top - T) / b) * b # the take already lies on the beat, so it may only move by whole ones: a stop that is a little late is cut, never the whole piece shifted off its beat
        r = x[max(0, int(off * SR)):int((T + off) * SR)]; r = np.concatenate([np.zeros((max(0, int(-off * SR)), 2)), r]); r = np.concatenate([r, np.zeros((max(0, int(T * SR) - len(r)), 2))])[:int(T * SR)].copy(); r[:480] *= np.linspace(0, 1, 480)[:, None]
        q = 10 ** (heard(r, .6, h) / 10); n = max(1, len(q) // 6); start, peak = (10 * np.log10(np.mean(v) + 1e-9) for v in (q[n // 3:n], q[-n:])); more = float(np.clip(self.grow - (peak - start), 0, 16)); u = np.arange(len(r)) / max(1, len(r)); r *= (10 ** ((u ** 1.15 - 1) * more / 20))[:, None] # a take that is loud from the start is held back, never pushed
        g = np.ones(len(r)); z = int(.018 * SR); g[-z:] = np.linspace(1, 0, z) ** 1.5; self.add('rise', r * g[:, None], 0); ring = r[-int(1.2 * SR):]; wet = self.room(np.concatenate([ring * np.linspace(0, 1, len(ring))[:, None], np.zeros((int(4.5 * SR), 2))]), 4.2, 3600); self.add('hall', wet[len(ring):], T, .2)
        d = np.arange(int(max(0, M + off - 1.2 * b) * 100), int(min(len(e) / 100 - 5, M + off + 1.2 * b) * 100)); at_ = M + off
        if len(d): lift = 10 * np.log10(mean(d, d + 25) + 1e-9) - 10 * np.log10(mean(d - 25, d - 2) + 1e-9) - 2 * np.abs(d / 100 - M - off) / b; i = int(lift.argmax()); at_ = d[i] / 100 if lift[i] > 4 else at_
        w = x[int(max(0, at_ - .004) * SR):].copy()[:int((self.dur - M) * SR)]; loud = 10 * np.log10(np.mean(10 ** (heard(w, .4, h)[:200] / 10)) + 1e-9) if len(w) > SR else -99; was = 10 * np.log10(np.mean(q[-n:]) + 1e-9); self.arrives = loud > was - 26
        w *= 10 ** (np.clip(was - 4 - loud, -12, 14) / 20) if len(w) else 1; o = int(min(.3 * SR, len(w))); w[:o] *= (.25 + .75 * np.sin(np.linspace(0, np.pi / 2, o)) ** 2)[:, None]; w[:192] *= np.linspace(0, 1, min(192, len(w)))[:, None]; self.add('mark', w, M) # its own ending, whatever it is. Nobody else plays it
        self.meet(); return self
    def meet(self):
        """Nothing is ever struck on top of the music. It is listened to as it will sound, and each cut moves to where it really strikes: the clearest hit within half a beat, as an editor would. That is for pictures long enough to be looked at. In the rush at the end the cuts keep their even beat and the swell carries them, as in the films this was learnt from. An opening picture, in the first half, with no hit near its start stays on its beat and is named, and then the music has to be ordered again"""
        from take import accents
        w = sum(self.bus.values()); w = w + self.room(.12 * w)[:self.n]; w = limit(w * 10 ** ((-15 - loudness(w)) / 20)); A = [(t, v) for t, v in accents(w, 2.4) if v >= .75]; self.ear = [(t, v) for t, v in accents(w) if v >= .7]; n = len(self.cut) - 1; self.missed = []; self.long = 0; old = [float(c) for c in self.cut]; last = 0.
        for j in range(1, n):
            c = old[j]; long = old[j + 1] - c > .55; first = long and c <= .55 * self.T; self.long += first
            if not long: last = max(c, last + .15); self.cut[j] = last; continue
            room = min(.5 * self.b, .45 * (c - old[j - 1]), .45 * (old[j + 1] - c)); near = [(v - 1.5 * abs(t - c) / self.b, t) for t, v in A if abs(t - c) <= room and t > last + .15 and t < old[-1] - .15]
            last = max(near)[1] if near else max(c, last + .15)
            if first and not near: self.missed.append(j)
            self.cut[j] = last
    def scene(self, i, name, gain=1., lead=False, away=1.):
        """The place itself, all round the listener, from just before its cut to just after the next. lead: it is heard before the music is, for the first picture. away: distance, 1 near to 4 far"""
        a, z = (self.M - .15 if i == 'last' else float(self.cut[i])), (self.dur if i == 'last' else float(self.cut[i + 1])); a, z = max(0, a - .06), min(self.dur, z + (.05 if z < self.T - .01 else 0)); x = self.clip(name); n = int((z - a) * SR); g = np.random.default_rng(len(name) + (99 if i == 'last' else i)); fin, fout = (.9 if i in (0, 'last') else .07), (1.4 if i == 'last' else .10 if z < self.T else .012); t = np.arange(n) / SR; env = np.minimum(1, t / fin) * np.minimum(1, (z - a - t) / fout); env = np.sin(np.clip(env, 0, 1) * np.pi / 2)
        for ch, az in ((0, -105), (1, 105), (0, 25)): j = int(g.integers(0, max(1, len(x)))); y = np.take(x[:, ch], np.arange(j, j + n), mode='wrap') * env; self.beds.put(y, int(a * SR), (az, 12, away), gain * (.8 if az != 25 else .4))
        if lead: self.lead = True
        return self
    def touch(self, i, name, gain=.5, pitch=0.):
        """One sound on the cut into picture i, where the thread stands on the line"""
        t = float(self.cut[i]) if i != 'last' else self.M; x = self.clip(name); u = self.way[0] + (self.way[1] - self.way[0]) * t / self.T; self.space.put(x, int(t * SR), (-70 + 140 * u, 6, 1.), gain); return self
    def settle(self, under=9.):
        """The places and touches that were ordered are laid in the music. Once, by map() or by finish()"""
        if self.music is not None or not self.bus: return
        B = self.bus; music = sum(B.values()); q = heard(music, .4); whole = 10 * np.log10(np.mean(10 ** (q / 10)) + 1e-12)
        for k, sp, un in (('scenes', self.beds, under), ('touch', self.space, 5.)):
            if not np.abs(sp.w).max(): continue
            y = sp.ears(); on = heard(y, .4); y *= 10 ** ((whole - un - np.percentile(on[on > on.max() - 30], 60)) / 20) if k == 'scenes' else 1; held, _ = beneath(y, music, un)
            if self.lead and k == 'scenes': e = float(self.cut[1]); t = np.arange(len(y)) / SR; m = np.clip((e - t) / (.5 * e) , 0, 1)[:, None]; held = held * (1 - m) + y * 10 ** (-4 / 20) * m # the first place is there before the first note
            B[k] = held
        self.music, self.whole = music, whole
    def map(self, under=9.): self.settle(under); return super().map() # under: how many dB the places stay below the music around them. Touches stay 5 below
    def finish(self, path=None, lufs=-15., **levels):
        self.settle(); B, music, whole = self.bus, self.music, self.whole
        for k in ('rise', 'mark'): # the players step out to the sides of the room, and what is low stays in the middle
            if k in B: x = B[k]; side = filt((x[:, 0] - x[:, 1]) / 2, 'hp', 180); late = np.roll(filt(x.mean(1), 'hp', 500), int(.013 * SR)); late[:int(.013 * SR)] = 0; B[k] = x + .35 * np.stack([side, -side], 1) + .16 * np.stack([late, -late], 1)
        fx = sum((B[k] for k in ('scenes', 'touch') if k in B), np.zeros((self.n, 2))); f, m = heard(fx, .05), heard(music, .4); d = f - np.maximum(m, whole - 14); i = int(d[int(float(self.cut[1]) * 100) + 5:].argmax()) if len(d) else 0; (self.here / 'mix.json').write_text(json.dumps(dict(music=round(float(loudness(music)), 1), effects=round(float(loudness(fx)), 1) if np.abs(fx).max() > 0 else None, over=round(float(d[int(float(self.cut[1]) * 100) + 5:].max()), 1), at=round(i / 100 + float(self.cut[1]), 2))))
        lv = dict(rise=1., hall=1., mark=1., ground=1., scenes=1., touch=1.); lv.update(levels); L = self.master(path or self.here / 'score.wav', levels=lv, sends=dict(rise=.10, mark=.16, touch=.25), ducks=(), lead=True, lufs=lufs); retell(self, path or self.here / 'score.wav'); print(f'score.wav {self.dur:.2f} s, {len(self.cut) - 1} pictures at {self.bpm:.1f} bpm, stop at {self.T:.2f}, mark at {self.M:.2f}, {L:.1f} LUFS, composed. {self.long - len(self.missed)} of the {self.long} opening pictures begin on a hit of the music' + (f'. It strikes nothing near the start of picture {", ".join(str(j) for j in self.missed)} (counted from 0): order the music again with its notes on those beats. Never strike one on top' if self.missed else '') + ('' if self.arrives else '. The music has nothing to arrive with on the mark: order it again, and say what opens there')); return L
