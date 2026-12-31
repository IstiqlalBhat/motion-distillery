"""Sound around the listener. Every source has a place (angle, height, distance) that can move, and is heard through a measured head.

The field is third order ambisonics, sixteen channels, so a hundred moving sources cost the same two ears at the end. Best on headphones.
az: degrees, 0 ahead, positive to the right, 180 behind. el: degrees up. d: distance, 1 is arm's length.
"""
from pathlib import Path
import numpy as np
from scipy import signal
SR = 48000; EAR = np.load(Path(__file__).resolve().parent / 'bank/ear.npy') * 1.55
ODD = np.array([m < 0 for l in range(4) for m in range(-l, l + 1)]) # the part of the field that differs between the ears
def harmonics(az, el):
    a, e = np.radians(-np.asarray(az, float)), np.radians(np.asarray(el, float)); x, y, z = np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e); r3, r15, p, q = 3 ** .5, 15 ** .5, (5 / 8) ** .5, (3 / 8) ** .5
    return np.array([np.ones_like(x), y, z, x, r3 * x * y, r3 * y * z, .5 * (3 * z * z - 1), r3 * x * z, r3 / 2 * (x * x - y * y), p * y * (3 * x * x - y * y), r15 * x * y * z, q * y * (5 * z * z - 1), .5 * z * (5 * z * z - 3), q * x * (5 * z * z - 1), r15 / 2 * z * (x * x - y * y), p * x * (x * x - 3 * y * y)])
_t = np.linspace(-1, 1, 7) # signs of each channel when the world is mirrored left to right, front to back, top to bottom
_A = harmonics(_t * 170, _t * 50 + 7)
FLIP = [np.sign((_A * harmonics(*m)).sum(1) + 1e-12) for m in ((-_t * 170, _t * 50 + 7), (180 - _t * 170, _t * 50 + 7), (_t * 170, -(_t * 50 + 7)))]

class Space:
    def __init__(self, n): self.n = n; self.w = np.zeros((16, n), np.float32)
    def put(self, x, at, where, gain=1., doppler=True):
        """x: mono samples, at: sample index. where: (az, el, d), or a function of seconds since x began that returns arrays of the three"""
        x = np.asarray(x, np.float32); x = x.mean(1) if x.ndim == 2 else x; j = max(0, -at); x = x[j:self.n - at]; at = max(0, at)
        if not len(x): return
        if callable(where):
            k = np.arange(0, len(x) + 256, 256); az, el, d = (np.broadcast_to(np.asarray(v, float), k.shape) for v in where((k + j) / SR)); s = np.arange(len(x)); d = np.maximum(d, .35)
            if doppler: dl = np.interp(s, k, d - d.min()) / 170; x = np.interp(s - dl * SR, s, x, left=0).astype(np.float32) # air at half speed, so a pass can be heard to bend
            G = harmonics(az, el) * gain / np.maximum(d, .5); dd = np.interp(s, k, d); x = _air(x, dd)
            for c in range(16): self.w[c, at:at + len(x)] += x * np.interp(s, k, G[c])
        else: az, el, d = where; self.w[:, at:at + len(x)] += (harmonics(az, el) * gain / max(d, .5))[:, None].astype(np.float32) * _air(x, d)
    def ears(self, room=.34):
        """Two ears. Walls are the whole field mirrored and late: 7 to 23 ms is what puts a sound outside the head"""
        w = self.w.copy()
        for (f, ms, g) in ((2, 6.7, .8), (0, 11.3, 1.), (1, 17.9, .9), (0, 23.1, .6)): q = int(ms * SR / 1000); w[:, q:] += (FLIP[f][:, None] * room * g * _soft(self.w[:, :-q])).astype(np.float32)
        s = [sum(signal.oaconvolve(w[c], EAR[c])[:self.n] for c in range(16) if ODD[c] == o) for o in (False, True)]; return np.stack([s[0] + s[1], s[0] - s[1]], 1).astype(np.float64)
_LP = signal.butter(1, 5200, 'lp', fs=SR, output='sos')
def _soft(w): return signal.sosfilt(_LP, w, axis=-1)
def _air(x, d): # far things lose their top
    u = np.clip((np.asarray(d) - 1) / 4, 0, .9); return (x * (1 - u) + _soft(x) * u).astype(np.float32)
