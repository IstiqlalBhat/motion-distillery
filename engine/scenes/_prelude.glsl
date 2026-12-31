#version 300 es
precision highp float; precision highp int; out vec4 out_;
// Units: one frame height. A scene is drawn on an arch: (0,0) is its top, y goes up. When the film has a line of its own (line.json), the whole drawing is bent onto it afterwards, so a scene never has to know. u: how far the film's traveller has come, 0 left edge to 1 right edge. t: seconds. seed: a number of your own. ca cb cc: colours from --colours
uniform vec2 res; uniform float T0, U0, dT, dU, seed, frame, grainy, R, W; uniform vec3 C; uniform int many; float t, u; uniform vec3 ca, cb, cc; uniform float ka, kb, kc;
const float PI = 3.14159265;
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030) + seed * .017); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float hash(vec3 p){ p = fract(p * .1031 + seed * .013); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + seed * .011); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + 1.), f.x), f.y); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0,1); return mix(mix(mix(hash(i), hash(i+e.yxx), f.x), mix(hash(i+e.xyx), hash(i+e.yyx), f.x), f.y), mix(mix(hash(i+e.xxy), hash(i+e.yxy), f.x), mix(hash(i+e.xyy), hash(i+e.yyy), f.x), f.y), f.z); }
float fbm(vec2 p, int n){ float a = .5, s = 0., k = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < n; i++){ s += a * noise(p); k += a; p = m * p + 3.7; a *= .5; } return s / k; }
float fbm(vec3 p, int n){ float a = .5, s = 0., k = 0.; for (int i = 0; i < n; i++){ s += a * noise(p); k += a; p = p.yzx * 2.03 + 5.3; a *= .5; } return s / k; }
float ridge(vec2 p, int n){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < n; i++){ float v = 1. - abs(2. * noise(p) - 1.); s += a * v * v; p = m * p + 1.3; a *= .5; } return s; }
/** Nearest and second nearest of scattered points, and which: cells, scales, bubbles */
vec3 cells(vec2 p, float loose){ vec2 i = floor(p), f = fract(p); vec3 r = vec3(9., 9., 0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ vec2 g = vec2(x, y), h = hash2(i + g); float d = length(g + .5 + (h - .5) * loose - f); if (d < r.x) r = vec3(d, r.x, h.x); else if (d < r.y) r.y = d; } return r; }
/** Where a point is against the line: x along it, -1 left edge to 1 right edge, y how far above it */
vec2 line(vec2 p){ vec2 q = p + vec2(0, R); return vec2(atan(q.x, q.y) / asin(W * .5 / R), length(q) - R); }
/** The point on the line at s, and h above it */
vec2 onLine(float s, float h){ float a = s * asin(W * .5 / R); return vec2(sin(a), cos(a)) * (R + h) - vec2(0, R); }
/** Turn p so that the line at s is the ground: x along it, y up, same units */
vec2 stand(vec2 p, float s){ float a = s * asin(W * .5 / R); vec2 q = p - onLine(s, 0.); float c = cos(a), d = sin(a); return vec2(q.x * c - q.y * d, q.x * d + q.y * c); }
float along(){ return u * 2. - 1.; }
/** The body whose edge is the line, as a ball: its normal, z to the camera. w is 0 outside it */
vec4 ball(vec2 p){ vec2 q = (p + vec2(0, R)) / R; float d = dot(q, q); return d < 1. ? vec4(q, sqrt(1. - d), 1.) : vec4(normalize(q), 0., 0.); }
vec3 spinX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); } vec3 spinY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); } vec3 spinZ(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x - s*v.y, s*v.x + c*v.y, v.z); }
float px(){ return 1. / res.y; } float fill(float d){ return clamp(.5 - d / px(), 0., 1.); } float fill(float d, float soft){ return smoothstep(soft, -soft, d); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
vec3 heat(float v){ v = clamp(v, 0., 1.); return clamp(vec3(1.6 * v - .1 + .25 * sin(v * 9.), 1.9 * v * v - .35 * v, .55 * sin(v * 4.2) + .12 + 2.2 * max(0., v - .82)), 0., 1.); }
vec3 hue(float h){ return .5 + .5 * cos(2. * PI * (h + vec3(0., .67, .33))); } vec3 blackbody(float v){ return vec3(pow(v, .55), pow(v, 1.5), pow(v, 3.6)); }
float glow(float d, float r){ return r * r / (d * d + r * r); }
vec3 pick(vec3 c, float on, vec3 d){ return on > .5 ? c : d; }
vec3 scene(vec2 p);
vec2 bend(vec2 p){ float x = clamp(p.x, -.98 * R, .98 * R), v = p.x - C.x; return p + vec2(0, sqrt(R * R - x * x) - R - C.y - sign(C.z) * sqrt(max(C.z * C.z - v * v, 0.))); }
vec3 film(vec3 c, vec2 p, float g){ c = pow(max(c, 0.), vec3(1.28)) * 1.05; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c *= 1. - .16 * dot(p, p) / (W * W * .25 + .25); float l = dot(c, vec3(.3, .59, .11)); vec2 q = gl_FragCoord.xy * 1080. / res.y; float n = 0.; n += hash(vec3(floor(q / 1.15), frame)) + .7 * hash(vec3(floor(q / 2.1), frame + 7.)) - .85; return c + n * g * (.036 + .036 * sin(PI * clamp(l, 0., 1.))); }
void main(){ vec3 c = vec3(0); vec2 p = (gl_FragCoord.xy - .5 * res) / res.y; for (int i = 0; i < many; i++){ float k = (float(i) + .5) / float(many); t = T0 + dT * k; u = U0 + dU * k; vec3 v = scene(bend((gl_FragCoord.xy + (many > 1 ? fract(vec2(.7549, .5698) * float(i + 1)) - .5 : vec2(0)) - .5 * res) / res.y)); c += min(v, vec3(12.)); } t = T0; u = U0; out_ = vec4(film(c / float(many), p, grainy), 1.); }
