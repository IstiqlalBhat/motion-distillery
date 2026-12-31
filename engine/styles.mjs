// Styles: a manner distilled from videos, that a film can be made in. Shipped ones are in styles/, a person's own in films/_styles/.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OWN = path.join(ROOT, 'films/_styles'), SHIPPED = path.join(ROOT, 'styles');
export const FORMS = ['take', 'match'], SCORES = ['band', 'swell'];
export const own = id => path.join(OWN, id);
const read = (dir, id, mine) => { try { const d = path.join(dir, id), j = JSON.parse(fs.readFileSync(path.join(d, 'style.json'))); return fs.existsSync(path.join(d, 'STYLE.md')) ? { id, dir: d, own: mine, title: String(j.title || id), aliases: Array.isArray(j.aliases) ? j.aliases.map(String) : [], about: String(j.about || ''), form: FORMS.includes(j.form) ? j.form : 'take', score: SCORES.includes(j.score) ? j.score : 'band' } : null } catch { return null } };
const all = (dir, mine) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => /^[a-z0-9-]+$/.test(n)).map(n => read(dir, n, mine)).filter(Boolean) : [];
export const styles = () => [...all(SHIPPED, false), ...all(OWN, true)];
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** The style asked for by id or title, or null when none is asked for. Throws when it does not exist */
export function style(name) { if (!name) return null; const q = plain(String(name)), s = styles().find(s => plain(s.id) === q || [s.title, ...s.aliases].some(a => plain(a) === q)); if (!s) throw Error(`There is no style called "${name}". There is: ${styles().map(s => s.id).join(', ') || 'none yet'}`); return s }
/** The style a brief names in its own words: "in the Living pictures preset". One-word titles need the word style, preset or look beside them, so a film about Noir is not made in Noir */
export function named(brief) {
  const b = ` ${plain(brief)} `, hits = styles().flatMap(s => [s.title, s.id, ...s.aliases].map(plain).filter(Boolean).map(a => ({ s, a }))).filter(({ a }) => a.includes(' ') ? b.includes(` ${a} `) : new RegExp(` (?:${a} (?:style|preset|look)|(?:style|preset|look) (?:of )?${a}) `, 'u').test(b));
  return hits.sort((x, y) => y.a.length - x.a.length)[0]?.s || null;
}
/** A film keeps the style it was made in, inside its own folder: the agent sees no other, and removing the style later does not change the film */
export function lend(s, film) { const to = path.join(film, 'style'); fs.mkdirSync(to, { recursive: true }); for (const f of ['STYLE.md', 'style.json', 'measured.json']) if (fs.existsSync(path.join(s.dir, f))) fs.copyFileSync(path.join(s.dir, f), path.join(to, f)) }
/** Only a person's own style can be removed */
export function drop(id) { const s = styles().find(s => s.own && s.id === id); if (!s) throw Error('No such style of yours'); fs.rmSync(s.dir, { recursive: true, force: true }) }
