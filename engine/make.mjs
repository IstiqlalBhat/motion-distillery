// The harness: a prompt goes to a coding agent, the engine measures what comes back, a fresh pair of eyes
// looks at the frames, and the first agent gets the notes. It stops when the film is clean or the rounds run out.
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { drawn, freeze, frozen, fresh, mark } from './stamp.mjs'; import { style, named, lend } from './styles.mjs'; import { codex, signedIn, key, wall, codexEnv, listen as byEar, MODEL } from './openai.mjs'; import { cell, walls, barred, forgetTalk } from './cell.mjs'; import { begin, settle, ask, askSound, soundOnly, theirs, WROTE, compare } from './notes.mjs'; import { hear } from './hear.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const has = (b, ...a) => { const r = spawnSync(b, [...a, '--version'], { stdio: 'ignore' }); return !r.error && !r.status };
/** 'ready', 'out' (installed, no account) or 'none' */
export const agents = (cx = signedIn()) => ({ claude: !has('claude') ? 'none' : key('claude') || !spawnSync('claude', ['auth', 'status'], { stdio: 'ignore', timeout: 15e3 }).status ? 'ready' : 'out', codex: cx === 'none' ? 'none' : cx === 'out' && !key() ? 'out' : 'ready' });
export const PY = process.env.DISTILL_PYTHON || (fs.existsSync(path.join(ROOT, '.venv/bin/python')) ? path.join(ROOT, '.venv/bin/python') : 'python3');
export const slug = s => s.toLowerCase().replace(/https?:\/\/(www\.)?/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'film';

/** A program gets only the account it needs: one agent never sees the other's, and the engine sees none */
const SECRETS = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN', 'OPENAI_API_KEY', 'CODEX_API_KEY', 'CODEX_ACCESS_TOKEN', 'DISTILL_PASSWORD'];
const claudeEnv = () => { const k = key('claude'), e = {}; if (k) e.ANTHROPIC_API_KEY = k; else for (const n of ['CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_AUTH_TOKEN']) if (process.env[n]) e[n] = process.env[n]; return e };
const hide = s => String(s).replace(/sk-[\w-]{8,}/g, 'the key');

/** Run a program, call line() for each line, resolve with the exit code */
function run(cmd, args, { line = () => { }, signal, input, extra = {}, film, away } = {}) {
  return new Promise((ok, no) => {
    const room = cell(film, cmd, args, away), env = { ...process.env, ...extra, ...room.env, DISTILL_PYTHON: PY, PATH: path.join(ROOT, '.venv/bin') + path.delimiter + process.env.PATH }; delete env.CLAUDECODE; for (const k of SECRETS) if (!(k in extra)) delete env[k];
    const p = spawn(room.cmd, room.args, { cwd: ROOT, env, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32' }); let buf = '';
    const kill = s => { try { process.kill(-p.pid, s) } catch { p.kill(s) } }; let hard; const stop = () => { kill('SIGTERM'); hard = setTimeout(() => kill('SIGKILL'), 4000) }; signal?.addEventListener('abort', stop, { once: true });
    const eat = d => { buf += d; const l = buf.split(/\r?\n|\r/); buf = l.pop(); l.forEach(x => x.trim() && line(x)) };
    p.stdout.on('data', eat); p.stderr.on('data', eat); p.on('error', no); p.on('close', c => { clearTimeout(hard); if (buf.trim()) line(buf); signal?.removeEventListener('abort', stop); signal?.aborted ? no(Error('Stopped')) : ok(c) });
    if (input !== undefined) { p.stdin.on('error', () => { }); p.stdin.end(input) }
  });
}
const step = c => (c = c.replace(/^(\/\S*\/)?(ba|z)?sh -l?c /, '').trim(), /check\.py/.test(c) ? 'Reviewing the render' : /cli\.mjs strip/.test(c) ? 'Looking at frames' : /cli\.mjs render/.test(c) ? 'Rendering' : /cli\.mjs take/.test(c) ? 'Reading the site' : /cli\.mjs photo/.test(c) ? 'Taking photographs' : /cli\.mjs find/.test(c) ? 'Looking for pictures' : /cli\.mjs world/.test(c) ? 'Laying a picture on the line' : /score\.py|cli\.mjs (music|score)/.test(c) ? 'Writing the score'   : /cli\.mjs fetch/.test(c) ? 'Saving pictures' : /cli\.mjs solid|sculta/.test(c) ? 'Building in 3D' : null);

/** Say what went wrong in words that tell the person what to do */
const trouble = (who, s) => { const n = who === 'claude' ? 'Claude' : 'OpenAI'; s = hide(s); return /not logged in|\/login|401|unauthori[sz]ed|authentication|invalid.{0,12}key|login expired/i.test(s) ? `Your ${n} account is not connected, or its sign-in has ended. Open Accounts and connect it again` : /usage limit|rate.?limit|quota|credit balance|429/i.test(s) ? `Your ${n} account has reached its limit: ${s.slice(0, 200)}` : s.slice(0, 600) };
/** How hard an agent works. The names are the app's; 'best' is slow and uses far more of the person's plan */
export const CARE = { claude: { high: { effort: 'high' }, best: { model: 'claude-opus-5-6', effort: 'max' } }, codex: { high: { effort: 'high' }, best: { effort: 'max' } } };
export const care = (agent, level) => CARE[agent]?.[level] || {};
/** One turn of an agent. Returns { id, text }. Pass id to continue the same conversation. If that conversation is gone, a new one starts with the same request */
export async function turn(agent, prompt, o = {}) {
  try { return await once(agent, prompt, o) } catch (e) { if (!o.id || o.signal?.aborted || !/no conversation found|no rollout found|(session|thread|conversation).{0,60}not found/i.test(e.message)) throw e; o.log?.('note', 'The earlier conversation is gone, so a new one is starting'); return once(agent, prompt, { ...o, id: undefined }) }
}
async function once(agent, prompt, { id, log = () => { }, signal, readonly = false, model, effort, film, away } = {}) {
  let text = '', sid = id, fail = '', last = '', done = false; const say = (kind, s) => { if (s && s !== last) log(kind, last = s) };
  if (agent === 'claude') {
    const tools = readonly ? 'Read,Glob' : 'Read,Glob,Grep,Edit,Write,WebFetch,WebSearch,Skill,Bash(node engine/cli.mjs:*),Bash(python3 films/:*),Bash(python3 engine/check.py:*),Bash(python3 engine/backends/blender_run.py:*),Bash(ls:*),Bash(mkdir -p films/:*)';
    const a = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', readonly ? 'default' : 'acceptEdits', '--tools', readonly ? 'Read,Glob' : 'Read,Glob,Grep,Edit,Write,WebFetch,WebSearch,Skill,Bash', '--allowedTools', tools, '--disallowedTools', ['Agent(web-fetch)', ...barred(film)].join(','), '--setting-sources', 'project', '--strict-mcp-config']; if (id) a.push('--resume', id); if (model) a.push('--model', model); if (effort) a.push('--effort', effort);
    const c = await run('claude', a, { signal, film, away, input: prompt, extra: { ...claudeEnv(), BASH_DEFAULT_TIMEOUT_MS: '600000', BASH_MAX_TIMEOUT_MS: '1800000' }, line: l => {
      let e; try { e = JSON.parse(l) } catch { fail = l; return } if (e.session_id) sid = e.session_id;
      if (e.type === 'assistant') for (const b of e.message?.content || []) {
        if (b.type === 'text') say('say', b.text.trim()); else if (b.type === 'tool_use') { const i = b.input || {}; say('do', b.name === 'Bash' ? step(i.command || '') : /Edit|Write/.test(b.name) ? 'Editing ' + path.basename(i.file_path || '') : b.name === 'WebFetch' ? 'Reading ' + i.url : null) }
      }
      if (e.type === 'system' && e.subtype === 'init' && !readonly && e.tools && !e.tools.includes('WebFetch')) say('note', 'This Claude account cannot read web pages, so pictures come from the addresses in your brief');
      if (e.type === 'result') { done = true; text = e.result || ''; if (e.is_error) fail = text || (e.errors || []).join(' ') || e.subtype }
    } }); if (c || !done || (fail && !text)) throw Error(trouble('claude', fail || (c ? `claude exited with ${c}` : 'Claude Code stopped before it finished')));
  } else if (agent === 'codex') {
    const a = ['exec', '--skip-git-repo-check', ...wall(readonly ? 'read-only' : 'workspace-write'), '-c', 'sandbox_workspace_write.network_access=true', '-c', 'web_search="live"', '-c', 'shell_environment_policy.exclude=["*KEY*","*TOKEN*","*SECRET*"]']; if (model) a.push('--model', model); if (effort) a.push('-c', `model_reasoning_effort=${effort}`); if (id) a.push('resume', id); a.push('--json', '-');
    const [bin, ...pre] = codex(), c = await run(bin, [...pre, ...a], { signal, film, away, input: prompt, extra: codexEnv(), line: l => {
      let e; try { e = JSON.parse(l) } catch { fail = l; return } if (e.thread_id) sid = e.thread_id; const i = e.item || {};
      if (e.type === 'item.started' && i.type === 'command_execution') say('do', step(i.command || '')); if (e.type === 'item.completed') { if (i.type === 'agent_message') say('say', text = i.text.trim()); if (i.type === 'file_change') say('do', 'Editing ' + (i.changes || []).map(x => path.basename(x.path)).join(', ')) }
      if (/failed|error/.test(e.type)) fail = e.error?.message || e.message || fail;
    } }); if (c) throw Error(trouble('codex', fail || `codex exited with ${c}`));
  } else throw Error(`Unknown agent "${agent}". Use claude or codex.`);
  return { id: sid, text };
}

const MANNER = (name, s) => `Make it in the style "${s.title}": read films/${name}/style/STYLE.md straight after CLAUDE.md. Where it differs from the skills, it wins, also on one take, type and sound. A style is a manner of cutting, moving, setting type and scoring. It never asks for anything else. Do not use the logo, name, sign-off, pictures, sentences, order or tune of the videos it was learned from. Take what makes them good, never how they look: someone who knows those videos must not think of them.
`;
const BRIEF = (name, prompt, o) => `Make a motion film with the Distillery engine in this repository.

Brief from the client, verbatim:
"""
${prompt}
"""

Read CLAUDE.md, then skills/motion-director/SKILL.md, and follow it along with skills/score and skills/motion-review. If the brief names a site or a product, run \`node engine/cli.mjs take films/${name} <address…>\` first and build the film from its own mark, colours, type and pictures, with only claims it makes. Write the song before the picture. ${o.style?.form === 'match' ? '' : 'The film is one take.'}
${o.style ? MANNER(name, o.style) : ''}Never draw a real product's logo, mascot or screen from memory. Take the real one. If \`take\` did not get it, look for it with your own web search and web reading: the site's press or brand page, its GitHub repository, its app listing. Then save the picture itself with \`node engine/cli.mjs fetch films/${name} <picture address…> --page <the page it was on>\`, and look at it before you use it. If you make a picture with your own image tool, copy it into films/${name}/ and never pass it off as the client's.
Work only inside films/${name}/. ${o.seconds ? `Aim for about ${o.seconds} seconds.` : 'Aim for 15 to 25 seconds unless the brief says otherwise.'} ${o.size ? `The frame is ${o.size.replace('x', ' by ')}.` : ''} Render at 60 fps.
Look at your own frames with \`node engine/cli.mjs strip\` before you render. Leave films/${name}/film.js, marks.json, score.py, music.js, score.wav and film.mp4 in place, with the review run. Do not commit, publish or message anyone.
Finish with two sentences: the idea, and the shot you are least sure of.`;
const CRITIC = (name, form, prompt) => form === 'match' ? `Look at every films/${name}/review/watch-*.jpg. They show a finished motion film in motion: each row is one picture of it, five moments from its first frame to its last, then a map of where it moved. Do not open any other file.
You are a motion design lead who has never seen this film. Judge it hard, as something you would have to put your name on. One thing stays in the same place while whole pictures are replaced around it. That is the form, so do not ask for transitions. Judge what makes such a film good:
- Is there one idea, and does it turn? Say what you believe it is. A list of things that belong to the subject is not an idea.
- Would someone call it a cheap copy? You know a kind of brand film in which a shallow arch or a planet's edge crosses every frame, a light or a small figure travels along it, the cuts speed up to a dead stop, and a name in a serif stands over a horizon. Every one of these that is in this film is a serious fault, unless the idea needs it. So is any picture you have seen a hundred times.
- Does it look cheap? Toys, game graphics, glow, plastic, stock photographs, a caption that sits on picture after picture.
- Is the whole of each picture alive, in a way that belongs to what it shows, or does one small thing slide through a frozen one? Does the last one stay alive?
- Does every picture belong to this subject, and could you say why it is there? The client asked for: """${String(prompt).slice(0, 1500)}"""
- If there are words, do they say something about that subject that would be untrue of another? Would the film be better without it?
- Is each picture good enough to stand alone: light, material, depth? Name every one that a stranger would call a drawing, an illustration or computer-made, with a flat outline or an even, tidy pattern: each of those is a serious fault, and the change is another picture or a much closer view, not a touch-up. A thing cut out badly, two ghosts of one thing, or a glossy, too perfect photograph is a fault as well. Do the words read, and sit well?
Reply with JSON only: {"about":"what you think the film says","thread":"the idea, or none","copy":"what makes it look like a copy or cheap, or empty","bored":"where you lost interest, or empty","notes":[{"shot":"its number","problem":"...","change":"one exact change"}]}. At most 6 notes, the most damaging first. An empty list is a fine answer if the film is good.` : `Look at films/${name}/review/beats.jpg and films/${name}/review/cuts.jpg. They are stills from a finished motion film: beats.jpg holds three moments of each shot in order, cuts.jpg holds eight frames across each join between scenes, one join per row. Do not open any other file.
You are a motion design lead who has never seen this film. Judge it hard, as something you would have to put your name on. Look at composition, scale contrast, colour, letter shapes and spacing, whether the hero object reads, whether each scene grows out of the one before or is simply replaced, repeated ideas, and anything that looks like decoration without a reason.
Reply with JSON only: {"about":"what you think the film says","bored":"where you lost interest, or empty","notes":[{"shot":"row and column or a description","problem":"...","change":"one exact change"}]}. At most 6 notes, the most damaging first. An empty list is a fine answer if the film is good.`;

const SONG = (name, prompt, o) => `${BRIEF(name, prompt, o)}

${o.style?.form === 'match' ? `Do only the first part now: read the style, find the idea and its turn, choose what stays and write it in films/${name}/line.json, list the pictures with their reasons and how many beats each stays, then think as the composer and choose who plays it. Write films/${name}/PLAN.md with all of that, and for each picture what we see, what we hear and why both. If nobody can generate music here, the style's own player is enough, and that is all. Otherwise order the music in films/${name}/sound.json as the style and "Order the sound" in skills/score describe, with the bars of its form adding up to those beats. Do not run compose, and do not make pictures yet. The engine will have the music and sounds made, then you carry on.` : `Do only the first part now: find the idea, write the scene list, and order the sound. Take the site if there is one. Write films/${name}/PLAN.md with the idea, the carrier and the scenes, and films/${name}/sound.json as "Order the sound" in skills/score describes. Do not run compose, and do not write film.js yet. The engine will have the music and sounds made, then you carry on.`}`;
const KEYS = name => `films/${name}/keys.json is what you both work from: a list of the film's keyframes, in order, each { "scene", "beat", "what", "kind": "cut" | "land" | "move" | "hold", "to", "weight": 1 to 3, "sound": "hit" | "swell" | "rest" | "none" }. beat and to count beats from the start of the film; to is only for a move or a hold.`;
// Two artists on one film. The one who draws plans it, the one who composes answers with the music, and the picture is made on it. They work in one folder and never on each other's files
const PLAN = (name, prompt, o) => `${BRIEF(name, prompt, o)}

You make the picture. A composer works beside you and makes all the sound, in the same folder. Do only the first part now: ${o.style?.form === 'match' ? `read the style, find the idea and its turn, choose what stays and write it in films/${name}/line.json, and list the pictures with their reasons and how many beats each stays` : 'take the site if there is one, find the idea and the carrier, and list the scenes with how long each lasts and where it turns into the next'}. Write it in films/${name}/PLAN.md: for each scene, what we see, what moves, where the large moments are, what it should feel like. Then write the keyframes. ${KEYS(name)} Every change of scene and every landing is in it, and so is every moment where the picture holds still. Do not choose the music, and do not write sound.json, score.py or film.js. The composer reads your plan next.`;
const COMPOSER = (name, prompt, o) => `You are the composer and sound designer of a short film. Another artist draws it, in the same folder. The brief from the client, verbatim:
"""
${prompt}
"""

${o.style ? MANNER(name, o.style) : ''}Read CLAUDE.md, films/${name}/PLAN.md and skills/score/SKILL.md, and begin with "Think as the composer". Then:
- Start from what this film shows: the things, the place, the light, the speed. Say it in "sees", and let everything follow from it. The music has to suit this film and no other.
${o.style?.score === 'swell' ? `${o.play ? `- Write films/${name}/sound.json, as the style says: the composer's answers, who plays it, the form, and the sounds. It is generated from that, by a real production in any kind of music, so order the richest thing the idea can carry.` : `- Nothing can be generated here. Write films/${name}/score.py with the style's stand-in, Swell, run \`node engine/cli.mjs music films/${name}\`, and write no sound.json.`}` : `- Write films/${name}/sound.json: the composer's answers, who plays it, the form, and the sounds.`}
- Write into films/${name}/PLAN.md, under each scene, what we hear and why it belongs to what we see.
- ${KEYS(name)} Write the music to those keyframes: a hit lands on its beat, a swell ends where its move ends, a rest is room for the picture and never silence (the busiest players step back, their last notes ring on, and a pickup leads into what follows), and what weighs 3 is the largest. Where the music needs a keyframe elsewhere, move it, in keys.json and in the plan${o.style?.form === 'match' ? ', and the bars of the form have to add up to the beats of the pictures' : ''}.
- Music and the sounds of the things on the screen are one piece. ${o.style?.form === 'match' ? 'Order music of the kind the style and the idea of this film ask for. "touch" is "none", unless the pictures really show things that land or are pressed. If they do, the engine' : `Which music it is, its kind, tempo and players, is yours alone to decide, from this film: nobody has chosen it for you, and nothing you have read here is a hint. It is real music that carries the film, never only sounds. Write "touch", what the things in this film sound like when they land or are pressed: the engine`} plays it on the marks of the picture, in the notes of the music. Leave them room: say in which parts the tune rests because the picture plays. Nothing else is laid over finished music. No sound without a cause that can be seen, or a place that is really shown. No wind, sea, whoosh or riser, not even where the picture shows one, and nothing that makes people jump: what is large is led up to.
Do not run compose: the engine has the sound made next, then you carry on. Never write film.js or draw anything. Work only inside films/${name}/.`;
const SCORED = (name, tool) => `The music and sounds are in films/${name}/sound/, and index.json says what was measured and heard. Write films/${name}/score.py with ${tool}, run \`node engine/cli.mjs music films/${name}\`, and look at the music.js it writes: the picture will be cut on exactly those times. If keys.json now has "heard" for a keyframe, that is the second where it is really heard: check that every hit has one near its beat. If the command says a picture begins on nothing, or a piece does not carry the film, change sound.json so that the hits are written into the music itself, and finish your turn: it is made again. End with three sentences for the artist: where the large moments fall in seconds, what the picture has to do there, and where it has to be still.`;
const OWN = name => `Run \`node engine/cli.mjs music films/${name}\` and look at the music.js it writes: the picture will be cut on exactly those times. Read films/${name}/PLAN.md once more and correct score.py where the cell, the player or the lengths do not fit what is shown. End with three sentences for the artist: where the large moments fall in seconds, what the picture has to do there, and where it has to be still.`;
const LOCKED = name => `The picture is drawn: films/${name}/film.js. Run \`node engine/cli.mjs marks films/${name}\` for its shots and contacts, and \`node engine/cli.mjs strip films/${name} 0 <end> --n 32 --cols 8\` to see it. If films/${name}/to-sound.md exists, it is what the artist asks of you. Now finish the sound against the real picture in score.py: the music as it is, places only where they are shown, and, unless "touch" is "none", \`song.foley()\`, which plays what is touched on the screen in the notes of the music. Look at the marks one by one: five to eight in ten seconds, those that carry the story. Change them in sound.json, never in film.js: "marks": [{ "t": 8.4, "note": "5" }, { "t": 9.1, "weight": 3 }, { "t": 13.8, "mute": true }]. Strike nothing else on top of the music. Do not move any time in music.js. Do not touch film.js.`;
/** Other music altogether, on a film that is drawn. Whoever composes it starts in a new conversation and finds nothing of the old music: what lies about is what gets written again */
const ANEW = (name, m, notes) => `You are the composer and sound designer of a short film. Another artist drew it, and the picture is finished and stays as it is. It needs new music. What the client says:

"""
${notes}
"""

Read CLAUDE.md, films/${name}/PLAN.md and skills/score/SKILL.md, and look at the film: \`node engine/cli.mjs strip films/${name} 0 <end> --n 32 --cols 8\`, and \`node engine/cli.mjs marks films/${name}\` for its shots and contacts. Then think as the composer.
- Which music it is, its kind, its players, its idea and its form, is yours alone to decide, from this film: nobody has chosen it for you. There was other music before. It is gone, and nothing that is left of it, in a comment in film.js or anywhere else, is a hint. Do not look into versions/, feedback/, review/ or look/.
- The picture was cut at ${+m.bpm.toFixed(2)} beats a minute and lasts ${m.seconds} s, so bpm and the total of the bars stay. How the music moves inside that is yours. films/${name}/sound.json holds only the scenes and their bars: write the rest, with an energy for each part. Bars and parts may be cut differently as long as the changes fall on changes of the picture.
- ${KEYS(name)} The picture stands on them: do not move a beat. You may change "sound" and "weight".
- "touch" is what the things in this film sound like when they land or are pressed: the engine plays it on the marks of the picture, in the notes of the music. The tune may rest for them. Somebody always holds and carries on, from the first instant, and through every rest and stop. Five to eight in ten seconds, those that carry the story: choose them in sound.json, "marks": [{ "t": 8.4, "note": "5" }, { "t": 9.1, "weight": 3 }, { "t": 13.8, "mute": true }].
- Write into films/${name}/PLAN.md, under each scene, what we hear and why it belongs to what we see.
Do not run compose: the engine has the sound made next, and puts it on the picture with score.py as it stands. Never touch film.js or times.js. Work only inside films/${name}/. ${WROTE(`films/${name}/answers-sound.json`)}`;
/** Does the client want other music, and not a change to this one? */
export const anew = notes => notes.some(n => n.from === undefined && /\b(new|other|another|different|fresh|replace|redo|remake|clear|regenerate)\b[^.\n]{0,60}\b(music|song|track|soundtrack|score)\b|\b(music|song|track|soundtrack|score)\b[^.\n]{0,40}\b(anew|new|from scratch|redone|replaced)\b/i.test(n.text));
const PLAYED = /\b(hears?|heard|music\w*|songs?|tunes?|melod\w+|scores?|soundtrack|sound\.json|score\.py|players?|orchestra\w*|chords?|harmon\w+|(?:major|minor) key|[A-G](?:♯|♭|#)? (?:major|minor)|harps?|cell[oi]s?|violas?|violins?|strings|piano|rhodes|organ|guitars?|bass|drums?|percussion|marimba|vibraphone|vibes|kalimba|celesta|flutes?|clarinets?|oboes?|horns?|brass|synths?|bow|bowed|pluck\w*|(?:even|held|long|short|low|high) notes?|(?:up|down) a (?:third|fourth|fifth|sixth|octave)|house|garage|techno)\b/i;
/** What a plan says about the music, taken out. The pictures stay */
export const unheard = t => t.split('\n').map(l => { if (!PLAYED.test(l)) return l; if (/^\s*(#|\|)/.test(l)) return l.replace(/^(\s*#+).*$/, '$1 …'); const [, head, rest] = l.match(/^(\s*(?:[-*>]\s+|\d+\.\s+)?)(.*)$/), keep = rest.split(/(?<=[.!?:])\s+/).filter(s => !PLAYED.test(s)).join(' '); return keep.replace(/[*_\s]/g, '') ? head + keep : null }).filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n');
/** Everything of the old music leaves the film's folder. The version that was watched keeps it, and a rework that fails puts it back. Returns its tempo and length */
export function clear(d) {
  const f = path.join(d, 'sound.json'), t = fs.readFileSync(path.join(d, 'music.js'), 'utf8'), old = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), was = (() => { try { return JSON.parse(fs.readFileSync(f)).music || {} } catch { return {} } })(), bpm = was.bpm || old.bpm, bar = 240 / (3600 / Math.round(3600 / bpm));
  const form = Array.isArray(was.form) && was.form.length ? was.form.map(p => p.slice(0, 2)) : old.sections.map(s => [s.name, +((s.to - s.from) / bar).toFixed(3)]);
  fs.writeFileSync(f, JSON.stringify({ music: { bpm, form } }, null, 1)); for (const q of fs.existsSync(path.join(d, 'sound')) ? fs.readdirSync(path.join(d, 'sound')).filter(q => q !== 'takes') : []) fs.rmSync(path.join(d, 'sound', q), { recursive: true, force: true }); // the takes stay until there are new ones: no version keeps them
  for (const q of ['sound/takes/plan.json', 'review/notes-sound.md', 'review/heard.json', 'to-sound.md']) fs.rmSync(path.join(d, q), { recursive: true, force: true });
  for (const [q, to] of [['PLAN.md', unheard], ['keys.json', s => JSON.stringify(JSON.parse(s).map(k => PLAYED.test(k.what || '') ? { ...k, what: unheard(k.what) || 'a keyframe of the picture' } : k), null, 1)]]) { const p = path.join(d, q); if (fs.existsSync(p)) fs.writeFileSync(p, to(fs.readFileSync(p, 'utf8'))) }
  fs.writeFileSync(path.join(d, 'score.py'), `import sys; from pathlib import Path\nHERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[1] / 'engine/audio'))\nfrom band import *\nsong = Track(HERE)\nsong.play(); song.map(); song.foley(); song.finish()\n`);
  return { bpm, seconds: +form.reduce((q, p) => q + p[1] * bar, 0).toFixed(2) };
}
/** Whose a note is: the review says so, or else its words do */
const heard = n => n.who ? n.who === 'sound' : /^heard:|listener|\bLUFS\b|dBTP|loudness|loudest effect|music stays at one level|too loud|too quiet|sound\b.*(late|early|missing)/i.test(n.what);
export const film = name => path.join(ROOT, 'films', name);
const report = n => { try { return JSON.parse(fs.readFileSync(path.join(film(n), 'review/report.json'))) } catch { return null } };
async function gate(name, log, signal) { // never trust "it is done": render if stale, then measure
  const d = film(name), f = path.join(d, 'film.js'), node = process.execPath, cli = path.join(ROOT, 'engine/cli.mjs'), tail = []; const keep = l => { tail.push(l); if (tail.length > 12) tail.shift() };
  if (!fs.existsSync(f)) return { ok: false, why: `films/${name}/film.js does not exist` };
  if (!fresh(d)) { log('do', 'Rendering'); if (await run(node, [cli, 'build', d], { signal, film: name, line: keep })) return { ok: false, why: 'The build failed:\n' + tail.join('\n') } }
  // The review runs without the person's keys, so the listening is done here, and the review finds the answer in review/heard.json
  if (key()) { log('do', 'Listening to the finished sound'); await Promise.race([hear(d).catch(e => log('note', e.message)), new Promise(o => signal?.addEventListener('abort', o, { once: true }))]) }
  log('do', 'Reviewing the render'); if (await run(PY, [path.join(ROOT, 'engine/check.py'), d], { signal, film: name, line: keep })) return { ok: false, why: 'The review failed:\n' + tail.join('\n') };
  const r = report(name), bad = r.notes.filter(n => n.level === 'P1'); return { ok: !bad.length, bad, r };
}
/** What is wrong before a render is spent on it: the engine's words, or null when it is clean. A render takes 20 minutes, this takes half of one */
async function draft(name, log, signal) {
  const d = film(name), out = []; if (!fs.existsSync(path.join(d, 'film.js')) || fresh(d)) return null; log('do', 'Checking before the render');
  return await run(process.execPath, [path.join(ROOT, 'engine/cli.mjs'), 'check', d, '--draft'], { signal, film: name, line: l => { out.push(l); if (out.length > 40) out.shift() } }) ? out.join('\n') : null;
}
const parse = t => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch { return null } };

const TOUCH = Symbol('what is mixed in, and needs no new music');
const order = d => { try { const j = JSON.parse(fs.readFileSync(path.join(d, 'sound.json'))); return { [TOUCH]: JSON.stringify([j.touch, j.marks]), music: JSON.stringify([j.composer, j.music]), ...Object.fromEntries((j.sounds || []).map(s => ['sound ' + s.name, JSON.stringify(s)])) } } catch { return {} } };
/** Other music was ordered. Answers that were not asked for when the film was made, filled in since, are not an order */
function retuned(now, was, needs) { const [a, ...m] = JSON.parse(now), [b, ...n] = JSON.parse(was || '[]'); if (JSON.stringify(m) !== JSON.stringify(n) || !a || !b) return now !== was; return Object.keys({ ...a, ...b }).some(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]) && !(needs.includes(k) && b[k] === undefined)) }
/** Have the order made. What the engine will not take goes back to whoever wrote it, in the same conversation, because they can put it right. A usage limit or a lost sign-in cannot be put right by them, and is thrown */
async function made(d, tell, { log, signal }, some = () => [undefined]) {
  const { compose, body } = await import('./compose.mjs');
  for (let i = 0; ; i++) {
    try { const l = some(); if (!l.length) body(JSON.parse(fs.readFileSync(path.join(d, 'sound.json')))); for (const only of l) await compose(d, PY, { log, signal, only }); return } catch (e) {
      if (signal?.aborted || !tell || i >= 3 || !e.refused) throw e; const why = e.message.replaceAll(d, 'films/' + path.basename(d)).slice(0, 600); log('note', 'The sound order went back to be corrected: ' + why.replace(/(The sound tool refused the order\.).*/s, '$1'));
      await tell(`The engine did not take films/${path.basename(d)}/sound.json: ${why}\n\nCorrect it, keep the idea of the piece, and finish your turn. The engine then has it made.`);
    }
  }
}
/** The agent ordered other music or effects: have only those made. tell: how to reach whoever ordered them */
async function resound(d, was, { log, signal }, tell, must) {
  const { NEEDS, silenced } = await import('./compose.mjs'), mute = () => { try { return silenced(JSON.parse(fs.readFileSync(path.join(d, 'sound.json')))) } catch { return false } }, want = () => { const now = order(d), k = Object.keys(now).filter(k => k === 'music' ? retuned(now.music, was.music, NEEDS) : now[k] !== was[k]).map(k => k.replace('sound ', '')); return k.length || fs.existsSync(path.join(d, 'sound.json')) && !Object.keys(now).length ? k.length ? k : ['music'] : [] }; if (!want().length && order(d)[TOUCH] === was[TOUCH] && !mute() && !(drawn(d) && !fresh(d))) return; // the last: score.py alone was changed, which needs a new mix and no render
  try { await made(d, tell, { log, signal }, want) } catch (e) { if (signal?.aborted || must) throw e; return log('note', 'The new sound could not be made: ' + e.message) }
  if (!fs.existsSync(path.join(d, 'film.js'))) return; if (!drawn(d)) await run(process.execPath, [path.join(ROOT, 'engine/cli.mjs'), 'score', d], { signal, film: path.basename(d) }); // the picture is drawn again later, and until then the checks have to read the new music
  else { log('do', 'Putting it on the picture'); await run(process.execPath, [path.join(ROOT, 'engine/cli.mjs'), 'sound', d, '--made'], { signal, film: path.basename(d) }) }
}
/** No take came out well, so the order is at fault and not the luck: the composer hears what was wrong and writes it once more. The better of the two stays */
async function rethink(d, { log, signal }, tell) {
  const name = path.basename(d), got = () => { try { return JSON.parse(fs.readFileSync(path.join(d, 'sound/index.json'))).music } catch { return null } }, first = got(); if (!first || first.score >= 6) return;
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'order-')), both = (a, b) => ['sound', 'sound.json', 'PLAN.md'].forEach(q => { const f = path.join(a, q), t = path.join(b, q); if (fs.existsSync(f)) { fs.rmSync(t, { recursive: true, force: true }); fs.cpSync(f, t, { recursive: true }) } }); both(d, hold);
  try {
    const was = order(d); log('note', `The best take is ${first.score} of 10, so the composer thinks the order over`);
    await tell(`The players tried your order for films/${name} ${first.takes?.length || 'several'} times, and the best take is ${first.score} of 10. What was wrong with them:\n\n${(first.takes || []).map(t => `- take ${t.take}: ${(t.wrong || []).slice(0, 5).join('. ')}`).join('\n').slice(0, 2500)}\n\nWhat goes wrong every time comes from the order. Players who are told to be sparse, to leave notes out or to wait leave holes, and the piece loses its level and its hits. Read "Order the sound" in skills/score again and write films/${name}/sound.json once more, so that it cannot fail in that way: somebody holds and carries on in every part from the first instant, the opening is as present as the rest, and what the picture lands on is a clear accent for everyone. Keep what is right about your idea. The kind of music and the players are yours to keep or to change. Do not run compose.`);
    let worse = false; try { await resound(d, was, { log, signal }, tell, true); worse = !(got()?.score > first.score) } catch (e) { if (signal?.aborted) throw e; worse = true; log('note', 'The second order could not be made: ' + e.message) }
    if (worse) { log('note', 'The first music was the better one, so it stays'); both(hold, d); if (await run(process.execPath, [path.join(ROOT, 'engine/cli.mjs'), drawn(d) ? 'sound' : 'score', d, '--made'], { signal, film: name })) throw Error('the first music could not be put back') }
  } finally { fs.rmSync(hold, { recursive: true, force: true }) }
}
/** What a person does not like about a finished film → the next version of it. notes: [{ text, from, to, box }] */
export async function rework(notes, { name, signal, ...o }) {
  const d = film(name = slug(name)); if (!fs.existsSync(path.join(d, 'film.js'))) throw Error(`There is no film in films/${name}`); let ok = false; if (fresh(d)) mark(d); // an older film gets the line for its picture, so that new sound does not cost a render
  try { const round = await begin(d, notes, { signal }), r = await make(round.r.notes.map(n => n.text).join('\n'), { rounds: 1, critic: false, ...o, name, signal, revise: round }); ok = r.ok; return r } finally { const r = settle(d, ok); if (r?.state === 'stopped') o.log?.('note', 'The film is as it was before') }
}

/** prompt → film. log(kind, text): kind is do | say | note | done */
export async function make(prompt, { name, agent = 'claude', rounds = 2, critic = true, log = () => { }, signal, model, effort, seconds, size, id, revise = false, style: want, solo = false } = {}) {
  const look = revise ? null : style(want) || named(prompt); // a wrong name stops here, before a folder is made
  name = slug(name || prompt); const d = film(name); const old = (() => { try { return JSON.parse(fs.readFileSync(path.join(d, 'session.json'))) } catch { return {} } })(); if (revise && old.agent === agent) { model ??= old.model; effort ??= old.effort } const o = { log, signal, model, effort, film: name }; if (!revise && fs.existsSync(d) && fs.readdirSync(d).length) throw Error(`films/${name} already exists. Choose another name, or send a note to that film`);
  fs.mkdirSync(d, { recursive: true }); if (!revise) forgetTalk(name); if (!walls() && fs.readdirSync(path.dirname(d)).length > 1) log('note', agent === 'claude' ? 'This computer cannot close the other films off, so Claude Code is only told not to open them' : 'This computer cannot close the other films off, so Codex could open them');
  if (look) { lend(look, d); log('note', `Style: ${look.title}`) } const save = x => fs.writeFileSync(path.join(d, 'session.json'), JSON.stringify({ ...x, model, effort, ...(ear ? { ear } : {}), ...(look || old.style ? { style: look?.id || old.style } : {}) }, null, 1));
  const cx = signedIn(), duo = agent === 'claude' && !solo && (cx === 'chatgpt' || cx === 'key' || (cx === 'out' && !!key())); let ear = duo ? { agent: 'codex', id: old.ear?.id, model: MODEL, effort: effort === 'max' ? 'max' : 'high' } : old.ear || null;
  let away; const listen = async text => { log('do', 'The composer is at work'); const s = await turn('codex', text, { log, signal, film: name, model: ear.model, effort: ear.effort, id: ear.id, away }); ear.id = s.id; return s.text }; if (duo) log('note', `Picture by ${model || 'Claude'}, sound by ${ear.model}`); else if (agent === 'claude' && !solo) log('note', 'Codex is not signed in, so Claude makes the sound as well. Sign in with ChatGPT to have both artists on the film');
  if (model || effort) log('note', `Working with ${[model || agent, effort && effort + ' effort'].filter(Boolean).join(', ')}`);
  const why = fs.existsSync(path.join(d, 'review/notes.md')) ? `Your reasons in films/${name}/review/notes.md still count.` : '';
  const go = BRIEF(name, prompt, { seconds, size, style: look }); let first = go, sid = id || (old.agent === agent ? old.id : undefined);
  const tool = look?.score === 'swell' ? 'Scored, as the style shows' : 'Track', shoot = look?.form === 'match' && cx === 'chatgpt' ? ' Photographs can be made here with `cli.mjs photo`.' : '';
  if (!revise && duo) {
    const p = await turn(agent, PLAN(name, prompt, { seconds, size, style: look }), o); sid = p.id; save({ agent, id: sid, prompt }); let said = '';
    try {
      await listen(COMPOSER(name, prompt, { style: look, play: cx === 'chatgpt' })); save({ agent, id: sid, prompt }); const own = look?.score === 'swell' && !fs.existsSync(path.join(d, 'sound.json')) && fs.existsSync(path.join(d, 'score.py')); if (!own) await made(d, listen, { log, signal });
      for (let i = 0; i < 2; i++) { const was = order(d); said = await listen(own ? OWN(name) : SCORED(name, tool)); if (JSON.stringify(order(d)) === JSON.stringify(was)) break; await resound(d, was, { log, signal }, listen) }
      if (!fs.existsSync(path.join(d, 'music.js'))) throw Error('the composer wrote no music.js');
      first = `The sound of films/${name} is written by the composer. music.js holds its times, and PLAN.md what we hear in each scene. The composer says:\n\n${said.slice(0, 1500)}\n\nMake the film you planned on that music. keys.json holds every keyframe with its beat, and "heard" where the clearest hit really is: put the picture's keyframe exactly there. Every transition and every large movement lands on one, and the picture rests where the music does. Read PLAN.md again first, lengths may have changed. sound.json and score.py are not yours: what you need from the sound, write in films/${name}/to-sound.md.${shoot} The brief still stands:\n\n${go}`;
    } catch (e) { if (signal?.aborted) throw e; log('note', 'The composer could not finish: ' + e.message); ear = null; first = `The composer could not finish (${e.message.slice(0, 200)}), so the sound is yours as well. Use what is in films/${name}/sound/ if there is any, otherwise ${look?.score === 'swell' ? 'Swell' : 'the built-in players, as in skills/score/by-hand.md'}.${shoot} The brief still stands:\n\n${go}` }
  } else if (!revise && cx === 'chatgpt') { // real music first: the agent orders it, the engine has it made and picks, and the film is built on it
    const p = await turn(agent, SONG(name, prompt, { seconds, size, style: look }), o); sid = p.id; save({ agent, id: sid, prompt });
    if (look?.score === 'swell' && !fs.existsSync(path.join(d, 'sound.json'))) first = `Write films/${name}/score.py with Swell, as the style shows, run \`node engine/cli.mjs music films/${name}\`, and make the film you planned on that music.${look?.form === 'match' && agent === 'codex' ? ' Do not run `cli.mjs photo` yourself: once the music is written, put the pictures in photos.json and finish your turn. The engine takes them, then you go on.' : shoot} The brief still stands:\n\n${go}`;
    else try { await made(d, async text => { sid = (await turn(agent, text, { ...o, id: sid })).id }, { log, signal }); first = `The music and sounds are in films/${name}/sound/, with what was heard in index.json. Write films/${name}/score.py with ${look?.score === 'swell' ? 'Scored, as the style shows' : 'Track'}, run it with \`node engine/cli.mjs music films/${name}\`, and make the film you planned on that music.${look?.form === 'match' ? ' ' + (agent === 'codex' ? 'Do not run `cli.mjs photo` yourself: once the music is written, put the pictures in photos.json and finish your turn. The engine takes them, then you go on.' : 'Photographs can be made here with `cli.mjs photo`.') : ''} The brief still stands:\n\n${go}` }
    catch (e) { if (signal?.aborted) throw e; log('note', 'Going on with the built-in band: ' + e.message); first = `The music could not be made (${e.message.slice(0, 200)}). Use ${look?.score === 'swell' ? 'Swell' : 'the built-in band, Song, as in skills/score/by-hand.md,'} instead. The brief still stands:\n\n${go}` }
  }
  // Codex cannot start a second Codex inside its own sandbox, so it orders its photographs and the engine takes them between turns
  const orders = () => { try { return fs.readFileSync(path.join(d, 'photos.json'), 'utf8') } catch { return '' } }; let taken = orders();
  const work = async (text, id) => { let s = await turn(agent, text, { ...o, id }); for (let i = 0; agent === 'codex' && i < 5 && orders() && orders() !== taken; i++) { taken = orders(); let told; try { const { photos } = await import('./photo.mjs'), r = await photos(d, PY, { log, signal, size }); told = `The photographs are made and laid on the line:\n\n${r.out}${r.quiet.length ? '\n\nNot made:\n' + r.quiet.join('\n') : ''}\n\nLook at films/${name}/art/photos/photos.jpg. To change one, change photos.json and finish your turn again. Otherwise go on and finish the film.` } catch (e) { if (signal?.aborted) throw e; told = `The photographs could not be made: ${e.message.slice(0, 600)}\n\nCorrect photos.json and finish your turn, or go on without them.` } s = await turn(agent, told, { ...o, id: s.id }) } return s };
  const ordered = revise ? order(d) : null; let said, told = ''; // the composer hears the notes first, because the picture is made to the music
  if (revise && drawn(d) && freeze(d)) log('note', 'The picture keeps the times it was drawn on, in times.js, so new music cannot move it');
  if (revise && duo && anew(revise.r.notes) && fs.existsSync(path.join(d, 'music.js')) && cx === 'chatgpt' && !(old.style && /\bswell\b/.test((() => { try { return fs.readFileSync(path.join(d, 'score.py'), 'utf8') } catch { return '' } })()))) {
    log('note', 'New music: the composer starts from the film alone, without the old music and the talk about it'); const m = clear(d); ear.id = undefined; away = ['versions', 'feedback', 'review', 'look', 'sound/takes']; said = await listen(ANEW(name, m, revise.r.notes.map((n, i) => `${i + 1}. ${n.from !== undefined ? `${n.from} to ${n.to} s: ` : ''}${n.text}`).join('\n'))); await resound(d, {}, { log, signal }, listen, true); await rethink(d, { log, signal }, listen); away = undefined; // without new music the round has failed, and the film goes back to what it was
    theirs(revise); save({ agent, id: sid, prompt: old.prompt });
  } else if (revise && duo) try { said = await listen(askSound(revise)); save({ agent, id: sid, prompt: old.prompt }); await resound(d, ordered, { log, signal }, listen) } catch (e) { if (signal?.aborted) throw e; log('note', 'The composer could not finish, so the sound is left to ' + (agent === 'claude' ? 'Claude' : agent) + ': ' + e.message); ear = null; said = undefined }
  if (revise && frozen(d)) told += `\n\nThe picture runs on its own clock, films/${name}/times.js: the music it was first drawn on. music.js is the music as it is now, and may differ. Leave times.js as it is. Where a keyframe has to move to a new hit, give it that time in film.js, from "heard" in keys.json.`;
  let s = said !== undefined && soundOnly(revise) ? { id: sid } : await work(revise ? ask(revise, said) + told : first, sid); // nothing to draw: the picture stays as it is
  const artist = async text => { s = await work(text, s.id) }; // reached in their own conversation when the sound they ordered is refused
  save({ agent, id: s.id, prompt: revise ? old.prompt : prompt });
  if (revise && said === undefined) await resound(d, ordered, { log, signal }, artist);
  if (!revise && duo && ear && fs.existsSync(path.join(d, 'film.js'))) { const was = order(d); await listen(LOCKED(name)); await resound(d, was, { log, signal }, listen); save({ agent, id: s.id, prompt }) }
  const early = rounds > 0 && await draft(name, log, signal);
  if (early) { log('note', 'Fixing what the check found before rendering'); s = await work(`The engine checked films/${name} before rendering it and found this:\n\n${early}\n\nFix what is right, and check again with \`node engine/cli.mjs check films/${name} --draft\`. Where a note is wrong or the choice is deliberate, write the reason in films/${name}/review/notes.md. Do not render: the engine does that next.`, s.id); save({ agent, id: s.id, prompt: revise ? old.prompt : prompt }) }
  for (let i = 0; ; i++) {
    const g = await gate(name, log, signal), list = [], tunes = [];
    if (g.why) list.push(g.why); else for (const n of g.bad) { (duo && ear && heard(n) ? tunes : list).push(`${n.t.toFixed(2)} s: ${n.what}. ${n.fix}.`); log('note', `${n.t.toFixed(2)} s: ${n.what}`) }
    if (critic && g.r && (i === 0 || (look?.form === 'match' && i < rounds))) { // pictures drawn again are new pictures, so they are looked at again
      log('do', 'A second pair of eyes'); const c = parse((await turn(agent, CRITIC(name, look?.form, prompt), { signal, model, effort, film: name, readonly: true })).text);
      if (c) { fs.writeFileSync(path.join(d, 'review/critic.json'), JSON.stringify(c, null, 1)); for (const n of c.notes || []) { list.push(`${n.shot}: ${n.problem} → ${n.change}`); log('note', `${n.shot}: ${n.problem}`) } if (c.bored) list.push('They lost interest here: ' + c.bored); if (c.copy) { list.unshift(`They say it looks like a copy, or cheap: ${c.copy} → Change that before anything else, even if it means another idea for that picture or other photographs`); log('note', 'Like a copy, or cheap: ' + c.copy) } }
    }
    if (revise && !g.why) { log('do', 'Comparing each part with what you saw'); for (const x of await compare(revise, async p => (await turn(agent, p, { signal, model, effort, film: name, readonly: true })).text, { signal, listen: key() ? byEar : null })) (x.who === 'sound' && duo && ear ? tunes : list).push(x.text) }
    if (!list.length && !tunes.length || i >= rounds) { const left = g.why ? null : g.bad.length; log('done', g.why || (left ? `Finished with ${left} open note${left > 1 ? 's' : ''}` : 'Finished')); return { name, dir: d, open: left, ok: !g.why } }
    if (tunes.length) { const was = order(d); await listen(`The film films/${name} was rendered, measured${key() ? ' and listened to' : ''}. These notes are yours:\n\n${tunes.map(x => '- ' + x).join('\n')}\n\nFix what is right in sound.json and score.py, without moving any time in music.js that the picture stands on. Where a note is wrong, write why in films/${name}/review/notes-sound.md.${revise ? ` Keep films/${name}/feedback/answers-sound.json true.` : ''}`); await resound(d, was, { log, signal }, listen); save({ agent, id: s.id, prompt: revise ? old.prompt : prompt }); if (!list.length) continue }
    const now = revise && order(d); s = await work(`Notes on films/${name}, from the measured review and from ${revise ? 'someone who compared it with the film the client watched' : 'a design lead who saw only the frames'}:\n\n${list.map(x => '- ' + x).join('\n')}\n\nFix what is right. Where a note is wrong or the choice is deliberate, write the reason in films/${name}/review/notes.md. ${why} Look at strips of what you changed, then build and review again.${revise ? ` Keep films/${name}/feedback/answers.json true.` : ''}`, s.id); if (revise) await resound(d, now, { log, signal }, artist); save({ agent, id: s.id, prompt: revise ? old.prompt : prompt });
  }
}
