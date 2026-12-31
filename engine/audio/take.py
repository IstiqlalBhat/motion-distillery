"""Measures generated takes, and trims the chosen one so that its first downbeat is the first sample.

    take.py music f.wav plan.json | keep-music f.wav plan.json out.flac | sound f.wav loop | keep-sound f.wav out.flac loop | hear f.wav music.flac bpm out.wav
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy import ndimage, signal
SR = 48000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def save(x, f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-sample_fmt', 's32'] if str(f).endswith('.flac') else ['-c:a', 'pcm_s24le']), f], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
def novelty(x, hop=240):
    m = x.mean(1); out = []
    for lo, hi in ((30, 150), (150, 2000), (2000, 12000)): y = signal.sosfilt(signal.butter(3, (lo, hi), 'bp', fs=SR, output='sos'), m); n = len(y) // hop; e = np.log1p(300 * np.sqrt((y[:n * hop].reshape(n, hop) ** 2).mean(1))); d = np.maximum(0, np.diff(e, prepend=e[0])); out.append(d / (d.std() + 1e-9))
    return out, SR / hop
def grid(x, want, slack=.05):
    """Tempo near the one asked for, and where beat one is"""
    bands, r = novelty(x); nov = sum(bands); nov = np.convolve(nov, [.5, 1, .5], 'same'); nov -= nov.mean(); best = (-9, want, 0.)
    for bpm in np.arange(want * (1 - slack), want * (1 + slack), .04):
        p = 60 / bpm * r; k = np.arange(int((len(nov) - p) / p)); ph = np.arange(0, p, .5); v = np.interp((k[:, None] * p + ph).ravel(), np.arange(len(nov)), nov).reshape(len(k), -1).mean(0); i = int(v.argmax())
        if v[i] > best[0]: best = (float(v[i]), float(bpm), float(ph[i] / r))
    score, bpm, ph = best; return bpm, ph, score / (nov.std() + 1e-9)
TH = 7. # a jump this large within .06 s, in dB, is a hit
def accents(x, over=2.2):
    """Every hit the ear picks out: [(seconds, strength)]. 1 is a strong hit of this piece. A beat that is only counted is not one"""
    from scipy.ndimage import gaussian_filter1d, median_filter
    nov, r = novelty(x); n = gaussian_filter1d(sum(nov), 1.2); around = median_filter(n, int(r)); pk, _ = signal.find_peaks(n, distance=int(.09 * r))
    if not len(pk): return []
    ref = np.median(np.sort(n[pk])[::-1][:max(8, len(x) // SR)]) + 1e-9; m = signal.sosfilt(signal.butter(1, 90, 'hp', fs=SR, output='sos'), x.mean(1)); h = 480; k = len(m) // h; e = 10 * np.log10(np.convolve((m[:k * h].reshape(k, h) ** 2).mean(1), np.ones(3) / 3, 'same') + 1e-9); top = np.percentile(e, 95)
    def rise(i): j = int(i / r * SR / h); return e[j:j + 7].max(initial=-90) - max(e[max(0, j - 15):max(1, j - 3)].mean(), top - 24) # a busy figure hides a hit from the first measure, but not a jump in loudness
    up = {i: rise(i) for i in pk if n[i] > .4 * ref}; found = [(float(i / r), float(max(n[i] / ref, .7 + .05 * (up[i] - TH) if up[i] > TH and n[i] > 1.4 * around[i] else 0))) for i in up if n[i] > over * around[i] or (up[i] > TH and n[i] > 1.4 * around[i])]
    d = np.array([e[k:k + 6].max(initial=-90) - max(e[max(0, k - 15):max(1, k - 3)].mean(), top - 24) for k in range(len(e))]); fast = np.gradient(gaussian_filter1d(e, 1.)) # and a jump in loudness is a hit by itself, where it climbs fastest, whatever the busy players around it do
    climb = lambda k: e[k:k + 5].max(initial=-90) - e[max(0, k - 4):k + 1].min(initial=0)
    for k in signal.find_peaks(fast, distance=12)[0]:
        c, t = climb(k), float(k / 100); much = float(d[max(0, k - 2):k + 3].max()); late = [q for q in found if q[1] >= .7 and .045 < q[0] - t < .1 and climb(int(round(q[0] * 100))) < .7 * c] # what still blooms after the attack is not the attack
        if c > .6 * TH and (much > TH or late) and not any(abs(q[0] - t) < .05 for q in found if q[1] >= .7) and all(q in late for q in found if q[1] >= .7 and abs(q[0] - t) < .1): found = [q for q in found if abs(q[0] - t) >= .1] + [(t, max([.7 + .05 * (much - TH) if much > TH else 0] + [q[1] for q in late]))]
    return sorted(found)
SMOOTH = .41
def gusts(x):
    """Moving air in a finished sound: [(from, to)]. Averaged over a third of a second, a note stays a set of lines and an attack is gone, but noise becomes flat. Where it stays flat and is loud enough to hear, that is wind, whatever it is called"""
    from scipy.ndimage import uniform_filter1d as mean, minimum_filter1d as low, maximum_filter1d as high, percentile_filter
    f, t, S = signal.stft(x.mean(1), SR, nperseg=4096, noverlap=3072); P = np.abs(S) ** 2; dt = t[1] - t[0]; A = mean(P, max(1, int(.35 / dt)), axis=1); tot = 10 * np.log10(mean(P[f > 60].sum(0), max(1, int(.4 / dt))) + 1e-14); ref = np.percentile(tot, 80); flat, lev, even_ = [], [], []; f2, t2, S2 = signal.stft(x.mean(1), SR, nperseg=512, noverlap=32); P2 = np.abs(S2) ** 2; k2 = max(3, int(.35 / (t2[1] - t2[0])))
    for lo, hi in ((500, 800), (800, 1200), (1200, 1800), (1800, 2600), (2600, 3800), (3800, 5500), (5500, 8000)): b = A[(f >= lo) & (f < hi)] + 1e-16; flat.append(np.exp(np.log(b).mean(0)) / b.mean(0)); lev.append(10 * np.log10(b.sum(0))); e2 = mean(P2[(f2 >= lo - 47) & (f2 < hi + 47)].sum(0), 2) + 1e-16; even_.append(np.interp(t, t2, percentile_filter(e2, 20, k2) / mean(e2, k2))) # a shaker and a brush are noise too, but they come in strokes. Wind has none
    flat, on = np.array(flat), (np.array(lev) > ref - 34) & (np.array(even_) > SMOOTH); keep = lambda c, sec: high(low(c.astype(int), int(sec / dt) | 1), int(sec / dt) | 1); c = keep(((flat > .7) & on).sum(0) >= 2, .5) | keep(((flat > .75) & on).any(0), .3)
    e = np.flatnonzero(np.diff(np.r_[0, c, 0])); return [(round(float(t[a]), 2), round(float(t[min(b, len(t) - 1)]), 2)) for a, b in zip(e[::2], e[1::2])]
def leaps(x, least=12., near=10.):
    """Where the sound bursts out and makes you jump: [(seconds, dB)]. It rises by this much, within a third of a second, over what was heard in the last second, and arrives near the loudest it ever is. A quiet entry after silence is not one"""
    from band import heard
    L = heard(x, .1); n = len(L); top = np.percentile(L, 95); P = np.r_[0, np.cumsum(10 ** (L / 10))]; mean = lambda a, z: 10 * np.log10((P[z] - P[a]) / np.maximum(1, z - a) + 1e-12); j = np.arange(50, max(50, n - 30))
    if not len(j): return []
    after = mean(j + 3, j + 30); d = np.where(after > top - near, after - np.maximum(mean(np.maximum(0, j - 100), j - 5), top - 40), 0); out = []
    for i in np.argsort(-d):
        if d[i] < least: break
        if all(abs(j[i] / 100 - t) > 1 for t, _ in out): out.append((float(j[i] / 100), round(float(d[i]), 1)))
    return sorted(out)
def lead_in(x, most=9.):
    """What a mixer's hand does on the fader: the seconds before a big moment are brought up towards it, and its first instant is held a little, so it is large without making anyone jump. Only level, nothing is added. The hits stay where they are"""
    from band import heard
    from scipy.ndimage import gaussian_filter1d
    x = np.asarray(x, float); g = np.zeros(len(x) // 480 + 2); t = np.arange(len(g)) / 100; y = x
    for _ in range(24):
        found = leaps(y, most + .5, 14.)
        if not found: break
        L = heard(y, .1); top = np.percentile(L, 95)
        for at, d in found:
            need = d - most; q = L[max(0, int(at * 100) - 60):max(1, int(at * 100) - 5)]; up = 0. if q.mean() < top - 36 else .6 # there is nothing in a silence to bring up
            before = np.clip((t - at + 2.2) / 2.2, 0, 1) ** 1.3 * (t < at); after = np.where(t >= at, np.clip(1 - (t - at) / 2.4, 0, 1) ** 1.2, 0); g = g + need * (up * before - (1 - up) * after)
        y = x * 10 ** (np.interp(np.arange(len(x)), np.arange(len(g)) * 480, g) / 20)[:, None]
    return y
def level(x, a, z): q = x[int(max(0, a) * SR):int(z * SR)]; return float(20 * np.log10(np.sqrt((q ** 2).mean()) + 1e-6)) if len(q) else -99.
RANK = lambda e: {'stop': -1, 'end': 4}.get(e, e)
def bands(x):
    """Low, middle and high, every .1 s, in dB"""
    m = x.mean(1); h = SR // 10; n = len(m) // h; return np.array([10 * np.log10((signal.sosfilt(signal.butter(3, q, 'bp', fs=SR, output='sos'), m)[:n * h].reshape(n, h) ** 2).mean(1) + 1e-7) for q in ((40, 150), (150, 2000), (5000, 14000))])
def turned(x, t, B=None, w=8):
    """How much the band changes at t: the largest step of its low, middle or high end, in dB, from the second before to the second after. Somebody came in or went out, whatever the level does"""
    B = bands(x) if B is None else B; i = int(round(t * 10)); mean = lambda q: 10 * np.log10((10 ** (q / 10)).mean(1) + 1e-9)
    return float(abs(mean(B[:, max(0, i - w):max(1, i)]) - mean(B[:, i:i + w])).max()) if 2 < i < B.shape[1] - 2 else 0.
def turns(x, least=10.):
    """Where the arrangement changes: [(seconds, dB)]"""
    B = np.maximum(bands(x), np.percentile(bands(x), 95) - 45); v = np.array([turned(x, i / 10, B) for i in range(B.shape[1])]); pk, _ = signal.find_peaks(v, height=least, distance=10); return [(i / 10, round(float(v[i]), 1)) for i in pk]
def bass_in(x):
    """Where kick and bass come back after being away: the strongest arrival there is in this music, even under a fill. Seconds"""
    m = signal.sosfilt(signal.butter(3, (38, 130), 'bp', fs=SR, output='sos'), x.mean(1)); h = SR // 100; n = len(m) // h; L = 10 * np.log10((m[:n * h].reshape(n, h) ** 2).mean(1) + 1e-9); full = np.percentile(L, 80); out = []
    for i in range(60, n - 5):
        if L[i:i + 5].max() > full - 5 and L[i - 60:i - 1].max() < full - 14 and (not out or i / 100 - out[-1] > .5): out.append(i / 100)
    then = lambda q: next(([k / 100] for k in range(int(q * 100) + 12, min(n - 5, int(q * 100) + 40)) if L[k:k + 4].max() > full - 5 and L[k:k + 4].max() - L[k - 4:k].min() > 5), []); return sorted(out + [t for q in out for t in then(q)]) # the drum that picks up, and the beat it leads to
def tonal(x):
    """What is held in it, without what is struck: across time a tone is smooth, and a drum is not"""
    out = []
    for c in x.T:
        Z = signal.stft(c, SR, nperseg=4096, noverlap=3072)[2]; A = abs(Z); h, p = ndimage.median_filter(A, size=(1, 17)), ndimage.median_filter(A, size=(17, 1)); y = signal.istft(Z * h ** 2 / (h ** 2 + p ** 2 + 1e-12), SR, nperseg=4096, noverlap=3072)[1]; out.append(np.pad(y, (0, max(0, len(c) - len(y))))[:len(c)])
    return np.stack(out, 1)
def holes(x, z, deep=16., least=.2):
    """Where the piece falls nearly silent before z seconds, although somebody should always be sounding: [(from, to)]"""
    n = int(.05 * SR); m = min(len(x), int(z * SR)) // n
    if m < 20: return [], -99.
    e = 10 * np.log10((x[:m * n] ** 2).mean(1).reshape(m, n).mean(1) + 1e-10); ref = float(np.percentile(e, 60)); low = np.r_[False, e < ref - deep, False]; i = np.flatnonzero(np.diff(low.astype(int))).reshape(-1, 2); return [(a * .05, b * .05) for a, b in i if (b - a) * .05 >= least - 1e-6], ref
def ride(x, plan, again=2):
    """A hand on the fader, as in any mix: what the players left too quiet for two seconds or more is brought up, and what is too loud down, so that the piece stays at one level. The single notes keep their own loud and soft, and a part where fewer play stays a little under the full ones"""
    S = plan['sections']; h = SR // 20; n = len(x) // h; e = (band(x, 60, 9000)[:n * h] ** 2).mean(1).reshape(n, h).mean(1); t = (np.arange(n) + .5) / 20; L = 10 * np.log10(ndimage.uniform_filter1d(e, 7, mode='nearest') + 1e-9)
    def slow(a): return 10 * np.log10(ndimage.uniform_filter1d(a, 25, mode='nearest') + 1e-9) # a second and a quarter: thin playing with air between its notes is quiet, however clear each note is
    part = lambda q: next((s for s in S if s['start'] <= q < s['end']), S[-1]); under = np.array([{'stop': 9, 'end': 3, 0: 5, 1: 3, 2: 1, 3: 0}[part(q)['energy']] for q in t], float); full = [v for v, u in zip(L, under) if u < 9 and v > L.max() - 45]; g = np.zeros(n)
    if len(full) < 20: return x
    ref = float(np.percentile(slow(e)[(under < 9) & (L > L.max() - 45)], 60))
    for s in S: # inside its own part only: a quiet part is not judged by the loud one beside it
        i = np.flatnonzero((t >= s['start']) & (t < s['end']))
        if len(i): top = np.maximum(slow(e[i]), ndimage.percentile_filter(L[i], 80, size=max(3, min(len(i), 24)), mode='nearest') - 10); g[i] = ref - under[i] - top if s['energy'] != 'end' else ref - 3 - np.percentile(L[i][:20], 80)
    g = np.clip(np.where(abs(g) < 2, 0, g - 2 * np.sign(g)), -9, 18); u = np.arange(len(x)) / SR; G = np.zeros(len(x))
    for k, s in enumerate(S): # the hand moves slowly inside a part and at once between two, just before the downbeat: a rise that begins earlier sounds like a tone played backwards
        i = np.flatnonzero((t >= s['start']) & (t < s['end'])); a, z = (0 if not k else int((s['start'] - .015) * SR)), (len(x) if k == len(S) - 1 else int((s['end'] - .015) * SR))
        if len(i): G[a:z] = np.interp(u[a:z] + .06, t[i], ndimage.gaussian_filter1d(g[i], 1.5, mode='nearest'))
    G = ndimage.uniform_filter1d(G, int(.008 * SR), mode='nearest'); y = x * 10 ** (G / 20)[:, None]; return ride(y, plan, again - 1) if again else y
def deep(x, most=.8):
    """What lies under 60 Hz is felt on a large system and only eats the level everywhere else. When it carries more than the rest of the piece together, it is brought back under it"""
    low = signal.sosfiltfilt(signal.butter(2, 60, 'lp', fs=SR, output='sos'), x, axis=0); r = float(np.sqrt((low ** 2).mean()) / (np.sqrt(((x - low) ** 2).mean()) + 1e-9)); return x - low * (1 - most / r) if r > most else x
def lean(x, plan):
    """Where the picture lands and the band plays on without an accent, it leans into that instant: it draws back for a tenth of a second and comes down on the beat. Nothing is added, it is what they play there. Where nobody plays, nothing can lean"""
    b = 60 / plan['bpm']; S = plan['sections']; want = {float(k['beat']) * b for k in plan.get('keys') or [] if k.get('sound', 'hit') == 'hit' and int(k.get('weight', 1)) > 1} | {s['start'] for a, s in zip(S, S[1:]) if RANK(s['energy']) > RANK(a['energy'])}; have = [t for t, v in accents(x) if v >= .7]; g = np.zeros(len(x)); ref = float(np.median([level(x, t, t + .5) for t in np.arange(0, max(.5, len(x) / SR - 1), .5)])); last = -1.
    for T in sorted(want):
        if not .3 < T < len(x) / SR - .5 or T - last < .2 or any(abs(t - T) < .05 for t in have) or level(x, T, T + .15) < ref - 14: continue
        last = T; u = np.arange(int(.14 * SR)) / SR; i = int((T - .008) * SR); g[i - len(u):i] = -9 * np.sin(np.pi / 2 * np.clip(u / .05, 0, 1)) ** 2; v = np.arange(min(len(x) - i, int(.6 * SR))) / SR; g[i:i + len(v)] = np.where(v < .004, -9 + 14 * v / .004, 5 * np.exp(-v / .14))
    return x * 10 ** (g / 20)[:, None]
def ring(x, z):
    """Nothing falls into a hole: the notes that sounded last ring on through it, in a room, softly and falling. The piece's own notes, so that the next entry does not make people jump"""
    H, ref = holes(x, z); x = x.copy()
    if not H: return x
    g = np.random.default_rng(5); m = int(4 * SR); ir = g.normal(size=(m, 2)) * (np.exp(-6.9 * np.arange(m) / (3.2 * SR)) * np.minimum(1, np.arange(m) / (.03 * SR)))[:, None]
    for a, b in H:
        i, j = int(a * SR), int(b * SR); s = x[max(0, i - int(1.6 * SR)):i]
        if len(s) < .2 * SR or b - a > 3: continue
        s = np.concatenate([s, np.zeros((8192, 2))]); s = band(tonal(s), 150, 2600)[:-8192]; w = np.stack([signal.fftconvolve(s[:, c], ir[:, c]) for c in (0, 1)], 1); i -= int(.12 * SR); q = w[len(s) - int(.12 * SR):][:j - i]
        if len(q) < SR // 10 or not abs(q).max() > 1e-7: continue
        u = np.arange(len(q)) / SR; e = np.sqrt(ndimage.uniform_filter1d((q ** 2).mean(1), int(.3 * SR)) + 1e-14); q = q / e[:, None] * (10 ** ((ref - 6.5 - u) / 20) * np.minimum(1, u / .12) * np.minimum(1, (u[-1] - u) / .03))[:, None]; x[i:i + len(q)] += q # it falls slowly, by a decibel a second
    return x
def place(x, plan):
    """The bar line that puts the piece's own lifts on the lifts asked for"""
    bpm, ph, sure = grid(x, plan['bpm']); b = 60 / bpm; f = plan['bpm'] / bpm; low = novelty(x)[0][0]; S = plan['sections']; best = None
    if ph > b - .06: ph = 0.
    pairs = [(i, a, s) for i, (a, s) in enumerate(zip(S, S[1:])) if s['energy'] != a['energy'] and s['energy'] != 'end' and 'stop' not in (a['energy'], s['energy'])]; lifts = [(s['start'] / f, 1 if RANK(s['energy']) > RANK(a['energy']) else -1) for _, a, s in pairs]; last = max(1, min(9, int((len(x) / SR - plan['seconds'] / f - ph) / b) + 1))
    if level(x, 0, .3) > np.median([level(x, t, t + .5) for t in np.arange(0, max(.5, len(x) / SR - .5), .5)]) - 20: last = 1 # it is heard from the first instant, so that is where it begins, however thin the opening is
    for k in range(last):
        o = ph + k * b; steps = [sg * (level(x, o + t, o + t + 2 * b) - level(x, o + t - 2 * b, o + t)) for t, sg in lifts]; hits = [low[min(len(low) - 1, int((o + q * 4 * b) * SR / 240))] for q in range(int(plan['seconds'] / f / b / 4))]; v = sum(np.clip(s, -3, 6) for s in steps) + .5 * float(np.mean(hits or [0])) - .8 * k * (k > 0)
        if best is None or v > best[0]: best = (v, o, steps)
    o = best[1]; whole = [sg * (level(x, o + s['start'] / f, o + s['end'] / f) - level(x, o + a['start'] / f, o + a['end'] / f)) for (_, a, s), (_, sg) in zip(pairs, lifts)] # a long swell is a lift too, though its first two beats are no louder
    return bpm, o, sure, [round(max(s, w - 1.5), 1) for s, w in zip(best[2], whole)], [t for t, _ in lifts]
def music(f, plan):
    x = load(f); bpm, o, sure, steps, at = place(x, plan); wrong, ask, score = [], [], 10.; f_ = plan['bpm'] / bpm; last_ = next((s['start'] for s in plan['sections'] if s['energy'] == 'end'), plan['seconds']) / f_ + o; H, _ = holes(x, last_); H = [(a, b) for a, b in H if b > o + .1 and b - a > .3]; F, _ = laid(x, plan, bpm, o, sure) # hits and level are judged as the film will play them
    room = len(x) / SR - o - plan['seconds'] * plan['bpm'] / bpm; want = plan['bpm']
    if sure < .5: wrong.append('No steady beat could be found'); ask.append('Keep a clear, steady pulse all the way through.'); score -= 3
    if abs(bpm / want - 1) > .03: wrong.append(f'It runs at {bpm:.1f} bpm, not {want:.0f}'); ask.append(f'The tempo must be exactly {want:.0f} bpm.'); score -= 4
    if o > .6 + 4 * 60 / bpm: wrong.append(f'The music starts {o:.1f} s late'); ask.append('Start the music at the very first instant.'); score -= 1.5
    if room < -.3: wrong.append('It is too short'); score -= 3
    dead = [(a, b) for a, b in H if b - a > 3]; T_ = ', '.join(f'{(a - o) * f_:.1f} s' for a, b in H)
    if H: wrong.append(f'It falls silent at {T_}'); ask.append(f'Somebody is always sounding. At {T_} the last notes ring on, clearly heard, until the next entry.'); score -= min(2.5, .7 * len(H))
    if dead: wrong.append(f'It has died at {(dead[0][0] - o) * f_:.1f} s and does not come back in time'); score -= 5
    flat = [t for t, s in zip(at, steps) if s < 1.5 and turned(x, o + t / (want / bpm)) < 4.5]
    if flat: wrong.append('Nothing changes at ' + ', '.join(f'{t:.1f} s' for t in flat)); ask.append('At each given time somebody clearly enters or leaves, on the beat.'); score -= min(5, 1.8 * len(flat))
    hits = [t for t, s in accents(F) if s >= .7]; mute = [s['start'] for a, s in zip(plan['sections'], plan['sections'][1:]) if RANK(s['energy']) > RANK(a['energy']) and a['energy'] != 'stop' and not any(abs(h - s['start']) < .05 for h in hits)]
    if mute: wrong.append('Nothing strikes at ' + ', '.join(f'{t:.1f} s' for t in mute)); ask.append('Everybody strikes together, clearly, on the very first instant of each new part.'); score -= min(2.5, .8 * len(mute))
    lost = [k for k in plan.get('keys') or [] if k.get('sound', 'hit') == 'hit' and int(k.get('weight', 1)) > 1 and .3 < k['beat'] * 60 / want < plan['seconds'] - 1 and not any(abs(h - k['beat'] * 60 / want) < .15 for h in hits) and round(k['beat'] * 60 / want, 1) not in [round(t, 1) for t in mute]]
    if lost: t = ', '.join(f"{k['beat'] * 60 / want:.1f} s" for k in lost); wrong.append(f'The picture needs a hit at {t}, and nothing strikes there'); ask.append(f'Everybody lands together, clearly, at {t}.'); score -= min(1.5, .4 * len(lost))
    f_ = want / bpm; S = plan['sections']; q = np.arange(0, max(.5, plan['seconds'] / f_ - 1), .25); L = np.array([level(x, o + t, o + t + 1) for t in q]); loud = float(q[int(L.argmax())] * f_ + .5); lv = [level(x, o + s['start'] / f_, o + s['end'] / f_) for s in S if s['energy'] not in ('stop', 'end')]; rng = max(lv) - min(lv) if len(lv) > 1 else 0.
    parts = [t for s in S if s['energy'] not in ('stop', 'end') for t in np.arange(s['start'] / f_ + .2, s['end'] / f_ - 1.2, .5)]; P_ = [level(x, o + t, o + t + 1) for t in parts]; done = [level(F, t * f_, t * f_ + 1) for t in parts]; spread = float(np.percentile(P_, 95) - np.percentile(P_, 10)) if len(P_) > 3 else 0.
    if spread > 9: wrong.append(f'It is uneven: {spread:.0f} dB between its quiet and its loud, and the references keep within 4 to 7'); ask.append('One even level from start to end. Change who plays, not how loud: when somebody goes out, the others carry on at almost the same level.'); score -= 1 + (np.percentile(done, 95) - np.percentile(done, 10) > 9) + (spread > 14)
    if len(P_) > 3 and P_[0] < np.median(P_) - 12: wrong.append('It starts nearly empty'); ask.append('Start at its own level in the first bar.'); score -= 1
    if level(x, 0, len(x) / SR) < -34: wrong.append('It is almost silent'); score -= 5
    if (abs(x) > .999).mean() > 1e-4: wrong.append('It clips'); score -= 2
    jump = leaps(F, 14.)
    if jump: t = ', '.join(f'{q:.1f} s' for q, _ in jump); wrong.append(f'It bursts out of near silence at {t}, {max(d for _, d in jump):.0f} dB in an instant: it makes people jump'); ask.append(f'Never a sudden burst: before {t} the players stay audible and grow towards it over the last two bars, so that the large moment is led into.'); score -= min(3, 1.5 * len(jump))
    blown = sum(b - a for a, b in gusts(x))
    if blown >= .5: wrong.append(f'There is a whoosh or moving air in it for {blown:.1f} s'); ask.append('Only instruments playing notes. No whoosh, no riser, no swept noise, no reversed or rolled cymbal, no wind.'); score -= 4
    return dict(bpm=round(bpm, 2), starts=round(o, 3), sure=round(sure, 2), lifts=steps, range=round(rng, 1), loudest=round(loud, 2), score=max(0., score), wrong=wrong, ask=' '.join(ask))
def laid(x, plan, bpm, o, sure):
    """The take as the film plays it: cut to its first beat, at the film's own tempo, its hits on the keyframes, at one level, and never silent. Returns the music and the beats it meets"""
    r = plan['bpm'] / bpm if sure >= .5 else 1.; r = r if .0005 < abs(r - 1) <= .031 else 1.; x = x[int(max(0, o - .003) * SR):]
    if r != 1: x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'atempo={r:.6f}', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    n = int(plan['seconds'] * SR); x = x[:n]; x = np.concatenate([x, np.zeros((n - len(x), 2))]); x, met = fit(x, plan); x = lean(ring(ride(deep(x), plan), next((s['start'] for s in plan['sections'] if s['energy'] == 'end'), plan['seconds'])), plan)
    k = int(.25 * SR); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2; x[:96] *= np.linspace(0, 1, 96)[:, None]; return x, met
def keep_music(f, plan, out):
    x = load(f); bpm, o, sure, *_ = place(x, plan)
    if sure >= .5 and abs(plan['bpm'] / bpm - 1) > .031: sys.exit(f'The best take runs at {bpm:.1f} bpm and {plan["bpm"]:.1f} was asked for. Ask for it again, or set the bpm to that')
    x, met = laid(x, plan, bpm, o, sure); save(even(x), out); return dict(seconds=len(x) / SR, met=met)
def fit(x, plan, near=.17, most=.045):
    """The picture has its keyframes and the take has its hits, a little beside them. As a music editor does, the bars between are played a few percent faster or slower, too little to hear, until each hit stands on its keyframe. A hit too far away is left where it is. Returns the music and the beats it now meets"""
    b = 60 / plan['bpm']; want = sorted({float(k['beat']) * b for k in plan.get('keys') or [] if k.get('sound', 'hit') == 'hit'}); H = [(t, v) for t, v in accents(x) if v >= .7]; end = len(x) / SR; pins = [(0., 0.)]; met = []
    for T in want:
        if T < .05 or T > end - .3: continue
        c = sorted((abs(t - T) - .03 * min(v, 1.5), t) for t, v in H if abs(t - T) <= near and t > pins[-1][0] + .1) # the closest clear one
        for _, t in c:
            if abs((T - pins[-1][1]) / (t - pins[-1][0]) - 1) <= most: pins.append((t, T)); met.append(round(T / b, 3)); break
    if len(pins) == 1 or max(abs(t - T) for t, T in pins) < .012: return x, met
    t, T = pins[-1]; back = max(4 * b, abs(t - T) / (.6 * most)); pins.append((T + back,) * 2 if T + back < end - .1 else (end, end) if abs((end - T) / max(.01, end - t) - 1) <= most else (end, end + T - t)); pins[-1][1] < end - .1 and pins.append((end, end)); y = np.zeros((int((pins[-1][1] + .1) * SR), 2)); f = int(.012 * SR)
    for (a, A), (z, Z) in zip(pins, pins[1:]): # each piece begins just before its hit, where the hit itself hides the join
        i, j = max(0, int(a * SR) - f), int(z * SR); q = x[i:j]; o, n = max(0, int(A * SR) - f), int(Z * SR); r = len(q) / max(1, n - o)
        if abs(r - 1) > .0004: q = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'atempo={r:.6f}', '-f', 'f32le', '-'], input=q.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
        q = q[:n - o]; q = np.concatenate([q, np.zeros((n - o - len(q), 2))]) if len(q) < n - o else q.copy()
        if o: w = np.linspace(0, 1, f)[:, None]; q[:f] *= np.sqrt(w); y[o:o + f] *= np.sqrt(1 - w)
        y[o:o + len(q)] += q
    y = y[:len(x)]; return np.concatenate([y, np.zeros((len(x) - len(y), 2))]), met
