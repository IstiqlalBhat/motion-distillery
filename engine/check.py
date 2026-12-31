"""Review a rendered film the way an editor would: measure first, then look.

    python3 engine/check.py films/supabase          → review/report.md, report.json, cuts.jpg, beats.jpg
    node engine/cli.mjs check films/x --draft       → what can be known without a render, in under a minute
Numbers and sheets come from the finished MP4 and from the engine's own geometry, never from intentions. notes.md is yours: it is never touched.
"""
import hashlib, json, os, re, subprocess, sys, itertools
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent
def run(*a, **k): return subprocess.run([str(x) for x in a], check=True, capture_output=True, **k).stdout
def picture(mp4, w=192, h=108):
    raw = run('ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'); return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32)
def sound(mp4, sr=48000):
    return np.frombuffer(run('ffmpeg', '-v', 'error', '-i', mp4, '-ac', '2', '-ar', sr, '-f', 'f32le', '-'), np.float32).reshape(-1, 2), sr
def peaks(diff, fps):
    """When movement peaks, and how clearly (in doublings)"""
    from scipy.signal import find_peaks
    sm = np.log2(np.convolve(diff, np.ones(3) / 3, 'same') + .15); pk, pr = find_peaks(sm, distance=max(6, int(.2 * fps)), prominence=.6); return sm, pk, pr['prominences']
def dance(diff, fps, beat):
    """The picture's own rhythm: its real accents, how clear each is, how far it is from a half beat, the share that lands, and the share that would by luck.
    An accent is a span, not one frame: a fast move holds its top speed for a few frames, and which of them measures highest changes with blur and compression. So a peak is on the beat if any frame within 4% of its top speed is. Ripples in a calm move are not accents"""
    sm, pk, w = peaks(diff, fps); half = beat / 2; loud = np.convolve(diff, np.ones(3) / 3, 'same')[pk] > .1 * np.percentile(diff, 97); pk, w = pk[loud], w[loud]; t = (pk + 1) / fps; spans = []
    for p in pk:
        a = b = p
        while a > 0 and p - a < 3 and sm[a - 1] > sm[p] - .05: a -= 1
        while b < len(sm) - 1 and b - p < 3 and sm[b + 1] > sm[p] - .05: b += 1
        spans.append(((a + 1) / fps, (b + 1) / fps))
    def far(shift=0.):
        o = []
        for a, b in spans:
            q = [(x - shift + half / 2) % half - half / 2 for x in np.linspace(a, b, max(2, round((b - a) * fps) + 1))]; o.append(0. if any(x <= 0 <= y for x, y in zip(q, q[1:]) if y - x < half / 2) else min(q, key=abs))
        return np.array(o)
    land = lambda o: float((w * np.clip((.05 - abs(o)) / .034, 0, 1)).sum() / w.sum()) # whole within one frame, nothing at three
    off = far(); ok = len(t) > 5; return t, w, off, land(off) if ok else None, half, float(np.mean([land(far(q)) for q in np.arange(24) / 24 * half])) if ok else 1.
def motion(P, diff, fps, beat):
    """motion.json: what the picture does on every frame, for the sound to follow. amount 0 to 1, x and y of the movement (-1 to 1, right and down), zoom (+ towards us, share of a frame's size per frame)"""
    from scipy.ndimage import gaussian_filter, gaussian_filter1d
    g = P.mean(3); n, h, w = g.shape; D = np.abs(np.diff(g, axis=0)); X = np.linspace(-1, 1, w); Y = np.linspace(-1, 1, h); D2 = np.where(D > 3, D, 0); tot = D2.sum((1, 2)) + 1e-3; cx = (D2.sum(1) * X).sum(1) / tot; cy = (D2.sum(2) * Y).sum(1) / tot; z = np.zeros(n - 1)
    for i in range(n - 1):
        if diff[i] < .15: continue
        a, b = gaussian_filter(g[i], 3), gaussian_filter(g[i + 1], 3); m = (a + b) / 2; gy, gx = np.gradient(m); A = np.stack([gx.ravel(), gy.ravel(), (gx * X * w / 2 + gy * Y[:, None] * h / 2).ravel()], 1); v = np.linalg.lstsq(A.T @ A + np.eye(3) * 1e-2, -A.T @ (b - a).ravel(), rcond=None)[0]; z[i] = np.clip(v[2], -.2, .2)
    amt = np.sqrt(np.clip(diff / max(1e-6, np.percentile(diff, 97)), 0, 1)); hold = lambda q, s: gaussian_filter1d(q * diff, s) / (gaussian_filter1d(diff, s) + 1e-3); pad = lambda q: [round(float(v), 4) for v in np.r_[q, q[-1:]]]
    _, pk, pw = peaks(diff, fps); t = (pk + 1) / fps; return dict(fps=fps, amount=pad(gaussian_filter1d(amt, 1)), x=pad(hold(cx, 4)), y=pad(hold(cy, 4)), zoom=pad(gaussian_filter1d(z, 3)), joins=joins(diff, fps), peaks=[dict(t=round(float(a), 4), strength=round(float(b), 2)) for a, b in zip(t, pw)])
def joins(diff, fps):
    """The big changes of picture: when each is fastest, from when to when it holds that speed, and how large it is"""
    from scipy.ndimage import gaussian_filter1d; from scipy.signal import find_peaks
    v = gaussian_filter1d(diff, 1.); top = np.percentile(v, 99) + 1e-6; pk, _ = find_peaks(np.r_[0, v, 0], height=max(.8, .33 * top), distance=int(.35 * fps), prominence=.18 * top); out = []
    for p in pk - 1:
        a = b = p
        while a > 0 and v[a - 1] > .82 * v[p]: a -= 1
        while b < len(v) - 1 and v[b + 1] > .82 * v[p]: b += 1
        out.append({'t': round((p + 1) / fps, 3), 'from': round((a + 1) / fps, 3), 'to': round((b + 1) / fps, 3), 'size': round(float(v[p] / top), 2)})
    return out
