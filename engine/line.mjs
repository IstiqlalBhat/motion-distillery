// What stays while whole pictures are replaced: line.json in the film's folder, chosen from its subject. { "line": [left, middle, right], "why": "…" }, heights in shares of the frame, 0 at the top.
// Or { "line": null, "hold": "…", "why": "…" }, when it is something else than a line: a point, a circle, a light, a gesture. engine/world.py reads the same file.
import fs from 'node:fs'; import path from 'node:path';
/** undefined: not chosen */
export function line(film) {
  const f = path.join(film, 'line.json'); if (!fs.existsSync(f)) return undefined; let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { throw Error('line.json is not JSON') }
  if (j.line === null) { if (!j.hold) throw Error('line.json: without a line, "hold" has to say what stays in every picture instead, and where in the frame'); return { line: null, hold: String(j.hold) } }
  if (!Array.isArray(j.line) || j.line.length !== 3 || !j.line.every(v => typeof v === 'number' && v >= .12 && v <= .88)) throw Error('line.json: "line" is three heights between .12 and .88: left edge, middle, right edge'); return { line: j.line, hold: j.hold && String(j.hold) };
}
const pct = v => Math.round(v * 100) + '%';
/** The composition, for a photographer */
export function compose(l) {
  if (l && !l.line) return `The composition is exact, and the same in every picture of this series: ${l.hold.trim().replace(/[.\s]*$/, '.')} Around it the frame is calm, with one subject and nothing that competes with it.`;
  if (!l) return `The composition is exact. One smooth, shallow arc crosses the whole frame from the left edge to the right edge: it is the upper edge of the subject. Its highest point is in the middle of the width at exactly half the height, and at both sides of the frame it is lower, at two thirds of the height. The subject fills everything below the arc. Above it is only calm, nearly empty space, with no object in it.`;
  const [a, b, c] = l.line, s = (a + c) / 2 - b, how = Math.abs(s) < .03 ? 'It is almost perfectly straight' : s > 0 ? 'It bends upwards in one smooth sweep, without a kink' : 'It hangs in one smooth sweep, like a slack rope, without a kink';
  return `The composition is exact. One clean line crosses the whole frame. It enters at the left edge ${pct(a)} of the way down from the top, passes the middle of the width ${pct(b)} of the way down, and leaves at the right edge ${pct(c)} of the way down. ${how}. It is the strongest shape in the picture: the edge of the subject, or the subject itself running along it. ${l.hold ? l.hold.trim().replace(/[.\s]*$/, '.') + ' ' : ''}One side of the line is calm and nearly empty.`;
}
