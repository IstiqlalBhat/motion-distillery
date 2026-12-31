"""A table laid for four, seen from above in late window light. Height field, normals, area shadows, two-lobe shading. Writes table.png"""
import numpy as np, sys
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates
S = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
W, H = int(2160 * S), int(1215 * S); K = W / 160; rng = np.random.default_rng(4)
X, Y = np.meshgrid((np.arange(W) + .5) / K, (np.arange(H) + .5) / K); X = X.astype(np.float32); Y = Y.astype(np.float32)
sm = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
def noise(s, seed): return (lambda n: n / n.std())(G(np.random.default_rng(seed).normal(size=(H, W)).astype(np.float32), s * K, mode='wrap'))
# cloth: woven threads, slow creases
wob = noise(1.2, 1) * .02; weave = np.sin((X + wob) * 2 * np.pi / .23) * np.sin((Y + wob) * 2 * np.pi / .23)
slub = G(np.random.default_rng(8).normal(size=(H, W)), (.02 * K, 1.1 * K)); slub = slub / slub.std() + (lambda n: n / n.std())(G(np.random.default_rng(9).normal(size=(H, W)), (1.1 * K, .02 * K)))
h = .015 * weave + .006 * slub + .05 * noise(7, 2); alb = np.ones((H, W, 3), np.float32) * np.array([.017, .034, .027]) * (1 + .10 * slub[..., None] + .16 * weave[..., None]); gloss = np.zeros((H, W), np.float32); rough = np.full((H, W), .6, np.float32); metal = np.zeros((H, W), np.float32)
def put(m, hh, a, g, r, me=0):
    global h, alb, gloss, rough, metal
    h = np.where(m > .5, hh, h); alb = alb * (1 - m[..., None]) + np.asarray(a, np.float32) * m[..., None] if np.ndim(a) < 3 else alb * (1 - m[..., None]) + a * m[..., None]; gloss = gloss * (1 - m) + g * m; rough = rough * (1 - m) + r * m; metal = metal * (1 - m) + me * m
edge = lambda d: np.clip(.5 - d * K, 0, 1)
def plate(cx, cy, R, z=0., col=(.80, .78, .73)):
    d = np.hypot(X - cx, Y - cy); u = d / R; p = np.interp(u, [0, .60, .66, .72, .95, .985, 1.0], [.45, .45, .55, 1.0, 1.75, 1.8, 1.55]).astype(np.float32); p = G(p, .12 * K); sp = (noise(.05, int(cx * 7 + cy)) > 3.1)[..., None]; a = np.array(col, np.float32) * (1 + .012 * noise(2, 5)[..., None]) * np.where(sp, .45, 1); rim = np.exp(-((u - .99) / .012) ** 2)[..., None]; a = a * (1 - .45 * rim) + np.array([.30, .20, .12]) * .45 * rim; put(edge(d - R), z + p, a, .05, .16)
def cap(x0, y0, x1, y1, r0, r1):
    vx, vy = x1 - x0, y1 - y0; u = np.clip(((X - x0) * vx + (Y - y0) * vy) / (vx * vx + vy * vy), 0, 1); r = r0 + (r1 - r0) * u; return np.hypot(X - x0 - u * vx, Y - y0 - u * vy) - r, r
STEEL = (.78, .74, .66)
def steel(d, r, top=.55): put(edge(d), .25 + top * np.sqrt(np.clip(-d / np.maximum(r, .05), 0, 1)) * .6, STEEL, .9, .22, 1)
def fork(x, y, s): # s: +1 handle towards the bottom of the frame
    d, r = cap(x, y - 1.5 * s, x, y + 3 * s, .36, .34); steel(d, r)
    d, r = cap(x, y + 1.5 * s, x, y + 10 * s, .32, .62); steel(d, r); d, r = cap(x, y - 3.2 * s, x, y - .6 * s, 1.05, .8); steel(d, r)
    for q in (-.78, -.26, .26, .78): d, r = cap(x + q, y - 8.4 * s, x + q, y - 3 * s, .13, .19); steel(d, r)
def knife(x, y, s): d, r = cap(x, y - 1 * s, x, y + 2 * s, .5, .5); steel(d, r); d, r = cap(x, y + 1 * s, x, y + 10 * s, .5, .68); steel(d, r); d, r = cap(x, y - 9 * s, x, y + 1 * s, .55, .86); steel(d, r, .25)
def napkin(x, y, w, l, rot=0):
    c, s = np.cos(rot), np.sin(rot); u = (X - x) * c + (Y - y) * s; v = -(X - x) * s + (Y - y) * c; d = np.maximum(np.abs(u) - w / 2, np.abs(v) - l / 2); fold = .35 + .22 * (u > w * .08) + .05 * np.sin(v * 1.1 + u) ; put(edge(d), fold + .012 * weave, np.array([.030, .130, .078], np.float32) * (1 + .10 * weave[..., None] + .07 * slub[..., None]), 0, .6)
