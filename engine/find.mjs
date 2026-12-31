// Finds real pictures anyone may use: public domain or CC0 only, from museums, science collections and NASA.
// Each search leaves a numbered sheet, best first for a film that shares one arc. `cli.mjs world` brings a chosen one in.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { get } from './fetch.mjs'; import { slug } from './make.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), enc = encodeURIComponent, json = async u => JSON.parse(await get(u));
/** Each returns [{ title, page, small, full, license, by }] */
export const SOURCES = {
  async nasa(q) { const j = await json(`https://images-api.nasa.gov/search?media_type=image&page_size=10&q=${enc(q)}`); return j.collection.items.filter(i => i.links?.length).map(i => { const d = i.data[0], l = k => i.links.find(x => x.href.includes('~' + k))?.href; return { title: d.title, page: `https://images.nasa.gov/details/${enc(d.nasa_id)}`, small: l('small') || l('medium') || l('thumb') || i.links[0].href, full: l('large') || l('orig') || l('medium') || i.links[0].href, license: 'NASA, public domain unless the page says otherwise', by: d.center && `NASA ${d.center}` } }) },
  async wellcome(q) { const j = await json(`https://api.wellcomecollection.org/catalogue/v2/images?pageSize=10&locations.license=pdm,cc-0&query=${enc(q)}`); return j.results.map(r => { const l = r.locations[0], b = l.url.replace(/\/info\.json$/, ''); return { title: r.source.title, page: `https://wellcomecollection.org/works/${r.source.id}/images?id=${r.id}`, small: b + '/full/640,/0/default.jpg', full: b + '/full/2400,/0/default.jpg', license: l.license.label, by: l.credit } }) },
  async artic(q) { const j = await json(`https://api.artic.edu/api/v1/artworks/search?query[term][is_public_domain]=true&fields=id,title,image_id,artist_title&limit=10&q=${enc(q)}`); return j.data.filter(r => r.image_id).map(r => ({ title: r.title, page: `https://www.artic.edu/artworks/${r.id}`, small: `https://www.artic.edu/iiif/2/${r.image_id}/full/600,/0/default.jpg`, full: `https://www.artic.edu/iiif/2/${r.image_id}/full/1686,/0/default.jpg`, license: 'CC0', by: `${r.artist_title || 'Unknown'}, Art Institute of Chicago` })) },
  async inaturalist(q) { const j = await json(`https://api.inaturalist.org/v1/observations?photo_license=cc0&photos=true&per_page=10&order_by=votes&taxon_name=${enc(q)}`); return j.results.flatMap(o => o.photos.filter(p => p.license_code === 'cc0').slice(0, 1).map(p => ({ title: o.taxon?.preferred_common_name || o.taxon?.name || q, page: `https://www.inaturalist.org/observations/${o.id}`, small: p.url.replace('square', 'medium'), full: p.url.replace('square', 'original'), license: 'CC0', by: p.attribution }))) },
  async openverse(q) { const j = await json(`https://api.openverse.org/v1/images/?license=cc0,pdm&page_size=10&q=${enc(q)}`); return j.results.map(r => ({ title: r.title, page: r.foreign_landing_url, small: r.thumbnail || r.url, full: r.url, license: r.license === 'cc0' ? 'CC0' : 'Public Domain Mark', by: `${r.creator || 'Unknown'}, ${r.source}` })) },
};
/** Moving pictures: NASA's films, public domain. Every film is looked through, and the moments that sit on the line come first */
const NASA = 'https://images-assets.nasa.gov/video/';
export async function footage(film, q, py, { size = '1920x1080' } = {}) {
  const dir = path.join(film, 'site/found'), key = slug(q) + '-moving'; fs.mkdirSync(dir, { recursive: true }); const j = await json(`https://images-api.nasa.gov/search?media_type=video&page_size=9&q=${enc(q)}`), L = j.collection.items.map(i => { const d = i.data[0], b = NASA + enc(d.nasa_id) + '/' + enc(d.nasa_id); return { title: d.title, page: `https://images.nasa.gov/details/${enc(d.nasa_id)}`, small: b + '~small.mp4', full: b + '~orig.mp4', license: 'NASA, public domain unless the page says otherwise', by: d.center && `NASA ${d.center}` } }); if (!L.length) return { key, list: [] };
  const sheet = path.join(dir, key + '.jpg'), r = spawnSync(py, [path.join(HERE, 'world.py'), film, sheet, 'x', '--size', size, '--moments', JSON.stringify(L.map(x => ({ small: x.small })))], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) throw Error(r.stderr.trim().split('\n').pop()); const list = JSON.parse(r.stdout).map((m, n) => ({ n: n + 1, ...L[m.film], at: m.at, fits: m.fits, moves: m.moves })); fs.writeFileSync(path.join(dir, key + '.json'), JSON.stringify(list, null, 1)); return { key, list, sheet };
}
export async function find(film, q, py, { n = 12, from, size = '1920x1080' } = {}) {
  const names = from ? from.split(',') : Object.keys(SOURCES), quiet = [], dir = path.join(film, 'site/found'), key = slug(q), tmp = path.join(dir, '.' + key); fs.mkdirSync(tmp, { recursive: true });
  try {
    const all = (await Promise.all(names.map(s => SOURCES[s] ? SOURCES[s](q).then(l => l.map(x => ({ ...x, from: s })), e => (quiet.push(`${s}: ${e.message}`), [])) : (quiet.push(`${s} is not a source: ${Object.keys(SOURCES)}`), [])))).flat(), got = [];
    let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { for (let k; (k = i++) < all.length;) try { const f = path.join(tmp, `${k}.jpg`); fs.writeFileSync(f, await get(all[k].small)); got.push({ ...all[k], f, k }) } catch { } })); got.sort((a, b) => a.k - b.k);
    if (!got.length) return { key, list: [], quiet };
    const r = spawnSync(py, [path.join(HERE, 'world.py'), '--size', size, '--line', film, '--rate', ...got.map(g => g.f)], { encoding: 'utf8' }), v = r.stdout.trim().split('\n').map(Number); if (r.status) throw Error(r.stderr.trim().split('\n').pop()); got.forEach((g, j) => g.fits = v[j] || 0);
    const list = got.sort((a, b) => b.fits - a.fits).slice(0, n); fs.writeFileSync(path.join(dir, key + '.json'), JSON.stringify(list.map(({ f, k, ...x }, j) => ({ n: j + 1, ...x })), null, 1));
    const s = spawnSync(py, ['-c', SHEET, path.join(dir, key + '.jpg'), ...list.flatMap((g, j) => [g.f, `${j + 1}  ${g.fits.toFixed(2)}  ${g.from}`])], { encoding: 'utf8' }); if (s.status) throw Error(s.stderr); return { key, list, sheet: path.join(dir, key + '.jpg'), quiet };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}
