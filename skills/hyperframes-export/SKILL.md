---
name: hyperframes-export
description: Export a Distillery film as a HyperFrames composition, to add HTML, captions or footage around it or to render it in a HyperFrames pipeline.
---

# HyperFrames export

```bash
node engine/cli.mjs export films/x --to hyperframes --out ../x-hf
cd ../x-hf && npx hyperframes lint && npx hyperframes preview
npx hyperframes render --fps 60 --quality delivery -o film.mp4
```
The folder holds the film, the kit, the fonts and the score, and loads nothing from the network. The canvas draws from the `hf-seek` clock with the same shutter as the engine, so the frames match the MP4.

- Put HTML, captions or video above `#film` as `class="clip"` elements with `data-start`, `data-duration` and a higher `data-track-index`.
- Shot times and contacts are in `marks.json` in the film folder. Land overlays on them.
- Change the film here and export again. The export replaces its own `engine`, `films` and `vendor` folders **and `index.html`**, so keep overlays in `compositions/`.
- The engine's own render is faster. Use this when something else has to sit in the frame.

HyperFrames is by HeyGen, Apache-2.0: https://github.com/heygen-com/hyperframes
