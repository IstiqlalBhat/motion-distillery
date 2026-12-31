"""Lay a picture on the line a film shares: find the round edge in it, then turn, scale and bend it until that edge is the film's line. films/x/line.json says where that is.

    python3 engine/world.py films/x picture.jpg name [--size 1920x1080] [--through "x,y x,y x,y"] [--grade rich|none|mono|duo:#dark,#light] [--flip]
    python3 engine/world.py --rate a.jpg b.jpg …     how well each would sit, 0 to 1, one a line
Writes art/worlds/name.jpg, a fifth larger than the frame so it can slide along its own arc, and worlds.json: colours, the ink that reads on it, and where it came from.
engine/kit/horizon.js draws it. Points for --through are shares of the picture, left to right along the edge you want.
"""
import argparse, functools, json, sys
from pathlib import Path
import numpy as np, cv2
sys.path.insert(0, str(Path(__file__).resolve().parent))
ROOM = 1.2          # how much larger the plate is than the frame. horizon.js holds the same number and geometry
LINE = None         # the film's line: its height at the left edge, the middle and the right edge, in shares of the frame. None: the arc of the films this was first measured on
FREE = False        # the film shares something else than a line, so pictures are laid as they are
THEIRS = (.665, .5, .665)
def use(film):
    """Read the film's line.json: { "line": [left, middle, right], "why": "…" }, or "line": null when something else than a line stays"""
    global LINE, FREE; f = Path(film) / 'line.json'; LINE, FREE = None, False; geo.cache_clear()
    if not f.exists(): return None
    try: v = json.loads(f.read_text()); v = v['line']
    except (ValueError, KeyError, TypeError): raise SystemExit('line.json has to be { "line": [left, middle, right], "why": "…" }, heights from 0 at the top to 1 at the bottom, or "line": null')
    if v is None: FREE = True; LINE = (.5, .5, .5); return None
    if not (isinstance(v, list) and len(v) == 3 and all(isinstance(q, (int, float)) and .12 <= q <= .88 for q in v)): raise SystemExit('line.json: "line" is three heights between .12 and .88: left edge, middle, right edge')
    LINE = tuple(map(float, v)); cx, cy, R, *_ = geo(1920, 1080)
    if max(abs(cx), abs(1920 - cx)) > .97 * abs(R): raise SystemExit('line.json: that line is bent too much to cross the frame in one sweep. Bring the three heights closer together')
    return LINE
@functools.lru_cache(None)
def geo(w, h):
    """The line in a frame, a piece of a circle: its centre, its radius (above 0 when it arches up, below 0 when it hangs), its slope in the middle in radians, and its height there"""
    m = w / 2; a, b, c = (v * h for v in LINE) if LINE else (.5 * h + .0928 * w, .5 * h, .5 * h + .0928 * w); s = (a + c) / 2 - b; s = s if abs(s) >= .004 * w else -.004 * w if s < 0 else .004 * w; d = (c - a) / 2; l, n = b + s - d, b + s + d
    cy = ((m * m + n * n - b * b) + (m * m + l * l - b * b)) / (2 * (n + l - 2 * b)); cx = (m * m + n * n - b * b - 2 * cy * (n - b)) / (2 * m); R = float(np.hypot(cx, cy - b) * np.sign(s)); return m + cx, cy, R, float(np.arcsin(-cx / R)), b
def above(x, y, w, h): cx, cy, R, *_ = geo(w, h); return np.sign(R) * (np.hypot(x - cx, y - cy) - abs(R)) # how far over the line a point is, in pixels
def lean(x, w, h): cx, cy, R, *_ = geo(w, h); return np.arcsin(np.clip((x - cx) / R, -1, 1)) # its slope at x
def edges(im, sig=1.6):
    g = cv2.GaussianBlur(im, (0, 0), sig).astype(np.float32); X, Y = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3); m = np.hypot(X, Y); c = m.argmax(2)[..., None]; pick = lambda a: np.take_along_axis(a, c, 2)[..., 0]; m = pick(m); n = np.percentile(m, 96) + 6; return np.clip(m / n, 0, 1), pick(X) / (m + 1e-3), pick(Y) / (m + 1e-3)
