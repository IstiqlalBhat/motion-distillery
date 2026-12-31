"""Photographs on the film's line, alive. engine/photo.mjs calls this with one order a picture.

Each picture has a first photograph and up to three more of the same place: in another light, or a moment later. They are laid on the film's line by one and the same bend, brought to within a pixel of each other,
and the frames go between them in linear light, so what moves is photographed light and photographed matter. flow carries water, smoke or cloud along inside a mask. air adds dust that is lit by the picture itself.
"""
import argparse, json, os, sys
from pathlib import Path
import numpy as np, cv2
sys.path.insert(0, str(Path(__file__).resolve().parent))
import world
from world import geo, above, lean, load, fit, relay, trace, note, enter, alone, ROOM, arc
FPS = 25
lin = lambda a: (np.clip(a, 0, 255).astype(np.float32) / 255) ** 2.2
dev = lambda a: np.clip(a, 0, 1) ** (1 / 2.2) * 255
soft = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def lay(im, w, h):
    """How to put a photograph that was composed for the line exactly on it: cover the frame, then lift each column by the little that is missing. If the line is somewhere else entirely, look for it as in any picture"""
    ih, iw = im.shape[:2]; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); best = None
    pad = lambda o: cv2.copyMakeBorder(o, ph0, ph0, pw0, pw0, cv2.BORDER_REPLICATE); pw, ph = round(w * ROOM / 2) * 2, round(h * ROOM / 2) * 2; pw0, ph0 = (pw - w) // 2, (ph - h) // 2
    if world.FREE: z = max(w / iw, h / ih) * 1.01; return ((X - w / 2) / z + iw / 2, (Y - h / 2) / z + ih / 2), dict(how='as it is', score=1., pixels=round(1 / z, 2))
    mid = geo(w, h)[4]; m0 = mid / h
    for zoom in (1.02, 1.1):
        for cy in map(float, np.linspace(m0 - .12, m0 + .12, 7)):
            z = max(w / iw, h / ih) * zoom; mx, my = (X - w / 2) / z + iw / 2, (Y - mid) / z + cy * ih; o = cv2.remap(im, mx, my, cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT_101); x, d = trace(pad(o), pw, ph, .16); c = np.abs(x - pw / 2) < w / 2; t = (x[c] - pw / 2) / (w / 2); p = np.polyfit(t, d[c], 4); r = float(np.abs(np.polyval(p, t) - d[c]).mean()); f = np.polyval(p, np.linspace(-1, 1, w)).astype(np.float32); e = im_edge(pad(o), x[c], d[c], pw, ph); s = e - 2.5 * float(np.abs(f).mean()) / h - 4 * r / h - (.03 if zoom > 1.05 else 0)
            if best is None or s > best[0]: best = (s, mx, my, f, z, e, float(np.abs(f).max()) / h)
    s, mx, my, f, z, e, far = best
    if e > .2 and far < .13:
        off = f[None] * np.exp(-((Y - mid) / (.75 * h)) ** 2); return (mx, (my + off / z).astype(np.float32)), dict(how='composed', score=round(float(min(1, e)), 2), pixels=round(1 / z, 2))
    B = []; out, g = fit(np.ascontiguousarray(im), w, h, None, B); mx, my, X2, yy, z = B[0]
    if yy is not None: mx, my = (cv2.remap(q, X2, yy.astype(np.float32), cv2.INTER_LINEAR) for q in (mx, my))
    return (mx[ph0:ph0 + h, pw0:pw0 + w], my[ph0:ph0 + h, pw0:pw0 + w]), g
