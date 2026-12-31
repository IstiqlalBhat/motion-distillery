// A planet from orbit at the moment its star comes round the edge. The star is the traveller. ca: ocean, cb: air
// lens: wide
// tall: 0.05
vec3 scene(vec2 p){
  vec2 l = line(p); float s = along(); vec2 star = onLine(s, -.004); vec4 b = ball(p); vec3 air = pick(cb, kb, vec3(.16, .42, 1.)), sea = pick(ca, ka, vec3(.012, .05, .13)); vec3 c = vec3(0);
  float st = hash(floor(p * 420.)); c += step(.9985, st) * vec3(.5, .6, .8) * (st - .9985) * 500. * smoothstep(0., .08, l.y);
  float near = exp(-pow((l.x - s) / .55, 2.)), wide = exp(-pow((l.x - s) / 1.3, 2.));
  if (b.w > 0.){ vec3 n = spinX(spinZ(b.xyz, -s * .1), -.35 - t * .02), q = n * vec3(9., 9., 9.); float w = fbm(q * 1.1 + fbm(q * .8, 4) * 1.6, 7), cl = smoothstep(.47, .78, w), fine = fbm(q * 7. + w * 3., 4); vec3 sun = normalize(vec3(s * .5, .55, -.62)); float d = dot(b.xyz, sun), day = smoothstep(-.03, .32, d + .14 * near);
    vec3 g = mix(sea, vec3(.95, .93, .9) * (.55 + .6 * fine), cl * .93); g += vec3(.05, .035, .015) * smoothstep(.52, .6, fbm(q * .55 + 9., 5)) * (1. - cl); c = g * day * mix(vec3(1.5, .62, .28), vec3(1.25, 1.15, 1.05), smoothstep(.05, .4, day)) * 1.5;
    float town = smoothstep(.74, .9, noise(q * 26.)) * smoothstep(.55, .72, fbm(q * 1.7 + 4., 4)); c += town * (1. - cl) * vec3(1.3, .7, .28) * (1. - day) * .55; c += air * exp(l.y / .035) * (.1 + 1.1 * wide) * .8; c += air * .05 * wide; }
  else { float h = l.y; c += (air * exp(-h / .016) * 1.5 + mix(air, vec3(.9, .35, .1), .7) * exp(-h / .006) * 1.6 + air * .12 * exp(-h / .06)) * (.07 + 1.2 * wide); }
  float d = length(p - star), rays = pow(abs(cos(atan(p.y - star.y, p.x - star.x) * 4. + .4)), 60.) + .6 * pow(abs(cos(atan(p.y - star.y, p.x - star.x) * 7. + 1.)), 90.);
  float up = smoothstep(-.02, .01, l.y); c += vec3(1., .86, .68) * (glow(d, .018) * 6. + glow(d, .09) * .35 + rays * glow(d, .05) * .5) * mix(.35, 1., up); c += vec3(1., .7, .45) * exp(-abs(l.y) / .003) * exp(-pow((l.x - s) / .22, 2.)) * 3.; return c; }
