import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open } from '../engine/host.mjs'; import { slug, make, ROOT } from '../engine/make.mjs';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'distill-test-')), K = path.join(ROOT, 'engine/kit/math.js'), CLI = path.join(ROOT, 'engine/cli.mjs');
const film = (name, draw, more = '') => { const f = path.join(T, name + '.mjs'); fs.writeFileSync(f, `import { span } from ${JSON.stringify('file://' + K)};\nexport default { title:'T', w:640, h:360, fps:60, dur:1, bpm:120, fonts:['anybody','robotoflex'], shots:[{name:'a',from:0,to:1,draw(k,t){${draw}}}], ${more} }`); return f };
const px = (b, w, x, y) => [...b.slice((y * w + x) * 3, (y * w + x) * 3 + 3)];
test.after(() => fs.rmSync(T, { recursive: true, force: true }));

test('the same instant gives the same pixels, whatever was drawn before', async () => {
  const f = path.join(ROOT, 'skills/motion-director/example/film.js'), a = await open(f, { scale: .2 }), one = Buffer.from(a.frame(3.37)); a.frame(9); a.frame(.5); assert.ok(one.equals(Buffer.from(a.frame(3.37))));
});
test('a finished line stays on screen', async () => {
  const h = await open(film('trim', `k.bg('#000000'); k.trim({poly:[[50,180],[590,180]],open:true},0,1,{stroke:'#ffffff',w:20})`)); assert.deepEqual(px(h.frame(.5), 640, 320, 180), [255, 255, 255]);
});
test('textIn paints exactly the box it is given', async () => {
  const h = await open(film('fill', `k.bg('#000000'); k.textIn('HIM',100,80,400,200,{font:'robotoflex',wght:900,fill:'#ffffff',read:true})`)), [b] = h.probe(.5).filter(p => p.kind === 'text').map(p => p.box); [100, 80, 500, 280].forEach((v, i) => assert.ok(Math.abs(b[i] - v) < 1.5, `${b}`));
});
test('the shutter blurs movement but never across a contact', async () => {
  const body = `k.bg('#000000'); if (t >= .5) k.rect(0,0,640,360,0,'#ffffff')`, a = await open(film('ghost', body)), b = await open(film('clean', body, `marks:[{t:.5,kind:'hit'}]`)), grey = h => [29, 30, 31].map(f => px(h.frame(f / 60), 640, 9, 9)[0]).filter(v => v > 0 && v < 255).length;
  assert.equal(grey(b), 0); assert.ok(grey(a) > 0);
});
test('names are safe folder names', () => { assert.equal(slug('https://www.Supa base.com/../x'), 'supa-base-com-x'); assert.equal(slug('../../'), 'film') });

