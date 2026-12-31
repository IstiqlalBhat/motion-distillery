// Immediate-mode drawing kit on Skia. A film is draw(k, t): same t, same pixels.
import { Type } from './type.js';
import * as M from './math.js';
const { clamp, RAD } = M;

/** Decoded pixels, once. Left packed, Skia unpacks the file again on every single draw */
export function unpack(CK, im) { const info = { width: im.width(), height: im.height(), colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB }, px = im.readPixels(0, 0, info), r = px && CK.MakeImage(info, px, info.width * 4); if (!r) return im; im.delete(); return r }

export class Kit {
  constructor(CK, w = 1920, h = 1080) {
    this.CK = CK; this.w = w; this.h = h; this.cx = w / 2; this.cy = h / 2;
    this.type = new Type(CK); this.a = 1; this.probe = null; this.images = {}; this.fx = {};
    this.colors = new Map; this.p = new CK.Paint; this.p.setAntiAlias(true); this.p.setDither(true);
  }
  begin(canvas) { this.c = canvas; this.a = 1; this.junk = [] }
  end() { for (const j of this.junk) j.delete(); this.junk = [] }
  keep(o) { this.junk.push(o); return o }

  // ---- space -------------------------------------------------------------
  /** Local transform. x,y move; r degrees; s,sx,sy scale; kx,ky shear; px,py pivot; o opacity */
  at(o, fn) {
    const { c } = this, a0 = this.a;
    if (o.o !== undefined) { this.a *= clamp(o.o); if (this.a < .002) { this.a = a0; return } }
    c.save(); c.translate(o.x || 0, o.y || 0);
    if (o.r) c.rotate(o.r, 0, 0);
    if (o.kx || o.ky) c.skew(o.kx || 0, o.ky || 0);
    const s = o.s ?? 1; c.scale(s * (o.sx ?? 1), s * (o.sy ?? 1));
    if (o.px || o.py) c.translate(-(o.px || 0), -(o.py || 0));
    fn(); c.restore(); this.a = a0;
  }
  /** 3D plane. Rotations in degrees, persp is camera distance in px */
  tilt(o, fn) {
    const { c, CK } = this, a0 = this.a, m = CK.M44, d = o.persp ?? 1800;
    if (o.o !== undefined) { this.a *= clamp(o.o); if (this.a < .002) { this.a = a0; return } }
    const P = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -1 / d, 1], s = o.s ?? 1;
    c.save(); c.translate(o.x || 0, o.y || 0);
    c.concat(m.multiply(P, m.translated([0, 0, o.z || 0]), m.rotated([1, 0, 0], (o.rx || 0) * RAD), m.rotated([0, 1, 0], (o.ry || 0) * RAD),
      m.rotated([0, 0, 1], (o.rz || 0) * RAD), m.scaled([s * (o.sx ?? 1), s * (o.sy ?? 1), 1]), m.translated([-(o.px || 0), -(o.py || 0), o.lift || 0])));
    fn(); c.restore(); this.a = a0;
  }
  /** Offscreen group: opacity as one object, blur, blend mode. bounds [x,y,w,h], the box around what is drawn, makes a small blurred thing cost little */
  group(o, fn) {
    const { CK, c } = this, p = this.keep(new CK.Paint), a0 = this.a;
    p.setAlphaf(clamp((o.o ?? 1) * this.a)); if (o.blend) p.setBlendMode(CK.BlendMode[o.blend]);
    const bx = o.blurX ?? o.blur ?? 0, by = o.blurY ?? o.blur ?? 0;
    if (bx > .1 || by > .1) p.setImageFilter(this.keep(CK.ImageFilter.MakeBlur(bx, by, CK.TileMode.Decal, null)));
    const b = o.bounds; c.saveLayer(p, b ? CK.XYWHRect(...b) : null); this.a = 1; fn(); c.restore(); this.a = a0;
  }
  clip(shape, fn, op = 'Intersect') {
    const { c, CK } = this; c.save(); c.clipPath(this.path(shape), CK.ClipOp[op], true); fn(); c.restore();
  }

  // ---- paint -------------------------------------------------------------
  col(v) {
    if (typeof v !== 'string') return v;
    let q = this.colors.get(v); if (!q) this.colors.set(v, q = this.CK.parseColorString(v)); return q;
  }
  mix(a, b, u) { a = this.col(a); b = this.col(b); u = clamp(u); return Float32Array.from(a, (v, i) => v + (b[i] - v) * u) }
  alpha(c, a) { c = Float32Array.from(this.col(c)); c[3] *= a; return c }
  linear(x0, y0, x1, y1, stops, pos = null) { const s = this.keep(this.CK.Shader.MakeLinearGradient([x0, y0], [x1, y1], stops.map(c => this.col(c)), pos, this.CK.TileMode.Clamp)); s.key = 'l' + [x0, y0, x1, y1, ...stops.map(c => [...this.col(c)]), pos]; return s }
  radial(x, y, r, stops, pos = null) { const s = this.keep(this.CK.Shader.MakeRadialGradient([x, y], r, stops.map(c => this.col(c)), pos, this.CK.TileMode.Clamp)); s.key = 'r' + [x, y, r, ...stops.map(c => [...this.col(c)]), pos]; return s }
  /** SkSL shader. Uniform values are a flat array in declaration order */
  sksl(name, src, uniforms) {
    const e = this.fx[name] ??= this.CK.RuntimeEffect.Make(src, m => { throw Error(name + ': ' + m) });
    return this.keep(e.makeShader(uniforms));
  }
  /** Set the shared paint. style: colour, shader, or {fill|stroke, w, cap, dash, rough, blur, blend, o}. rough: [step along the edge, how far it strays, seed], for worn print */
  ink(style) {
    const { CK, p } = this;
    let o = style;
    if (typeof style === 'string' || style instanceof Float32Array || typeof style?.delete === 'function') o = { fill: style };
    const c = o.stroke ?? o.fill, sh = typeof c?.delete === 'function';
    p.setShader(sh ? c : null); p.setColor(sh ? CK.BLACK : this.col(c)); 
    p.setAlphaf((sh ? 1 : this.col(c)[3]) * this.a * clamp(o.o ?? 1));
    p.setStyle(o.stroke ? CK.PaintStyle.Stroke : CK.PaintStyle.Fill);
    if (o.stroke) { p.setStrokeWidth(o.w ?? 4); p.setStrokeCap(CK.StrokeCap[o.cap ?? 'Round']); p.setStrokeJoin(CK.StrokeJoin[o.join ?? 'Round']) }
    p.setPathEffect(o.dash ? this.keep(CK.PathEffect.MakeDash(o.dash, o.phase || 0)) : o.rough ? this.keep(CK.PathEffect.MakeDiscrete(o.rough[0], o.rough[1], o.rough[2] || 0)) : null);
    p.setMaskFilter(o.blur ? this.keep(CK.MaskFilter.MakeBlur(CK.BlurStyle.Normal, o.blur, true)) : null);
    p.setBlendMode(CK.BlendMode[o.blend ?? 'SrcOver']);
    return p;
  }
  bg(c) {
    // A gradient field over the whole frame is the dearest thing a film draws, and it rarely changes: paint it once, then copy it
    const m = c?.key && this.a === 1 && this.c.getTotalMatrix?.(), s = m && m[0];
    if (!m || Math.abs(m[4] - s) + Math.abs(m[1]) + Math.abs(m[2]) + Math.abs(m[3]) + Math.abs(m[5]) + Math.abs(m[6]) + Math.abs(m[7]) > 1e-6) return this.c.drawPaint(this.ink(c));
    const { CK } = this, key = c.key + '@' + s; this.fields ??= new Map; let im = this.fields.get(key);
    if (!im) { if (this.fields.size > 11) { const [k0, v] = this.fields.entries().next().value; v.delete(); this.fields.delete(k0) } const f = CK.MakeSurface(Math.ceil(this.w * s), Math.ceil(this.h * s)), q = f.getCanvas(); q.scale(s, s); q.drawPaint(this.ink(c)); f.flush(); im = unpack(CK, f.makeImageSnapshot()); this.fields.set(key, im); f.dispose() }
    this.c.save(); this.c.scale(1 / s, 1 / s); const p = this.ink('#000000'); p.setDither(false); this.c.drawImageOptions(im, 0, 0, CK.FilterMode.Nearest, CK.MipmapMode.None, p); p.setDither(true); this.c.restore();
  }
  /** Shape: SVG string, CK path, {rect:[x,y,w,h,r]}, {circle:[x,y,r]}, {poly:[[x,y]..], open} */
  path(s) {
    const { CK } = this;
    if (typeof s === 'string') return this.keep(CK.Path.MakeFromSVGString(s));
    if (s.toSVGString) return s;
    const b = new CK.PathBuilder;
    if (s.rect) { const [x, y, w, h, r = 0] = s.rect; b.addRRect(CK.RRectXY(CK.XYWHRect(x, y, w, h), r, r)) }
    else if (s.circle) b.addCircle(...s.circle);
    else if (s.poly) { s.poly.forEach((q, i) => i ? b.lineTo(...q) : b.moveTo(...q)); if (!s.open) b.close() }
    return this.keep(b.detachAndDelete());
  }
  draw(shape, style) { this.c.drawPath(this.path(shape), this.ink(style)) }
  /** Draw only the [a,b] fraction of a path's length */
  trim(shape, a, b, style) {
    if (!(b - a >= .001)) return; if (a <= .0001 && b >= .9999) return this.draw(shape, style); const q = this.path(shape).makeTrimmed(clamp(a, 0, .9998), clamp(b, .0001, .9999), false); if (q) this.c.drawPath(this.keep(q), this.ink(style));
  }
  rect(x, y, w, h, r, style) { const { CK } = this; r = Math.min(r || 0, w / 2, h / 2); this.c.drawRRect(CK.RRectXY(CK.XYWHRect(x, y, w, h), r, r), this.ink(style)) }
  box(w, h, r, style) { this.rect(-w / 2, -h / 2, w, h, r, style) }
  /** Many plain rects [x,y,w,h] in one draw call: rows, pixels, grids. */
  rects(list, style) { const { CK } = this, b = new CK.PathBuilder; for (const [x, y, w, h] of list) b.addRect(CK.XYWHRect(x, y, w, h)); this.c.drawPath(this.keep(b.detachAndDelete()), this.ink(style)) }
  disc(x, y, r, style) { if (r > 0) this.c.drawCircle(x, y, r, this.ink(style)) }
  line(x0, y0, x1, y1, style) { this.c.drawLine(x0, y0, x1, y1, this.ink(style)) }
  shadow(x, y, w, h, r, o = {}) { this.rect(x + (o.x || 0), y + (o.y ?? 24), w, h, r, { fill: o.fill ?? '#000000', o: o.o ?? .18, blur: o.blur ?? 30 }) }
  image(name, x, y, w, h) {
    const im = this.images[name] ? this.kept(name) : this.pull(name);
    const { CK, c } = this, m = c.getTotalMatrix(), z = Math.hypot(m[0], m[3]) * w / im.width(), src = [0, 0, im.width(), im.height()], dst = [x, y, x + w, y + h], p = this.ink('#000000'); p.setDither(false);
    if (z > 1.6) c.drawImageRectCubic(im, src, dst, 1 / 3, 1 / 3, p); else if (z > .6) c.drawImageRectOptions(im, src, dst, CK.FilterMode.Linear, CK.MipmapMode.None, p); // near its own size, linear is as sharp and far cheaper
    else c.drawImageRectOptions((this.mips ??= {})[name] ??= im.makeCopyWithDefaultMipmaps(), src, dst, CK.FilterMode.Linear, CK.MipmapMode.Linear, p);
    p.setDither(true);
  }

  /** Frames of a sequence are decoded when first drawn, and the ones not used for longest are let go. A thousand of them would not fit in memory */
  kept(name) { const n = this.reel?.get(name); if (n) { this.reel.delete(name); this.reel.set(name, n) } return this.images[name] }
  pull(name) {
    const b = this.load?.(name), raw = b && this.CK.MakeImageFromEncoded(b); if (!raw) throw Error((b ? 'Cannot decode ' : 'No image ') + name); const im = this.images[name] = unpack(this.CK, raw), n = im.width() * im.height() * 4; this.reel ??= new Map; this.reel.set(name, n); this.held = (this.held || 0) + n;
    for (const [k, v] of this.reel) { if (this.held <= 16e7 || k === name || this.reel.size < 5) break; this.images[k].delete(); this.mips?.[k]?.delete(); delete this.images[k]; if (this.mips) delete this.mips[k]; this.reel.delete(k); this.held -= v } return im;
  }

  /** Image sequence (a Blender layer). u is 0..1 across the sequence. Neighbours are cross-faded so slow motion stays smooth */
  seq(name, u, x, y, w, h) {
    const n = this.seqs?.[name]; if (!n) throw Error('No sequence ' + name); const f = clamp(u) * (n - 1), i = Math.floor(f), a0 = this.a, q = this.trims?.[name]; if (q) { x += q[0] * w; y += q[1] * h; w *= q[2]; h *= q[3] } // empty margins were cut off, the place is kept
    this.image(name + '/' + i, x, y, w, h); if (f - i > .02 && i + 1 < n) { this.a *= f - i; this.image(name + '/' + (i + 1), x, y, w, h); this.a = a0 }
  }

  // ---- type --------------------------------------------------------------
  lay(s, o) { return this.type.lay(s, o) }
  /** Lay out so the painted width equals `width` (and height stays under maxH) */
  fit(s, width, o = {}) {
    const key = JSON.stringify([s, width, o]); this.fits ??= new Map; let z = this.fits.get(key);
    if (!z) { const L = this.lay(s, { ...o, size: 200 }), b = this.inkBounds(L); z = 200 * width / (b[2] - b[0]); if (o.maxH) z = Math.min(z, 200 * o.maxH / (b[3] - b[1])); this.fits.set(key, z) }
    return this.lay(s, { ...o, size: z });
  }
  /** True if the point is inside the painted letters of a layout (layout space). For building words out of things. */
  inside(L, x, y) { return L.g.some(g => { if (g.ch === ' ') return false; const o = this.type.outline(L.font, g.gid, g.ax), s = L.size / o.upem; return o.path.contains((x - g.x) / s, -(y - g.y) / s) }) }
  /** Set a word so its ink exactly fills w by h with the font's own width axis, then scales the remainder. Returns {L, b, sx, sy} */
  fill(s, w, h, o = {}) {
    const key = 'F' + JSON.stringify([s, Math.round(w), Math.round(h), o]); this.fits ??= new Map; let z = this.fits.get(key); if (z) return z;
    const dims = L => { const b = this.inkBounds(L); return [b[2] - b[0], b[3] - b[1]] }, r = this.type.fonts[o.font ?? 'googlesansflex'].axes.wdth;
    const mk = wd => { const q = { ...o, wdth: wd, align: 'l' }, d = dims(this.lay(s, { ...q, size: 200 })); return this.lay(s, { ...q, size: 200 * h / d[1] }) };
    let L; if (r) { let a = r.min, c = r.max; for (let i = 0; i < 9; i++) { const m = (a + c) / 2; dims(mk(m))[0] < w ? a = m : c = m } L = mk(Math.round(a)) } else L = mk(100);
    const b = this.inkBounds(L); if (this.fits.size > 4000) this.fits.clear(); this.fits.set(key, z = { L, b, sx: w / (b[2] - b[0]), sy: h / (b[3] - b[1]) }); return z;
  }
  /** Draw a word filling the box x,y,w,h exactly. each(g) gets g.X, the glyph's centre in the box's own space */
  textIn(s, x, y, w, h, o = {}, each) {
    if (w < 2 || h < 2) return; const { fill, id, read, ...type } = o, { L, b, sx, sy } = this.fill(s, w, h, type);
    this.at({ x: x - b[0] * sx, y: y - b[1] * sy, sx, sy }, () => this.text(L, { fill, id, read }, each && (g => each({ ...g, X: x + (g.cx - b[0]) * sx })))); return L;
  }
  /** Bounds of what the glyphs actually paint, in layout space */
  inkBounds(L) {
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const g of L.g) if (g.ch !== ' ') { const o = this.type.outline(L.font, g.gid, g.ax), k = L.size / o.upem;
      b[0] = Math.min(b[0], g.x + o.b[0] * k); b[2] = Math.max(b[2], g.x + o.b[2] * k); b[1] = Math.min(b[1], g.y - o.b[3] * k); b[3] = Math.max(b[3], g.y - o.b[1] * k) }
    return b;
  }
  /**
   * Draw a layout. each(g) returns a transform for that glyph about its own baseline centre:
   * {x,y,r,s,sx,sy,kx,o,fill,hide, py}. read marks copy the audience must read (checked by the reviewer).
   */
  text(L, o = {}, each) {
    if (typeof L === 'string') L = this.lay(L, o);
    const { c } = this, fill = o.fill ?? '#000000';
    c.save(); c.translate(o.x || 0, o.y || 0);
    const box = this.probe && [1e9, 1e9, -1e9, -1e9]; let seen = 0, n = 0, vis = 0;
    for (const g of L.g) {
      if (g.ch === ' ') continue; n++;
      const f = each ? each(g) || {} : {}; if (f.hide) continue;
      const al = clamp(f.o ?? 1); if (al < .003) continue;
      const q = this.type.outline(L.font, g.gid, f.ax ? { ...g.ax, ...f.ax } : g.ax), k = L.size / q.upem, s = f.s ?? 1, a0 = this.a;
      this.a *= al; c.save();
      c.translate(g.cx + (f.x || 0), g.y + (f.y || 0)); 
      if (f.py) c.translate(0, f.py); if (f.r) c.rotate(f.r, 0, 0); if (f.kx) c.skew(f.kx, 0);
      c.scale(s * (f.sx ?? 1), s * (f.sy ?? 1)); if (f.py) c.translate(0, -f.py);
      c.translate(-g.w / 2, 0);
      if (box) { seen++; vis += this.a; const m = c.getTotalMatrix(); for (const [x, y] of [[q.b[0], q.b[1]], [q.b[2], q.b[1]], [q.b[2], q.b[3]], [q.b[0], q.b[3]]]) {
        const X = x * k, Y = -y * k, w = m[6] * X + m[7] * Y + m[8], u = (m[0] * X + m[1] * Y + m[2]) / w, v = (m[3] * X + m[4] * Y + m[5]) / w;
        box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], v); box[2] = Math.max(box[2], u); box[3] = Math.max(box[3], v) } }
      c.scale(k, -k);
      const st = f.fill ?? fill;
      if (st?.stroke) c.drawPath(q.path, this.ink({ ...st, w: (st.w ?? 4) / k })); else c.drawPath(q.path, this.ink(st?.rough ? { ...st, rough: [st.rough[0] / k, st.rough[1] / k, (st.rough[2] || 0) * 97 + g.i] } : st));
      c.restore(); this.a = a0;
    }
    c.restore();
    if (box && seen) this.probe.push({ kind: 'text', id: o.id ?? L.str, str: L.str, read: o.read || false, box, full: seen === n, alpha: vis / seen, clip: [...this.c.getDeviceClipBounds()], size: L.size, n, font: L.font });
    return L;
  }
  /** One glyph of a layout, in place */
  glyph(L, g, fill) { const { c } = this, q = this.type.outline(L.font, g.gid, g.ax), s = L.size / q.upem; c.save(); c.translate(g.x, g.y); c.scale(s, -s); c.drawPath(q.path, this.ink(fill)); c.restore() }
  /** Tell the reviewer about copy that was drawn glyph by glyph */
  reads(L, { x = 0, y = 0, id, read = true, full = true, alpha = 1 } = {}) {
    if (!this.probe) return; const b = this.inkBounds(L), m = this.c.getTotalMatrix(), p = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([u, v]) => { u += x; v += y; const w = m[6] * u + m[7] * v + m[8]; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w] }), X = p.map(q => q[0]), Y = p.map(q => q[1]);
    this.probe.push({ kind: 'text', id: id ?? L.str, str: L.str, read, box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], full, alpha: alpha * this.a, clip: [...this.c.getDeviceClipBounds()], size: L.size, n: L.g.length, font: L.font });
  }
  /** Report a non-text object to the reviewer (contacts, collisions, off-frame) */
  note(id, box, extra) { if (this.probe) { const m = this.c.getTotalMatrix(), p = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([x, y]) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w] });
    this.probe.push({ kind: 'shape', id, box: [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))], ...extra }) } }
}
