---
name: effectcraft-export
description: Export a finished Distillery film as an editable EffectCraft project with shots, contact markers, sound layers and live text. Use when a person will finish the film by hand.
---

# EffectCraft export

```bash
node engine/cli.mjs export films/x --to effectcraft --out ../x-edit     # film.ecproj, film.mp4, sound
```
- One trimmed layer for each shot, named and coloured, over the same rendered film. Slip or reorder them.
- Every contact is a marker on its shot, named by kind (`thud`, `snap`), so new sound or effects can land on it.
- One sound layer for each stem if `score.py` mastered with `stems=True`, otherwise the mix.
- Each readable line is a live text layer in place and in time. They start hidden because the picture already carries the lettering. They are for retitling over a clean plate, not a second copy to switch on.

The letter animation itself is in the pixels. To change how letters move, change `film.js` and export again.

Keep the files together: links are relative. The exporter reopens the project from the folder and draws `check.png`, so look at it.

Needs `effectcraft-cli` 0.27 or later on PATH or in `~/.local/opt/`. For Linux x86-64 the download and its checksum are in `docs/EXPORTS.md`. https://github.com/storytold/effectcraft