const SHEET = `
import sys, cv2, numpy as np
o, a = sys.argv[1], sys.argv[2:]; n = len(a) // 2; S = np.full((-(-n // 4) * 260, 4 * 320, 3), 40, np.uint8)
for i in range(n):
    im = cv2.imread(a[2 * i]); y, x = i // 4 * 260, i % 4 * 320
    if im is None: continue
    k = min(316 / im.shape[1], 236 / im.shape[0]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)[:236, :316]; S[y + 22:y + 22 + im.shape[0], x + 2:x + 2 + im.shape[1]] = im; cv2.putText(S, a[2 * i + 1], (x + 5, y + 16), 0, .45, (235,) * 3, 1, cv2.LINE_AA)
cv2.imwrite(o, S)
`;
/** "moon-limb#3" from a search, a file of the film's, or a web address → a plate on the film's line */
export async function world(film, what, name, py, { grade, through, flip, size, page, at, secs, speed } = {}) {
  let src, f, m = /^(.+)#(\d+)$/.exec(what); if (!/^[a-z0-9-]+$/.test(name || '')) throw Error('Give the picture a short name in small letters'); const pics = path.join(film, 'site/pictures'); fs.mkdirSync(pics, { recursive: true });
  if (m && !/^https?:/.test(what)) { const b = path.join(film, 'site/found', slug(m[1]) + '.json'); if (!fs.existsSync(b)) throw Error(`No search called ${m[1]}. Run find first`); const x = JSON.parse(fs.readFileSync(b)).find(x => x.n === +m[2]); if (!x) throw Error(`${m[1]} has no number ${m[2]}`); if (x.at !== undefined && x.full.startsWith(NASA)) { f = x.full; at ??= x.at } else { f = path.join(pics, name + '.jpg'); fs.writeFileSync(f, await get(x.full).catch(() => get(x.small))) } src = { title: x.title, page: x.page, license: x.license, by: x.by } }
  else if (/^https?:/.test(what)) { f = path.join(pics, name + '.jpg'); fs.writeFileSync(f, await get(what)); src = { page: page || what, license: 'not checked' } }
  else { f = [path.join(film, what), what].find(p => fs.existsSync(p)); if (!f) throw Error('No picture at ' + what) }
  const r = spawnSync(py, [path.join(HERE, 'world.py'), film, f, name, ...(size ? ['--size', size] : []), ...(grade ? ['--grade', grade] : []), ...(through ? ['--through', through] : []), ...(flip ? ['--flip'] : []), ...(at !== undefined ? ['--at', at, '--secs', secs || 2, '--speed', speed || 1].map(String) : []), ...(src ? ['--source', JSON.stringify(src)] : [])], { encoding: 'utf8' }); if (r.status) throw Error(r.stderr.trim().split('\n').pop()); return r.stdout.trim();
}
