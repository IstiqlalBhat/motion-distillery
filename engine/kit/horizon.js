// One line, many worlds. Every picture carries the same line in the same place, so the picture can be replaced on any note and the eye never loses its hold.
// The line is the film's own: line.json says how high it is at the left edge, the middle and the right edge, and `cli.mjs photo`, `scene`, `find` and `world` lay every picture on it.
import { clamp, lerp, rnd, srnd, RAD } from './math.js';
export const ROOM = 1.2;                                  // how much larger a plate is than the frame. engine/world.py holds the same number, and the same geometry
let LINE = null;
/** Take the film's line, from art/worlds/worlds.js: import W, { line } from './art/worlds/worlds.js'; use(line) */
export const use = line => { LINE = line || null };
export const TICK = 1 / 12;                               // printed things are redrawn twelve times a second, not sixty
/** The line of a frame, a piece of a circle: x, y where it crosses the middle, the centre cx, cy, r above 0 when it arches up and below 0 when it hangs, q the slope in the middle, in radians */
export function arc(k) {
  const [a, b, c] = LINE ? LINE.map(v => v * k.h) : [.5 * k.h + .0928 * k.w, .5 * k.h, .5 * k.h + .0928 * k.w], m = k.w / 2; let s = (a + c) / 2 - b; if (Math.abs(s) < .004 * k.w) s = s < 0 ? -.004 * k.w : .004 * k.w; // never quite straight, or its centre is nowhere
  const d = (c - a) / 2, y = b, l = b + s - d, n = b + s + d, D = (n - b) * m + (l - b) * m, cy = ((m * m + n * n - b * b) * m + (m * m + l * l - b * b) * m) / (2 * D), cx = (m * m + n * n - b * b - 2 * cy * (n - b)) / (2 * m), R = Math.hypot(cx, cy - b) * Math.sign(s);
  return { x: m, y, cx: m + cx, cy, r: R, q: Math.asin(-cx / R) };
}
const on = (a, q, lift = 0) => [a.cx + (a.r + lift) * Math.sin(q), a.cy - (a.r + lift) * Math.cos(q)], angle = (a, x) => Math.asin(clamp((x - a.cx) / a.r, -1, 1));
/** Height of the line at x */
export const arcY = (k, x) => { const a = arc(k); return on(a, angle(a, x))[1] };
/** images: for the film, from art/worlds/worlds.js */
export const plates = W => Object.fromEntries(Object.entries(W).filter(([, w]) => w.file).map(([n, w]) => [n, w.file]));
/** sequences: for the film, the moving ones */
export const reels = W => Object.fromEntries(Object.entries(W).filter(([, w]) => w.moving).map(([n, w]) => [n, w.moving]));
export const RATE = 25;                                   // frames a second of a moving picture, shown as they are, never blended
/**
 * A picture on the line. t: seconds since its cut. It slides along its own edge, so it lives and the line stays still. turn: how fast, .45 is about a hundredth of the width a second. push: growth a second, from the middle of the line.
 * A moving picture (footage, or a drawn scene) has its own life: it plays from its first frame and takes no turn. at: seconds into it.
 * weave: the small unsteadiness of a projected frame, in pixels. from: seconds of travel already behind it, so no two start alike
 */
export function world(k, name, t, { turn = .45, push = .012, weave = .8, from = 0, at = 0, o = 1 } = {}) {
  const a = arc(k), q = Math.floor(t / TICK + 1e-6), d = clamp(turn * (t + from), -3.6, 3.6) * 1.394 * k.w / a.r, W = k.w * ROOM, H = k.h * ROOM, y0 = (k.h - H) / 2;
  const n = k.seqs?.[name]; if (n) { const i = clamp(Math.floor((t + at) * RATE + 1e-4), 0, n - 1); return k.at({ x: a.x + srnd(q, 1, name.length) * weave, y: a.y + srnd(q, 2, name.length) * weave, s: 1.004 + Math.max(0, push * t), px: a.x, py: a.y, o }, () => k.image(name + '/' + i, 0, 0, k.w, k.h)) }
  k.at({ x: a.x + srnd(q, 1, name.length) * weave, y: a.y + srnd(q, 2, name.length) * weave, s: 1 + Math.max(0, push * t), px: a.x, py: a.y, o }, () => k.at({ x: a.cx, y: a.cy, r: d, px: a.cx, py: a.cy }, () => k.image(name, a.x - W / 2, y0, W, H)));
}
/** How copy is printed into a picture. blur in px at 1080p, rough: [length of a step along the edge, how far it strays], o: how much ink */
export const STOCK = { clean: {}, soft: { blur: 1.5 }, ink: { rough: [7, 1.1], blur: .5 }, worn: { rough: [5, 2.1], blur: .8, o: .92 }, ghost: { blur: 1.1, o: .62 } };
/**
 * A word standing on the line in the middle of the frame, bent with it. t: film time, for the print's own unrest. size in px. gap: clear space between its baseline and the line, in shares of the size.
 * on: the picture it stands on, W[name]: gives the ink, and keeps the word off what travels there, above it or, when that is tall, beside it.
 * flat: true sets it straight. For a word anywhere else, k.text() in studio's manner is better. ink: from the plate, W[name].ink
 */