def im_edge(o, x, d, pw, ph):
    from world import edges, at
    E = edges(cv2.resize(o, (pw // 4, ph // 4), interpolation=cv2.INTER_AREA))[0]; return float(at(E, x / 4, (arc(x, pw, ph) + d) / 4).mean())
def grid(im, n=512): g = cv2.cvtColor(cv2.resize(im, (n, round(n * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY).astype(np.float32); g = cv2.GaussianBlur(g, (0, 0), 1.); m = np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)); return m / (cv2.GaussianBlur(m, (0, 0), 12) + 4)
def settle(a, b):
    """The second photograph moved onto the first: an edit can come back a little shifted"""
    if b.shape != a.shape: b = cv2.resize(b, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC)
    x, y = grid(a), grid(b); (dx, dy), r = cv2.phaseCorrelate(x, y, cv2.createHanningWindow(x.shape[::-1], cv2.CV_32F)); k = a.shape[1] / x.shape[1]; M = np.float32([[1, 0, dx], [0, 1, dy]])
    if r < .12 or np.hypot(dx, dy) > .06 * x.shape[1]: M = np.eye(2, 3, dtype=np.float32)
    try: q, M2 = cv2.findTransformECC(x, y, M.copy(), cv2.MOTION_AFFINE, (3, 60, 1e-5), None, 5)
    except cv2.error: q, M2 = 0, M
    if q > .3 and np.abs(M2[:, :2] - np.eye(2)).max() < .05: M = M2
    M = M.copy(); M[:, 2] *= k; out = cv2.warpAffine(b, M, (a.shape[1], a.shape[0]), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT_101); m = grid(out); c = float(np.corrcoef(x.ravel(), m.ravel())[0, 1]); return out, round(c, 2)
def drift(a, b):
    """Where every part of one photograph has gone in the next"""
    k = 640 / a.shape[1]; g = [cv2.createCLAHE(3, (8, 8)).apply(cv2.cvtColor(cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)) for q in (a, b)]; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); D.setFinestScale(1); f = [cv2.GaussianBlur(D.calc(p, q, None), (0, 0), 2.5) for p, q in (g, g[::-1])]; return [cv2.resize(q, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC) / k for q in f]
class Wind:
    """Smooth fields that go on changing, for water, smoke and flicker"""
    def __init__(self, w, h, seed): g = np.random.default_rng(seed); self.w, self.h = w, h; self.f = [(cv2.GaussianBlur(g.normal(size=(h // 8, w // 8)).astype(np.float32), (0, 0), s), g.uniform(0, 6.28), g.uniform(.6, 1.4)) for s in (3, 3, 6, 6, 14, 14, 3, 6)]; self.f = [(a / a.std(), p, r) for a, p, r in self.f]
    def __call__(self, t, k, rate=1.): a, b = self.f[k % 8], self.f[(k + 3) % 8]; return cv2.resize(a[0] * np.sin(t * rate * a[2] * 2.4 + a[1]) + b[0] * np.cos(t * rate * b[2] * 1.7 + b[1]), (self.w, self.h), interpolation=cv2.INTER_CUBIC) * .7
def shot(o, w, h, moments=None):
    """Yields the frames of one picture"""
    pw, ph = round(w * ROOM / 2) * 2, round(h * ROOM / 2) * 2; src = [load(f) for f in o['states']]; (mx, my), info = lay(src[0], w, h); al = [src[0]]; same = []
    for q in src[1:]: b, c = settle(src[0], q); al.append(b); same.append(c)
    down = 1 / max(.2, info.get('pixels', 1)); put = lambda q: cv2.remap(q, mx, my, cv2.INTER_CUBIC if down > .8 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT_101); A = [put(q) for q in al]
    if down > 1.05: A = [np.clip(q + .5 * (q.astype(np.float32) - cv2.GaussianBlur(q, (0, 0), 1.3)), 0, 255).astype(np.uint8) for q in A] # enlarged a little: give its edges back
    S = [lin(q) for q in A]; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); up = (above(X, Y, w, h) / h).astype(np.float32); mv = o['move']; secs = o['secs']; n = int(np.ceil(secs * FPS)) + 1; u0, u1 = o['u']; seed = sum(map(ord, o['name'])); air = Wind(w, h, seed); fl = o.get('flow') or {}; M = None
    if o.get('mask'): M = cv2.GaussianBlur(put(settle_mask(src[0], load(o['mask']))).astype(np.float32).mean(2) / 255, (0, 0), 3); M = np.clip((M - .3) / .4, 0, 1)
    elif fl: M = {'above': soft(up, .0, .03), 'below': soft(-up, .0, .03)}.get(fl.get('what', 'below'), np.ones((h, w), np.float32)).astype(np.float32)
    if M is not None: M = np.minimum(M, cv2.GaussianBlur(M, (0, 0), 6 * h / 1080 + 1)); near = np.clip(-up / .45, 0, 1) if fl.get('what') != 'above' else np.ones_like(M); near = .3 + .7 * near
    F = [drift(a, b) for a, b in zip(A, A[1:])] if mv == 'act' else None; wide = o.get('light') or {}; g = np.random.default_rng(seed); N = int(150 * float(o.get('air') or 0)); P = np.c_[g.uniform(-.1, 1.1, N), g.uniform(-.1, 1.1, N), g.uniform(-1, 1, N), g.uniform(0, 6.28, N)]
    if mv == 'sweep': la, lb = S[0].mean(2), S[1].mean(2); on = cv2.GaussianBlur(soft(lb - 1.1 * la, .0, .05).astype(np.float32), (0, 0), 3 * h / 1080); c_ = np.random.default_rng(seed + 5).normal(size=(30, 54)).astype(np.float32); cells = cv2.resize(c_, (w, h), interpolation=cv2.INTER_NEAREST) * .10
    if mv == 'carry':
        ca = o['carry']; alpha = cv2.GaussianBlur(put(settle_mask(src[0], load(o['cut']))).astype(np.float32).mean(2) / 255, (0, 0), .8 * h / 1080 + .3); alpha = np.clip((alpha - .35) / .45, 0, 1); body = S[0] * alpha[..., None]; ys, xs = np.nonzero(alpha > .5)
        if len(xs) < 40: raise SystemExit(f"{o['name']}: \"{ca['what']}\" was not found in the photograph. Name it more plainly")
        cx, cy = float(xs.mean()), float(ys.mean()); ax, ay = (ca['about'][0] * w, ca['about'][1] * h) if ca.get('about') else (cx, cy); a0, a1 = ca.get('turn') or (0, 0); d0, d1 = ca.get('from') or (0, 0), ca.get('to') or (0, 0); sq = float(ca.get('flat', 1)); info['found'] = [round(cx / w, 3), round(cy / h, 3)]; info['big'] = round(float(max((xs.max() - xs.min()) / w, (ys.max() - ys.min()) / h)), 3); info['cut_off'] = bool(xs.min() < 3 or xs.max() > w - 4 or ys.max() > h - 4)
        def where(t):
            p = float(np.clip(t / max(secs, 1e-6), 0, 1)); e = p if ca.get('along') or ca.get('even') else 1 - np.exp(-5.2 * p) * np.cos(9. * p) if ca.get('settle') else float(soft(p, -.08, 1.08)); an = np.radians(a0 + (a1 - a0) * e); dx, dy = ((d0[k] + (d1[k] - d0[k]) * e) for k in (0, 1)); px, py = dx * w, dy * h
            if ca.get('along'): u = (u0 + (u1 - u0) * p) * w; yy = lambda x: float(arc(x + (pw - w) / 2, pw, ph) - (ph - h) / 2); px, py = u - cx, yy(u) - yy(cx); an += lean(u, w, h) - lean(cx, w, h)
            c, s = np.cos(an), np.sin(an); A2 = np.array([[c, -s / sq], [s * sq, c]]); b = np.array([ax + px, ay + py]) - A2 @ np.array([ax, ay]); return np.c_[A2, b]
    def frame(i):
        t = i / FPS; p = min(1., t / max(secs, 1e-6)); m = None
        if mv == 'pass': x = u0 + (u1 - u0) * p; d = X / w - x; m = np.exp(-(d / np.where(d > 0, wide.get('ahead', .11), wide.get('behind', .24))) ** 2) * (.45 + .55 * soft(p, -.1, .55)) * (1 + .06 * np.sin(t * 9.1) + .04 * np.sin(t * 23.7))
        elif mv == 'cross': x = -.2 + 1.45 * p; d = X / w - x; m = np.exp(-(d / np.where(d > 0, wide.get('ahead', .08), wide.get('behind', .24))) ** 2)
        elif mv == 'sweep': f = -.25 + 1.5 * p; m = soft(1.25 * p - .25 * X / w, .0, 1.) * (1 - on) + on * soft(f - X / w + cells, -.05, .05) # the day goes everywhere at once; what lights up comes on piece by piece, from left to right
        elif mv == 'turn': m = soft(p * 1.35 - .35 * X / w, .0, 1.)
        if mv == 'carry':
            L = S[1]; hold = np.zeros((h, w), np.float32); rgb = np.zeros_like(L)
            for q in (-.35, -.12, .12, .35): Z = np.vstack([where(t + q / 50), [0, 0, 1]]); I = np.linalg.inv(Z)[:2].astype(np.float32); a_ = cv2.warpAffine(alpha, I, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); hold += a_ / 4; rgb += cv2.warpAffine(body, I, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) / 4
            sh = cv2.GaussianBlur(np.roll(hold, (round(.006 * h), round(.004 * w)), (0, 1)), (0, 0), .009 * h) * (1 - hold) * float((o.get('carry') or {}).get('shadow', .35)); L = L * (1 - np.maximum(hold, sh))[..., None] + rgb
        elif mv == 'act':
            k = len(A) - 1; q = min(p * k, k - 1e-4); j = int(q); s = q - j; a, b = F[j]; s = float(s); v = cv2.remap(S[j], X - a[..., 0] * s, Y - a[..., 1] * s, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101); z = cv2.remap(S[j + 1], X - b[..., 0] * (1 - s), Y - b[..., 1] * (1 - s), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101); e = soft(s, .1, .9); L = v * (1 - e) + z * e
        elif m is None: L = S[0]
        else: m = np.clip(m, 0, 1.1)[..., None].astype(np.float32); L = S[0] * (1 - np.minimum(m, 1)) + S[1] * m if mv in ('sweep', 'turn') else np.maximum(S[0] * (1 - .62 * np.minimum(m, 1)) + S[1] * m, S[0] * (1 - .25 * np.minimum(m, 1))) # a light that passes adds, it never leaves a dark column behind it
        if M is not None:
            to = np.float32(fl.get('to', (0, 0))) * w; ch = float(fl.get('churn', .4)); T = 1.5; K = 0
            for q in (0., .5):
                f = (t / T + q) % 1.; we = 1 - abs(2 * f - 1); s = (f - .5) * T; dx = (to[0] * s + ch * .010 * w * air(t, 0) * .8) * M * near; dy = (to[1] * s + ch * .006 * w * air(t, 2)) * M * near; K = K + we * cv2.remap(L, X - dx.astype(np.float32), Y - dy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
            gl = float(fl.get('glint', 0))
            if gl: v = K.max(2); hi = soft(v, .25 * np.percentile(v, 99), .8 * np.percentile(v, 99.5)) * M; K = K * (1 + gl * hi * np.clip(air(t, 0, 3.2) + .4 * air(t, 6, 5.), -.75, 1.6))[..., None]
            L = K
        if N:
            D = np.zeros((h // 2, w // 2), np.float32); lit = cv2.resize(L.mean(2), (48, 27), interpolation=cv2.INTER_AREA); lit = cv2.GaussianBlur(lit, (0, 0), 3)
            for x, y, z, a in P: px = (x + (.012 + .01 * z) * t + .006 * np.sin(t * 1.3 + a)) % 1.2 - .1; py = (y - .010 * t * (1 + .6 * z) + .005 * np.sin(t * .9 + 2 * a)) % 1.2 - .1; r = (.6 + 5.5 * abs(z) ** 1.6) * h / 2160; b = .5 / (1 + 1.1 * r * r) * (.6 + .4 * np.sin(t * 2.1 + a)); l = lit[int(np.clip(py * 27, 0, 26)), int(np.clip(px * 48, 0, 47))]; cv2.circle(D, (int(px * w / 2 * 16), int(py * h / 2 * 16)), int(max(.6, r) * 16), float(b * (.04 + 2.2 * l)), -1, cv2.LINE_AA, 4)
            tint = L.reshape(-1, 3)[::97]; tint = np.percentile(tint, 97, axis=0); tint = tint / max(tint.max(), 1e-3); L = L + (cv2.resize(cv2.GaussianBlur(D, (0, 0), .8), (w, h), interpolation=cv2.INTER_LINEAR)[..., None] * tint).astype(np.float32)
        hot = cv2.resize(np.clip(L - .55, 0, None), (w // 4, h // 4), interpolation=cv2.INTER_AREA); hot = cv2.GaussianBlur(hot, (0, 0), 7 * h / 1080) * .35 + cv2.GaussianBlur(hot, (0, 0), 24 * h / 1080) * .2; out = dev(L + cv2.resize(hot, (w, h), interpolation=cv2.INTER_LINEAR)) # brighter light spreads a little further in the film
        q = np.random.default_rng(seed + i).normal(size=(h // 2 + 1, w // 2 + 1)).astype(np.float32); y = out.mean(2) / 255; return np.clip(out + (cv2.resize(q, (w, h), interpolation=cv2.INTER_CUBIC) * (1. + 4.5 * y * (1 - y)))[..., None], 0, 255).astype(np.uint8)
    info.update(same=same); return n, frame, info
def settle_mask(a, m): return m if m.shape == a.shape else cv2.resize(m, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA)
def one(job):
    o, film, w, h, look = job; world.use(film); cv2.setNumThreads(2)
    if look: w, h = w // 2, h // 2
    n, frame, info = shot(o, w, h); d = Path(film) / 'art/worlds' / o['name']
    if not look: d.mkdir(parents=True, exist_ok=True); [x.unlink() for x in d.glob('*.webp')]
    keep = [round(k * (n - 1) / 4) for k in range(5)]; small = []; P = []
    for i in (range(n) if not look else keep):
        f = frame(i); P.append(cv2.resize(f, (480, 270), interpolation=cv2.INTER_AREA))
        if not look: cv2.imwrite(str(d / f'{i:04d}.webp'), f[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 91])
        if i in keep: small.append(cv2.resize(f, (400, round(400 * h / w)), interpolation=cv2.INTER_AREA))
    from distill import life
    info['life'] = life(np.stack(P), 0, len(P), FPS) if not look else None; bg = cv2.copyMakeBorder(f, *(2 * (round(h * (ROOM - 1) / 2),)), *(2 * (round(w * (ROOM - 1) / 2),)), cv2.BORDER_REPLICATE); x, q = trace(bg, bg.shape[1], bg.shape[0], .08); info['off_px'] = 0. if world.FREE else round(float(np.abs(q[np.abs(x - bg.shape[1] / 2) < w / 2]).mean()), 1); return o, info, np.hstack(small), n
def main():
    p = argparse.ArgumentParser(); p.add_argument('film'); p.add_argument('order'); p.add_argument('--size', default='1920x1080'); p.add_argument('--look', action='store_true'); q = p.parse_args(); w, h = map(int, q.size.split('x')); L = json.loads(Path(q.order).read_text()); world.use(q.film)
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(min(len(L), max(1, (os.cpu_count() or 4) // 3), 5)) as ex: R = list(ex.map(one, [(o, q.film, w, h, q.look) for o in L]))
    d = Path(q.film) / 'art/worlds'; B = {}; rows = []
    for o, i, s, n in R:
        T = np.full((20, s.shape[1], 3), 38, np.uint8); cv2.putText(T, f"{o['name']}   {o['move']}   {o['secs']:.2f}s", (6, 14), 0, .45, (235,) * 3, 1, cv2.LINE_AA); rows += [T, s[..., ::-1]]; say = []
        if i['off_px'] > .02 * h: say.append('its edge wanders from the line: say in "picture" what forms the line, and that nothing breaks it')
        if any(c < .35 for c in i['same']): say.append(f"the second photograph does not match the first ({min(i['same']):.2f}): say more plainly what stays, or change less")
        if i.get('cut_off'): say.append('the thing that moves runs out of the frame, so its cut edge will show: ask for it higher, or smaller, and whole')
        if i.get('big', 1) < .09: say.append(f"the thing that moves is only {i['big']:.0%} of the frame: ask for it larger, or nobody will see it move")
        if i['life'] is not None and i['life'] < 9: say.append('almost nothing happens in it: a stronger "then", another move, or "flow"')
        if not q.look: B[o['name']] = note(d, o['name'], w, h, {**i, **({'source': {'made': 'by a picture model, for this film', 'asked': o['made']}} if o.get('made') else {})})
        print(f"{o['name']}: {i['how']}, {i['off_px']:.0f} px off the line" + (f", states match {min(i['same']):.2f}" if i['same'] else '') + (f", life {i['life']:.0f}, word in {B[o['name']]['ink']}" if not q.look else '') + ''.join('. ' + x for x in say))
    out = Path(q.film) / 'art/photos/photos.jpg'; out.parent.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(out), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 90]); print('art/photos/photos.jpg: five moments of each, look at it')
    if B: enter(d, B, w, h)
if __name__ == '__main__': main()