def meets(j, t, by=.045): return j['from'] - by <= t <= j['to'] + by if j['to'] - j['from'] < .25 else min(abs(t - j['from']), abs(t - j['to'])) <= by # a long even move is heard where it sets off and where it lands
def cells(P, f):
    """The largest change in any small part of the picture within three frames of f: even a tick moves something"""
    q = P[max(0, f - 4):f + 5].mean(3); n, h, w = q.shape; q = q[:, :h // 4 * 4, :w // 4 * 4].reshape(n, h // 4, 4, w // 4, 4).mean((2, 4)); return float(np.abs(np.diff(q, axis=0)).max()) if n > 1 else 99.
def unmoved(diff, fps, hits):
    """The strongest hits of the sound that the picture does not answer at all"""
    v = np.convolve(diff, np.ones(3) / 3, 'same'); best = sorted((h for h in hits if .4 < h[0] < len(v) / fps - .8), key=lambda h: -h[1])[:6]; out = []
    for t, s in best:
        i = int(t * fps); near, base = v[max(0, i - 4):i + 7], np.r_[v[max(0, i - 24):max(1, i - 8)], v[i + 12:i + 28]]
        if s >= 1.2 and len(base) and near.max() < 1.35 * np.median(base) + .12: out.append((t, s))
    return out
FILLER = r'\b(wind(?![ -]*(?:instrument|player|section|quintet|quartet|trio|octet|ensemble|choir|chord|band|part|line|soloist|writing)s?\b)|(?:howling|blowing|rushing|strong|desert|cold|sea) winds|whoosh\w*|swoosh\w*|swish\w*|gust\w*|riser\w*|(?:breath|puff|rush|sweep) of air|air moving|moving air)\b'
def reasons(order):
    """Effects nobody can see the cause of: [(name, why)]. Wind needs something in the picture that makes wind"""
    out = []
    for s in order.get('sounds') or []:
        if 'move' in (s.get('for') or []): out.append((s['name'], 'it plays on movement itself, and a camera has no sound'))
        elif re.search(FILLER, re.sub(r'\b(no|not|never|without|nor)\b[^.;:]*', '', s.get('prompt', ''), flags=re.I), re.I): out.append((s['name'], 'it is a whoosh or moving air, and no film has one'))
        elif s.get('seen'): continue
        else: out.append((s['name'], 'nobody has said where the picture shows what makes it'))
    return out
def keyed(K, J, peaks, hits, diff, fps, beat=.5):
    """The shared plan, keyframe by keyframe: what was meant, when it is seen, when it is heard, and whether they are one moment"""
    out = []; v = np.sqrt(np.clip(diff, 0, None)); mid = float(np.median(v)) + 1e-6; at = lambda q, t: min(q, key=lambda x: abs(x - t), default=None)
    for k in K:
        t = float(k.get('heard', k.get('at', float(k['beat']) * beat))); say = k.get('sound', 'hit'); r = dict(t=t, scene=k.get('scene', ''), what=k.get('what', ''), kind=k.get('kind', ''), sound=say, weight=int(k.get('weight', 1)), seen=None, heard=None, ok=True)
        if say == 'hit': eye = at([x for j in J for x in (j['t'], j['from'], j['to'])] + [float(p) for p in peaks], t); ear = at([h[0] for h in hits if h[1] >= .7], t); r.update(seen=None if eye is None else float(eye), heard=None if ear is None else float(ear), ok=t < .05 or bool(eye is not None and ear is not None and abs(eye - t) <= .06 and abs(ear - eye) <= .07))
        elif say == 'rest' and k.get('until'): q = v[int((t + .15) * fps):int(k['until'] * fps)]; r['ok'] = bool(not len(q) or float(q.mean()) < 1.3 * mid)
        out.append(r)
    return out
SOUND = r'Heard:|An effect stands|Nobody weighed|The sound "|The music was ordered|The sound has moving air|The sound bursts out|The sound falls silent|True peak|-?[\d.]+ LUFS|Loudness range|The music stays|A listener|.* was ordered a sound'
def landed(J, hits, strong=.7):
    """Of the big changes of picture, those that no clear hit in the finished sound meets, and the share that is met, by size"""
    miss = [j for j in J if not any(s >= strong and meets(j, t) for t, s in hits)]; whole = sum(j['size'] for j in J); return miss, 1 - sum(j['size'] for j in miss) / whole if whole else None
def clearest(hits, dur, a_second=3.):
    """In a busy piece any moment has a sound near it, so being near one proves little. Only the strongest count, three a second at most, and any that is on the very frame"""
    return sorted(sorted(hits, key=lambda h: -h[1])[:max(8, int(dur * a_second))])
def standing(x, touches, dur):
    """Are the things on the screen heard in the music, without covering it? Returns notes"""
    from scipy import signal; from band import heard; sr = 48000; L = heard(np.stack([signal.sosfilt(signal.butter(3, 600, 'hp', fs=sr, output='sos'), x[:, c]) for c in (0, 1)], 1), .01); out = []
    S = [(t, float(L[int(t * 100):int(t * 100) + 5].max() - np.median(L[int(t * 100) - 10:int(t * 100) - 1]))) for t, w in touches if w > 1 and .15 < t < len(L) / 100 - .1]; lost = [t for t, s in S if s < 4]
    if not touches: out.append(('P1', 0, 'Nothing on the screen is heard: "touch" is ordered and no mark has a sound', 'Mark what lands, is pressed, caught or opened, call song.foley() in score.py, and run cli.mjs score again'))
    elif len(touches) > max(6, 1.4 * dur): out.append(('P2', 0, f'{len(touches)} touches in {dur:.0f} s: when everything makes a sound, nothing does', 'Keep those that carry the story and give the others "mute": true'))
    if len(S) > 3 and len(lost) > .34 * len(S): out.append(('P2', lost[0], f'{len(lost)} of {len(S)} touches are lost in the music, first at {lost[0]:.1f} s', 'Order the music with a tune that rests where things land, and raise a few with "weight": 3'))
    return out
def beats(d, raw, w, h):
    """The same test on a small sharp draw of the film, seconds instead of a render"""
    d = Path(d); info = json.loads(run('node', HERE / 'cli.mjs', 'marks', d / 'film.js')); P = np.fromfile(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32); diff = np.abs(np.diff(P, axis=0)).mean((1, 2, 3)); beat = 60 / info['bpm']; t, pw, off, share, half, luck = dance(diff, info['fps'], beat); (d / 'motion.json').write_text(json.dumps(motion(P, diff, info['fps'], beat)))
    song = d / 'music.js'; song = json.loads(song.read_text().split('export default ', 1)[1].rstrip().rstrip(';')) if song.exists() else None; sec = lambda x: next((s for s in reversed(info['shots']) if x >= s['from'] - 1e-6), info['shots'][0])['name']
    print('Too few clear movements to judge the rhythm. Make more of the film move on its beats.\n\n    peak s   beat  strength  to the nearest half beat' if share is None else f'{share:.0%} of the movement peaks on a beat or half beat. {luck:.0%} would by luck; aim for 70% or more. The review measures the finished file the same way and lands within a few points of this.\n\n    peak s   beat  strength  to the nearest half beat'); far = 0
    for a, b, c in zip(t, pw, off): bad = abs(c) > .05 and b >= 1.5; far += bad; print(f'{a:10.3f} {a / beat:6.2f} {b:9.1f}  {-c * 1000:+5.0f} ms {"  <- move it" if bad else ""}   {sec(a)}')
    for a, b in zip(song['sections'], song['sections'][1:]) if song else []:
        if lifts(a, b): print(f'lift into {b["name"]} at {b["from"]:.3f}: ' + ('the picture lifts with it' if lifted(diff, info['fps'], b['from'], t) else 'the picture does nothing. Put a big move there'))
    for t_, what, fix in together(diff, info['fps'], song) if song else []: print(f'{what}, at {t_:.2f} s. {fix}')
    for a, k, o in astray(info['marks'], beat): print(f'{k} at {a:.3f} is {o:+.0f} ms off the sixteenth. Its sound will be on the beat, so move the picture: lock().on() or cue().next()')
    return far
def lifted(diff, fps, t, peaks):
    """Does the picture lift at t: a peak there, or a move that sets off and carries on"""
    if len(peaks) and min(abs(peaks - t)) <= .1: return True
    a = lambda x, y: float(np.median(diff[max(0, int(x * fps)):max(1, int(y * fps))])); return a(t, t + .6) > 1.5 * a(t - 1., t - .4) + .1
def astray(marks, beat):
    """Contacts that miss the sixteenth grid by more than two frames"""
    g = beat / 4; return [(m['t'], m['kind'], (m['t'] - round(m['t'] / g) * g) * 1000) for m in marks if m['kind'] not in ('keys', 'travel', 'whoosh', 'rise', 'dive', 'fall') and not m.get('mute') and abs(m['t'] - round(m['t'] / g) * g) > .034]
def follows(diff, x, sr, fps):
    """Do sound and picture rise and fall together? Correlation of movement with loudness, both within 2.5 s windows"""
    from scipy.ndimage import gaussian_filter1d as G
    from scipy import signal
    y = signal.sosfilt(signal.butter(2, 150, 'hp', fs=sr, output='sos'), x.mean(1)); h = sr // fps; n = min(len(y) // h, len(diff)); e = G(20 * np.log10(np.sqrt((y[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-3), 3); a = G(np.sqrt(np.clip(diff[:n] / max(1e-6, np.percentile(diff, 97)), 0, 1)), 3); q = lambda v: v - G(v, 2.5 * fps)
    return max(float(np.corrcoef(np.roll(q(e), -k), q(a))[0, 1]) for k in range(0, 5))
def onsets(x, sr):
    """Broadband energy jumps at 1 ms resolution, from four bands so a quiet click over a bass note still counts"""
    from scipy import signal
    m = x.mean(1); hop = sr // 1000; found = []
    for lo, hi in ((30, 160), (160, 1200), (1200, 5000), (5000, 16000)):
        y = signal.sosfilt(signal.butter(2, (lo, hi), 'bp', fs=sr, output='sos'), m); n = len(y) // hop; e = np.sqrt((y[:n * hop].reshape(n, hop) ** 2).mean(1)); win = 14 if lo < 100 else 5
        k = np.ones(win) / win; post = np.convolve(e, k)[win - 1:][:n]; pre = np.concatenate([np.full(win, 1e-5), np.convolve(e, k)[win - 1:][:n]])[:n]; r = 20 * np.log10((post + 1e-4) / (pre + 1e-4)); r[post < .004] = 0
        pk, pr = signal.find_peaks(r, height=5.5, distance=35); found += [(p / 1000, float(v)) for p, v in zip(pk, pr['peak_heights'])]
    found.sort(); out = []
    for t, v in found:
        if out and t - out[-1][0] < .018: out[-1] = (out[-1][0], max(v, out[-1][1]))
        else: out.append((t, v))
    return out
def loud(mp4):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(mp4), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]
    g = lambda k: float(e.split(k)[1].split()[0]); return {'lufs': g('I:'), 'true_peak': g('Peak:'), 'lra': g('LRA:')}

