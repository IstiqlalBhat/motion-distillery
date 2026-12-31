// The engine in a browser. Same kit, same shutter, same pixels as the renderer.
//   const p = await open(canvas, { root: '/', film: '/films/supabase/film.js', scale: .5 }); p.draw(3.2)
import { Kit, unpack } from '../kit/kit.js'; import { stage } from '../kit/stage.js';
const NM = 'engine/node_modules/canvaskit-wasm/bin/full/';
let ck;
const canvaskit = (root, dir) => ck ??= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = root + dir + 'canvaskit.js'; s.onerror = () => no(Error('CanvasKit did not load')); s.onload = () => CanvasKitInit({ locateFile: f => root + dir + f }).then(ok, no); document.head.append(s);
});
const bytes = async u => { const r = await fetch(u); if (!r.ok) throw Error(`${u}: ${r.status}`); return r.arrayBuffer() };
export async function open(canvas, { root = '/', film: url, scale = 1, ckdir = NM, sequences, version = '' } = {}) {
  const CK = await canvaskit(root, ckdir), film = (await import(url + (version && '?v=' + version))).default, dir = url.slice(0, url.lastIndexOf('/') + 1), k = new Kit(CK, film.w, film.h);
  await Promise.all((film.fonts || ['googlesansflex']).map(async f => /\.\w+$/.test(f) ? k.type.add(f.split('/').pop().replace(/\.\w+$/, ''), await bytes(dir + f)) : k.type.add(f, await bytes(`${root}engine/fonts/${f}.ttf`))));
  const pics = Object.entries(film.images || {}); k.seqs = {}; k.trims = {}; const packed = new Map; k.load = n => packed.get(n);
  if (!sequences && film.sequences) sequences = (await fetch(dir + 'marks.json').then(r => r.json()).catch(() => ({}))).sequences;
  for (const [n, files] of Object.entries(sequences || {})) { const q = Array.isArray(files) ? { files } : files; k.seqs[n] = q.files.length; k.trims[n] = q.trim; await Promise.all(q.files.map(async (f, i) => packed.set(n + '/' + i, await bytes(dir + f)))) }
  await Promise.all(pics.map(async ([n, f]) => { k.images[n] = unpack(CK, CK.MakeImageFromEncoded(await bytes(dir + f))) }));
  const s = stage(CK, film, k, scale); canvas.width = s.W; canvas.height = s.H;
  const c = canvas.getContext('2d', { alpha: false }), im = c.createImageData(s.W, s.H); im.data.fill(255);
  return { ...s, draw(t, blur = true) { const p = s.frame(Math.min(Math.max(0, t), film.dur - 1e-3), { blur }), d = im.data; for (let i = 0, j = 0; j < p.length; i += 4, j += 3) { d[i] = p[j]; d[i + 1] = p[j + 1]; d[i + 2] = p[j + 2] } c.putImageData(im, 0, 0) } };
}
