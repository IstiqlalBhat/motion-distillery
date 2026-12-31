"""A small studio in numpy. Every sound is computed, so a score can be rewritten to the frame.

    s = Session(20, bpm=150); s.add('drums', kick(), at=0.4, gain=.9); s.master('score.wav')
"""
from __future__ import annotations
import json, wave
from pathlib import Path
import numpy as np
from scipy import signal

SR = 48000
_rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: _rng.uniform(-1, 1, int(d * SR))
def hz(n):
    """'D2' or a MIDI number to Hz"""
    if isinstance(n, str):
        p = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[n[0]]; p += n.count('#') - n.count('b'); n = p + 12 * (int(n[-1]) + 1)
    return 440 * 2 ** ((n - 69) / 12)
def filt(x, kind, f, q=.707):
    if kind == 'bp':
        b, a = signal.iirpeak(min(f, SR * .45), q, fs=SR); return signal.lfilter(b, a, x)
    return signal.sosfilt(signal.butter(2, np.minimum(f, SR * .45), kind, fs=SR, output='sos'), x)
def sweep(x, cut, res=.2, kind='lp'):
    """State variable filter with a moving cutoff (array of Hz)"""
    g = np.tan(np.pi * np.clip(cut, 20, SR * .42) / SR); k = 2 - 2 * res; out = np.empty_like(x); a = b = 0.
    for i in range(len(x)):
        h = 1 / (1 + g[i] * (g[i] + k)); v3 = x[i] - b; v1 = h * (a + g[i] * v3); v2 = b + g[i] * v1; a = 2 * v1 - a; b = 2 * v2 - b
        out[i] = v2 if kind == 'lp' else v1 if kind == 'bp' else x[i] - k * v1 - v2
    return out
sat = lambda x, d=2.: np.tanh(x * d) / np.tanh(d)
def fade(x, a=.002, r=.01):
    n, m = min(len(x), int(a * SR)), min(len(x), int(r * SR)); x = x.copy(); w = (lambda v: v[:, None]) if x.ndim == 2 else (lambda v: v); x[:n] *= w(np.linspace(0, 1, n)); x[len(x) - m:] *= w(np.linspace(1, 0, m)); return x
def phase(f): return 2 * np.pi * np.cumsum(f) / SR
def saw(f, t, det=(0,)):
    out = 0
    for i, d in enumerate(det):
        p = (f * 2 ** (d / 1200) * t + i * .37) % 1; dt = f / SR; y = 2 * p - 1  # polyBLEP
        m = p < dt; q = p[m] / dt; y[m] -= q + q - q * q - 1; m = p > 1 - dt; q = (p[m] - 1) / dt; y[m] -= q * q + q + q + 1; out = out + y
    return out / len(det)

# drums --------------------------------------------------------------------
def kick(punch=1., tail=.32, f=47):
    t = T(tail + .1); y = np.sin(phase(f + 150 * np.exp(-t * 38) + 900 * np.exp(-t * 260))) * np.exp(-t / tail * 3.2)
    y[:200] += .5 * noise(200 / SR) * np.linspace(1, 0, 200) * punch; return fade(sat(y, 2.2))
def clap():
    t = T(.34); n = noise(.34); e = sum(np.where(t >= d, np.exp(-(t - d) * 190), 0) for d in (0, .010, .021)) * .8 + np.where(t >= .03, np.exp(-(t - .03) * 17), 0)
    y = filt(filt(n, 'hp', 750), 'lp', 9000) + 1.5 * filt(n, 'bp', 1500, 1.4); st = np.stack([y * e, np.roll(y, 190) * e], 1); return fade(sat(st * .7, 1.8))
def snare():
    t = T(.26); y = .7 * np.sin(phase(190 + 90 * np.exp(-t * 60))) * np.exp(-t * 26) + filt(noise(.26), 'hp', 1800) * np.exp(-t * 20) * .8; return fade(sat(y, 2))
def hat(op=False):
    d = .26 if op else .06; t = T(d); y = sum(signal.square(2 * np.pi * f * t) for f in (3170, 4210, 5480, 6320, 7990, 8840)) / 6 + noise(d) * .6
    return fade(filt(y, 'hp', 8200) * np.exp(-t * (13 if op else 75)) * .8)
def snap():
    t = T(.16); y = filt(noise(.16), 'bp', 2300, 5) * 5 * np.exp(-t * 60) + filt(noise(.16), 'hp', 3000) * np.exp(-t * 110) * .5; return fade(y)
def tom(f=110):
    t = T(.4); return fade(sat(np.sin(phase(f + f * .9 * np.exp(-t * 26))) * np.exp(-t * 9), 1.6))