def even(x, lufs=-18.):
    """Music as loud as the built-in band plays, so everything set against it starts from the same place. Peaks that would clip are rounded"""
    from synth import loudness, limit
    x = x * 10 ** (np.clip(lufs - loudness(x), -20, 24) / 20); return limit(x) if abs(x).max() > .95 else x
def edges(x):
    e = abs(x).max(1); w = signal.lfilter([.02], [1, -.98], e); top = e.max() + 1e-9; a = int(np.argmax(e > top * .06)); z = len(e) - int(np.argmax(w[::-1] > top * .004)); return a, z, top
def band(x, lo, hi): return signal.sosfiltfilt(signal.butter(3, (lo, hi), 'bp', fs=SR, output='sos'), x, axis=0)
def rough(x):
    """How much of it is hiss and edge (share above 4 kHz), and how much its body flutters 30 to 150 times a second, which is what the ear calls rough"""
    m = x.mean(1); top = (band(m, 4000, 16000) ** 2).sum() / ((m ** 2).sum() + 1e-12); b = band(m, 300, 6000); e = np.sqrt(np.maximum(signal.sosfiltfilt(signal.butter(2, 300, 'lp', fs=SR, output='sos'), b ** 2), 0)); on = e > e.max() * .1; slow = signal.sosfiltfilt(signal.butter(2, 25, 'lp', fs=SR, output='sos'), e); f = signal.sosfiltfilt(signal.butter(2, (30, 150), 'bp', fs=SR, output='sos'), e); return float(top), float(np.sqrt((f[on] ** 2).mean()) / (slow[on].mean() + 1e-9)) if on.sum() > 480 else 0.
