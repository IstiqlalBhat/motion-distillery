---
name: motion-director
description: Direct and build an After Effects-level motion film with the Distillery engine, from a prompt, a product or a website. Use for launch films, kinetic type, explainers, logo stings and any brief that says motion.
---

# Motion director

You are the director and the animator. The output is `films/<name>/film.js` and `films/<name>/score.py`, rendered and reviewed. `engine/kit/studio.js` and this page hold the idioms. Do not open another film to copy from: a new product gets a new idea.

## 1. Find the idea before opening an editor

1. Read the source (site, README, brief). For a product with a site, run `node engine/cli.mjs take films/x example.com app.example.com` first. It saves the real mark, pictures, fonts, colours, words and screens to `films/x/site/`. Read `site.md`, open `pictures.jpg` and two or three `screens/`. **The film must look like it came from that company**: its mark as drawn, its typeface if it is a good one (`fonts: ['site/fonts/….ttf']`), its colours, its photographs, its interface redrawn from the screens. If you have to invent a picture, ask why theirs would not do. Some pictures are sprite sheets or parts of one drawing (eyes, a tail): look before using one whole. A cookie banner may cover a screen. A `github.com/…` address works too, and a site leads to its repository by itself. If the mark is not among the pictures, search the web for it and save it with `cli.mjs fetch`. Put it on the film as `mark: 'site/pictures/….svg'`: the review fails a film whose mark did not come from the client. **Never draw a stand-in for a real logo or mascot.** If an address cannot be opened, say so in the handover. List only claims it makes. Real product wording beats invented wording. Never invent customers, metrics or quotes. Example data in a demo must look like example data.
2. Write one sentence: *who is the hero object, and what does it do to everything else?* The hero is a **shape with a job**, drawn from the product: a claw that is also the O and the C; a cursor; a key; a bracket; a ball. It must be simple enough to redraw at any size and to become a letter, a container, a wipe, a full stop.
3. Write the story as verbs, one per shot. Give it a turn: pressure, stop, release. Silence before the drop is worth more than another effect.
4. Choose the song's feel, tempo and form with the **score** skill, and write it now. Its sections are your scenes, 1 to 4 bars each. When the scenes move, run `cli.mjs beat` and hand what it finds to `lock(pins, beat)`: a camera and a carrier that overlap peak early even when each is on time, and `lock` puts the peak they make together on the beat. For each scene write four things: the verb, the layout, **where the carrier is when it ends**, and **what in this picture the next one grows out of**. If the last column says "cut", the film is a slideshow. Start that join again.
5. Pick type and colour on purpose: one professional sans for everything, regular width, medium weight. One soft field, one accent at three strengths, near-black type, white surfaces. Colour beyond that comes from real objects.

If the shot list would survive with the words swapped for another product, it is a template. Start again.

## 2. One take

A film that settles on a picture, replaces it, and settles on the next is a slideshow, however good each picture is and however soft the cut. It is the first thing people see. Build one move instead.

1. **The carrier never leaves.** One simple object stays in frame and stays sharp from the first second to the last. It changes size, shape and job: caret, button, full stop, claw, message, cell, light, logo. Everything else comes and goes around it.
2. **Every scene grows out of something already on screen.** Never a new picture over an old one. Pick from the list below.
3. **The ground never resets.** One world, one light. Colour changes because something spread, or because time passed, not because the scene is new.
4. **Old leaves while new arrives.** They overlap by 4 to 10 frames, and both go the way the carrier is pushing.
5. **Speed runs through the join.** The camera and the carrier are single curves over film time. They bend, they never stop and restart. The fastest frame of a move is the middle of the join.

Joins worth using. No more than two of one kind in a film.
- *Write*: the carrier crosses the frame and leaves a line behind it, ending as its full stop. Its next pass wipes it. `written()` with `passes()`.
- *Unroll*: a field, a panel or a window opens out of the carrier and rolls back into it.
- *Become*: a word's box is the button, the message, the card in the next scene. Match place, size and text to the pixel, then let the world around it change.
- *Pull out*: the thing we were reading turns out to be on a phone, a lid, a wall. *Push in*: a dot in the picture fills the frame and is the next world's ground. Hold the target in frame for the whole push: move its position on screen in step with the log of the zoom.
- *Open*: the thing that was picked (a card, a cell, an icon) grows into the next scene, with the scene already drawn inside it.
- *Follow*: the carrier falls, rises or shoots off, and the camera goes with it to another place in the same world.
- *Turn*: day becomes night, ink becomes light, while the subject stays put.
- *Collapse*: everything on screen is drawn back into the carrier.

