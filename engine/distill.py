"""Distil films into a style: what stays the same in all of them, in numbers, and sheets to look at.

    python3 engine/distill.py out/ a.mp4 b.mp4 …   → measured.json, and for each film a sheet.jpg (a frame a shot), watch-1.jpg … (every shot in motion: five moments and where it moved), a same.jpg (edges every shot shares) and a sound.png
    python3 engine/distill.py --look out/ '[[1,2.0,3.5]]' name a.mp4 …   → out/name-1.jpg …, sixteen moments of film 1 between those seconds
It measures the manner: cutting, the line the shots share, movement inside a shot, colour, grain, loudness, sync. It writes down no tune and keeps no wording.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from check import run, sound, onsets, loud
from study import info
W, H = 480, 270
MOST = 90 # seconds of each film: a minute and a half of raw frames is a gigabyte

def read(f, fps=None):
    raw = run('ffmpeg', '-v', 'error', '-t', str(MOST), '-i', f, '-vf', (f'fps={fps},' if fps else '') + f'scale={W}:{H}:force_original_aspect_ratio=decrease:flags=area,pad={W}:{H}:-1:-1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'); return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
def cuts(P):
    """Frames where the picture is replaced. Judged on what the picture looks like, so two still photographs of the same brightness count, and a fast move does not"""
    import cv2
    q = np.stack([cv2.resize(p, (48, 27), interpolation=cv2.INTER_AREA) for p in P]).astype(np.float32).reshape(len(P), -1); q -= q.mean(1, keepdims=True); s = np.sqrt((q ** 2).mean(1)) + 4; d = 1 - (q[1:] * q[:-1]).mean(1) / (s[1:] * s[:-1]); raw = np.abs(P[1:].astype(np.int16) - P[:-1]).mean((1, 2, 3)); out = []
    for i in range(len(d)):
        near, rn = np.r_[d[max(0, i - 4):i], d[i + 1:i + 5]], np.r_[raw[max(0, i - 4):i], raw[i + 1:i + 5]]; other = d[i] > .10 and raw[i] > 5 and d[i] > 3 * np.median(near) + .04; light = raw[i] > 11 and raw[i] > 5 * (np.median(rn) + .4)
        if (other or light) and raw[i] >= raw[max(0, i - 1):i + 2].max(): out.append(i + 1)
    return out
def shots(P):
    """[first, end, flicker]. A run of cuts a few frames apart is one flickering shot, not ten shots"""
    c = [0, *cuts(P), len(P)]; S = [[a, b, False] for a, b in zip(c, c[1:])]; out = []
    for s in S:
        if out and s[1] - s[0] <= 4 and (out[-1][2] or out[-1][1] - out[-1][0] <= 4): out[-1][1] = s[1]; out[-1][2] = True
        else: out.append(s)
    return out
def edge(p):
    import cv2
    g = cv2.GaussianBlur(p, (0, 0), 2.2).astype(np.float32); e = np.sqrt(sum(cv2.Sobel(g, cv2.CV_32F, *a, ksize=3) ** 2 for a in ((1, 0), (0, 1)))).max(2); return np.clip(e / (np.percentile(e, 97) + 1e-3), 0, 1)
def line(e):
    """The strongest line or shallow arc that crosses the frame: apex x and y, sag at the frame's side (all in shares of the frame, sag in heights, up is positive), and how much of it is really drawn"""
    import cv2
    m = cv2.GaussianBlur(e, (0, 0), 2); x = np.arange(12, W - 12, 6); best = (0,)
    for cx in np.linspace(.3, .7, 9):
        u = (x / W - cx) / .5
        for sag in np.r_[np.linspace(-.3, .5, 33)]:
            y = sag * u ** 2 * H; lo, hi = -y.min(), H - 1 - y.max()
            for a in np.arange(max(.12 * H, lo), min(.92 * H, hi), 3):
                v = m[(a + y).astype(int), x]; s = float(np.minimum(v, .5).mean() * 2) * (v > .12).mean()
                if s > best[0]: best = (s, cx, a / H, sag)
    return dict(zip(('strength', 'x', 'y', 'sag'), (round(float(q), 3) for q in best))) if len(best) > 1 else None
