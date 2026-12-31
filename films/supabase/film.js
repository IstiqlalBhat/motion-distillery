// Supabase. One row. A booking lands in a Postgres table, and everything the product does is done to that same row, until it splits down its middle and is the mark.
import { E, clamp, lerp, span, rnd, clock } from '../../engine/kit/math.js';
import { U, fall, rest, shot, field, cool, lit, flow, corners, guides, lift, pointer, cells } from '../../engine/kit/studio.js';
const { b: B } = clock(112.5), W = 1920, H = 1080, CX = 960, CY = 540; // 32 frames a beat
// ---------- palette ----------
const NIGHT = ['#0F1312', '#141B18'], DAY = ['#F6F8F6', '#D6E6DD'], INK = '#0B1210', PAPER = '#F1F6F3', GREEN = '#3ECF8E', DEEP = '#0B3A26', DIM = '#7F8C86', PLATE = '#1C2321', EDGE = '#2C3632';
const RAMPN = ['#1F7A54', GREEN, '#B4F0D3', PAPER], RAMPD = ['#8FE3BC', '#24A36B', '#12523A', INK], ONG = ['#EFFFF7', '#17623F', '#0F5236', '#06281A'];
const T = { font: 'googlesansflex', wght: 500, wdth: 102, track: -.026 }, S = { ...T, wght: 480, track: -.012, wdth: 100 }, M = { font: 'geistmono', wght: 420, track: -.02, wdth: 100 };
const RW = 80 * U, RH = 9 * U, RR = 1.5 * U, PITCH = 10 * U, X0 = CX - RW / 2, PAD = 3 * U, COL = [0, 30 * U, 47.5 * U], HEAD = 88;
const night = k => field(k, ...NIGHT), day = k => field(k, ...DAY);
const say = (k, s, x, y, size, fill, ty = S, o = {}) => k.text(k.lay(String(s), { ...ty, size, align: 'l', ...(o.ty || {}) }), { x, y, fill, ...o });
const base = size => size * .355; // from the middle of a row to its baseline
let NOW = 0; // film time, set before each frame: the light on the row belongs to the film and carries across cuts
/** The row: a slab of green with light along its top edge. x,y is its left and its middle */
function slab(k, x, y, w, h, { r = RR, glow = .30, a = '#57DDA2', b = '#2FBE80' } = {}) {
  if (glow) k.rect(x + w * .02, y - h / 2 + h * .30, w * .96, h, r, { fill: GREEN, o: glow, blur: Math.min(44, h * .36) });
  k.rect(x, y - h / 2, w, h, r, k.linear(0, y - h / 2, 0, y + h / 2, [a, b])); k.rect(x + 1.5, y - h / 2 + 1.5, w - 3, h - 3, Math.max(0, r - 1.5), { stroke: k.linear(0, y - h / 2, 0, y + h * .1, ['#C9FBE4', '#C9FBE400']), w: 2.4 });
  const q = (NOW / 2.6) % 1, X = lerp(x - 34 * U, x + Math.max(w, 60 * U) + 6 * U, q); k.clip({ rect: [x, y - h / 2, w, h, r] }, () => k.at({ x: X, y, kx: -.35 }, () => k.rect(0, -h / 2 - 2, 28 * U, h + 4, 0, { fill: k.linear(0, 0, 28 * U, 0, ['#E6FFF300', '#E6FFF3', '#E6FFF300']), o: .22 })));
}
const BOOK = ['Nadia', '4 seats', 'Saturday 19:30'];
/** What is written on the row. ages: seconds since each value landed */
const cellsOn = (k, x, y, vals, { size = 52, ages = [9, 9, 9], fill, ramp = ONG, col = COL } = {}) => vals.forEach((s, i) => { const v = ages[i]; if (v < 0 || s === null) return; const L = k.lay(s, { ...T, size, align: 'l' }), f = fall(v, .07); k.at({ x: x + PAD + col[i], y: y + base(size) + size * .11 * f }, () => L.g.forEach((g, j) => g.ch !== ' ' && k.glyph(L, g, fill ?? cool(k, v - j * .012, ramp)))) });
const plain = (k, x, y, w, h, r, dark) => { k.rect(x, y - h / 2, w, h, r, dark ? PLATE : '#FFFFFF'); k.rect(x + .75, y - h / 2 + .75, w - 1.5, h - 1.5, r, { stroke: dark ? EDGE : '#CFDCD5', w: 1.5 }) };

