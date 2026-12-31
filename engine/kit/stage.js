// One film at one instant, as pixels. Shared by the renderer (Node) and the player (browser), so both show the same frame.
export function stage(CK, film, k, scale = 1) {
  // setup(k) runs once with the fonts loaded, before anything is drawn: measure type there. What it returns (marks, shots) is laid over the film
  if (film.setup) film = { ...film, ...film.setup(k) };
  const W = Math.round(film.w * scale), H = Math.round(film.h * scale);
  const mem = CK.Malloc(Uint8Array, W * H * 4);
  const surf = CK.MakeRasterDirectSurface({ width: W, height: H, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB }, mem, W * 4);
  const canvas = surf.getCanvas(), acc = new Uint32Array(W * H * 3), sq = Uint32Array.from({ length: 256 }, (_, i) => i * i);
  const root = Uint8Array.from({ length: 65026 }, (_, i) => Math.round(Math.sqrt(i))), out = new Uint8Array(W * H * 3);
  // 4.2667 written for frame 256 (4.26666) would cut a frame late: times within a millisecond of a frame are that frame
  const fps = film.fps || 60, snap = v => { const q = Math.round(v * fps) / fps; return Math.abs(q - v) < 1e-3 ? q : v };
  film.shots = film.shots.map(s => ({ ...s, from: snap(s.from), to: snap(s.to) })); if (film.marks) film.marks = film.marks.map(m => ({ ...m, t: snap(m.t) }));
  const shotAt = t => film.shots.findLast(s => t >= s.from - 1e-6) ?? film.shots[0];
  // The shutter never straddles a contact: a hit is a step, and averaging both sides of it ghosts.
  // A continuous film is one take: its sections share a draw(k, seconds, film time), the shutter runs through their borders, and only marks with step: true are real jumps.
  const hits = (film.marks || []).filter(m => !film.continuous || m.step).map(m => m.t);
  const gate = (t, sh) => { const h = hits.findLast(h => h > t - sh / 2 && h < t + sh / 2); return h === undefined ? [t - sh / 2, t + sh / 2] : h <= t + 1e-6 ? [h + 1e-5, Math.max(h + sh * .5, t + sh / 2)] : [t - sh / 2, h - 1e-5] };
  const draw = (t, shot) => {
    k.begin(canvas); canvas.save(); canvas.scale(scale, scale);
    const x = film.continuous ? Math.min(Math.max(t, 0), film.dur - 1e-4) : Math.min(Math.max(t, shot.from), shot.to - 1e-4);
    shot.draw(k, x - shot.from, x); film.over?.(k, x); canvas.restore(); k.end(); surf.flush();
  };
  const px = () => mem.toTypedArray();
  function frame(t, { blur = true } = {}) {
    const shot = shotAt(t + 1e-6), fps = film.fps, sh = (shot.shutter ?? film.shutter ?? .7) / fps;
    const [lo, hi] = gate(t, sh); let near, n = blur ? shot.samples ?? film.samples ?? 14 : 1;
    if (n > 1) { // measure how much the picture changes while the shutter is open
      draw(lo, shot); const a = px().slice(); draw(hi, shot); const b = px(); let d = 0, c = 0;
      for (let i = 0; i < a.length; i += 4 * 37) { const e = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]); if (e > 6) d++; c++ }
      if (d) near = [a, b.slice()]; n = d === 0 ? 1 : d / c < .004 ? 6 : d / c > .16 ? Math.round(n * 1.8) : n;
    }
    if (n === 1) { draw(t, shot); const u = px(); for (let i = 0, j = 0; j < out.length; i += 4, j += 3) { out[j] = u[i]; out[j + 1] = u[i + 1]; out[j + 2] = u[i + 2] } return out }
    // Nested samples: 4 first, then 12 or 28 that contain those 4, so nothing drawn is thrown away
    const add = (n, skip) => { for (let q = 0; q < n; q++) { if (skip && q % (n / skip) === (n / skip - 1) / 2) continue; draw(lo + (q + .5) / n * (hi - lo), shot); const u = px(); for (let i = 0, j = 0; j < acc.length; i += 4, j += 3) { acc[j] += sq[u[i]]; acc[j + 1] += sq[u[i + 1]]; acc[j + 2] += sq[u[i + 2]] } } for (let j = 0; j < acc.length; j++) out[j] = root[(acc[j] / n) | 0]; return out };
    acc.fill(0); if (!near || n <= 6) return add(n);
    add(4); // a drift of less than a pixel looks the same with four samples as with twenty-eight: stop when the two ends already average to the middle
    const [a, b] = near; let off = 0, c = 0; for (let j = 0; j < acc.length; j += 3 * 7) { const i = j / 3 * 4, e = Math.abs(root[(sq[a[i]] + sq[b[i]]) >> 1] - out[j]) + Math.abs(root[(sq[a[i + 1]] + sq[b[i + 1]]) >> 1] - out[j + 1]); if (e > 24) off++; c++ }
    return off / c < 2e-4 ? out : add(n > 14 ? 28 : 12, 4);
  }
  function probe(t) { k.probe = []; const s = shotAt(t); draw(t, s); const p = k.probe; k.probe = null; for (const q of p) { q.box = q.box.map(v => v / scale); if (q.clip) q.clip = q.clip.map(v => v / scale) } return p }
  return { film, W, H, frame, probe, shotAt, frames: Math.round(film.dur * film.fps), k, CK };
}
