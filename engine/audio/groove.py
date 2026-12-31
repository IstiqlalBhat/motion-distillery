"""Electronic players, made from nothing but waves: tight drums, a bass with a filter on it, short chords, a rubber pluck, small clacks.
Each function gives one note as an array. A `Rack` holds the buses, ducks what the kick needs, and masters."""
from synth import *
from synth import _write
from scipy import signal
rng_ = np.random.default_rng(7)
def tone(f, d, cut, res=.6, slope=8, det=(0,), odd=False, top=60, glide=None):
    """A saw (or square) through a filter that moves, built harmonic by harmonic so nothing aliases. cut: a function of seconds, in Hz"""
    t = T(d); c = np.linspace(0, d, max(8, int(d * 400))); fc = np.maximum(40, cut(c)); y = np.zeros(len(t)); bend = 1 if glide is None else glide(t)
    for q in det:
        g = f * 2 ** (q / 1200); ph = phase(np.full(len(t), g) * bend) + rng_.uniform(0, 6.28) * (len(det) > 1)
        for h in range(1, top + 1, 2 if odd else 1):
            if g * h > 15000: break
            r = g * h / fc; a = (1 / np.sqrt(1 + r ** slope)) * (1 + res * 3 * np.exp(-(np.log2(r) / .22) ** 2)) / h
            if a.max() < 1e-3: continue
            y += np.interp(t, c, a) * np.sin(h * ph)
    return y / len(det) ** .5
def shape(y, a=.002, hold=.1, r=.04):
    e = np.ones(len(y)); n = max(2, int(a * SR)); e[:n] = np.linspace(0, 1, n) ** 1.2; k = int(hold * SR); tail = np.arange(max(0, len(y) - k)); e[k:] *= np.exp(-tail / (r * SR)); return fade(y * e, .0005, .004)
def thump(f=49, d=.30):
    t = T(d); y = np.sin(phase(f * (1 + 4.2 * np.exp(-t / .0085) + .9 * np.exp(-t / .032)))) * np.exp(-(t / (d * .62)) ** 2.2); y += .22 * np.exp(-t * 900) * np.sin(2 * np.pi * 2600 * t); return fade(np.tanh(2.1 * y) / .97, .0004, .01)
def clapper(d=.17, bright=1.):
    t = T(d); n = rng_.normal(size=len(t)); e = sum(np.where(t >= o, np.exp(-(t - o) * (330 if i < 3 else 34)), 0) * g for i, (o, g) in enumerate([(0, .7), (.0095, .8), (.019, .9), (.027, 1.)])); y = filt(filt(n * e, 'hp', 850), 'lp', 7800 * bright) + .7 * filt(filt(n * e, 'hp', 1150), 'lp', 1900); y = np.tanh(1.4 * y); return fade(y / abs(y).max(), .0003, .02)
def metal(d=.05, f=1., lo=7200):
    t = T(d * 3); y = sum(np.sign(np.sin(2 * np.pi * 540 * f * r * t + r)) for r in (1., 1.3420, 1.2312, 1.6532, 1.9523, 2.1523)); y = filt(filt(y + 1.5 * rng_.normal(size=len(t)), 'hp', lo), 'lp', 14500) * np.exp(-t / (d * .36)); return fade(y / abs(y).max(), .0004, .005)
def clack(f=1650, d=.06, wet=1.):
    """Shell on shell: two short clicks a hair apart, each with its own three tones"""
    t = T(d); one = lambda f, o, g: np.where(t >= o, sum(a * np.sin(2 * np.pi * f * r * np.maximum(0, t - o)) * np.exp(-np.maximum(0, t - o) * k) for r, a, k in ((1, 1, 95), (1.78, .55, 160), (2.61, .35, 240))), 0) * g; y = one(f, 0, 1) + one(f * 1.17, .008, .6 * wet); y += .4 * filt(rng_.normal(size=len(t)), 'hp', 3000) * np.exp(-t * 900); return fade(y / abs(y).max(), .0003, .006)