// ---------- 1. a row ----------
const LAND = [0, B, 2 * B], NAMED = 2.5 * B, S1 = 4 * B;
function one(k, t) {
  night(k); const back = rest(t - NAMED + .08, .15, 1.1), pan = lerp(lerp(lerp(17, 41, rest(t - B + .1, .1, .7)), 62, rest(t - 2 * B + .1, .1, .7)), 40, back), cam = lerp(2.3 + .5 * fall(t), .97, back) * (1 + .02 * (S1 - t)), f0 = fall(t, .045); // read along the row, cell by cell, then see that it is one thing
  const go = () => k.at({ x: CX, y: CY, s: cam, px: X0 + pan * U, py: CY }, () => {
    LAND.forEach((a, i) => { if (!i) return; const u = rest(t - a, .16, 1), x = X0 + COL[i]; k.line(x, CY - 70 - 330 * u, x, CY + 70 + 330 * u, { stroke: k.linear(0, CY - 400, 0, CY + 400, ['#3ECF8E00', '#3ECF8E90', '#3ECF8E00']), w: 1.6, o: u * (1 - .65 * span(t, a, a + 1.2)) }) });
    slab(k, X0, CY, RW, RH); for (const i of [1, 2]) if (t >= LAND[i]) k.line(X0 + COL[i], CY - RH / 2 + 3, X0 + COL[i], CY + RH / 2 - 3, { stroke: DEEP, w: 1.5, o: .28 });
    cellsOn(k, X0, CY, BOOK, { ages: LAND.map((a, i) => i ? t - a : 9) });
    if (t > NAMED) lit(k, k.lay('One row', { ...T, size: HEAD }), t - NAMED, { x: CX, y: CY - 132, ramp: RAMPN, id: 'one' });
  }); f0 > .06 ? k.group({ blur: 14 * f0 }, go) : go();
}
// ---------- 2. in a table ----------
const PEOPLE = [['June', '6 seats', 'Friday 20:15'], ['Omar', '2 seats', 'Saturday 18:00'], null, ['Teo', '2 seats', 'Saturday 20:45'], ['Ines', '3 seats', 'Sunday 12:30'], ['Arlo', '5 seats', 'Sunday 13:00']];
function table(k, t) {
  night(k); const u = rest(t, .17, 1.3), s = lerp(.97, .81, u) * (1 - .018 * t), y = lerp(CY, 652, u), z = clamp((t - S1 + .1) / .1) ** 2;
  const go = () => { k.at({ x: CX, y, s, px: CX, py: 0 }, () => {
    [5, 4, 0, 1, 3].forEach(i => { const p = PEOPLE[i], n = i - 2, q = rest(t - .04 * Math.abs(n), .13, 1), Y = n * PITCH * q, o = clamp(q * 1.6); k.at({ o }, () => { plain(k, X0, Y, RW, RH, RR, true); cellsOn(k, X0, Y, p, { fill: '#A9B5AF' }) }) });
    ['name', 'seats', 'time'].forEach((n, i) => k.at({ o: span(t, .25, .5) }, () => say(k, n, X0 + PAD + COL[i], -2.5 * PITCH - 16, 36, DIM)));
    slab(k, X0, 0, RW, RH); for (const i of [1, 2]) k.line(X0 + COL[i], -RH / 2 + 3, X0 + COL[i], RH / 2 - 3, { stroke: DEEP, w: 1.5, o: .28 }); cellsOn(k, X0, 0, BOOK) });
    k.rect(0, 880, W, 200, 0, k.linear(0, 880, 0, H, ['#141B1800', '#141B18']));
    flow(k, [{ s: 'One row', t: -9 }, { s: 'in', t: B * .5 }, { s: 'a full', t: B }, { s: 'Postgres database', t: B * 1.5 }], t, { y: lerp(CY - 132 * .97 + 4, 176, u), size: lerp(HEAD * .97, 84, u), gap: .165, ty: T, ramp: RAMPN, id: 'table' }) };
  z > .02 ? k.group({ blur: 14 * z }, go) : go();
}
// ---------- 3. that is an API ----------
const URL = '/rest/v1/bookings?name=eq.Nadia', TYPE = i => .5 * B + i * .021, SENT = 2 * B, S3 = 5 * B, JS = [['"name":', '"Nadia"'], ['"seats":', '4'], ['"time":', '"Saturday 19:30"']];
function api(k, t) {
  night(k); shot(k, t, S3, { from: 1.5, cx: X0 + 200, cy: 380, soft: 14, drift: -.022 }, () => {
    const y = 432, n = Array.from(URL).filter((_, i) => t >= TYPE(i)).length, sent = t - SENT, pr = Math.exp(-(((sent - .02) / .05) ** 2));
    lit(k, k.lay('is already an API', { ...T, size: HEAD, align: 'l' }), t - .06, { x: X0, y: 292, ramp: RAMPN, id: 'api' });
    k.at({ x: CX, y, s: 1 - .025 * pr, px: CX }, () => { slab(k, X0, 0, RW, RH, { glow: .3 + .3 * decayTo(sent) }); if (n === 0) cellsOn(k, X0, 0, BOOK);
      else { say(k, 'GET', X0 + PAD, 15, 42, '#0B4A30', { ...M, wght: 620 }); const L = say(k, URL.slice(0, n), X0 + PAD + 7.4 * U, 15, 42, '#06281A', M); if (n < URL.length) k.rect(X0 + PAD + 7.4 * U + L.w + 6, -26, 4, 52, 0, '#06281A') } });
    if (sent > 0) { const line = 5.4 * U, top = y + RH / 2 + 6 * U, u = rest(sent, .12, .9); k.line(X0 + 1.5 * U, y + RH / 2 + 12, X0 + 1.5 * U, lerp(y + RH / 2 + 12, top + 4.4 * line, u), { stroke: GREEN, w: 3 });
      say(k, '{', X0 + PAD, top, 46, DIM, M); if (sent > .1) say(k, '}', X0 + PAD, top + 4 * line, 46, DIM, M);
      JS.forEach(([a, b], i) => { const v = sent - (i + 1) * B / 2; if (v < 0) return; const f = fall(v, .08), Y = top + (i + 1) * line, A = k.lay(a, { ...M, size: 46, align: 'l' }), C = k.lay(b + (i < 2 ? ',' : ''), { ...M, size: 46, align: 'l' }); k.at({ y: -22 * f }, () => { k.text(A, { x: X0 + PAD + 2.4 * U, y: Y, fill: '#93A19A' }); k.at({ x: X0 + PAD + 2.4 * U + A.w + 27, y: Y }, () => C.g.forEach((g, j) => g.ch !== ' ' && k.glyph(C, g, cool(k, v - j * .012, RAMPN)))) }) }) }
  });
}
const decayTo = (t, r = 5) => t < 0 ? 0 : Math.exp(-r * t);
// ---------- 4. whose row it is ----------
const TRY = 2 * B, PRESS = 4 * B, S4 = 6 * B, RULE = 'auth.uid() = user_id';
function only(k, t) {
  day(k); shot(k, t, S4, { from: 1.7, soft: 16, drift: -.018 }, () => {
    const y = 560, hit = t - PRESS, no = t - TRY, sq = Math.exp(-(((hit - .02) / .05) ** 2)), denied = no > 0 && t < 3.1 * B, okd = hit >= 0;
    lit(k, k.lay('Only Nadia can change it', { ...T, size: HEAD }), t - .1, { x: CX, y: 330, ramp: RAMPD, id: 'only' });
    k.at({ x: CX, y, s: 1 - .03 * sq, px: CX }, () => { slab(k, X0, 0, RW, RH, { glow: .42 }); for (const i of [1, 2]) k.line(X0 + COL[i], -RH / 2 + 3, X0 + COL[i], RH / 2 - 3, { stroke: DEEP, w: 1.5, o: .28 }); if (hit > -.3) k.rect(X0 + COL[1] + 2, -RH / 2 + 3, COL[2] - COL[1] - 4, RH - 6, 0, { fill: '#D9FBEA', o: .5 * span(hit, -.3, -.1) * (okd ? lerp(1.5, .5, span(hit, 0, .4)) : 1) }); cellsOn(k, X0, 0, [BOOK[0], okd ? '5 seats' : '4 seats', BOOK[2]], { ages: [9, okd ? hit : 9, 9], ramp: ['#1B7A50', '#12613F', '#0F5236', '#06281A'] }) });
    // the policy, and what it answers
    const L = k.lay(RULE, { ...M, size: 40, align: 'l' }), ry = y + RH / 2 + 12 * U, show = t - B; if (show > 0) { const f = rest(show, .1), v = denied ? 'false' : okd ? 'true' : null, A = k.lay('false', { ...M, size: 40, align: 'l' }), tot = L.w + 3 * U + A.w + 3 * U, x = X0; k.line(X0 + PAD, y + RH / 2 + 10, X0 + PAD, lerp(y + RH / 2 + 10, ry - 3.1 * U, f), { stroke: '#8FB8A4', w: 2.5 });
      k.at({ o: clamp(f * 1.4), y: 14 * (1 - f) }, () => { plain(k, x, ry, tot + PAD, 6 * U, U, false); k.text(L, { x: x + PAD, y: ry + 14, fill: '#24322C' }); const vx = x + PAD + L.w + 3 * U; k.line(vx - 1.5 * U, ry - 3 * U + 1, vx - 1.5 * U, ry + 3 * U - 1, { stroke: '#CFDCD5', w: 1.5 }); if (v) k.text(k.lay(v, { ...M, size: 40, align: 'l', wght: 560 }), { x: vx, y: ry + 14, fill: v === 'true' ? '#12834F' : '#7D8983' }) }) }
    const a = rest(t - 1.0 * B, .16, 1.1), b = rest(t - 2.5 * B, .2, 1.2); let px = lerp(1700, 1120, a), py = lerp(1150, 578, a); px = lerp(px, 2160, b); py = lerp(py, 900, b); pointer(k, px, py, { fill: '#6E7B75', label: 'Someone else', ty: S, size: 30, s: 1.1 * (1 - .06 * Math.exp(-(((no - .02) / .05) ** 2))) });
    const c = rest(t - 2.8 * B, .17, 1.1); pointer(k, lerp(1500, X0 + COL[1] + 11 * U, c), lerp(1180, 598, c), { fill: '#0C6B44', label: 'Nadia', ty: S, size: 30, s: 1.1 * (1 - .08 * sq) });
  });
}
// ---------- 5. every screen ----------
const HEAR = [B, 3 * B], TELL = 2.5 * B, S5 = 5 * B, FW = 120 * U;
function live(k, t) {
  day(k); shot(k, t, S5, { from: 1.24, cy: 260, soft: 10 }, () => {
    const x = CX - FW / 2, y = 172, P = cells(x, 366, FW, 420, 3, 1, 3 * U), col = P.map(p => p[0] - x), t20 = t >= TELL, at5 = t >= HEAR[0], late = t >= HEAR[1], time = late ? '20:00' : '19:30', seats = at5 ? '5' : '4', a = t - HEAR[0], b = t - HEAR[1], c5 = r => a < 0 ? INK : cool(k, a, r), c8 = r => b < 0 ? INK : cool(k, b, r);
    P.forEach(([px, py, w], i) => { const cx = px + w / 2, y0 = y + RH / 2, u = rest(t - .1, .14, .9); k.line(cx, y0, cx, lerp(y0, py, u), { stroke: '#A9C6B8', w: 2.5 }); for (const s of [HEAR[0] - .3, HEAR[1] - .24]) { const q = span(t, s, s + (s < 1 ? .3 : .24)); if (q > 0 && q < 1) { const e = lerp(y0, py, q); k.line(cx, Math.max(y0, e - 46), cx, e, { stroke: '#19A469', w: 7 }) } } });
    slab(k, x, y, FW, RH, { glow: .4 }); for (const i of [1, 2]) k.line(x + col[i] - 1.5 * U, y - RH / 2 + 3, x + col[i] - 1.5 * U, y + RH / 2 - 3, { stroke: DEEP, w: 1.5, o: .28 }); cellsOn(k, x, y, ['Nadia', '5 seats', t20 ? 'Saturday 20:00' : BOOK[2]], { ages: [9, t + .02, t20 ? t - TELL : 9], col });
    P.forEach(([px, py, w, h], i) => { const f = fall(t - .06 - i * .05, .13), hot = Math.max(decayTo(a, 4), decayTo(b, 4)); k.at({ y: 60 * f }, () => { lift(k, px, py, w, h, 2 * U, { fill: '#0E3B28', o: .14, d: .9 }); k.rect(px, py, w, h, 2 * U, '#FFFFFF'); k.rect(px + 1.5, py + 1.5, w - 3, h - 3, 2 * U, { stroke: GREEN, w: 3, o: hot }); const L = px + PAD, G = '#8A9891';
      if (i === 0) { say(k, 'Your table', L, py + 72, 34, G); k.text(k.lay(time, { ...T, size: 132, align: 'l' }), { x: L - 6, y: py + 218, fill: c8(RAMPD) }); say(k, 'Saturday, corner table', L, py + 276, 32, INK); k.rect(L, py + h - 96, w - 2 * PAD, 62, 16, '#E3F6EC'); const q = k.lay(`See you then, all ${seats}`, { ...S, size: 31 }); k.text(q, { x: px + w / 2, y: py + h - 54, fill: '#0E6B45' }) }
      if (i === 1) { say(k, 'Front door', L, py + 72, 34, G); [['18:00', 'Omar', '2'], [time, 'Nadia', seats], ['20:45', 'Teo', '2']].forEach((q, j) => { const Y = py + 140 + j * 92, me = j === 1; if (me) k.rect(px + 1.5 * U, Y - 40, w - 3 * U, 80, 16, '#E3F6EC'); say(k, q[0], L, Y + 14, 40, me ? c8(RAMPD) : '#5B6963'); say(k, q[1], L + 150, Y + 14, 40, me ? INK : '#5B6963'); k.text(k.lay(q[2], { ...S, size: 40, align: 'r' }), { x: px + w - PAD, y: Y + 14, fill: me ? c5(RAMPD) : '#5B6963' }) }) }
      if (i === 2) { say(k, 'Kitchen', L, py + 72, 34, G); say(k, 'Table 7', L, py + 142, 50, INK, T); k.text(k.lay(time, { ...S, size: 40, align: 'r' }), { x: px + w - PAD, y: py + 142, fill: c8(RAMPD) }); const s = 74, g = (w - 2 * PAD - 5 * s) / 4; for (let j = 0; j < 5; j++) { const X = L + s / 2 + j * (s + g), on = j < 4 || at5; k.disc(X, py + 236, s / 2 - 1, { stroke: '#C5D3CC', w: 2, dash: on ? null : [5, 7] }); if (on) { k.disc(X, py + 236, s / 2, j < 4 ? '#DCEBE3' : k.mix(GREEN, '#DCEBE3', span(a, .5, 1.4))); k.disc(X, py + 236, s / 2 - 13, { stroke: '#8FB8A4', w: 2 }) } } k.text(k.lay(`${seats} covers`, { ...S, size: 40, align: 'l' }), { x: L, y: py + h - 54, fill: c5(RAMPD) }) } }) });
    lit(k, k.lay('Every screen sees it change', { ...T, size: HEAD }), t - .12, { x: CX, y: 930, ramp: RAMPD, step: .15, id: 'live' });
  });
}
// ---------- 6. the photos too ----------
const OPEN = .5 * B, SHUT = 3.35 * B, S6 = 4 * B, TH = 7 * U;
function photo(k, t) { day(k); const z = clamp((t - S6 + .1) / .1) ** 2, b = 12 * fall(t, .04) + 14 * z; b > .7 ? k.group({ blur: b }, () => picture(k, t)) : picture(k, t) }
function picture(k, t) {
  const o = rest(t - OPEN, .1, .7) * (1 - E.whip(.62, 3)(span(t, SHUT - .16, SHUT + .16))), cam = 1 + .12 * fall(t), x = lerp(CX + (RW / 2 - TH - U) * cam, -16, o), w = lerp(TH * cam, W + 32, o), h = lerp(TH * cam, H + 32, o), r = lerp(U, 0, o), y = CY, s = 1.06 + .10 * fall(t - OPEN, .3, 1.5) - .01 * t;
  k.at({ x: CX, y: CY, s: cam, px: CX, py: CY }, () => { slab(k, X0, CY, RW, RH, { glow: .4 }); cellsOn(k, X0, CY, ['Nadia', '5 seats', 'Sat 20:00']) });
  k.clip({ rect: [x, y - h / 2, w, h, r] }, () => { const zw = Math.max(w, h * 16 / 9) * lerp(2.5, s, o), zh = zw * 9 / 16; k.image('table', x + w / 2 - zw * lerp(.206, .5, o), y - zh * lerp(.799, .5, o), zw, zh); k.rect(x, y - h / 2, w, h, 0, { fill: '#04130C', o: .16 * o }) });
  const v = t - OPEN - .3; if (v > 0 && t < SHUT - .1) { const L = k.lay('Keeps the photos', { ...T, size: 96 }), bx = [CX - L.w / 2 - 3 * U, CY - 5.5 * U, L.w + 6 * U, 11 * U]; k.at({ o: rest(v, .1) }, () => guides(k, [bx], { o: .32 })); lit(k, L, v, { x: CX, y: CY + 33, ramp: ['#7BE8B8', '#C9F9E2', '#FFFFFF', '#FFFFFF'], step: .15, id: 'photos' }) }
}
// ---------- 7. by meaning ----------
const ASK = 'somewhere quiet', KEY = i => .45 * B + i * .034, FIND = 2 * B, S7 = 5 * B;
const NOTES = [['Nadia', 'a corner, if you have one', 0], ['Wren', 'away from the kitchen door', 1], ['Ines', 'my father is hard of hearing', 2], ['Omar', 'two high chairs', -1], ['June', 'birthday cake at nine', -1], ['Teo', 'no nuts, please', -1], ['Arlo', 'arriving by bike', -1], ['Bea', 'one of us is vegan', -1], ['Mina', 'coming from the airport', -1]];
const SCAT = [[352, 560], [1568, 560], [960, 860], [1568, 860], [352, 860], [960, 560], [352, 710], [1568, 710], [960, 710]];
function meaning(k, t) {
  day(k); shot(k, t, S7, { from: 1.32, soft: 12, cy: 420 }, () => {
    const g = t - FIND, u = i => rest(g - .05 * i, .13, 1), n = Array.from(ASK).filter((_, i) => t >= KEY(i)).length, y0 = 352, nw = 40 * U, nh = 6.6 * U;
    lit(k, k.lay('Search by meaning', { ...T, size: HEAD }), t - .05, { x: CX, y: 214, ramp: RAMPD, id: 'meaning' });
    NOTES.map((q, i) => [q, i]).sort((a, b) => a[0][2] - b[0][2]).forEach(([[who, s, rank], i]) => { const [sx, sy] = SCAT[i], hit = rank >= 0, q = hit ? u(rank) : rest(g, .2), bob = 3 * Math.sin(t * 1.5 + i * 2.1) * (1 - (hit ? q : 0)), x = hit ? lerp(sx, CX, q) : sx + (sx - CX) * .46 * q, y = hit ? lerp(sy, y0 + PITCH * (rank + 1) + U, q) : sy, w = hit ? lerp(nw, RW, q) : nw, h = hit ? lerp(nh, RH, q) : nh, size = hit ? lerp(31, 46, q) : 31, me = rank === 0, in_ = rest(t + .10 - i * .012, .12);
      const card = () => k.at({ x, y: y + bob, s: .9 + .1 * in_, o: clamp(in_ * 1.5) * (hit ? 1 : 1 - (sx === CX ? 1 : .45) * q) }, () => { if (me) slab(k, -w / 2, 0, w, h, { glow: .4, r: lerp(U, RR, q) }); else plain(k, -w / 2, 0, w, h, lerp(U, RR, hit ? q : 0), false); const pad = lerp(1.8 * U, PAD, hit ? q : 0), a = k.lay(who, { ...T, size, align: 'l' }); k.text(a, { x: -w / 2 + pad, y: base(size), fill: me ? '#06281A' : INK }); k.text(k.lay(s, { ...S, size, align: 'l' }), { x: -w / 2 + pad + lerp(a.w + 16, 20 * U, hit ? q : 0), y: base(size), fill: me ? '#0C4A31' : '#6A7872' }) }); !hit && q > .05 ? k.group({ blur: 5 * q }, card) : card() });
    lift(k, X0, y0 - RH / 2, RW, RH, RR, { fill: '#0E3B28', o: .16, d: .8 }); k.rect(X0, y0 - RH / 2, RW, RH, RR, '#FFFFFF'); k.rect(X0 + 1.5, y0 - RH / 2 + 1.5, RW - 3, RH - 3, RR, { stroke: GREEN, w: 3 }); const L = k.lay(ASK.slice(0, Math.max(1, n)), { ...T, size: 52, align: 'l' }); if (n) { k.text(L, { x: X0 + PAD, y: y0 + base(52), fill: INK }); k.reads(k.lay(ASK, { ...T, size: 52, align: 'l' }), { x: X0 + PAD, y: y0 + base(52), id: 'ask', full: n === ASK.length }) } if (g < 0 || (t * 2) % 1 < .5) k.rect(X0 + PAD + (n ? L.w + 8 : 0), y0 - 33, 4, 66, 0, '#19A469');
  });
}
// ---------- 8. all of it is one database ----------
const NAMES = ['Database', 'Auth', 'Data APIs', 'Storage', 'Realtime', 'Vector', 'Edge Functions'], FALL = 4 * B, S8 = 6 * B, RH7 = H / 7;
const bits = [
  (k, x, y) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) k.rect(x + j * 78, y - 39 + i * 28, 70, 20, 4, i === 1 ? GREEN : '#38443F') },
  (k, x, y, t) => { for (let i = 0; i < 6; i++) k.disc(x + 26 + i * 50, y, 11, t > i * .07 ? GREEN : '#38443F') },
  (k, x, y) => say(k, '{ "seats": 5 }', x, y + 12, 34, '#A9B5AF', M),
  (k, x, y) => { for (let i = 0; i < 3; i++) k.clip({ rect: [x + i * 106, y - 40, 96, 80, 10] }, () => k.image('table', x + i * 106 + 48 - [99, 381, 99][i], y - [44, 44, 226][i], 480, 270)) },
  (k, x, y, t) => { k.line(x, y, x + 300, y, { stroke: '#38443F', w: 3 }); for (let i = 0; i < 3; i++) { const q = (t * .9 + i / 3) % 1; k.disc(x + 300 * q, y, 9, { fill: GREEN, o: Math.sin(q * Math.PI) }) } },
  (k, x, y, t) => { const P = [[20, 14], [76, -22], [120, 18], [170, -12], [214, 20], [262, -20], [296, 10]]; for (let i = 1; i < 4; i++) k.line(x + P[3][0], y + P[3][1], x + P[i + (i > 2)][0], y + P[i + (i > 2)][1], { stroke: GREEN, w: 2.5 }); P.forEach((p, i) => k.disc(x + p[0], y + p[1], 9, i > 0 && i < 5 ? GREEN : '#4A5852')) },
  (k, x, y) => say(k, 'Deno.serve()', x, y + 12, 34, '#A9B5AF', M)];
