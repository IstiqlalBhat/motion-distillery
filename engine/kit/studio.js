// Product-film grammar, measured off professional After Effects work (research/MUSE.md) and restated as geometry.
// One module, U, sets the dot field, the type, the padding and the radii, so everything on screen lands on one lattice.
// One decay, tau, sets the camera, so every shot opens the same way: already moving, close and soft, then settled within a second.
import { clamp, lerp, rnd, TAU } from './math.js';
export const U = 1080 / 78;                         // 13.85 px at 1080p. Sizes below are whole multiples of it
export const TAU_CAM = .21, TAU_FLOW = .07, STEP = .2; // camera settle, text reflow, seconds between words
/** 1 → 0 along an exponential that truly ends at `end`. The curve behind every settle here */
export const fall = (t, tau = TAU_CAM, end = tau * 5) => t <= 0 ? 1 : t >= end ? 0 : (Math.exp(-t / tau) - Math.exp(-end / tau)) / (1 - Math.exp(-end / tau));
export const rest = (t, tau, end) => 1 - fall(t, tau, end);
/** A shot: opens `from` times closer, most of it gone on tau and the last sixth on a long tail, so the middle of a shot still breathes; soft for a few frames, drifts for as long as it lives, and softens out in its last frames. dur: seconds in the shot */
export function shot(k, t, dur, o, fn) {
  const { from = 1.42, tau = TAU_CAM, drift = -.02, soft = 16, out = .1, outSoft = 14, cx = k.cx, cy = k.cy, x = 0, y = 0 } = o, f = .84 * fall(t, tau) + .16 * fall(t, .7, 2.6), s = (1 + (from - 1) * f) * (1 + drift * t), z = out ? clamp((t - dur + out) / out) ** 2 : 0, b = soft * fall(t, .045) + outSoft * z;
  const go = () => k.at({ x: cx + x * f, y: cy + y * f, s: s * (1 - .06 * z), px: cx, py: cy }, fn); b > .7 ? k.group({ blur: b }, go) : go(); return s;
}
export const field = (k, top, low) => k.bg(k.linear(0, 0, 0, k.h, [top, low]));
/** How far a quiet box hushes the lattice here: 0 to 3 steps. [x,y,w,h] always, [x,y,w,h,from,to] only while its copy is there, fading at both ends */
const hushed = (quiet, x, y, t) => { let v = 0; for (const r of quiet) if (x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]) v = Math.max(v, r.length < 6 ? 3 : Math.ceil(3 * Math.min(clamp((t - r[4]) / .3), clamp((r[5] - t) / .3)))); return v };
/** The lattice made visible: a faint dot on every module, and sparse mirrored clusters of dark ones that come and go. clear: [x,y,w,h] kept empty for copy. quiet: boxes where only the faint lattice shows, [x,y,w,h] or [x,y,w,h,from,to] */
export function dots(k, t, { u = U, fill = '#0B0908', seed = 1, clear, quiet = [], x0 = 0, y0 = 0, w = k.w, h = k.h, density = .3, base = .12, dot = 3 } = {}) {
  const N = 6, C = 5, out = [[], [], []], all = [], nx = Math.ceil(w / u), ny = Math.ceil(h / u), ok = (x, y) => !clear || x < clear[0] || x > clear[0] + clear[2] || y < clear[1] || y > clear[1] + clear[3];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = x0 + (i + .5) * u, y = y0 + (j + .5) * u; if (!ok(x, y)) continue; all.push([x - dot / 2, y - dot / 2, dot, dot]) }
  k.rects(all, { fill, o: base });
  for (let a = -1; a < nx / N + 1; a++) for (let b = -1; b < ny / N + 1; b++) {
    if (rnd(seed, a, b) > density) continue; const ph = rnd(seed, a, b, 3), life = .5 + .5 * Math.sin(TAU * (t * .22 + ph)), lv = life > .62 ? 2 : life > .3 ? 1 : life > .16 ? 0 : -1; if (lv < 0) continue; const ox = Math.floor(rnd(seed, a, b, 4) * 3), oy = Math.floor(rnd(seed, a, b, 5) * 3), kind = rnd(seed, a, b, 6);
    for (let i = 0; i < C; i++) for (let j = 0; j < C; j++) { // mirrored left to right, so a cluster reads as a made thing and not as noise
      const m = Math.min(i, C - 1 - i), on = kind < .3 ? (i === 2 && j % 4 !== 0) || (j === 2 && i % 4 !== 0) : rnd(seed, a, b, m, j, 9) < .46; if (!on) continue; const p = a * N + ox + i, q = b * N + oy + j; if (p < 0 || q < 0 || p >= nx || q >= ny) continue; const x = x0 + (p + .5) * u, y = y0 + (q + .5) * u; if (ok(x, y) ) { const v = lv - hushed(quiet, x, y, t); if (v >= 0) out[v].push([x - dot / 2 - .4, y - dot / 2 - .4, dot + .8, dot + .8]) } }
  }
  out.forEach((l, i) => l.length && k.rects(l, { fill, o: [.22, .5, .9][i] }));
}
/** Colour of a word by its age: it arrives lit, in the accent, and cools to ink. Before its time it is already lit, so a value that has not changed yet needs its own ink colour. ramp: [light, accent, deep, ink] */
export const cool = (k, age, ramp, dur = .42) => { const u = clamp(age / dur) * 3, i = Math.min(2, Math.floor(u)); return age >= dur ? ramp[3] : k.mix(ramp[i], ramp[i + 1], u - i) };
/** Words appear whole, lit and a tenth of their size low, one every STEP, and cool letter by letter. times: optional start per word */
export function lit(k, L, t, o = {}) {
  const { x = 0, y = 0, ramp, step = STEP, times, dy = .11, sweep = .016, id, read = true, soft = .05 } = o; const ws = new Map; for (const g of L.g) if (g.ch !== ' ') (ws.get(g.word) ?? ws.set(g.word, []).get(g.word)).push(g);
  let n = 0, i = 0; for (const [, gs] of ws) { const age = t - (times?.[i] ?? i * step); i++; if (age < 0) continue; n++; const f = fall(age, .075), b = L.size * soft * f, draw = () => gs.forEach((g, j) => k.glyph(L, g, cool(k, age - j * sweep, ramp))); k.at({ x, y: y + L.size * dy * f }, () => b > .8 ? k.group({ blur: b }, draw) : draw()) }
  if (n && read) k.reads(L, { x, y, id, read, full: n === ws.size, alpha: 1 }); return L;
}
/**
 * A centred line that makes room. words: [{ s, t, font?, wght?, fill?, w? }]; w reserves a gap for an object. New words start on top of their neighbour and the line opens on TAU_FLOW.
 * Returns { l, r, slots } in absolute x. ty is the shared type style.
 */
