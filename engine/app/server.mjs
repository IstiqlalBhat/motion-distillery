// The studio, for one person. It can start agents, so it answers this machine and its own page, nobody else.
// Served from elsewhere, it needs DISTILL_URL (its public address) and DISTILL_PASSWORD, and lets nobody in without the password.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { make, rework, care, slug, ROOT, PY, film as dir } from '../make.mjs'; import { fresh } from '../stamp.mjs'; import { styles, style, drop } from '../styles.mjs'; import { distill, DESK, LARGEST, MOST, LINKS } from '../distill.mjs'; import { book, versions, back, recover, tidy } from '../notes.mjs'; import { key, keep, forget, signIn, BOX, CHATGPT } from '../openai.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CLI = path.join(ROOT, 'engine/cli.mjs'), jobs = new Map; let seq = 0;
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', wasm: 'application/wasm', ttf: 'font/ttf', json: 'application/json', mp4: 'video/mp4', wav: 'audio/wav', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const json = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f)) } catch { return d } }, time = f => { try { return Math.round(fs.statSync(f).mtimeMs) } catch { return 0 } };
const history = d => { const b = book(d), v = versions(d); return { version: (v.at(-1) || 0) + 1, back: b.back, rounds: b.rounds.slice(-12), versions: v.map(n => { const f = path.join(d, 'versions', String(n)), m = json(path.join(f, 'marks.json'), {}); return { n, dur: m.dur || 0, bpm: m.bpm, shots: m.shots || [], marks: m.marks || [], video: time(path.join(f, 'film.mp4')), score: time(path.join(f, 'score.wav')) } }).filter(x => x.video) } };
function describe(name) {
  const d = dir(name), m = json(path.join(d, 'marks.json')), rep = json(path.join(d, 'review/report.json')), ses = json(path.join(d, 'session.json'), {}); if ((!fs.existsSync(path.join(d, 'film.js')) && !running(name)) || fs.existsSync(path.join(d, '.sample'))) return null; // left by the first images, which shipped an example for the agent
  return { name, title: m?.title || name, dur: m?.dur || 0, bpm: m?.bpm, fps: m?.fps || 60, w: m?.w || 1920, h: m?.h || 1080, shots: m?.shots || [], marks: m?.marks || [], source: time(path.join(d, 'film.js')), video: time(path.join(d, 'film.mp4')), score: time(path.join(d, 'score.wav')), fresh: fresh(d), order: fs.existsSync(path.join(d, 'sound.json')), ...history(d),
    notes: rep?.notes || [], agent: ses.agent, prompt: ses.prompt, job: running(name)?.id };
}
const IN = path.join(DESK, 'in'), clip = id => /^[a-f0-9]{24}$/.test(id) && fs.existsSync(path.join(IN, id)) ? path.join(IN, id) : null;
/** A video goes straight to disk, never through memory. It is deleted when its style is written, or an hour later */
const upload = q => new Promise((ok, no) => {
  fs.mkdirSync(IN, { recursive: true }); for (const f of fs.readdirSync(IN)) if (Date.now() - time(path.join(IN, f)) > 36e5 && !distilling()) fs.rmSync(path.join(IN, f), { force: true }); if (fs.readdirSync(IN).length >= MOST * 3) return no(Error('Too many videos are waiting. Try again in an hour'));
  const id = randomBytes(12).toString('hex'), f = path.join(IN, id), w = fs.createWriteStream(f), big = Error(`That video is larger than ${LARGEST / 1e6} MB`); let n = 0; const fail = e => { w.destroy(); fs.rm(f, { force: true }, () => no(e)) }; if (+q.headers['content-length'] > LARGEST) { q.resume(); return fail(big) }
  q.on('data', d => { n += d.length; if (n > LARGEST) { q.unpipe(w); q.resume(); q.removeAllListeners('data'); fail(big) } }); q.on('aborted', () => fail(Error('The upload stopped'))); w.on('error', fail); w.on('finish', () => ok(id)); q.pipe(w);
});
const distilling = () => [...jobs.values()].find(j => j.kind === 'distill' && !j.end);
const running = n => [...jobs.values()].find(j => j.name === n && !j.end);
const films = () => fs.existsSync(path.join(ROOT, 'films')) ? [...new Set([...fs.readdirSync(path.join(ROOT, 'films'), { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('_')).map(e => e.name)])].map(describe).filter(Boolean).sort((a, b) => Math.max(b.source, b.video) - Math.max(a.source, a.video)) : [];
function job(name, kind, work) {
  if (running(name)) throw Object.assign(Error('This film is already being worked on'), { code: 409 });
  const j = { id: String(++seq), name, kind, lines: [], ears: new Set, stop: new AbortController, end: null }; jobs.set(j.id, j);
  const log = (k, text) => { const l = { k, text, at: Date.now() }; j.lines.push(l); j.ears.forEach(r => r.write(`data: ${JSON.stringify(l)}\n\n`)) };
  work(log, j.stop.signal).then(() => 0, e => log(j.stop.signal.aborted ? 'done' : 'fail', j.stop.signal.aborted ? 'Stopped' : e.message)).then(() => { j.end = Date.now(); j.ears.forEach(r => r.end('event: end\ndata: {}\n\n')); j.ears.clear() }); return j;
}
const cli = (args, what) => (log, signal) => new Promise((ok, no) => {
  log('do', what); let tail = ''; const p = spawn(process.execPath, [CLI, ...args], { cwd: ROOT, detached: process.platform !== 'win32' }); signal.addEventListener('abort', () => { try { process.kill(-p.pid) } catch { p.kill() } });
  const eat = d => { d = String(d); tail = (tail + d).slice(-1500); const m = [...d.matchAll(/(\d+)\/(\d+)\n/g)].pop(); if (m) log('pct', String(m[1] / m[2])) }; p.stdout.on('data', eat); p.stderr.on('data', eat); p.on('error', no); p.on('close', c => c ? no(Error(tail.trim().split('\n').slice(-6).join('\n') || 'Stopped')) : (log('done', args[0] === 'export' ? tail.trim().split('\n').pop() : 'Finished'), ok()));
});
const body = q => new Promise((ok, no) => { let s = ''; q.on('data', d => { s += d; if (s.length > 2e5) { no(Error('Too long')); q.destroy() } }); q.on('end', () => { try { ok(JSON.parse(s || '{}')) } catch { no(Error('Bad request')) } }) });
const pick = (v, list, d) => list.includes(v) ? v : d;
async function api(q, r, url) {
  const send = (c, o) => { r.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)) }, p = url.pathname.split('/').slice(2);
  if (q.method === 'GET' && p[0] === 'state') { if (url.searchParams.has('look')) look(); await known; return send(200, { films: films(), agents: AG, box: BOX, chatgpt: CHATGPT, styles: styles().map(({ id, title, about, own }) => ({ id, title, about, own })), distilling: distilling()?.id, links: LINKS(), sound: { codex: CX, key: !!key(), claude: !!key('claude'), link } }) }
  if (q.method === 'GET' && p[0] === 'films' && p[2] === 'export') { // the container's files are out of reach, so an export leaves as one archive
    const n = String(p[1]), to = pick(p[3], ['hyperframes', 'effectcraft']), d = slug(n) === n && to && path.join(dir(n), 'export', to); if (!d || !fs.existsSync(d)) return send(404, { error: 'No such export' });
    r.writeHead(200, { 'content-type': 'application/gzip', 'content-disposition': `attachment; filename="${n}-${to}.tar.gz"` }); const t = spawn('tar', ['-cz', '-C', path.dirname(d), to], { stdio: ['ignore', 'pipe', 'ignore'] }); t.on('error', () => r.destroy()); t.on('close', c => c && r.destroy()); q.on('close', () => t.kill()); return t.stdout.pipe(r);
  }
  if (p[0] === 'jobs' && p[1]) {
    const j = jobs.get(p[1]); if (!j) return send(404, { error: 'No such job' }); if (q.method === 'DELETE') { j.stop.abort(); return send(200, {}) }
    r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); j.lines.forEach(l => l.k !== 'pct' && r.write(`data: ${JSON.stringify(l)}\n\n`)); if (j.end) return r.end('event: end\ndata: {}\n\n'); j.ears.add(r); q.on('close', () => j.ears.delete(r)); return;
  }
  const who = p[1] === 'claude' ? 'claude' : 'openai'; if (p[0] === 'key' && q.method === 'DELETE') { forget(who); await look(); return send(200, { key: !!key(who) }) }
  if (p[0] === 'styles' && p[1] && q.method === 'DELETE') { drop(p[1]); return send(200, {}) }
  if (p[0] === 'videos' && q.method === 'POST') return send(200, { id: await upload(q) });
  if (q.method !== 'POST') return send(404, { error: 'Not found' }); const b = await body(q), text = String(b.text || '').trim();
  if (p[0] === 'key') { await keep(b.key, who); await look(); return send(200, { key: true }) } // the key goes in and never comes back out
  if (p[0] === 'signin') { if (signing) signing.abort(); const c = signing = new AbortController; link = null; const end = signIn({ signal: c.signal, link: u => link = u }).then(async () => { await look(); return CX }).finally(() => { if (signing === c) { signing = null; link = null } }); return send(200, { codex: await end }) }
  if (p[0] === 'distill') {
    if (distilling()) return send(409, { error: 'Another style is being distilled. Wait for it to finish' }); const from = [b.videos, b.links].map(l => Array.isArray(l) ? l.map(String) : []), files = from[0].map(clip), links = from[1].map(s => s.trim()).filter(Boolean), agent = pick(b.agent, ['claude', 'codex'], 'claude');
    if (files.includes(null)) return send(400, { error: 'A video did not arrive. Add it again' }); if (links.some(l => !/^https?:\/\//i.test(l))) return send(400, { error: 'A link starts with https://' }); // never a path on this machine
    const j = job('_distill', 'distill', (log, signal) => distill(b.title, [...files, ...links], { agent, ...care(agent, b.care), log, signal, uploads: true })); return send(200, { job: j.id });
  }
  if (p[0] === 'make') {
    if (b.style) style(String(b.style));
    if (!text) return send(400, { error: 'Describe the film first' }); const agent = pick(b.agent, ['claude', 'codex'], 'claude'); let name = slug(String(b.name || (text.match(/([a-z0-9-]+)\.(com|ai|dev|org|io|co|app|sh)\b/i)?.[1]) || text.split(/\s+/).slice(0, 5).join(' '))), n = name; for (let i = 2; fs.existsSync(dir(n)); i++) n = `${name}-${i}`;
    const j = job(n, 'make', (log, signal) => make(text, { name: n, agent, ...care(agent, b.care), log, signal, style: b.style ? String(b.style) : undefined, seconds: Math.min(90, Math.max(4, +b.seconds || 20)), size: pick(b.size, ['1920x1080', '1080x1920', '1080x1080'], '1920x1080') })); return send(200, { name: n, job: j.id });
  }
  const name = String(p[1] || ''); if (p[0] !== 'films' || slug(name) !== name || !fs.existsSync(dir(name))) return send(404, { error: 'No such film' });
  if (p[2] === 'back') { if (running(name)) return send(409, { error: 'This film is already being worked on' }); return send(200, { name, version: back(dir(name), Number(b.version)) }) }
  const notes = p[2] === 'note' && tidy(b.notes || [{ text }], json(path.join(dir(name), 'marks.json'))?.dur);
  const j = notes ? job(name, 'note', (log, signal) => rework(notes, { name, agent: pick(b.agent, ['claude', 'codex'], 'claude'), log, signal }))
    : p[2] === 'build' ? job(name, 'build', cli(['build', 'films/' + name], 'Rendering')) : p[2] === 'sound' ? job(name, 'sound', async (log, signal) => { const { compose } = await import('../compose.mjs'); await compose(dir(name), PY, { log, signal }); await cli(['sound', 'films/' + name, '--made'], 'Putting it on the picture')(log, signal) }) : p[2] === 'export' && pick(b.to, ['hyperframes', 'effectcraft']) ? job(name, 'export', cli(['export', 'films/' + name, '--to', b.to], 'Exporting')) : null;
  j ? send(200, { name, job: j.id }) : send(400, { error: 'Nothing to do' });
}
function file(q, r, url) {
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/engine/app/index.html'; const f = path.normalize(path.join(ROOT, p)), rel = path.relative(ROOT, f), okd = ['engine', 'films'].includes(rel.split(path.sep)[0]) && !rel.split(path.sep).some(s => s.startsWith('.')), no = c => { r.writeHead(c); r.end() };
  if (!okd || !fs.existsSync(f) || !fs.statSync(f).isFile() || !fs.realpathSync(f).startsWith(fs.realpathSync(ROOT) + path.sep)) return no(404);
  const n = fs.statSync(f).size, h = { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }, m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
  if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > z) return no(416); r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${n}`, 'content-length': z - a + 1 }); return fs.createReadStream(f, { start: a, end: z }).pipe(r) }
  r.writeHead(200, { ...h, 'content-length': n }); fs.createReadStream(f).pipe(r);
}
let AG = {}, CX = 'none', signing = null, link = null; 
// Asking both programs who is signed in can take many seconds the first time, so another process asks and the studio stays awake
const ASK = `import { signedIn } from ${JSON.stringify(new URL('../openai.mjs', import.meta.url).href)}; import { agents } from ${JSON.stringify(new URL('../make.mjs', import.meta.url).href)}; const c = signedIn(); console.log(JSON.stringify([c, agents(c)]))`;
let known = null; const look = () => known = new Promise(ok => { let s = ''; const p = spawn(process.execPath, ['--input-type=module', '-e', ASK], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => s += d); p.on('error', () => ok()); p.on('close', () => { try { [CX, AG] = JSON.parse(s) } catch { } ok() }) });
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
export function serve(port = 4321) {
  const pub = process.env.DISTILL_URL ? new URL(process.env.DISTILL_URL) : null, pass = process.env.DISTILL_PASSWORD || ''; if (pub && pass.length < 12) { console.error('DISTILL_URL opens the studio to others, so set DISTILL_PASSWORD too, 12 characters or more'); process.exit(1) }
  look(); for (const f of fs.existsSync(path.join(ROOT, 'films')) ? fs.readdirSync(path.join(ROOT, 'films')) : []) try { recover(dir(f)) } catch (e) { console.error(`films/${f}: ${e.message}`) } // a rework the last studio did not finish
  const own = new Set([`127.0.0.1:${port}`, `localhost:${port}`, ...(pub ? [pub.host] : [])]);
  const s = http.createServer((q, r) => {
    if (q.url === '/healthz') { r.writeHead(200); return r.end('ok') }
    if (pass && !same(Buffer.from((q.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString().replace(/^[^:]*:/, ''), pass)) { r.writeHead(401, { 'www-authenticate': 'Basic realm="Distillery"' }); return r.end() }
    const o = q.headers.origin; if (!own.has(q.headers.host) || (o && !own.has(o.replace(/^https?:\/\//, '')))) { r.writeHead(403); return r.end() }
    const url = new URL(q.url, 'http://x'); if (url.pathname.startsWith('/api/')) api(q, r, url).catch(e => { if (!r.headersSent) r.writeHead(e.code === 409 ? 409 : 400, { 'content-type': 'application/json' }); r.end(JSON.stringify({ error: e.message })) }); else try { file(q, r, url) } catch { r.writeHead(400); r.end() }
  });
  s.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try --port ${port + 1}` : e.message); process.exit(1) }); s.listen(port, process.env.DISTILL_HOST || '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { jobs.forEach(j => j.stop.abort()); setTimeout(() => process.exit(0), 150) }); return s;
}
