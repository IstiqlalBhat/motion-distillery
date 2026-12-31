"""Take a reference film apart, and measure how close another film is to its way of moving.

    study.py sheet  ref.mp4 out.jpg --from 2.9 --to 5.2 --every 6 --cols 6 [--crop x,y,w,h in 0..1]
    study.py read   ref.mp4 out/                 → language.json and energy.png: rhythm, stillness, density, colour, sound
    study.py track  ref.mp4 --from 2.9 --to 3.6 --crop x,y,w,h   → the ink box of a region, frame by frame, to fit curves on
    study.py match  ref.mp4 mine.mp4             → the same measures side by side, with the gaps first
It describes how a film moves. It never copies its pictures, words or sound.
"""
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from check import run, sound, onsets
def info(f):
    s = json.loads(run('ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,avg_frame_rate,nb_frames:format=duration', '-of', 'json', f)); v = s['streams'][0]; a, b = v['avg_frame_rate'].split('/'); return v['width'], v['height'], int(a) / int(b), float(s['format']['duration'])
def frames(f, w, h, t0=0, t1=None, crop=None, fps=None):
    W, H, r, d = info(f); vf = [f'fps={fps}'] if fps else []
    if crop: x, y, cw, ch = crop; vf.append(f'crop={int(cw * W)}:{int(ch * H)}:{int(x * W)}:{int(y * H)}')
    vf.append(f'scale={w}:{h}:flags=area'); raw = run('ffmpeg', '-v', 'error', '-ss', f'{t0:.5f}', *(['-t', f'{t1 - t0:.5f}'] if t1 else []), '-i', f, '-vf', ','.join(vf), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-')
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
def sheet(f, out, t0, t1, every, cols, crop=None, width=1920):
    import cv2
    W, H, r, d = info(f); t1 = t1 or d; cw = width // cols; ar = H / W * (crop[3] / crop[2] if crop else 1); ch = round(cw * ar / 2) * 2; P = frames(f, cw, ch, t0, t1, crop)[::every]
    rows = -(-len(P) // cols); S = np.full((rows * (ch + 18), cols * cw, 3), 40, np.uint8)
    for i, p in enumerate(P):
        y, x = i // cols * (ch + 18), i % cols * cw; S[y + 16:y + 16 + ch, x + 1:x + cw - 1] = p[:, 1:-1]; cv2.putText(S, f'{t0 + i * every / r:.2f}s  f{round((t0 * r) + i * every)}', (x + 4, y + 12), 0, .4, (230, 230, 230), 1, cv2.LINE_AA)
    cv2.imwrite(str(out), S[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88]); return S.shape
def language(f):
    """Numbers that describe a film's manner, all independent of what it shows"""
    import cv2
    W, H, r, d = info(f); w, h = 320, 180; P = frames(f, w, h).astype(np.float32); G = P.mean(3); n = len(P); D = np.abs(np.diff(P, axis=0)).mean((1, 2, 3)); still = D < .12
    base = np.array([np.median(D[max(0, i - 4):i + 5]) for i in range(len(D))]); cuts = [i + 1 for i in range(len(D)) if D[i] > 12 and D[i] > 4 * (base[i] + .5) and D[i] == D[max(0, i - 8):i + 9].max()]
    part = (np.abs(np.diff(G, axis=0)) > 5).mean((1, 2)); lap = np.array([cv2.Laplacian(g, cv2.CV_32F).var() for g in G]); flow = []
    for i in range(0, n - 1, 2): q = cv2.calcOpticalFlowFarneback(G[i].astype(np.uint8), G[i + 1].astype(np.uint8), None, .5, 3, 15, 2, 5, 1.1, 0); m = np.hypot(q[..., 0], q[..., 1]); flow.append((np.percentile(m, 95) / w * r, float((m > .25).mean())))
    flow = np.array(flow); bgs = np.array([np.median(p.reshape(-1, 3), 0) for p in P[::6]]); ink = np.array([(np.abs(p - b).max(2) > 26).mean() for p, b in zip(P[::6], bgs)]); hsv = np.array([cv2.cvtColor((p / 255), cv2.COLOR_RGB2HSV)[..., 1].mean() for p in P[::6]])
    # bursts: how a film spends its motion. A burst is a run above a third of the film's own peak speed
    v = np.convolve(D, np.ones(3) / 3, 'same'); hot = v > np.percentile(v, 95) * .33; edges = np.flatnonzero(np.diff(np.r_[0, hot, 0])); B = [(a, b) for a, b in zip(edges[::2], edges[1::2]) if b - a > 2]; rise = [(int(np.argmax(v[a:b])) + 1) / (b - a) for a, b in B]
    x, sr = sound(f); on = [t for t, _ in onsets(x, sr)]; first = np.array([a / r for a, _ in B]); q = lambda a, p: round(float(np.percentile(a, p)), 3) if len(a) else None
    out = {'seconds': round(d, 2), 'size': f'{W}x{H}', 'fps': round(r, 2), 'hard_cuts': len(cuts), 'hard_cuts_per_10s': round(len(cuts) / d * 10, 2), 'moving_share': round(float((~still).mean()), 3), 'motion_events_per_s': round(len(B) / d, 2), 'event_length_s': q([(b - a) / r for a, b in B], 50), 'event_peak_position': q(rise, 50), 'change_p50': q(D, 50), 'change_p90': q(D, 90), 'speed_p50_widths_per_s': q(flow[:, 0], 50), 'speed_p90_widths_per_s': q(flow[:, 0], 90), 'moving_area_p50': q(flow[:, 1], 50), 'ink_share_p50': q(ink, 50), 'ink_share_p90': q(ink, 90), 'background_luma_p50': q(bgs.mean(1), 50), 'light_share': round(float((bgs.mean(1) > 170).mean()), 2), 'saturation_mean': round(float(hsv.mean()), 3), 'detail_p50': q(lap, 50), 'attacks_per_s': round(len(on) / d, 2), 'events_with_sound_within_60ms': round(float(np.mean([min(abs(np.array(on) - t)) < .06 for t in first])), 2) if len(on) and len(first) else 0}
    return out, D, part, [c / r for c in cuts], [(a / r, b / r) for a, b in B]
def energy(D, r, cuts, out, w=1800, h=220):
    import cv2
    I = np.full((h, w, 3), 24, np.uint8); m = np.percentile(D, 98) + .1; n = len(D)
    for x in range(w): v = D[int(x * n / w):max(int(x * n / w) + 1, int((x + 1) * n / w))].max(); cv2.line(I, (x, h - 20), (x, h - 20 - int(min(1, v / m) * (h - 34))), (190, 160, 90), 1)
    for s in range(int(n / r) + 1): X = int(s * r / n * w); cv2.line(I, (X, h - 20), (X, h - 14), (200,) * 3, 1); cv2.putText(I, str(s), (X + 2, h - 4), 0, .38, (200,) * 3, 1, cv2.LINE_AA)
    for c in cuts: X = int(c * r / n * w); cv2.line(I, (X, 0), (X, h - 20), (70, 70, 255), 1)
    cv2.imwrite(str(out), I)
def track(f, t0, t1, crop):
    """Ink box, ink amount and sharpness of one region per frame. Enough to fit when it starts, its curve and when it stops"""
    import cv2
    W, H, r, d = info(f); c = crop or (0, 0, 1, 1); w = 960; h = round(w * c[3] * H / (c[2] * W) / 2) * 2; P = frames(f, w, h, t0, t1, c).astype(np.float32); out = []
    for i, p in enumerate(P):
        b = np.median(np.r_[p[:4].reshape(-1, 3), p[-4:].reshape(-1, 3)], 0); m = np.abs(p - b).max(2); k = m > 40; ys, xs = np.flatnonzero(k.any(1)), np.flatnonzero(k.any(0)); g = p.mean(2)
        out.append([round(t0 + i / r, 4)] + ([round(c[0] + xs[0] / w * c[2], 4), round(c[1] + ys[0] / h * c[3], 4), round(c[0] + (xs[-1] + 1) / w * c[2], 4), round(c[1] + (ys[-1] + 1) / h * c[3], 4)] if len(xs) else [None] * 4) + [round(float(m.mean()), 2), round(float(cv2.Laplacian(g, cv2.CV_32F).var()), 1)])
    return out
def match(a, b):
    A, B = language(a)[0], language(b)[0]; rows = []
    for k in A:
        if isinstance(A[k], (int, float)) and k not in ('seconds', 'fps', 'hard_cuts') and A[k] is not None and B[k] is not None: s = 1 - min(1, abs(A[k] - B[k]) / (abs(A[k]) + abs(B[k]) + 1e-6) * 1.0); rows.append((s, k, A[k], B[k]))
    return sorted(rows)
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('do', choices=['sheet', 'read', 'track', 'match']); p.add_argument('film'); p.add_argument('to', nargs='?'); p.add_argument('--from', dest='a', type=float, default=0); p.add_argument('--to', dest='b', type=float); p.add_argument('--every', type=int, default=6); p.add_argument('--cols', type=int, default=6); p.add_argument('--width', type=int, default=1920); p.add_argument('--crop', type=lambda s: tuple(map(float, s.split(',')))); q = p.parse_args()
    if q.do == 'sheet': print(sheet(q.film, q.to, q.a, q.b, q.every, q.cols, q.crop, q.width))
    if q.do == 'track':
        print('t x0 y0 x1 y1 ink sharp'); [print(*x) for x in track(q.film, q.a, q.b, q.crop)]
    if q.do == 'read': o = Path(q.to); o.mkdir(parents=True, exist_ok=True); L, D, _, c, B = language(q.film); (o / 'language.json').write_text(json.dumps({**L, 'cuts_s': [round(x, 3) for x in c], 'events_s': [[round(x, 3), round(y, 3)] for x, y in B]}, indent=1)); energy(D, L['fps'], c, o / 'energy.png'); print(json.dumps(L, indent=1))
    if q.do == 'match': [print(f'{s:5.0%}  {k:32} {x:>9} {y:>9}') for s, k, x, y in match(q.film, q.to)]
