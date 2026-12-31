// Is film.mp4 made from the sources that are here now? File times do not survive a git clone, so compare content.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const MUSIC = /(['"])\.\/music\.js\1/g, TIMES = /(['"])\.\/times\.js\1/g, js = d => fs.readdirSync(d).filter(f => /\.js$/.test(f)).sort(), text = f => fs.readFileSync(f, 'utf8'), read = f => { try { return text(f) } catch { return null } };
const sum = q => { const h = createHash('sha256'); for (const [f, s] of q) h.update(f + '\0').update(s); return h.digest('hex').slice(0, 16) }, plain = (d, f) => ['music.js', 'times.js'].includes(f) ? text(path.join(d, f)) : text(path.join(d, f)).replace(TIMES, '$1./music.js$1');
/** The picture has a clock of its own, times.js. Freezing changes nothing, so it does not change the stamp */
export const frozen = d => js(d).some(f => !['music.js', 'times.js'].includes(f) && text(path.join(d, f)).match(TIMES));
/** Everything the film is made from, sound and picture */
export const stamp = d => { const same = frozen(d) && read(path.join(d, 'times.js')) === read(path.join(d, 'music.js')); return sum([...js(d), ...fs.existsSync(path.join(d, 'score.py')) ? ['score.py'] : []].filter(f => f !== 'times.js' || !same && frozen(d)).sort().map(f => [f, plain(d, f)])) };
/** Only what the picture is made from. New music does not change it once the film is frozen */
export const picture = d => { const z = frozen(d); return sum(js(d).filter(f => f !== (z ? 'music.js' : 'times.js')).map(f => [f === 'times.js' ? 'music.js' : f, plain(d, f)]).sort(([a], [b]) => a < b ? -1 : 1)) };
const kept = d => (read(path.join(d, 'film.sha')) || '').trim().split('\n'), film = d => fs.existsSync(path.join(d, 'film.mp4'));
export const mark = d => fs.writeFileSync(path.join(d, 'film.sha'), stamp(d) + '\n' + picture(d) + '\n');
export const fresh = d => { try { return film(d) && kept(d)[0] === stamp(d) } catch { return false } };
/** The picture in film.mp4 is the one these sources draw, whatever has happened to the sound */
export const drawn = d => { try { const k = kept(d); return film(d) && (k[1] ? k[1] === picture(d) : fresh(d)) } catch { return false } };
/** A drawn film gets new music: from now on it keeps the times it was drawn on, in times.js, and music.js may change under it without moving a frame. Returns true if it did something */
export function freeze(d) {
  const f = path.join(d, 'music.js'); if (!fs.existsSync(f)) return false; const users = js(d).filter(q => !['music.js', 'times.js'].includes(q) && text(path.join(d, q)).match(MUSIC)); if (!users.length) return false;
  fs.copyFileSync(f, path.join(d, 'times.js')); for (const q of users) fs.writeFileSync(path.join(d, q), text(path.join(d, q)).replace(MUSIC, '$1./times.js$1')); return true;
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) console.log(fresh(path.resolve(process.argv[2])) ? 'fresh' : drawn(path.resolve(process.argv[2])) ? 'sound' : 'old');