def airy(x, loop=False):
    """Is it moving air? Flat noise all through, that swells in place of beginning. A place may be made of sound, but not of noise"""
    if len(x) < 4096: return False
    f, t, S = signal.stft(x.mean(1), SR, nperseg=2048, noverlap=1536); P = np.abs(S) ** 2; e = P.sum(0); A = P[:, e > e.max() * .05].mean(1); fl = []
    for lo, hi in ((300, 700), (700, 1500), (1500, 3000), (3000, 6000)): b = A[(f >= lo) & (f < hi)] + 1e-16; fl.append((np.exp(np.log(b).mean()) / b.mean(), b.sum()))
    flat = sum(v * w for v, w in fl) / sum(w for _, w in fl); q = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(480) / 480, 'same')); up = (np.argmax(q > .8 * q.max()) - np.argmax(q > .1 * q.max())) / SR
    return bool(flat > .62 and (loop or up > .05))
def one(f, loop):
    x = load(f); a, z, top = edges(x); wrong, ask, score = [], [], 10.; pk = int(abs(x[a:z]).max(1).argmax()) if z > a else 0; hiss, flutter = rough(x[a:z]) if z - a > 2000 else (0., 0.)
    p = np.convolve((x ** 2).mean(1), np.ones(960) / 960, 'same')[::480]; clear = 10 * np.log10((p.max() + 1e-14) / (np.percentile(p, 20) + 1e-14)) # a faint recording of a real sound can be raised; faint noise cannot
    if top < .0008 or (top < .02 and clear < 20): wrong.append('It is almost silent'); ask.append('Audible, but still gentle.'); score = 0.
    if hiss > .22: wrong.append(f'It is sharp: {hiss:.0%} of it is above 4 kHz'); ask.append('Much softer and darker: felt on wood, almost nothing above 4 kHz, no hiss, no scrape.'); score -= min(5, 1.5 + 6 * hiss)
    if airy(x[a:z], loop): wrong.append('It is a whoosh: moving air, not a thing being touched'); ask.append('A note or a touch with a clear beginning. No air, no sweep, no noise.'); score = 0.
    if flutter > .7: wrong.append('It is rough: it crackles or grinds'); ask.append('Smooth and even, one clean gesture, no grit, no rattle, no texture.'); score -= min(5, 4 * flutter)
    if (abs(x) > .999).mean() > 1e-4: wrong.append('It is distorted'); ask.append('Clean, recorded with lots of headroom.'); score -= 3
    if not loop and pk > .35 * SR: wrong.append('Its loudest instant comes late'); ask.append('It begins at the very start.'); score -= 2
    if not loop and (z - a) > 2.6 * SR: wrong.append('It is too long'); ask.append('Short: it is over in under a second.'); score -= 2
    return dict(attack=round(pk / SR, 3), length=round((z - a) / SR, 2), sharp=round(hiss, 2), rough=round(flutter, 2), score=max(0., score), wrong=wrong, ask=' '.join(ask))