How to write it: `continuous: true` on the film. Sections still have names and times, but they share draw functions that take **film time**: `draw: (k, t, T) => first(k, T)`. The shutter runs through every border, so both sides must draw the same picture there; strip 5 frames each side and compare. Only a mark with `step: true` stops the shutter.
```js
const x = glide([[0, 0], [3.7, 3200, .165], [5.5, 1900, .075]]);          // one curve for the whole film. [time, value, tau]; moves overlap
const cam = t => ({ x: cx(t), y: cy(t), z: cz(t) });                        // z is the log of the zoom
view(k, cam(t), () => { ground(k, t, cam(t)); written(k, L, t, { x, y, ramp, wrote: g => passes(x, g, 3.7, 5.4) }); … });
```
**Read `skills/motion-director/example/film.js` once before writing yours.** It is a whole 14 second take in 60 lines: song, carrier, camera, a line written and wiped, contacts on the beat. Take the way it joins, never its look, words or shapes. Strip it with `node engine/cli.mjs strip skills/motion-director/example 0 14 --n 42`.

The carrier itself is `carrier()`: one curve through dot, caret, button and dot again.
```js
const dot = carrier([[0, as.dot(0, 0, 60)], [.4, as.caret(-14, -34, 120), .07], [1, as.caret(() => m.w + 16, -34, 120), 0, 1.5], [c.on(4), as.pill(2350, 0, 300, 116), .11]], { presses: [5] });
carry(k, dot(t), ACCENT, b => b.is.pill > .3 && k.text(…));                // b.is: how much it is each shape now
```
Widths come from `setup(k)` on the film: it runs once with the fonts loaded, so `m.w = k.lay(LINE, ty).w` there, and any value in `glide` or `carrier` can be a function that reads it. It may return `{ marks, shots }` that depend on what it measured.

Give the camera a shorter tau than the carrier and the carrier crosses the frame as they travel; the same tau and it stays put. A move takes about 6 tau to settle, so start the next one before that.

**Not every join is an event.** At least a third of them should be even: one constant, unhurried speed from scene to scene, with only the ends rounded. A key `[start, value, 0, seconds]` in `glide` does it, 1 to 1.6 s long, starting on a beat and landing on a beat. Move the camera and the carrier with the same start and length and the carrier stays put while the world goes by; let the carrier write its line at that same speed. Use it for a pan to the next line, a pull back, a crane down. Keep the fast, peaked moves for the lifts of the song. A film where every join is a dash is tiring, and none of them lands. An even move has no peak, so where one crosses a lift in the music, land something on that downbeat, and take out the `lock` pin that pointed at the old peak.


A cut is still allowed when the brief asks for a montage, or once, on purpose, as the loudest moment of the film.

## 3. The grammar, measured from professional films

Read `research/MUSE.md`. Every number below was measured there and lives in `engine/kit/studio.js`. Use the functions, then art-direct.

Read `research/REFERENCES.md` too: what fifteen other films share, and the one thing each does best.

**One object carries the film.** Choose the carrier before the shots, and take it from the product's own mark. It lands in the title and the line parts for it, throws the cards out, becomes the full stop, the pin, the button, and ends as the logo. If two shots in a row do not contain it or something it caused, ask why.

**Small area, always alive.** Something moves in nine frames of ten, over 5 to 17% of the frame. Movement comes from the subject and the camera's drift, not from decoration.

**Type is quiet.** A viewer should never notice the animation of a letter. `googlesansflex` at 480–560, `wdth` 100–104, tracking −.02 to −.035. No stretched widths, no black weights, no squash, bounce, ripple, tilt or overshoot on copy. Headlines are small: 80–110 px on 1920, in a field that is at least two thirds empty. One or two moments in the film go huge, and a small one follows at once.
- `lit(k, L, t, {ramp})`: a word arrives whole, in the accent, a tenth of its size low, and cools to ink letter by letter. 0.2 s between words.
- `flow(k, words, t, …)`: a centred line that makes room for the next word, or for an object (`{w, id}`), and returns its edges.
- `corners(k, [flow edges])` hold the line. A caret types. A word may become the thing it names ("friend" turns into a sent message); it never flickers between typefaces.

