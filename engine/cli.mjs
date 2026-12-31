#!/usr/bin/env node
import path from 'node:path'; import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { stamp, mark, fresh, drawn, freeze } from './stamp.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [, , cmd, ...argv] = process.argv, o = {}, pos = [], FLAGS = new Set(['made', 'again', 'look', 'sharp', 'beats', 'no-critic', 'draft', 'quiet', 'no-shadow', 'flip', 'moving']);
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) pos.push(a); else if (FLAGS.has(a.slice(2))) o[a.slice(2)] = true; else o[a.slice(2)] = argv[++i] }
const file = pos.shift(), target = f => { if (!f || !fs.existsSync(f)) die(`No film at ${f}`); return fs.statSync(f).isDirectory() ? path.join(f, 'film.js') : f }, die = m => { console.error(m); process.exit(1) };
const PY = process.env.DISTILL_PYTHON || (fs.existsSync(path.join(HERE, '../.venv/bin/python')) ? path.join(HERE, '../.venv/bin/python') : 'python3');
const py = (...a) => { const r = spawnSync(PY, a, { stdio: 'inherit' }); if (r.error) die(`${PY}: ${r.error.message}`); if (r.status) process.exit(r.status) };
const USAGE = `distill <command> films/<name> [options]

  take    films/x site.com …  a product's mark, pictures, fonts, colours and words into films/x/site
  fetch   films/x https://…    saves pictures you found on the web into films/x/site/pictures   --page the page they were on
  find    films/x "moon limb" "tree rings" …   real pictures anyone may use, best first for a film that shares one arc
            --from nasa,wellcome,artic,inaturalist,openverse   --n 12
            --moving: real footage from NASA's films, the best moments first
  world   films/x moon-limb#3 moon   lays a found picture, a file or an address on the shared arc: art/worlds/moon.jpg
            --through "x,y x,y x,y" along the edge you want   --grade rich|none|mono|duo:#dark,#light   --flip   --size 1080x1920
            footage:  --at 41.5 --cut 3 (or --secs 2.4) --speed 2   a moving picture, played by world() from its first frame
  scene   films/x sea harbour  a living picture drawn by code on the same arc. No names: lists the scenes. Your own go in films/x/scenes/*.glsl
            --cut 3: as long as picture 3 of the song (0 is the first, last is the one under the name), its traveller carrying on from picture 2. --way .04,.72: the whole way
            or by hand: --secs 2.4 --u .1,.2 (where its traveller goes, 0 left to 1 right) --colours "#a,#b,#c" --lens macro|long|wide|scope|none --seed 3 --from 0 (seconds already gone) --look: four frames, quickly
  compose films/x              makes the music and sounds that sound.json asks for, and keeps the best takes   --tries 3 --only music   --again: judge and lay the takes that are there once more
  sound   films/x              compose, then put the new sound on the film without drawing it again
  solid   films/x mark.svg     the client's mark, or a .sculta model, in 3D as a transparent sequence   --puff 1 --turn -24,24 --like picture.png --size 800x600 --look
  lift    films/x site/pictures/a.jpg   cuts a product off its plain backdrop, shadow kept: art/a.png
            --name x --outline "x,y x,y …" when its edge is lost   --no-shadow
  music   films/x              score.py alone: writes music.js, before the film exists
  strip   films/x 3.0 3.6      contact sheet of exact instants
            --n 24 --cols 6 --out /tmp/a.jpg   --beats: times are beats   --shot NAME: times start at that shot (default: all of it)
            --crop x,y,w,h: full-size detail   --sharp: no motion blur
  beat    films/x              does the picture move on the music? seconds, no render needed
  marks   films/x              shots and contacts as JSON (--out file)
  probe   films/x              every text box on every frame (--out file)
  score   films/x              marks.json and motion.json, then score.py
  render  films/x              film.mp4   --scale .5 --from 2 --to 4 --crf 14 --jobs 4 --out file
  check   films/x              measured review: review/report.md, cuts.jpg, beats.jpg
            --draft: copy, sizes, reading times, mark and rhythm, before any render
  build   films/x              score, render and check
  study   sheet|read|track|match reference.mp4 ...   take a reference film apart, or compare one with yours
  export  films/x --to hyperframes|effectcraft [--out folder]
  make    "a prompt"           an agent makes the film   --agent claude|codex --name x --seconds 20 --size 1080x1920 --rounds 2 --model m --effort max --no-critic
            with Claude and a signed-in Codex, Claude makes the picture and Codex the sound. --solo: one agent does both
            --style living-pictures   (or name the style in the prompt)
  distill "a name" a.mp4 https://…   takes videos apart and writes their manner down as a style   --agent claude|codex
  styles                       the styles there are
  note    films/x "a change"   the same agent revises it   --at 3.2-5 the part you mean, in seconds. More than one: "3.2-5: too slow" "9-11: the logo is small"
  back    films/x 2            puts version 2 back. What was there is kept as a version too
  app                          the studio, on http://127.0.0.1:4321   --port`;