# tones --------------------------------------------------------------------
def sub(n, d, glide=None, drive=2.6):
    t = T(d + .06); f0 = hz(n); f = np.full_like(t, f0)
    if glide is not None: f = f0 + (hz(glide) - f0) * np.clip((t - d * .55) / .09, 0, 1)
    f = f * (1 + .9 * np.exp(-t * 55)); y = np.sin(phase(f)); y = sat(y, drive) + .12 * sat(np.sin(2 * phase(f)), 3); return fade(y * np.exp(-t * .9) * np.clip((d + .05 - t) / .05, 0, 1), .003, .02)
def mallet(n, d=.7, bright=1.):
    t = T(d); f = hz(n); y = np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + .45 * bright * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 22) + .2 * bright * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t * 60)
    y[:240] += .22 * noise(240 / SR) * np.linspace(1, 0, 240); return fade(y * .75)
def pluck(n, d=.5, cut=3800, res=.35):
    t = T(d); y = saw(hz(n), t, (-7, 0, 8)); return fade(sweep(y, 180 + cut * np.exp(-t * 15), res) * np.exp(-t * 6))
def stab(notes, d=.34, cut=5200):
    out = []
    for side in (-1, 1):
        t = T(d); y = sum(saw(hz(n), t, (-14 * side, 5, 11 * side)) for n in notes) / len(notes) ** .7; out.append(sweep(y, 260 + cut * np.exp(-t * 11), .25) * np.exp(-t * 5.5))
    return fade(sat(np.stack(out, 1), 1.4))
def pad(notes, d, cut=1400, a=.4):
    out = []
    for s in (-1, 1):
        t = T(d); y = sum(saw(hz(n) * (1 + .0012 * np.sin(2 * np.pi * .7 * t + i + s)[0]), t, (-9 * s, 0, 12 * s)) for i, n in enumerate(notes)) / len(notes) ** .8; out.append(filt(y, 'lp', cut) * np.clip(t / a, 0, 1))
    return fade(np.stack(out, 1), .01, min(.5, d / 3))
def bell(n, d=2.2):
    t = T(d); f = hz(n); return fade(np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t * 4) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 2.4) * .6, .001, .3)

def keys(notes, d=1.6, soft=1.):
    """Electric piano: a struck tine over a warm bar. Quiet, round, stays out of the way"""
    out = []
    for side in (-1, 1):
        t = T(d); y = 0
        for i, n in enumerate(notes): f = hz(n) * (1 + .0009 * side * (i % 2 * 2 - 1)); u = t - i * .006; m = u >= 0; y = y + m * np.sin(2 * np.pi * f * u + (1.1 * soft * np.exp(-u * 5) + .12) * np.sin(2 * np.pi * f * u) + .22 * soft * np.exp(-u * 24) * np.sin(2 * np.pi * f * 14 * u)) * np.exp(-np.maximum(u, 0) * (1.5 + hz(n) / 900))
        out.append(y / len(notes) ** .7 * (1 + .10 * side * np.sin(2 * np.pi * 3.1 * t)))
    return fade(filt(np.stack(out).copy(), 'lp', 5200).T, .002, .15)
def rim():
    t = T(.07); return fade(np.sin(2 * np.pi * 1720 * t) * np.exp(-t * 130) * .7 + filt(noise(.07), 'bp', 2600, 3) * 2 * np.exp(-t * 170), .0004)
def shaker(d=.07):
    t = T(d); return fade(filt(noise(d), 'hp', 6200) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.4 * .55, .004)

# foley --------------------------------------------------------------------
def click():
    t = T(.09); y = np.zeros_like(t)
    for d, g, f in ((0, 1, 3300), (.045, .55, 4300)):
        i = int(d * SR); u = t[:len(t) - i]; y[i:] += g * np.exp(-u * 330) * (np.sin(2 * np.pi * f * u) + .8 * noise(1)[:len(u)]) + g * .5 * np.exp(-u * 120) * np.sin(2 * np.pi * 900 * u)
    return fade(y, .0003)
def bite(size=1.):
    """Hard shell shut on hard shell: two close clacks, a hollow body, a short tail"""
    t = T(.3); y = np.zeros_like(t)
    for d, g in ((0, 1), (.011, .6)):
        i = int(d * SR); u = t[:len(t) - i]
        y[i:] += g * (np.exp(-u * 420) * noise(.3)[:len(u)] * 1.3 + sum(a * np.sin(2 * np.pi * f / size * u + a) * np.exp(-u * k) for f, a, k in ((1180, .9, 58), (1890, .6, 80), (3050, .45, 130), (520, .7, 40))))
    return fade(sat(y, 1.7), .0003)