**The camera does the work.** In one take it is `view()` and `glide()`. For a film that is cut, `shot(k, t, dur, {from}, fn)`: every shot starts 1.1 to 2.1 times closer, soft and already moving, settles inside a second on one exponential (τ 0.21 s) with no overshoot, then drifts 1–2% a second. Vary `from` by how big the reveal is. 1.35 to 1.7 is normal; under 1.2 the shot reads as a slide.

**Geometry comes from one module.** `U` is 1/78 of the height. The dot lattice, margins, gutters, paddings and radii are multiples of it. `half()` lands a panel exactly on the middle. `portal()` opens a dot into the next world and inverts the copy as it crosses. `cells()` splits a frame into equal boxes with one gutter in both directions. `ring()` places things on an ellipse with depth, and unfolds. `thread()` links two round things with a curve that leaves along the horizontal. If two things nearly line up, make them line up. Compute positions, do not eyeball them.

**Things have height.** `lift()` is two shadows, tight and long. `token()` glows in the accent. Real product detail inside the panels: rows, avatars, times, a chart that belongs there.

**Someone is at work.** `pointer()`, `hand()`, selection frames and labelled cursors bring the eye to a change just before it happens. A press shrinks the button 9% for five frames, then it tints and returns.

**Real pictures.** A film made only of vectors looks like a template. Give it a character or an object with material and light, and two or three full-frame plates with depth of field, from **blender-layer**, or footage the client supplied. White type sits on hairline guides over them.

**No layout twice in a row.** Add a layout column to the shot list and vary it: centred line, split at the half, object inside the sentence, copy behind or beside a character, full-frame grid, ring, windows in depth, photograph with hairlines, one huge word. No more than two shots in the film share a layout, and never neighbours. A headline centred over a slab is the default to fight.

**The camera can travel.** `shot()` settles on one point. When there is something to read, let the frame move along it instead: near on the first cell, across to the next, then pull back to the whole. Move the centre with `rest()` between stops on the beat. If one shot becomes the next, match the object's position and size on both sides and drop the soft frames.

**Dark acts.** The field is a near-black with a trace of the accent, never pure black. Ramps run the other way: accent, light accent, pale, white. On the accent itself go from pale to ink without passing through grey. `lift()` disappears on dark, so separate surfaces with a 1 to 2 px lighter edge and a glow. Slow drift is almost invisible there, so let a light travel over the subject.

**Pictures without Blender.** Client footage first. The real mark, mascot or product in 3D comes from the **solid** skill. Otherwise a short numpy script (height field, one sun, long shadows, blur by depth) makes a usable overhead still life or landscape in a minute or two; see `films/supabase/art/table.py`.

**Rhythm.** A new thought every 1 to 3 s, 2 on average, on the bars of the song. Alternate dense and empty, near and far, flat and photographic. Start moves on the beat; let small things land between beats.

**One collapse.** Somewhere in the middle the busiest picture becomes one dot, and the dot becomes a full stop, a bullet, a button. The quiet after it is worth more than another effect.

**Copy.** Plain nouns and verbs from the product's own page. No *elevate, supercharge, unleash, seamless, reimagine*, no "it's not just X, it's Y", no emoji. The brief never appears on screen: nobody watching cares how the product was built or what the client asked for. No small capitals above a headline, no `01 //`, no "live" or "verified" badge unless that state changes in front of us.

**Heavy pictures.** Bake photographs, clouds and painted plates once at the size they are shown. A 1080p frame full of large photos takes 2 to 20 seconds to draw, a baked one under 1.

**Banned.** Display faces with extreme widths. Bouncing letters. Fade-and-slide-up on a whole line. Purple gradients. Three feature cards. Shake, shock rings and bursts. The same camera reveal at the same strength twice in a row. A shot with nothing moving for 0.4 s. Particles without a cause. Copying the reference's scenes: take its rules, bring your own subject, story, palette and objects.

## 4. Write film.js