SLOP = re.compile(r"\b(elevat|supercharg|unleash|streamlin|empower|unlock|transform|seamless|effortless|revolutioni|next[- ]gen|cutting[- ]edge|game[- ]chang|reimagin|redefin|intuitive|at scale|like never before|the future of|say goodbye|meet the)\w*|\bit'?s not (just|only)\b|\bnot just\b", re.I)
def words(reads, info, say):
    """Copy that says nothing, and furniture that only looks like information"""
    for r in reads:
        s = r['text'].replace('\n', ' ')
        if m := SLOP.search(s): say('P1', r['t'], f'"{s}" leans on "{m.group(0)}"', 'Say what the product does in plain nouns and verbs, from its own page')
        if re.search('[\U0001F300-\U0001FAFF\u2728\u26A1\u2B50\u2705]', s): say('P1', r['t'], f'"{s}" uses an emoji as an icon', 'Draw the thing, or drop it')
        if re.search(r'^\s*(//|\d\d\s*[—/–-])|\s//\s', s): say('P1', r['t'], f'"{s}" is a decorative label', 'Delete it. The headline already says where we are')
        if re.fullmatch(r'\W*(live|active|synced|verified|online|system ready|secure|beta|new)\W*', s, re.I): say('P2', r['t'], f'"{s}" is a status badge', 'Keep it only if its state changes on screen')
LOUD = {'anybody', 'robotoflex', 'unbounded', 'fraunces'}
def letters(probe, fps, H, say):
    """Copy should be read, not admired: loud faces, and lines that pump in height after they have landed"""
    seen = {}
    for f, items in enumerate(probe):
        for p in items:
            if p['kind'] == 'text' and p['read'] and p['read'] != 'stream': seen.setdefault(p['id'], []).append((f, p))
    faces = {p.get('font') for xs in seen.values() for _, p in xs} & LOUD
    for x in sorted(faces): say('P1', next(f for xs in seen.values() for f, p in xs if p.get('font') == x) / fps, f'Copy is set in {x}, a loud display face', 'Set it in googlesansflex at a regular width, unless the brand itself looks like this')
    for id, xs in seen.items():
        r = np.array([(p['box'][3] - p['box'][1]) / max(1, p['box'][2] - p['box'][0]) for _, p in xs if p['full'] and p['alpha'] > .8 and p['box'][3] - p['box'][1] > .018 * H]) # shape of the line: a camera move keeps it, squash does not
        if len(r) > 20: d = r / np.median(r); turns = int((np.abs(np.diff(np.sign(np.diff(np.where(np.abs(d - 1) > .05, d, 1))))) > 0).sum());
        if len(r) > 20 and turns >= 3 and np.ptp(d) > .12: say('P1', xs[0][0] / fps, f'"{xs[0][1]["str"]}" squashes and stretches', 'Let it arrive on one curve and stop')
def bare(P, fps):
    """Per frame, the share of the picture that holds something: pixels that stand out from the smooth ground around them"""
    from scipy.ndimage import uniform_filter
    out = np.empty(len(P))
    for i, f in enumerate(P): g = f.mean(2); out[i] = (np.abs(g - uniform_filter(g, 41, mode='nearest')) > 14).mean()
    return out