def crunch():
    d = .55; t = T(d); y = np.zeros_like(t)
    for i in range(34):
        at = int(abs(_rng.normal(0, .09)) * SR); n = int(_rng.uniform(.004, .02) * SR); 
        if at + n < len(y): y[at:at + n] += filt(noise(n / SR + 1e-4)[:n], 'bp', _rng.uniform(900, 6000), 2.5) * 3.4 * np.exp(-np.linspace(0, 5, n)) * _rng.uniform(.3, 1)
    b = bite(1.35); y[:len(b)] += b * 1.1; y += np.sin(phase(42 + 130 * np.exp(-t * 26))) * np.exp(-t * 6) * 1.1; return fade(sat(y, 1.8), .0003, .05)
def pop(f=420):
    t = T(.12); return fade(np.sin(phase(f * (1 + 1.7 * np.clip(t / .05, 0, 1)))) * np.exp(-t * 34), .001)
def drip(f=520, up=1.9, d=.11):
    """A drop into water: the pitch climbs as the bubble closes. For things that appear"""
    t = T(d); return fade(np.sin(phase(f * (1 + (up - 1) * (1 - np.exp(-t * 42))))) * np.exp(-t * 30) + .10 * filt(noise(d), 'hp', 3000) * np.exp(-t * 420), .0006)
def zip_(d=.16, lo=700, hi=6200, up=True):
    """A short dry slide, for something that travels"""
    t = T(d); u = t / d; v = u if up else 1 - u; y = sweep(noise(d), lo * (hi / lo) ** v, .72, 'bp') * np.sin(np.pi * u ** (.6 if up else .4)) ** 1.2; return fade(np.stack([y, np.roll(y, 90)], 1) * 1.1, .002, .02)
def tick(f=3100):
    t = T(.035); return fade(np.sin(2 * np.pi * f * t) * np.exp(-t * 260) + .35 * noise(.035) * np.exp(-t * 500), .0003)
def thud(f=62):
    t = T(.36); return fade(sat(np.sin(phase(f + 110 * np.exp(-t * 48))) * np.exp(-t * 12) + .25 * filt(noise(.36), 'lp', 700) * np.exp(-t * 34), 1.8), .0005)
def stamp():
    t = T(.22); y = thud(82)[:len(t)] + filt(noise(.22), 'bp', 2600, .8) * np.exp(-t * 60) * 1.6; return fade(sat(y, 1.6), .0004)
def twang(n='D3', d=1.1):
    """Plucked wire whose pitch sags as it settles"""
    f = hz(n); t = T(d); p = phase(f * (1 + .05 * np.exp(-t * 7) * np.cos(2 * np.pi * 5.4 * t))); return fade(sum(np.sin(p * h) * np.exp(-t * (3 + h * 1.5)) / h for h in range(1, 13)) * .8, .0008)
def whoosh(d=.45, lo=300, hi=5200, peak=.7):
    t = T(d); u = t / d; e = np.where(u < peak, (u / peak) ** 2.4, ((1 - u) / (1 - peak)) ** 1.6); out = [sweep(noise(d), lo + (hi - lo) * e, .45, 'bp') * e for _ in 'lr']; return fade(np.stack(out, 1) * 1.6, .005, .02)
def riser(d, lo=200, hi=9000):
    t = T(d); u = t / d; y = sweep(noise(d), lo * (hi / lo) ** u, .5, 'bp') * u ** 2 + .3 * saw(1, t) * 0 + .35 * np.sin(phase(180 * 2 ** (u * 2.2))) * u ** 2; return fade(np.stack([y, np.roll(y, 300)], 1), .02, .004)
def key():
    t = T(.05); return fade((noise(.05) * np.exp(-t * 260) + .6 * np.sin(2 * np.pi * _rng.uniform(1500, 2300) * t) * np.exp(-t * 170)) * .8, .0003)
def reverse(x, d=1.):
    n = int(d * SR); y = np.zeros((n,) + x.shape[1:]); y[:min(n, len(x))] = x[:n]; return fade(y[::-1], .02, .002)