export function flow(k, words, t, { x = k.cx, y = k.cy, size = 88, gap, ty = {}, ramp, tau = TAU_FLOW, id, read = true, lit: glow = true } = {}) {
  gap ??= (k.lay('n n', { ...ty, size: 100, align: 'l' }).w - k.lay('nn', { ...ty, size: 100, align: 'l' }).w) / 100; // the face's own word space
  const on = words.filter(w => t >= w.t), W = w => w.L ??= w.w === undefined ? k.lay(w.s, { ...ty, ...(w.ty || {}), size: size * (w.k || 1), align: 'l' }) : { w: w.w, g: [] }, open = w => w === words[0] ? 1 : rest(t - w.t, tau);
  let tot = 0; const pos = on.map((w, i) => { const u = open(w); if (i) tot += size * gap * u; const at = tot; tot += (w.w !== undefined ? w.w * u : W(w).w * lerp(.86, 1, u)); return at }); const l = x - tot / 2, slots = {};
  on.forEach((w, i) => { const X = l + pos[i], age = t - w.t; if (w.w !== undefined) { slots[w.id ?? i] = [X + w.w * open(w) / 2, open(w)]; return } const L = W(w); L.g.forEach((g, j) => { if (g.ch !== ' ') k.at({ x: X, y }, () => k.glyph(L, g, w.fill ?? (ramp && glow ? cool(k, age - j * .016, ramp) : ramp?.[3] ?? '#000'))) }); if (read) k.reads(L, { x: X, y, id: (id ?? 'flow') + i, read, full: true }) });
  return { l, r: l + tot, w: tot, slots };
}
/** Four square marks around a box, the way a selection sits around an object */
export const corners = (k, [x, y, w, h], { s = 10, fill = '#A3A1A6', stroke, lw = 2.5 } = {}) => { for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { k.rect(a - s / 2, b - s / 2, s, s, 0, fill); if (stroke) k.rect(a - s / 2, b - s / 2, s, s, 0, { stroke, w: lw, join: 'Miter' }) } };
/** Hairlines through the edges of boxes, out to the frame. Shows the picture was composed */
export const guides = (k, boxes, { fill = '#FFFFFF', o = .22, w = 1.5 } = {}) => { const xs = new Set, ys = new Set; for (const [x, y, a, b] of boxes) { xs.add(x); xs.add(x + a); ys.add(y); ys.add(y + b) } for (const x of xs) k.line(x, -200, x, k.h + 200, { stroke: fill, w, o }); for (const y of ys) k.line(-200, y, k.w + 200, y, { stroke: fill, w, o }) };
export const plus = (k, x, y, s = 9, fill = '#FFFFFF') => { k.line(x - s, y, x + s, y, { stroke: fill, w: 2.5 }); k.line(x, y - s, x, y + s, { stroke: fill, w: 2.5 }) };
/** Light from above, close and long. Two stacked shadows read as height, one reads as a sticker */
export const lift = (k, x, y, w, h, r, { fill = '#2A1512', o = .16, d = 1 } = {}) => { k.rect(x + w * .02, y + 34 * d, w * .96, h, r, { fill, o: o * .8, blur: 38 * d }); k.rect(x, y + 8 * d, w, h, r, { fill, o: o * .55, blur: 9 * d }) };
/** Round token on a coloured glow, rim in the accent */
export function token(k, x, y, r, { fill = '#FAF9F9', rim, glow, o = 1 } = {}, art) { k.at({ x, y, o }, () => { if (glow) { k.disc(r * .10, r * .20, r * .98, { fill: glow, o: .42, blur: r * .28 }) } k.disc(0, 0, r, fill); if (rim) k.disc(0, 0, r - 1, { stroke: rim, w: Math.max(1.6, r * .026) }); art?.(r) }) }
/** Places on an ellipse seen from slightly above: near things are lower and larger. tilt (degrees) and open 0..1 let a stack unfold into a ring */
export function ring(n, phase, { rx, ry, open = 1, tilt = 0, near = .2 } = {}) { const c = Math.cos(tilt * TAU / 360), s = Math.sin(tilt * TAU / 360); return Array.from({ length: n }, (_, i) => { const a = TAU * (i / n + phase), x = rx * Math.cos(a), y = ry * Math.sin(a) * open; return { i, a, x: x * c - y * s, y: x * s + y * c, s: 1 + near * Math.sin(a), z: Math.sin(a) } }).sort((p, q) => p.z - q.z) }
/** A relaxed thread between two round things: leaves and arrives along the horizontal */
export function thread(k, a, b, style, u = 1) { const dx = (b[0] - a[0]) * .5; k.trim(`M${a[0]} ${a[1]}C${a[0] + dx} ${a[1]} ${b[0] - dx} ${b[1]} ${b[0]} ${b[1]}`, 0, clamp(u), style) }
/** Named pointer. dir -1 mirrors it so two can face each other */
export function pointer(k, x, y, { fill = '#0B0908', rim = '#FFFFFF', s = 1, label, ty = {}, dir = 1, text = '#FFFFFF', size = 27 } = {}) {
  k.at({ x, y, s }, () => { k.at({ sx: dir }, () => { const p = 'M0 0L10.5 34Q12 38 15 34.5L20.5 26.5Q22 24 25 23.5L34 21.5Q38 20 34.5 17.5L4 -1.5Q-1 -4 0 0Z'; k.at({ x: 3, y: 9 }, () => k.draw(p, { fill: '#2A1512', o: .3, blur: 7 })); k.draw(p, { stroke: rim, w: 5 }); k.draw(p, fill) });
    if (label) { const L = k.lay(label, { ...ty, size, align: 'l' }), w = L.w + size * 1.25, h = size * 1.72, X = dir > 0 ? 27 : -27 - w, Y = 34; k.rect(X, Y + 7, w, h, h * .36, { fill, o: .32, blur: 11 }); k.rect(X, Y, w, h, h * .36, fill); k.text(L, { x: X + size * .625, y: Y + h * .5 + size * .35, fill: text }) } });
}
/** A pointing hand, built from capsules. x,y is the fingertip */
export function hand(k, x, y, { r = 0, s = 1, press = 0, ink = '#0B0908', skin = '#FFFFFF' } = {}) {
  const C = [[0, 8, 6, 74, 25], [30, 54, 33, 80, 23], [54, 58, 56, 82, 22], [76, 66, 76, 88, 20], [-26, 78, 2, 104, 21], [20, 92, 60, 96, 56], [24, 112, 58, 112, 44]], go = (d, c) => { for (const [a, b, e, f, w] of C) k.line(a, b, e, f, { stroke: c, w: w + d }) };
  k.at({ x, y, r, s: s * (1 - .07 * press) }, () => { k.at({ x: 14, y: 42 }, () => k.group({ blur: 20, o: .3 - .1 * press, bounds: [-60, -30, 180, 210] }, () => go(6, '#2A1512'))); go(17, ink); go(0, skin); for (const [a, b] of [[26, 88], [43, 90], [60, 90]]) k.line(a, b, a + 2, b + 22, { stroke: ink, w: 5 }) });
}
/** Split n equal cells with one gutter inside a margin. Returns boxes [x,y,w,h]. The gutter is the margin over the golden ratio unless given */
export function cells(x, y, w, h, cols, rows, gutter = U * 3) { const cw = (w - gutter * (cols - 1)) / cols, ch = (h - gutter * (rows - 1)) / rows, o = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) o.push([x + i * (cw + gutter), y + j * (ch + gutter), cw, ch]); return o }
/** A panel arriving on its half. Remaining distance halves every two frames and it lands exactly on the line, so the split is a wall, not a slide */
export const half = (t, from, to) => lerp(from, to, rest(t, .048, .42));
/** A full stop, a dot or a button opens into the next world. Area grows 1.6x a frame, the edge is soft, and `under` is drawn only inside it: draw the same copy in both worlds and it inverts exactly where the edge crosses */
export function portal(k, t, { x, y, r = 12, edge = 26 }, under) {
  if (t <= 0) return false; const far = Math.hypot(Math.max(x, k.w - x), Math.max(y, k.h - y)) + edge, R = Math.min(far, r * Math.exp(t * 60 * Math.log(1.6) / 2)); if (R >= far) { under(); return true }
  k.disc(x, y, R + edge * .5, { fill: '#000000', o: .55, blur: edge * .5 }); k.clip({ circle: [x, y, R] }, under); return false;
}