function all(k, t) {
  k.bg(NIGHT[0]); const g = t - FALL, c = E.whip(.7, 3)(span(g, -.22, .10)), done = g >= .10;
  if (!done) shot(k, t, 9, { from: 1.0, soft: 0, out: 0, drift: 0 }, () => NAMES.forEach((s, i) => { const a = i * B / 2 - .0001, v = t - a; if (v < 0) return; const y = lerp((i + .5) * RH7, CY, c), h = lerp(RH7, RH, c), f = i ? fall(v, .06) : fall(v, .1), x = lerp(0, X0, c), w = lerp(W, RW, c), hot = decayTo(v, 5), Y = y - (i ? RH7 * f : 0);
    k.rect(x, Y - h / 2, w, h, lerp(0, RR, c), k.mix(k.mix(i % 2 ? '#161C1A' : '#1B2220', GREEN, hot * .9), GREEN, c)); k.at({ o: 1 - clamp(c * 2.5) }, () => { k.at({ y: Y }, () => lit(k, k.lay(s, { ...T, size: 92, align: 'l' }), v, { x: 9 * U, y: base(92), ramp: ['#06281A', '#C9F5E0', PAPER, PAPER], times: [0, 0], dy: 0, sweep: .012, id: 'n' + i, read: 'glance' })); bits[i](k, W - 9 * U - 312, Y, v) }) }));
  else { const v = g - .10; night(k); shot(k, v, 9, { from: 1.0, soft: 0, out: 0, drift: -.012 }, () => { slab(k, X0, CY, RW, RH, { glow: .3 + .35 * decayTo(v, 3) }); lit(k, k.lay('One database', { ...T, size: 64 }), g - .5 * B, { x: CX, y: CY + base(64), ramp: ONG, id: 'onedb' }) }) }
}
// ---------- 9. a weekend ----------
const JOBS = ['Tables', 'Sign-in', 'Photos', 'Live updates'], RUN = i => (1 + i * .75) * B, S9 = 5 * B, LW = 120 * U;
function weekend(k, t) {
  night(k); shot(k, t, S9, { from: 1.0, soft: 0, drift: -.02 }, () => { // the row becomes the first hours of a weekend, then fills it
    const o = rest(t, .1, .8), w = lerp(RW, LW, o), x = CX - w / 2, y = CY, at = w * clamp((t - .625 * B) / (3 * B)), head = Math.max(at, lerp(RW, RH, rest(t, .07, .32))), names = f => ['Saturday', 'Sunday'].forEach((s, i) => say(k, s, x + i * w / 2 + PAD, y + base(48), 48, f, T));
    plain(k, x, y, w, RH, RR, true); k.at({ o }, () => { k.line(CX, y - RH / 2 + 2, CX, y + RH / 2 - 2, { stroke: '#3A4540', w: 2 }); names('#A9B5AF') });
    slab(k, x, y, head, RH, { glow: .34 }); k.clip({ rect: [x, y - RH / 2, head, RH, RR] }, () => { k.line(CX, y - RH / 2 + 3, CX, y + RH / 2 - 3, { stroke: DEEP, w: 1.5, o: .28 }); k.at({ o: span(t, .16, .3) }, () => names('#06281A')) });
    JOBS.forEach((s, i) => { const X = x + w * (1 + 2 * i) / 8, v = t - RUN(i); k.line(X, y + RH / 2 + U, X, y + RH / 2 + 3 * U, { stroke: v > 0 ? GREEN : '#3A4540', w: 3, o }); if (v > 0) { const L = k.lay(s, { ...S, size: 44 }); k.at({ x: X, y: y + RH / 2 + 7 * U + 5 * fall(v, .07) }, () => L.g.forEach((g, j) => g.ch !== ' ' && k.glyph(L, g, cool(k, v - j * .012, RAMPN)))) } });
    lit(k, k.lay('Build in a weekend', { ...T, size: HEAD }), t - .06, { x: CX, y: 372, ramp: RAMPN, step: .16, id: 'weekend' });
  });
}
// ---------- 10. millions ----------
const FLY = .25 * B, S10 = 5 * B, LENS = 1100, CW = 8.32, CH = 1.04, RWW = 8, RHH = .9;
/** A floor of rows under a lens that is shifted, never tilted, so every row stays square to the frame. Drawn as trapezoids, one batch for each depth and each of five strengths */
function millions(k, t) {
  const v = t - FLY, u = rest(v, .5, 3), hgt = lerp(7.6, 19, u) + 1.0 * Math.max(0, v), hor = lerp(-520, 372, rest(v, .36, 2.2)), ry = lerp(CY, 912, rest(v, .4, 2.4)), cz = hgt * LENS / (ry - hor), wt = t - 2 * B, wave = wt < 0 ? -1 : 26 * wt + 60 * wt * wt;
  k.bg(k.linear(0, hor - 330, 0, hor, ['#0F1312', '#122A21', '#23654A'], [0, .62, 1])); k.rect(0, hor, W, H - hor, 0, k.linear(0, hor, 0, H, ['#23654A', '#1E5640', '#0F1B16', '#0C1210'], [0, .15, .26, .6]));
  const near = hgt * LENS / (H - hor), Y = z => hor + hgt * LENS / z, X = (x, z) => CX + x * LENS / z, j0 = Math.floor((near - cz) / CH) - 1;
  for (let j = Math.ceil((hgt * 9 - cz) / CH); j >= j0; j--) { const z0 = Math.max(cz + j * CH - RHH / 2, near * .8), z1 = cz + j * CH + RHH / 2; if (z1 < near * .82) continue; const y0 = Y(z0), y1 = Y(z1), fog = 1 - Math.exp(-(((z0 + z1) / 2 / hgt / 5.2) ** 2)), px = y0 - y1; if (px < .35) continue;
    const cols = Math.ceil((CX * z1 / LENS + 4) / CW), lots = ['', '', '', '', '', '']; for (let i = -cols; i <= cols; i++) { if (i === 0 && j === 0) continue; const xc = i * CW, r = Math.hypot(xc * .55, z0 - cz), a = X(xc - 4, z0), b = X(xc + 4, z0), c = X(xc + 4, z1), d = X(xc - 4, z1); if (Math.max(b, c) < -5 || Math.min(a, d) > W + 5) continue; const w = wave - r, n = w < 0 ? 0 : w < .9 + wave * .05 ? 5 : 1 + Math.floor(rnd(i + 90, j + 90) * 4), q = px > 14 ? Math.min(20, px * .17) : 0;
      lots[n] += q ? `M${a + q} ${y0}L${b - q} ${y0}Q${b} ${y0} ${lerp(b, c, .17)} ${y0 - q}L${lerp(c, b, .17)} ${y1 + q}Q${c} ${y1} ${c - q} ${y1}L${d + q} ${y1}Q${d} ${y1} ${lerp(d, a, .17)} ${y1 + q}L${lerp(a, d, .17)} ${y0 - q}Q${a} ${y0} ${a + q} ${y0}Z` : `M${a} ${y0}L${b} ${y0}L${c} ${y1}L${d} ${y1}Z` }
    lots.forEach((d, n) => d && k.draw(d, k.mix(['#1C2321', '#173A2C', '#1B5A40', '#217750', '#2A9163', '#62D6A3'][n], '#23654A', fog))) }
  k.rect(0, 0, W, H, 0, k.radial(CX, 640, 1250, ['#0A100E00', '#0A100E00', '#0A100EC8'], [0, .42, 1]));
  const s = LENS / cz * RWW / RW, h = RH * (Y(cz - RHH / 2) - Y(cz + RHH / 2)) / (RH * s), yc = (Y(cz - RHH / 2) + Y(cz + RHH / 2)) / 2; k.at({ x: CX, y: yc, s }, () => slab(k, -RW / 2, 0, RW, h, { glow: .5, r: RR * h / RH }));
  if (t > 2 * B - .02) lit(k, k.lay('Scale to millions', { ...T, size: 150, track: -.036, wght: 520 }), wt, { x: CX, y: 236, ramp: RAMPN, step: .18, id: 'millions' });
}
// ---------- 11. where it lives ----------
const MOVE = 1.5 * B, S11 = 4 * B;
function host(k, t) {
  day(k); shot(k, t, S11, { from: 1.4, soft: 14, cy: 560 }, () => {
    const C = cells(CX - LW / 2, 520, LW, RH, 2, 1, 4 * U), u = rest(t - MOVE, .1, .7), g = Math.exp(-(((t - MOVE + .02) / .06) ** 2)); flow(k, [{ s: 'Host it with us', t: -9 }, { s: 'or yourself', t: MOVE }], t, { y: 400, size: HEAD, gap: .165, ty: T, ramp: RAMPD, id: 'host' });
    C.forEach(([x, y, w, h], i) => { k.rect(x, y, w, h, RR, { stroke: '#9DB8AB', w: 2.5, dash: [10, 9] }); const L = k.lay(['supabase.com', 'your own server'][i], { ...S, size: 44 }); k.text(L, { x: x + w / 2, y: y + h + 5.5 * U, fill: k.mix('#8A9891', INK, i ? u : 1 - u) }) });
    const [x, y, w, h] = C[0], X = lerp(x, C[1][0], u); k.at({ x: X + w / 2, y: y + h / 2, s: 1 - .03 * g, px: w / 2 }, () => { slab(k, 0, 0, w, h, { glow: .42 }); cellsOn(k, 0, 0, ['Nadia', '5 seats', '20:00'], { size: 46, col: [0, 20 * U, 40 * U] }) });
    const a = rest(t - .3, .15, .9); pointer(k, lerp(700, X + w - 4.2 * U, a), lerp(1180, y + h * .70, a), { fill: '#0C6B44', s: 1.3 * (1 - .08 * g) });
  });
}
// ---------- 12. the mark ----------
const CUT = B, NAME = 2 * B, GO = 3.5 * B, S12 = 7 * B, BS = 2.05;
/** Half of the bolt as four corners, each with the length its curve cuts from the sides. The other half is the same shape turned half way round */
const HALF = [[21.8, 31.7, 0], [54, -8.86, 13.9], [54.4, 72.29, 0], [-10.44, 72.29, 20.3]], CEN = [54.4, 56.2];
function corner(P) { let d = ''; P.forEach(([x, y, c], i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], n = (q) => { const l = Math.hypot(q[0] - x, q[1] - y) || 1, m = Math.min(c, l * .5); return [x + (q[0] - x) / l * m, y + (q[1] - y) / l * m] }, p = n(a), q = n(b), z = .62; d += `${i ? 'L' : 'M'}${p[0]} ${p[1]}C${lerp(p[0], x, z)} ${lerp(p[1], y, z)} ${lerp(q[0], x, z)} ${lerp(q[1], y, z)} ${q[0]} ${q[1]}` }); return d + 'Z' }
/** u: 0 the row, 1 the bolt. Origin is the point where the two halves meet */
function mark(k, u, s) {
  const w = RW / 2, h = RH / 2, R = [[-w, -h, RR], [0, -h, 0], [0, h, 0], [-w, h, RR]], Q = HALF.map(([x, y, c]) => [(x - CEN[0]) * s, (y - CEN[1]) * s, c * s]), P = R.map((r, i) => r.map((v, j) => lerp(v, Q[i][j], u))), d = corner(P);
  k.at({ r: 180 }, () => k.draw(d, k.linear(-w * (1 - u) - 60 * s * u, 0, 0, 0, [k.mix('#2FBE80', '#3ECF8E', u), k.mix('#2FBE80', '#1F8F5E', u)]))); k.draw(d, k.linear(0, -h - 40 * s * u, 0, h + 16 * s * u, ['#57DDA2', k.mix('#2FBE80', '#3ECF8E', u)]));
}
function end(k, t) {
  k.bg(k.radial(CX, CY - 60, 1200, ['#16201C', '#0D1110'])); const u = rest(t - CUT, .1, .75), go = rest(t - NAME, .12, .9), L = k.lay('supabase', { ...T, size: 168, wght: 540, track: -.045, align: 'l' }), mw = 106 * BS * .82, gap = 3 * U, tot = mw + gap + L.w, cam = 1 + .34 * fall(t) , dr = 1.02 - .012 * t, my = lerp(CY, 470, go);
  const x = lerp(CX, CX - tot / 2 + mw / 2, go), s = lerp(1, .82, go), body = () => k.at({ x: CX, y: CY, s: cam * dr, px: CX, py: CY }, () => {
    k.disc(x, my + 30, 190, { fill: GREEN, o: .16 * u, blur: 90 }); if (t < CUT) { slab(k, X0, CY, RW, RH); k.at({ o: 1 - span(t, CUT - .12, CUT - .02) }, () => cellsOn(k, X0, CY, ['Nadia', '5 seats', 'Saturday 20:00'])) } else k.at({ x, y: my, s }, () => mark(k, u, BS));
    if (go > 0) k.clip({ rect: [x + mw / 2 + gap * .7, 0, W, H] }, () => k.at({ x: x + mw / 2 + gap - 90 * (1 - go), y: my + 53 }, () => lit(k, L, t - NAME, { ramp: RAMPN, times: [0], sweep: .02, dy: 0, id: 'supabase' })));
    const v = t - GO; if (v > 0) { const q = rest(v, .1), D = k.lay('Start your project', { ...T, size: 50 }), w = 44 * U; k.at({ x: CX, y: 770 + 16 * (1 - q), o: clamp(q * 1.5) }, () => { slab(k, -w / 2, 0, w, 7.5 * U, { glow: .26, r: RR }); k.text(D, { y: base(50), fill: '#06281A', id: 'start', read: true }) }); if (v > B / 2) lit(k, k.lay('supabase.com', { ...S, size: 40 }), v - B / 2, { x: CX, y: 906, ramp: ['#1F7A54', '#5FA586', '#8DA79B', '#94A39C'], id: 'url' }) } });
  const f = fall(t, .045); f > .06 ? k.group({ blur: 12 * f }, body) : body();
}

