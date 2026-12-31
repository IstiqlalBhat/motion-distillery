// Export a film as a HyperFrames composition: one folder, no network, drawn from the hf-seek clock.
// HyperFrames can then preview it, put HTML or captions over it, and render it. https://github.com/heygen-com/hyperframes (Apache-2.0)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { open, reel } from '../host.mjs';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.cpSync(a, b, { recursive: true }) };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export async function hyperframes(file, out) {
  const src = path.dirname(path.resolve(file)), name = path.basename(src), { film } = await open(file, { scale: .05 }), hbz = path.dirname(fileURLToPath(import.meta.resolve('harfbuzzjs')));
  if (fs.existsSync(out) && !fs.existsSync(path.join(out, 'hyperframes.json')) && fs.readdirSync(out).length) throw Error(`${out} is not empty and is not an earlier export`);
  for (const d of ['engine', 'films', 'vendor']) fs.rmSync(path.join(out, d), { recursive: true, force: true });
  cp(path.join(ENG, 'kit'), path.join(out, 'engine/kit')); cp(path.join(ENG, 'player/player.js'), path.join(out, 'engine/player/player.js'));
  for (const f of ['canvaskit.js', 'canvaskit.wasm']) cp(require.resolve('canvaskit-wasm/bin/full/' + f), path.join(out, 'vendor/canvaskit', f));
  for (const f of ['index.mjs', 'harfbuzz.js', 'harfbuzz.wasm']) cp(path.join(hbz, f), path.join(out, 'vendor/harfbuzz', f));
  for (const f of film.fonts || ['googlesansflex']) if (/\.\w+$/.test(f)) cp(path.join(src, f), path.join(out, 'films', name, f)); else { cp(path.join(ENG, 'fonts', f + '.ttf'), path.join(out, 'engine/fonts', f + '.ttf')); }
  for (const f of fs.readdirSync(path.join(ENG, 'fonts')).filter(f => f.endsWith('-LICENSE.txt'))) cp(path.join(ENG, 'fonts', f), path.join(out, 'engine/fonts', f));
  for (const f of fs.readdirSync(src).filter(f => /\.js$/.test(f))) cp(path.join(src, f), path.join(out, 'films', name, f));
  for (const f of Object.values(film.images || {})) cp(path.join(src, f), path.join(out, 'films', name, f));
  const seq = {}; for (const [n, d] of Object.entries(film.sequences || {})) { cp(path.join(src, d), path.join(out, 'films', name, d)); const r = reel(path.join(src, d)); seq[n] = { files: r.files.map(f => d + '/' + f), trim: r.trim } }
  const wav = fs.existsSync(path.join(src, 'score.wav')); if (wav) cp(path.join(src, 'score.wav'), path.join(out, 'assets/score.wav'));
  fs.writeFileSync(path.join(out, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' } }, null, 2));
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=${film.w}, height=${film.h}"><title>${esc(film.title)}</title>
<style>html,body{margin:0;background:#000}#root{position:relative;width:${film.w}px;height:${film.h}px;overflow:hidden}#film{position:absolute;inset:0;width:100%;height:100%}</style>
<script type="importmap">{"imports":{"harfbuzzjs":"./vendor/harfbuzz/index.mjs"}}</script>
</head>
<body>
<div id="root" data-composition-id="${esc(name)}" data-start="0" data-duration="${film.dur}" data-fps="${film.fps}" data-width="${film.w}" data-height="${film.h}" data-no-timeline>
  <canvas id="film" class="clip" data-start="0" data-duration="${film.dur}" data-track-index="0" width="${film.w}" height="${film.h}"></canvas>
${wav ? `  <audio id="score" src="assets/score.wav" data-start="0" data-duration="${film.dur}" data-track-index="1" data-volume="1"></audio>\n` : ''}</div>
<script type="module">
  import { open } from './engine/player/player.js';
  const base = new URL('.', document.baseURI).href;
  const ready = open(document.getElementById('film'), { root: base, film: base + 'films/${name}/film.js', ckdir: 'vendor/canvaskit/', sequences: ${JSON.stringify(seq)} });
  (window.__hf ??= {}).buildReady = { ...(window.__hf.buildReady || {}), distillery: ready };
  let want = 0; // only the newest seek is drawn
  addEventListener('hf-seek', e => { const t = want = e.detail.time; const job = ready.then(p => { if (t === want) p.draw(t) }); e.detail.waitUntil?.(job) });
  ready.then(p => p.draw(want));
</script>
</body>
</html>
`);
  return out;
}