process.env.DISTILL_CODEX = '/nowhere/codex'; process.env.DISTILL_HOME = path.join(T, 'nohome'); // never the real account
process.env.DISTILL_CELL = '0'; // the stand-in agent lives in /tmp, which a walled run cannot see. The walls have their own test
const bin = path.join(T, 'bin'), src = `const s=k.lay('hey',{size:180});k.bg(t<.5?'#ff3b1f':'#111111');k.text(s,{x:320+Math.sin(t*9)*6,y:230,fill:'#ffffff',read:true})`;
fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2),n=${JSON.stringify('zz-harness-test')},d='films/'+n; if(a[0]==='--version'){console.log('test');process.exit()}
let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{const say=o=>console.log(JSON.stringify(o)),critic=/JSON only/.test(p);fs.appendFileSync(process.env.FAKE_LOG,JSON.stringify({critic,resume:a.includes('--resume'),p})+'\\n');
if(!critic){fs.writeFileSync(d+'/film.js',\`export default {title:'Hey',\${process.env.FAKE_BAD&&!a.includes('--resume')?'':'mark:false,'}w:640,h:360,fps:60,dur:1,bpm:120,fonts:['googlesansflex'],shots:[{name:'a',from:0,to:1,draw(k,t){${src}}}],marks:[{t:0,kind:'hit'},{t:.5,kind:'hit'}]}\`);
fs.writeFileSync(d+'/score.py',"import sys;sys.path.insert(0,'engine')\\nfrom audio.synth import *\\ns=Session(1,bpm=120)\\n[s.add('drums',kick(),at=x,gain=.9) for x in (0,.5)]\\ns.master('"+d+"/score.wav')\\n")}
say({type:'assistant',session_id:'s1',message:{content:[{type:'text',text:'working'},{type:'tool_use',name:'Bash',input:{command:'node engine/cli.mjs strip films/x'}}]}});say({type:'result',session_id:'s1',result:critic?'{"about":"hey","bored":"","notes":[{"shot":"row 1","problem":"small word","change":"fill the frame"}]}':'done'})})`); fs.chmodSync(path.join(bin, 'claude'), 0o755);
const plainBin = path.join(T, 'bin-plain'); fs.cpSync(bin, plainBin, { recursive: true }); // later tests put another stand-in in bin
test('the harness builds, measures, asks for a second opinion and sends the notes back', { skip: process.platform === 'win32' }, async () => {
  const d = path.join(ROOT, 'films/zz-harness-test'), log = path.join(T, 'log'), lines = [], P = process.env.PATH; process.env.PATH = bin + ':' + P; process.env.FAKE_LOG = log;
  try {
    const r = await make('say hey', { name: 'zz-harness-test', rounds: 1, log: (k, s) => lines.push(k + ' ' + s) }), calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(r.ok, true); assert.deepEqual(calls.map(c => [c.critic, c.resume]), [[false, false], [true, false], [false, true]]); assert.match(calls[2].p, /small word → fill the frame/); assert.ok(lines.includes('do Looking at frames')); assert.ok(fs.existsSync(d + '/film.mp4')); assert.ok(fs.existsSync(d + '/review/report.json'));
    await assert.rejects(make('again', { name: 'zz-harness-test' }), /already exists/);
  } finally { process.env.PATH = P; fs.rmSync(d, { recursive: true, force: true }) }
});
test('what the check finds before a render goes back to the agent, and only the fixed film is rendered', { skip: process.platform === 'win32' }, async () => {
  const n = 'zz-harness-test', d = path.join(ROOT, 'films', n), log = path.join(T, 'log2'), lines = [], P = process.env.PATH; process.env.PATH = bin + ':' + P; process.env.FAKE_LOG = log; process.env.FAKE_BAD = '1';
  try {
    const r = await make('say hey', { name: n, rounds: 1, critic: false, log: (k, s) => lines.push(k + ' ' + s) }), calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(r.ok, true); assert.match(calls[1].p, /before rendering it and found this/); assert.ok(calls[1].resume); assert.equal(lines.filter(l => l === 'do Rendering').length, 1); assert.ok(lines.indexOf('do Checking before the render') < lines.indexOf('do Rendering'));
  } finally { process.env.PATH = P; delete process.env.FAKE_BAD; fs.rmSync(d, { recursive: true, force: true }) }
});
test('a run sees its own film and no other', { skip: process.platform !== 'linux' || spawnSync('bwrap', ['--dev-bind', '/', '/', 'true']).status !== 0 }, () => {
  const mine = path.join(ROOT, 'films/zz-mine'), other = path.join(ROOT, 'films/zz-other'), home = fs.mkdtempSync(path.join(os.homedir(), '.zz-cell-')), env = { ...process.env, DISTILL_CELL: '1', DISTILL_HOME: home, CLAUDE_CONFIG_DIR: home + '/claude', CODEX_HOME: home + '/codex' };
  try {
    for (const d of [mine, other]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(d + '/PLAN.md', 'the idea of ' + path.basename(d)) } fs.mkdirSync(home + '/claude/projects/-app', { recursive: true }); fs.writeFileSync(home + '/claude/projects/-app/old.jsonl', 'said for another film'); fs.mkdirSync(home + '/talks/zz-other', { recursive: true });
    const look = `ls films; cat films/zz-mine/PLAN.md films/zz-other/PLAN.md; ls ${home}/claude/projects ${home}/talks; echo kept > ${home}/claude/projects/talk; echo new > films/zz-mine/new`;
    const go = () => spawnSync(process.execPath, ['--input-type=module', '-e', `import { cell } from './engine/cell.mjs'; import { spawnSync } from 'node:child_process'; const c = cell('zz-mine', 'sh', ['-c', ${JSON.stringify(look)}]); process.stdout.write(spawnSync(c.cmd, c.args).stdout)`], { cwd: ROOT, env }).stdout.toString();
    const a = go(); assert.match(a, /the idea of zz-mine/); assert.doesNotMatch(a, /zz-other|supabase|-app/); assert.ok(fs.existsSync(mine + '/new')); assert.match(go(), /^talk$/m); assert.ok(!fs.existsSync(home + '/claude/projects/talk'));
    fs.mkdirSync(mine + '/versions/1', { recursive: true }); fs.writeFileSync(mine + '/versions/1/sound.json', 'the old tune'); const left = away => spawnSync(process.execPath, ['--input-type=module', '-e', `import { cell } from './engine/cell.mjs'; import { spawnSync } from 'node:child_process'; const c = cell('zz-mine', 'sh', ['-c', 'cat films/zz-mine/versions/1/sound.json films/zz-mine/PLAN.md'], ${JSON.stringify(away)}); process.stdout.write(spawnSync(c.cmd, c.args).stdout)`], { cwd: ROOT, env }).stdout.toString(); assert.match(left([]), /the old tune/); assert.equal(left(['versions', 'feedback']), 'the idea of zz-mine'); assert.ok(fs.existsSync(mine + '/versions/1/sound.json')); // its own conversation is there the next time, and nobody else's
  } finally { for (const d of [mine, other, home]) fs.rmSync(d, { recursive: true, force: true }) }
});
test('the studio answers only itself and serves only films and engine', async () => {
  const port = 4391, p = spawn(process.execPath, [CLI, 'app', '--port', port]); await new Promise(o => p.stdout.once('data', o)); const u = `http://127.0.0.1:${port}`;
  try {
    assert.equal((await fetch(u + '/')).status, 200); assert.ok((await (await fetch(u + '/api/state')).json()).films.some(f => f.name === 'supabase')); assert.equal((await fetch(u + '/api/make', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{"text":"x"}' })).status, 403);
    for (const x of ['/package.json', '/films/..%2fpackage.json', '/.git/config', '/films/..%2f..%2f..%2fetc/passwd']) assert.equal((await fetch(u + x)).status, 404, x); const r = await fetch(u + '/films/supabase/film.js', { headers: { range: 'bytes=0-9' } }); assert.equal(r.status, 206); assert.equal((await r.text()).length, 10);
    assert.equal(spawnSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--noproxy', '127.0.0.1', '-H', 'Host: evil.example', u + '/api/state']).stdout.toString(), '403');
  } finally { p.kill() }
});
test('the reviewer catches empty copy and lets plain copy through', () => {
  const r = spawnSync(process.env.DISTILL_PYTHON || (fs.existsSync(path.join(ROOT, '.venv/bin/python')) ? path.join(ROOT, '.venv/bin/python') : 'python3'), ['-c', `import sys;sys.path.insert(0,'engine')
from check import words
out=[];say=lambda lv,t,what,fix:out.append(what)
bad=['Supercharge your workflow','01 — Overview','LIVE','Fast \\U0001F680',"It's not just a database"];good=['Build in a weekend','Every project is a full','Realtime','$5,000 budget','supabase.com']
for s in bad: n=len(out); words([dict(text=s,t=0)],{},say); assert len(out)>n,s
n=len(out); [words([dict(text=s,t=0)],{},say) for s in good]; assert len(out)==n,out[n:]`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
});
test('a one-take curve never jumps in place or speed, and a line is written as it is passed', async () => {
  const { glide, passes } = await import('../engine/kit/studio.js'), x = glide([[0, 0], [1, 1000, .1], [1.15, 300, .1], [1.3, 900, .2]]), h = 1 / 960; let v = 0;
  for (let t = .9; t < 3; t += h) { const w = (x(t + h) - x(t)) / h; assert.ok(Math.abs(w - v) < 2500, `speed jumps at ${t}`); v = w } assert.ok(Math.abs(x(6) - 900) < .01);
  const y = glide([[0, 0], [1, 1000, .1]]), t = passes(y, 400, 1, 3); assert.ok(Math.abs(y(t) - 400) < .1); assert.equal(passes(y, 1200, 1, 3), Infinity);
});
test('the example is one take: no border between scenes replaces the picture', async () => {
  const h = await open(path.join(ROOT, 'skills/motion-director/example/film.js'), { scale: .1 }), f = h.film; assert.ok(f.continuous);
  for (const s of f.shots.slice(1)) { const a = Buffer.from(h.frame(s.from - 1 / 60, { blur: false })), b = h.frame(s.from + 1e-4, { blur: false }); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); assert.ok(d / a.length < 14, `${s.name} replaces the picture (${(d / a.length).toFixed(1)})`) }
});
const python = process.env.DISTILL_PYTHON || (fs.existsSync(path.join(ROOT, '.venv/bin/python')) ? path.join(ROOT, '.venv/bin/python') : 'python3');
test('a song is the same every time, builds, and hands the film its beats in whole frames', async () => {
  const d = path.join(T, 'song'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'marks.json'), JSON.stringify({ marks: [{ t: 2, kind: 'click' }, { t: 3, kind: 'nothing-known' }, { t: 4, kind: 'tick', mute: true }] }));
  const r = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine/audio')
from band import *
def go():
    s=Song(${JSON.stringify(d)},feel='sunny',key='Eb',bpm=111,form=[('a',1,0),('b',2,3),('c',1,'end')]);s.play();s.map();s.foley();s.finish();return (s.here/'score.wav').read_bytes()
a=go();assert a==go()
for f in FEELS:
    s=Song(${JSON.stringify(d)},feel=f,form=[('a',4,2)]);assert abs(s.b*60-round(s.b*60))<1e-9,f
    for v in s.voices: assert max(v)-min(v)<=12 and all(40<n<84 for n in v),(f,v)
import scipy.io.wavfile as w
sr,x=w.read(s.here/'score.wav');x=x.astype(float);m=json.loads((s.here/'music.js').read_text().split('export default ')[1].rstrip(';\\n'));e=lambda q:20*np.log10(np.sqrt((x[int(q['from']*sr):int(q['to']*sr)]**2).mean()))
assert e(m['sections'][1])-e(m['sections'][0])>4`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  const { cue, glide } = await import('../engine/kit/studio.js'), music = (await import('file://' + path.join(d, 'music.js'))).default, c = cue(music), t = c.at('b', 1), x = glide([[0, 0], [c.on(t, .12), 900, .12]]), v = u => x(u + 1e-3) - x(u - 1e-3);
  assert.ok(Math.abs(c.at('b') - c.bar(1)) < 1e-5); assert.throws(() => c.at('z')); assert.ok(v(t) > v(t - .02) && v(t) > v(t + .02)); assert.ok(Math.abs(c.next(c.bar(1) + .01, 2) - c.bar(1, .5)) < 1e-9);
});
test('taking a site saves its mark, font, colours and words', async t => {
  const http = await import('node:http'), font = fs.readFileSync(path.join(ROOT, 'engine/fonts/geist.ttf')), page = `<title>Shop</title><style>@font-face{font-family:Own;src:url(/own.ttf)}:root{--ink:#0F3B2E}a{color:inherit}body{margin:0;font-family:Own;color:var(--ink);background:#F6DC7A}</style><header><a href="/"><svg class="logo" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="currentColor"/></svg></a></header><h1>Try on clothes</h1><button>Start</button>`;
  const s = http.createServer((q, r) => q.url === '/' ? r.end(page) : q.url === '/own.ttf' ? r.writeHead(200, { 'content-type': 'font/ttf' }).end(font) : r.writeHead(404).end()); await new Promise(o => s.listen(0, '127.0.0.1', o)); const { take } = await import('../engine/take.mjs'), d = path.join(T, 'shop');
  try { await take([`http://127.0.0.1:${s.address().port}/`], d, python, () => { }) } catch (e) { if (/Install Google Chrome/.test(e.message)) return t.skip(e.message); throw e } finally { s.closeAllConnections(); s.close() }
  const j = JSON.parse(fs.readFileSync(path.join(d, 'site/site.json'))), p = j.pages[0]; assert.equal(p.ground[0][0], '#F6DC7A'); assert.equal(p.ink[0][0], '#0F3B2E'); assert.ok(p.copy.some(c => c.role === 'heading' && c.text === 'Try on clothes')); assert.equal(j.fonts[0].family, 'Geist'); assert.match(fs.readFileSync(path.join(d, 'site/pictures', p.marks[0].file), 'utf8'), /rgb\(15, 59, 46\)/);
});
test('locking a film to beats puts its pinned moments there without a jump in speed', async () => {
  const { lock } = await import('../engine/kit/studio.js'), { warp, back, dur } = lock([[0, 0], [1.1, 2], [1.9, 4], [4, 9]], .5); assert.equal(dur, 4.5); let v = null;
  for (const [a, b] of [[1.1, 1], [1.9, 2], [4, 4.5]]) { assert.ok(Math.abs(warp(b) - a) < 1e-9); assert.ok(Math.abs(back(a) - b) < 1e-3) }
  for (let t = .01; t < 4.4; t += .002) { const w = (warp(t + .001) - warp(t)) / .001; assert.ok(w > 0); if (v) assert.ok(Math.abs(w - v) < .05, `speed jumps at ${t}`); v = w } assert.throws(() => lock([[0, 0], [2, 2], [1, 4]], .5));
});
test('a sound on the right is heard on the right, and the picture never pumps the band', () => {
  const d = path.join(T, 'ride'); fs.mkdirSync(d, { recursive: true }); const n = 60 * 8, amount = Array.from({ length: n }, (_, i) => Math.floor(i / 60) % 2), z = amount.map(() => 0);
  fs.writeFileSync(path.join(d, 'marks.json'), '{"marks":[{"t":1,"kind":"click"}]}'); fs.writeFileSync(path.join(d, 'motion.json'), JSON.stringify({ fps: 60, amount, x: z, y: z, zoom: z, peaks: [{ t: 1, strength: 5 }] }));
  const r = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine/audio');sys.path.insert(0,'engine')
from band import *
import space
s=space.Space(SR);s.put(np.random.default_rng(0).normal(size=SR)*.1,0,(80,0,1));y=s.ears();assert y[:,1].std()>1.6*y[:,0].std()
s=space.Space(SR);s.put(np.random.default_rng(0).normal(size=SR)*.1,0,(0,0,1));y=s.ears();assert abs(y[:,1].std()/y[:,0].std()-1)<.01
q=Song(${JSON.stringify(d)},feel='house',bpm=120,form=[('a',4,2)]);q.play();q.foley();q.finish()
import scipy.io.wavfile as w
a=w.read(q.here/'score.wav')[1];(q.here/'motion.json').unlink();q=Song(q.here,feel='house',bpm=120,form=[('a',4,2)]);q.play();q.foley();q.finish();assert (np.abs(a-w.read(q.here/'score.wav')[1].astype(int))<=1).all()`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
});
test('an even move keeps one speed between soft ends', async () => {
  const { glide } = await import('../engine/kit/studio.js'), x = glide([[0, 0], [1, 100, 0, 2]]), v = t => (x(t + .01) - x(t - .01)) / .02; assert.equal(x(1), 0); assert.equal(x(3), 100); assert.ok(Math.abs(v(1.6) - v(2.4)) < 1e-6); assert.ok(v(1.05) < v(1.6) / 2);
});
test('a gradient that changes every frame does not eat memory', async () => {
  const h = await open(film('sky', `k.bg(k.linear(0,0,0,360,['#'+Math.round(t*6e5).toString(16).padStart(6,'0'),'#ffffff']))`), { scale: 2 }), size = () => h.CK.HEAPU8.length; for (let i = 0; i < 20; i++) h.frame(i / 60, { blur: false }); const a = size(); for (let i = 20; i < 59; i++) h.frame(i / 60, { blur: false }); assert.equal(size(), a);
});
test('a worker that dies is replaced and the render still finishes', async () => {
  const { video } = await import('../engine/render.mjs'), flag = path.join(T, 'died'), f = path.join(T, 'dies.mjs'), out = path.join(T, 'dies.mp4');
  fs.writeFileSync(f, `import fs from 'node:fs'; export default { title:'d', w:320, h:180, fps:60, dur:1, bpm:120, shots:[{ name:'a', from:0, to:1, draw(k,t){ if (process.argv[2]==='--worker' && t>.5 && !fs.existsSync(${JSON.stringify(flag)})) { fs.writeFileSync(${JSON.stringify(flag)},''); process.exit(3) } k.bg('#'+Math.round(t*99+100)+'000') } }] };`);
  await video(f, out, { jobs: 2 }); assert.ok(fs.existsSync(flag)); assert.equal(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout.trim(), '60');
  const { createHash } = await import('node:crypto'), dir = path.join(ROOT, 'work/cache', createHash('sha1').update(path.resolve(f)).digest('hex').slice(0, 10), '1-14'), one = fs.readdirSync(dir).find(x => x.endsWith('.mp4')); fs.truncateSync(path.join(dir, one), 900); await video(f, out, { jobs: 2 }); const { whole } = await import('../engine/render.mjs'); assert.equal(whole(out, true), 60); // a damaged chunk is found and drawn again
});
test('compose orders each sound, sends a weak take back with the reason, keeps the best, and the film plays it', { skip: process.platform === 'win32' }, async () => {
  const http = await import('node:http'), d = path.join(T, 'film-c'), log = path.join(T, 'asked'), home = path.join(T, 'home'), fake = path.join(T, 'fakecodex'); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(T, 'mk.py'), `import sys;sys.path.insert(0,'engine/audio')\nfrom band import *\ns=Song('${T}',feel='house',bpm=120,form=[('open',2,0),('up',2,3),('name',1,'end')],tail=2.)\ns.play();s.finish('${T}/good.wav')\nimport synth\nx=np.zeros((SR,2));x[4800:]=hit('wood')[:SR-4800] if len(hit('wood'))>=SR-4800 else np.vstack([hit('wood'),np.zeros((SR-4800-len(hit('wood')),2))]);synth._write('${T}/tap.wav',x*.8)\nsynth._write('${T}/bad.wav',np.random.default_rng(0).normal(size=(12*SR,2))*.0005)`); const mk = spawnSync(python, [path.join(T, 'mk.py')], { cwd: ROOT, encoding: 'utf8' }); assert.equal(mk.status, 0, mk.stderr);
  fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2); if(a[0]==='login'){console.log('Logged in using ChatGPT');process.exit(process.env.OPENAI_API_KEY?1:0)}
let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(p)+'\\n');const n=fs.readFileSync(${JSON.stringify(log)},'utf8').split('\\n').filter(l=>l.includes('beats per minute')).length;
const music=p.includes('beats per minute'); if(music||(p.includes('hush')&&p.includes('plays one short'))) fs.copyFileSync(music&&n>1?${JSON.stringify(T + '/good.wav')}:${JSON.stringify(T + '/bad.wav')},'take.wav'); else console.log(JSON.stringify({type:'item.completed',item:{type:'mcp_tool_call',result:{content:[{type:'resource_link',mimeType:'audio/wav',name:'x.wav',_meta:{download_url:process.env.FAKE_URL}}]}}}))})`, { mode: 0o755 });
  const seen = [], s = http.createServer((q, r) => { let b = ''; q.on('data', x => b += x).on('end', () => { seen.push([q.url, q.headers.authorization, b.length]); if (q.url.startsWith('/models')) return r.writeHead(q.headers.authorization === 'Bearer sk-' + 'a'.repeat(30) ? 200 : 401).end('{}'); r.end(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: b.includes('A clack') ? '{"score":4,"wrong":["It sits on top"],"ask":""}' : '{"score":9,"wrong":[],"ask":""}' }] }] })) }) }); await new Promise(o => s.listen(0, '127.0.0.1', o));
  const put = { DISTILL_CODEX: fake, DISTILL_HOME: home, DISTILL_OPENAI_URL: `http://127.0.0.1:${s.address().port}`, FAKE_URL: 'https://127.0.0.1:1/none', OPENAI_API_KEY: '' };
  fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify({ music: { prompt: 'Warm piano', bpm: 120, form: [['open', 2, 0], ['up', 2, 3], ['name', 1, 'end']] }, sounds: [{ name: 'tap', seen: 'the hand', prompt: 'A tap', for: ['click'], seconds: 1 }, { name: 'faint', seen: 'the hand', prompt: 'A hush', for: ['tick'], seconds: 1 }, { name: 'clack', seen: 'the hand', prompt: 'A clack', for: ['land'], seconds: 1 }] })); fs.writeFileSync(path.join(d, 'marks.json'), '{"marks":[{"t":1,"kind":"click"}]}');
  const js = `import { keep, key } from './engine/openai.mjs'; import { compose } from './engine/compose.mjs'; import fs from 'node:fs'; const real = fetch; globalThis.fetch = (u, o) => String(u).startsWith('https://127') ? Promise.resolve(new Response(fs.readFileSync(${JSON.stringify(T + '/tap.wav')}))) : real(u, o);
    let no = ''; await keep('sk-' + 'b'.repeat(30)).catch(e => no = e.message); await keep('sk-' + 'a'.repeat(30)); const said = []; const b = await compose(${JSON.stringify(d)}, ${JSON.stringify(python)}, { tries: 2, log: (k, x) => said.push(x) }); console.log(JSON.stringify({ no, b, said }))`;
  const run = await new Promise(ok => { const p = spawn(process.execPath, ['--input-type=module', '-e', js], { cwd: ROOT, env: { ...process.env, ...put } }); let o = '', e = ''; p.stdout.on('data', x => o += x); p.stderr.on('data', x => e += x); p.on('close', c => ok({ c, o, e })) }); s.closeAllConnections(); s.close();
  assert.equal(run.c, 0, run.e); const { no, b, said } = JSON.parse(run.o); assert.match(no, /did not accept/); assert.equal(b.music.take, 2); assert.ok(b.sounds.tap.score > 8); assert.ok(!b.sounds.clack && fs.readFileSync(log, 'utf8').includes('from this music plays one short soft gesture')); assert.equal(b.sounds.faint.take, 2); assert.ok(said.some(x => /clack.*Left out/.test(x))); // silence is answered by a note from the band; what still sticks out is dropped const asked = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l)), again = asked.filter(p => p.includes('beats per minute'))[1]; assert.match(again, /much bigger/);
  assert.equal(fs.statSync(path.join(home, 'openai.key')).mode & 0o777, 0o600); assert.ok(!run.o.includes('aaaaaa') && !JSON.stringify(said).includes('sk-'));
  const r = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine/audio')\nfrom band import *\ns=Track('${d}');s.play();s.map();s.foley();s.finish()\nassert abs(s.dur-10)<.01`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
});
test('the studio keeps the key to itself and signs in through Codex', { skip: process.platform === 'win32' }, async () => {
  const http = await import('node:http'), home = path.join(T, 'home2'), on = path.join(T, 'on'), fake = path.join(T, 'logincodex'), good = 'sk-' + 'q'.repeat(30); fs.writeFileSync(fake, `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2).join(' '),f=${JSON.stringify(on)};if(a==='login status'){if(fs.existsSync(f)){console.log('Logged in using ChatGPT')}else{console.log('Not logged in');process.exit(1)}}else if(a==='login'){console.log('open https://auth.openai.com/oauth/x');setTimeout(()=>fs.writeFileSync(f,''),600)}else console.log('codex 1')`, { mode: 0o755 });
  const s = http.createServer((q, r) => r.writeHead(q.headers.authorization === 'Bearer ' + good ? 200 : 401).end('{}')); await new Promise(o => s.listen(0, '127.0.0.1', o)); const port = 4392, p = spawn(process.execPath, [CLI, 'app', '--port', port], { env: { ...process.env, DISTILL_CODEX: fake, DISTILL_HOME: home, OPENAI_API_KEY: '', DISTILL_OPENAI_URL: `http://127.0.0.1:${s.address().port}` } }); await new Promise(o => p.stdout.once('data', o)); const u = `http://127.0.0.1:${port}/api/`, state = async () => (await (await fetch(u + 'state')).json()).sound, post = (a, b) => fetch(u + a, { method: 'POST', body: JSON.stringify(b) });
  try {
    assert.deepEqual(await state(), { codex: 'out', key: false, claude: false, link: null }); const end = post('signin', {}); await new Promise(o => setTimeout(o, 350)); assert.match((await state()).link.url, /^https:\/\/auth\.openai\.com/); assert.equal((await (await end).json()).codex, 'chatgpt'); assert.equal((await state()).codex, 'chatgpt');
    assert.notEqual((await post('key', { key: 'sk-' + 'z'.repeat(30) })).status, 200); assert.equal((await state()).key, false); const r = await post('key', { key: good }); assert.equal(r.status, 200); assert.ok(!(await r.text()).includes('qqq')); assert.equal((await state()).key, true); await fetch(u + 'key', { method: 'DELETE' }); assert.equal((await state()).key, false); assert.ok(!fs.existsSync(path.join(home, 'openai.key')));
  } finally { p.kill(); s.close() }
});
test('the container offers no ChatGPT sign-in unless told to, and hands Codex the saved key for the run only', { skip: process.platform === 'win32' }, () => {
  const home = path.join(T, 'home3'), fake = path.join(T, 'boxcodex'), k = 'sk-' + 'w'.repeat(30); fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, 'openai.key'), k);
  const run = (env, sandbox = 1) => { fs.writeFileSync(fake, `#!/bin/sh\n[ "$1" = sandbox ] && exit ${sandbox}\necho "Not logged in"; exit 1`, { mode: 0o755 });
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { CHATGPT, signIn, wall, codexEnv } from './engine/openai.mjs'; import { agents } from './engine/make.mjs'; let no = ''; if (!CHATGPT) await signIn().catch(e => no = e.message); console.log(JSON.stringify({ CHATGPT, no, wall: wall('workspace-write')[1], env: codexEnv(), codex: agents().codex }))`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, DISTILL_CODEX: fake, DISTILL_HOME: home, DISTILL_BOX: '', DISTILL_CHATGPT: '', ...env } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout) };
  const box = run({ DISTILL_BOX: '1' }); assert.equal(box.CHATGPT, false); assert.match(box.no, /not available/); assert.equal(box.wall, 'danger-full-access'); assert.equal(box.env.CODEX_API_KEY, k); assert.equal(box.codex, 'ready');
  assert.equal(run({ DISTILL_BOX: '1' }, 0).wall, 'workspace-write'); assert.equal(run({ DISTILL_BOX: '1', DISTILL_CHATGPT: '1' }).CHATGPT, true); const own = run({}); assert.equal(own.CHATGPT, true); assert.equal(own.wall, 'workspace-write');
});
test('fetch saves real pictures only, writes down their source, and stays off private networks', async () => {
  const http = await import('node:http'), { grab, kind, inside } = await import('../engine/fetch.mjs'), d = path.join(T, 'film-f'), png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]);
  const s = http.createServer((q, r) => q.url === '/go' ? r.writeHead(302, { location: '/a/Logo%20Mark.png' }).end() : q.url.startsWith('/a/') ? r.end(png) : q.url === '/page.png' ? r.end('<!doctype html><p>no') : r.writeHead(404).end()); await new Promise(o => s.listen(0, '127.0.0.1', o)); const u = `http://127.0.0.1:${s.address().port}`;
  try {
    assert.match((await grab(d, [u + '/a/Logo%20Mark.png']))[0].error, /public web/); process.env.DISTILL_FETCH_PRIVATE = '1'; const r = await grab(d, [u + '/a/Logo%20Mark.png', u + '/go', u + '/page.png', u + '/none', 'file:///etc/passwd'], { page: 'https://x.test' });
    assert.equal(r[0].file, 'pictures/logo-mark.png'); assert.equal(r[1].file, 'pictures/go.png'); assert.match(r[2].error, /web page/); assert.match(r[3].error, /404/); assert.match(r[4].error, /web address/); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'site/found.json')))[0], { file: 'pictures/logo-mark.png', url: u + '/a/Logo%20Mark.png', page: 'https://x.test' });
  } finally { delete process.env.DISTILL_FETCH_PRIVATE; s.close() }
  for (const a of ['10.1.2.3', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1']) assert.ok(inside(a), a); assert.ok(!inside('140.82.112.3')); assert.equal(kind(Buffer.from('<?xml version="1.0"?>\n<!-- x -->\n<svg viewBox="0 0 1 1"/>')), 'svg'); assert.equal(kind(Buffer.from('<html><svg/>')), null);
});
test('Claude Code gets its token and nobody else does, a lost conversation starts again, and a studio opened to others wants a password', { skip: process.platform === 'win32' }, async () => {
  const bin = path.join(T, 'bin'), log = path.join(T, 'claude.log'); fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2);fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({resume:a.includes('--resume'),t:process.env.CLAUDE_CODE_OAUTH_TOKEN,o:process.env.OPENAI_API_KEY})+'\\n');if(a.includes('--resume')){console.error('No conversation found with session ID: x');process.exit(1)}console.log(JSON.stringify({type:'result',result:'ok',session_id:'new'}))`, { mode: 0o755 });
  const env = { ...process.env, PATH: bin + path.delimiter + process.env.PATH, DISTILL_HOME: path.join(T, 'home4'), CLAUDE_CODE_OAUTH_TOKEN: 'sk-ant-oat01-test', OPENAI_API_KEY: 'sk-other', ANTHROPIC_API_KEY: '', DISTILL_URL: '', DISTILL_PASSWORD: '' };
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { turn } from './engine/make.mjs'; console.log(JSON.stringify(await turn('claude', 'hi', { id: 'x' })))`], { cwd: ROOT, encoding: 'utf8', env }); assert.equal(r.status, 0, r.stderr); assert.deepEqual(JSON.parse(r.stdout), { id: 'new', text: 'ok' });
  const seen = fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l)); assert.deepEqual(seen.map(x => x.resume), [true, false]); assert.ok(seen.every(x => x.t === 'sk-ant-oat01-test' && !x.o));
  assert.equal(spawnSync(process.execPath, [CLI, 'app', '--port', '4393'], { env: { ...env, DISTILL_URL: 'https://films.test' }, timeout: 9000 }).status, 1);
  const p = spawn(process.execPath, [CLI, 'app', '--port', '4393'], { env: { ...env, DISTILL_URL: 'https://films.test', DISTILL_PASSWORD: 'a long password' } }); await new Promise(o => p.stdout.once('data', o));
  try { const g = (at, pw) => fetch('http://127.0.0.1:4393' + at, { headers: pw ? { authorization: 'Basic ' + Buffer.from('me:' + pw).toString('base64') } : {} }).then(r => r.status); assert.deepEqual([await g('/healthz'), await g('/api/state'), await g('/api/state', 'wrong'), await g('/api/state', 'a long password'), await g('/')], [200, 401, 401, 200, 401]) } finally { p.kill() }
});
test('a real mark becomes 3D with the same outline, and its colours are kept', { skip: process.platform === 'win32' }, async t => {
  const { solid } = await import('../engine/solid.mjs'), d = path.join(T, 'film-s'); fs.mkdirSync(path.join(d, 'site/pictures'), { recursive: true });
  fs.writeFileSync(path.join(d, 'site/pictures/m.svg'), '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path id="ring" fill="#2244cc" fill-rule="evenodd" d="M10 10H90V90H10ZM30 30V70H70V30Z"/><circle id="eye" cx="50" cy="50" r="12" fill="#ee2211"/></svg>');
  let r; try { r = await solid(d, 'site/pictures/m.svg', { frames: 3, w: 200 }) } catch (e) { if (/Install Google Chrome/.test(e.message)) return t.skip('no Chrome'); throw e }
  assert.ok(r.same > .97, 'outline ' + r.same); assert.deepEqual(r.parts.sort(), ['eye', 'ring']); assert.equal(fs.readdirSync(path.join(d, 'art/m')).filter(f => f.endsWith('.webp')).length, 3); assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'solid/m.json'))).from, 'site/pictures/m.svg');
  const px = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(d, 'art/m/0001.webp'), '-vf', 'scale=200:200', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e7 }).stdout, at = (x, y) => [...px.subarray((y * 200 + x) * 4, (y * 200 + x) * 4 + 4)]; assert.equal(at(2, 2)[3], 0); const c = at(100, 100); assert.ok(c[0] > 150 && c[2] < 90, 'eye ' + c);
});
test('a repository gives its own pictures, not its sponsors', async () => {
  const { repo } = await import('../engine/take.mjs'), real = fetch, png = Buffer.alloc(200, 1); globalThis.fetch = async u => { u = String(u); const j = o => new Response(JSON.stringify(o)); if (u.endsWith('/repos/a/claw')) return j({ description: 'Claws', homepage: 'https://claw.dev' }); if (u.includes('git/trees')) return j({ tree: ['assets/logo.svg', 'test/logo.svg', 'src/x.png'].map(path => ({ type: 'blob', path, size: 900 })) }); if (u.endsWith('README.md')) return new Response('# Claw\n<img src="docs/banner.png">\n![s](docs/sponsors/big.svg)\n**Runs** on your machine'); return new Response(png) };
  try { const r = await repo('a', 'claw', () => { }); assert.deepEqual(r.files.map(f => f.url.split('HEAD/')[1]).sort(), ['assets/logo.svg', 'docs/banner.png']); assert.equal(r.home, 'https://claw.dev'); assert.ok(r.info.words.includes('Runs on your machine')) } finally { globalThis.fetch = real }
});
test('the reviewer fails a mark that did not come from the client', () => {
  const d = path.join(T, 'film-m'); fs.mkdirSync(path.join(d, 'site/pictures'), { recursive: true }); fs.writeFileSync(path.join(d, 'site/pictures/logo.svg'), '<svg/>'); fs.writeFileSync(path.join(d, 'film.js'), "export default { mark: 'site/pictures/logo.svg', images: { m: 'site/pictures/logo.png' } }");
  const r = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine')\nfrom check import owned\nfrom pathlib import Path\nd=Path('${d}');q=lambda m:(lambda n:(owned(d,{'mark':m},lambda l,t,w,f:n.append(w)),n)[1])([])\nprint(len(q(False)),q(None)[0][:13],q('site/pictures/logo.svg')[0][:13])\n(d/'site/found.json').write_text('[{"file":"pictures/logo.svg","url":"https://x.dev/logo.svg"}]')\nprint(len(q('site/pictures/logo.svg')))`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), '0 The film does Nothing shows\n0');
});
test('a long sequence is drawn without holding every frame, and cut margins keep their place', async () => {
  const d = path.join(T, 'long'), A = path.join(d, 'art'); fs.mkdirSync(A, { recursive: true }); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=1000x1000', '-frames:v', '1', path.join(T, 'one.png')]); for (let i = 0; i < 300; i++) fs.linkSync(path.join(T, 'one.png'), path.join(A, String(i).padStart(4, '0') + '.png')); fs.writeFileSync(path.join(A, 'trim.json'), '[0.5,0.5,0.25,0.25]');
  fs.writeFileSync(path.join(d, 'film.mjs'), "export default { title: 'l', w: 400, h: 400, fps: 60, dur: 5, bpm: 120, sequences: { a: 'art' }, shots: [{ name: 'a', from: 0, to: 5, draw(k, t) { k.bg('#ffffff'); k.seq('a', t / 5, 0, 0, 400, 400) } }] }");
  const h = await open(path.join(d, 'film.mjs'), { scale: 1 }); let px; for (let i = 0; i < 300; i += 1) px = h.frame(i / 60, { blur: false }); const at = (x, y) => [...px.slice((y * 400 + x) * 3, (y * 400 + x) * 3 + 3)]; assert.deepEqual(at(100, 100), [255, 255, 255]); assert.ok(at(250, 250)[0] > 240 && at(250, 250)[1] < 20); assert.deepEqual(at(350, 350), [255, 255, 255]); assert.ok(Object.keys(h.k.images).length < 60, 'held ' + Object.keys(h.k.images).length);
});
test('3D shapes made at the same time do not disturb each other, and an edited one keeps its paint', { skip: process.platform === 'win32' }, async t => {
  const { solid } = await import('../engine/solid.mjs'), d = path.join(T, 'film-p'); fs.mkdirSync(path.join(d, 'site/pictures'), { recursive: true }); for (const n of ['a', 'b']) fs.writeFileSync(path.join(d, `site/pictures/${n}.svg`), '<svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop offset="0%" stop-color="#ff0000"/><stop offset="100%" stop-color="#0000ff"/></linearGradient></defs><rect id="bar" x="10" y="10" width="80" height="40" fill="url(#g)"/></svg>');
  try { await Promise.all(['a', 'b'].map(n => solid(d, `site/pictures/${n}.svg`, { frames: 2, w: 240, h: 120, turn: [0, 0], tilt: 0 }))) } catch (e) { if (/Install Google Chrome/.test(e.message)) return t.skip('no Chrome'); throw e }
  await solid(d, 'solid/a.sculta', { frames: 1, w: 240, h: 120, turn: [0, 0], tilt: 0 }); const trim = JSON.parse(fs.readFileSync(path.join(d, 'art/a/trim.json'))); assert.ok(trim[2] < .95); const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(d, 'art/a/0000.webp'), '-vf', 'scale=20:10', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e6 }).stdout, at = x => [...r.subarray((5 * 20 + x) * 3, (5 * 20 + x) * 3 + 3)]; assert.ok(at(3)[0] > at(3)[2] + 60, 'left ' + at(3)); assert.ok(at(16)[2] > at(16)[0] + 60, 'right ' + at(16));
});
const calc = code => { const r = spawnSync(python, ['-c', `import sys; sys.path.insert(0, 'engine')\n${code}`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout };
const EXAMPLE = path.join(ROOT, 'skills/motion-director/example');
test('the example is one take: its carrier never jumps, its type is measured before it is drawn, and it passes the check before a render', async () => {
  const { carrier, as } = await import('../engine/kit/studio.js'), c = carrier([[0, as.dot(0, 0, 40)], [.5, as.caret(200, 0, 120), .08], [.7, as.pill(() => 900, 40, 300, 100), 0, 1], [1.4, as.dot(100, 0, 10), .1, 0, 90]], { presses: [1.2] }); let last = c(0);
  for (let t = 1 / 60; t < 3; t += 1 / 60) { const b = c(t); assert.ok(Math.abs(b.x - last.x) < 80 && Math.abs(b.y - last.y) < 20 && Math.abs(b.w - last.w) < 45, `${t}`); assert.ok(b.r <= Math.min(b.w, b.h) / 2 + 1e-9); last = b } assert.ok(Math.abs(last.x - 100) < 1 && last.is.dot > .99 && last.is.pill < .01);
  const h = await open(path.join(EXAMPLE, 'film.js'), { scale: .1 }); assert.ok(h.film.marks.length > 5); let was = null; for (const s of h.film.shots.slice(1)) { const a = Buffer.from(h.frame(s.from - 1 / 60)), b = Buffer.from(h.frame(s.from)); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); assert.ok(d / a.length < 12, s.name) }
  const kept = fs.existsSync(path.join(EXAMPLE, 'motion.json')), r = spawnSync(process.execPath, [CLI, 'check', EXAMPLE, '--draft'], { cwd: ROOT, encoding: 'utf8' }); if (!kept) fs.rmSync(path.join(EXAMPLE, 'motion.json'), { force: true }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /mark are fine/); assert.match(r.stdout, /% of the movement peaks/);
});
test('the beat is judged on whole accents: blur does not change it, and ripples in a calm move are not accents', () => {
  calc(`import check, numpy as np
t = np.arange(1, 1200) / 60; hump = lambda c, w, a: a * np.exp(-((t - c) / w) ** 2); beat = .5
hits = sum(hump(c, .07, 9) for c in np.arange(1, 19, 1.5)); flat = np.minimum(hits, 8) + .1
a = check.dance(hits + .1, 60, beat); b = check.dance(flat + np.where(flat > 7.9, .02 * np.sin(t * 170), 0), 60, beat); assert a[3] > .95 and b[3] > .95, (a[3], b[3])
off = check.dance(sum(hump(c + .125, .07, 9) for c in np.arange(1, 19, 1.5)) + .1, 60, beat); assert off[3] < .1, off[3]; assert .2 < a[5] < .6, a[5]
rip = check.dance(hits + .1 + sum(hump(c, .05, .5) for c in np.arange(1.85, 19, 1.5)), 60, beat); assert len(rip[0]) == len(a[0]), (len(rip[0]), len(a[0]))`);
});
test('type that shrinks evenly is not squashed, and a picture called mark is not the film saying whose mark it is', () => {
  calc(`import check, json, tempfile
from pathlib import Path
box = lambda f, k: [100, 100, 100 + 300 * k, 100 + 40 * k]
def notes(boxes):
    n = []; check.letters([[dict(kind='text', read=True, id='a', str='Hello', full=True, alpha=1, box=b)] for b in boxes], 60, 1080, lambda *a: n.append(a)); return n
assert not notes([[100, 100, 100 + 300 * (1 - f / 100), 100 + 40 * (1 - f / 100)] for f in range(90)])
assert notes([[100, 100, 400, 140 + 14 * (f // 6 % 2)] for f in range(90)])
d = Path(tempfile.mkdtemp()); (d / 'site/pictures').mkdir(parents=True); (d / 'site/pictures/x9.png').write_bytes(b''); (d / 'site/site.json').write_text(json.dumps(dict(pictures=[dict(file='x9.png', url='https://a.example/x9.png')])))
def own(src):
    n = []; (d / 'film.js').write_text(src); check.owned(d, dict(mark='site/pictures/x9.png'), lambda *a: n.append(a)); return n
assert not own("export default { mark: 'site/pictures/x9.png', images: { mark: 'site/pictures/x9.png' } }"); assert own("export default { mark: 'site/pictures/x9.png', images: { } }")`);
});
test('a small change of timing redraws only what it touched, and moving a sound redraws nothing', async () => {
  const { video } = await import('../engine/render.mjs'), body = (at, mark) => film('again', `k.bg('#102030'); k.rect(40 + t * 60, 40, 80, 80, 0, '#ffffff'); if (t > ${at}) k.rect(300, 200, 60, 60, 0, '#ff0000')`, `continuous:true, marks:[{t:${mark},kind:'pop'}]`), out = path.join(T, 'again.mp4'), go = f => video(f, out, { scale: .5, jobs: 1 });
  assert.equal((await go(body(.52, .5))).kept, 0); assert.equal((await go(body(.52, .25))).kept, 60); const r = await go(body(.6, .25)); assert.ok(r.kept >= 24 && r.kept < 60, `${r.kept}`);
});
test('a product comes off its backdrop whole, and its shadow stays soft and dark', () => {
  calc(`import lift, numpy as np, tempfile
from pathlib import Path
from PIL import Image
from scipy import ndimage as N
h, w = 400, 600; Y, X = np.mgrid[0:h, 0:w]; im = np.repeat((.93 - .05 * Y / h)[..., None], 3, 2); sh = N.gaussian_filter(((X - 320) / 150) ** 2 + ((Y - 300) / 22) ** 2 < 1, 14, output=float); im *= (1 - .4 * sh)[..., None]; body = (abs(X - 300) < 110) & (abs(Y - 190) < 90); im[body] = (.15, .4, .75); im += np.random.default_rng(1).normal(0, .004, im.shape)
d = Path(tempfile.mkdtemp()); Image.fromarray((im.clip(0, 1) * 255).astype(np.uint8)).save(d / 'a.png')
for o in (None, '196,108 300,104 404,108 406,190 404,274 300,276 196,274 194,190'):
    lift.lift(d / 'a.png', d / 'b.png', o); r = np.asarray(Image.open(d / 'b.png')).astype(float) / 255; a = r[..., 3]
    assert a[190, 300] > .99 and a[20, 20] < .02 and a[190, 100] < .03, o; assert .08 < a[312, 300] < .6 and r[312, 300, :3].max() < .3, (a[312, 300], r[312, 300]); assert abs((a[:270] > .9).sum() / body[:270].sum() - 1) < .06, (a[:270] > .9).sum() / body[:270].sum()`);
});
test('effects stay under the music that plays around them, and rough or sharp takes are refused and rounded', () => {
  calc(`sys.path.insert(0, 'engine/audio')
import numpy as np, tempfile, take
from band import beneath, heard
from synth import SR, _write
g = np.random.default_rng(0); t = np.arange(8 * SR) / SR; two = lambda x: np.stack([x, x], 1); music = two(np.sin(2 * np.pi * 220 * t) * np.where(t < 4, .03, .2)); fx = np.zeros_like(music)
for s in (1, 3, 5, 7): k = np.arange(SR // 4) / SR; fx[s * SR:s * SR + len(k)] += two(g.normal(size=len(k)) * np.exp(-k * 30) * .5)
y, under = beneath(fx, music, 6.); assert 5 < under < 9, under; a, b = heard(y, .05), heard(music, .4); assert a[95:130].max() < b[60] - 4 and a[495:530].max() > a[95:130].max() + 6
soft, _ = beneath(fx * .001, music, 6.); assert np.allclose(soft, fx * .001)
d = tempfile.mkdtemp(); k = np.arange(SR) / SR
_write(d + '/bad.wav', two(g.normal(size=SR) * np.exp(-k * 12) * .3)); _write(d + '/good.wav', two(np.sin(2 * np.pi * 196 * k) * np.exp(-k * 14) * .5))
bad, good = take.one(d + '/bad.wav', False), take.one(d + '/good.wav', False); assert bad['score'] < 7 <= good['score'], (bad, good)
for n in ('bad', 'good'): take.keep_one(f'{d}/{n}.wav', f'{d}/{n}.flac', False)
B, G = take.load(d + '/bad.flac'), take.load(d + '/good.flac'); assert take.rough(B)[0] < .2 and abs(take.loudest(B) / take.loudest(G) - 1) < .1
loop = g.normal(size=4 * SR) * .02
for i in range(12): j = g.integers(0, 3 * SR); loop[j:j + 3000] += g.normal(size=3000) * np.exp(-np.arange(3000) / 500) * .3
crest = lambda x: heard(two(x) if x.ndim == 1 else x, .05); a, b = crest(loop)[20:-20], crest(take.soften(two(loop), True))[20:-20]; assert np.ptp(a) > 15 and np.ptp(b) < np.ptp(a) * .55, (np.ptp(a), np.ptp(b))
_write(d + '/hush.wav', two(g.normal(size=SR) * .001)); assert take.one(d + '/hush.wav', False)['score'] == 0
_write(d + '/far.wav', two(np.sin(2 * np.pi * 196 * k) * np.exp(-k * 14) * .008)); assert take.one(d + '/far.wav', False)['score'] >= 7 # faint, but a real sound: raised, not thrown away
from band import Track, note
import json; from pathlib import Path
h = Path(d) / 'film'; (h / 'sound').mkdir(parents=True); (h / 'sound.json').write_text(json.dumps(dict(music=dict(bpm=120, form=[['a', 2, 2], ['z', 1, 'end']])))); (h / 'sound/index.json').write_text('{"sounds":{}}')
m = np.zeros((6 * SR, 2)); [m.__setitem__(slice(i * SR, i * SR + SR // 2), two(sum(np.sin(2 * np.pi * f * np.arange(SR // 2) / SR) * v for f, v in q)) * .1) for i, q in enumerate([((196, 3), (246.9, 1)), ((220, 3), (330, 1))] * 3)]; take.save(m, str(h / 'sound/music.flac'))
from scipy import signal
s = Track(h); s.play(); s.map(); s.foley([dict(t=1., kind='land')]); s.finish(); a, b = take.load(str(h / 'sound/music.flac'))[:5 * SR], take.load(str(h / 'score.wav'))[:5 * SR]; S = lambda x: abs(signal.stft(x.mean(1), SR, nperseg=2048)[2]); a, b = S(a), S(b); left = 10 * np.log10(((b - a * (a * b).sum() / (a * a).sum()) ** 2).sum() / (b ** 2).sum()); assert left < -25, ('the score and nothing else', left)
from synth import loudness
assert abs(loudness(take.even(music * .1)) + 18) < 1`);
});
test('names that flash by in each other\'s place are too quick, and the mix says how loud its effects are', () => {
  calc(`import check
def film(dur):
    names = ['Transcribe', 'Analyze', 'Inventory', 'Price']; return [[dict(kind='text', read=True, id=names[f // dur], str=names[f // dur], full=True, alpha=1, box=[800, 500, 1100, 560], clip=[0, 0, 1920, 1080])] if f // dur < 4 and f % dur < dur - 1 else [] for f in range(300)]
def notes(dur): n = []; check.copy(dict(fps=60, shots=[{'name': 'a', 'from': 0, 'to': 5}], continuous=True), film(dur), lambda *a: n.append(a)); return [x for x in n if 'replace each other' in x[2]]
assert notes(21)[0][0] == 'P1'; assert not notes(34)
sys.path.insert(0, 'engine/audio')
import json, tempfile, numpy as np
from pathlib import Path
from band import Song, SR
import take
d = Path(tempfile.mkdtemp()); (d / 'sound').mkdir(); t = np.arange(SR // 2) / SR; take.save(np.stack([np.sin(2 * np.pi * 500 * t) * np.exp(-t * 9) * .6] * 2, 1), str(d / 'sound/tap.flac')); MADE = dict(sounds=dict(tap={'for': ['click', 'land'], 'score': 9}))
s = Song(d, feel='house', bpm=120, form=[('open', 1, 0), ('up', 1, 3), ('name', 1, 'end')]); s.play(); s.foley([dict(t=1., kind='click'), dict(t=3., kind='land')]); s.finish(); assert json.loads((d / 'mix.json').read_text())['effects'] is None, 'nobody ordered a sound'
s = Song(d, feel='house', bpm=120, form=[('open', 1, 0), ('up', 1, 3), ('name', 1, 'end')]); s.made = MADE; s.play(); s.foley([dict(t=1., kind='click'), dict(t=3., kind='land')]); s.finish()
a = json.loads((d / 'mix.json').read_text()); assert a['over'] < 0 and a['effects'] < a['music'] - 6, a
s = Song(d, feel='house', bpm=120, form=[('open', 1, 0), ('up', 1, 3), ('name', 1, 'end')]); s.made = MADE; s.play(); s.foley([dict(t=1., kind='click'), dict(t=3., kind='land')]); s.finish(contacts=12.); b = json.loads((d / 'mix.json').read_text()); assert b['over'] > 5, b`);
});
test('videos become a style: measured, written down by an agent that can only look, then deleted, and a film is made in it', { skip: process.platform === 'win32' }, async () => {
  const { named, style, own, drop } = await import('../engine/styles.mjs'), { distill, DESK } = await import('../engine/distill.mjs'), port = 4397, b2 = path.join(T, 'bin-style'), log = path.join(T, 'log-style'), P = process.env.PATH, clip = n => { const f = path.join(T, n + '.mp4'); assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=320x180:d=0.8:r=25', '-f', 'lavfi', '-i', 'color=blue:s=320x180:d=0.8:r=25', '-f', 'lavfi', '-i', 'testsrc=s=320x180:d=0.8:r=25', '-f', 'lavfi', '-i', 'sine=440:d=2.4', '-filter_complex', '[2]setsar=1[t];[0][1][t]concat=n=3[v]', '-map', '[v]', '-map', '3:a', '-pix_fmt', 'yuv420p', f]).status, 0); return f };
  fs.mkdirSync(b2, { recursive: true }); fs.writeFileSync(path.join(b2, 'claude'), `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='--version'||a[0]==='auth'){process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{const d=(/(films\\/_distill-\\S+?)\\/film-1\\//.exec(p)||[])[1];fs.appendFileSync(process.env.FAKE_LOG,JSON.stringify({p,tools:a[a.indexOf('--tools')+1],seen:d?fs.readdirSync(d+'/film-1').sort():null})+'\\n');
const say=r=>console.log(JSON.stringify({type:'result',session_id:'z',result:r})),shot=n=>Array(n).fill('a flat colour; nothing moves');const sheet='# Zz test style\\n\\n'+'A rule with a number, 0.8 s a picture. '.repeat(40);
if(p.includes('Watch these 2 videos'))say('{"videos":[{"video":1,"shots":["red"],"thread":"x"}]}');else if(p.includes('have not described every shot'))say(JSON.stringify({videos:[1,2].map(v=>({video:v,shots:shot(3),thread:'colour '+v,ending:'still'})),look:[[1,.2,1.1],[9,0,1],[2,5,1]]}));else if(p.includes('closer looks'))say('Sure: {"changed":["the card counts"],"thread":["a","b"],"look":[]}');else if(p.includes('Now write the style'))say('no');
else say('Here you are:\\n{"about":"Flat colour, then a test card.","form":"take","score":"band"}\\n---\\n'+sheet)})`); fs.chmodSync(path.join(b2, 'claude'), 0o755);
  const p = spawn(process.execPath, [CLI, 'app', '--port', port], { env: { ...process.env, PATH: b2 + ':' + P, FAKE_LOG: log, DISTILL_LINKS: '0' } }); await new Promise(o => p.stdout.once('data', o)); const u = `http://127.0.0.1:${port}/api/`, post = async (x, body) => { const r = await fetch(u + x, { method: 'POST', body }); return { s: r.status, j: await r.json() } };
  try {
    const ids = []; for (const f of [clip('a'), clip('b')]) ids.push((await post('videos', fs.readFileSync(f))).j.id); assert.ok(ids.every(i => fs.existsSync(path.join(DESK, 'in', i))));
    assert.equal((await post('distill', JSON.stringify({ title: 'Zz test', videos: ['../../../etc/passwd'] }))).s, 400); assert.equal((await post('distill', JSON.stringify({ title: 'Zz test', links: ['/etc/passwd'] }))).s, 400);
    const go = await post('distill', JSON.stringify({ title: 'Zz test', videos: ids })), said = await (await fetch(u + 'jobs/' + go.j.job)).text(); assert.match(said, /Finished/); const st = await (await fetch(u + 'state')).json(); assert.ok(st.styles.some(s => s.id === 'zz-test' && s.own)); assert.ok(st.styles.some(s => s.id === 'living-pictures' && !s.own)); assert.ok(!st.films.some(f => /style|distill/.test(f.name))); assert.equal(st.links, false);
    const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.equal(calls.length, 5); assert.ok(calls.every(c => c.tools === 'Read,Glob')); assert.deepEqual(calls[0].seen, ['film.json', 'same.jpg', 'sheet.jpg', 'sound.png', 'watch-1.jpg']); assert.match(calls[1].p, /video 1, 2/); assert.match(calls[2].p, /look1-1\.jpg/); assert.doesNotMatch(calls[2].p, /look1-2/); assert.match(said, /Video 1: colour 1/); assert.match(said, /the card counts/);
    assert.ok(ids.every(i => !fs.existsSync(path.join(DESK, 'in', i)))); assert.deepEqual(fs.readdirSync(own('zz-test')).sort(), ['STYLE.md', 'measured.json', 'style.json']); assert.ok(!fs.readdirSync(path.join(ROOT, 'films')).some(n => n.startsWith('_distill'))); assert.equal(JSON.parse(fs.readFileSync(path.join(own('zz-test'), 'measured.json'))).films, 2);
    await assert.rejects(distill('Zz test', [path.join(T, 'a.mp4')]), /already a style/); fs.writeFileSync(path.join(T, 'list.mp4'), "ffconcat version 1.0\nfile '/etc/passwd'\n"); await assert.rejects(distill('Zz other', [path.join(T, 'list.mp4')]), /not an MP4/); assert.ok(!fs.existsSync(own('zz-other')));
    assert.equal(named('A film about tea, in the zz test style')?.id, 'zz-test'); assert.equal(named('Model 7 hype, using the Living pictures preset')?.id, 'living-pictures'); assert.equal(named('A film about Anthropic and its models'), null); assert.throws(() => style('nope'), /no style called/);
    const n = 'zz-harness-test', d = path.join(ROOT, 'films', n), l2 = path.join(T, 'log-style2'); process.env.PATH = plainBin + ':' + P; process.env.FAKE_LOG = l2;
    try { await make('say hey', { name: n, rounds: 0, critic: false, style: 'zz-test' }); const c = JSON.parse(fs.readFileSync(l2, 'utf8').trim().split('\n')[0]); assert.match(c.p, /films\/zz-harness-test\/style\/STYLE\.md/); assert.match(fs.readFileSync(path.join(d, 'style/STYLE.md'), 'utf8'), /0\.8 s a picture/); assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'session.json'))).style, 'zz-test'); await assert.rejects(make('x', { name: 'zz-none', style: 'nope' }), /no style called/); assert.ok(!fs.existsSync(path.join(ROOT, 'films/zz-none'))) } finally { fs.rmSync(d, { recursive: true, force: true }) }
    assert.throws(() => drop('living-pictures'), /No such style/); assert.equal((await fetch(u + 'styles/zz-test', { method: 'DELETE' })).status, 200); assert.ok(!fs.existsSync(own('zz-test')));
  } finally { p.kill(); process.env.PATH = P; fs.rmSync(own('zz-test'), { recursive: true, force: true }) }
});
test('the video downloader reaches public addresses only, whatever it is redirected to', async () => {
  const http = (await import('node:http')).default, { guard } = await import('../engine/distill.mjs'), s = http.createServer((q, r) => r.end('inside')); await new Promise(o => s.listen(0, '127.0.0.1', o)); const g = await guard(), port = s.address().port;
  const ask = (...a) => new Promise(ok => { let o = ''; const p = spawn('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code} %{http_connect}', '--noproxy', '', '-m', '10', '-x', g.url, ...a]); p.stdout.on('data', d => o += d); p.on('close', () => ok(o)) });
  try { assert.equal(await ask(`http://127.0.0.1:${port}/`), '403 000'); assert.equal(await ask(`http://localhost:${port}/`), '403 000'); assert.equal(await ask('https://169.254.169.254/'), '000 403'); process.env.DISTILL_FETCH_PRIVATE = '1'; assert.equal(await ask(`http://127.0.0.1:${port}/`), '200 000') } finally { delete process.env.DISTILL_FETCH_PRIVATE; g.close(); s.close() }
});
test('a film on its own line: living scenes placed by the song pass, the arch of the reference films, dead pictures and a missing thread do not', async () => {
  const d = path.join(ROOT, 'films/zz-line-test'), cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' }); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); const own = v => fs.writeFileSync(path.join(d, 'line.json'), JSON.stringify(v)); own({ line: [.32, .58, .4], why: 'It hangs' });
  try {
    fs.writeFileSync(path.join(d, 'score.py'), "import sys; from pathlib import Path\nHERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[1] / 'engine/audio'))\nfrom swell import *\nsong = Swell(HERE, key='E', bpm=100, worlds=[1.5, 1, .75, .5], name=1, mark=2, notes=\"3 5 1'\")\nsong.play(); song.map(); song.finish()\n"); let r = cli('music', d); assert.equal(r.status, 0, r.stderr);
    const { place, bake, scenes } = await import('../engine/scene.mjs'), a = await place(d, 0), b = await place(d, '1'), z = await place(d, 'last'); assert.ok(Math.abs(a.secs - .9) < .02 && a.u[1] === b.u[0] && z.u[1] > 1); await assert.rejects(place(d, 4), /0 to 3/); await assert.rejects(bake(d, [{ scene: 'nope', name: 'x' }]), /There is: aurora/);
    fs.mkdirSync(path.join(d, 'scenes')); fs.writeFileSync(path.join(d, 'scenes/mine.glsl'), '// Mine\nvec3 scene(vec2 p){\n  return vec3(oops); }'); assert.ok(scenes(d).mine); r = cli('scene', d, 'mine', 'x', '--look'); assert.notEqual(r.status, 0); assert.match(r.stderr, /line 3/);
    const pics = [['plasma', '#ff6a20'], ['sea', '#ffd9a0,#0b2a40'], ['wire', '#ff9040'], ['swarm', '#e8c9a0,#8a93b0'], ['limb', '#103a70']]; for (const [i, [s, c]] of pics.entries()) { r = cli('scene', d, s, 'p' + i, '--cut', i < 4 ? String(i) : 'last', '--colours', c, '--size', '480x270'); assert.equal(r.status, 0, r.stderr + r.stdout) }
    const film = (thread, still) => fs.writeFileSync(path.join(d, 'film.js'), `import { world, grain, reels, at } from '../../engine/kit/horizon.js'; import W from './art/worlds/worlds.js'; import music from './music.js';\nconst stop = music.sections[1].from, c = music.cuts;\nexport default { title: 'Zz', form: 'match', ${thread ? "thread: 'a light crosses the line', " : ''}mark: false, w: 1920, h: 1080, fps: 60, samples: 1, dur: music.dur, bpm: music.bpm, fonts: [], sequences: reels(W), shots: [...c, stop].map((f, i) => ({ name: 'p' + i, from: f, to: c[i + 1] ?? (i < c.length ? stop : music.dur), draw: (k, t) => { world(k, 'p' + i, ${still ? '0' : 't'}); grain(k, t, .3) } })), marks: [...c.slice(1), stop].map(t => ({ t, kind: 'snap' })) };`);
    film(true); r = cli('check', d, '--draft'); assert.doesNotMatch(r.stdout, /P1/, r.stdout + r.stderr); own({ line: [.66, .5, .67] }); r = cli('check', d, '--draft'); assert.match(r.stdout, /looks like a copy/); own({ line: null, hold: 'A light in the centre' }); r = cli('check', d, '--draft'); assert.doesNotMatch(r.stdout, /P1/, r.stdout); film(false, true); r = cli('check', d, '--draft'); assert.match(r.stdout, /pictures are dead/); assert.match(r.stdout, /last picture is dead/); assert.match(r.stdout, /what its thread is/); assert.equal(r.status, 1);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});
const said = path.join(T, 'bin-notes'); fs.mkdirSync(said); // a stand-in that reworks a film, answers its notes, and compares
fs.writeFileSync(path.join(said, 'claude'), `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2),d='films/zz-notes'; if(a[0]==='--version'){console.log('test');process.exit()}
let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{const l=process.env.FAKE_LOG,reader=/JSON only/.test(p),n=fs.existsSync(l)?fs.readFileSync(l,'utf8').trim().split('\\n').map(JSON.parse).filter(c=>c.reader===reader).length:0;fs.appendFileSync(l,JSON.stringify({reader,p,resume:a.includes('--resume'),old:fs.existsSync(d+'/versions/1/film.mp4')})+'\\n');let text='done';
if(reader)text=JSON.stringify({notes:[{note:1,fixed:n?'yes':'no',why:n?'It is blue now.':'It is still red.'},{note:2,fixed:'unsure',why:'Stills cannot show it.'}]});
else{fs.writeFileSync(d+'/film.js',fs.readFileSync(d+'/film.js','utf8').replace(/bg\\('#\\w+'\\)/,"bg('#"+(n?'0044ff':'ff2200')+"')"));fs.writeFileSync(d+'/feedback/answers.json',JSON.stringify([{note:1,from:.3,to:.6,did:'The ground is blue.'},{note:2,did:'Nothing else moved.'}]));if(process.env.FAKE_STOP){console.error('usage limit reached');process.exit(1)}}
console.log(JSON.stringify({type:'result',session_id:'s1',result:text}))})`, { mode: 0o755 });
const small = d => { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(d + '/film.js', `export default {title:'Hey',mark:false,w:640,h:360,fps:60,dur:1,bpm:120,fonts:['googlesansflex'],shots:[{name:'open',from:0,to:.5,draw(k,t){k.bg('#ff0000');k.text(k.lay('hey',{size:180}),{x:320,y:230,fill:'#ffffff',read:true})}},{name:'end',from:.5,to:1,draw(k,t){k.bg('#111111');k.text(k.lay('hey',{size:180}),{x:320,y:230,fill:'#ffffff',read:true})}}],marks:[{t:0,kind:'hit'}]}`); fs.writeFileSync(d + '/score.py', `import sys;sys.path.insert(0,'engine')\nfrom audio.synth import *\ns=Session(1,bpm=120)\ns.add('drums',kick(),at=0,gain=.9)\ns.master('${d}/score.wav')\n`); const r = spawnSync(process.execPath, [CLI, 'build', d], { cwd: ROOT, encoding: 'utf8' }); assert.ok(fs.existsSync(d + '/film.mp4'), r.stderr) };
test('notes on parts of a film make the next version, each is compared with what was watched, and an earlier version comes back', { skip: process.platform === 'win32' }, async () => {
  const { rework } = await import('../engine/make.mjs'), { book, back, versions } = await import('../engine/notes.mjs'), d = path.join(ROOT, 'films/zz-notes'), log = path.join(T, 'log3'), lines = [], P = process.env.PATH, src = () => fs.readFileSync(d + '/film.js', 'utf8'); process.env.PATH = said + ':' + P; process.env.FAKE_LOG = log;
  try {
    fs.rmSync(d, { recursive: true, force: true }); small(d); const first = src(), video = fs.readFileSync(d + '/film.mp4');
    const r = await rework([{ text: 'It feels empty' }, { text: 'Not red', from: .1, to: .4, box: [.1, .2, .5, 2] }, { text: '  ' }], { name: 'zz-notes', log: (k, s) => lines.push(k + ' ' + s) }), calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse).filter(c => !/before rendering it/.test(c.p)); assert.ok(r.ok);
    assert.deepEqual(calls.map(c => [c.reader, c.old]), [[false, true], [true, true], [false, true], [true, true]]); assert.match(calls[0].p, /1\. 0\.10 to 0\.40 s, in open, inside the box they drew: 10% to 60% across, 20% to 100% down/); assert.match(calls[0].p, /2\. The whole film/); assert.match(calls[2].p, /Not red.*It is still red/s);
    const [round] = book(d).rounds; assert.equal(round.state, 'done'); assert.deepEqual([round.from, round.to], [1, 2]); assert.equal(round.answers[0].fixed, 'yes'); assert.equal(round.answers[0].from, .3); assert.equal(round.answers[1].did, 'Nothing else moved.'); assert.ok(fs.existsSync(d + '/feedback/1-compare-1.jpg')); assert.match(src(), /0044ff/); assert.ok(fs.readFileSync(d + '/versions/1/film.mp4').equals(video));
    process.env.FAKE_STOP = '1'; const now = src(); await assert.rejects(rework([{ text: 'Again' }], { name: 'zz-notes', log: (k, s) => lines.push(k + ' ' + s) }), /reached its limit/); assert.equal(src(), now); assert.deepEqual(versions(d), [1]); assert.equal(book(d).rounds[1].state, 'stopped'); assert.ok(lines.includes('note The film is as it was before'));
    assert.equal(back(d, 1), 3); assert.equal(src(), first); assert.ok(fs.readFileSync(d + '/film.mp4').equals(video)); assert.match(fs.readFileSync(d + '/versions/2/film.js', 'utf8'), /0044ff/); assert.throws(() => back(d, 9), /not there/);
  } finally { process.env.PATH = P; delete process.env.FAKE_STOP; fs.rmSync(d, { recursive: true, force: true }) }
});
test('notes from outside are made safe', async () => {
  const { tidy } = await import('../engine/notes.mjs'); assert.deepEqual(tidy([{ text: ' b ', from: 9, to: 3 }, { text: 'a', from: -4, box: [.5, .5, 9, .2] }, { text: 'c', from: 'x', box: [0, 0, 1, 1] }], 5), [{ text: 'a', from: 0, to: .1, box: [.5, .5, .5, .2] }, { text: 'b', from: 3, to: 5 }, { text: 'c' }]);
  for (const x of [[], null, [{ text: '' }], Array(99).fill({ text: 'x' })]) assert.throws(() => tidy(x));
});
test('a film has its own line: the drawing side and the laying side agree, and a photograph is asked for and bent onto it', async () => {
  const { arc, arcY, use } = await import('../engine/kit/horizon.js'), { line, compose } = await import('../engine/line.mjs'), k = { w: 1920, h: 1080 }, d = path.join(T, 'film-line'); fs.mkdirSync(d, { recursive: true }); assert.equal(line(d), undefined);
  for (const l of [[.3, .62, .4], [.7, .5, .3], [.3, .3, .6], [.5, .5, .5]]) { fs.writeFileSync(path.join(d, 'line.json'), JSON.stringify({ line: l })); use(line(d).line); const at = [0, 700, 960, 1500, 1920], r = spawnSync(python, ['-c', `import sys; sys.path.insert(0, 'engine')\nimport world as W, numpy as np\nW.use('${d}'); print(*(W.arc(np.array(${JSON.stringify(at)}) + 192., 2304, 1296) - 108))`], { cwd: ROOT, encoding: 'utf8' }), v = r.stdout.trim().split(' ').map(Number); at.forEach((x, i) => assert.ok(Math.abs(arcY(k, x) - v[i]) < .05, `${l} at ${x}: ${arcY(k, x)} and ${v[i]} ${r.stderr}`)); assert.ok(Math.abs(arcY(k, 960) - l[1] * 1080) < .5); assert.equal(Math.sign(arc(k).r), (l[0] + l[2]) / 2 < l[1] - .001 ? -1 : 1) } use(null);
  assert.match(compose({ line: [.3, .62, .4] }), /30% [\s\S]*62% [\s\S]*40% [\s\S]*hangs/); assert.match(compose({ line: null, hold: 'A coin in the centre' }), /A coin in the centre\./); fs.writeFileSync(path.join(d, 'line.json'), '{"line":null}'); assert.throws(() => line(d), /hold/); fs.writeFileSync(path.join(d, 'line.json'), '{"line":[0,1,2]}'); assert.throws(() => line(d), /three heights/);
  fs.writeFileSync(path.join(d, 'line.json'), '{"line":[0.3,0.6,0.42]}'); fs.writeFileSync(path.join(d, 'photos.json'), JSON.stringify({ look: 'Cold', photos: [{ name: 'rope', secs: .4, picture: 'rope.png', flow: { what: 'below', to: [.03, 0] } }] }));
  spawnSync(python, ['-c', `import numpy as np, cv2\ng=np.random.default_rng(1); w,h=1536,1024; Y,X=np.mgrid[0:h,0:w].astype(np.float32); u=X/w*2-1; y=h*(.5+(.6-.5)*.84+(-.24*u*u+.06*u)*.84+.02); n=cv2.GaussianBlur(g.normal(size=(h,w)).astype(np.float32),(0,0),3)*160\ncv2.imwrite('${d}/rope.png', np.where((Y>y)[...,None], np.clip(np.float32((60,110,160))+n[...,None],0,255), 8).astype(np.uint8))`]);
  const r = spawnSync(process.execPath, [CLI, 'photo', d, '--size', '640x360'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const W = JSON.parse(fs.readFileSync(path.join(d, 'art/worlds/worlds.json'))).rope; assert.ok(W.off_px < 4 && W.how === 'composed', JSON.stringify(W)); assert.match(fs.readFileSync(path.join(d, 'art/worlds/worlds.js'), 'utf8'), /export const line = \[0\.3, 0\.6, 0\.42\]/);
});
test('photographs are taken once, changed from the first, and move on the line', { skip: process.platform === 'win32' }, () => {
  const d = path.join(T, 'film-ph'), log = path.join(T, 'ph-asked'), fake = path.join(T, 'phcodex'), home = path.join(T, 'phhome'); fs.mkdirSync(d, { recursive: true }); spawnSync(python, ['-c', `import numpy as np, cv2
g=np.random.default_rng(1); w,h=768,512; Y,X=np.mgrid[0:h,0:w].astype(np.float32); y=h*(.5+.17*((X/w-.5)*2)**2); n=cv2.GaussianBlur(g.normal(size=(h,w)).astype(np.float32),(0,0),3)*160
for f,c in (('a',(70,60,50)),('b',(40,120,240))): cv2.imwrite('${T}/ph-'+f+'.png', np.where((Y>y)[...,None], np.clip(np.float32(c)+n[...,None],0,255), 8).astype(np.uint8))`]);
  fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='login'){console.log('Logged in using ChatGPT');process.exit(process.env.OPENAI_API_KEY?1:0)}
let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{const e=a.includes('-i');fs.appendFileSync(${JSON.stringify(log)},JSON.stringify([e,p])+'\\n');console.log(JSON.stringify({type:'thread.started',thread_id:'t-1'}));
if(e)fs.copyFileSync(${JSON.stringify(T + '/ph-b.png')},'picture.png');else{const o=process.env.CODEX_HOME+'/generated_images/t-1';fs.mkdirSync(o,{recursive:true});fs.copyFileSync(${JSON.stringify(T + '/ph-a.png')},o+'/x.png')}})`, { mode: 0o755 }); // the first is only left in the tool's own folder
  const put = j => fs.writeFileSync(path.join(d, 'photos.json'), JSON.stringify(j)), run = () => spawnSync(process.execPath, [CLI, 'photo', d, '--size', '640x360'], { encoding: 'utf8', env: { ...process.env, DISTILL_CODEX: fake, CODEX_HOME: home, OPENAI_API_KEY: '' } }), asked = () => fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
  put({ look: 'Cold film', photos: [{ name: 'wire', secs: .6, picture: 'Steel wire', then: 'warm light', move: 'cross' }] }); let r = run(); assert.equal(r.status, 0, r.stderr + r.stdout); assert.deepEqual(asked().map(x => x[0]), [false, true]); assert.match(asked()[0][1], /arc crosses the whole frame[\s\S]*Cold film/);
  const W = JSON.parse(fs.readFileSync(path.join(d, 'art/worlds/worlds.json'))).wire; assert.equal(W.frames, 16); assert.ok(W.life > 20, 'the light has to be seen moving'); assert.ok(W.off_px < 8); assert.match(W.source.made, /picture model/);
  put({ look: 'Cold film', photos: [{ name: 'wire', secs: .4, picture: 'Steel wire', then: 'warm light', move: 'turn' }] }); r = run(); assert.equal(r.status, 0, r.stderr); assert.equal(asked().length, 2); // another move needs no new photograph
  put({ look: 'Cold film', photos: [{ name: 'wire', secs: .4, picture: 'Steel wire' }] }); r = run(); assert.notEqual(r.status, 0); assert.match(r.stderr + r.stdout, /nothing would happen/);
});
test('composed music ends dead on the stop, arrives on the mark, and grows on the way', () => {
  const d = path.join(T, 'film-sc'); fs.mkdirSync(path.join(d, 'sound'), { recursive: true }); fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify({ music: { prompt: 'x', key: 'D minor', bpm: 100, form: [['grow', 2, 2], ['stop', .75, 'stop'], ['arrive', 1.5, 'end']] } }));
  fs.writeFileSync(path.join(d, 'keys.json'), JSON.stringify([{ scene: 'b', beat: 2, what: 'the second picture', kind: 'cut', weight: 2, sound: 'hit' }]));
  const r = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine/audio')
from swell import *; from take import save
b=.6; n=int(12*SR); t=np.arange(n)/SR; g=np.random.default_rng(1); x=np.sin(2*np.pi*146.8*t)*.2+g.normal(size=n)*.02; late=.6; x[int((8*b+late)*SR):int((11*b+late)*SR)]*=.05; p=int((1.31+late)*SR); x[p:p+SR]+=.9*np.sin(2*np.pi*293.7*t[:SR])*np.exp(-t[:SR]*12); save(np.stack([x,x],1),'${d}/sound/music.flac'); save(g.normal(size=(2*SR,2))*.05,'${d}/sound/sea.flac')
s=Scored('${d}',worlds=[2,2,1.5,1,1,.5],name=3,mark=6); s.play(); s.scene(0,'sea',lead=True); s.touch(3,'wood'); d=s.map(); s.finish()
y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','${d}/score.wav','-f','f32le','-ac','2','-'],capture_output=True).stdout,np.float32).reshape(-1,2); L=lambda a,z:float(20*np.log10(np.sqrt((y[int(a*SR):int(z*SR)]**2).mean())+1e-6))
extra=[k for k in s.bus if k not in ('rise','hall','mark','scenes','touch')]; T,M=s.T,s.M; print(json.dumps(dict(cuts=len(d['cuts']),extra=extra,missed=s.missed,second=d['cuts'][1],heard=json.loads(open('${d}/keys.json').read())[0]['heard'],fall=L(T-.3,T-.03)-L(T+.15,T+.5),grow=L(T-1,T-.05)-L(1.8,2.3),arrive=L(M+.05,M+.8)-L(M-.4,M-.05))))`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout.trim().split('\n').pop()); assert.equal(o.cuts, 6); assert.deepEqual(o.extra, [], 'nothing is laid on top of the music'); assert.ok(Math.abs(o.second - 1.31) < .03, 'the cut moves to the real hit: ' + o.second); assert.ok(Math.abs(o.heard - 1.31) < .03); assert.deepEqual(o.missed, [2], 'and a picture with none is named'); assert.ok(o.fall > 9, JSON.stringify(o)); assert.ok(o.grow > 7, JSON.stringify(o)); assert.ok(o.arrive > 9, JSON.stringify(o));
});
const told = `import json, tempfile
def told(s): # the picture is placed on what keys.json says, so it has to be what is really in the finished file
    for k in json.loads((s.here / 'keys.json').read_text()): assert abs(k.get('heard', 99) - k['beat'] * s.b) < .045, k
    d = json.loads((s.here / 'music.js').read_text().split('export default ', 1)[1].rstrip().rstrip(';')); from take import accents, load; assert [round(t, 3) for t, v in accents(load(str(s.here / 'score.wav'))) if v >= .7] == [t for t, v in d['accents']]`;
