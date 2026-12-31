// What a person said about a finished film, and what became of it. They mark parts of the film they watched and say what is wrong.
// The film they watched is kept as a version first, so they can compare, or go back. A rework that breaks off leaves the film as it was.
//   films/x/versions/1/          the film as it was watched, sources and all
//   films/x/feedback/rounds.json every round: the notes, the answers, and what a second reader made of them
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fresh, stamp } from './stamp.mjs';
export const MOST = 40, LONG = 2000;
const json = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f)) } catch { return d } }, put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.new', JSON.stringify(x, null, 1)); fs.renameSync(f + '.new', f) };
const BOOK = d => path.join(d, 'feedback/rounds.json'), HOME = (d, n) => path.join(d, 'versions', String(n)), num = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Left out of a version: other versions, what was said about them, and what can be made again or is not the film
const OUT = new Set(['versions', 'feedback', 'export', 'session.json', '__pycache__', 'sound/takes', 'site/screens']);

export const book = d => ({ rounds: [], back: {}, ...json(BOOK(d), {}) });
export const versions = d => { try { return fs.readdirSync(path.join(d, 'versions')).filter(n => /^[1-9]\d*$/.test(n)).map(Number).sort((a, b) => a - b) } catch { return [] } };
export const current = d => (versions(d).pop() || 0) + 1;

/** Notes as they came from outside, made safe. from and to are seconds, box is [x, y, w, h] as shares of the frame. A note without a time is about the whole film */
export function tidy(list, dur = Infinity) {
  if (!Array.isArray(list)) throw Error('Say what should change'); const out = [];
  for (const n of list) {
    const text = String(n?.text ?? '').trim().slice(0, LONG); if (!text) continue; const o = { text };
    if (num(n.from)) { const a = clamp(Math.min(n.from, num(n.to) ? n.to : n.from), 0, Math.max(0, dur - .1)); o.from = +a.toFixed(3); o.to = +clamp(num(n.to) ? Math.max(n.from, n.to) : a + .1, a + .1, dur).toFixed(3) }
    if (o.from !== undefined && Array.isArray(n.box) && n.box.length === 4 && n.box.every(num)) { const x = clamp(n.box[0], 0, 1), y = clamp(n.box[1], 0, 1), w = clamp(n.box[2], 0, 1 - x), h = clamp(n.box[3], 0, 1 - y); if (w > .005 && h > .005) o.box = [x, y, w, h].map(v => +v.toFixed(4)) }
    out.push(o);
  }
  if (!out.length) throw Error('Say what should change'); if (out.length > MOST) throw Error(`Send up to ${MOST} notes at a time`); return out.sort((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity));
}

const files = (d, rel = '') => fs.readdirSync(path.join(d, rel), { withFileTypes: true }).flatMap(e => { const r = rel ? rel + '/' + e.name : e.name; return OUT.has(r) || e.name === '__pycache__' ? [] : e.isDirectory() ? files(d, r) : e.isFile() ? [r] : [] });
const alike = (a, b) => { try { const x = fs.statSync(a), y = fs.statSync(b); return x.size === y.size && fs.readFileSync(a).equals(fs.readFileSync(b)) } catch { return false } };
const copy = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b, fs.constants.COPYFILE_FICLONE) };
/** Keep the film as it is now. What has not changed since the last version takes no more room */
export function keep(d) {
  const n = current(d), to = HOME(d, n), before = n > 1 && HOME(d, n - 1), half = path.join(d, 'versions/.half'); fs.rmSync(half, { recursive: true, force: true }); fs.mkdirSync(half, { recursive: true });
  for (const f of files(d)) { const a = path.join(d, f), b = path.join(half, f), was = before && path.join(before, f); if (was && alike(a, was)) { fs.mkdirSync(path.dirname(b), { recursive: true }); try { fs.linkSync(was, b); continue } catch { } } copy(a, b) }
  fs.renameSync(half, to); return n;
}
function lay(d, n) { const from = HOME(d, n), all = new Set(files(from)); for (const f of all) { const b = path.join(d, f); if (!alike(path.join(from, f), b)) { fs.rmSync(b, { recursive: true, force: true }); copy(path.join(from, f), b) } } for (const f of files(d)) if (!all.has(f)) fs.rmSync(path.join(d, f)) }
/** Put an earlier version back. The one that was there is kept too, so this can be undone */
export function back(d, n) { if (!versions(d).includes(n)) throw Error('That version is not there'); keep(d); lay(d, n); const b = book(d), now = current(d); b.back[now] = b.back[n] || n; put(BOOK(d), b); return now }