def inside(P, a, b, fps):
    """What moves within a shot: drift, zoom, how much is alive, and how often the picture really changes"""
    import cv2
    G = [cv2.cvtColor(p, cv2.COLOR_RGB2GRAY) for p in P[a:b]]; d = np.array([float(np.abs(x.astype(np.int16) - y).mean()) for x, y in zip(G, G[1:])]); 
    if len(G) < 4: return None
    st = max(1, (len(G) - 1) // 6); v = []; X, Y = np.meshgrid((np.arange(W // 2) - W / 4) / (W / 2), (np.arange(H // 2) - H / 4) / (W / 2)); A = np.stack([X.ravel(), Y.ravel()], 1); lv = []
    for i in range(0, len(G) - 1, st):
        f = cv2.calcOpticalFlowFarneback(cv2.resize(G[i], (W // 2, H // 2)), cv2.resize(G[i + 1], (W // 2, H // 2)), None, .5, 3, 21, 2, 5, 1.1, 0) / (W / 2) * fps; dx, dy = np.median(f[..., 0]), np.median(f[..., 1]); r = f.reshape(-1, 2) - (dx, dy); z = float((A * r).sum() / (A ** 2).sum()); v.append((dx, dy, z)); lv.append(float((np.hypot(f[..., 0], f[..., 1]) > .01).mean()))
    m = np.median(v, 0); return dict(drift=[round(float(q), 3) for q in m[:2]], zoom=round(float(m[2]), 3), alive=round(float(np.mean(lv)), 2), held=round(float((d < .35 * np.median(d[d > .05]) if (d > .05).any() else d < 9).mean()), 2), change=round(float(d.mean()), 2))
def moved(P, a, b):
    """Where the thing that moves is at the start and the end of a shot (0 left, 1 right), how much moves, and the colour of it all. Read down a film, these show a thread the cuts hide"""
    import cv2
    xs, amt = [], []; g = [cv2.GaussianBlur(p, (0, 0), 1.4).astype(np.int16) for p in P[a:b]]
    for x, y in zip(g, g[1:]): d = np.abs(y - x).max(2); m = np.clip(d - np.percentile(d, 90) - 3, 0, None).sum(0); amt.append(float(d.mean())); xs.append(float((m * np.arange(W)).sum() / m.sum() / W) if m.sum() > 60 else np.nan)
    q = lambda v: round(float(np.nanmedian(v)), 2) if len(v) and np.isfinite(v).any() else None; h = cv2.cvtColor((P[(a + b) // 2] / 255).astype(np.float32), cv2.COLOR_RGB2HSV); w = h[..., 1] * h[..., 2]; return dict(mover_x=[q(xs[:3]), q(xs[-3:])], motion=round(float(np.mean(amt)), 2) if amt else 0, hue=int(np.degrees(np.angle((w * np.exp(1j * np.radians(h[..., 0]))).sum())) % 360), colourful=round(float(w.mean()), 2))
def life(P, a, b, fps):
    """How much really happens inside a shot, in levels of 255: what is left between two moments once a slide, turn or zoom of the whole picture is taken away. A still photograph that is pushed about scores near nothing"""
    import cv2
    w, h = 240, 135; a, b = a + (b - a > 5), b - (b - a > 5); got = []; g = lambda i: cv2.GaussianBlur(cv2.resize(P[i], (w, h), interpolation=cv2.INTER_AREA), (0, 0), 1.2).astype(np.float32)
    n = max(1, int(round(min(.6, (b - 1 - a) / fps) * fps))); T = np.unique(np.linspace(a, max(a, b - 1 - n), 4).astype(int))
    for i in T:
        x, y = g(i), g(min(b - 1, i + n)); M = np.eye(2, 3, dtype=np.float32)
        try: M = cv2.findTransformECC(x.mean(2), y.mean(2), M, cv2.MOTION_AFFINE, (3, 40, 1e-4), None, 5)[1]
        except cv2.error: pass
        z = cv2.warpAffine(y, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); d = np.minimum(np.abs(z - x).max(2), np.abs(y - x).max(2))[8:-8, 12:-12]; got.append(float(np.percentile(d, 99.5)))
    return round(float(np.median(got)), 1) if got else 0.
def watch(P, S, fps, out):
    """Every shot in motion, eight to a sheet: five moments from its first frame to its last, then a map of where it moved"""
    import cv2
    cw, ch = 320, 180; rows = []; keep = S if len(S) <= 96 else [S[int(i)] for i in np.linspace(0, len(S) - 1, 96)]
    for a, b, _ in keep:
        d = np.mean([np.abs(P[k + 1].astype(np.int16) - P[k]).max(2) for k in range(a, b - 1)] or [np.zeros((H, W))], 0); r = [cv2.resize(P[a + int((b - a - 1) * u)], (cw, ch), interpolation=cv2.INTER_AREA) for u in (0, .25, .5, .75, 1)] + [cv2.resize(cv2.applyColorMap(np.clip(d * 8, 0, 255).astype(np.uint8), cv2.COLORMAP_INFERNO), (cw, ch))[..., ::-1]]
        T = np.full((18, cw * 6, 3), 38, np.uint8); cv2.putText(T, f'shot {S.index([a, b, _]) + 1}   {a / fps:.2f}s to {b / fps:.2f}s   {b - a} frames', (5, 13), 0, .42, (235,) * 3, 1, cv2.LINE_AA); cv2.putText(T, 'where it moved', (cw * 5 + 5, 13), 0, .42, (235,) * 3, 1, cv2.LINE_AA); rows.append(np.vstack([T, np.hstack(r)]))
    for i in range(0, len(rows), 8): cv2.imwrite(str(out / f'watch-{i // 8 + 1}.jpg'), np.vstack(rows[i:i + 8])[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
def closer(out, ask, name, fs):
    """Sixteen moments between two seconds of a film, larger"""
    import cv2
    for i, (n, a, b) in enumerate(ask[:8]):
        f = fs[int(n) - 1]; a = max(0., float(a)); b = max(a + .3, min(float(b), a + 12)); r = 16 / (b - a); raw = run('ffmpeg', '-v', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', f, '-vf', f'fps={r:.4f},scale=480:270:force_original_aspect_ratio=decrease:flags=area,pad=480:270:-1:-1', '-frames:v', '16', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'); Q = list(np.frombuffer(raw, np.uint8).reshape(-1, 270, 480, 3))
        if Q: picture(Q, out / f'{name}-{i + 1}.jpg', 4, [f'video {int(n)}   {a + k / r:.2f}s' for k in range(len(Q))], 480)
def tones(p, y=None):
    """The two or three colours that make the picture, and those of each side of the line"""
    import cv2
    def top(q, n):
        q = q.reshape(-1, 3)[::7].astype(np.float32); cv2.setRNGSeed(3); _, l, c = cv2.kmeans(q, n, None, (3, 12, 1.), 2, cv2.KMEANS_PP_CENTERS); k = np.bincount(l.ravel(), minlength=n); return ['#%02x%02x%02x' % tuple(int(v) for v in c[i]) for i in np.argsort(-k)]
    o = dict(all=top(p, 3)); 
    if y: j = int(np.clip(y * H, 20, H - 20)); o.update(above=top(p[:j - 8], 1)[0], below=top(p[j + 8:], 1)[0])
    return o
def grain(P, a, b):
    """Noise that boils from frame to frame in the calmest part of the picture, in levels of 255"""
    if b - a < 4: return None
    q = P[a:min(b, a + 6)].astype(np.float32).mean(3); n = (q[1:] - q[:-1]) / 1.414; h = n[:, :H // 27 * 27, :W // 30 * 30].reshape(len(n), H // 27, 27, W // 30, 30); return round(float(np.percentile(h.std((2, 4)).mean(0), 20)), 2)
def hear(f, cut, dur):
    from scipy import signal
    x, sr = sound(f); m = x.mean(1); n = len(m) // (sr // 10); e = 20 * np.log10(np.sqrt((m[:n * (sr // 10)].reshape(n, -1) ** 2).mean(1)) + 1e-5); on = onsets(x, sr); big = np.array([t for t, v in on if v > 8]); L = loud(f)
    # pulse: the period that best lines the attacks up, from 60 to 180 a minute
    env = np.zeros(int(dur * 200) + 2); [env.__setitem__(min(int(t * 200), len(env) - 1), v) for t, v in on]; env = np.convolve(env, np.hanning(9), 'same'); lag = np.arange(67, 201); ac = np.array([(env[:-k] * env[k:]).sum() / (len(env) - k) for k in lag]); ac /= (env ** 2).mean() + 1e-9; best = int(np.argmax(ac)); near = lambda s: np.array([min(abs(big - c - s)) for c in cut]) if len(big) and len(cut) else np.array([9.])
    # key, from the share of each pitch class
    F, _, Z = signal.stft(m, sr, nperseg=16384, noverlap=12288); M = np.abs(Z) ** 2; ok = (F > 100) & (F < 2000); pc = np.zeros(12); np.add.at(pc, (np.round(12 * np.log2(F[ok] / 440) + 9).astype(int)) % 12, np.sqrt(M[ok]).sum(1)); pc -= pc.mean(); maj, mnr = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]), np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]); names = 'C C# D Eb E F F# G Ab A Bb B'.split(); K = sorted(((float(np.corrcoef(pc, np.roll(p, i))[0, 1]), f'{names[i]} {n}') for i in range(12) for p, n in ((maj, 'major'), (mnr, 'minor'))), reverse=True)
    bd = lambda y, a, b: float((M[(F >= a) & (F < b)]).sum()); tot = bd(0, 20, 16000) + 1e-12; mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2; wide = lambda a, b: round(float(10 * np.log10(((signal.sosfilt(signal.butter(2, (a, b), 'bp', fs=sr, output='sos'), side)) ** 2).mean() / (((signal.sosfilt(signal.butter(2, (a, b), 'bp', fs=sr, output='sos'), mid)) ** 2).mean() + 1e-12) + 1e-9)), 1)
    s = np.convolve(e, np.ones(3) / 3, 'same'); fall = [(float(s[i - 2] - s[min(n - 1, i + 3)]), i / 10) for i in range(10, max(11, n - 8))]; drop = max(fall); half = lambda a, b: round(len([1 for t, _ in on if a <= t < b]) / max(.1, b - a), 1); ld = lambda a, b: round(float(np.mean(e[int(a * 10):max(int(a * 10) + 1, int(b * 10))])), 1); D = drop[1]
    return dict(**L, per_second=[round(float(v), 1) for v in e[::5]], attacks_per_s=round(len(on) / dur, 1), attacks_by_quarter=[half(D * i / 4, D * (i + 1) / 4) for i in range(4)], level_by_quarter=[ld(D * i / 4, D * (i + 1) / 4) for i in range(4)], pulse_bpm=round(60 / (lag[best] / 200), 1), pulse_strength=round(float(ac[best]), 2), key=K[0][1], key_margin=round(K[0][0] - K[1][0], 3),
        bands_db=dict(zip(('sub', 'low', 'mid', 'presence', 'air'), (round(10 * np.log10(bd(0, a, b) / tot + 1e-9), 1) for a, b in ((20, 90), (90, 350), (350, 1600), (1600, 5000), (5000, 16000))))), side_against_middle_db=dict(low=wide(90, 350), mid=wide(350, 1600), high=wide(1600, 9000)),
        biggest_drop=dict(t=D, db=round(drop[0], 1), quiet_until=round(next((i / 10 for i in range(int(D * 10) + 4, n) if s[i] > s[min(n - 1, int(D * 10) + 3)] + 8), dur), 1)), cuts_on_an_attack=round(float((near(.022) < .05).mean()), 2), by_luck=round(float(np.mean([(near(q) < .05).mean() for q in np.linspace(-.5, .5, 21) if abs(q) > .08])), 2)), x, sr
def picture(S, out, cols, tag, cell=274):
    import cv2
    ch = round(cell * H / W); rows = -(-len(S) // cols); I = np.full((max(1, rows) * (ch + 16), cols * cell, 3), 38, np.uint8)
    for i, (p, s) in enumerate(zip(S, tag)): y, x = i // cols * (ch + 16), i % cols * cell; I[y + 15:y + 15 + ch, x + 1:x + cell - 1] = cv2.resize(p, (cell - 2, ch), interpolation=cv2.INTER_AREA); cv2.putText(I, s, (x + 4, y + 11), 0, .36, (230,) * 3, 1, cv2.LINE_AA)
    cv2.imwrite(str(out), I[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
def spectrum(x, sr, cut, dur, out):
    import cv2
    from scipy import signal
    F, T, Z = signal.stft(x.mean(1), sr, nperseg=8192, noverlap=8192 - 960); D = 20 * np.log10(np.abs(Z) + 1e-7); w, h = 1600, 420; f = 40 * (12000 / 40) ** np.linspace(1, 0, h); yi = np.clip(np.searchsorted(F, f), 0, len(F) - 1); xi = (np.linspace(0, 1, w) * (len(T) - 1)).astype(int); I = np.clip((D[yi][:, xi] + 100) / 80, 0, 1); I = cv2.applyColorMap((I * 255).astype(np.uint8), cv2.COLORMAP_INFERNO); X = lambda t: int(t / dur * w)
    for c in cut: cv2.line(I, (X(c), 0), (X(c), 12), (255, 255, 255), 2)
    for hz in (100, 200, 400, 800, 1600, 3200, 6400): y = int(np.argmin(abs(f - hz))); cv2.putText(I, str(hz), (2, y), 0, .36, (255,) * 3, 1, cv2.LINE_AA)
    B = np.full((20, w, 3), 30, np.uint8); [cv2.putText(B, f'{t}s', (X(t), 14), 0, .4, (230,) * 3, 1, cv2.LINE_AA) for t in range(int(dur) + 1)]; cv2.imwrite(str(out), np.vstack([I, B]))
def film(job):
    """One film: numbers, and sheets beside them"""
    f, out = job; import cv2
    cv2.setNumThreads(1); out = Path(out); out.mkdir(parents=True, exist_ok=True); w, h, fps, dur = info(f); dur = min(dur, MOST); fps0 = fps; P = read(f, 30 if fps > 31 else None); fps = min(fps, 30); S = shots(P); n = len(S); mid = [P[(a + b) // 2] for a, b, _ in S]; E = [edge(p) for p in mid]; L = [line(e) for e in E]; cut = [a / fps for a, _, _ in S[1:]]; rows = []
    for (a, b, fl), p, l in zip(S, mid, L): rows.append(dict(t=round(a / fps, 2), s=round((b - a) / fps, 2), flicker=fl, line=l, colours=tones(p, l['y'] if l and l['strength'] > .3 else None), move=inside(P, a, b, fps), **moved(P, a, b), grain=grain(P, a, b)))
    good = [r['line'] for r in rows if r['line'] and r['line']['strength'] > .3]; q = lambda k: [round(float(v), 3) for v in np.percentile([g[k] for g in good], (25, 50, 75))] if good else None; ln = [r['s'] for r in rows if not r['flicker']]; big = cv2.resize; small = lambda p: big(p, (48, 27), interpolation=cv2.INTER_AREA).astype(float); lab = lambda p: cv2.cvtColor(big(p, (24, 14), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2LAB).astype(float).reshape(-1, 3).mean(0)
    ret = max(range(1, n), key=lambda i: -np.abs(small(mid[i]) - small(mid[0])).mean()) if n > 1 else 0; vals = lambda k: [r['move'][k] for r in rows if r['move']]; med = lambda v: round(float(np.median(v)), 3) if len(v) else None; body = ln[:-1] or ln; body = body[1:] or body
    M = np.mean(E, 0); same = cv2.applyColorMap((np.clip(M / (M.max() + 1e-6), 0, 1) * 255).astype(np.uint8), cv2.COLORMAP_INFERNO); cv2.imwrite(str(out / 'same.jpg'), cv2.resize(same, (960, 540)))
    picture(mid, out / 'sheet.jpg', 7, [f'{r["t"]:.2f}s  {r["s"]:.2f}s long' + (' flicker' if r['flicker'] else '') for r in rows]); watch(P, S, fps, out)
    snd, x, sr = hear(f, cut, dur) if 'audio' in run('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', f).decode() else (None, None, None); x is not None and spectrum(x, sr, cut, dur, out / 'sound.png')
    r = dict(seconds=round(dur, 2), size=f'{w}x{h}', fps=round(fps0, 2), shots=n, first_shot_s=ln[0] if ln else None, last_shot_s=ln[-1] if ln else None, shot_s=med(body), shot_s_range=[min(body), max(body)] if body else None, shot_s_by_third=[round(float(np.mean(v)), 2) for v in np.array_split(body, min(3, len(body)))] if body else None,
        shared_line=dict(shots_with_it=round(len(good) / n, 2), apex_x=q('x'), apex_y=q('y'), sag=q('sag'), edges_shared=round(float(np.percentile(M, 99.5) / (np.median(M) + .02)), 1)), comes_back_to_the_first_picture=dict(shot=ret, difference=round(float(np.abs(small(mid[ret]) - small(mid[0])).mean()), 1)) if n > 1 else None,
        colour_change_at_a_cut=med([float(np.linalg.norm(lab(a) - lab(b))) for a, b in zip(mid, mid[1:])]), inside_a_shot=dict(drift_widths_per_s=med([float(np.hypot(*v)) for v in vals('drift')]), zoom_per_s=med(vals('zoom')), alive=med(vals('alive')), motion=med([r['motion'] for r in rows]), motion_of_the_last_shot=rows[-1]['motion'], frames_held=med(vals('held'))), grain=med([r['grain'] for r in rows if r['grain'] is not None]), sound=snd, detail=rows)
    (out / 'film.json').write_text(json.dumps(r, indent=1)); return r
def common(R):
    """What the films agree on, with the spread, so a rule can be told from an accident"""
    def walk(ds):
        o = {}
        for k in ds[0]:
            v = [d.get(k) for d in ds if d.get(k) is not None]
            if k in ('detail', 'per_second', 't', 'shot', 'size') or not v: continue
            if isinstance(v[0], dict): o[k] = walk(v)
            elif isinstance(v[0], (int, float)) and not isinstance(v[0], bool): o[k] = dict(middle=round(float(np.median(v)), 3), each=v) if len(v) > 1 else v[0]
            else: o[k] = v
        return o
    return walk(R)
if __name__ == '__main__':
    if sys.argv[1] == '--look': closer(Path(sys.argv[2]), json.loads(sys.argv[3]), sys.argv[4], sys.argv[5:]); sys.exit()
    out = Path(sys.argv[1]); fs = sys.argv[2:]; out.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(min(4 if sum(min(info(f)[3], MOST) for f in fs) <= 120 else 2, len(fs))) as ex: R = list(ex.map(film, [(f, out / f'film-{i + 1}') for i, f in enumerate(fs)]))
    m = common(R); (out / 'measured.json').write_text(json.dumps(dict(films=len(R), common=m), indent=1)); print(json.dumps(m, indent=1))