def at(a, x, y): h, w = a.shape[:2]; ok = (x >= 0) & (y >= 0) & (x < w) & (y < h); return np.where(ok if a.ndim == 2 else ok[..., None], a[np.clip(y, 0, h - 1).astype(int), np.clip(x, 0, w - 1).astype(int)], 0)
def judge(E, GX, GY, soft, cx, cy, r, th, w, h, full):
    """How good is this piece of this circle as the film's line? th: which way is up, 0 is the picture's own"""
    CX, CY, R, _, mid = geo(w, h); s = r / abs(R); a = np.linspace(lean(0, w, h), lean(w, w, h), 61); ux, uy = np.sin(a + th), -np.cos(a + th); g = np.sign(R) * r; x, y = cx + g * ux, cy + g * uy; e = at(E, x, y); al = np.abs(at(GX, x, y) * ux + at(GY, x, y) * uy); v = np.minimum(e * al, .6) / .6; line = float(v.mean() * (v > .2).mean())
    c, q = np.cos(th), np.sin(th); X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, 9), np.linspace(-mid, h - mid, 7)); px, py = (w / 2 + X - CX) * s, (mid + Y - CY) * s; sx, sy = cx + px * c - py * q, cy + px * q + py * c; H, W = E.shape; out = float(((sx < 0) | (sy < 0) | (sx >= W) | (sy >= H)).mean())
    # apart: the same side has to be lighter all the way along
    d = .05 * w * s; A, B = at(soft, x + ux * d, y + uy * d), at(soft, x - ux * d, y - uy * d); dif = (A - B).astype(float); apart = min(1., float(np.abs(dif.mean(0)).max()) / 60) * float(((dif * dif.mean(0)).sum(1) > 0).mean()); word = Y < -.02 * h; calm = 1 - min(1., float(at(E, sx, sy)[word].mean()) * 1.6); sharp = min(1., s * full / .42) # below .42 source pixels a pixel it is soft
    return line * (.2 + .8 * apart) * (.45 + .55 * calm) * sharp ** .7 * max(0., 1 - 5 * out) * (1.06 if abs(th) < .35 else 1.)
def circles(im, w, h, full, tries=2600, seed=1, keep=10):
    """The best arcs in a picture: circles through three edge points, scored where they would be used"""
    E, GX, GY = edges(im); soft = cv2.GaussianBlur(im, (0, 0), 3).astype(np.float32); H, W = E.shape; g = np.random.default_rng(seed); ys, xs = np.nonzero(E > .45)
    if len(xs) < 60: return []
    p = E[ys, xs] ** 2; p /= p.sum(); D = max(W, H); found = []; I = g.choice(len(xs), (tries * 6, 2), p=p)
    for i, j in I: # two edge points with their directions give a circle: its centre lies where their normals meet
        x1, y1, x2, y2 = xs[i], ys[i], xs[j], ys[j]; L = np.hypot(x1 - x2, y1 - y2)
        if L < .16 * D: continue
        a, b, c, d = GX[y1, x1], GY[y1, x1], GX[y2, x2], GY[y2, x2]; k = a * d - b * c
        if abs(k) < .04: continue
        u = ((x2 - x1) * d - (y2 - y1) * c) / k; cx, cy = x1 + u * a, y1 + u * b; r1, r2 = abs(u), np.hypot(x2 - cx, y2 - cy)
        if abs(r1 - r2) > .06 * r1 or not .22 * D < r1 < 2.2 * D: continue
        r = (r1 + r2) / 2; t = np.linspace(0, 2 * np.pi, 180, endpoint=False); v = at(E, cx + r * np.sin(t), cy - r * np.cos(t)); n = 21; k2 = np.convolve(np.r_[v[-10:], v, v[:10]], np.ones(n) / n, 'valid'); m = int(k2.argmax()); found.append((k2[m], cx, cy, r, t[m] - geo(w, h)[3] - (np.pi if geo(w, h)[2] < 0 else 0)))
        if len(found) >= tries: break
    found.sort(key=lambda q: -q[0]); best = []
    for _, cx, cy, r, th in found[:7 * keep]:
        for dt in (0, -.25, .25, -.5, .5, -.9, .9): q = (th + dt + np.pi) % (2 * np.pi) - np.pi; best.append((judge(E, GX, GY, soft, cx, cy, r, q, w, h, full), cx, cy, r, q))
    best.sort(key=lambda q: -q[0]); out = []
    for s, *q in best[:keep]: # settle each one
        st = np.array([.01 * D, .01 * D, .012 * D, .03])
        for _ in range(4):
            for k in range(4):
                for sg in (-1, 1):
                    z = list(q); z[k] += sg * st[k]; v = judge(E, GX, GY, soft, *z, w, h, full)
                    if v > s: s, q = v, z
            st *= .55
        out.append((s, *q))
    return sorted(out, key=lambda q: -q[0])