/** The notes are taken: the film is kept as it was watched, and each note gets its pictures */
export async function begin(d, list, { signal } = {}) {
  const m = json(path.join(d, 'marks.json'), {}), notes = tidy(list, m.dur || undefined), seen = fresh(d), b = book(d), from = keep(d), r = { from, to: from + 1, at: Date.now(), state: 'working', by: [os.hostname(), process.pid, born(process.pid)], notes }; b.rounds.push(r); put(BOOK(d), b);
  const id = b.rounds.length, R = { id, d, r, dur: m.dur, form: m.form, shots: m.shots || [], pictures: [] };
  for (const f of ['answers.json', 'answers-sound.json']) fs.rmSync(path.join(d, 'feedback', f), { force: true });
  if (seen && m.dur) for (const [i, n] of notes.entries()) R.pictures.push(await sheet([span(n, path.join(HOME(d, from), 'film.mp4'), m.dur)], path.join(d, `feedback/${id}-note-${i + 1}.jpg`), signal)); return R;
}
/** When a process started, where the system says so. A number alone names nobody: after a container restarts the same low numbers are given out again, to threads too */
const born = pid => { try { const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'), q = s.slice(s.lastIndexOf(')') + 2).split(' '); return /[ZX]/.test(q[0]) ? null : q[19] } catch { return null } };
const busy = ([host, pid, at]) => { if (host !== os.hostname()) return false; if (at && born(process.pid)) return born(pid) === at; if (pid === process.pid) return false; try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } };
/** A rework that was cut off when its program ended: a restart of the studio, or of the machine. One that another program is still busy with is left alone */
export function recover(d) { const r = book(d).rounds.at(-1); if (r?.state !== 'working') return; if (busy(r.by || [])) return; return settle(d, false) }
/** The round is over. Unless there is a new, whole film to show, everything goes back to what it was */
export function settle(d, ok) {
  const b = book(d), r = b.rounds.at(-1); if (!r || r.state !== 'working') return r; const was = HOME(d, r.from);
  if (!fs.existsSync(was)) r.state = 'stopped'; else if (ok || (fresh(d) && stamp(d) !== stamp(was))) r.state = 'done'; else { lay(d, r.from); fs.rmSync(was, { recursive: true, force: true }); r.state = 'stopped' }
  delete r.by; put(BOOK(d), b); return r;
}

const PER = 10, span = (n, file, dur) => { const a = n.from ?? 0, z = Math.min(n.to ?? dur, dur); return { file, box: n.box, times: Array.from({ length: PER }, (_, i) => Math.max(0, Math.min(a + (z - a) * (i + .5) / PER, dur - .05))) } };
/** Ten moments of each part, five to a row, one part under the other. The box the person drew is on it */
function sheet(parts, out, signal) {
  const all = parts.flatMap(p => p.times.map(t => ({ ...p, t }))), a = all.flatMap(p => ['-threads', '1', '-ss', p.t.toFixed(3), '-i', p.file]);
  const box = b => b ? `,drawbox=x=iw*${b[0]}:y=ih*${b[1]}:w=iw*${b[2]}:h=ih*${b[3]}:color=0xff2d55:t=6` : '', f = all.map((p, i) => `[${i}:v]trim=end_frame=1,setpts=PTS-STARTPTS${box(p.box)},scale=480:480:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,pad=iw+4:ih+4:2:2:0x808080,format=yuv420p[v${i}]`).join(';') + ';' + Array.from({ length: all.length / 5 }, (_, r) => all.slice(0, 5).map((_, c) => `[v${r * 5 + c}]`).join('') + `hstack=5[r${r}]`).join(';') + ';' + Array.from({ length: all.length / 5 }, (_, r) => `[r${r}]`).join('') + `vstack=${all.length / 5}`;
  fs.mkdirSync(path.dirname(out), { recursive: true }); return new Promise((ok, no) => { let e = ''; const p = spawn('ffmpeg', ['-v', 'error', '-y', ...a, '-filter_complex', f, '-frames:v', '1', '-q:v', '3', out], { stdio: ['ignore', 'ignore', 'pipe'], signal }); p.stderr.on('data', x => e += x); p.on('error', x => no(signal?.aborted ? Error('Stopped') : x)); p.on('close', c => c || !fs.existsSync(out) ? no(Error('The pictures of the notes could not be made: ' + e.trim().slice(-300))) : ok(out)) });
}