test('the small tune: every picture that stays begins on one of its notes, one chord grows, and nothing leaps', () => {
  const d = path.join(T, 'film-cell'); fs.mkdirSync(d, { recursive: true });
  calc(`sys.path.insert(0, 'engine/audio')
from swell import *; from take import accents, load, leaps, gusts, level
s = Swell(${JSON.stringify(d)}, key='G', worlds=[3,2.5,2,1.5,1,1,1,.5,.5,.5], name=3, mark=6, notes="3 1' 6"); s.play(); s.map(); s.finish(); x = load(${JSON.stringify(d)} + '/score.wav')
A = [t for t, v in accents(x) if v >= .7]
for c in s.cut[1:7]: assert min(abs(t - c) for t in A) < .03, (c, A)
assert not leaps(x) and not gusts(x), (leaps(x), gusts(x)); T, M = s.T, s.M; assert level(x, T - 1, T) > level(x, 0, 1) + 10; assert -60 < level(x, M - .8, M - .2) < level(x, T - 1, T) - 18; assert level(x, T - 1, T) - 20 < level(x, M + .8, M + 2) < level(x, T - 1, T) - 6
assert set(s.bus) <= {'notes', 'bed', 'ground', 'tail', 'mark'}, s.bus.keys()
# without a stop the piece plays on through the last picture, its own or a composed one, and nothing falls silent
def on(s): s.play(); d = s.map(); s.finish(); y = load(str(s.here / 'score.wav')); assert [q['name'] for q in d['sections']] == ['worlds', 'mark'], d; q = [level(y, t, t + .5) for t in np.arange(1, s.dur - 3, .5)]; assert min(q) > max(q) - 24 and not leaps(y), q
on(Swell(${JSON.stringify(d)}, key='A', worlds=[4, 2, 2, 5, 3], name=0, mark=8, notes="1 5 3'", voice='kalimba')); H = Path(${JSON.stringify(d)}); (H / 'sound').mkdir(exist_ok=True); (H / 'sound.json').write_text('{"music": {"bpm": 100, "key": "A major"}}')
b = Song(str(H), feel='house', bpm=100, form=[('a', 6, 2)], tail=2.); b.play(); b.finish(str(H / 'song.wav')); import subprocess; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(H / 'song.wav'), str(H / 'sound/music.flac')], check=True); on(Scored(H, worlds=[4, 2, 2, 5, 3], name=0, mark=8))`);
});
test('the times the picture is given are those of the finished file', () => {
  calc(`${told}
sys.path.insert(0, 'engine/audio')
from band import *
q = Path(tempfile.mkdtemp()); (q / 'keys.json').write_text(json.dumps([dict(beat=b, weight=w, what='x', sound='hit') for b, w in ((0, 1), (8, 3), (20, 2))]))
s = Song(q, feel='pocket', key='F', bpm=120, form=[('write', 2, 0), ('press', 2, 2), ('hush', 1, 0), ('name', 2, 'end')], hook=('marimba', "1 . 5 . 3 . . 2 | . . 1 . 2 - . . | 1 . 5 . 6 . . 5 | . . 3 . 2 . 1 ."), double='vibes'); s.play(); s.map(); s.foley(); s.finish(); told(s)`);
});
test('a composer\'s plan becomes the order, a part may be a fraction of a bar, and a stop is a stop that still rings', async () => {
  const { read, musicPrompt, bandPrompt } = await import('../engine/compose.mjs'), d = path.join(T, 'film-z'); fs.mkdirSync(path.join(d, 'sound'), { recursive: true });
  const j = { touch: 'none', composer: { sees: 'A cable in the dark', why: 'Awe', kind: 'Slow deep house', idea: 'A falling third', players: ['cello', 'low horns'], begins: 'one cello', grows: ['horns'], stops: 'before the name', never: 'vocals' }, music: { bpm: 60, form: [['a', 1, 0], ['b', 1, 3], ['s', .75, 'stop'], ['n', 1.25, 'end']] }, sounds: [{ name: 'gust', for: ['move'], prompt: 'Wind' }, { name: 'sea', seen: 'the picture', during: ['a'], prompt: 'The sea' }, { name: 'shut', seen: 'the picture', for: ['land'], prompt: 'A lid closes', player: 'the cello' }] }; fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j));
  const m = read(d), p = musicPrompt(m.music); assert.equal(m.music.sections[2].end, 11); assert.match(p, /A falling third/); assert.match(p, /goes into the stop at full level/); assert.match(p, /stops dead/); assert.match(p, /never silence/); assert.ok(m.sounds[0].loop); assert.match(bandPrompt(m.sounds[1], m.music), /the cello.*low, round and heavy/s);
  const many = structuredClone(j); many.music.form = [['a', 1, 'stop'], ['b', 1, 2], ['c', 1, 'stop'], ['d', 1, 2], ['e', 1, 'stop'], ['n', 1, 'end']]; fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(many)); assert.throws(() => read(d), e => e.refused && /stops the music 3 times/.test(e.message));
  delete j.composer.stops; fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j)); assert.throws(() => read(d), /composer needs "stops"/); j.composer.stops = 'x'; fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j));
  calc(`sys.path.insert(0, 'engine/audio')
import json, numpy as np
from take import save, music, SR
from pathlib import Path
d = Path(${JSON.stringify(d)}); t = np.arange(16 * SR) / SR; g = np.interp(t, [0, 4, 4.01, 8, 16], [.01, .02, .1, .5, .5]); save(np.stack([g * np.sin(2 * np.pi * 220 * t)] * 2, 1), str(d / 'sound/music.flac')); save(np.random.default_rng(0).normal(size=(4 * SR, 2)) * .05, str(d / 'sound/sea.flac')); (d / 'sound/index.json').write_text(json.dumps(dict(sounds=dict(sea=dict([('for', []), ('during', ['a']), ('loop', True)])))))
P = dict(bpm=60, seconds=16, composer=1, sections=[dict(start=0, end=4, energy=0), dict(start=4, end=8, energy=3), dict(start=8, end=11, energy='stop'), dict(start=11, end=16, energy='end')]); r = music(str(d / 'sound/music.flac'), P); assert r['range'] > 9 and r['lifts'][0] > 3, r
from band import *
s = Track(d); s.play(); x = s.bus['track'].mean(1); rms = lambda a, z: np.sqrt((x[int(a * SR):int(z * SR)] ** 2).mean()); assert .1 < rms(10.5, 11) / rms(7, 8) < .45, (rms(10.5, 11), rms(7, 8)); p = abs(s.bus['place']).max(1); assert p[SR] > 0 and p[6 * SR] == 0; s.map(); s.foley([]); s.finish()
from check import lifts
assert lifts(dict(energy=0), dict(energy=3)) and not lifts(dict(energy='stop'), dict(energy=2)) and not lifts(dict(energy=3), dict(energy='stop'))`);
});
test('something in front of the words is seen, a word that lights up is not', () => {
  calc(`import numpy as np, subprocess
from check import crossed
W, H = 960, 540; g = np.zeros((90, H, W), np.uint8)
for i in range(20): g[:, 255:285, 200 + i * 28:214 + i * 28] = 200
b = g.copy(); g[:20, 255:285, 200:340] = 90
for f in range(40, 60): b[f, 180:360, 200 + (f - 40) * 20:240 + (f - 40) * 20] = 230
P = [[dict(kind='text', id='a', str='words', read=True, full=True, alpha=1, box=[190, 245, 770, 295])]] * 90
def go(v):
    f = ${JSON.stringify(path.join(T, 'cross.mp4'))}; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-pix_fmt', 'yuv420p', f], input=v.tobytes(), check=True); n = []; crossed(f, P, dict(fps=60, w=W, h=H), lambda *a: n.append(a)); return n
assert not go(g) and len(go(b)) == 1, (go(g), go(b))`);
});
test('Codex orders its photographs and the engine takes them between its turns', { skip: process.platform === 'win32' }, () => {
  const n = 'zz-codex-photos', d = path.join(ROOT, 'films', n), fake = path.join(T, 'dircodex'), log = path.join(T, 'dir-asked'); fs.rmSync(d, { recursive: true, force: true }); fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='login'){console.log('Logged in using an API key');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{const first=!fs.existsSync('films/${n}/photos.json');if(first)fs.writeFileSync('films/${n}/photos.json','{"look":"x","photos":[{"name":"a","secs":1,"picture":"y","then":"z"}]}');fs.appendFileSync(${JSON.stringify(log)},JSON.stringify([a.includes('resume'),a.join(' '),p])+'\\n');console.log(JSON.stringify({type:'thread.started',thread_id:'q1'}))})`, { mode: 0o755 });
  try {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { make } from './engine/make.mjs'; await make('say hey', { name: '${n}', agent: 'codex', effort: 'high', rounds: 0, critic: false })`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'dirhome'), DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); assert.equal(r.status, 0, r.stderr);
    const c = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.equal(c.length, 2); assert.match(c[0][1], /model_reasoning_effort=high/); assert.ok(c[1][0]); assert.match(c[1][2], /could not be made[\s\S]*signed in/);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('the orchestra is gone, orchestral music is refused unless the person asked for it, and a picture must rest when the music stops', async () => {
  const { read, musicPrompt } = await import('../engine/compose.mjs'), d = path.join(T, 'film-o'); fs.mkdirSync(d, { recursive: true });
  const c = { sees: 'A radio on a bench', why: 'Ease', kind: 'Dry indie pop', idea: 'A figure that comes home', players: ['nylon guitar', 'upright bass'], begins: 'guitar alone', grows: ['bass'], stops: 'before the name' }, m = { bpm: 90, form: [['a', 1, 0], ['b', 1, 3], ['n', 1, 'end']] }, put = j => fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j)), no = q => assert.throws(() => read(d), e => e.refused && q.test(e.message));
  put({ touch: 'none', composer: c, music: { ...m, by: 'orchestra', orchestra: { idea: '1 - 5 -' } } }); no(/no built-in orchestra/); put({ touch: 'none', composer: { ...c, players: ['full orchestra'] }, music: m }); no(/orders orchestral music/); put({ touch: 'none', composer: { ...c, players: ['full orchestra'] }, music: { ...m, asked: 'a big orchestra please' } }); assert.ok(read(d));
  put({ touch: 'none', composer: { ...c, never: 'orchestra' }, music: { ...m, prompt: 'Close and dry. No orchestra.' } }); const q = musicPrompt(read(d).music); assert.doesNotMatch(q, /feature film|film composer|hall/); assert.match(q, /No orchestra/);
  calc(`import numpy as np
from check import together
S = [dict(name=n, energy=e, **{'from': a, 'to': z}) for n, e, a, z in (('a', 0, 0, 2), ('b', 3, 2, 4), ('s', 'stop', 4, 5), ('n', 'end', 5, 7))]; f = lambda *v: np.repeat(np.array(v, float), 60)
assert not together(f(1, 1, 9, 9, 0, 1, 1), 60, dict(sections=S)); assert 'stops dead' in together(f(1, 1, 9, 9, 9, 1, 1), 60, dict(sections=S))[0][1]; assert 'largest' in together(f(9, 9, 2, 2, 0, 1, 1), 60, dict(sections=S))[0][1]`);
});