// ---------- one take ----------
/** The curve of a film without cuts. keys: [[t, value, tau]]. Each key starts a critically damped move on top of the ones still running, so a new move bends the last one instead of stopping it: position and speed never jump. A value may also be a function of time, to land on something that moves or to use a width measured in setup() */
export function glide(keys) { const at = (v, t) => typeof v === 'function' ? v(t) : v; return t => { let v = at(keys[0][1], t); for (let i = 1; i < keys.length; i++) { const [a, x, tau = .11, even] = keys[i], u = (t - a) / tau; if (u > 0) v += (at(x, t) - at(keys[i - 1][1], t)) * (even ? steady((t - a) / even) : u > 30 ? 1 : 1 - (1 + u) * Math.exp(-u)) } return v } }
/** 0 to 1 at one even speed, with only the first and last sixth rounded off. In glide: [start, value, 0, seconds]. It leaves on a beat and lands on a beat, and has no peak: the calm way from one scene to the next */
export const steady = (u, r = .17) => u <= 0 ? 0 : u >= 1 ? 1 : u < r ? u * u / (2 * r * (1 - r)) : u > 1 - r ? 1 - (1 - u) ** 2 / (2 * r * (1 - r)) : (u - r / 2) / (1 - r);
/**
 * The one object that carries a film: dot, caret, button, dot again, on one unbroken curve. keys: [[t, shape, tau, even, arc]], like glide's, and shapes from as.dot(x, y, r), as.caret(x, y, h), as.pill(x, y, w, h, r), centred on x, y.
 * Any number may be a function of time (a caret that follows typing). arc lifts the path by that many pixels on the way. presses: times it is pushed.
 * Returns t => { x, y, w, h, r, s, is: { dot, caret, pill } }; is says how much it is each kind now, for cross-fading a label or a face. Draw it with carry()
 */
