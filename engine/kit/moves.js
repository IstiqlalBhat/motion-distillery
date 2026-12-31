// Letter-level motion. Each returns a per-glyph transform for k.text(layout, opts, g => ...).
import { E, clamp, lerp, span, spring, ring, decay, rnd, srnd, squash, TAU } from './math.js';

/** Letters are thrown up from the baseline: flat, overshoot tall, settle. */
export const rise = (t, g, { stag = .03, f = 3.4, z = .38, from = 0, order = g => g.i } = {}) => {
  const u = t - order(g) * stag; if (u <= 0) return { hide: true };
  const s = lerp(from, 1, spring(u, f, z)); return { sy: Math.max(.01, s), sx: 1 + (1 - s) * .22 };
};
/** Letters fly in from an offset on a spring, carrying lean proportional to their speed. */
export const fly = (t, g, { stag = .025, x = 0, y = 300, r = 0, f = 2.6, z = .55, order = g => g.i } = {}) => {
  const u = t - order(g) * stag; if (u <= 0) return { hide: true };
  const s = spring(u, f, z), v = (spring(u + .01, f, z) - s) * 100; return { x: x * (1 - s), y: y * (1 - s), r: r * (1 - s), kx: -x * v * .00012 };
};
/** A hit at local x travels through the line and kicks each letter as it passes. */
export const ripple = (t, dx, { speed = 3200, amp = 60, f = 4.2, k = 7, reach = 1400, rot = 5 } = {}) => {
  const q = ring(t - Math.abs(dx) / speed, f, k) * Math.exp(-Math.abs(dx) / reach); return { y: -amp * q, r: Math.sign(dx) * rot * q, sy: 1 + q * .1, sx: 1 - q * .05 };
};
/** Letters are pulled off the line into a point, nearest first, winding up as they go. */
export const suck = (t, g, tx, ty, { speed = 2600, dur = .42, turn = 1.4, p = 2.6 } = {}) => {
  const dx = tx - g.cx, dy = ty - g.y, d = Math.hypot(dx, dy), u = clamp((t - d / speed) / dur);
  if (u >= 1) return { hide: true }; const e = E.in(p)(u), a = e * turn * (dx > 0 ? 1 : -1), q = 1 - e, c = Math.cos(a), s = Math.sin(a);
  return { x: dx - (dx * c - dy * s) * q, y: dy - (dx * s + dy * c) * q, r: a * 100, s: lerp(1, .18, e) };
};
/** Floor gives way: gravity, spin, staggered release. */
export const drop = (t, g, { stag = .03, g: grav = 6200, spin = 60, seed = 1, order = g => g.i, kick = 260 } = {}) => {
  const u = t - order(g) * stag; if (u <= 0) return {}; return { y: -kick * u + .5 * grav * u * u, x: srnd(seed, g.i) * 260 * u, r: srnd(seed, g.i, 2) * spin * u * 6 };
};
/** Letters strung behind a moving hand. pos(time) is the hand; each letter follows later. */
export const beads = (t, g, pos, { lag = .028 } = {}) => {
  const j = g.n - 1 - g.i, p = pos(t - j * lag), v = (pos(t - j * lag + .008) - pos(t - j * lag - .008)) / .016; return { x: p, kx: clamp(-v * .00006, -.4, .4), sx: 1 + Math.min(.25, Math.abs(v) * .00003) };
};
/** Stamp: from huge to 1 in a few frames, hard stop, short ring. */
export const slam = (t, { from = 2.6, dur = .11 } = {}) => t < 0 ? { hide: true } : t < dur ? { s: lerp(from, 1, E.in(2)(t / dur)), o: clamp(t / dur * 3) } : { s: 1 - .06 * ring(t - dur, 7, 14) };

/** Rolling digits. Each column travels the shortest way round and lands on its own spring. */
export function roll(k, a, b, t, o = {}) {
  const { stag = .05, f = 2.2, z = .7, size = 200, x = 0, y = 0, fill = '#000', turns = 1 } = o;
  const lay = s => k.lay(s, { ...o, size, align: 'l' }), wide = k.lay('0', { ...o, size }).g[0].w + (o.track ?? -.03) * size;
  const A = [...a.padStart(b.length)], B = [...b.padStart(a.length)], ws = B.map((c, i) => { const w = q => q === ' ' ? 0 : /\d/.test(q) ? wide : k.lay(q, { ...o, size }).g[0].w + (o.track ?? -.03) * size; return lerp(w(A[i]), w(c), spring(t - .02, 3, .9)) });
  const W = ws.reduce((p, q) => p + q, 0); let X = x - (o.align === 'l' ? 0 : o.align === 'r' ? W : W / 2);
  B.forEach((c, i) => {
    const w = ws[i], u = spring(t - (B.length - 1 - i) * stag, f, z), H = size * 1.02, put = (ch, dy) => ch !== ' ' && k.text(k.lay(ch, { ...o, size }), { x: X + w / 2, y: y + dy, fill });
    if (A[i] === c || t <= 0) put(t <= 0 ? A[i] : c, 0);
    else if (!/\d/.test(c) || !/\d/.test(A[i])) k.clip({ rect: [X - w, y - size * .86, w * 3, size * 1.05] }, () => { put(A[i], -H * u); put(c, H * (1 - u)) });
    else {
      const from = +A[i], n = ((+c - from) % 10 + 10) % 10 + 10 * (turns - 1) || 10, p = n * u, j = Math.floor(p);
      k.clip({ rect: [X - size * .1, y - size * .86, w + size * .2, size * 1.05] }, () => { for (let q = j - 1; q <= j + 2; q++) put(String(((from + q) % 10 + 10) % 10), (q - p) * -H) });
    }
    X += w;
  });
  return W;
}
/** Radial burst of strokes from a contact */
export function burst(k, x, y, t, { n = 10, r0 = 60, r1 = 260, w = 12, fill = '#000', dur = .4, a0 = 0, arc = TAU, jit = 0 } = {}) {
  const u = t / dur; if (u <= 0 || u >= 1) return;
  for (let i = 0; i < n; i++) { const a = a0 + arc * (i + .5) / n + srnd(i, 7) * jit, h = lerp(r0, r1 * (1 - .3 * rnd(i, 3)), E.out(4)(u)), l = lerp(r0, r1 * (1 - .3 * rnd(i, 3)), E.out(2)(clamp(u * 1.25 - .25)));
    if (h - l > 1) k.line(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a) * h, y + Math.sin(a) * h, { stroke: fill, w: w * (1 - u * .6) }) }
}
/** Expanding hairline from a contact */
export function shock(k, x, y, t, { r = 900, w = 60, dur = .55, fill = '#000', r0 = 40 } = {}) {
  const u = t / dur; if (u <= 0 || u >= 1) return; k.disc(x, y, lerp(r0, r, E.out(3)(u)), { stroke: fill, w: Math.max(.5, w * (1 - u) ** 2) });
}