def flat(im, w, h):
    """A picture with no round edge: its strongest line across, to be bent onto the arc"""
    from distill import edge, line, W, H as HH
    ih, iw = im.shape[:2]; ar = w / h; cw, ch = (iw, iw / ar) if iw / ih < ar else (ih * ar, ih); best = None
    for f in (1., .8):
        a, b = cw * f, ch * f
        for ox in ((iw - a) / 2,):
            for oy in np.linspace(0, ih - b, 4 if ih - b > 8 else 1): l = line(edge(cv2.resize(im[int(oy):int(oy + b), int(ox):int(ox + a)], (W, HH), interpolation=cv2.INTER_AREA))); s = (l or {}).get('strength', 0) * (1 if f == 1 else .97); best = (s, ox, oy, a, b, l) if best is None or s > best[0] else best
    return best
def trace(im, w, h, band=.05):
    """The edge as it really runs, near the film's arc: one height for each column"""
    k = 4; E = edges(cv2.resize(im, (w // k, h // k), interpolation=cv2.INTER_AREA))[0]; x = np.arange(w // k) * k; base = arc(x, w, h) / k; n = int(band * h / k); O = np.arange(-n, n + 1); C = np.stack([at(E, np.arange(w // k), base + o) for o in O]) - .25 * (np.abs(O) / n)[:, None] ** 2; S = C[:, 0]; B = []
    for c in range(1, C.shape[1]): q = np.stack([np.r_[np.full(1, -9), S[:-1]] - .05, S, np.r_[S[1:], np.full(1, -9)] - .05]); b = q.argmax(0); B.append(b); S = q.max(0) + C[:, c]
    i = int(S.argmax()); P = [i]
    for b in reversed(B): i += int(b[i]) - 1; P.append(i)
    return x, O[np.clip(P[::-1], 0, len(O) - 1)] * k
def arc(x, w, h): W, H = round(w / ROOM), round(h / ROOM); cx, cy, R, *_ = geo(W, H); d = np.clip(np.abs(x - (w - W) / 2 - cx), 0, abs(R) * .99); return (h - H) / 2 + cy - np.sign(R) * np.sqrt(R * R - d * d) # its height at x, in a plate that is larger than the frame
def hexa(c): return tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
def grade(im, how):
    if how == 'none': return im
    f = im.astype(np.float32); lo, hi = np.percentile(f, (.6, 99.6)); f = np.clip((f - lo) / max(40, hi - lo), 0, 1)
    if how == 'rich': f = f + .22 * (f * f * (3 - 2 * f) - f) * 1.6; g = f.mean(2, keepdims=True); f = g + (f - g) * 1.08; return (np.clip(f, 0, 1) * 255).astype(np.uint8)
    g = f @ np.array([.3, .59, .11], np.float32); g = g * g * (3 - 2 * g); a, b = (hexa(q) for q in how[4:].split(',')) if how.startswith('duo:') else ((0, 0, 0), (244, 242, 238)); return (np.array(a) * (1 - g[..., None]) + np.array(b) * g[..., None]).astype(np.uint8)
def load(f):
    im = cv2.imread(str(f), cv2.IMREAD_COLOR)
    if im is None: raise SystemExit(f'{f} is not a picture that can be read')
    im = im[..., ::-1]; e = max(im.shape[:2]); return cv2.resize(im, None, fx=6000 / e, fy=6000 / e, interpolation=cv2.INTER_AREA) if e > 6000 else im
def small(im, n=640): k = min(1., n / max(im.shape[:2])); return cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), k
def fit(im, w=1920, h=1080, through=None, bend=None):
    """The plate, a fifth larger than the frame, and how it was found. bend: a list that receives the way of laying it, to lay the next frames of a film the same way"""
    sm, k = small(im); pw, ph = round(w * ROOM / 2) * 2, round(h * ROOM / 2) * 2; CX, CY, R, slope, _ = geo(w, h); X, Y = np.meshgrid(np.arange(pw, dtype=np.float32), np.arange(ph, dtype=np.float32)); how = 'turned'
    if FREE: # nothing to find: the picture as it is, covering the plate
        z = min(im.shape[1] / pw, im.shape[0] / ph); mx, my = ((X - pw / 2) * z + im.shape[1] / 2).astype(np.float32), ((Y - ph / 2) * z + im.shape[0] / 2).astype(np.float32); B = (mx, my, X, None, z); bend is not None and bend.append(B); return relay(im, B), dict(how='as it is', score=1., pixels=round(float(z), 2), turned=0, off_px=0.)
    if through: P = np.array([tuple(map(float, p.split(','))) for p in through.split()]) * (im.shape[1], im.shape[0]); A = np.c_[2 * P, np.ones(len(P))]; s = np.linalg.lstsq(A, (P ** 2).sum(1), rcond=None)[0]; cx, cy = s[:2]; r = float(np.sqrt(s[2] + cx * cx + cy * cy)); m = P[len(P) // 2]; th = float(np.arctan2(m[0] - cx, cy - m[1])) - slope - (np.pi if R < 0 else 0); score = 1.
    else:
        c = circles(sm, w, h, 1 / k); f = flat(sm, w, h); score, cx, cy, r, th = c[0] if c else (0, 0, 0, 1, 0); cx, cy, r = cx / k, cy / k, r / k
        if f and f[5] and f[0] * .42 > score:
            how = 'bent'; s, ox, oy, a, b, l = f; score = s * .42; ox, oy, a, b = (v / k for v in (ox, oy, a, b)); z = a / w; ax, ay = ox + l['x'] * a, oy + l['y'] * b; off = X - pw / 2; u = off / (w / 2); sx = ox + a / 2 + off * z; sag = l['sag'] * b * ((sx - ax) / (a / 2)) ** 2; mx, my = sx, ay + sag + (Y - arc(X, pw, ph)) * z
    if how == 'turned': z = r / abs(R); c, q = np.cos(th), np.sin(th); dx, dy = (X - (pw - w) / 2 - CX) * z, (Y - (ph - h) / 2 - CY) * z; mx, my = cx + dx * c - dy * q, cy + dx * q + dy * c
    src = im if z < 1.4 else cv2.GaussianBlur(im, (0, 0), z * .4); lay = lambda a, b: cv2.remap(src, a.astype(np.float32), b.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101); out = lay(mx, my); yy = None
    x, d = trace(out, pw, ph); mid = np.abs(x - pw / 2) < w / 2; c = np.polyfit((x[mid] - pw / 2) / (w / 2), d[mid], 3); t = np.clip((X[0] - pw / 2) / (w / 2), -1.05, 1.05); fix = np.polyval(c, t) * .9 # the last few pixels, along a smooth curve, so ragged edges stay ragged
    if np.abs(fix).max() > 2: yy = np.clip(Y + fix[None], 0, ph - 1); out = cv2.remap(out, X, yy.astype(np.float32), cv2.INTER_CUBIC)
    if bend is not None: bend.append((mx.astype(np.float32), my.astype(np.float32), X, yy, z))
    x, d = trace(out, pw, ph, .08); return out, dict(how=how, score=round(float(min(1, score)), 2), pixels=round(float(z), 2), turned=round((float(np.degrees(th)) + 180) % 360 - 180, 1) if how == 'turned' else 0, off_px=round(float(np.abs(d[np.abs(x - pw / 2) < w / 2]).mean()), 1))
def tones(p, w, h):
    ph, pw = p.shape[:2]; y = int((ph - h) / 2 + geo(w, h)[4]); lum = lambda q: q.reshape(-1, 3) @ np.array([.2126, .7152, .0722]); a = p[y - int(.105 * h):y - int(.012 * h), pw // 2 - int(.18 * w):pw // 2 + int(.18 * w)]; b = p[y + int(.03 * h):y + int(.25 * h), pw // 2 - int(.3 * w):pw // 2 + int(.3 * w)]; m = lambda q: '#%02x%02x%02x' % tuple(int(v) for v in np.median(q.reshape(-1, 3), 0)); l = lum(a); dark = float(np.median(l)) < 120
    return dict(above=m(a), below=m(b), ink='#ffffff' if dark else '#141210', reads=round(float(np.clip(1 - (np.percentile(l, 90 if dark else 10) if dark else 255 - np.percentile(l, 10)) / 255, 0, 1)), 2))
def rate(f, w, h):
    cv2.setNumThreads(1)
    try: s, _ = small(load(f), 420); c = circles(s, w, h, 9, 260, keep=2); g = flat(s, w, h); return round(min(1., max(c[0][0] if c else 0, (.42 * g[0]) if g and g[5] else 0)), 2)
    except (SystemExit, cv2.error): return 0
# How a drawn picture is photographed. near and far: how soft it gets below and above the line, in shares of the frame's height. keep: the band round the line that stays sharp. halo: light spreading in the film. fringe: colours parting at the edges. mesh: the grid of a screen that was filmed
LENS = dict(macro=dict(near=.017, far=.022, keep=.05, halo=.5, fringe=.0016, soft=.75, grain=2.6), long=dict(near=.007, far=.010, keep=.11, halo=.45, fringe=.0009, soft=.8, grain=2.6), wide=dict(near=.0016, far=.0016, keep=.3, halo=.4, fringe=.0011, soft=.8, grain=2.4), scope=dict(near=.004, far=.004, keep=.12, halo=.7, fringe=.0024, soft=1.2, grain=5., mesh=True), none=None)
def lens(im, q, i):
    """One drawn frame through a lens and onto film: what is off the line goes out of focus with round highlights, bright things bleed, blacks are never empty. Code draws too cleanly, and this is what the eye takes for a drawing"""
    h, w = im.shape[:2]; z = h / 1080; p = (np.clip(im, 0, 255).astype(np.float32) / 255) ** 2.2; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); d = (above(X, Y, w, h) / h).astype(np.float32) # above the line is positive
    a = np.where(d > 0, np.clip((d - q['keep']) / .34, 0, 1) * q['far'], np.clip((-d - q['keep']) / .34, 0, 1) * q['near']) * h; top = max(q['far'], q['near']) * h
    if top > .8:
        S = [p]; R = [0.]
        for k in (.25, .55, 1.): n = max(int(R[-1]) + 1, int(round(top * k))); y, x = np.mgrid[-n:n + 1, -n:n + 1]; D = np.clip(n + .5 - np.hypot(x, y), 0, 1).astype(np.float32); m = 1 + 2.5 * np.clip(p.max(2, keepdims=True) - .55, 0, 1); S.append(cv2.filter2D(p * m, -1, D / D.sum(), borderType=cv2.BORDER_REFLECT) / cv2.filter2D(m, -1, D / D.sum(), borderType=cv2.BORDER_REFLECT)[..., None]); R.append(float(n))
        o = np.zeros_like(p)
        for k in range(4): lo = R[k - 1] if k else -1; hi = R[k + 1] if k < 3 else 1e9; o += S[k] * np.clip(np.minimum((a - lo) / (R[k] - lo), (hi - a) / (hi - R[k])), 0, 1)[..., None].astype(np.float32)
        p = o
    f = q['fringe']; one = lambda c, s: cv2.warpAffine(c, np.float32([[1 + s, 0, -s * w / 2], [0, 1 + s, -s * h / 2]]), (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); p = np.dstack([one(p[..., 0], f), p[..., 1], one(p[..., 2], -f)])
    b = np.clip(p - .5, 0, None); s4 = cv2.resize(b, (w // 4, h // 4), interpolation=cv2.INTER_AREA); g = sum(cv2.GaussianBlur(s4, (0, 0), s * z) * k for s, k in ((3, .5), (10, .32), (30, .2))); p += cv2.resize(g, (w, h), interpolation=cv2.INTER_LINEAR) * np.float32([1., .42, .22]) * q['halo'] * 1.4
    p = cv2.GaussianBlur(p, (0, 0), max(.3, q['soft'] * z)); v = np.clip(p, 0, None) ** (1 / 2.2); v = .012 + v * .982; v = np.where(v > .82, .82 + .18 * np.tanh((v - .82) / .18), v)
    if q.get('mesh'): k = max(2, round(3 * z)); m = np.ones((h, w, 1), np.float32); m[::k] = .8; m[:, ::k] *= .86; v = v * m * 1.09
    G = np.random.default_rng(1000 + i); n = lambda s: cv2.resize(G.normal(size=(int(h / s) + 1, int(w / s) + 1)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); u = n(1.5 * max(z, .67)) + .8 * n(3.2 * max(z, .5)); t = v.mean(2); v += (u * (.35 + 1.3 * t * (1 - t) * 2) * q['grain'] / 255)[..., None]; return np.clip(v * 255, 0, 255).astype(np.uint8)
def shoot(d, name, kind, home=''):
    """Every frame of a drawn picture through its lens"""
    from concurrent.futures import ProcessPoolExecutor
    if LENS.get(kind) is None: return
    fs = sorted(str(f) for f in (Path(d) / name).glob('*.webp'))
    import os
    with ProcessPoolExecutor(min(8, max(2, (os.cpu_count() or 4) // 2)), initializer=use, initargs=(home,)) as ex: list(ex.map(develop, [(f, kind, i) for i, f in enumerate(fs)]))
def develop(job): f, kind, i = job; cv2.setNumThreads(1); cv2.imwrite(f, lens(cv2.imread(f)[..., ::-1], LENS[kind], i)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
import contextlib
@contextlib.contextmanager
def alone(d):
    """One at a time: several pictures may be made at once, and they share one list"""
    import os, time
    k = Path(d) / '.busy'; Path(d).mkdir(parents=True, exist_ok=True); t = time.time()
    while True:
        try: os.mkdir(k); break
        except FileExistsError:
            try: old = time.time() - k.stat().st_mtime > 60
            except OSError: continue
            if old: k.exists() and k.rmdir()
            elif time.time() - t > 90: raise SystemExit('Another picture is still being written down')
            time.sleep(.05)
    try: yield
    finally: k.exists() and k.rmdir()
def enter(d, new, w, h):
    """Put pictures into worlds.json and worlds.js, and draw the sheet"""
    with alone(d): b = Path(d) / 'worlds.json'; B = json.loads(b.read_text()) if b.exists() else {}; B.update(new); b.write_text(json.dumps(B, indent=1)); (Path(d) / 'worlds.js').write_text('// Written by cli.mjs world and scene.\nexport default ' + json.dumps(B) + f';\nexport const line = {json.dumps(LINE)};\n'); sheet(d, B, w, h)
def relay(im, b):
    mx, my, X, yy, z = b; src = im if z < 1.4 else cv2.GaussianBlur(im, (0, 0), z * .4); out = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101); return out if yy is None else cv2.remap(out, X, yy.astype(np.float32), cv2.INTER_CUBIC)
def ff(*a, timeout=100):
    import subprocess
    r = subprocess.run(['ffmpeg', '-v', 'error', *map(str, a)], capture_output=True, timeout=timeout); return r.stdout
def still(job):
    """One moment of a film, and the same place half a second later: a frame that is about to be cut away is no use"""
    f, t, w, h = job; cv2.setNumThreads(1)
    try: b = np.frombuffer(ff('-ss', t, '-i', f, '-vf', 'fps=2,scale=480:270:force_original_aspect_ratio=increase,crop=480:270', '-frames:v', 4, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-', timeout=30), np.uint8).reshape(-1, 270, 480, 3)
    except Exception: return 0, None, 0
    if len(b) < 4: return 0, None, 0
    s = b.astype(np.int16); same = max(float(np.abs(s[i + 1] - s[i]).mean()) for i in range(3)); alive = float(np.abs(s[1:] - s[:-1]).max(3).mean())
    if same > 26 or b[1].std() < 12: return 0, None, 0
    c = circles(b[1], w, h, 9, 420, keep=2); g = flat(b[1], w, h); v = min(1., max(c[0][0] if c else 0, .42 * g[0] if g and g[5] else 0)); return v * (.55 + .45 * min(1., alive / 2.5)), b[1], alive
def moments(q, w, h):
    """The best moments of some films for the shared line: a sheet, and where they are"""
    import subprocess
    from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
    L = json.loads(q.moments); dur = lambda x: float((subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', x['small']], capture_output=True, text=True, timeout=30).stdout or '0').strip() or 0)
    with ThreadPoolExecutor(8) as ex: D = list(ex.map(dur, L))
    total = max(1, sum(min(d, 900) for d in D)); jobs = [(i, (k + .5) * d / n) for i, d in enumerate(D) if d > 3 for n in [int(np.clip(round(110 * min(d, 900) / total), 5, 60))] for k in range(n)]
    with ProcessPoolExecutor(8, initializer=use, initargs=(q.film,)) as ex: R = list(ex.map(still, [(L[i]['small'], round(t, 2), w, h) for i, t in jobs]))
    best = sorted(range(len(jobs)), key=lambda i: -R[i][0]); out = []
    for i in best:
        v, im, alive = R[i]; k, t = jobs[i]
        if v < .06 or len(out) >= 12: break
        if any(np.abs(cv2.resize(im, (24, 14)).astype(int) - cv2.resize(o[2], (24, 14))).mean() < 16 for o in out): continue
        out.append((k, t, im, v, alive))
    if out: S = np.full((-(-len(out) // 4) * 232, 4 * 400, 3), 40, np.uint8); [(S.__setitem__((slice(i // 4 * 232 + 20, i // 4 * 232 + 230), slice(i % 4 * 400 + 2, i % 4 * 400 + 374)), cv2.resize(o[2], (372, 210), interpolation=cv2.INTER_AREA)[..., ::-1]), cv2.putText(S, f'{i + 1}  {o[3]:.2f}  {o[1]:.0f}s  moves {o[4]:.1f}', (i % 4 * 400 + 5, i // 4 * 232 + 15), 0, .45, (235,) * 3, 1, cv2.LINE_AA)) for i, o in enumerate(out)]; cv2.imwrite(q.picture, S)
    print(json.dumps([dict(film=int(k), at=round(t + .5, 2), fits=round(v, 2), moves=round(a, 1)) for k, t, _, v, a in out]))
def clip(q, w, h):
    """A piece of a film on the line: laid by its middle frame, every other frame the same way, corrected as the edge drifts"""
    import subprocess
    p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', q.picture], capture_output=True, text=True, timeout=60).stdout)['streams'][0]; W0, H0 = p['width'], p['height']; k = min(1., 2560 / W0); W1, H1 = round(W0 * k / 2) * 2, round(H0 * k / 2) * 2; n = int(np.ceil(q.secs * 25)) + 1
    b = np.frombuffer(ff('-ss', q.at, '-t', q.secs * q.speed + 1, '-i', q.picture, '-vf', f'setpts=PTS/{q.speed},fps=25,scale={W1}:{H1}:flags=area', '-frames:v', n, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-', timeout=280), np.uint8).reshape(-1, H1, W1, 3)
    if len(b) < 3: raise SystemExit('That moment of the film could not be read')
    if q.flip: b = b[:, :, ::-1]
    B = []; mid, f = fit(np.ascontiguousarray(b[len(b) // 2]), w, h, q.through, B); d = Path(q.film) / 'art/worlds' / q.name; d.mkdir(parents=True, exist_ok=True); [x.unlink() for x in d.glob('*.webp')]; pw, ph = mid.shape[1], mid.shape[0]; m = np.abs(np.arange(pw // 4) * 4 - pw / 2) < w / 2; ref = trace(mid, pw, ph)[1][m]
    A = np.percentile(mid[::7, ::7].astype(np.float32), (.6, 99.6)); drift = []; x0, y0 = (pw - w) // 2, (ph - h) // 2
    from concurrent.futures import ThreadPoolExecutor
    def one(i): o = relay(np.ascontiguousarray(b[i]), B[0]); return float(np.median(trace(o, pw, ph)[1][m] - ref)), o
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(one, range(len(b))))
    v = np.array([r[0] for r in R]); v[np.abs(v) > (0 if FREE else .045 * h)] = 0; c = np.polyval(np.polyfit(np.arange(len(v)), v, 2), np.arange(len(v)))
    def put(i): o = cv2.warpAffine(R[i][1], np.float32([[1, 0, 0], [0, 1, -c[i]]]), (pw, ph), borderMode=cv2.BORDER_REFLECT_101)[y0:y0 + h, x0:x0 + w]; o = grade(np.concatenate([o, np.zeros((0, w, 3), np.uint8)]), q.grade) if q.grade != 'rich' else (np.clip((o.astype(np.float32) - A[0]) / max(40, A[1] - A[0]), 0, 1) ** 1.06 * 255).astype(np.uint8); cv2.imwrite(str(d / f'{i:04d}.webp'), o[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    with ThreadPoolExecutor(4) as ex: list(ex.map(put, range(len(b))))
    f['frames'] = len(b); return f
def note(d, name, w, h, extra):
    """Write a moving picture into worlds.json: what the words on it need, from its middle frame"""
    fr = sorted((d / name).glob('*.webp')); c = cv2.imread(str(fr[len(fr) // 2]))[..., ::-1]; p = np.zeros((round(h * ROOM / 2) * 2, round(w * ROOM / 2) * 2, 3), np.uint8); y, x = (p.shape[0] - h) // 2, (p.shape[1] - w) // 2; p[y:y + h, x:x + w] = cv2.resize(c, (w, h)); a, z = (cv2.resize(cv2.imread(str(q)), (96, 54), interpolation=cv2.INTER_AREA).astype(float) for q in (fr[0], fr[-1])); return {**extra, **tones(p, w, h), "moving": f"art/worlds/{name}", "frames": len(fr), "fps": 25, "moves": round(float(np.abs(a - z).max(2).mean()), 1)}
def sheet(d, B, w, h):
    names = list(B); cell = 480; ch = round(cell * h / w); cols = 4; S = np.full((-(-len(names) // cols) * (ch + 20), cols * cell, 3), 40, np.uint8) # every plate so far, as the frame will show it, with the arc drawn beside it
    for i, m in enumerate(names):
        mv = B[m].get('frames'); P = cv2.imread(str(d / f'{m}.jpg')) if not mv else cv2.imread(str(d / m / f'{mv // 2:04d}.webp'))
        if P is None: continue
        ph, pw = P.shape[:2]
        if mv: P = cv2.copyMakeBorder(P, ph // 10, ph // 10, pw // 10, pw // 10, cv2.BORDER_REPLICATE); ph, pw = P.shape[:2]
        c = P[(ph - round(ph / ROOM)) // 2:, (pw - round(pw / ROOM)) // 2:][:round(ph / ROOM), :round(pw / ROOM)]; c = cv2.resize(c, (cell - 2, ch), interpolation=cv2.INTER_AREA); y, x = i // cols * (ch + 20), i % cols * cell; S[y + 18:y + 18 + ch, x + 1:x + cell - 1] = c; cv2.putText(S, m, (x + 6, y + 13), 0, .42, (230,) * 3, 1, cv2.LINE_AA)
        if FREE: continue
        xs = np.r_[np.arange(0, 30), np.arange(cell - 32, cell - 2)]; ys = (arc((xs / (cell - 2) * w + (pw - w) / 2), pw, ph) - (ph - h) / 2) / h * ch; [cv2.circle(S, (int(x + 1 + a), int(y + 18 + b_)), 1, (80, 220, 255), -1) for a, b_ in zip(xs, ys)]
    cv2.imwrite(str(d / 'worlds.jpg'), S, [cv2.IMWRITE_JPEG_QUALITY, 88])
def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('film', nargs='?'); p.add_argument('picture', nargs='?'); p.add_argument('name', nargs='?'); p.add_argument('--size', default='1920x1080'); p.add_argument('--through'); p.add_argument('--grade', default='rich'); p.add_argument('--flip', action='store_true'); p.add_argument('--source'); p.add_argument('--rate', nargs='+'); p.add_argument('--moments'); p.add_argument('--at', type=float); p.add_argument('--secs', type=float, default=2.); p.add_argument('--speed', type=float, default=1.); p.add_argument('--line', help='the film whose line.json counts, for --rate and --moments'); p.add_argument('--baked'); p.add_argument('--shoot'); q = p.parse_args(); w, h = map(int, q.size.split('x'))
    home = q.line or q.film; home and use(home)
    if q.rate:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(4, initializer=use, initargs=(home or '',)) as ex: [print(v) for v in ex.map(rate, q.rate, [w] * len(q.rate), [h] * len(q.rate))]
        return
    if q.shoot: d = Path(q.picture); return shoot(d.parent, d.name, q.shoot, q.film)
    if q.moments: return moments(q, w, h)
    if q.baked or q.at is not None:
        d = Path(q.film) / 'art/worlds'; B = {}; names = json.loads(q.baked) if q.baked else {q.name: {**clip(q, w, h), **({'source': json.loads(q.source)} if q.source else {})}}
        if q.baked: [shoot(d, n, x.get('lens'), q.film) for n, x in names.items()]
        for n, x in names.items(): B[n] = note(d, n, w, h, x); print(f"{n}: {B[n]['frames']} frames, word in {B[n]['ink']}, moves {B[n]['moves']}" + (f", {B[n]['off_px']:.0f} px off the line" if 'off_px' in B[n] else ''))
        return enter(d, B, w, h)
    im = load(q.picture); im = im[:, ::-1] if q.flip else im; out, f = fit(np.ascontiguousarray(im), w, h, q.through); out = grade(out, q.grade); d = Path(q.film) / 'art/worlds'; d.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(d / f'{q.name}.jpg'), out[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 86]); B = {}; t = tones(out, w, h); B[q.name] = dict(file=f'art/worlds/{q.name}.jpg', **t, **f, **({'source': json.loads(q.source)} if q.source else {})); enter(d, B, w, h)
    n = ['It sits on the line' if f['off_px'] < .012 * h else 'Its edge wanders from the line. Look at it, and try --through or another picture']; f['pixels'] < .28 and n.append('it is enlarged and will look soft'); t['reads'] < .45 and n.append('a word above the line is hard to read on it'); print(f'{q.name}: {f["how"]}, {f["off_px"]:.0f} px off on average, word in {t["ink"]}. ' + '; '.join(n))
    sheet(d, B, w, h)
if __name__ == '__main__': main()