const LIST = [['one', 4, one], ['table', 4, table], ['api', 5, api], ['only', 6, only], ['live', 5, live], ['photo', 4, photo], ['meaning', 5, meaning], ['all', 6, all], ['weekend', 5, weekend], ['millions', 5, millions], ['host', 4, host], ['end', 6, end]];
let c = 0; const shots = LIST.map(([n, d, draw]) => { const s = { name: n, from: Math.max(0, c * B - 1e-6), to: (c + d) * B - 1e-6, draw: (k, t, T) => { NOW = s.from + t; draw(k, t, T) } }; c += d; return s }), F = Object.fromEntries(shots.map(s => [s.name, s.from])), m = (s, t, kind, x = {}) => ({ t: F[s] + t, kind, ...x });
const marks = [...shots.slice(1).map(s => ({ t: s.from, kind: 'cut', shot: s.name })), m('one', 0, 'lay', { n: 0 }), m('one', B, 'lay', { n: 1 }), m('one', 2 * B, 'lay', { n: 2 }), m('one', NAMED, 'word'), m('table', .5 * B, 'word'), m('table', B, 'word'), m('table', 1.5 * B, 'word'), m('table', .04, 'spread'),
  ...Array.from(URL, (_, i) => m('api', TYPE(i), 'keys')), m('api', SENT, 'press'), ...[1, 2, 3].map(i => m('api', SENT + i * B / 2, 'lay', { n: i - 1 })), m('only', B, 'tick'), m('only', TRY, 'deny'), m('only', 3.1 * B, 'tick', { soft: true }), m('only', PRESS, 'press'),
  m('live', HEAR[0], 'chord'), m('live', TELL, 'lay', { n: 2 }), m('live', HEAR[1], 'chord'), m('photo', OPEN, 'open'), m('photo', SHUT, 'shut'), ...Array.from(ASK, (_, i) => m('meaning', KEY(i), 'keys')), ...[0, 1, 2].map(i => m('meaning', FIND + i * .05, 'gather', { n: i, soft: i > 0 })),
  ...NAMES.map((_, i) => m('all', i * B / 2, 'stack', { n: i })), m('all', FALL, 'collapse'), m('all', FALL + .1, 'join', { soft: true }), m('all', FALL + .5 * B, 'word'), ...JOBS.map((_, i) => m('weekend', RUN(i), 'step', { n: i })), m('millions', FLY, 'fly', { soft: true }), m('millions', 2 * B, 'bloom'),
  m('host', MOVE, 'slide'), m('end', CUT, 'split'), m('end', NAME, 'name'), m('end', GO, 'press'), m('end', GO + B / 2, 'word')].sort((a, b) => a.t - b.t).map(q => ({ ...q, t: Math.max(0, +q.t.toFixed(6) - 1e-6) }));
export default { title: 'Supabase: One row', w: W, h: H, fps: 60, dur: +(c * B).toFixed(4), bpm: 112.5, shutter: .5, fonts: ['googlesansflex', 'geistmono'], images: { table: 'art/table.png' }, shots, marks };