def bassline(n, d, open_=1., prev=None):
    """Round underneath, a growl on top that closes quickly"""
    f = hz(n); g = None if prev is None else (lambda t, a=hz(prev) / f: a ** np.exp(-t / .018)); y = tone(f, d + .05, lambda t: 150 + open_ * 1250 * np.exp(-t / .075), .7, 8, (-5, 5), top=34, glide=g); s = np.sin(phase(np.full(int((d + .05) * SR), f) * (1 if g is None else g(T(d + .05))))); y = np.tanh(1.5 * (.75 * y / (abs(y).max() + 1e-9) + .8 * s[:len(y)])); return shape(y, .003, d, .012)
def chop(notes, d=.16, open_=1.):
    """A short chord: wide saws, the filter shutting behind them"""
    out = []
    for side in (-1, 1):
        y = sum(tone(hz(n), d + .22, lambda t: 380 + open_ * 3300 * np.exp(-t / .085), .35, 6, (-9 + 2 * side, 3 * side, 8 + 2 * side), top=30) * (1.0 if i else .8) for i, n in enumerate(notes)); out.append(shape(y, .003, d, .06))
    y = np.stack(out, 1); return y / abs(y).max()
def rubber(n, d=.3, open_=1.):
    """The hook: a pluck that bends into its note and closes like a mouth"""
    f = hz(n); y = tone(f, d, lambda t: f * (1.05 + 7.5 * open_ * np.exp(-t / .045)), .9, 8, odd=True, top=24, glide=lambda t: 1 - .045 * np.exp(-t / .012)); y += .5 * np.sin(2 * np.pi * f * T(d)) * np.abs(y).max(); y *= np.exp(-T(d) / (d * .42)); return fade(y / abs(y).max(), .0015, .02)
def glow(notes, d, open_=1.):
    """A held chord that opens and closes slowly"""
    out = []
    for side in (-1, 1): out.append(sum(tone(hz(n), d, lambda t: 420 + 900 * open_ * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.4, .15, 5, (-7 * side, 5 * side), top=16) for n in notes))
    y = np.stack(out, 1); e = np.sin(np.pi / 2 * np.clip(T(d) / .35, 0, 1)) * np.sin(np.pi / 2 * np.clip((d - T(d)) / .45, 0, 1)); return y / abs(y).max() * e[:len(y), None]
def hall(x, secs=.9, lo=350, hi=6500, pre=.012):
    n = int(secs * 1.4 * SR); g = np.random.default_rng(3); ir = g.normal(size=(n, 2)) * np.exp(-6.9 * np.arange(n) / (secs * SR))[:, None]; ir = np.stack([filt(filt(ir[:, c], 'hp', lo), 'lp', hi) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0)); w = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); k = int(pre * SR); return np.concatenate([np.zeros((k, 2)), w[:-k]])
def pong(x, step, fb=.42, n=5, lo=500, hi=4200):
    m = filt(filt(x.mean(1), 'hp', lo), 'lp', hi); y = np.zeros_like(x)
    for i in range(1, n + 1):
        k = int(step * i * SR)
        if k < len(m): y[k:, i % 2] += m[:-k] * fb ** i; y[k:, 1 - i % 2] += .25 * m[:-k] * fb ** i
    return y
class Rack:
    def __init__(self, dur): self.n = int(dur * SR); self.b = {}; self.kicks = []; self.dips = []
    def put(self, bus, y, t, g=1., pan=0.):
        i = int(round(t * SR)); B = self.b.setdefault(bus, np.zeros((self.n, 2)))
        if i >= self.n: return
        y = np.stack([y * min(1, 1 - pan), y * min(1, 1 + pan)], 1) if y.ndim == 1 else y; y = y[:self.n - i]; B[i:i + len(y)] += g * y
        if bus == 'kick': self.kicks.append(t)
    def duck(self, at, depth, hold=.03, back=.13):
        """How far a bus steps back at each moment, smooth on both sides so it breathes and never clicks"""
        e = np.ones(self.n); t = T(hold + back * 4); w = np.exp(-(np.maximum(0, t - hold) / back) ** 1.4); a = int(.004 * SR); w[:a] *= np.linspace(0, 1, a)
        for q in at:
            i = int(q * SR); k = min(len(w), self.n - i)
            if k > 0: e[i:i + k] = np.minimum(e[i:i + k], 1 - depth * w[:k])
        return e[:, None]