# desk ---------------------------------------------------------------------
class Session:
    def __init__(self, dur, bpm=120, tail=0.):
        self.dur, self.bpm, self.b = dur, bpm, 60 / bpm; self.n = int((dur + tail) * SR); self.bus = {}; self.kicks = []; self.log = []
    def add(self, bus, x, at, gain=1., pan=0., duck=False):
        """at in seconds. A transient's first sample lands exactly on its frame."""
        if x.ndim == 1: x = np.stack([x, x], 1)
        a = (pan + 1) * np.pi / 4; x = x * gain * np.array([np.cos(a), np.sin(a)]) * 2 ** .5; B = self.bus.setdefault(bus, np.zeros((self.n, 2))); i = int(round(at * SR)); j = 0
        if i < 0: j, i = -i, 0
        m = min(len(x) - j, self.n - i)
        if m > 0: B[i:i + m] += x[j:j + m]
        if duck: self.kicks.append(at)
    def room(self, x, secs=1.1, bright=5000, pre=.012):
        r = np.random.default_rng(3); t = T(secs); ir = np.stack([filt(r.normal(size=len(t)), 'lp', bright) * np.exp(-t / secs * 6.5) for _ in 'lr'], 1); ir = filt(ir.T, 'hp', 220).T; ir /= np.sqrt((ir ** 2).sum(0)); p = int(pre * SR)
        w = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); return np.concatenate([np.zeros((p, 2)), w])[:len(x)]
    def duck(self, x, amt=.65, rel=.17):
        g = np.ones(self.n); 
        for k in self.kicks:
            i = int(k * SR); m = min(int(rel * SR), self.n - i); 
            if m > 0: g[i:i + m] = np.minimum(g[i:i + m], 1 - amt * (1 - np.linspace(0, 1, m) ** 1.4))
        return x * g[:, None]
    def gate(self, bus, spans):
        """Silence a bus over [(from, to)], with 4 ms edges"""
        g = np.ones(self.n); 
        for a, z in spans: g[int(a * SR):int(z * SR)] = 0
        k = int(.004 * SR); self.bus[bus] *= np.convolve(g, np.ones(k) / k, 'same')[:, None]
    def arc(self, points, buses=None):
        """Loudness shape of the film: [(seconds, gain)], linear between. Call before master. Quiet before the drop is what makes the drop"""
        t = np.arange(self.n) / SR; g = np.interp(t, [p[0] for p in points], [p[1] for p in points])[:, None]
        for k in buses or list(self.bus): self.bus[k] = self.bus[k] * g
    def master(self, path, levels=None, sends=None, ducks=('bass', 'music', 'pad'), lufs=-14.2, stems=False, air=0., lead=False):
        levels, sends = levels or {}, sends or {}; mix = np.zeros((self.n, 2)); wet = np.zeros((self.n, 2)); out = Path(path)
        for k, x in self.bus.items():
            y = x * levels.get(k, 1); y = self.duck(y) if k in ducks else y; mix += y; wet += y * sends.get(k, 0)
            if stems: _write(out.with_name(out.stem + '.' + k + '.wav'), np.clip(y * .7, -1, 1))
        mix = filt((mix + self.room(wet)).T, 'hp', 28).T
        lo = filt(mix.mean(1), 'lp', 120); side = (mix[:, 0] - mix[:, 1]) / 2; side = filt(side, 'hp', 140); mid = mix.mean(1); mix = np.stack([mid + side, mid - side], 1)
        if air: mix = mix + (10 ** (air / 20) - 1) * filt(mix.T, 'hp', 3800).T
        mix[-int(.12 * SR):] *= np.linspace(1, 0, int(.12 * SR))[:, None]
        if lead: from take import lead_in; mix = lead_in(mix)
        for _ in range(3):
            g = 10 ** ((lufs - loudness(mix)) / 20); mix = limit(mix * g)
        _write(out, mix); return loudness(mix)
def loudness(x):
    b, a = signal.butter(2, 60, 'hp', fs=SR); y = signal.lfilter(b, a, x, axis=0); s = signal.butter(1, 1500, 'hp', fs=SR, output='sos'); y = y + .58 * signal.sosfilt(s, y, axis=0); h = int(.4 * SR)
    p = np.array([(y[i:i + h] ** 2).mean(0).sum() for i in range(0, max(1, len(y) - h), h // 4)]); q = p[10 * np.log10(p + 1e-12) > -70]; q = q[10 * np.log10(q) > 10 * np.log10(q.mean()) - 10] if len(q) else np.array([1e-9]); return -.691 + 10 * np.log10(q.mean())
def limit(x, ceil=.68, look=.004):
    n = int(look * SR); x = np.tanh(x * .55) / .55 * 1.0; p = np.abs(x).max(1); from scipy.ndimage import maximum_filter1d, uniform_filter1d
    g = np.minimum(1, ceil / np.maximum(maximum_filter1d(p, 2 * n + 1), 1e-9)); r = np.exp(-1 / (.06 * SR)); e = g.copy()
    e = signal.lfilter([1 - r], [1, -r], g[::-1])[::-1] * .0 + g; e = np.minimum(uniform_filter1d(e, n), g + .0); return np.clip(x * e[:, None], -ceil, ceil)
def _write(path, x):
    x = (np.clip(x, -1, 1) * 32767 + _rng.uniform(-.5, .5, x.shape)).astype('<i2')
    with wave.open(str(path), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes())
load_marks = lambda p: json.loads(Path(p).read_text())
