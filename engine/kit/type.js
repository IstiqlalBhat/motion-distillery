// Type as geometry. HarfBuzz shapes the line, every glyph comes back as its own outline,
// at any point on the font's variable axes.
import * as hb from 'harfbuzzjs';

export class Type {
  constructor(CK) { this.CK = CK; this.fonts = {}; this.paths = new Map; this.lines = new Map }
  add(name, bytes) {
    const face = new hb.Face(new hb.Blob(bytes));
    this.fonts[name] = { face, font: new hb.Font(face), upem: face.upem, axes: face.getAxisInfos(), cur: '' };
  }
  _set(name, ax) {
    const f = this.fonts[name];
    if (!f) throw Error(`Font "${name}" is not loaded. Loaded: ${Object.keys(this.fonts)}`);
    const key = Object.keys(f.axes).map(t => {
      const a = f.axes[t], q = t === 'wght' ? 5 : 1;
      return Math.round(Math.min(a.max, Math.max(a.min, ax[t] ?? a.default)) / q) * q;
    }).join();
    if (f.cur !== key) {
      const v = key.split(',');
      f.font.setVariations(Object.keys(f.axes).map((t, i) => new hb.Variation(t, +v[i])));
      f.cur = key;
    }
    return [f, key];
  }
  shape(name, str, ax) {
    const [f, key] = this._set(name, ax), id = name + key + '|' + str;
    let r = this.lines.get(id);
    if (!r) {
      const b = new hb.Buffer; b.addText(str); b.guessSegmentProperties();
      hb.shape(f.font, b, ['liga=0', 'clig=0', 'dlig=0'].map(s => hb.Feature?.fromString?.(s)).filter(Boolean));
      r = b.getGlyphInfosAndPositions().map(g => ({ gid: g.codepoint, c: g.cluster, adv: g.xAdvance / f.upem, ox: g.xOffset / f.upem, key }));
      if (this.lines.size > 6000) this.lines.clear();
      this.lines.set(id, r);
    }
    return r;
  }
  outline(name, gid, ax) {
    const [f, key] = this._set(name, ax), id = name + key + '|' + gid;
    let p = this.paths.get(id);
    if (!p) {
      p = this.CK.Path.MakeFromSVGString(f.font.glyphToPath(gid) || 'M0 0');
      p = { path: p, upem: f.upem, b: p.computeTightBounds() };
      if (this.paths.size > 9000) { for (const q of this.paths.values()) q.path.delete(); this.paths.clear() }
      this.paths.set(id, p);
    }
    return p;
  }
  /** Lay out text. Returns glyph records in local space: baseline of line 0 at y=0, x from 0 (or aligned). */
  lay(str, o = {}) {
    const { font = 'googlesansflex', size = 100, track = -.03, lh = .95, align = 'c', word = 0 } = o;
    const ax = { wght: o.wght ?? 520, wdth: o.wdth ?? 100, opsz: size, ...(o.axes || {}) }; // optical size follows the size unless told otherwise
    const per = o.axisOf; // per-glyph axes: (i, ch) => ({wdth, wght})
    const out = []; let W = 0, i = 0, w = 0;
    const lines = String(str).split('\n');
    lines.forEach((ln, li) => {
      let x = 0; const row = [], chars = [...ln];
      if (per) chars.forEach((ch) => {
        const a = { ...ax, ...per(i, ch, chars.length) }, g = this.shape(font, ch, a)[0];
        row.push({ ch, gid: g.gid, ax: a, x, w: g.adv * size, i, li, word: w }); x += (g.adv + track) * size;
        if (ch === ' ') { w++; x += word * size } i++;
      }); else this.shape(font, ln, ax).forEach(g => {
        const ch = ln[g.c];
        row.push({ ch, gid: g.gid, ax, x: x + g.ox * size, w: g.adv * size, i, li, word: w }); x += (g.adv + track) * size;
        if (ch === ' ') { w++; x += word * size } i++;
      });
      w++;
      const lw = x - track * size; W = Math.max(W, lw);
      row.forEach(g => { g.lw = lw; g.y = li * lh * size; out.push(g) });
    });
    const k = align === 'c' ? .5 : align === 'r' ? 1 : 0;
    out.forEach(g => { g.x -= g.lw * k; g.n = out.length; g.cx = g.x + g.w / 2 });
    return { g: out, w: W, size, font, lines: lines.length, str: String(str), h: (lines.length - 1) * lh * size };
  }
}
