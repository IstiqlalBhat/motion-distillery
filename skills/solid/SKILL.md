---
name: solid
description: Turn a client's real logo, icon, mascot or product picture into a lit 3D object for a Distillery film, with Sculta. No Blender or GPU. Use when the hero needs depth, or a real mark should turn, land or open.
---

# Solid

First get the real thing. `take` fetches a site and its GitHub repository. For anything it missed, find the picture with your own web search and save it with `node engine/cli.mjs fetch films/x <address>`. **Never draw a client's logo or mascot from memory.** If you cannot get it, use the name in plain type and say so.

## A mark that is an SVG

```bash
node engine/cli.mjs solid films/x site/pictures/logo.svg --look            # stills only, seconds
node engine/cli.mjs solid films/x site/pictures/logo.svg --frames 48       # writes art/logo/0000.webp …
```
Open `solid/logo.jpg`. The original is on the left, then four views. The command says how much of the outline is the same: under 97% something was lost.

- `--puff 1` blows it up like a balloon, for a mascot or a soft icon. Leave it out for a wordmark or a hard sign.
- `--finish clay | satin | gloss | metal | felt`, `--depth .22`, `--turn -24,24`, `--tilt 6`, `--size 800`, or `--size 1200x600` for a wide thing. Empty margins are cut from the frames by themselves, and the film still places them as if they were whole.
- `solid/logo.sculta` is the shape as text. Edit it, then run `solid solid/logo.sculta` with `--like site/pictures/logo.svg`.

## A picture that is a photograph, a PNG or a screenshot

There is no automatic way. You are the modeller. Open the picture and look at it. List its parts, their proportions against the whole, and which part sits in front. Write `solid/thing.sculta`, run `solid … --like site/pictures/thing.png --look`, compare, correct, and repeat two or three times. `node engine/cli.mjs solid spec` is the language on one page, and `solid spec patterns` shows how a good model is built.

- Two units across, Z up, front towards -Y. Name every part that will move.
- Soft bodies: `ellipsoid(…) | smooth_add(…, .08)`. Products: a side profile with `fillet2d`, then `extrude2d`, then `bevel`. Bare boxes and spheres read as toys.
- Give each part `mat("name", color=(r, g, b), roughness=)` in the picture's own colours. Colours are linear, so raise an sRGB value to the power 2.2.
- If two passes do not look like the picture, stop and use the picture itself, flat. A wrong likeness is worse than none.

## Make it act

`solid/<name>.pose.js` moves the parts. It is found by its name.
```js
const D = Math.PI / 180;
export default (t, part) => {
  part('claw_left', [-.6, .1]).rotation.z = Math.sin(t * 6) * 14 * D;   // turns about that point of the drawing
  part('eye').scale.y = t % 2 > 1.9 ? .1 : 1;
  return { turn: -20 + 40 * t, tilt: 6 };                               // degrees, for the whole
};
```

In the film: `sequences: { logo: 'art/logo' }`, then `k.seq('logo', u, x, y, w, h)` with `u` from 0 to 1. Ease `u` in the film. Draw it at the size it was made or smaller. A cut from the flat mark to the front view lands on the same outline.
