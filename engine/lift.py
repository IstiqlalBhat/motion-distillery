"""Lifts a product off the plain backdrop of its own photo, and keeps the shadow it throws. Nothing is redrawn.

    lift.py picture out.png [--outline "x,y x,y …"] [--no-shadow]
The backdrop is fitted as a smooth sheet of light. The object is what sharp edges close around; the soft darkening outside it becomes a transparent shadow. Where the object has the backdrop's own colour the edge is lost: give a rough outline by hand, a dozen points or more within 1.5% of the true edge, and it moves to the edge by itself.
Writes out.png and out.jpg, the same on a pale, a mid and a dark ground, to look at.
"""
import argparse, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
def sheet(im, known):
    """The backdrop everywhere, from the pixels known to be backdrop"""
    h, w = im.shape[:2]; Y, X = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; B = np.stack([X ** i * Y ** j for i in range(4) for j in range(4 - i)], -1); s = max(1, min(h, w) // 200); q = known[::s, ::s]; return B @ np.linalg.lstsq(B[::s, ::s][q], im[::s, ::s][q], rcond=None)[0]
def snap(im, rough, reach):
    """A rough outline, moved to the sharpest line near it. One flood starts well inside, one well outside, and they meet on the strongest edge between, so a soft shadow falls on the backdrop's side"""
    u = max(im.shape[:2]) / 1000; it = lambda v: max(1, round(v * u)); g = np.sqrt(sum(N.gaussian_gradient_magnitude(im[..., c], max(.8, .8 * u)) ** 2 for c in range(3))); core = N.binary_erosion(rough, iterations=it(reach)); core |= N.binary_erosion(rough, iterations=2) & (N.distance_transform_edt(rough) >= .9 * N.maximum_filter(N.distance_transform_edt(rough), 2 * it(reach) + 1)) # thin parts keep their spine
    mark = np.where(core, 2, np.where(N.binary_dilation(rough, iterations=it(reach)), 0, 1)).astype(np.int32); q = np.clip(np.sqrt(g / np.percentile(g, 99.5)), 0, 1) * 65535; f = N.watershed_ift(q.astype(np.uint16), mark) == 2
    return N.gaussian_filter(N.binary_fill_holes(f).astype(float), 1.8 * max(.6, u)) > .5
def trace(im, pts, reach=22):
    """A rough hand outline, moved to the edge: along each normal, the sharpest place, chosen for all of them together so the line stays smooth"""
    from scipy.interpolate import splprep, splev
    h, w = im.shape[:2]; u = max(h, w) / 1000; g = np.sqrt(sum(N.gaussian_gradient_magnitude(im[..., c], max(.7, .8 * u)) ** 2 for c in range(3))); P = np.array(pts, float); tck, _ = splprep(np.vstack([P, P[:1]]).T, s=0, per=1, k=min(3, len(P) - 1)); n = max(200, int(np.hypot(*np.diff(np.vstack([P, P[:1]]), axis=0).T).sum() / max(1, 1.5 * u))); q = np.linspace(0, 1, n, endpoint=False); X, Y = splev(q, tck); dx, dy = splev(q, tck, der=1); L = np.hypot(dx, dy) + 1e-9; nx, ny = dy / L, -dx / L
    R = np.linspace(-reach * u, reach * u, 61); G = N.map_coordinates(g, [Y[:, None] + ny[:, None] * R, X[:, None] + nx[:, None] * R], order=1, mode='nearest'); G = G / (np.percentile(G, 95) + 1e-9); C = -np.sqrt(np.clip(G, 0, 1.5)) + .25 * (R / R[-1]) ** 2; J = .06 * abs(np.arange(61)[:, None] - np.arange(61)); C2 = np.vstack([C, C]); D = C2[0]; back = np.zeros(C2.shape, int)
    for i in range(1, len(C2)): M = D[None] + J; back[i] = M.argmin(1); D = M.min(1) + C2[i]
    o = [int(D.argmin())]
    for i in range(len(C2) - 1, 0, -1): o.append(back[i][o[-1]])
    o = N.gaussian_filter1d(R[np.array(o[::-1])[n // 2:n // 2 + n]], 2, mode='wrap'); o = np.roll(o, n // 2); M = Image.new('L', (w * 4, h * 4)); ImageDraw.Draw(M).polygon(list(zip(4 * (X + nx * o) + 2, 4 * (Y + ny * o) + 2)), fill=255); return np.asarray(M.resize((w, h), Image.LANCZOS)) > 127
def solid(im):
    """A rough shape: what edges close around. A shape with no sharp edge anywhere is a shadow"""
    h, w = im.shape[:2]; u = max(h, w) / 1000; it = lambda v: max(1, round(v * u)); rim = np.ones((h, w), bool); m = max(3, int(.04 * min(h, w))); rim[m:-m, m:-m] = False
    g = np.sqrt(sum(N.gaussian_gradient_magnitude(im[..., c], max(1., 1.3 * u)) ** 2 for c in range(3))) * u; noise = np.percentile(g[rim], 90); found = []
    for k in (3, 5, 8, 12, 18):
        e = N.binary_closing(np.pad(g > max(noise * k, .0035), 60), iterations=it(9))[60:-60, 60:-60]; f = N.binary_opening(N.binary_fill_holes(e), iterations=it(6)); lab, n = N.label(f); keep = np.zeros((h, w), bool); sharp = []
        for i in range(1, n + 1): q = lab == i; ring = N.binary_dilation(q, iterations=2) & ~N.binary_erosion(q, iterations=it(8)); sharp.append((np.percentile(g[ring], 70), q))
        for v, q in sharp:
            if v > .3 * max(x for x, _ in sharp) and q.sum() > .002 * h * w and (q & rim).mean() < .002: keep |= q
        if keep.mean() > .01: found.append(keep)
    if not found: return None
    big = max(f.sum() for f in found); return [f for f in found if f.sum() > .8 * big][-1] # the strictest edge that still holds the whole shape: it has caught the least shadow
def shed(im, mask):
    """Gives back a shadow that was caught with the object: backdrop, only darker, reached from outside without crossing an edge"""
    u = max(im.shape[:2]) / 1000; it = lambda v: max(1, round(v * u)); g = np.sqrt(sum(N.gaussian_gradient_magnitude(im[..., c], max(.8, u)) ** 2 for c in range(3))); hard = N.binary_dilation(g > .16 * np.percentile(g[mask], 99), iterations=it(2)); r = im / np.maximum(sheet(im, ~N.binary_dilation(mask, iterations=it(20))), .05)
    soft = (np.ptp(N.gaussian_filter(r, (1.5 * u, 1.5 * u, 0)), axis=2) < .05) & (r.mean(2) < 1.01) & (r.mean(2) > .3) & ~hard; seen = N.binary_propagation(~mask & N.binary_dilation(mask, iterations=it(4)), mask=(soft & mask) | ~mask); left = N.binary_opening(mask & ~N.binary_dilation(seen & mask, iterations=it(3)), iterations=it(3))
    pale = (np.ptp(r, axis=2) < .05) & (r.mean(2) > .3); return left if left.sum() > .6 * mask.sum() and pale[mask].mean() < .4 else mask # a pale product looks like its own shadow: leave it whole and let the sheet show it
def lift(src, out, outline=None, shadow=True):
    pic = Image.open(src).convert('RGBA'); a0 = np.asarray(pic)[..., 3]
    if (a0 < 20).mean() > .05: sys.exit(f'{src} is already cut out: {(a0 < 20).mean():.0%} of it is clear. Use it as it is')
    im = np.asarray(pic.convert('RGB')).astype(np.float64) / 255; h, w = im.shape[:2]; u = max(h, w) / 1000
    m = max(3, int(.04 * min(h, w))); edge = np.concatenate([im[:m].reshape(-1, 3), im[-m:].reshape(-1, 3)])
    if edge.std(0).max() > .12: sys.exit('This picture has no plain backdrop: its border is not one colour. Use it whole, in a frame')
    if outline: mask = trace(im, [[float(v) for v in p.split(',')] for p in outline.split()])
    else:
        mask = solid(im)
        if mask is None: sys.exit('The object could not be told from its backdrop. Trace it: --outline "x,y x,y …" in the picture\'s own pixels')
        mask = shed(im, snap(im, mask, 14))
    away = ~N.binary_dilation(mask, iterations=max(2, round(12 * u))); rough = sheet(im, away); lit = (im / np.maximum(rough, .05)).mean(2); back = sheet(im, away & (lit > np.percentile(lit[away], 35))) # the second fit leaves the shadow out
    r = im / np.maximum(back, .05); shade = np.clip(1 - r.mean(2), 0, 1); shade = np.clip(N.gaussian_filter(shade, 1.5 * u) - .012, 0, 1); d = np.minimum.reduce([*np.mgrid[0:h, 0:w], h - 1 - np.mgrid[0:h, 0:w][0], w - 1 - np.mgrid[0:h, 0:w][1]]) / (.09 * min(h, w)); d = np.clip(d, 0, 1); shade *= d * d * (3 - 2 * d) * shadow
    s = N.gaussian_filter(mask.astype(float), .8 * max(1, u)); near = N.distance_transform_edt(~N.binary_erosion(mask, iterations=max(1, round(1.5 * u))), return_indices=True)[1]; own = im[near[0], near[1]] # the rim takes the object's own colour, not a mix with the backdrop
    ink = np.array([.06, .07, .10]); a = s + shade * (1 - s); rgb = (own * s[..., None] + ink * (shade * (1 - s))[..., None]) / np.maximum(a[..., None], 1e-4); res = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + .5).astype(np.uint8)); Path(out).parent.mkdir(parents=True, exist_ok=True); res.save(out)
    k = 640 / w; t = res.resize((640, max(1, round(h * k))), Image.LANCZOS); S = Image.new('RGB', (1920, t.height))
    for i, c in enumerate(('#F4F1EA', '#7FA08C', '#16181D')): S.paste(Image.new('RGB', t.size, c), (i * 640, 0)); S.paste(t, (i * 640, 0), t)
    S.save(Path(out).with_suffix('.jpg'), quality=90); ys, xs = np.nonzero(mask); print(f'{out}  {w}x{h}, object at {xs.min()},{ys.min()} to {xs.max()},{ys.max()}. Look at {Path(out).with_suffix(".jpg")}: a bitten edge or a halo means it needs a rough --outline "x,y x,y …" in the picture\'s own pixels')
if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--outline'); p.add_argument('--no-shadow', action='store_true'); a = p.parse_args(); lift(a.src, a.out, a.outline, not a.no_shadow)