const at = t => t.toFixed(2), name = R => path.basename(R.d), pic = f => path.basename(f);
const where = (R, n) => n.from === undefined ? 'The whole film' : `${at(n.from)} to ${at(n.to)} s${(s => s.length ? `, in ${s.join(' and ')}` : '')(R.shots.filter(s => s.from < n.to && s.to > n.from).map(s => s.name))}${n.box ? `, inside the box they drew: ${Math.round(n.box[0] * 100)}% to ${Math.round((n.box[0] + n.box[2]) * 100)}% across, ${Math.round(n.box[1] * 100)}% to ${Math.round((n.box[1] + n.box[3]) * 100)}% down` : ''}`;
const list = R => R.r.notes.map((x, i) => `${i + 1}. ${where(R, x)}${R.pictures[i] ? ` (films/${name(R)}/feedback/${pic(R.pictures[i])})` : ''}\n"""\n${x.text}\n"""`).join('\n\n');
/** How a composer says which notes they took */
export const WROTE = f => `Then write ${f}: [{"note":1,"from":3.2,"to":5.1,"did":"one plain sentence to the client on what is different now","all":true}], only for the notes you took. from and to are where it is in the new film, left out for a note on the whole film. all is false when the picture has to change too. If you took none, write []. End with one sentence on each for the artist.`;
/** Who writes new music cannot see feedback/, so their answers are left in the film's folder and fetched here */
export const theirs = R => { const f = path.join(R.d, 'answers-sound.json'); if (fs.existsSync(f)) { fs.mkdirSync(path.join(R.d, 'feedback'), { recursive: true }); fs.renameSync(f, path.join(R.d, 'feedback/answers-sound.json')) } };
/** Where a composer works beside the artist, they get the same notes first and take what is about the sound */
export const askSound = R => { const f = `films/${name(R)}`; return `The client watched the finished film ${f} and marked what they do not like:

${list(R)}

${R.pictures.length ? 'Each picture shows ten moments of that part in order, as the client saw it. ' : ''}The film they watched is kept in ${f}/versions/${R.r.from}/: read it if it helps, never change it. The film folder is what they watched, also if you remember working on it further.
You are the composer. Take every note that is about the sound, or about picture and sound together, and answer it in sound.json, score.py and keys.json. Leave the others alone: the artist answers them after you. Find the cause first: a sound the client dislikes can come from sound.json, from what score.py plays or turns up, or from a layer the engine adds, so look at how score.py finishes the mix too. What they dislike goes: do not put another sound in its place unless they ask for one. If the picture misses the music, say which second each change has to land on. sound.json is an order: other words in "composer" or "music" there have the whole piece made again, so change them only for a note about the music. What is heard when a thing lands or is pressed is "touch", and one such sound is muted or changed by its time in "marks". Do not run compose, and never touch film.js or times.js.
${WROTE(f + '/feedback/answers-sound.json')}` };
/** What the composer took: note number → answer */
const took = R => { const l = json(path.join(R.d, 'feedback/answers-sound.json'), []); return new Map((Array.isArray(l) ? l : []).filter(x => R.r.notes[+x?.note - 1] && String(x.did || '').trim()).map(x => [+x.note, x])) };
/** Nothing is left for the artist */
export const soundOnly = R => { const t = took(R); return R.r.notes.every((_, i) => t.get(i + 1)?.all === true) };
/** What the film's own agent is told. said: the composer's words, when one has answered before */
export const ask = (R, said) => { const f = `films/${name(R)}`, n = R.r.notes.length; return `Change ${f}. Read CLAUDE.md and skills/motion-director/SKILL.md if you have not.${fs.existsSync(path.join(R.d, 'style/STYLE.md')) ? ` The film is made in the style in ${f}/style/STYLE.md, which wins over the skills.` : ''} The client watched the film and marked what they do not like:

${list(R)}

${R.pictures.length ? 'Each picture shows ten moments of that part in order, as the client saw it, with a red box where they drew one. Look at them first. ' : ''}The film they watched is kept in ${f}/versions/${R.r.from}/. Read it if it helps, and never change anything in versions/ or in ${f}/feedback/ except answers.json. The film folder is what they watched, also if you remember working on it further.
Answer every note. Fix the cause, not only the frame they named: if they are bored, confused or see something cheap, find out why there, and make that part again if it takes that. What they did not mention stays as it is, unless a note cannot be answered without touching it. Then make the joins to the parts around it work again.
${R.form === 'match' ? 'In this film a marked moment is usually one picture: make that picture again with `cli.mjs scene … --cut n`, n being its place in music.cuts. If the cuts move in score.py, the pictures after them have to be drawn again.\n' : ''}${said !== undefined ? `The composer has already answered what is about the sound: ${f}/feedback/answers-sound.json. They say:\n${said.slice(0, 1500)}\nLeave sound.json and score.py as they are. Where they left a note to you as well, or a change of scene has to meet the music, move the picture onto the seconds where the new hits are really heard, "heard" in keys.json. For a note they answered completely, write no entry.` : 'If a note asks for other music or effects and the film has a sound.json, change there what is ordered, only for the pieces they mean. Other words in "composer" or "music" there have the whole piece made again, so change them only for a note about the music. What is heard when a thing lands or is pressed is "touch", and one such sound is muted or changed by its time in "marks". Do not run compose: the engine has those made after you. A sound can also come from what score.py plays or turns up, so look there too. Without a sound.json, change score.py.'}
Work only inside ${f}/. Look at strips of what you changed, and look at them next to what the client saw. Then write ${f}/feedback/answers.json: [{"note":1,"from":3.2,"to":5.1,"did":"one plain sentence to the client on what is different now"}], one entry for each of the ${n} note${n > 1 ? 's' : ''}, from and to being where it is in the new film, in seconds. If you did not do what a note asks, say so there and why. Then render and review. Finish with one or two sentences on what changed.` };

