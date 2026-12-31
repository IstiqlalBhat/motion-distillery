import { spawn, spawnSync, fork } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from './host.mjs'; import { createHash } from 'node:crypto';
const SELF = fileURLToPath(import.meta.url);
const ff = (args, input = true) => spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
const done = p => new Promise((ok, no) => p.on('close', c => c ? no(Error('ffmpeg exit ' + c)) : ok()));
const run = a => done(ff(a, false));
/** How many whole frames a film really holds. Decoded with check, counted without */
export const whole = (f, check) => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', check ? '-count_frames' : '-count_packets', '-show_entries', `stream=${check ? 'nb_read_frames' : 'nb_read_packets'}`, '-of', 'csv=p=0', f], { encoding: 'utf8' }); return r.status || r.stderr ? -1 : parseInt(r.stdout) };

/** Contact sheet of exact instants */
export async function sheet(file, times, out, { cols = 6, width = 1920, blur = true, crop } = {}) {
  const cw = Math.floor(width / cols), h = await open(file, { scale: 1 }), s = crop ? 1 : Math.min(1, cw / h.film.w * 2);
  const r = await open(file, { scale: s }), rows = Math.ceil(times.length / cols), ch = Math.round(crop ? cw * crop[3] / crop[2] : cw * r.H / r.W);
  const p = ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${r.W}x${r.H}`, '-r', '1', '-i', '-', '-vf', `${crop ? `crop=${crop[2]}:${crop[3]}:${crop[0]}:${crop[1]},` : ""}scale=${cw}:${ch}:flags=area,tile=${cols}x${rows}:padding=2:color=0x808080`, '-frames:v', '1', '-q:v', '2', out]);
  for (const t of times) { const b = Buffer.from(r.frame(t, { blur })); if (!p.stdin.write(b)) await new Promise(o => p.stdin.once('drain', o)) }
  p.stdin.end(); await done(p);
}

export async function video(file, out, { audio, scale = 1, jobs = Math.max(1, os.cpus().length), crf = 14, from = 0, to, progress = () => { } } = {}) {
  const h = await open(file, { scale: .1 }), N = h.frames, a = Math.round(from * h.film.fps), z = to ? Math.round(to * h.film.fps) : N;
  // Finished chunks are kept and found again by what they show, so a second render only draws what changed. engine/cell.mjs repeats this folder name: change both
  const tmp = path.join(path.dirname(SELF), '../work/cache', createHash('sha1').update(path.resolve(file)).digest('hex').slice(0, 10), `${scale}-${crf}`), used = new Set; fs.mkdirSync(tmp, { recursive: true }); const size = 24, chunks = []; for (let i = a; i < z; i += size) chunks.push([i, Math.min(z, i + size)]);
  let count = 0, kept = 0; const names = [];
  const todo = chunks.map((c, i) => ({ i, c, tries: 0 }));
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok, no) => {
    const start = () => { // a worker that dies gives its chunk back and is replaced, so one bad allocation does not lose the render
      let now = null; const w = fork(SELF, ['--worker', path.resolve(file), String(scale), String(crf)], { stdio: 'inherit' }), feed = () => (now = todo.shift()) ? w.send({ i: now.i, c: now.c, tmp }) : w.send('stop');
      w.on('message', m => { if (m.ready) return feed(); used.add(m.key + '.mp4'); names[m.i] = m.key; count += m.n; kept += m.kept ? m.n : 0; now = null; progress(count, z - a); feed() });
      w.on('exit', c => { if (!c) return ok(); if (!now || ++now.tries > 2) return no(Error(now ? `The renderer failed three times on frames ${now.c[0]} to ${now.c[1]}` : 'The renderer could not start')); todo.unshift(now); start() });
    }; start();
  })));
  fs.writeFileSync(tmp + '/list.txt', chunks.map((_, i) => `file '${tmp}/${names[i]}.mp4'`).join('\n'));
  const A = audio ? ['-ss', String(from), '-i', audio] : [];
  await run(['-f', 'concat', '-safe', '0', '-i', tmp + '/list.txt', ...A, '-map', '0:v', ...(audio ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '256k'] : []), '-c:v', 'copy', '-t', String((z - a) / h.film.fps), '-movflags', '+faststart', out]); const got = whole(out); if (got !== z - a) throw Error(`The film has ${got} frames, not ${z - a}. Render again`);
  if (!from && !to) for (const f of fs.readdirSync(tmp)) if (!used.has(f)) fs.rmSync(path.join(tmp, f));
  return { frames: z - a, kept };
}

if (process.argv[2] === '--worker') {
  const [, , , file, scale, crf] = process.argv, h = await open(file, { scale: +scale }), small = await open(file, { scale: .25 }), fps = h.film.fps;
  const drawn = createHash('sha1').update(fs.readFileSync(new URL('./kit/stage.js', import.meta.url))).digest('hex');
  // A mark or a border only changes pixels where the shutter stops at it: at a step in a continuous film, at any mark or cut in the others. Moving the rest redraws nothing
  const oneTake = !!h.film.continuous, edge = (f, s) => [f - Math.round(s.from * fps), Math.round(s.to * fps) - f].map(d => Math.min(d, 2)).join();
  const keyOf = c => { const q = createHash('sha1').update(drawn + scale + crf); for (let f = Math.max(0, c[0] - 1); f < Math.min(h.frames, c[1] + 1); f++) { const s = h.shotAt(f / fps + 1e-6); q.update(small.frame(f / fps, { blur: false })).update(`${s.shutter ?? h.film.shutter} ${s.samples ?? h.film.samples} ${oneTake ? '' : edge(f, s)}`) } for (const m of h.film.marks || []) if ((!oneTake || m.step) && m.t > (c[0] - 1) / fps && m.t < (c[1] + 1) / fps) q.update((m.t - c[0] / fps).toFixed(4)); return q.digest('hex').slice(0, 20) };
  process.on('message', async m => {
    if (m === 'stop') return process.exit(0);
    const key = keyOf(m.c), dst = `${m.tmp}/${key}.mp4`, n = m.c[1] - m.c[0], part = `${m.tmp}/${m.i}.${process.pid}.part.mp4`; if (fs.existsSync(dst)) { if (whole(dst, true) === n) return process.send({ i: m.i, key, n, kept: true }); fs.rmSync(dst) } // a damaged chunk is drawn again
    const p = ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${h.W}x${h.H}`, '-r', String(h.film.fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-threads', '1', '-crf', crf, '-pix_fmt', 'yuv420p',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '60000', part]);
    for (let f = m.c[0]; f < m.c[1]; f++) { const b = Buffer.from(h.frame(f / h.film.fps)); if (!p.stdin.write(b)) await new Promise(o => p.stdin.once('drain', o)) }
    p.stdin.end(); await done(p); if (whole(part, true) !== n) throw Error(`Chunk ${m.i} came out damaged`); fs.renameSync(part, dst); process.send({ i: m.i, key, n });
  });
  process.send({ ready: 1 });
}
