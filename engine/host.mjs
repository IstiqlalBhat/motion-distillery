// Headless host: loads a film, draws any instant, averages sub-frames in light-linear space.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { Kit, unpack } from './kit/kit.js'; import { stage } from './kit/stage.js';
const require = createRequire(import.meta.url), HERE = path.dirname(fileURLToPath(import.meta.url));
let ck; export const canvaskit = () => ck ??= require('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: f => require.resolve('canvaskit-wasm/bin/full/' + f) });

/** A folder of numbered frames, and where they sit in the picture if their empty margins were cut */
export function reel(dir) { const files = fs.readdirSync(dir).filter(f => /\.(png|webp)$/.test(f)).sort(); let trim = null; try { trim = JSON.parse(fs.readFileSync(path.join(dir, 'trim.json'))) } catch { } return { files, trim } }
export async function open(file, { scale = 1 } = {}) {
  const CK = await canvaskit(), film = (await import(pathToFileURL(path.resolve(file)))).default, dir = path.dirname(path.resolve(file));
  const k = new Kit(CK, film.w, film.h);
  for (const f of film.fonts || ['googlesansflex']) {
    const own = path.join(dir, f), [name, p] = fs.existsSync(own) && fs.statSync(own).isFile() ? [path.basename(f).replace(/\.\w+$/, ''), own] : [f, path.join(HERE, 'fonts', f + '.ttf')];
    k.type.add(name, fs.readFileSync(p));
  }
  const pics = Object.entries(film.images || {}); k.seqs = {}; k.trims = {}; const strips = {}; k.load = n => { const i = n.lastIndexOf('/'), s = strips[n.slice(0, i)]; return s?.files[n.slice(i + 1)] && fs.readFileSync(path.join(s.dir, s.files[n.slice(i + 1)])) };
  for (const [n, d] of Object.entries(film.sequences || {})) { // folder of numbered PNG or WebP frames
    const r = reel(path.join(dir, d)); if (!r.files.length) throw Error(`No frames in ${d}`); k.seqs[n] = r.files.length; k.trims[n] = r.trim; strips[n] = { dir: path.join(dir, d), files: r.files };
  }
  for (const [n, f] of pics) {
    const im = CK.MakeImageFromEncoded(fs.readFileSync(path.join(dir, f))); if (!im) throw Error('Cannot decode ' + f); k.images[n] = unpack(CK, im);
  }
  return stage(CK, film, k, scale);
}