export function word(k, s, t, { size = k.h * .09, on, ink = on?.ink || '#ffffff', stock = 'soft', gap = .46, flat = false, x = 0, id, read = true, font = 'newsreader', wght = 480, track = -.022, lh = .84, o = 1 } = {}) {
  const a = arc(k), p = typeof stock === 'string' ? STOCK[stock] : stock, z = k.h / 1080, L = k.lay(s, { font, size, wght, track, lh, axes: { opsz: 22 } }), q = Math.floor(t / TICK + 1e-6), low = L.h; if (on?.tall && on.u) {
    const [l, r] = [Math.min(...on.u) * k.w, Math.max(...on.u) * k.w], pad = k.w * .035, half = L.w / 2; // where it goes while this picture is up, and the room the word takes
    if (a.x + x - half < r + pad && a.x + x + half > l - pad) { if (on.tall > .2) { const p2 = pad * 2.4, right = r + p2 + half, left = l - p2 - half; x = (right + half < k.w * .97 ? right : left - half > k.w * .03 ? left : a.x) - a.x } else gap = Math.max(gap, (on.tall + .022) * k.h / size) }
  }
  const fill = p.rough ? { fill: ink, rough: [p.rough[0] * z, p.rough[1] * z, q % 5] } : ink;
  const draw = () => k.text(L, { x: a.x + x, y: a.y - size * gap - low, fill, id, read }, flat ? undefined : g => { const lift = size * gap, q = a.q + (g.cx + x) / (a.r + lift), [X, Y] = on(a, q, lift); return { x: X - a.x - g.cx - x, y: Y - a.y + lift, r: q / RAD } });
  const b = (p.blur || 0) * z; b > .3 || (p.o ?? 1) * o < 1 ? k.group({ blur: b, o: (p.o ?? 1) * o, bounds: [a.x + x - L.w * .6 - size, a.y - low - size * (1.6 + gap), L.w * 1.2 + size * 2, low + size * (3.6 + gap)] }, draw) : draw(); return L;
}
/** The size of a word that comes a step closer at every cut. i: which cut of n */
export const step = (k, i, n, from = .076, to = .17) => k.h * from * (to / from) ** clamp(i / Math.max(1, n - 1));
/** Something travelling on the line. u: -1 at the left edge, 1 at the right. fn draws standing on 0,0 */
export function along(k, u, fn, o = {}) { const a = arc(k), q = angle(a, a.x * (1 + u)), [x, y] = on(a, q); k.at({ x, y, r: q / RAD, ...o }, fn) }
/** The line by itself, from u to v (-1 to 1): for a world that is only drawn */
export function stroke(k, u, v, style, lift = 0) { const a = arc(k), P = Array.from({ length: 49 }, (_, i) => on(a, angle(a, a.x * (1 + lerp(u, v, i / 48) * 1.05)), lift)); k.draw({ poly: P, open: true }, style) }
/** Film grain over everything, new twelve times a second. amount 0 to 1 */
export function grain(k, t, amount = .5) {
  const { CK, c } = k; if (!k.noise) { const n = 512, px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = 128 + (rnd(i, 1) + rnd(i, 2) + rnd(i, 3) - 1.5) * 92; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255 } const im = CK.MakeImage({ width: n, height: n, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Opaque, colorSpace: CK.ColorSpace.SRGB }, px, n * 4); k.noise = im.makeShaderOptions(CK.TileMode.Repeat, CK.TileMode.Repeat, CK.FilterMode.Linear, CK.MipmapMode.None) }
  const q = Math.floor(t / TICK + 1e-6), z = k.h / 1080 * 1.3; c.save(); c.scale(z, z); c.translate(-Math.floor(rnd(q, 5) * 512), -Math.floor(rnd(q, 6) * 512)); c.drawPaint(k.ink({ fill: k.noise, o: amount * .3, blend: 'Overlay' })); c.restore();
}
/** Which picture is up at film time t: { i, t: seconds since its cut, n }. cuts: music.cuts, the first is 0 */
export function at(cuts, t) { let i = 0; while (i + 1 < cuts.length && t >= cuts[i + 1] - 1e-6) i++; return { i, t: t - cuts[i], n: cuts.length } }