Cost: a flat 30 s film renders in 15 to 40 minutes on four cores. Judge with `strip`, then run `node engine/cli.mjs check films/x --draft`: copy, sizes, reading times, the mark, contacts and rhythm in under a minute. Build when both are right. A later build only draws the frames that changed. Full-frame `k.sksl` shaders and stacked large blurs are the expensive part; batch repeated shapes with `k.rects` or one path.

```js
import { E, kf, spring, ring, decay, squash, span, clamp, lerp, hop, rnd, srnd, wave, TAU, clock } from '../../engine/kit/math.js';
import { U, shot, field, dots, lit, flow, corners, ring, token, pointer, hand, cells, half, portal, glide, view, ground, written, passes, cue, carrier, carry, as } from '../../engine/kit/studio.js';
import music from './music.js'; const c = cue(music);     // written by score.py. c.at('show', 2), c.bar(5), c.on(t, tau)
function open(k, t, T) { field(k, '#F1F0F3', '#D3DCEC'); shot(k, t, 2, { from: 1.4 }, () => { ... }) }  // t: seconds since the shot began, T: film time
export default { title, mark: 'site/pictures/logo.svg', w: 1920, h: 1080, fps: 60, dur: music.dur, bpm: music.bpm, continuous: true, fonts: ['googlesansflex'], images: { shot: 'assets/shot.png' },
  shots: [{ name, from, to, draw }], marks: [{ t, kind }] };
```
A shot is a pure function of `t`. No `Math.random`, no `Date`, nothing carried from the last frame: use `rnd(i, j)`. Caching a pure result (a layout, a grid of cells) is fine and often necessary.

Tempos where every beat is a whole frame at 60 fps: 3600 / n, so 100, 112.5, 120, 128.57, 138.46, 150, 163.6, 180.

`marks` are the contacts in the picture, with film time. The reviewer checks them. Each is played into the music with the film's own `touch` (see "The things play along" in `skills/score`), so mark what lands, is pressed, caught or opened, on a sixteenth, five to eight in ten seconds. `weight` 1 to 3 says how large, `mute: true` keeps one silent. Kinds: travel whoosh rise dive fall open slide drop land click grab snap key keys tick pop word. Add `soft: true` to one that has no hard start. `mute: true` marks a one-frame change that makes no sound. **Mark every one-frame change**, landings and pose switches included. An unmarked step is averaged across the shutter and shows as a double image.

**Kit** (`k`, 1920×1080 units, y down)
- `k.at({x,y,r,s,sx,sy,kx,o,px,py}, fn)` local transform, degrees, pivot. `k.tilt({x,y,rx,ry,rz,z,s,persp,px,py}, fn)` real 3D plane. Inside, draw in local units.
- `k.bg(c)` `k.rect(x,y,w,h,r,style)` `k.box(w,h,r,style)` centred `k.disc(x,y,r,style)` `k.line(...)` `k.draw(svg | {poly,open} | {rect} | {circle}, style)` `k.rects([[x,y,w,h]..],style)` thousands at once. `k.trim(shape,a,b,style)` draws part of a path. `k.shadow(x,y,w,h,r,{fill,o,blur,y})`
- style: `'#hex'`, a shader, or `{fill|stroke, w, cap, dash, blur, blend, o}`. `k.mix(a,b,u)`, `k.linear(x0,y0,x1,y1,[c..])`, `k.radial(x,y,r,[c..])`, `k.sksl(name, source, uniforms)` for a pixel shader (lit spheres, liquid, grain).
- `k.clip(shape, fn)`; `k.group({o,blur,blurX,blurY,blend}, fn)` for one object's opacity or soft blur. `k.image(name,x,y,w,h)`; a product photo on a plain backdrop is cut out, shadow kept, with `cli.mjs lift films/x site/pictures/a.jpg` (look at the sheet it writes; on dark ground, or with a bitten edge, give a rough `--outline`); `k.seq(name, u, x,y,w,h)` plays an image sequence (see blender-layer).
- Type: `L = k.lay('word', {font,size,wght,wdth,track,align:'c'|'l'|'r',lh,axisOf:(i,ch,n)=>({wdth})})`, `L.w`, `L.g[i].cx`. `k.fit('word', width, {maxH,...})` sizes to a painted width. `k.text(L, {x,y,fill,id,read}, g => ({x,y,r,s,sx,sy,kx,o,fill,hide}))`. y is the baseline. The callback may also return `ax:{wght}` to change one glyph's outline without moving its neighbours; use `axisOf` when spacing must follow.
- `k.textIn('word', x,y,w,h, {font,wght,fill,read}, g => ...)` fills a box exactly, solving the width axis first. This is how letters become blocks, bars and rooms. `g.X` is the glyph's centre in your own space; plain `g.cx` is in layout space, before any scale around it.
- `k.inkBounds(L)` is what is painted, use it to centre optically. `k.inside(L,x,y)` tells if a point is in the letters, for building a word out of things.
- A picture, engraving or cut-out never ends on a hard straight edge inside the frame: let it bleed off, fade its edge with `lift`, or put it in a shape that belongs to the film. Loose pieces of it travel round words, never across a line people are reading: the review reports both that and a frame left nearly empty between scenes.
- Mark copy the audience must read with `read: true`; `'stream'` when it appears word by word, `'glance'` when recognising it is enough. Leave decoration unmarked.

