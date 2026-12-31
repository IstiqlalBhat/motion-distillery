// The smallest whole film: 14 seconds, one take, one carrier. Read it for how the parts join, not for how it looks.
// A dot is a caret, writes a line, becomes the button, is pressed, runs along a track, and ends as the full stop.
import { clamp, lerp } from '../../../engine/kit/math.js';
import { U, cue, glide, carrier, carry, as, view, ground, written, passes, rest } from '../../../engine/kit/studio.js';
import music from './music.js';
const c = cue(music), INK = '#17201C', ACCENT = '#D9502E', RAMP = ['#F0A48F', ACCENT, '#7A2A17', INK], ty = { font: 'googlesansflex', wght: 520, track: -.03, align: 'l' };

// ---------- when, on the song ----------
const T = { write: c.bar(0, 1), wrote: c.bar(1), button: c.at('press'), press: c.at('press', 2), leave: c.on(c.at('press', 2.5), .13), run: c.at('press', 3), hush: c.at('hush'), name: c.at('name') };
// ---------- where, in one world ----------
const ASK = 'Start with one dot', BTN = [2350, 0], ROW = 1040, LX = 2050, LW = 1500, END = [LX + LW + 900, ROW];
const m = { ask: 1000, end: 700 };                                  // widths, measured in setup() once the fonts are in
const SET = [5, 6, 8, 9].map(b => c.at('press', b));                                       // when the dot sets each bar down: on the beat, so where it stands follows from the dot's own path

const dot = carrier([
  [0, as.dot(-120, 0, 60)],
  [c.on(T.write, .1) - .2, as.caret(-14, -34, 120), .07],
  [T.write, as.caret(() => m.ask + 16, -34, 120), 0, T.wrote - T.write],                // even: it writes at one speed
  [c.on(T.button), as.pill(...BTN, 300, 116), .11],
  [T.leave, as.dot(LX, ROW, 22), .1],
  [T.run, as.dot(LX + LW, ROW, 22), 0, T.hush - T.run + 1.4],
  [c.on(T.name, .12), as.dot(() => END[0] + m.end / 2 + 24, ROW - 13, 13), .12],
], { presses: [T.press] });
// the camera shares the carrier's clock, so the dot holds its place on screen while the world goes by
const cx = glide([[0, 0], [T.write, () => m.ask / 2, 0, T.wrote - T.write + .4], [c.on(T.button, .13), BTN[0], .13], [T.leave, LX + 420, .13], [T.run, LX + LW - 300, 0, T.hush - T.run + 1.4], [c.on(T.name, .13), END[0], .13]]);
const cy = glide([[0, 0], [T.leave, ROW, .13]]), cz = glide([[0, .45], [T.write, -.05, 0, 1.4], [c.on(T.button, .13), .3, .13], [T.leave, -.12, .13], [c.on(T.name, .13), .1, .13], [T.name + .5, .02, 0, 3]]);
const cam = t => ({ x: cx(t), y: cy(t), z: cz(t) });

function world(k, t) {
  k.bg('#EDEBE4'); const b = dot(t), C = cam(t), X = q => dot(q).x;
  view(k, C, () => {
    ground(k, t, C, { fill: INK, density: .14, base: .1, quiet: [[-60, -150, m.ask + 120, 240, 0, T.button], [END[0] - 520, ROW - 160, 1040, 300, T.name - .3, 99]] });
    // the line is written by the caret and wiped by the button leaving
    if (t < T.press) written(k, k.lay(ASK, { ...ty, size: 128 }), t, { ramp: RAMP, id: ASK, wrote: x => passes(X, x, T.write, T.wrote), wiped: x => T.button + .1 * (x / m.ask) });
    // four bars grow behind the dot as it passes
    SET.forEach((at, i) => { const u = rest(t - at, .12), h = [220, 340, 280, 460][i]; if (u > 0) k.rect(X(at) - 90, ROW - 40 - h * u, 180, h * u, U, { fill: i === 3 ? ACCENT : INK, o: 1 - rest(t - T.name - .1, .1) }) });
    if (t > T.run - .3 && t < T.name + .5) k.line(LX, ROW, Math.max(LX, b.x), ROW, { stroke: INK, w: 4, o: .25 * (1 - rest(t - T.name, .1)) });
    const L = k.lay('End on it', { ...ty, size: 150 }); written(k, L, t, { x: END[0] - m.end / 2, y: ROW, ramp: RAMP, id: 'End on it', wrote: x => passes(X, x, T.name - .5, T.name + 1) });
    carry(k, b, ACCENT, () => b.is.pill > .3 && k.text('Draw', { ...ty, size: 52, align: 'c', y: 18, fill: k.alpha('#FFFFFF', clamp(b.is.pill * 3 - 2)), id: 'Draw', read: 'glance' }));
  });
}
const draw = (k, t, now) => world(k, now), ends = music.sections.map(s => s.to);
export default {
  title: 'One dot', mark: false, w: 1920, h: 1080, fps: 60, dur: music.dur, bpm: music.bpm, continuous: true, fonts: ['googlesansflex'],
  setup(k) { m.ask = k.lay(ASK, { ...ty, size: 128 }).w; m.end = k.lay('End on it', { ...ty, size: 150 }).w;
    return { marks: [{ t: T.write, kind: 'keys', dur: T.wrote - T.write }, { t: T.button, kind: 'land' }, { t: T.press, kind: 'click' }, ...SET.map(t => ({ t, kind: 'pop' })), { t: T.name, kind: 'land' }] } },
  shots: music.sections.map((s, i) => ({ name: s.name, from: s.from, to: ends[i], draw })),
};
