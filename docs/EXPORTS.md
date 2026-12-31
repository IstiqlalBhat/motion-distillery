# Exports and optional tools

Distillery renders a finished MP4 by itself. These are for going further, and none of them is needed to make a film.

## EffectCraft: finish a film by hand

[EffectCraft](https://github.com/storytold/effectcraft) is an open source motion graphics and compositing tool by its own team (Apache-2.0). Distillery writes a project for it. It is not bundled.

```bash
node engine/cli.mjs export films/supabase --to effectcraft --out ../supabase-edit
```

You get one trimmed layer for each shot, a marker on every contact, the sound as layers, and the readable lines as live text layers, hidden, for retitling. The lettering animation is part of the picture. You can cut, retime, mix and retitle, but to change how letters move, change the film and export again.

It needs `effectcraft-cli` 0.27 or later on your PATH or in `~/.local/opt/`. On Linux x86-64:

```bash
archive=effectcraft-0.27.0-linux-x86_64
mkdir -p ~/.local/opt && cd ~/.local/opt
curl -fLO "https://github.com/storytold/effectcraft/releases/download/v0.27.0/$archive.tar.gz"
echo "dc9374a70cc151a4a00ceea2dbfa0e90181c6fa89d74d111890794a62c0cb285  $archive.tar.gz" | sha256sum -c -
tar -xzf "$archive.tar.gz"
```

Other systems have their own builds on the [release page](https://github.com/storytold/effectcraft/releases/tag/v0.27.0). Only Linux x86-64 has been tried with Distillery.

## HyperFrames: put HTML around a film

```bash
node engine/cli.mjs export films/supabase --to hyperframes
```

This writes a self-contained [HyperFrames](https://github.com/heygen-com/hyperframes) composition (Apache-2.0, by HeyGen), for adding captions, HTML or footage around a film, or for rendering it in a HyperFrames pipeline.

## Sculta: 3D without Blender

[Sculta](https://github.com/wrong-nebula/sculta) (MIT) builds geometry from a short script and is installed with the engine. `solid` turns an SVG logo into a Sculta shape, lights it with three.js in a headless Chrome, and hands the film a transparent image sequence. For a photograph or a mascot, the agent writes the Sculta script itself while looking at the picture. See `skills/solid`.

## Blender: a layer with real light

If Blender is on your PATH, `skills/blender-layer` lets the agent render a lit object as a transparent sequence. Films work without it.