const talk = (k, s) => console.log(({ do: '·', say: ' ', note: '!', done: '=' })[k] + ' ' + s);
const C = {
  async strip() {
    const { sheet } = await import('./render.mjs'), { open } = await import('./host.mjs'), f = target(file), { film } = await open(f, { scale: .05 }), u = o.beats ? 60 / film.bpm : 1; let z = 0, a = pos[0], b = pos[1];
    if (o.shot) { const s = film.shots.find(s => s.name === o.shot) || die('Shots: ' + film.shots.map(s => s.name).join(', ')); z = s.from; a ??= 0; b ??= (s.to - s.from) / u - 1e-3 } if (a === undefined) die('Give a start and an end, or --shot'); a = z + a * u; b = b === undefined ? a + 1 : z + b * u;
    const n = +(o.n || 24), out = o.out || 'strip.jpg'; await sheet(f, Array.from({ length: n }, (_, i) => a + (b - a) * i / Math.max(1, n - 1)), out, { cols: +(o.cols || 6), width: +(o.width || 1920), blur: !o.sharp, crop: o.crop?.split(',').map(Number) });
    console.log(`${out}: ${n} frames, ${a.toFixed(3)} to ${b.toFixed(3)} s, one every ${((b - a) / Math.max(1, n - 1) * 1000).toFixed(0)} ms, ${o.cols || 6} per row`);
  },
  async beat() { const { open } = await import('./host.mjs'), os = await import('node:os'), f = target(file), { film } = await open(f, { scale: .05 }), sc = 192 / Math.max(film.w, film.h), h = await open(f, { scale: sc }), raw = path.join(os.tmpdir(), `beat-${process.pid}.raw`), fd = fs.openSync(raw, 'w'), n = Math.round(film.dur * film.fps); let len;
    for (let i = 0; i < n; i++) { const b = Buffer.from(h.frame(i / film.fps, { blur: false })); len = b.length; fs.writeSync(fd, b) } fs.closeSync(fd); const w = Math.round(film.w * sc / 2) * 2; const r = spawnSync(PY, [path.join(HERE, 'check.py'), o.draft ? '--draft' : '--beats', path.dirname(f), raw, w, len / 3 / w, ...(o.quiet ? ['quiet'] : [])].map(String), { stdio: 'inherit' }); fs.rmSync(raw, { force: true }); if (r.error) die(`${PY}: ${r.error.message}`); if (r.status) process.exit(r.status) },
  async marks() { const { open, reel } = await import('./host.mjs'), { film: f } = await open(target(file), { scale: .05 }), D = path.dirname(target(file)), sq = Object.entries(f.sequences || {}).map(([n, d]) => { const r = reel(path.join(D, d)); return [n, { files: r.files.map(x => d + '/' + x), trim: r.trim }] });
    const j = JSON.stringify({ title: f.title, mark: f.mark, continuous: !!f.continuous, ...(f.form ? { form: f.form } : {}), ...(f.thread ? { thread: String(f.thread).slice(0, 300) } : {}), dur: f.dur, bpm: f.bpm, fps: f.fps, w: f.w, h: f.h, shots: f.shots.map(({ name, from, to }) => ({ name, from, to })), marks: f.marks || [], ...(sq.length ? { sequences: Object.fromEntries(sq) } : {}) }, null, 1).replace(/"files": \[[^\]]*\]/g, s => s.replace(/\s+/g, ' ')); o.out ? fs.writeFileSync(o.out, j) : console.log(j) },
  async probe() { // every frame's text and shape boxes, for the reviewer
    const { open } = await import('./host.mjs'), h = await open(target(file), { scale: .05 }), out = [];
    for (let f = 0; f < h.frames; f++) out.push(h.probe(f / h.film.fps).map(p => ({ ...p, box: p.box.map(v => +v.toFixed(2)), alpha: +(p.alpha ?? 1).toFixed(2) })));
    fs.writeFileSync(o.out || 'probe.json', JSON.stringify(out));
  },
  async take() { const { take } = await import('./take.mjs'); if (!pos.length) die('Give the film folder, then one or more addresses'); const r = await take(pos, file, PY); console.log(`${r.out}/site.md: ${r.pages} pages, ${r.pictures} pictures, ${r.fonts} fonts. Look at pictures.jpg and screens/`) },
  async fetch() {
    const { grab } = await import('./fetch.mjs'); if (!file || !/^films\/[\w-]+\/?$/.test(path.relative(path.join(HERE, '..'), path.resolve(file)).split(path.sep).join('/'))) die('Give a film folder, films/<name>'); if (!pos.length) die('Give the address of one or more pictures');
    const r = await grab(path.resolve(file), pos, { page: o.page || null }); for (const x of r) console.log(x.error ? `no   ${x.url}: ${x.error}` : `yes  ${path.join(file, 'site', x.file)}`); if (r.every(x => x.error)) process.exit(1);
  },
  async scene() {
    const { bake, scenes, about, place } = await import('./scene.mjs'); if (!file) die('Give a film folder'); const F = path.resolve(file), rel = f => path.relative(process.cwd(), f); if (pos.length < 2) return console.log(Object.entries(scenes(F)).map(([n, f]) => `${n.padEnd(9)} ${about(f)}`).join('\n') + '\nWrite your own in ' + rel(path.join(F, 'scenes')) + '/name.glsl: read engine/scenes/_prelude.glsl and one of these first');
    const [w, h] = (o.size || '1920x1080').split('x').map(Number), n = v => v === undefined ? undefined : Number(v), [scene, name] = pos, src = scenes(F)[scene] ? fs.readFileSync(scenes(F)[scene], 'utf8') : '', lens = o.lens || /^\/\/ lens: (\w+)/m.exec(src)?.[1] || 'long', pair = v => v?.split(',').map(Number), at = o.cut !== undefined ? await place(F, o.cut, pair(o.way)) : {}, u = pair(o.u) || at.u; if (!(w > 99 && h > 99 && w < 4097 && h < 4097) || !['macro', 'long', 'wide', 'scope', 'none'].includes(lens) || (u && (u.length !== 2 || u.some(isNaN)))) die('--size is like 1920x1080, --u is like .1,.2, --lens is macro, long, wide, scope or none'); const [r] = await bake(F, [{ scene, name, secs: n(o.secs) || at.secs || 2, u, from: n(o.from), colours: o.colours, seed: n(o.seed), grain: n(o.grain) ?? (lens === 'none' ? undefined : 0) }], { ...(o.look ? { w: w / 2, h: h / 2, look: 4 } : { w, h }) });
    if (o.look) { py(path.join(HERE, 'world.py'), F, r.dir, name, '--shoot', lens); const out = path.join(F, 'art/worlds/.look', name + '.jpg'); spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(r.dir, '%04d.webp'), '-vf', 'scale=800:-2,tile=2x2', '-frames:v', '1', out], { stdio: 'inherit' }); return console.log(`${rel(out)}: look at it. Then the same without --look`) }
    py(path.join(HERE, 'world.py'), F, name, name, '--size', `${w}x${h}`, '--baked', JSON.stringify({ [name]: { scene, u: u || [.35, .6], lens, tall: +/^\/\/ tall: ([\d.]+)/m.exec(src)?.[1] || 0 } })); console.log(`${rel(F)}/art/worlds/worlds.jpg shows every one so far: look at it`) },
  async find() { const { find, footage } = await import('./find.mjs'); if (!file || !pos.length) die('Give a film folder and what to look for'); let any = 0; if (o.moving) { for (const q of pos) { const r = await footage(path.resolve(file), q, PY, { size: o.size }); any += r.list.length; if (!r.list.length) { console.log(`${q}: no footage found. Plain short words work best`); continue } console.log(`${path.relative(process.cwd(), r.sheet)}: look at it`); r.list.forEach(x => console.log(`  ${r.key}#${x.n}  fits ${x.fits.toFixed(2)}  moves ${x.moves}  ${x.title.slice(0, 70)} at ${x.at} s`)) } if (!any) process.exit(1); return } for (const q of pos) { const r = await find(path.resolve(file), q, PY, { n: +(o.n || 12), from: o.from, size: o.size }); any += r.list.length; for (const e of r.quiet) console.log('! ' + e); if (!r.list.length) { console.log(`${q}: nothing found`); continue } console.log(`${path.relative(process.cwd(), r.sheet)}: look at it`); r.list.forEach((x, i) => console.log(`  ${r.key}#${i + 1}  ${x.fits.toFixed(2)}  ${String(x.title).slice(0, 80)} (${x.from})`)) } if (!any) process.exit(1) },
  async world() { const { world } = await import('./find.mjs'); if (pos.length < 2) die('Give a film folder, a picture and a short name for it'); if (o.cut !== undefined) o.secs ??= (await (await import('./scene.mjs')).place(path.resolve(file), o.cut)).secs; console.log(await world(path.resolve(file), pos[0], pos[1], PY, o)); console.log(`${path.relative(process.cwd(), path.resolve(file))}/art/worlds/worlds.jpg shows every one so far with the arc marked at its sides: look at it`) },
  async solid() { if (file === 'spec') { const S = await import('sculta-3d'); return console.log(pos[0] ? await S.getSpecTopic(pos[0]) : await S.getSpec()) } const { solid } = await import('./solid.mjs'), n = (v, d) => v === undefined ? d : +v, r = await solid(file || die('Give a film folder'), pos[0] || die('Give an SVG of the mark, or a .sculta script'), { name: o.name, w: n(String(o.size || 800).split('x')[0]), h: n(String(o.size || 800).split('x').pop()), frames: n(o.frames, 48), fps: n(o.fps, 30), turn: o.turn ? String(o.turn).split(',').map(Number) : undefined, tilt: n(o.tilt, 6), finish: o.finish, puff: n(o.puff, 0), depth: n(o.depth, .22), like: o.like, preview: !!o.look, log: (k, t) => k === 'pct' || talk(k, t) });
    console.log(`${path.relative(process.cwd(), r.sheet)}: look at it${r.same === null ? '' : `. ${(r.same * 100).toFixed(1)}% of the outline is the same as the picture`}\nParts: ${r.parts.join(', ')}` + (r.frames ? `\nIn the film: sequences: { '${r.name}': 'art/${r.name}' }, then k.seq('${r.name}', u, x, y, w, h)` : '')) },
  async lift() { const src = pos[0] ? [path.join(file, pos[0]), pos[0]].find(f => fs.existsSync(f)) : null; if (!src) die('Give a film folder and a picture'); const out = path.join(file, 'art', (o.name || path.basename(src).replace(/\.\w+$/, '')) + '.png'); py(path.join(HERE, 'lift.py'), src, out, ...(o.outline ? ['--outline', o.outline] : []), ...(o['no-shadow'] ? ['--no-shadow'] : [])) },
  async music() { const d = fs.statSync(file).isDirectory() ? file : path.dirname(file); py(path.join(d, 'score.py')) },
  async photo() { const { photos } = await import('./photo.mjs'), d = fs.existsSync(file || '') ? path.resolve(file) : die('Give a film folder with photos.json in it'), r = await photos(d, PY, { only: pos.join(',') || o.only, look: !!o.look, size: o.size, log: talk }); console.log(r.out); if (r.quiet.length) { console.log('Not made:\n' + r.quiet.join('\n')); process.exitCode = 1 } },
  async compose() { const { compose } = await import('./compose.mjs'), d = fs.existsSync(file || '') ? path.resolve(file) : die('Give a film folder'), b = await compose(d, PY, { log: talk, tries: +(o.tries || 3), only: o.only, again: !!o.again }); console.log(`${path.relative(process.cwd(), d)}/sound: ` + (b.music ? `music ${b.music.score} of 10` : 'no music') + Object.entries(b.sounds).map(([n, v]) => `, ${n} ${v.score}`).join('')) },
  async score() { const D = path.dirname(target(file)); if (!fs.existsSync(path.join(D, 'music.js')) && fs.readFileSync(path.join(D, 'film.js'), 'utf8').includes('music.js')) await C.music();
    const d = path.dirname(target(file)), k = o.out; o.out = path.join(d, 'marks.json'); await C.marks(); o.out = k; if (fs.existsSync(path.join(d, 'music.js'))) { o.quiet = true; await C.beat() } fs.existsSync(path.join(d, 'score.py')) ? py(path.join(d, 'score.py')) : console.log('No score.py: wrote marks.json only') },
  async sound() { // new music and sounds on a film that is already drawn
    const f = target(file), d = path.dirname(f), mp4 = path.join(d, 'film.mp4'), was = drawn(d); if (was && freeze(d)) console.log('The picture keeps the times it was drawn on, in times.js. The new music is in music.js'); if (!o.made) await C.compose(); await C.score(); if (!was) return console.log('The picture has changed since the last render. Run build'); const { whole } = await import('./render.mjs'), frames = whole(mp4), fps = (await (await import('./host.mjs')).open(f, { scale: .05 })).film.fps; // to the length of the picture: cutting to the shorter one loses its last frames
    const t = path.join(d, 'film.new.mp4'), r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-i', path.join(d, 'score.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-af', 'apad', '-t', String(frames / fps), '-movflags', '+faststart', t], { stdio: 'inherit' }); if (r.status) die('ffmpeg could not join the new sound'); fs.renameSync(t, mp4); mark(d); await C.check() },
  async render() {
    const { video } = await import('./render.mjs'), f = target(file), t0 = Date.now(), d = path.dirname(f), out = o.out || path.join(d, 'film.mp4'), au = o.audio || path.join(d, 'score.wav');
    const before = stamp(d), { kept } = await video(f, out, { audio: fs.existsSync(au) ? au : null, scale: +(o.scale || 1), from: +(o.from || 0), to: o.to && +o.to, crf: +(o.crf || 14), jobs: o.jobs ? +o.jobs : undefined, progress: (n, N) => process.stdout.write(process.stdout.isTTY ? `\r${n}/${N}` : `${n}/${N}\n`) });
    if (out === path.join(d, 'film.mp4') && !o.from && !o.to && !o.scale && stamp(d) === before) mark(d);
    console.log(`\n${out} in ${((Date.now() - t0) / 1000).toFixed(0)}s${kept ? `, ${kept} frames kept from the last render` : ""}`);
  },
  async check() { if (o.draft) return C.beat(); py(path.join(HERE, 'check.py'), path.dirname(target(file))) },
  async study() { py(path.join(HERE, 'study.py'), ...process.argv.slice(3)) },
  async build() { await C.score(); await C.render(); await C.check() },
  async export() {
    const d = path.dirname(path.resolve(target(file))), to = o.to; const out = path.resolve(o.out || path.join(d, 'export', to || ''));
    if (to === 'hyperframes') { const { hyperframes } = await import('./backends/hyperframes.mjs'); fs.mkdirSync(out, { recursive: true }); console.log(await hyperframes(target(file), out)) }
    else if (to === 'effectcraft') py(path.join(HERE, 'backends/effectcraft.py'), d, out); else die('--to hyperframes or --to effectcraft');
  },
  async make() { const { make } = await import('./make.mjs'); const r = await make(file || die('Give a prompt'), { ...o, rounds: +(o.rounds ?? 2), critic: !o['no-critic'], log: talk }); console.log(path.relative(process.cwd(), r.dir) + '/film.mp4') },
  async distill() { const { distill } = await import('./distill.mjs'), r = await distill(file || die('Give the style a name, then videos'), pos, { agent: o.agent, model: o.model, effort: o.effort, log: talk }); console.log(`${path.relative(process.cwd(), r.dir)}/STYLE.md. Make a film in it: --style ${r.id}`) },
  async styles() { const { styles } = await import('./styles.mjs'); for (const s of styles()) console.log(`${s.id.padEnd(20)} ${s.about}`) },
  async note() { const { rework } = await import('./make.mjs'), d = path.dirname(path.resolve(target(file))); let s = {}; try { s = JSON.parse(fs.readFileSync(path.join(d, 'session.json'))) } catch { } if (!pos.length) die('Say what to change');
    const R = /^(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?$/, notes = pos.map(p => { const [, w, x] = /^([\d.]+(?:-[\d.]+)?)(?: ?s)?: +(.*)$/s.exec(p) || [, o.at, p], t = R.exec(w || ''); if (w && !t) die('--at is like 3.2-5, in seconds'); return { text: x, ...(t ? { from: +t[1], to: +(t[2] ?? +t[1] + .1) } : {}) } });
    await rework(notes, { name: path.basename(d), agent: o.agent || s.agent || 'claude', log: talk }) },
  async back() { const { back } = await import('./notes.mjs'); console.log(`Version ${pos[0]} is back, as version ${back(path.dirname(path.resolve(target(file))), +pos[0])}`) },
  async app() { const { serve } = await import('./app/server.mjs'); serve(+(o.port || process.env.DISTILL_PORT || 4321)) },
};
if (!C[cmd]) { console.log(USAGE); process.exit(cmd && !/^(-h|--help|help)$/.test(cmd) ? 1 : 0) }
try { await C[cmd]() } catch (e) { die(process.env.DEBUG ? e.stack : e.message) }
if (cmd !== 'app') process.exit(0);