/** What was done, note by note, with the times in the new film. by: whose work it was */
export function answers(R) {
  const l = json(path.join(R.d, 'feedback/answers.json'), []), t = took(R), dur = json(path.join(R.d, 'marks.json'), {}).dur || R.dur || Infinity;
  return R.r.notes.map((n, i) => {
    const p = (Array.isArray(l) ? l : []).find(x => +x?.note === i + 1), q = t.get(i + 1), mine = String(p?.did || '').trim(), a = p && num(p.from) ? p : q || p || {}, o = { did: [q?.did, mine].map(x => String(x || '').trim()).filter((x, j, all) => x && all.indexOf(x) === j).join(' ').slice(0, 900), by: q ? mine ? 'both' : 'sound' : 'picture' };
    if (n.from !== undefined) { const good = num(a.from) && num(a.to) && a.to > a.from && a.from < dur; o.from = clamp(good ? a.from : n.from, 0, Math.max(0, dur - .1)); o.to = Math.min(dur, Math.max(o.from + .1, good ? a.to : n.to)) } return o;
  });
}
const verdicts = j => new Map((Array.isArray(j?.notes) ? j.notes : []).filter(x => /^(yes|no|unsure)$/.test(x?.fixed)).map(x => [+x.note, { fixed: x.fixed, why: String(x.why || '').slice(0, 400) }]));
const parse = t => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch { return null } };
/** The sound of one part before, two seconds of silence, and the same part after */
function clip(R, n, a, out) {
  const cut = (f, x) => ['-ss', String(Math.max(0, (x.from ?? 0) - .5)), ...(x.to === undefined ? [] : ['-t', String(x.to - x.from + 1)]), '-i', f], q = spawnSync('ffmpeg', ['-v', 'error', '-y', ...cut(path.join(HOME(R.d, R.r.from), 'score.wav'), n), ...cut(path.join(R.d, 'score.wav'), a), '-filter_complex', '[0:a]aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur=2[a];[1:a]aresample=48000,aformat=channel_layouts=stereo[b];[a][b]concat=n=2:v=0:a=1', out], { encoding: 'utf8' }); return q.status ? null : out;
}
/** Someone who did not make the change compares each part before and after: by eye with read(prompt), and by ear with listen(file, question) where the sound was changed. Returns the notes that are still open: { who, text } for the one whose work it is */
export async function compare(R, read, { signal, listen } = {}) {
  const b = book(R.d), r = b.rounds[R.id - 1], got = answers(R), dur = json(path.join(R.d, 'marks.json'), {}).dur, open = []; let seen = new Map; const heard = new Map, look = got.map((a, i) => i).filter(i => got[i].by !== 'sound');
  if (R.pictures.length && dur && fresh(R.d) && look.length) {
    for (const i of look) { const n = R.r.notes[i]; await sheet([span(n, path.join(HOME(R.d, R.r.from), 'film.mp4'), R.dur), span(n.from === undefined ? n : { from: got[i].from, to: got[i].to }, path.join(R.d, 'film.mp4'), dur)], path.join(R.d, `feedback/${R.id}-compare-${i + 1}.jpg`), signal) }
    seen = verdicts(parse(await read(`Look at these pictures and open no other file:\n${look.map(i => `${i + 1}. films/${name(R)}/feedback/${R.id}-compare-${i + 1}.jpg\nThe client's note: """${R.r.notes[i].text}"""`).join('\n')}

A client watched a motion film and wrote these notes, each about one part. Each picture shows ten moments of that part in order in its top two rows, as the client saw it, with a red box where they drew one. The bottom two rows show ten moments of the same part after the film was changed. You did not make the change. For each note, would the client who wrote it be satisfied now? Be strict: a small adjustment does not answer a complaint about the whole part, and a new fault counts against it. Stills cannot show sound, rhythm or how smooth a movement is, so for a note about that say "unsure".
Reply with JSON only: {"notes":[{"note":1,"fixed":"yes"|"no"|"unsure","why":"one plain sentence"}]}`)));
  }
  if (listen) for (const [i, a] of got.entries()) if (a.by !== 'picture') {
    const f = clip(R, R.r.notes[i], a, path.join(R.d, `feedback/${R.id}-hear-${i + 1}.wav`)); if (!f) continue;
    try { const h = verdicts({ notes: [{ note: i + 1, ...await listen(f, `A client watched a short film and wrote this note about its sound: """${R.r.notes[i].text}""" You hear the sound of that part as they heard it, then two seconds of silence, then the same part after it was changed. You did not make the change. Would the client be satisfied now? Be strict: what they disliked has to be gone, and a new sound that is odd, synthetic or laid on top counts against it as much as the old one. You cannot see the picture, so if the note is about how sound and picture meet, say "unsure" unless you hear another fault. Reply with JSON only: {"fixed":"yes"|"no"|"unsure","why":"one plain sentence"}`) }] }).get(i + 1); if (h) heard.set(i + 1, h) } catch (e) { if (signal?.aborted) throw e } finally { fs.rmSync(f, { force: true }) }
  }
  const verdict = (i, a) => { const e = seen.get(i), h = heard.get(i); return a.by === 'sound' ? h || { fixed: 'unsure' } : a.by === 'picture' ? e : [e, h].find(x => x?.fixed === 'no') || (e?.fixed === 'yes' && h?.fixed === 'yes' ? h : e || h ? { fixed: 'unsure' } : undefined) };
  r.answers = got.map((a, i) => ({ ...a, ...verdict(i + 1, a) })); put(BOOK(R.d), b);
  r.answers.forEach((a, i) => { const q = `Note ${i + 1} of the client, "${R.r.notes[i].text.slice(0, 300)}"`, ear = heard.get(i + 1)?.fixed === 'no', eye = seen.get(i + 1)?.fixed === 'no'; if (ear) open.push({ who: 'sound', text: `${q}: someone who listened to before and after does not think it is answered. ${heard.get(i + 1).why}` }); if (eye && a.by !== 'sound') open.push({ who: 'picture', text: `${q}: someone who compared before and after does not think it is answered. ${seen.get(i + 1).why} See films/${name(R)}/feedback/${R.id}-compare-${i + 1}.jpg` }); if (a.by === 'sound' && took(R).get(i + 1)?.all !== true) open.push({ who: 'picture', text: `${q}: the composer answered their half and says the picture has to change too, but films/${name(R)}/feedback/answers.json has nothing on it` }); if (!a.did) open.push({ who: 'picture', text: `${q}: there is no answer to it in films/${name(R)}/feedback/answers.json` }) }); return open;
}
