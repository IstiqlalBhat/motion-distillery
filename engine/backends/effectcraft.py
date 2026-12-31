"""Export a finished film as an EffectCraft project: open it, retime it, retitle it, mix it.

    python3 engine/backends/effectcraft.py films/x [out]     → film.ecproj beside film.mp4 and the sound stems
Every shot is its own trimmed layer, every contact is a marker on the shot that owns it, the score is one layer per stem, and each
line of copy is a live text layer (hidden, because the picture already carries it) placed where the film sets it.
Needs effectcraft-cli 0.27+ on PATH: https://github.com/storytold/effectcraft
"""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parent; COLOURS = ['Aqua', 'Green', 'Lavender', 'Orange', 'Yellow', 'Blue']
def cli():
    c = shutil.which('effectcraft-cli') or next((str(p) for p in sorted(Path.home().glob('.local/opt/effectcraft-*/bin/effectcraft-cli'), reverse=True)), None)
    return c or sys.exit('effectcraft-cli is not installed. See skills/effectcraft-export/SKILL.md')
def run(*a, **k):
    r = subprocess.run([str(x) for x in a], capture_output=True, text=True, **k)
    if r.returncode: sys.exit(f'{Path(str(a[0])).name} failed: {(r.stderr or r.stdout).strip()[-800:]}')
    return r.stdout
def copy_lines(d, info):
    """One entry per readable line: when it is up, and where it rests"""
    with tempfile.TemporaryDirectory() as t:
        run('node', HERE.parent / 'cli.mjs', 'probe', d / 'film.js', '--out', Path(t) / 'p.json'); probe = json.loads((Path(t) / 'p.json').read_text())
    fps = info['fps']; seen = {}
    for f, items in enumerate(probe):
        s = next((x for x in reversed(info['shots']) if f / fps >= x['from'] - 1e-6), info['shots'][0])
        for p in items:
            if p['kind'] == 'text' and p['read'] and p['alpha'] > .5: seen.setdefault((s['name'], p['str']), []).append((f, p['box']))
    for (s, text), xs in seen.items():
        b = xs[len(xs) // 2][1]; yield {'text': text, 'shot': s, 'in': xs[0][0] / fps, 'out': (xs[-1][0] + 1) / fps, 'box': b}
def export(d, out):
    d, out = Path(d).resolve(), Path(out).resolve(); film = d / 'film.mp4'; film.exists() or sys.exit(f'Render {d.name} first'); out.mkdir(parents=True, exist_ok=True); ec = cli()
    info = json.loads(run('node', HERE.parent / 'cli.mjs', 'marks', d / 'film.js')); fps, dur = info['fps'], info['dur']; shutil.copy2(film, out / 'film.mp4')
    stems = sorted(d.glob('score.*.wav')) or ([d / 'score.wav'] if (d / 'score.wav').exists() else []); [shutil.copy2(s, out / s.name) for s in stems]
    steps = []; emit = lambda c, **p: steps.append({'command': c, 'params': p})
    emit('comp.new', name=info['title'], width=info['w'], height=info['h'], frameRate=fps, duration=dur); emit('file.import', paths=[str(out / 'film.mp4'), *(str(out / s.name) for s in stems)])
    for s in stems:
        emit('layer.addItem', item=s.name, time=0, **{'in': 0, 'out': dur}); emit('layer.rename', layer='#1', name='Sound  ' + (s.stem.split('.')[1] if '.' in s.stem else 'mix'))
    for i, s in enumerate(info['shots']):
        emit('markers.set', new=True, time=s['from'], duration=s['to'] - s['from'], comment=s['name'], chapter=s['name'], label=COLOURS[i % 6])
        emit('layer.addItem', item='film.mp4', index=1, time=0, **{'in': s['from'], 'out': s['to']}); emit('layer.rename', layer='#1', name=f'{i + 1:02}  {s["name"]}'); emit('layer.setSwitch', layers=['#1'], switch='audio', value=False); emit('edit.label', layers=['#1'], label=COLOURS[i % 6], target='layers')
        times = {}
        for m in info['marks']:
            if s['from'] - 1e-6 <= m['t'] < s['to']: times.setdefault(round(m['t'] * fps), []).append(m['kind'])
        for f, kinds in sorted(times.items()): emit('markers.set', layer='#1', new=True, time=f / fps, comment=' + '.join(sorted(set(kinds))))
    lines = list(copy_lines(d, info))
    for c in lines:
        b = c['box']; n = c['text'].count('\n') + 1; emit('layer.newText', name=f'Copy  {c["text"][:40]}'.replace('\n', ' '), text=c['text'], position=[(b[0] + b[2]) / 2, b[3] - (b[3] - b[1]) * (n - 1) / n], size=max(8, (b[3] - b[1]) / n * 1.25), fill='#ffffff', justify='center')
        emit('layer.timing', layers=['#1'], **{'in': c['in'], 'out': c['out']}); emit('layer.setSwitch', layers=['#1'], switch='video', value=False)
    emit('layer.select', layers=[]); emit('time.set', time=0)
    dst = out / 'film.ecproj'
    with tempfile.TemporaryDirectory() as t:
        reply = json.loads(run(ec, 'run', '--empty', '--commands', '-', '--save-as', Path(t) / 'p.ecproj', '--json', input=json.dumps(steps))); data = json.loads((Path(t) / 'p.ecproj').read_text())
        for it in data['items'].values(): # links relative to the project, so the folder can move
            if it['kind']['type'] == 'Footage':
                if it['kind'].get('missing'): sys.exit('EffectCraft could not read ' + it['kind']['path'])
                it['kind']['path'] = Path(it['kind']['path']).name
        dst.write_text(json.dumps(data, ensure_ascii=False, indent=1)); comp = data['items'][str(data['activeComp'])]['kind']; want = len(stems) + len(info['shots']) + len(lines)
        if len(comp['layers']) != want: sys.exit(f'Expected {want} layers, EffectCraft made {len(comp["layers"])}')
        run(ec, 'render-frame', '--project', dst, '--time', dur / 2, '--max-side', 640, '--out', out / 'check.png') # reopen it from the folder and draw a frame
    print(f'{dst}: {len(info["shots"])} shots, {len(info["marks"])} contact markers, {len(stems)} sound layers, {len(lines)} text layers')
if __name__ == '__main__': export(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else Path(sys.argv[1]) / 'export/effectcraft')
