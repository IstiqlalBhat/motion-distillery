// The surface of a star, boiling, with arches of gas thrown over the edge. ca: colour of the gas
// lens: long
vec3 scene(vec2 p){
  vec2 l = line(p); vec3 g = pick(ca, ka, vec3(1., .34, .07)); vec4 b = ball(p); float s = along(); vec3 c = vec3(0);
  float wx = l.x * 6.; vec2 q = vec2(wx, l.y * 16.); float flow = fbm(vec2(q.x * 1.4, q.y * .5 - t * .9) + 1.2 * fbm(q * vec2(.7, .35) - vec2(0, t * .5), 4), 6);
  float veil = ridge(vec2(q.x * 1.1 + fbm(q * .5 + t * .2, 3) * 1.5, q.y * .16 - t * .22), 6); c += g * pow(veil, 3.2) * exp(-max(l.y, 0.) / .1) * 1.5 * smoothstep(-.01, .02, l.y);
  for (int i = 0; i < 5; i++){ float f = float(i), k = hash(vec2(f, 3.)), x0 = i == 0 ? s : -1. + 2. * hash(vec2(f, 8.)), hgt = (i == 0 ? .19 : .05 + .11 * k) * (1. + .05 * sin(t * 2. + f)), wd = .1 + .14 * k; vec2 a = stand(p, x0); a.x += .02 * sin(a.y * 40. + t * 3.) + .03 * (fbm(a * 14. + t * .7, 4) - .5); a.y += .03 * (fbm(a * 11. - t * .5 + 5., 4) - .5);
    float r = length(a / vec2(wd, hgt)); float an = atan(a.y, a.x); float str = ridge(vec2(r * 17. + 1.2 * fbm(vec2(an * 2.5 - t * .8, r * 5. + f), 3), an * 1.1 - t * .9 + f), 4), band = exp(-pow((r - .86) / .17, 2.)); c += mix(g, vec3(1., .72, .36), .3) * pow(str, 3.4) * band * smoothstep(-.02, .012, a.y) * (i == 0 ? 3.6 : 1.9); }
  if (b.w > 0.){ vec3 n = spinX(b.xyz, .25) * 15.; float gr = fbm(n * 1.6 + fbm(n * 1.1 + t * .25, 4) * 2.2 + vec3(0, 0, t * .3), 7), vein = 1. - abs(2. * fbm(n * 2.6 + gr * 2. - t * .2, 5) - 1.); float hot = smoothstep(.42, .78, gr) + .8 * pow(vein, 9.); c = blackbody(clamp(.16 + .62 * hot, 0., 1.)) * mix(vec3(1), g * 1.6, .75) * 1.25; c += g * exp(l.y / .02) * 1.5; float spot = smoothstep(.72, .8, fbm(n * .5 + 3., 3)); c *= 1. - .75 * spot; }
  c += g * exp(-abs(l.y) / .02) * .9 + g * .1 * exp(-max(l.y, 0.) / .22); return c; }