export function carrier(keys, { presses = [] } = {}) {
  const c = Object.fromEntries(['x', 'y', 'w', 'h', 'r'].map(p => [p, glide(keys.map(([t, s, tau, even]) => [t, s[p], tau, even]))])), kinds = [...new Set(keys.map(q => q[1].kind))], how = Object.fromEntries(kinds.map(n => [n, glide(keys.map(([t, s, tau, even]) => [t, s.kind === n ? 1 : 0, tau, even]))]));
  return t => {
    const b = { is: {} }; for (const p in c) b[p] = c[p](t); for (const n of kinds) b.is[n] = clamp(how[n](t)); b.r = Math.min(b.r, b.w / 2, b.h / 2);
    for (const [a, , tau = .11, even, arc] of keys) if (arc && t > a) { const u = even ? steady((t - a) / even) : 1 - (1 + (t - a) / tau) * Math.exp(-(t - a) / tau); b.y -= arc * Math.sin(Math.PI * u) }
    b.s = 1; for (const p of presses) if (t > p - .09) b.s = Math.min(b.s, 1 - .08 * (t < p ? (t - p + .09) / .09 : fall(t - p, .08))); return b;
  };
}
export const as = { dot: (x, y, r) => ({ kind: 'dot', x, y, w: 2 * r, h: 2 * r, r }), caret: (x, y, h, w = Math.max(4, h * .08)) => ({ kind: 'caret', x, y, w, h, r: w / 2 }), pill: (x, y, w, h, r = h / 2) => ({ kind: 'pill', x, y, w, h, r }) };
/** Draws the carrier. art(b) draws on top in its own space, centre at 0,0: a label, a highlight */
export const carry = (k, b, style, art) => k.at({ x: b.x, y: b.y, s: b.s }, () => { k.rect(-b.w / 2, -b.h / 2, b.w, b.h, b.r, style); art?.(b) });
/** When a moving thing first passes x between a and b. path: t => x, monotone there. Infinity if it never does */
export function passes(path, x, a, b) { const d = Math.sign(path(b) - path(a)) || 1; if ((path(b) - x) * d < 0) { if (!passes.told) { passes.told = 1; console.warn(`passes(): the path never reaches ${x.toFixed(0)} between ${a} and ${b}, so what waits for it never appears. Widen the window`) } return Infinity } if ((path(a) - x) * d > 0) return a; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if ((path(m) - x) * d >= 0) b = m; else a = m } return b }
/** A line written by something passing over it, and wiped by its next pass. wrote, wiped: glyph centre x => time. Returns nothing; marks the copy as read while it is whole */
export function written(k, L, t, { x = 0, y = 0, ramp, wrote, wiped = () => Infinity, id, read = true, rise = .1 }) {
  let n = 0, all = 0; for (const g of L.g) { if (g.ch === ' ') continue; all++; const X = x + g.cx, a = t - wrote(X); if (a < 0 || t >= wiped(X)) continue; n++; k.at({ x, y: y + L.size * rise * fall(a, .06) }, () => k.glyph(L, g, cool(k, a, ramp))) }
  if (n && read) k.reads(L, { x, y, id, read, full: n === all, alpha: 1 });
}
/** One camera for the whole film. Things sit in one world; c: {x, y, z} with z the log of the zoom */
export const view = (k, c, fn) => k.at({ x: k.cx, y: k.cy, s: Math.exp(c.z || 0), px: c.x, py: c.y }, fn);
/** The lattice as ground, fixed in the world, so any camera travel can be seen. Draw it inside view(). quiet: world boxes [x,y,w,h] with only faint dots, or [x,y,w,h,from,to] while the copy in them is up */
export function ground(k, t, c, { u = U, fill = '#0B0908', seed = 1, quiet = [], density = .26, base = .11, dot = 3 } = {}) {
  const s = Math.exp(c.z || 0), hw = k.cx / s + u, hh = k.cy / s + u, st = s < .45 ? 4 : s < .8 ? 2 : 1, i0 = Math.floor((c.x - hw) / u), i1 = Math.ceil((c.x + hw) / u), j0 = Math.floor((c.y - hh) / u), j1 = Math.ceil((c.y + hh) / u), N = 6, C = 5, all = [], out = [[], [], []], hush = (x, y) => hushed(quiet, x, y, t);
  for (let i = i0; i <= i1; i++) if (i % st === 0) for (let j = j0; j <= j1; j++) if (j % st === 0) all.push([i * u - dot / 2, j * u - dot / 2, dot, dot]); k.rects(all, { fill, o: base });
  for (let a = Math.floor(i0 / N) - 1; a <= i1 / N; a++) for (let b = Math.floor(j0 / N) - 1; b <= j1 / N; b++) {
    if (rnd(seed, a, b) > density) continue; const life = .5 + .5 * Math.sin(TAU * (t * .2 + rnd(seed, a, b, 3))), lv = life > .62 ? 2 : life > .3 ? 1 : life > .16 ? 0 : -1; if (lv < 0) continue; const cross = rnd(seed, a, b, 6) < .3;
    for (let i = 0; i < C; i++) for (let j = 0; j < C; j++) { const m = Math.min(i, C - 1 - i), on = cross ? (i === 2 && j % 4 !== 0) || (j === 2 && i % 4 !== 0) : rnd(seed, a, b, m, j, 9) < .46; if (!on) continue; const x = (a * N + i) * u, y = (b * N + j) * u; const v = lv - hush(x, y); if (v >= 0) out[v].push([x - 1.9, y - 1.9, 3.8, 3.8]) }
  }
  out.forEach((l, i) => l.length && k.rects(l, { fill, o: [.2, .45, .8][i] }));
}