def crossed(mp4, probe, info, say):
    """Does something pass over words while they are being read? Each settled line is compared with how it looks most of the time it is up: a camera move is followed, a covered letter is not"""
    from scipy.ndimage import map_coordinates, gaussian_filter
    fps, W, H = info['fps'], info.get('w', 1920), info.get('h', 1080); w = 960 if W >= H else 540; h = round(w * H / W / 2) * 2; k = w / W; seen = {}
    for f, items in enumerate(probe):
        for p in items:
            b = p['box']; c = p.get('clip') or b
            if p['kind'] == 'text' and p['read'] and p['full'] and p['alpha'] > .95 and b[0] >= 0 and b[1] >= 0 and b[2] <= W and b[3] <= H and c[0] <= b[0] + 2 and c[1] <= b[1] + 2 and c[2] >= b[2] - 2 and c[3] >= b[3] - 2: seen.setdefault((p['id'], p['str']), {})[f] = b
    seen = {q: v for q, v in seen.items() if len(v) >= 24}; want = {}
    for q, v in seen.items():
        for f in v: want.setdefault(f, []).append(q)
    if not want: return
    looks = {q: [] for q in seen}; pr = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(mp4), '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE)
    for f in itertools.count():
        raw = pr.stdout.read(w * h)
        if len(raw) < w * h: break
        if f not in want or f % 2: continue
        im = np.frombuffer(raw, np.uint8).reshape(h, w).astype(np.float32)
        for q in want[f]: b = seen[q][f]; nx = int(np.clip((b[2] - b[0]) * k / 1.5, 12, 160)); y, x = np.mgrid[0:24, 0:nx]; looks[q].append((f, map_coordinates(im, [(b[1] + ((y + .5) / 24 * 1.5 - .25) * (b[3] - b[1])) * k - .5, (b[0] + (x + .5) / nx * (b[2] - b[0])) * k - .5], order=1, mode='nearest') if not looks[q] or nx == looks[q][0][1].shape[1] else None))
    for (id, s), xs in looks.items():
        n = max(12, round(np.median([(b[2] - b[0]) for b in seen[(id, s)].values()]) * k / 1.5)); xs = [(f, a) for f, a in xs if a is not None]
        if len(xs) < 12: continue
        A = np.stack([gaussian_filter(a, .8) for _, a in xs]); ref = np.median(A, 0); m, sd = ref.mean(), ref.std()
        if sd < 6: continue
        cols = max(1, ref.shape[1] // 12); bad = []; ink = np.percentile(np.abs(ref - np.median(ref)), 95) # a word that arrives or lights up changes itself. A thing in front of it also shows above and below the line
        for (f, _), a in zip(xs, A):
            d = np.abs(a - np.median(a) - ref + np.median(ref)) > .3 * ink; q = [[d[y, i * ref.shape[1] // cols:(i + 1) * ref.shape[1] // cols].mean() > .12 for i in range(cols)] for y in (slice(0, 4), slice(8, 16), slice(20, 24))]; near = lambda r, i: any(r[max(0, i - 2):i + 3]); bad.append(any(q[1][i] and near(q[0], i) and near(q[2], i) for i in range(cols)))
        for v, g in itertools.groupby(zip(bad, xs), key=lambda t: t[0]):
            g = list(g)
            if v and (3 if g[0][1][0] > xs[3][0] else 6) <= len(g) < .5 * len(xs): say('P2' if len(g) < 9 else 'P1', g[0][1][0] / fps, f'Something passes over "{s}" for {len(g) * 2 / fps:.2f} s while it is being read', 'Send it round the words, behind them, or let it wipe them on purpose'); break
def colour(P, info, say):
    """The purple aurora: a soft violet gradient over a large part of the frame"""
    X = P[::15] / 255; mx, mn = X.max(3), X.min(3); d = mx - mn + 1e-6; R, G, B = X[..., 0], X[..., 1], X[..., 2]; hue = np.where(mx == B, 4 + (R - G) / d, np.where(mx == R, ((G - B) / d) % 6, 2 + (B - R) / d)) * 60; vio = (hue > 238) & (hue < 292) & (d > .22)
    grad = np.zeros_like(vio); gx = np.abs(np.diff(X, axis=2)).max(3); grad[:, :, 1:] = (gx > .0015) & (gx < .03); f = (vio & grad).mean((1, 2))
    if (f > .3).mean() > .08: say('P1', float(np.argmax(f > .3)) * 15 / info['fps'], 'A violet gradient covers much of the frame', 'Use a flat, committed colour that belongs to the product')

def owned(d, info, say):
    """Is the mark in the film the client's own? A drawn stand-in for a real logo is the worst thing a launch film can carry"""
    mark = info.get('mark')
    if mark is False: return
    if not mark: return say('P1', 0, 'The film does not say whose mark it carries', "Fetch the real one with take, use it, and set mark: 'site/pictures/….svg' on the film. mark: false if there is no company behind it")
    known = {}
    for f, k in (('site.json', 'pictures'), ('found.json', None)):
        p = d / 'site' / f
        if p.exists(): j = json.loads(p.read_text()); known.update({'site/pictures/' + Path(q['file']).name: q.get('url') for q in (j[k] if k else j)}); known.update({'site/pictures/' + q['png']: q.get('url') for q in (j[k] if k else j) if q.get('png')})
    if not (d / mark).exists(): return say('P1', 0, f'The mark {mark} is not there', 'Fetch it with take')
    if not known.get(mark): return say('P1', 0, f'Nothing shows that {mark} came from the client', 'Fetch it with take or fetch, which note the address. Never draw a logo yourself')
    src = ''.join(f.read_text() for f in d.glob('*.js') if f.name not in ('music.js', 'times.js')); body = re.sub(r"mark:\s*(['\"])" + re.escape(mark) + r"\1", '', re.sub(r"images:\s*\{[^}]*\}", lambda m: m.group(0).replace('mark:', 'picture:'), src)); made = [f.stem for f in (d / 'solid').glob('*.json') if json.loads(f.read_text()).get('from') == mark or json.loads(f.read_text()).get('like') == mark]
    lines = max(re.findall(r'\sd="([^"]+)"', (d / mark).read_text(errors='ignore')), key=len, default='') if mark.endswith('.svg') else ''; flat = lambda s: re.sub(r'[\s,]+', '', s)
    if lines and flat(lines)[:80] in flat(body): return # its outline was copied into the film
    if not any(x in body for x in [Path(mark).stem, *[f'art/{n}' for n in made]]): say('P1', 0, f'The film names {mark} as its mark and never shows it', 'Draw it where the product is named')

def tune(d): f = Path(d) / 'music.js'; return json.loads(f.read_text().split('export default ', 1)[1].rstrip().rstrip(';')) if f.exists() else None
def held(P, info, song, say, out=None, home=''):
    """A film of matched pictures: every one is replaced whole, so what has to hold is what they share, the music under each cut, and the life inside them"""
    import cv2, world
    from distill import edge, life, watch, W as w, H as h
    fps, S = info['fps'], info['shots']; own = world.use(home); x = np.arange(14, w - 14, 5); cx, cy, r, *_ = world.geo(info['w'], info['h']); y = (cy - np.sign(r) * np.sqrt(np.maximum(0, r * r - (x / w * info['w'] - cx) ** 2))) / info['h'] * h; got = []
    if not world.FREE and max(abs(a - b) for a, b in zip(own or world.THEIRS, world.THEIRS)) < .075: say('P1', 0., 'The shared line is the shallow arch of the films this was learned from, so the film looks like a copy of them', "Choose what stays from this film's own subject, and write it in line.json: another line, or something else than a line. Then make the pictures on it")
    for s in [] if world.FREE else S:
        e = cv2.GaussianBlur(edge(cv2.resize(P[min(len(P) - 1, int((s['from'] + s['to']) / 2 * fps))].astype(np.uint8), (w, h), interpolation=cv2.INTER_CUBIC)), (0, 0), 2); v = [(float(np.minimum(e[np.clip(y + d, 0, h - 1).astype(int), x], .5).mean() * 2), d / h) for d in range(-int(.09 * h), int(.09 * h) + 1, 2)]; best = max(v, key=lambda q: q[0] - 1.5 * abs(q[1])); got.append(best)
        if best[0] < .34 or abs(best[1]) > .055: say('P1', s['from'], f'The picture "{s["name"]}" does not carry the shared line' + ('' if best[0] < .34 else f': its edge is {abs(best[1]):.0%} of the height too {"low" if best[1] > 0 else "high"}'), 'Lay it again with cli.mjs world and --through, or use another picture')
    grid = [*(song or {}).get('cuts', []), *[s['from'] for s in (song or {}).get('sections', [])]]
    for s in S[1:]:
        if song and min(abs(s['from'] - g) for g in grid) > 1.1 / fps: say('P1', s['from'], f'The cut into "{s["name"]}" is not one of the music\'s', 'Take the start of every picture from music.cuts')
    L = [s['to'] - s['from'] for s in S[:-1]]; lab = lambda s: cv2.cvtColor(cv2.resize(P[int((s['from'] + s['to']) / 2 * fps)] / 255, (16, 9), interpolation=cv2.INTER_AREA).astype(np.float32), cv2.COLOR_RGB2LAB).reshape(-1, 3)
    if len(L) > 3 and np.std(L) < .1 * np.mean(L): say('P2', S[0]['from'], f'Every picture stays the same {np.mean(L):.2f} s, like a slideshow', 'Give each the time it needs, and let the lengths follow a phrase of the music')
    for a, b in zip(S, S[1:]):
        d = float(np.linalg.norm(lab(a) - lab(b), axis=1).mean())
        if d < 13: say('P2', b['from'], f'"{a["name"]}" and "{b["name"]}" look alike, so the cut is not felt', 'Put a picture of another colour, light or material between them')
    Q = np.stack([cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA) for p in P[::max(1, round(fps / 25))]]).astype(np.uint8); fq = fps / max(1, round(fps / 25)); R = [[int(np.ceil(s['from'] * fq)), min(len(Q), int(s['to'] * fq)), False] for s in S]; alive = [life(Q, a, b, fq) for a, b, _ in R]; out and watch(Q, R, fq, out); dead = [s['name'] for s, v in zip(S[:-1], alive) if v < 9]
    if len(dead) > .34 * max(1, len(S) - 1): say('P1', S[0]['from'], f'{len(dead)} of {len(S) - 1} pictures are dead: nothing happens inside them ({", ".join(dead[:8])})', 'That is a slideshow. Use cli.mjs scene, or find --moving. A photograph pushed about does not count as movement')
    if alive[-1] < 9: say('P1', S[-1]['from'], 'The last picture is dead under the name', 'It stays for seconds: something in it has to go on until the last frame, best the thing that travelled through the film')
    if not info.get('thread'): say('P1', 0., 'The film does not say what its thread is', "Set thread: '…' in film.js: the one thing that carries on through every picture, in a sentence. If there is none, the film has no reason to be one film")
    return dict(thread=info.get('thread'), alive={s['name']: v for s, v in zip(S, alive)}, line=own, pictures_on_the_line=None if world.FREE else f'{sum(g[0] >= .34 and abs(g[1]) <= .055 for g in got)}/{len(got)}', picture_s=[round(q, 2) for q in L])
def copy(info, probe, say):
    """Type: readable, inside the frame, not colliding. Needs no render"""
    fps, W, H = info['fps'], info.get('w', 1920), info.get('h', 1080); shot = lambda t: next((s['name'] for s in reversed(info['shots']) if t >= s['from'] - 1e-6), '')
    tr = {}
    for f, items in enumerate(probe):
        for p in items:
            if p['kind'] == 'text' and p['read']: tr.setdefault(p['id'] + ('' if info.get('continuous') or info.get('form') == 'match' else '@' + shot(f / fps)), []).append((f, p))
    reads = []; copies = {}; many = {}
    for xs in tr.values(): q = (xs[0][1]['str'], shot(xs[0][0] / fps)); many[q] = many.get(q, 0) + 1
    for id, xs in tr.items():
        s = xs[0][1]['str']; ok = 0; run_ = 0; best = 0; prev = None; small = 1e9; edge = 0; settled = []
        for f, p in xs:
            b = p['box']; inside = b[0] >= -2 and b[1] >= -2 and b[2] <= W + 2 and b[3] <= H + 2; q = prev[1] if prev and prev[0] == f - 1 else b; tall = max(1, b[3] - b[1])
            # the eye follows a word that ripples in place: judge its centre and its overall growth, not one jumping letter
            v = max(abs((b[j] + b[j + 2]) - (q[j] + q[j + 2])) / 2 for j in (0, 1)); grow = max(abs((b[j + 2] - b[j]) - (q[j + 2] - q[j])) for j in (0, 1)); clear = p['full'] and p['alpha'] > .8 and inside and v < max(12, .05 * tall) and grow < max(20, .16 * tall)
            run_ = run_ + 1 if clear else 0; best = max(best, run_); prev = (f, b)
            if clear: settled.append((f, b))
        need = .22 + .11 * len(s.split()) if len(s.split()) < 4 else .35 + .17 * len(s.split()); mode = xs[0][1]['read']; best = (xs[-1][0] - xs[0][0]) if mode == 'stream' else best; need = min(.22, need) if mode == 'glance' else need; hs = sorted((b[3] - b[1] for _, b in settled), reverse=True); small = float(hs[min(len(hs) - 1, int(need * fps))]) if hs else 1e9; r = {'text': s, 'shot': shot(xs[0][0] / fps), 't': round(xs[0][0] / fps, 2), 'readable_s': round(best / fps, 2), 'needs_s': round(need, 2), 'height_px': None if small > 1e8 else round(small)}; reads.append(r)
        copies.setdefault((s, r['shot']), []).append(r)
        if best / fps < need - .04 and many[(s, r['shot'])] < 2: say('P1' if best / fps < need * .6 else 'P2', r['t'], f'"{s}" is readable for {best / fps:.2f} s, needs {need:.2f}', 'Land it earlier, slow the camera across it, or shorten the copy')
        if small < H * .024: say('P1', r['t'], f'"{s}" is {small:.0f} px tall', 'Set it at 2.6% of frame height or more')
        if settled:
            f, b = settled[len(settled) // 2]; m = min(b[0], b[1], W - b[2], H - b[3])
            if m < W * .022: say('P2', f / fps, f'"{s}" rests {m:.0f} px from the edge', 'Keep 2.5% clear, or bleed it on purpose by a full letter')
    for (s, sh), rs in copies.items(): # a wall of the same word is read once, wherever it is read best
        b = max(rs, key=lambda r: r['readable_s'] - r['needs_s'])
        if len(rs) > 1:
            reads = [r for r in reads if r not in rs or r is b]
            if b['readable_s'] < b['needs_s'] - .04: say('P1' if b['readable_s'] < b['needs_s'] * .6 else 'P2', b['t'], f'"{s}" is readable for {b["readable_s"]:.2f} s, needs {b["needs_s"]:.2f}', 'Land it earlier, slow the camera across it, or shorten the copy')
    # names that take each other's place: the eye has to find each new one first, so they need longer than a word that waits
    quick = sorted((r for r in reads if r['readable_s'] < .6 and len(r['text'].split()) < 4), key=lambda r: r['t']); run_ = []
    for r in quick + [None]:
        if r and run_ and .1 < r['t'] - run_[-1]['t'] < .6 and r['t'] > run_[-1]['t'] + run_[-1]['readable_s'] - .12: run_.append(r); continue
        if len(run_) >= 3 and (slow := [q for q in run_ if q['readable_s'] < .46]): say('P1' if len(slow) > 1 else 'P2', run_[0]['t'], f'{len(run_)} names replace each other, "{run_[0]["text"]}" to "{run_[-1]["text"]}", each readable for only {min(q["readable_s"] for q in slow):.2f} s', 'Give each at least 0.5 s, a beat apiece, or let them gather and stay so the last picture shows them all')
        run_ = [r] if r else []
    words(reads, info, say); letters(probe, fps, H, say)
    seen = set()
    for f in range(0, len(probe), 4):
        T = [p for p in probe[f] if p['kind'] == 'text' and p['read'] and p['full'] and p['alpha'] > .8]
        for a, b in itertools.combinations(T, 2):
            A, B = ([max(q['box'][0], q['clip'][0]), max(q['box'][1], q['clip'][1]), min(q['box'][2], q['clip'][2]), min(q['box'][3], q['clip'][3])] for q in (a, b)); ix = min(A[2], B[2]) - max(A[0], B[0]); iy = min(A[3], B[3]) - max(A[1], B[1]); key = (a['id'], b['id'])
            if a['id'] != b['id'] and ix > 6 and iy > .3 * min(A[3] - A[1], B[3] - B[1]): seen.add((key, f))
    for key in {k for k, _ in seen}:
        fs = [f for k, f in seen if k == key]
        if len(fs) > 4: say('P1', fs[0] / fps, f'"{key[0]}" and "{key[1]}" overlap for {len(fs) * 4 / fps:.2f} s', 'Separate their boxes')
    return reads
def met(d, raw, w, h, info, say):
    """Before the render: does each big change of picture have a hit in the music as it is?"""
    f = d / 'music.js'
    if not f.exists(): return
    song = json.loads(f.read_text().split('export default ', 1)[1].rstrip().rstrip(';')); hits = song.get('accents')
    if hits is None: return say('P2', 0, 'music.js does not say where the hits are: it is from an older engine', 'Run cli.mjs music again')
    P = np.fromfile(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32); D = np.abs(np.diff(P, axis=0)).mean((1, 2, 3))
    for j in joins(D, info['fps']):
        if any(meets(j, t) for t, _ in hits): continue
        near = [h for h, _ in sorted(hits, key=lambda h: abs(h[0] - j['t']))[:2] if abs(h - j['t']) < 1.2]
        say('P1', j['t'], 'A big change of picture falls where the music strikes nothing', (f'Move it to {" or ".join(f"{t:.2f}" for t in sorted(near))} s with cue(music).hit(), or' if near else 'There is no hit near it, so') + ' put a hit there in keys.json and have the music made again. Nothing is struck on top of it')
def draft(d, raw, w, h):
    """Everything that can be known before a render: the copy, its size and reading time, the mark, the contacts, and the picture's rhythm"""
    d = Path(d); film = d / 'film.js'; info = json.loads(run('node', HERE / 'cli.mjs', 'marks', film)); tmp = d / f'.probe-{os.getpid()}.json'
    try: run('node', HERE / 'cli.mjs', 'probe', film, '--out', tmp); probe = json.loads(tmp.read_text())
    finally: tmp.unlink(missing_ok=True)
    notes = []; say = lambda lv, t, what, fix: notes.append((lv, t, what, fix)); owned(d, info, say); copy(info, probe, say)
    match = info.get('form') == 'match'
    if not match: met(d, raw, w, h, info, say)
    if match: held(np.fromfile(raw, np.uint8).reshape(-1, h, w, 3), info, tune(d), say, home=d)
    for s in info['shots']:
        if not match and not any(s['from'] - .05 <= m['t'] < s['to'] for m in info['marks']): say('P1', s['from'], f'Nothing makes contact in "{s["name"]}"', 'Find what causes its movement and mark it, or cut the shot')
    print('\n'.join(f'{lv} {t:.2f} s. {what}. {fix}.' for lv, t, what, fix in sorted(notes)) or 'Copy, sizes, reading times and the mark are fine.'); print(); match or beats(d, raw, w, h); return notes
def lifts(a, b):
    """Does the music rise from one part into the next? What follows a dead stop is an arrival, not a lift"""
    rank = lambda e: {'end': 4, 'stop': -1}.get(e, e); return a['energy'] != 'stop' and rank(b['energy']) > rank(a['energy'])
def together(diff, fps, song):
    """Audio and video go hand in hand: where the music stops the picture holds its breath, and where the music is largest the picture is not at its calmest. Returns (when, what, fix)"""
    v = np.sqrt(np.clip(diff, 0, None)); mv = lambda a, z: float(v[max(0, int(a * fps)):max(1, int(z * fps))].mean()) if int(z * fps) > int(a * fps) and int(a * fps) < len(v) else 0.; S = [s for s in song['sections'] if s['from'] < len(v) / fps - .3]; out = []
    for s in S:
        if s['energy'] == 'stop' and s['from'] > 1 and s['to'] - s['from'] > .5:
            a, z = mv(s['from'] - 1, s['from']), mv(s['from'] + .25, s['to'] - .1)
            if z > .6 * a and z > .5: out.append((s['from'], 'The music stops dead here and the picture carries on', 'Bring the movement to rest on that instant, so the silence is seen as well as heard'))
    P = [(s['energy'], mv(s['from'] + .2, s['to'] - .2), s) for s in S if isinstance(s['energy'], int) and s['to'] - s['from'] > 1]
    if P and max(p[0] for p in P) - min(p[0] for p in P) >= 2:
        hi, lo = max(p[0] for p in P), min(p[0] for p in P); big, calm = max((p for p in P if p[0] == hi), key=lambda p: p[1]), min((p for p in P if p[0] == lo), key=lambda p: p[1])
        if big[1] < calm[1] * .9: out.append((big[2]['from'], f'The music is at its largest in "{big[2]["name"]}" and the picture is calmer than in "{calm[2]["name"]}", where the music is quietest', 'Give the largest scene to the largest music: more of the frame, more depth, more movement. Or make the music smaller there'))
    return out
STUCK = r'whoosh|riser|moving air|makes (you|one|people|the listener) jump|jump.?scare|bursts? out|stuck.?on|pasted|(sits?|lands?|stands?|laid|dropped) (right )?(on top|over)|on top of the (tune|playing|music|strings)|repeated effect|triggered|swamps|blots out|drowns' # the listener's number moves with the wording of the question. What it says about a sound that does not belong stays the same
def ears(h, say):
    """What a listener said about the finished sound, as notes"""
    if h is None: return
    sharp = lambda t: t.strip().rstrip('.').replace('\n', ' ')[:220]
    for w in h['wrong'][:4 if h['score'] < 7 else 2]: say('P1' if re.search(STUCK, w['what'], re.I) else 'P2', w['at'], f'Heard: {sharp(w["what"])}', sharp(h['first']) or 'Change the idea of the piece in sound.json, and compose again')
    if h.get('suits') is not None and h['suits'] < 6: say('P1', 0, f'A listener says the music does not suit this film ({h["suits"]:g} of 10): {sharp(h.get("why", ""))}', 'Go back to what the film shows and feels, and answer the composer\'s questions again. Another idea or other players, not other wording')
    if h['score'] < 6 and not h['wrong']: say('P2', 0, f'A listener gives the finished sound {h["score"]:g} of 10', sharp(h['first']) or 'Change the idea of the piece, not only its level')
def review(d, mp4=None):
    d = Path(d); mp4 = Path(mp4 or d / 'film.mp4'); out = d / 'review'; out.mkdir(exist_ok=True); film = d / 'film.js'
    info = json.loads(run('node', HERE / 'cli.mjs', 'marks', film)); run('node', HERE / 'cli.mjs', 'probe', film, '--out', out / 'probe.json'); probe = json.loads((out / 'probe.json').read_text()); (out / 'probe.json').unlink()

    if mp4 == d / 'film.mp4' and run('node', HERE / 'stamp.mjs', d.resolve()).strip() != b'fresh': print('warning: film.mp4 was not made from the current sources. Render again before trusting this.', file=sys.stderr)
    fps, notes = info['fps'], []; say = lambda lv, t, what, fix: notes.append({'who': 'sound' if re.match(SOUND, what) else 'picture', 'level': lv, 't': round(t, 2), 'what': what, 'fix': fix}); shot = lambda t: next((s['name'] for s in reversed(info['shots']) if t >= s['from'] - 1e-6), '')
    P = picture(mp4); diff = np.abs(np.diff(P, axis=0)).mean((1, 2, 3)); W, H = info.get('w', 1920), info.get('h', 1080)
    want = round(info['dur'] * fps)
    if abs(len(P) - want) > 1: say('P0', len(P) / fps, f'The file has {len(P)} frames, the film has {want}', 'The render is damaged or cut short. Render again')
    owned(d, info, say)
    match = info.get('form') == 'match' # pictures that replace each other on one shared line: judged by held(), not as one take
    # 1. dead time and blank frames
    still = diff < .12; hold = max((len(list(g)) for v, g in itertools.groupby(still[:int((info['dur'] - 1.2) * fps)]) if v), default=0); longest = 0; worst = 0; i = 0
    for v, g in itertools.groupby(still):
        n = len(list(g))
        if v and n / fps > .45:
            t = i / fps; end = t + n / fps > info['dur'] - 1.2
            if n > longest and not end: longest, worst = n, t
            if not end and not match: say('P1' if n / fps > .8 else 'P2', t, f'{n / fps:.2f} s with nothing moving in "{shot(t)}"', 'Give the hold a secondary reaction, or cut it on the next beat')
        i += n
    calm = [float(np.median(diff[max(0, i - 15):i])) < .16 for i in range(len(diff), 0, -15)]; tail = next((k for k, v in enumerate(calm) if not v), len(calm)) * 15 / fps # quarter seconds, by their median: one compressed frame is not a movement, and neither is a drift nobody can see
    if tail > 1.8 and not match: say('P2', info['dur'] - tail, f'The film stands still for its last {tail:.1f} s', 'Let the carrier or the camera finish its move slowly under the last chord, or end sooner')
    blank = P.reshape(len(P), -1, 3).std(1).max(1) < 2.0; i = 0
    for v, g in itertools.groupby(blank):
        n = len(list(g)); 
        if v and n >= 4: say('P1', i / fps, f'{n} empty frames in "{shot(i / fps)}"', 'Overlap the outgoing and incoming move')
        i += n
    if blank[0]: say('P1', 0, 'First frame is empty. It is the thumbnail', 'Start on the hero word or object')
    reads = copy(info, probe, say); colour(P, info, say); crossed(mp4, probe, info, say)
    full = bare(P, fps); words = np.array([any(p['kind'] == 'text' and p['alpha'] > .3 for p in q) for q in probe] + [False] * len(P))[:len(P)]; i = 0
    for v, g in itertools.groupby((full < .012) & ~words): # one small thing alone on an empty ground, with nothing to read: fine for a breath, a hole if it lasts
        n = len(list(g)); t = i / fps
        if v and n / fps > .45 and t > .5 and t + n / fps < info['dur'] - 1: say('P2', t, f'The frame is nearly empty for {n / fps:.1f} s in "{shot(t)}"', 'Let the next scene start arriving while the last one leaves, or bring the camera close to what is left')
        i += n
    # 3. sync: does each contact have a sound on it, and does the picture change there
    x, sr = sound(mp4); on = onsets(x, sr); ot = np.array([t for t, _ in on]) if on else np.array([1e9]); beat = 60 / info['bpm']; rows = []
    SOFT = {'whoosh', 'travel', 'rise', 'dive', 'fall', 'open', 'slide', 'tick', 'word', 'drag', 'keys', 'pluck'}
    order = json.loads((d / 'sound.json').read_text()) if (d / 'sound.json').exists() else {}; touchy = order.get('touch') not in (None, 'none'); ordered = ({'land', 'drop', 'click', 'grab', 'snap', 'pop'} if touchy else set()) | {k for q in order.get('sounds') or [] if q.get('seen') for k in q.get('for') or []}
    for m in info['marks']:
        if m['kind'] in SOFT or m.get('soft') or m.get('mute') or m['t'] >= info['dur']: continue
        t = m['t']; o = float(ot[np.argmin(abs(ot - t))] - t) * 1000; f = int(round(t * fps)); lo, hi = max(0, f - 6), min(len(diff), f + 7); base = np.median(diff[lo:hi]) + .05 if hi > lo else 1; near = diff[max(0, f - 2):f + 3]; seen = cells(P, f); seen < 5 and m['kind'] in ordered and say('P1', t, f'{m["kind"]} is heard and nothing happens on the screen', 'Take the mark out, or show what makes the sound'); rows.append({'t': round(t, 3), 'kind': m['kind'], 'sound_ms': round(o, 1), 'jump': round(float(near.max() / base), 2) if len(near) else 0, 'off_grid_ms': round((t / beat * 4 - round(t / beat * 4)) * beat / 4 * 1000)})
        if abs(o) > (24 if touchy else 34) and not m.get('mute') and m['kind'] in ordered and not match: say('P1', t, f'{m["kind"]} was ordered a sound and has no attack within two frames (nearest {o:+.0f} ms)', 'Place a transient exactly on this mark')
    # does the picture dance? Its strongest movements against the beat, and every lift in the music against the picture
    pt, pw, off, on_beat, half, chance = dance(diff, fps, beat)
    tight = (on_beat - chance) / (1 - chance) if on_beat is not None else None
    if tight is not None and tight < .4 and not match: far = [f'{t:.2f}' for t, o in sorted(zip(pt, off), key=lambda a: -abs(a[1]))[:6]]; say('P1', float(pt[int(np.argmax(abs(off) * pw))]), f'The picture does not move with the music: {on_beat:.0%} of its strongest movements peak on a beat or half beat, and {chance:.0%} would by luck. Furthest off: {", ".join(sorted(far))} s', 'Start each glide one tau before the beat with cue(music).on(), so its fastest frame falls on it')
    for t, k, o in [] if match else astray(info['marks'], beat): say('P1', t, f'{k} is {o:+.0f} ms off the beat grid', 'Put it on a sixteenth, with lock().on() or cue().next(), so the picture and its sound land together')
    fol = follows(diff, x, sr, fps)
    J = joins(diff, fps); mj = d / 'music.js'; J = sorted(([] if match else J) + [{'t': c, 'from': c, 'to': c, 'size': .5} for c in ((lambda m: (m.get('struck') if match else None) or m.get('cuts') or [])(json.loads(mj.read_text().split('export default ', 1)[1].rstrip().rstrip(';'))) if mj.exists() else []) if .2 < c < info['dur'] - .2 and (match or not any(abs(j['t'] - c) < .12 for j in J))], key=lambda j: j['t']); sys.path.insert(0, str(HERE / 'audio')); from take import accents, bass_in, load, turns; from band import heard as heard_; whole_ = load(str(mp4)); hits = accents(whole_); turns_ = turns(whole_); miss, met_ = landed(J, sorted(clearest(hits, info['dur']) + [(t, 1.5) for t in [q[0] for q in turns_] + bass_in(whole_)] + [h for h in hits if any(abs(h[0] - j['t']) < .02 for j in J)]));
    for j in sorted(miss, key=lambda j: -j['size'])[:5]:
        near = min(hits, key=lambda h: abs(h[0] - j['t']), default=(0, 0)); say('P1' if j['size'] >= .5 or met_ < .75 else 'P2', j['t'], f'The picture changes in "{shot(j["t"])}" and nothing is heard to land with it' + (f' (the nearest clear hit is at {near[0]:.2f} s)' if near[1] >= .7 else ''), 'Put the fastest frame of the change on a hit with cue(music).hit(). If the music has none there, write it into the score or order the music again: nothing is struck on top')
    keys = d / 'keys.json'; keys = keyed(json.loads(keys.read_text()), J, pt, hits, diff, fps, beat) if keys.exists() else []
    for k in keys:
        if not k['ok']: say('P1' if k['weight'] >= 2 else 'P2', k['t'], f'The keyframe "{k["what"]}" ' + ('should rest, and the picture keeps moving' if k['sound'] == 'rest' else f'is seen at {k["seen"] if k["seen"] is None else round(k["seen"], 2)} s and heard at {k["heard"] if k["heard"] is None else round(k["heard"], 2)} s'), 'Put its fastest frame, or its landing, on `heard` in keys.json' if k['sound'] != 'rest' else 'Let the hold be a hold')
    from take import gusts; air = gusts(load(str(mp4))); blown = sum(b - a for a, b in air); from take import leaps; sudden = leaps(load(str(mp4)))
    for t_, d_ in sudden[:3]: say('P1', t_, f'The sound bursts out here: {d_:.0f} dB louder in an instant, near its loudest. It makes people jump', 'Lead into it: the players stay audible before it and grow towards it. Run cli.mjs score again, and if it is still there, order the music again')
    from take import holes; mute = [] if match else [h for h in holes(load(str(mp4)), info['dur'] - 2.5, 16, .5)[0] + holes(load(str(mp4)), info['dur'] - 2.5, 28, .2)[0] if h[0] > .1]; mute = [h for i, h in enumerate(mute) if not any(abs(h[0] - q[0]) < .6 for q in mute[:i])] # measured: of the references, only films of the still kind ever fall silent before their end
    for a_, z_ in mute[:3]: say('P1', a_, f'The sound falls silent here for {z_ - a_:.1f} s, and what comes next makes people jump', 'Somebody always sounds: say in sound.json who holds or rings on through this part, and order the music again')
    if blown >= .5: say('P1', air[0][0], f'The sound has moving air in it for {blown:.1f} s, first at {air[0][0]:.1f} s: a wind or a whoosh', 'Find which sound it is and leave it out. The score and its own resonance carry the movement')
    for t_, s_ in ([] if match else unmoved(diff, fps, hits)[:3]): say('P2', t_, 'The music strikes hard here and the picture does not answer', 'Give this hit to something the eye follows: a change of scene, an arrival, a word')
    T_ = [] if match else [q for q in turns_ if .8 < q[0] < info['dur'] - 1.5]; edges = [s['from'] for s in info['shots']] + [j['t'] for j in J] + [k['t'] for k in keys if k['kind'] == 'cut']; off_ = [q for q in T_ if not any(-1.1 <= q[0] - e <= .3 for e in edges)] # who plays changes with the scene, or in the fill that leads into it
    if len(T_) > 2 and len(off_) > .5 * len(T_): say('P2', off_[0][0], f'The band changes in the middle of a scene: {len(off_)} of {len(T_)} entries and exits are not on a change of picture, first at {off_[0][0]:.1f} s', 'Give the form of the music the lengths of the scenes, so that players come in and go out as the picture changes')
    T0_ = (json.loads((d / 'mix.json').read_text()).get('touches') or []) if (d / 'mix.json').exists() else []
    if touchy: [say(*q) for q in standing(load(str(mp4)), T0_, info['dur'])]
    mix = json.loads((d / 'mix.json').read_text()) if (d / 'mix.json').exists() else None
    if mix and (mix['over'] or -1) > 0: say('P1', mix['at'], f'An effect stands {mix["over"]:.0f} dB over the music here (music {mix["music"]} LUFS, effects {mix["effects"]})', 'The music leads. Leave the balance to finish(under=6), and do not raise contacts')
    if not mix and (d / 'score.py').exists() and 'foley(' in (d / 'score.py').read_text(): say('P2', 0, 'Nobody weighed the effects against the music: this mix is from an older engine', 'Run cli.mjs sound, or score and build, again')
    heard = subprocess.run(['node', str(HERE / 'hear.mjs'), str(d)], capture_output=True, text=True, timeout=300); heard = json.loads(heard.stdout or 'null') if mp4 == d / 'film.mp4' and not heard.returncode else None; ears(heard, say)
    order = json.loads((d / 'sound.json').read_text()) if (d / 'sound.json').exists() else None
    if order and not order.get('composer'): say('P2', 0, 'The music was ordered without a composer: nobody wrote down its idea, where it starts small and where it stops', 'Fill in "composer" in sound.json, as skills/score describes, and compose again')
    for n_, why in reasons(order or {}): say('P2', 0, f'The sound "{n_}" is not played: {why}', 'Take it out of sound.json. If the picture does show what makes it, and it is not air, say so in "seen"')
    song = d / 'music.js'; song = json.loads(song.read_text().split('export default ', 1)[1].rstrip().rstrip(';')) if song.exists() else None
    if song:
        for a, b_ in zip(song['sections'], song['sections'][1:]):
            up = lifts(a, b_)
            if up and not match and b_['from'] < info['dur'] and not lifted(diff, fps, b_['from'], pt): say('P1', b_['from'], f'The music lifts into "{b_["name"]}" and the picture does nothing', 'Put the biggest join or reveal of the film exactly there')
        [say('P1' if 'stops dead' in q[1] else 'P2', *q) for q in together(diff, fps, song)]
        lv_ = heard_(load(str(mp4)), 1.)[50:int(song['sections'][-1]['from'] * 100)][::25]; sp = float(np.percentile(lv_, 95) - np.percentile(lv_, 10)) if len(lv_) > 8 else 0
        if sp > 10 and not match and not any(q['energy'] == 'stop' for q in song['sections']): say('P2', 0, f'The music is uneven: {sp:.0f} dB between its quiet and its loud. The references keep within 4 to 7', 'Let players come in and go out at the same level, and order the music again')
    else: say('P2', 0, 'No music.js: the film was not composed to its music', 'Write the song first with engine/audio/band.py, then place the film on its bars')
    # a film, or slides? A join is hard when the whole picture is replaced in one frame, with no movement running through it
    jumps = [i for i in range(4, len(diff) - 4) if diff[i] > 14 and diff[i] > 4 * (np.median(np.r_[diff[i - 4:i], diff[i + 1:i + 5]]) + .4)]; borders = info["shots"][1:]; hard = [q for q in borders if any(abs((i + 1) / fps - q['from']) < 2.5 / fps for i in jumps)]
    if info.get('continuous') and jumps: [say('P1', (i + 1) / fps, f'The take breaks: the whole picture is replaced in one frame in "{shot((i + 1) / fps)}"', 'Bring the next scene out of something already in the frame, and let one camera move run through the join') for i in jumps]
    elif not match and len(hard) >= 4 and len(hard) > .5 * len(borders): say('P1', hard[0]['from'], f'It plays like a slideshow: {len(hard)} of {len(borders)} joins replace the whole picture', 'Choose one object that survives every join, and grow each scene out of the last. See "One take" in skills/motion-director')
    # a whole-frame jump that is neither a cut nor a mark ghosts, because the shutter averages both sides of it
    known = sorted([m['t'] for m in info['marks']] + [s['from'] for s in info['shots']])
    for i in range(3, len(diff) - 3):
        t = (i + 1) / fps; around = np.median(np.r_[diff[i - 3:i], diff[i + 1:i + 4]])
        if diff[i] > 14 and diff[i] > 7 * (around + .4) and min(abs(t - x) for x in known) > 1.6 / fps: say('P2', t, f'The picture jumps in one frame in "{shot(t)}" with no mark on it', 'Add a mark so the renderer cuts clean there, or give the change some travel')
    for s in info['shots']:
        if not match and not any(s['from'] - .05 <= m['t'] < s['to'] for m in info['marks']): say('P1', s['from'], f'Nothing makes contact in "{s["name"]}"', 'Find what causes its movement and mark it, or cut the shot')
    cuts = [s['from'] for s in info['shots'][1:]]; cs = [float(ot[np.argmin(abs(ot - c))] - c) * 1000 for c in cuts]; L = loud(mp4)
    if L['true_peak'] > -.8: say('P1', 0, f'True peak {L["true_peak"]} dBTP', 'Lower the ceiling')
    if not -16.5 < L['lufs'] < -11.5: say('P2', 0, f'{L["lufs"]} LUFS', 'Aim for −14')
    stats = {'film': info['title'], 'frames': len(P), 'fps': fps, 'moving_share': round(float((~still).mean()), 3), 'longest_hold_s': round(hold / fps, 2), 'shots': len(info['shots']), 'movement_on_the_beat': on_beat and round(on_beat, 2), 'big_changes_that_land_on_a_hit': met_ is not None and round(met_, 2), 'keyframes_that_land': f'{sum(k["ok"] for k in keys)}/{len(keys)}' if keys else None, 'moving_air_s': round(blown, 1), 'sudden_leaps': len(sudden), 'silent_holes': len(mute), 'sound_follows_picture': round(fol, 2), 'touches': len(T0_) if touchy else None, 'band_changes_on_a_scene': f'{len(T_) - len(off_)}/{len(T_)}' if T_ else None, 'loudest_effect_against_music_db': mix and mix['over'], 'listener_gives_the_sound': heard and heard['score'], 'mean_shot_s': round(info['dur'] / len(info['shots']), 2), 'contacts': len(rows),
             'contacts_with_sound_within_1_frame': sum(abs(r['sound_ms']) <= 17 for r in rows), 'median_sound_offset_ms': round(float(np.median([abs(r['sound_ms']) for r in rows])), 1) if rows else None, 'cuts_with_sound_within_2_frames': f'{sum(abs(c) <= 34 for c in cs)}/{len(cs)}', **L}
    if match: [f.unlink() for f in out.glob('watch-*.jpg')]; stats.update(held(P, info, song, say, out, d))
    # 4. sheets for the eye
    def strip(ts, name, cols, w=1920):
        fs = [min(len(P) - 1, max(0, round(t * fps))) for t in ts]; cw = w // cols; ch = round(cw * H / W / 2) * 2; uniq = sorted(set(fs)); sel = '+'.join(f'eq(n\\,{f})' for f in uniq)
        raw = np.frombuffer(run('ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'select={sel},scale={cw}:{ch}:flags=area', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'), np.uint8).reshape(-1, ch, cw, 3); at = {f: i for i, f in enumerate(uniq)}
        rows_ = -(-len(fs) // cols); sheet = np.full((rows_ * (ch + 2), cols * cw, 3), 128, np.uint8)
        for i, f in enumerate(fs): y, x_ = i // cols * (ch + 2), i % cols * cw; sheet[y:y + ch, x_:x_ + cw - 2] = raw[at[f]][:, :-2]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{sheet.shape[1]}x{sheet.shape[0]}', '-i', '-', '-frames:v', '1', '-q:v', '2', str(out / name)], input=sheet.tobytes(), check=True)
    if cuts: strip([c + q / fps for c in cuts for q in (-9, -5, -2, -1, 0, 2, 5, 10)], 'cuts.jpg', 8)
    strip([(s['from'] + (s['to'] - s['from']) * q) for s in info['shots'] for q in (.3, .55, .8)], 'beats.jpg', 6)
    notes.sort(key=lambda n: (n['level'], n['t'])); (out / 'report.json').write_text(json.dumps({'stats': stats, 'notes': notes, 'reads': reads, 'keyframes': keys, 'contacts': rows}, indent=1, ensure_ascii=False))
    md = [f'# Review of {info["title"]}', '', *(f'- {k.replace("_", " ")}: **{v}**' for k, v in stats.items()), '', '## Notes', '', *([f'- **{n["level"]}** {n["t"]:.2f} s. {n["what"]}. {n["fix"]}.' for n in notes] or ['Nothing measured is wrong. Now look at the sheets.']), '', '## Copy', '', '| t | text | readable | needs |', '|---|---|---|---|', *(f'| {r["t"]} | {r["text"].replace(chr(10), " ").replace("|", "¦")} | {r["readable_s"]} s | {r["needs_s"]} s |' for r in reads)]
    (out / 'report.md').write_text('\n'.join(md) + '\n'); return stats, notes
if __name__ == '__main__':
    if sys.argv[1] == '--draft': sys.exit(any(n[0] in ('P0', 'P1') for n in draft(sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]))))
    if sys.argv[1] == '--beats': sys.argv[-1] == 'quiet' and setattr(sys, 'stdout', open('/dev/null' if sys.platform != 'win32' else 'nul', 'w')); beats(sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])); sys.exit()
    s, n = review(*sys.argv[1:3]); print((Path(sys.argv[1]) / 'review/report.md').read_text()); sys.exit(any(x['level'] == 'P0' for x in n))