def loudest(x):
    q = signal.sosfilt(signal.butter(2, 90, 'hp', fs=SR, output='sos'), x, axis=0); k = int(.05 * SR); p = signal.fftconvolve((q ** 2).sum(1), np.ones(k) / k); return float(np.sqrt(max(p.max(), 1e-12)))
def soften(x, loop):
    """Rounds what a microphone up close exaggerates: the top comes down until it is a tenth of the sound, and the first 4 ms open instead of snapping"""
    for _ in range(4):
        if rough(x)[0] < .1: break
        x = x - .5 * band(x, 4000, 18000)
    x = signal.sosfiltfilt(signal.butter(1, 9000, 'lp', fs=SR, output='sos'), x, axis=0)
    if loop: # a loop is a texture: its own swells and crackles are evened out, because the picture is what makes it rise and fall
        for sec in (.35, .03): e = np.sqrt(np.maximum(signal.sosfiltfilt(signal.butter(1, 1 / sec, 'lp', fs=SR, output='sos'), (x ** 2).mean(1)), 1e-12)); x = x * np.minimum(np.median(e) / e, 4)[:, None]
    if not loop: k = min(len(x), int(.004 * SR)); x = x.copy(); x[:k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]
    return x
def keep_one(f, out, loop):
    x = load(f); a, z, top = edges(x)
    if loop: x = x[a:z]; k = min(len(x) // 4, SR // 2); u = np.linspace(0, 1, k)[:, None]; body = x[k:].copy(); body[-k:] = body[-k:] * np.sqrt(1 - u) + x[:k] * np.sqrt(u); x = soften(body, True)
    else: x = soften(x[max(0, a - 48):z], False); k = min(len(x) // 3, int(.12 * SR)); x[-k:] *= (np.linspace(1, 0, k) ** 2)[:, None]
    x = x * .2 / loudest(x); save(x * min(1, .9 / (abs(x).max() + 1e-9)), out); return dict(seconds=round(len(x) / SR, 2)) # every sound arrives equally loud to the ear, whatever its shape
def hear(f, track, bpm, out):
    """The sound where it will live: on three beats of the music, as loud as the film will play it"""
    from band import beneath
    m = load(track); b = int(60 / bpm * SR); keep_one(f, out + '.flac', False); s = load(out + '.flac'); at = max(0, len(m) // 2 // (4 * b) * 4 * b); m = m[at:at + 10 * b]; fx = np.zeros_like(m)
    for k in (2, 4, 7): i = k * b; q = min(len(s), len(m) - i); fx[i:i + max(0, q)] += s[:max(0, q)]
    Path(out + '.flac').unlink(); y = m + beneath(fx, m, 6.)[0]; save(y / max(1, abs(y).max()), out); return {}
if __name__ == '__main__':
    c, a = sys.argv[1], sys.argv[2:]; plan = lambda p: json.load(open(p))
    print(json.dumps(music(a[0], plan(a[1])) if c == 'music' else keep_music(a[0], plan(a[1]), a[2]) if c == 'keep-music' else hear(a[0], a[1], float(a[2]), a[3]) if c == 'hear' else one(a[0], a[1] == '1') if c == 'sound' else keep_one(a[0], a[1], a[2] == '1')))