def glass(cx, cy, R):
    global h, alb, gloss, rough
    d = np.hypot(X - cx, Y - cy); m = edge(d - R); ring = np.exp(-((d - R + .18) / .16) ** 2); base = np.exp(-((d - R * .74) / .3) ** 2); water = edge(d - R * .86); alb = alb * (1 - m[..., None] * .25) + (ring * .30 + base * .06)[..., None] * m[..., None]; h = np.where(m > .5, .3 + 6 * np.exp(-((d - R + .2) / .3) ** 2) * 0 + .5 * ring + .12 * water * np.sin(d * 1.4), h); gloss = np.maximum(gloss, m * (.05 + .5 * ring)); rough = np.where(m > .5, .08, rough)
glasses = []
for cx, cy, s in ((33, 13, -1), (127, 13, -1), (33, 77, 1), (127, 77, 1)):
    napkin(cx - 21.5 * s, cy + .5 * s, 8, 20, .02 * s); plate(cx, cy, 14.5); plate(cx, cy, 9.4, .55, (.83, .81, .77)); fork(cx - 21.5 * s, cy - .5 * s, s); knife(cx + 18.5 * s, cy, s); g = (cx + 17.5 * s, cy - 17 * s, 3.9); glasses.append(g); glass(*g)
# light: a low window on the left with two bars across it
h = G(h, .02 * K); gy, gx = np.gradient(h * K); N = np.stack([-gx, -gy, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
def shadow(L, n=46, reach=9.):
    s = np.ones((H, W), np.float32); step = reach / n
    for i in range(1, n + 1):
        t = step * i; dx, dy = L[0] / L[2] * 0 + L[0], L[1]; q = map_coordinates(h, [np.clip((Y + dy * t) * K - .5, 0, H - 1), np.clip((X + dx * t) * K - .5, 0, W - 1)], order=1); s = np.minimum(s, 1 - np.clip((q - h - L[2] * t) * 3.2, 0, 1))
    return s
out = np.zeros((H, W, 3), np.float32); V = np.array([0, 0, 1.])
def lit(L, col, sh):
    global out
    L = np.array(L) / np.linalg.norm(L); nl = np.clip(N @ L, 0, 1); Hv = L + V; Hv /= np.linalg.norm(Hv); nh = np.clip(N @ Hv, 0, 1); a2 = rough ** 4; D = a2 / (np.pi * ((nh ** 2) * (a2 - 1) + 1) ** 2); F = gloss[..., None] * (1 - metal[..., None]) + alb * metal[..., None]; out += (nl * sh)[..., None] * (alb * (1 - metal[..., None]) + F * np.minimum(D, 14)[..., None] * .35) * np.array(col)
a = np.radians(-28); ux, uy = X * np.cos(a) + Y * np.sin(a), -X * np.sin(a) + Y * np.cos(a); bars = np.ones_like(X); 
v = uy + 8; gob = sm(6, 9, v) * (1 - sm(96, 100, v)); 
for c in (38, 68): gob *= 1 - (sm(c - 3.4, c - 1.4, v) - sm(c + 1.4, c + 3.4, v))
for k in range(5):
    L = [-.86 + .05 * (k - 2), -.42 - .09 * (k - 2), .50 + .02 * k]; lit(L, np.array([5.2, 4.1, 2.9]) / 5, shadow(np.array(L) / np.linalg.norm(L)) * (.07 + .93 * gob))
ao = np.clip(1 - .55 * np.clip(G(h, 1.1 * K) - h, 0, 1.2), .3, 1)
lit([.2, -.3, 1], [.30, .38, .46], ao); lit([.7, .4, .8], [.12, .16, .2], ao); lit([-.3, .6, .9], [.10, .13, .15], ao)
for x, y, R in glasses: # light bent through the glass onto the cloth
    d = np.hypot((X - x - 4.6) / 1.25, (Y - y - 2.4)); out += (np.exp(-((d - 2.0) / .5) ** 2) * .10 + np.exp(-(d / 1.5) ** 2) * .22)[..., None] * np.array([1, .95, .78]) * (.2 + .8 * gob)[..., None] * (np.hypot(X - x, Y - y) > R)[..., None]
r = np.hypot((X - 80) / 80, (Y - 45) / 45); soft = np.stack([G(out[..., c], .16 * K) for c in range(3)], -1); w = sm(.75, 1.4, r)[..., None]; out = out * (1 - w) + soft * w; bloom = np.stack([G(np.clip(out[..., c] - .8, 0, 3), 1.2 * K) for c in range(3)], -1); out += .10 * bloom; out *= (1 - .30 * sm(.5, 1.45, r))[..., None]
x = out * .92; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); img += rng.normal(0, .008, (H, W, 1))
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(Path(__file__).with_name('table.png'))
