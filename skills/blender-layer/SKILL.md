---
name: blender-layer
description: Add a lit 3D object to a Distillery film with Blender, as a transparent image sequence. Use when the hero needs real depth, material or light that flat drawing cannot give.
---

# Blender layer

Use it for one object with a job, for as long as depth tells the story. If a flat shape reads as well, stay flat.

```python
# films/x/hero_scene.py
from blender_kit import *
reset(900, frames=36, samples=48)                 # square, transparent, camera on the front
rig = shape('M2 1A1 1 0 ...Z', depth=.62, bevel=.13, mat=glossy('#FF3B1F'))   # any SVG path, y down
studio(); rig.rotation_euler = (.25, 0, -.6); spin(rig, 360); render()
```
```bash
python3 engine/backends/blender_run.py films/x/hero_scene.py films/x/hero    # films/x/hero/0000.png .. and hero.blend
```
In the film: `sequences: { hero: 'hero' }`, then `k.seq('hero', u, x, y, w, h)` with `u` from 0 to 1. The film decides the timing, so ease `u`, not the Blender keys.

- Use the same path the film draws flat. Then a cut from flat to solid lands on one silhouette.
- `depth` and `bevel` are in scene units and the shape is 2 units across. Keep the bevel under a third of the thinnest stroke. Hard corners are rounded to fit it.
- Materials: `glossy matte chrome glass`, or `material(name, colour, rough, metal, coat, emit, transmission)`. Colours survive because the view transform is Standard.
- `ball(r, mat)`, `area(loc, size, power)`, `key(obj, path, [(frame, value)])`. The rest of `bpy` is there.
- Look at three frames first: `render(only=[0, 12, 24])`. A 700 px frame takes about 5 s on four cores. Commit the scene, not the frames.
- Needs `pip install bpy`, or a `blender` binary on PATH.
