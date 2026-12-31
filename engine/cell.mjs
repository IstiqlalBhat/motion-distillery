// One film, one room. While a film is made, its agent sees that film's folder and no other film: not the files, not the drawn frames, not what was said while they were made.
// A line in the brief would not hold, because an agent can still list and read. So the rest is taken out of its view with bubblewrap, for the agent and for everything it starts.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), FILMS = path.join(ROOT, 'films'), WORK = path.join(ROOT, 'work');
const homes = () => { const h = os.homedir(); return { talks: path.join(process.env.DISTILL_HOME || path.join(h, '.distillery'), 'talks'), claude: process.env.CLAUDE_CONFIG_DIR || path.join(h, '.claude'), codex: process.env.CODEX_HOME || path.join(h, '.codex') } };
// Where the two agents keep conversations and copies of what they edited. Sign-ins and settings stay shared
const KEPT = { claude: ['projects', 'file-history', 'todos', 'tasks', 'plans', 'shell-snapshots', 'session-env', 'debug'], codex: ['sessions', 'archived_sessions', 'generated_images', 'shell_snapshots', 'memories', 'log'] };
let can; /** Can this machine wall a film off? Linux with bubblewrap, and a container that lets it make namespaces (scripts/seccomp.json) */
export const walls = () => can ??= process.platform === 'linux' && process.env.DISTILL_CELL !== '0' && !spawnSync('bwrap', ['--dev-bind', '/', '/', '--tmpfs', FILMS, 'true'], { stdio: 'ignore', timeout: 1e4 }).status && fs.existsSync(FILMS);
const mk = d => { fs.mkdirSync(d, { recursive: true }); return d }, inside = (a, b) => a === b || a.startsWith(b + path.sep);
/** A new film starts with no memory, also when it takes the name of one that is gone */
export const forgetTalk = name => fs.rmSync(path.join(homes().talks, name), { recursive: true, force: true });
/** The command, started in the film's own room. away: folders of the film it finds empty. Without walls it comes back as it was */
export function cell(name, cmd, args, away = []) {
  if (!name || !walls()) return { cmd, args, env: {} };
  const H = homes(), mine = mk(path.join(H.talks, name)), film = mk(path.join(FILMS, name)), a = ['--die-with-parent', '--dev-bind', '/', '/'], env = {};
  if (!inside(ROOT, '/tmp') && !inside(os.homedir(), '/tmp')) { a.push('--bind', mk(path.join(os.tmpdir(), 'distill-' + name)), '/tmp'); env.TMPDIR = '/tmp' }
  a.push('--tmpfs', FILMS, '--bind', film, film);
  const old = path.join(film, 'versions'); if (fs.existsSync(old)) a.push('--ro-bind', old, old); // the films a person already watched can be read, not changed
  for (const q of away) { const p = path.join(film, q); if (fs.existsSync(p)) a.push('--tmpfs', p) } // folders of its own film that this agent must not be led by: it finds them empty
  const cache = mk(path.join(WORK, 'cache', createHash('sha1').update(path.join(film, 'film.js')).digest('hex').slice(0, 10))); a.push('--tmpfs', WORK, '--bind', cache, cache); // the name engine/render.mjs gives this film's frames
  for (const w of ['claude', 'codex']) for (const k of KEPT[w]) a.push('--bind', mk(path.join(mine, w, k)), mk(path.join(H[w], k)));
  env.CODEX_SQLITE_HOME = mk(path.join(H.codex, 'room')); a.push('--bind', mk(path.join(mine, 'codex/room')), env.CODEX_SQLITE_HOME);
  a.push('--tmpfs', H.talks, '--', cmd, ...args); return { cmd: 'bwrap', args: a, env };
}
/** Where there are no walls, Claude Code can at least be told which folders it may not read. Codex has no such list */
export const barred = name => !name || walls() || !fs.existsSync(FILMS) ? [] : fs.readdirSync(FILMS, { withFileTypes: true }).filter(e => e.isDirectory() && e.name !== name).flatMap(e => ['Read', 'Edit'].map(t => `${t}(/${path.join(FILMS, e.name)}/**)`));