// ---------- on the music ----------
/** The film's clock is the song. const c = cue(music): c.at('drop', 2) is beat 2 of that section, c.bar(5, 1) beat 1 of bar 5, both in seconds. c.on(t, tau) is when a glide key must start so its fastest frame falls on t. c.next(t, q) is the next q-th of a beat. c.hit(t) is the clearest hit you can hear near t: every change of scene goes on one */
export function cue(music) { const b = music.beat, S = Object.fromEntries(music.sections.map(s => [s.name, s])); return { ...music, S, at(name, beat = 0) { if (!S[name]) throw Error(`No section "${name}" in the music: ${Object.keys(S).join(', ')}`); return S[name].from + beat * b }, bar: (n, beat = 0) => (n * 4 + beat) * b, on: (t, tau = .11) => t - tau, hit(t, within = .6) { const h = (music.accents || []).filter(a => Math.abs(a[0] - t) <= within), at = h.sort((a, z) => Math.abs(a[0] - t) - .25 * a[1] - Math.abs(z[0] - t) + .25 * z[1])[0]; return at ? at[0] : Math.round(t / b * 2) / 2 * b }, next: (t, q = 1) => Math.ceil(t / b * q - 1e-6) / q * b } }

/** Fit finished moves to the song. pins = [[time in the film's own clock, beat in the song], ...], both rising, first [0, 0]. Time bends smoothly between them. warp(T) gives the film's own clock, back(t) the way home, for marks and borders, on(t, q) the nearest instant of the film's own clock that falls on a q-th of a beat, for presses and landings. Pin the peaks `cli.mjs beat` lists */
export function lock(pins, beat) {
  const X = pins.map(p => p[1] * beat), Y = pins.map(p => p[0]), n = X.length, d = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])); if (d.some(v => !(v > 0))) throw Error('lock: pins must rise in both clocks'); const m = X.map((_, i) => !i ? d[0] : i === n - 1 ? d[n - 2] : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  const warp = t => { let i = X.findLastIndex(q => t >= q); i = Math.max(0, Math.min(n - 2, i)); const h = X[i + 1] - X[i], u = (t - X[i]) / h, v = 1 - u; return Y[i] * (1 + 2 * u) * v * v + m[i] * h * u * v * v + Y[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h * u * u * v };
  const back = t => { let a = 0, b = X[n - 1]; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; warp(c) < t ? a = c : b = c } return +((a + b) / 2).toFixed(4) };
  return { warp, back, own: b => warp(b * beat), dur: X[n - 1], // own(8) is beat 8 of the song in the film's own clock
    on: (t, q = 4) => warp(Math.round(back(t) / beat * q) / q * beat) };
}
