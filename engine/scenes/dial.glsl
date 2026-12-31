// An instrument: engraved scale on brushed metal under glass, a needle that moves to u and trembles. ca: face, cb: marks, cc: needle
// lens: macro
// tall: 0.075
vec3 scene(vec2 p){
  vec3 face = pick(ca, ka, vec3(.55, .42, .26)), ink = pick(cb, kb, vec3(.02)), hand = pick(cc, kc, vec3(.85, .1, .04)); vec2 l = line(p); float a = l.x * 1., w = asin(W * .5 / R); vec3 c;
  float br = fbm(vec2(l.x * 5., l.y * 900.), 3) * .5 + .5 * fbm(vec2(l.x * 900., l.y * 5.), 2); float sweep = .55 + .5 * exp(-pow((l.x + .35 - .25 * sin(t * .5)) / .5, 2.)); c = face * (.35 + .75 * br) * sweep * (l.y > 0. ? 1. : .16);
  float ang = l.x * 30.; float id = floor(ang + .5), d = abs(ang - id) / 30. * W * .5; bool big = mod(id, 5.) < .5; float top = big ? .085 : .045, m = fill(max(d - (big ? .0032 : .0014), max(.012 - l.y, l.y - top))); c = mix(c, ink, m * .94);
  c = mix(c, ink, fill(abs(l.y - .012) - .0016)); if (l.y < 0.){ float bev = exp(l.y / .02); c = mix(vec3(.012), vec3(.3, .28, .26) * sweep, bev * .7) ; c += vec3(.6, .62, .65) * exp(-pow((l.y + .045) / .006, 2.)) * exp(-pow((l.x - .3) / .35, 2.)) * .5; c += vec3(.2, .3, .35) * smoothstep(.02, 0., abs(l.y + .16 + .03 * sin(l.x * 3. + 1.))) * .16; }
  c *= 1. - .5 * exp(-abs(l.y) / .004);
  float jit = .004 * sin(t * 31.) * exp(-fract(t) * 3.) + .002 * sin(t * 17.); vec2 q = stand(p, along() + jit); float nd = max(abs(q.x) - mix(.0055, .0012, smoothstep(-.3, .07, q.y)), q.y - .07), sd = max(abs(q.x + .012) - .006, q.y - .06); c *= 1. - .5 * fill(sd, .008); c = mix(c, hand * (.6 + .7 * smoothstep(.004, -.004, q.x)), fill(nd));
  float scr = smoothstep(.985, 1., noise(vec2(p.x * 30. + p.y * 190., p.y * 6.))) ; c += scr * .06; c += vec3(.5, .55, .6) * .05 * smoothstep(.1, .5, fbm(p * 1.3 + vec2(t * .03, 0), 3)) * smoothstep(-.3, .5, p.y + p.x * .4); c = mix(c, c * .55, smoothstep(.12, .5, abs(l.y - .03))); return c; }
