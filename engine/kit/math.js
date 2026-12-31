// Pure functions of time. Nothing here keeps state, so any frame can be drawn alone.
export const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, u) => a + (b - a) * u;
export const mix = lerp;
/** 0→1 as t crosses [a,b] */
export const span = (t, a, b) => clamp((t - a) / (b - a || 1e-9));
export const remap = (t, a, b, c, d, e = x => x) => lerp(c, d, e(span(t, a, b)));

export const E = {
  lin: u => u,
  in: (p = 3) => u => clamp(u) ** p,
  out: (p = 3) => u => 1 - (1 - clamp(u)) ** p,
  io: (p = 3) => u => (u = clamp(u)) < .5 ? .5 * (2 * u) ** p : 1 - .5 * (2 - 2 * u) ** p,
  expo: u => u >= 1 ? 1 : 1 - 2 ** (-10 * clamp(u)),
  expoIn: u => u <= 0 ? 0 : 2 ** (10 * (clamp(u) - 1)),
  back: (s = 1.7) => u => { u = clamp(u) - 1; return 1 + (s + 1) * u ** 3 + s * u * u },
  /** asymmetric bell: velocity peak at m. Good for whips and carries */
  whip: (m = .35, p = 4) => u => { u = clamp(u); return u < m ? m * (u / m) ** p : 1 - (1 - m) * ((1 - u) / (1 - m)) ** p },
};

/** Step response of a damped spring. 0 at t<=0, settles to 1. f in Hz, z damping ratio */
export function spring(t, f = 3, z = .45) {
  if (t <= 0) return 0;
  const w = f * TAU;
  if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t));
}
/** Impulse response: 0 before the hit, kicks out, rings and dies. Peak is about 1 */
export function ring(t, f = 4, decay = 7) {
  return t <= 0 ? 0 : Math.exp(-decay * t) * Math.sin(TAU * f * t) * (1 + decay / (TAU * f) * .8);
}
/** Instant 1 on the hit, decays */
export const decay = (t, k = 8) => t < 0 ? 0 : Math.exp(-k * t);
/** Volume-preserving squash. s>0 stretches vertically, s<0 flattens */
export const squash = s => { const y = Math.max(.02, 1 + s); return { sx: 1 / Math.sqrt(y), sy: y } };

/** Keyframes: [[t, v, easeIntoThisKey], ...]; v is a number or an array */
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [a, x] = keys[i - 1], [b, y, e = E.io(3)] = keys[i], u = e((t - a) / (b - a));
    return Array.isArray(x) ? x.map((v, j) => lerp(v, y[j], u)) : lerp(x, y, u);
  }
  return keys.at(-1)[1];
}
/** Ballistic hop between two points. h is apex height above the higher end */
export function hop(u, a, b, h) {
  return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u) - h * 4 * u * (1 - u) };
}
export const bez = (u, a, b, c, d) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d };

/** Stable hash noise in [0,1) */
export const rnd = (...k) => { let h = 2166136261; for (const x of k) { h ^= Math.floor(x * 1009) + 0x9e37; h = Math.imul(h, 16777619); h ^= h >>> 13 } h = Math.imul(h ^ h >>> 15, 0x5bd1e995); return ((h ^ h >>> 13) >>> 0) / 4294967296 };
export const srnd = (...k) => rnd(...k) * 2 - 1;
export const wave = (t, f, ph = 0) => Math.sin(TAU * (f * t + ph));

/** Beat clock */
export const clock = bpm => { const b = 60 / bpm; return { b, at: (bar, beat = 0) => (bar * 4 + beat) * b, beats: n => n * b } };