test('the picture and the sound share one list of keyframes, and new music is fitted to a picture that is drawn', () => {
  const d = path.join(T, 'film-k'); fs.mkdirSync(d, { recursive: true });
  calc(`sys.path.insert(0, 'engine/audio')
import json, tempfile, numpy as np
from check import keyed
from band import *
from take import accents, load, gusts
K = [dict(beat=4, what='opens', kind='land', weight=3, sound='hit'), dict(beat=8, to=12, what='flies', kind='move', weight=3, sound='swell'), dict(beat=12, to=15, what='waits', kind='hold', weight=1, sound='rest')]
from take import fit, SR
def beats(at): # a steady pattern with a clear chord at these seconds
    t = np.arange(12 * SR) / SR; x = .02 * np.sin(2 * np.pi * 220 * t); [x.__setitem__(slice(int(a * SR), int(a * SR) + SR), x[int(a * SR):int(a * SR) + SR] + .5 * np.exp(-np.arange(SR) / SR * 6) * sum(np.sin(2 * np.pi * h * np.arange(SR) / SR) for h in (130, 261, 392, 1500)) / 4) for a in at]; return np.stack([x, x], 1)
x = beats([2.0, 4.08, 5.93, 9.0]); P = [dict(beat=b, sound='hit', weight=2) for b in (4, 8, 12)] + [dict(beat=20, sound='hit', weight=2)]; y, met = fit(x, dict(bpm=120, keys=P)); H = [t for t, v in accents(y) if v >= .7]
assert met == [4, 8, 12] and len(y) == len(x) and all(min(abs(h - t) for h in H) < .02 for t in (2, 4, 6)) and min(abs(h - 9) for h in H) < .06, (met, H) # met, and the rest stays where it was. Nothing is made up for a hit that is not there
q = Path(tempfile.mkdtemp()); (q / 'keys.json').write_text(json.dumps(K)); answer(q, .5, accents(x)); k = json.loads((q / 'keys.json').read_text()); assert abs(k[0]['heard'] - 2) < .05 and k[1]['until'] == 6 and 'heard' not in k[1], k; A = accents(x)
still = np.full(8 * 60, .3); still[118:123] = 9; r = keyed(k, [], [2.0], A, still, 60); assert all(q['ok'] for q in r), r; json.dumps(r)
assert not keyed(k, [], [2.3], A, still, 60)[0]['ok']
g = np.random.default_rng(1).standard_normal((SR * 4, 2)); w = filt(g.T, 'lp', 5000).T * np.hanning(SR * 4)[:, None]; t = np.arange(SR * 4) / SR; tone = np.stack([np.sin(2 * np.pi * 220 * t)] * 2, 1) * .2
assert sum(b - a for a, b in gusts(tone + .05 * w)) > .5 and sum(b - a for a, b in gusts(x)) == 0, (gusts(tone + .05 * w), gusts(x))`);
});
test('every scene change lands on something you hear, and nothing is heard without a cause', async () => {
  const d = path.join(T, 'film-j'); fs.mkdirSync(d, { recursive: true });
  calc(`sys.path.insert(0, 'engine/audio')
import json, numpy as np
from check import joins, landed, reasons, motion
from band import *
from take import accents, load
f = np.full(8 * 60, .3); bump = lambda t: f.__setitem__(slice(int(t * 60) - 6, int(t * 60) + 6), f[int(t * 60) - 6:int(t * 60) + 6] + 12 * np.hanning(12)); [bump(t) for t in (2, 4.5, 6.32)]
J = joins(f, 60); assert [round(j['t'], 1) for j in J] == [2.0, 4.5, 6.3], J
class Quiet(Song):
    def play(self): t = np.arange(self.n) / SR; self.add('bed', np.sin(2 * np.pi * 196 * t) * .1 + np.sin(2 * np.pi * 293.7 * t) * .05, 0); [self.add('bed', note('piano', 67, 1, .8), q, .5) for q in (0, 1, 3, 5, 7)]; return self
s = Quiet(${JSON.stringify(d)}, 'sunny', 'G', [('a', 4, 0)], bpm=120); (s.here / 'motion.json').write_text(json.dumps(dict(fps=60, amount=[.2] * 481, x=[0.] * 481, y=[0.] * 481, zoom=[0.] * 481, joins=J, peaks=[]))); s.play(); s.foley([]); s.finish()
A = accents(load(str(s.here / 'score.wav'))); miss, share = landed(J, A); assert [round(j['t'], 1) for j in miss] == [2.0, 4.5, 6.3], (miss, A) # nothing is struck on top to save them
assert len(reasons(dict(sounds=[dict(name='a', prompt='Soft wind', **{'for': ['open']}), dict(name='b', prompt='Soft wind', seen='the sail', **{'for': ['open']}), dict(name='c', prompt='one note', **{'for': ['click']}), dict(name='d', prompt='Paper', loop=True, **{'for': ['move']})]))) == 4`);
  const { cue } = await import('../engine/kit/studio.js'), c = cue({ beat: .5, sections: [], accents: [[3.9, 1.4], [4.02, .75], [6, 1]] }); assert.equal(c.hit(4), 3.9); assert.equal(c.hit(8.1), 8);
});
test('one agent draws and another composes: each in its own conversation, on one plan', { skip: process.platform === 'win32' }, () => {
  const n = 'zz-duo', d = path.join(ROOT, 'films', n), b = path.join(T, 'duobin'), fake = path.join(T, 'duocodex'), log = path.join(T, 'duo-asked'), home = path.join(T, 'duohome'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(b, { recursive: true });
  const form = [['a', 2, 0], ['b', 2, 3], ['n', 1, 'end']], order = { touch: 'felt', composer: { sees: 'A cable in the dark', why: 'Awe', kind: 'Slow deep house', idea: 'A fifth', players: ['felt piano'], begins: 'one', grows: ['more'], stops: 'at the name' }, music: { bpm: 120, key: 'C major', form } };
  calc(`sys.path.insert(0, 'engine/audio')
from band import *
s = Song('${T}', feel='house', bpm=120, form=[('a', 2, 0), ('b', 2, 3), ('n', 1, 'end')], tail=2.); s.play(); s.finish('${T}/duo.wav')`);
  fs.writeFileSync(path.join(b, 'claude'), `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='--version')process.exit();let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(['picture',a.join(' '),p])+'\\n');if(/PLAN.md: for each scene/.test(p))fs.writeFileSync('films/${n}/PLAN.md','x');else fs.writeFileSync('films/${n}/film.js','export default {}');console.log(JSON.stringify({type:'result',session_id:'c1',result:'ok'}))})`, { mode: 0o755 });
  fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='login'){console.log('Logged in using ChatGPT');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{if(/^Use the Sound tool/.test(p))return fs.copyFileSync('${T}/duo.wav','take.wav');fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(['sound',a.join(' '),p])+'\\n');if(/You are the composer/.test(p))fs.writeFileSync('films/${n}/sound.json',${JSON.stringify(JSON.stringify({ ...order, composer: { ...order.composer, sees: '' } }))});else if(/did not take/.test(p))fs.writeFileSync('films/${n}/sound.json',${JSON.stringify(JSON.stringify(order))});else fs.writeFileSync('films/${n}/music.js','export default {}');console.log(JSON.stringify({type:'thread.started',thread_id:'x1'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Largest at 3.9 s'}}))})`, { mode: 0o755 });
  try {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { make } from './engine/make.mjs'; await make('say hey', { name: '${n}', model: 'claude-opus-5-6', effort: 'max', rounds: 0, critic: false })`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PATH: b + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: home, DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); assert.equal(r.status, 0, r.stderr);
    const c = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.deepEqual(c.map(x => x[0]), ['picture', 'sound', 'sound', 'sound', 'picture', 'sound'], r.stdout); assert.match(c[2][2], /did not take films\/zz-duo\/sound\.json: .*needs "sees"/, 'an order the engine refuses goes back to the composer, who stays on the film'); c.splice(2, 1); assert.match(c[0][1], /--model claude-opus-5-6 --effort max/); assert.match(c[1][1], /--model gpt-6\.3-astra.*model_reasoning_effort=max/); assert.match(c[2][1], /resume x1/); assert.match(c[3][1], /--resume c1/); assert.match(c[3][2], /Largest at 3\.9 s/); assert.match(c[4][2], /picture is drawn/);
    assert.ok(fs.existsSync(path.join(d, 'sound/music.flac'))); const s = JSON.parse(fs.readFileSync(path.join(d, 'session.json'))); assert.equal(s.id, 'c1'); assert.equal(s.ear.id, 'x1');
    // in a style with its own stand-in the composer is asked for real music, and may still write the score straight away
    fs.rmSync(d, { recursive: true, force: true }); fs.rmSync(log); fs.writeFileSync(fake, fs.readFileSync(fake, 'utf8').replace(/fs\.writeFileSync\('films\/zz-duo\/sound\.json',/, "fs.writeFileSync('films/zz-duo/score.py',"));
    const q = spawnSync(process.execPath, ['--input-type=module', '-e', `import { make } from './engine/make.mjs'; await make('say hey', { name: '${n}', style: 'living-pictures', rounds: 0, critic: false })`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PATH: b + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: home, DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); assert.equal(q.status, 0, q.stderr);
    const e = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.deepEqual(e.map(x => x[0]), ['picture', 'sound', 'sound', 'picture', 'sound'], q.stdout); assert.match(e[1][2], /the richest thing the idea can carry/); assert.doesNotMatch(q.stdout, /went back|could not finish/); assert.ok(!fs.existsSync(path.join(d, 'sound.json')));
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});
test('with two artists, a note about sound goes to the composer and is checked by ear, and one about the picture to the one who draws', { skip: process.platform === 'win32' }, async () => {
  const http = await import('node:http'), n = 'zz-notes', d = path.join(ROOT, 'films', n), b = path.join(T, 'twobin'), fake = path.join(T, 'twocodex'), log = path.join(T, 'two-asked'), asked = []; fs.mkdirSync(b, { recursive: true }); fs.rmSync(d, { recursive: true, force: true });
  const wrap = (who, body) => `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2),d='films/${n}';if(a[0]==='--version')process.exit();if(a[0]==='login'){console.log('Logged in using an API key');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(['${who}',p])+'\\n');${body}})`;
  fs.writeFileSync(path.join(b, 'claude'), wrap('picture', `let t='ok';if(/JSON only/.test(p))t='{"notes":[{"note":1,"fixed":"yes","why":"Blue."}]}';else{fs.writeFileSync(d+'/film.js',fs.readFileSync(d+'/film.js','utf8').replace('#ff0000','#0044ff'));fs.writeFileSync(d+'/feedback/answers.json','[{"note":1,"from":0,"to":0.4,"did":"It is blue."}]')}console.log(JSON.stringify({type:'result',session_id:'c1',result:t}))`), { mode: 0o755 });
  fs.writeFileSync(fake, wrap('sound', `const all=/No wind/.test(p)?(p.match(/^\\d+\\. .*\\n"""\\nNo wind/m)||['0'])[0]:'0';if(parseInt(all))fs.writeFileSync(d+'/feedback/answers-sound.json',JSON.stringify([{note:parseInt(all),did:'The wind is gone.',all:true}]));fs.appendFileSync(d+'/score.py','# quieter\\n');console.log(JSON.stringify({type:'thread.started',thread_id:'x1'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'I took the wind out'}}))`), { mode: 0o755 });
  const s = http.createServer((q, r) => { let t = ''; q.on('data', x => t += x).on('end', () => { const ours = t.includes('A client watched a short film'); if (ours) asked.push(t.length); r.end(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: ours ? JSON.stringify({ fixed: asked.length > 1 ? 'yes' : 'no', why: 'A hiss is left.' }) : '{"score":8,"wrong":[]}' }] }] })) }) }); await new Promise(o => s.listen(0, '127.0.0.1', o));
  const go = notes => new Promise(ok => { fs.rmSync(log, { force: true }); const p = spawn(process.execPath, ['--input-type=module', '-e', `import { rework } from './engine/make.mjs'; await rework(${JSON.stringify(notes)}, { name: '${n}' })`], { cwd: ROOT, env: { ...process.env, PATH: b + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'twohome'), DISTILL_CELL: '0', OPENAI_API_KEY: 'sk-' + 'k'.repeat(30), DISTILL_OPENAI_URL: `http://127.0.0.1:${s.address().port}` } }); let e = ''; p.stderr.on('data', x => e += x); p.on('close', c => { assert.equal(c, 0, e); ok(fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse)) }) }), last = () => JSON.parse(fs.readFileSync(d + '/feedback/rounds.json')).rounds.at(-1);
  try {
    small(d); const c = await go([{ text: 'Not red', from: 0, to: .4 }, { text: 'No wind' }]); assert.equal(c[0][0], 'sound'); assert.match(c[0][1], /You are the composer/); assert.equal(c[1][0], 'picture'); assert.match(c[1][1], /I took the wind out/); const again = c.find(x => /A hiss is left/.test(x[1])); assert.equal(again[0], 'sound'); assert.ok(c.filter(x => /JSON only/.test(x[1])).every(x => !/No wind/.test(x[1])));
    assert.deepEqual(last().answers.map(a => [a.by, a.fixed]), [['picture', 'yes'], ['sound', 'yes']]); assert.equal(last().state, 'done');
    const only = await go([{ text: 'No wind' }]); assert.ok(!only.some(x => x[0] === 'picture' && /marked what they do not like/.test(x[1])), 'nothing to draw'); assert.match(last().answers[0].did, /^The wind is gone/);
  } finally { s.closeAllConnections(); s.close(); fs.rmSync(d, { recursive: true, force: true }) }
});

test('a two-artist rework that is stopped, or killed, while either one works leaves the film as it was watched', { skip: process.platform === 'win32' }, async () => {
  const { recover, book, versions } = await import('../engine/notes.mjs'), n = 'zz-broken', d = path.join(ROOT, 'films', n), b = path.join(T, 'brokenbin'), fake = path.join(T, 'brokencodex'), here = path.join(T, 'broken-here'), kids = path.join(T, 'broken-kids'); fs.mkdirSync(b, { recursive: true });
  const wrap = (who, body) => `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2),d='films/${n}';if(a[0]==='--version')process.exit();if(a[0]==='login'){console.log('Logged in using an API key');process.exit()}process.stdin.resume().on('end',()=>{fs.appendFileSync(${JSON.stringify(kids)},process.pid+' ');${body};if(process.env.HANG==='${who}'){fs.writeFileSync(${JSON.stringify(here)},'');setInterval(()=>{},1e3)}})`;
  fs.writeFileSync(path.join(b, 'claude'), wrap('picture', `fs.writeFileSync(d+'/film.js',fs.readFileSync(d+'/film.js','utf8').replace('#ff0000','#0044ff'));fs.writeFileSync(d+'/new.js','')`), { mode: 0o755 });
  fs.writeFileSync(fake, wrap('sound', `fs.appendFileSync(d+'/score.py','# quieter\\n');fs.writeFileSync(d+'/feedback/answers-sound.json','[{"note":1,"did":"Quieter."}]');console.log(JSON.stringify({type:'thread.started',thread_id:'x1'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Quieter'}}))`), { mode: 0o755 });
  try {
    for (const who of ['sound', 'picture']) for (const how of ['SIGTERM', 'SIGKILL']) {
      fs.rmSync(d, { recursive: true, force: true }); small(d); for (const f of [here, kids]) fs.rmSync(f, { force: true }); const film = fs.readFileSync(d + '/film.js', 'utf8'), score = fs.readFileSync(d + '/score.py', 'utf8');
      const p = spawn(process.execPath, ['--input-type=module', '-e', `import { rework } from './engine/make.mjs'; const c = new AbortController; process.on('SIGTERM', () => c.abort()); await rework([{ text: 'Too loud and red' }], { name: '${n}', signal: c.signal }).catch(() => {}); process.exit()`], { cwd: ROOT, env: { ...process.env, PATH: b + ':' + process.env.PATH, HANG: who, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'brokenhome'), DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); let e = ''; p.stderr.on('data', x => e += x); const end = new Promise(ok => p.on('close', ok));
      for (let i = 0; !fs.existsSync(here); i++) { assert.ok(i < 600 && p.exitCode === null, `${who} never began: ${e}`); await new Promise(ok => setTimeout(ok, 100)) }
      assert.notEqual(fs.readFileSync(d + '/score.py', 'utf8'), score); p.kill(how); if (how === 'SIGKILL') for (const k of fs.readFileSync(kids, 'utf8').trim().split(' ')) try { process.kill(+k, 'SIGKILL') } catch { } await end; if (how === 'SIGKILL') recover(d);
      assert.equal(book(d).rounds.at(-1).state, 'stopped', `${who} ${how}`); assert.equal(fs.readFileSync(d + '/film.js', 'utf8'), film); assert.equal(fs.readFileSync(d + '/score.py', 'utf8'), score); assert.ok(!fs.existsSync(d + '/new.js')); assert.deepEqual(versions(d), []);
    }
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('no film makes anyone jump and none has a whoosh: a leap is led into, moving air is refused, and the music has to suit the film', async () => {
  const { read, musicPrompt } = await import('../engine/compose.mjs'), { question } = await import('../engine/hear.mjs'), d = path.join(T, 'film-leap'); fs.mkdirSync(d, { recursive: true });
  calc(`sys.path.insert(0, 'engine/audio')
import numpy as np
from band import *
from synth import whoosh
from take import leaps, lead_in, airy, music, accents, save, place, laid
t = np.arange(20 * SR) / SR; q = np.where(t < 13, np.where(t < 10, .3, .3 * 10 ** (-(t - 10) * 26 / 60)), .3); b = np.exp(-(t % .5) * 5); x = np.stack([np.sin(2 * np.pi * 220 * t) * q * b] * 2, 1)
j = leaps(x); assert len(j) == 1 and abs(j[0][0] - 13) < .2 and j[0][1] > 12, j
y = lead_in(x); assert not leaps(y, 11) and any(abs(a - 13) < .03 for a, _ in accents(y)), leaps(y, 5)
S = [dict(name=n, start=a, end=z, energy=e) for n, a, z, e in (('a', 0, 10, 2), ('b', 10, 13, 0), ('c', 13, 20, 3))]; save(x, '${d}/m.wav'); r = music('${d}/m.wav', dict(bpm=120, seconds=20, sections=S)); assert any('uneven' in w or 'silent' in w for w in r['wrong']), r; o = place(x, dict(bpm=120, seconds=20, sections=S)); F = laid(x, dict(bpm=120, seconds=20, sections=S), o[0], o[1], o[2])[0]; assert leaps(x, 14.) and not leaps(F, 14.), 'the fader leads into it'
two = lambda v: v if v.ndim == 2 else np.stack([v, v], 1); assert airy(two(whoosh())) and not airy(note('pizz', 60, 1, .8)) and not airy(note('celli', 50, 1.5, .8))
from check import ears
o = []; say = lambda *a: o.append(a); ears(dict(score=8, suits=4, why='It could be any film', wrong=[dict(at=3, what='A whoosh goes by')], first='Listen to the subject'), say); assert [a[0] for a in o] == ['P1', 'P1'], o`);
  const c = { sees: 'A radio on a bench', why: 'Ease', kind: 'Dry indie pop', idea: 'A figure that comes home', players: ['guitar'], begins: 'guitar alone', grows: ['bass'], stops: 'before the name', never: 'whooshes' }, m = { bpm: 120, form: [['a', 2, 0], ['b', 2, 3], ['n', 1, 'end']] }, put = j => fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j));
  put({ touch: 'none', composer: c, music: { ...m, prompt: 'Warm guitar. No risers, no wind.' }, sounds: [{ name: 'gust', for: ['open'], seen: 'the curtain', prompt: 'A gust of air' }, { name: 'latch', for: ['land'], seen: 'the latch', prompt: 'A latch, no whoosh' }] }); const j = read(d); assert.deepEqual(j.sounds.map(s => s.name), ['latch']); assert.match(musicPrompt(j.music), /A radio on a bench[\s\S]*no whoosh/);
  put({ touch: 'none', composer: { ...c, grows: ['a rising whoosh'] }, music: m }); assert.throws(() => read(d), /whoosh/); put({ touch: 'none', composer: { ...c, sees: '' }, music: m }); assert.throws(() => read(d), e => e.refused && /needs "sees"/.test(e.message));
  put({ touch: 'none', composer: { ...c, players: ['celli', 'soft winds', 'two horns'], begins: 'the winds alone, then a wind quintet' }, music: m }); assert.ok(read(d)); put({ touch: 'none', composer: { ...c, begins: 'wind through the trees' }, music: m }); assert.throws(() => read(d), e => e.refused && /moving air/.test(e.message)); assert.match(question({}, {}, 'A radio wakes up'), /A radio wakes up/);
});

test('what is touched on the screen is played into the music: on its frame, on a note the music plays, with room made for it', () => {
  const d = path.join(T, 'film-touch'); fs.mkdirSync(path.join(d, 'sound'), { recursive: true });
  fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify({ touch: 'shell', marks: [{ t: 8, mute: true }, { t: 2.13, note: '3' }], music: { bpm: 120, key: 'C major', form: [['a', 4, 2], ['n', 1, 'end']] } })); fs.writeFileSync(path.join(d, 'sound/index.json'), '{"sounds":{}}');
  fs.writeFileSync(path.join(d, 'marks.json'), JSON.stringify({ marks: [{ t: 1, kind: 'land' }, { t: 2.13, kind: 'click' }, { t: 3, kind: 'pop' }, { t: 3.25, kind: 'pop' }, { t: 3.5, kind: 'pop' }, { t: 5, kind: 'slide' }, { t: 6, kind: 'land', mute: true }, { t: 7, kind: 'drop', weight: 3 }, { t: 8, kind: 'land' }] }));
  const r = calc(`sys.path.insert(0, 'engine/audio')
import json, subprocess
from groove import *
from groove import _write
x = np.zeros((10 * SR, 2))
for k in range(5):
    y = glow([57, 60, 64, 69], 2.1, .6); x[k * 2 * SR:k * 2 * SR + len(y)] += .3 * y[:len(x) - k * 2 * SR]
for k in range(20): y = thump(); a = k * SR // 2; x[a:a + len(y)] += .5 * y[:len(x) - a, None]
_write('${d}/m.wav', x); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '${d}/m.wav', '${d}/sound/music.flac'], check=True)
from band import *; s = Track('${d}'); s.play(); raw = s.bus['track'].copy(); s.map(); s.foley(); hp = lambda y: float(np.sqrt((filt(y.mean(1), 'hp', 700)[int(1.01 * SR):int(1.06 * SR)] ** 2).mean()))
t = abs(s.bus['touch']).max(1); first = [int(np.argmax(t[int((q - .1) * SR):int((q + .1) * SR)] > .1 * t.max())) / SR - .1 for q in (1, 2.13, 7)]; out = dict(at=[round(h[0], 3) for h in s.hits], notes=s.notes, off=max(abs(q) for q in first), dip=hp(s.bus['track']) / hp(raw)); s.finish(); out['mix'] = json.loads(open('${d}/mix.json').read()); print(json.dumps(out))`);
  const o = typeof r === 'string' ? JSON.parse(r.trim().split('\n').at(-1)) : r; assert.deepEqual(o.at, [1, 2.13, 3, 3.25, 3.5, 7]); assert.ok(o.off < .012, `${o.off}`); assert.ok(o.dip < .85, `${o.dip}`); assert.equal(o.mix.touches.length, 6);
  assert.equal(o.notes[1][1], 76, 'a degree is counted in the key of the piece');
  assert.ok(o.notes.every(n => [9, 0, 4].includes(n[1] % 12)), JSON.stringify(o.notes)); assert.ok(o.notes[3][1] > o.notes[2][1], 'things that follow one another climb');
});
test('an order needs a kind of music and says what its things sound like', async () => {
  const { read, musicPrompt } = await import('../engine/compose.mjs'), d = path.join(T, 'film-kind'); fs.mkdirSync(d, { recursive: true });
  const c = { sees: 'A creature that does chores', why: 'Glee', kind: 'Electro pop', idea: 'Two bars that climb', players: ['a rubber pluck'], begins: 'the pluck', grows: ['drums'], stops: 'before the name' }, m = { bpm: 128, form: [['a', 2, 1], ['n', 1, 'end']] }, put = j => fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j));
  put({ composer: { ...c, kind: '', sees: '' }, music: m }); assert.throws(() => read(d), e => ['sees', 'kind', 'touch'].every(q => e.message.includes(`needs "${q}"`)), 'all that is missing is named at once');
  put({ composer: { ...c, kind: '' }, touch: 'shell', music: m }); assert.throws(() => read(d), /needs "kind"/); put({ composer: c, music: m }); assert.throws(() => read(d), e => e.refused && /needs "touch"/.test(e.message)); put({ composer: c, touch: { tone: 9 }, music: m }); assert.throws(() => read(d), /touch\.tone/);
  put({ composer: c, touch: 'shell', music: m }); const q = musicPrompt(read(d).music); assert.match(q, /Electro pop/); assert.match(q, /Leave them room/); assert.match(q, /One even level/); put({ composer: c, touch: 'none', music: m }); assert.doesNotMatch(musicPrompt(read(d).music), /Leave them room/);
});
test('the engine never says what kind of music it is, and an order fits into what the sound tool takes', async () => {
  const { read, musicPrompt } = await import('../engine/compose.mjs'), { sound } = await import('../engine/openai.mjs'), d = path.join(T, 'film-own'); fs.mkdirSync(d, { recursive: true }); const put = j => fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify(j)), KIND = /\b(house|techno|garage|electro|hip.?hop|pop|soul|jazz|piano|marimba|kalimba|rhodes|guitar|pluck|synth|drums?|bass|\d+ to \d+ bpm)\b/i;
  const c = { sees: 'Q', why: 'Q', weighed: ['one kind', 'SECRET other'], kind: 'Q', idea: 'Q', players: ['Q'], begins: 'Q', grows: ['Q'], stops: 'Q' }, music = { bpm: 96, form: [['a', 2, 1], ['b', 2, 2], ['c', 1, 0], ['s', .5, 'stop'], ['d', 2, 3], ['n', 1, 'end']] }; put({ composer: c, touch: 'none', music }); const m = read(d).music; m.keys = Array.from({ length: 60 }, (_, i) => ({ beat: i, to: i + 1, weight: 1 + i % 3, sound: ['hit', 'swell', 'rest'][i % 3 && i % 7 % 3] })); const p = musicPrompt(m);
  assert.doesNotMatch(p, KIND); assert.doesNotMatch(p, /SECRET/); assert.ok(p.length < 3000, String(p.length)); const skill = fs.readFileSync(path.join(ROOT, 'skills/score/SKILL.md'), 'utf8'), head = skill.slice(0, skill.indexOf('## Put the picture on it')); assert.equal(KIND.exec(head)?.[0], undefined); assert.match(head, /You decide, alone/);
  put({ composer: { ...c, idea: 'long words '.repeat(400) }, touch: 'none', music }); assert.throws(() => read(d), e => e.refused && /says too much/.test(e.message) && /idea \d{4}/.test(e.message) && !/limit/.test(e.message)); for (const code of [0, 1]) { const poor = path.join(T, 'poorcodex' + code); fs.writeFileSync(poor, `#!/usr/bin/env node\nprocess.stdin.resume().on('end',()=>{console.log(JSON.stringify({type:'turn.failed',error:{message:'Your workspace is out of credits. Ask your workspace owner to refill'}}));process.exitCode=${code}})`, { mode: 0o755 }); const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { sound } from './engine/openai.mjs'; await sound({ prompt: 'x', seconds: 1 }, '/tmp/none.wav').catch(e => console.log(e.message))`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, DISTILL_CODEX: poor, DISTILL_HOME: path.join(T, 'poorhome') } }); assert.match(r.stdout, /reached its limit.*out of credits/, r.stderr) }
  await assert.rejects(sound({ prompt: 'x'.repeat(4001), seconds: 1 }, path.join(d, 'x.wav')), e => e.refused && !/limit/.test(e.message));
});
test('a hole in a generated take is found, and the notes before it ring on through it', () => {
  calc(`sys.path.insert(0, 'engine/audio')
import numpy as np
from take import *
b = .5; x = np.zeros((14 * SR, 2)); g = np.random.default_rng(0); t = np.arange(SR // 2) / SR
for k in range(24):
    if 10 <= k < 13: continue
    y = sum(np.sin(2 * np.pi * f * t) for f in (220, 277.2, 329.6)) * np.exp(-t * 3) * .1; y += .3 * np.sin(2 * np.pi * 55 * t) * np.exp(-t * 14); x[int(k * b * SR):][:len(t)] += y[:, None]
P = dict(bpm=120., seconds=12., sections=[dict(start=0., end=5., energy=2), dict(start=5., end=6.5, energy='stop'), dict(start=6.5, end=10., energy=3), dict(start=10., end=12., energy='end')])
H, ref = holes(x, 10.); assert len(H) == 1 and abs(H[0][0] - 5) < .3 and abs(H[0][1] - 6.5) < .11, H
y = ring(x, 10.); assert leaps(x, 14.) and not leaps(y, 14.), (leaps(x), leaps(y)); assert level(y, 5.4, 6.3) > ref - 18 and not gusts(y); assert np.allclose(y[7 * SR:], x[7 * SR:]) and np.allclose(y[:4 * SR], x[:4 * SR])
u = np.arange(12 * SR) / SR; held = np.stack([.1 * np.sin(2 * np.pi * 220 * u) + .1 * np.sin(2 * np.pi * 330 * u)] * 2, 1); K = dict(P, keys=[dict(beat=8, weight=3, sound='hit')]); L = lean(held, K); assert not any(abs(q - 4) < .07 for q, v in accents(held) if v >= .7) and any(abs(q - 4) < .07 for q, v in accents(L) if v >= .7), accents(L); assert np.allclose(L[:3 * SR], held[:3 * SR]) # a held chord leans into the frame where the picture lands
o = place(x, P)[1]; assert o < .05, o # it is heard from the first instant, so it is never called late`);
});
test('new music for a finished film: the composer starts over, finds nothing of the old music, and the picture stays', { skip: process.platform === 'win32' }, async () => {
  const { unheard, anew } = await import('../engine/make.mjs'); assert.ok(anew([{ text: 'Only the sound changes. Order new music.' }]) && !anew([{ text: 'The music gets loud again' }]) && !anew([{ text: 'New music', from: 1, to: 2 }]) && !anew([{ text: 'It feels empty' }]));
  assert.equal(unheard('# Plan\nA pen writes. The harp answers in D major.\n**We hear** a cello.\n- The card opens.'), '# Plan\nA pen writes.\n- The card opens.');
  const n = 'zz-anew', d = path.join(ROOT, 'films', n), bin = path.join(T, 'bin-anew'), fake = path.join(T, 'anewcodex'), log = path.join(T, 'anew-asked'), wav = path.join(T, 'anew.wav'), put = (f, x) => fs.writeFileSync(path.join(d, f), typeof x === 'string' ? x : JSON.stringify(x)); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); fs.mkdirSync(bin, { recursive: true });
  try {
    const mk = spawnSync(python, ['-c', `import sys;sys.path.insert(0,'engine/audio')\nfrom band import *\ns=Song('${T}',feel='house',bpm=120,form=[('open',1,2),('name',1,'end')],tail=2.);s.play();s.finish('${wav}')`], { cwd: ROOT, encoding: 'utf8' }); assert.equal(mk.status, 0, mk.stderr); fs.rmSync(path.join(T, 'music.js'), { force: true });
    put('music.js', `export default ${JSON.stringify({ bpm: 120, beat: .5, bars: 2, dur: 4, sections: [{ name: 'open', bar: 0, bars: 1, energy: 2, from: 0, to: 2 }, { name: 'name', bar: 1, bars: 1, energy: 'end', from: 2, to: 4 }], accents: [[0, 1], [2, 1]] })};\n`);
    put('film.js', `import music from './music.js';\nexport default {title:'Hey',mark:false,w:320,h:180,fps:60,dur:music.dur,bpm:music.bpm,shots:[{name:'open',from:0,to:2,draw(k,t){k.bg('#ff0000')}},{name:'name',from:2,to:4,draw(k,t){k.bg('#111111')}}],marks:[{t:2,kind:'land'}]}`);
    put('PLAN.md', 'A red room. The harp plays A.\n'); put('sound.json', { composer: { kind: 'Old harp piece' }, touch: 'wood', music: { bpm: 120, key: 'D major', form: [['open', 1, 2, 'harp'], ['name', 1, 'end']] } }); put('score.py', `import sys;sys.path.insert(0,'engine')\nfrom audio.synth import *\n# harp\ns=Session(4,bpm=120)\ns.add('drums',kick(),at=0,gain=.9)\ns.master('${d}/score.wav')\n`); put('session.json', { agent: 'claude', id: 's1', ear: { agent: 'codex', id: 'old-talk' } }); put('keys.json', [{ scene: 'open', beat: 4, what: 'it turns dark', kind: 'cut', weight: 3, sound: 'hit' }]);
    const b = spawnSync(process.execPath, [CLI, 'build', d], { cwd: ROOT, encoding: 'utf8' }); assert.ok(fs.existsSync(d + '/film.mp4'), b.stderr);
    fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env node\nif(process.argv[2]==='--version'){console.log('t');process.exit()}process.stdin.on('data',()=>{}).on('end',()=>console.log(JSON.stringify({type:'result',session_id:'s1',result:'done'})))`, { mode: 0o755 });
    fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv.slice(2);if(a[0]==='login'){console.log('Logged in using ChatGPT');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{
if(p.includes('sound.generate_audio')){fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({tool:p})+'\\n');if(process.env.FAKE_REFUSE)console.log(JSON.stringify({type:'item.completed',item:{type:'mcp_tool_call',result:{content:[{type:'text',text:'caption.description [maxLength]: String longer than maxLength 4000 https://x.y/secret'}]}}}));else fs.copyFileSync(${JSON.stringify(wav)},'take.wav');return}
const d='films/${n}/',f=d+'sound.json',j=JSON.parse(fs.readFileSync(f));fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({p,resume:a.includes('resume'),order:j,plan:fs.readFileSync(d+'PLAN.md','utf8'),score:fs.readFileSync(d+'score.py','utf8')})+'\\n');
if(p.includes(d+'answers-sound.json'))fs.writeFileSync(d+'answers-sound.json','[{"note":1,"did":"Pipes play now.","all":true}]');j.composer={sees:'a red room',why:'calm',kind:'Something else',idea:'one note',players:['a pipe'],begins:'the pipe',grows:['a second pipe'],stops:'nowhere'};j.touch='glass';j.music.form=[['open',1,2],['name',1,'end']];fs.writeFileSync(f,JSON.stringify(j));console.log(JSON.stringify({type:'thread.started',thread_id:'new-talk'}))})`, { mode: 0o755 });
    fs.writeFileSync(d + '/film.sha', fs.readFileSync(d + '/film.sha', 'utf8').split('\n')[0]); // a film from before the picture had a line of its own
    const go = env => { fs.rmSync(log, { force: true }); const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { rework } from './engine/make.mjs'; const said = []; try { await rework([{ text: 'Only the sound changes. Order new music.' }], { name: '${n}', log: (k, s) => said.push(s) }); console.log(JSON.stringify({ said })) } catch (e) { console.log(JSON.stringify({ said, no: e.message })) }`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PATH: bin + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'anewhome'), DISTILL_CELL: '0', OPENAI_API_KEY: '', ...env } }); assert.equal(r.status, 0, r.stderr); return { ...JSON.parse(r.stdout.trim().split('\n').pop()), asked: fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse) } };
    const md5 = () => spawnSync('ffmpeg', ['-v', 'error', '-i', d + '/film.mp4', '-map', '0:v', '-c', 'copy', '-f', 'md5', '-'], { encoding: 'utf8' }).stdout, was = md5(), before = fs.readFileSync(d + '/sound.json', 'utf8');
    fs.mkdirSync(d + '/sound/takes', { recursive: true }); fs.writeFileSync(d + '/sound/takes/music-3.wav', 'an old take'); const x = go({ FAKE_REFUSE: '1' }); assert.ok(fs.existsSync(d + '/sound/takes/music-3.wav'), 'the old takes stay until there are new ones'); assert.match(x.no || '', /refused the order.*maxLength/); assert.ok(!x.no.includes('secret')); assert.ok(!x.said.some(q => /went back/.test(q) && /maxLength/.test(q))); assert.ok(x.asked.some(q => q.p?.includes('did not take'))); assert.equal(fs.readFileSync(d + '/sound.json', 'utf8'), before, 'without new music the film is as it was'); assert.equal(md5(), was);
    const y = go({}), first = y.asked[0]; assert.ok(!fs.existsSync(d + '/sound/takes/music-3.wav') || JSON.parse(fs.readFileSync(d + '/sound/index.json')).music.takes.length >= 3); if (JSON.parse(fs.readFileSync(d + '/sound/index.json')).music.score < 6) assert.ok(y.asked.some(q => q.p?.includes('What was wrong with them'))); assert.ok(!y.no, y.no); assert.ok(!first.resume, 'a conversation of its own'); assert.deepEqual(first.order, { music: { bpm: 120, form: [['open', 1], ['name', 1]] } }); assert.doesNotMatch(first.plan + first.score + first.p, /harp/i); assert.match(first.p, /yours alone to decide/); assert.ok(y.asked.some(q => q.tool?.includes('Something else'))); assert.equal(md5(), was, 'the picture has not moved'); const { book } = await import('../engine/notes.mjs'), told = book(d).rounds.at(-1); assert.equal(told.state, 'done'); assert.deepEqual([told.answers[0].by, told.answers[0].did], ['sound', 'Pipes play now.']); assert.ok(!fs.existsSync(d + '/answers-sound.json'));
    { const { read } = await import('../engine/compose.mjs'), f = d + '/sound.json', held = fs.readFileSync(f, 'utf8'), j = JSON.parse(held); j.composer.idea = 'A long story. '.repeat(400); fs.writeFileSync(f, JSON.stringify(j)); assert.throws(() => read(d), /says too much/); read(d, () => { }, 'knock'); fs.writeFileSync(f, held) } // a note on one small sound never forces other music
    assert.equal(JSON.parse(fs.readFileSync(d + '/session.json')).ear.id, 'new-talk');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='.05*sin(2*PI*220*t)*lt(mod(t,.77),.1)':s=48000:d=6", '-ac', '2', wav]); const z = go({}), again = z.asked.filter(q => q.p?.includes('What was wrong with them')); assert.equal(again.length, 1, 'a weak order is thought over once'); assert.ok(z.said.some(q => /thinks the order over/.test(q)) && z.said.some(q => /first music was the better one/.test(q)), z.said.join('\n')); assert.equal(md5(), was);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});
test('a drawn film keeps its own clock: new music does not move the picture, whatever its parts are called', async () => {
  const { stamp, mark, fresh, drawn, freeze, frozen } = await import('../engine/stamp.mjs'), d = path.join(T, 'film-clock'); fs.mkdirSync(d, { recursive: true }); const put = (f, x) => fs.writeFileSync(path.join(d, f), x), song = (n, hit) => `export default ${JSON.stringify({ beat: .5, sections: [{ name: n, from: 1, to: 3 }], accents: [[hit, 1]] })};\n`;
  put('music.js', song('press', 1.02)); put('score.py', 'a'); put('film.js', `import music from './music.js'; import { cue } from '${path.join(ROOT, 'engine/kit/studio.js')}'; const c = cue(music); export default [c.at('press'), c.hit(1)];\n`); put('film.mp4', 'x'); mark(d);
  const at = async n => (await import(path.join(d, 'film.js') + '?' + n)).default, was = await at(1), before = stamp(d); assert.ok(fresh(d) && drawn(d) && !frozen(d));
  assert.ok(freeze(d)); assert.ok(!freeze(d)); assert.equal(stamp(d), before, 'freezing changes nothing'); assert.ok(fresh(d) && drawn(d) && frozen(d));
  put('music.js', song('open', 1.4)); put('score.py', 'b'); assert.ok(!fresh(d) && drawn(d), 'the sound is new and the picture is not'); assert.deepEqual(await at(2), was); mark(d); assert.ok(fresh(d));
  put('film.js', fs.readFileSync(path.join(d, 'film.js'), 'utf8') + '// moved\n'); assert.ok(!fresh(d) && !drawn(d));
});

test('new sound the engine refuses goes back to the composer with the reason, so an older film can still be reworked', { skip: process.platform === 'win32' }, async () => {
  const n = 'zz-older', d = path.join(ROOT, 'films', n), b = path.join(T, 'olderbin'), fake = path.join(T, 'oldercodex'), log = path.join(T, 'older-asked'); fs.mkdirSync(b, { recursive: true }); fs.rmSync(d, { recursive: true, force: true });
  const wrap = body => `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2),d='films/${n}';if(a[0]==='--version')process.exit();if(a[0]==='login'){console.log('Logged in using an API key');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{${body}})`;
  fs.writeFileSync(path.join(b, 'claude'), wrap(`console.log(JSON.stringify({type:'result',session_id:'c1',result:'ok'}))`), { mode: 0o755 });
  fs.writeFileSync(fake, wrap(`fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(p)+'\\n');const f=d+'/sound.json',j=JSON.parse(fs.readFileSync(f));if(/did not take/.test(p))j.composer.sees='A red square';else j.composer.why='Calm';fs.writeFileSync(f,JSON.stringify(j));fs.writeFileSync(d+'/feedback/answers-sound.json','[{"note":1,"did":"Calmer.","all":true}]');console.log(JSON.stringify({type:'thread.started',thread_id:'x1'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Calmer'}}))`), { mode: 0o755 });
  try {
    small(d); fs.writeFileSync(path.join(d, 'sound.json'), JSON.stringify({ composer: { why: 'Ease', idea: 'A figure', players: ['piano'], begins: 'piano alone', grows: ['bass'], stops: 'at the end' }, music: { bpm: 120, form: [['a', 1, 1]] } }));
    const p = spawn(process.execPath, ['--input-type=module', '-e', `import { rework } from './engine/make.mjs'; await rework([{ text: 'Calmer music' }], { name: '${n}' })`], { cwd: ROOT, env: { ...process.env, PATH: b + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'olderhome'), DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); let e = ''; p.stderr.on('data', x => e += x); p.stdout.resume(); assert.equal(await new Promise(ok => p.on('close', ok)), 0, e);
    const c = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.match(c[0], /You are the composer/); assert.match(c[1], /did not take films\/zz-older\/sound.json[^]*composer needs "sees"/); assert.equal(JSON.parse(fs.readFileSync(d + '/sound.json')).composer.sees, 'A red square');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('another touch, or an answer an older film lacks, is mixed into the finished film and orders no new music', { skip: process.platform === 'win32' }, async () => {
  const { book } = await import('../engine/notes.mjs'), n = 'zz-touch', d = path.join(ROOT, 'films', n), b = path.join(T, 'touchbin'), fake = path.join(T, 'touchcodex'), log = path.join(T, 'touch-asked'); fs.mkdirSync(b, { recursive: true }); fs.rmSync(d, { recursive: true, force: true });
  const wrap = body => `#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2),d='films/${n}';if(a[0]==='--version')process.exit();if(a[0]==='login'){console.log('Logged in using an API key');process.exit()}let p='';process.stdin.on('data',x=>p+=x).on('end',()=>{${body}})`;
  fs.writeFileSync(path.join(b, 'claude'), wrap(`console.log(JSON.stringify({type:'result',session_id:'c1',result:'ok'}))`), { mode: 0o755 });
  fs.writeFileSync(fake, wrap(`fs.appendFileSync(${JSON.stringify(log)},JSON.stringify(p)+'\\n');const f=d+'/sound.json',j=JSON.parse(fs.readFileSync(f));j.composer.sees='A red square';if(/needs "touch"/.test(p))j.touch='jelly';else if(/did not take/.test(p))j.touch='none';else if(/marked what they do not like/.test(p)){j.marks=[{t:0,mute:true}]}fs.writeFileSync(f,JSON.stringify(j));fs.writeFileSync(d+'/feedback/answers-sound.json','[{"note":1,"did":"The knock is gone.","all":true}]');console.log(JSON.stringify({type:'thread.started',thread_id:'x1'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Gone'}}))`), { mode: 0o755 });
  const hash = m => spawnSync('ffmpeg', ['-v', 'error', '-i', d + '/film.mp4', '-map', '0:' + m, '-c', 'copy', '-f', 'md5', '-'], { encoding: 'utf8' }).stdout;
  try {
    small(d); fs.writeFileSync(d + '/sound.json', JSON.stringify({ composer: { why: 'Ease', idea: 'A figure', players: ['piano'], begins: 'piano alone', grows: ['bass'], stops: 'at the end' }, music: { bpm: 120, form: [['a', 1, 1]] } }));
    fs.writeFileSync(d + '/score.py', fs.readFileSync(d + '/score.py', 'utf8').replace('at=0', `at=.3 if 'mute' in open('${d}/sound.json').read() else 0`)); assert.equal(spawnSync(process.execPath, [CLI, 'build', d], { cwd: ROOT }).signal, null); const v = hash('v'), a = hash('a'); assert.ok(v && a);
    const p = spawn(process.execPath, ['--input-type=module', '-e', `import { rework } from './engine/make.mjs'; await rework([{ text: 'No knock' }], { name: '${n}', log: (k, t) => console.log(k, t) })`], { cwd: ROOT, env: { ...process.env, PATH: b + ':' + process.env.PATH, DISTILL_CODEX: fake, DISTILL_HOME: path.join(T, 'touchhome'), DISTILL_CELL: '0', OPENAI_API_KEY: '' } }); let e = '', o = ''; p.stderr.on('data', x => e += x); p.stdout.on('data', x => o += x); assert.equal(await new Promise(ok => p.on('close', ok)), 0, e);
    const c = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse); assert.match(c[1], /did not take[^]*needs "touch"[^]*made before/); assert.match(c[2], /did not take[^]*"touch" is a body/); assert.doesNotMatch(o, /could not be made/); assert.match(o, /Putting it on the picture/);
    assert.equal(hash('v'), v); assert.notEqual(hash('a'), a); assert.equal(book(d).rounds.at(-1).state, 'done');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('a rework cut off by a restart is taken back even when its process number belongs to somebody else now', async () => {
  const { recover, book } = await import('../engine/notes.mjs'), os = await import('node:os'), d = path.join(T, 'film-restart'), start = pid => { const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'); return s.slice(s.lastIndexOf(')') + 2).split(' ')[19] };
  const go = by => { fs.rmSync(d, { recursive: true, force: true }); for (const q of ['versions/1', 'feedback']) fs.mkdirSync(path.join(d, q), { recursive: true }); fs.writeFileSync(d + '/versions/1/film.js', 'as watched'); fs.writeFileSync(d + '/film.js', 'half changed'); fs.writeFileSync(d + '/feedback/rounds.json', JSON.stringify({ rounds: [{ from: 1, to: 2, state: 'working', by, notes: [{ text: 'a' }] }] })); recover(d); return [book(d).rounds[0].state, fs.readFileSync(d + '/film.js', 'utf8')] };
  const back = ['stopped', 'as watched'], left = ['working', 'half changed'], h = os.hostname(); assert.deepEqual(go([h, 2 ** 30, '1']), back); assert.deepEqual(go(['elsewhere', process.ppid]), back); assert.deepEqual(go([h, process.ppid]), left, 'a note from before start times were kept');
  if (fs.existsSync('/proc/self/stat')) { assert.deepEqual(go([h, process.ppid, start(process.ppid)]), left, 'still at work'); assert.deepEqual(go([h, process.ppid, '1']), back, 'the number was given out again'); assert.deepEqual(go([h, process.pid, '1']), back); const thread = fs.readdirSync('/proc/self/task').find(t => +t !== process.pid); assert.deepEqual(go([h, +thread, '1']), back, 'and to a thread') }
});