**Fonts on disk** (a client's own fonts from `take` are licensed to the client: name them in the handover, so someone checks before the film is published)

| name | axes | use |
|---|---|---|
| `googlesansflex` | wght 1–1000, wdth 25–151, opsz 1–144, ROND, slnt | the default, for headlines and interface. Stay near wdth 100 |
| `inter` | wght 100–900, opsz 14–32 | dense interface, tables |
| `geist` | wght 100–900 | technical products, code |
| `instrumentserif`, `instrumentserif-italic` | none | one word of contrast |
| `funnel`, `bricolage`, `instrument` | see the file | a brand that already looks like that |
| `geistmono` | wght 100–900 | real terminal text only |

`anybody`, `robotoflex`, `unbounded` and `fraunces` are still there for a brand that is loud by nature. The reviewer flags them.

`opsz` follows the size unless you set it in `axes:{}`. Values outside a range are clamped silently. A .ttf in the film folder works too: list its filename.

**Time** `span(t,a,b)` 0→1. `kf(t,[[t0,v0],[t1,v1,ease]])` scalars or arrays. `spring(t,Hz,damping)` 0→1 with overshoot (3.2, .42 snappy; 2.4, .7 heavy). `ring(t,Hz,decay)` impulse. `decay(t,k)`. `squash(s)` → `{sx,sy}`. `hop(u,a,b,h)` arc. `E.whip(m,p)` fast middle, `E.in(4)` leaves, `E.expo` arrives, `E.back(s)`.
**Studio** read `engine/kit/studio.js` once, it is short. `fall(t, tau)` 1→0 and `rest` 0→1 are the curves for everything. `engine/kit/moves.js` holds louder letter physics (rise, ripple, suck, drop, roll): for a logo or a hero object, not for copy.

## 5. Look, constantly

```bash
node engine/cli.mjs strip films/x 3.0 3.6 --n 24 --out /tmp/a.jpg     # seconds
node engine/cli.mjs strip films/x --shot auth 2 4 --beats --out ..    # beats 2 to 4 of a shot; without numbers, all of it
node engine/cli.mjs strip films/x 3 3.1 --crop 600,300,480,270 ..     # full-size detail, for edges and seams
```
Then `node engine/cli.mjs beat films/x`: does the picture move on the music? It takes seconds.

Open the image. Strip every shot at 24+ frames, then every join, a frame every 60 ms from half a second before to half a second after. Point at the thing that carries it. If you cannot, there is no transition there. Describe what a stranger sees. Look for: empty frames, letters cut off, a hero that does not read, two things fighting, a landing that overshoots into other copy, a pop with no travel. Fix before scoring sound.

## 6. Sound, render, review

The song exists already, and every move is placed with `cue(music)`. If the film has a `keys.json`, each of its keyframes goes on its `heard` time (see `skills/score`). Now mark the contacts. Then:

```bash
node engine/cli.mjs score films/x      # marks.json, then the song again with its Foley
node engine/cli.mjs build films/x      # score, render, review: film.mp4, review/report.md, cuts.jpg, beats.jpg
```
Follow **motion-review**. Do at least two rounds of notes. Finish when no P1 is open, and you would post it under your own name.

## 7. Other tools

A lit 3D object on the hero: **blender-layer**. HTML, captions or a HyperFrames pipeline around the film: **hyperframes-export**. Hand it to an editor with layers and markers: **effectcraft-export**.
