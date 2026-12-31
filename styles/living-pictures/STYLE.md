# Living pictures

A very short film with one idea, told in a few living pictures that were clearly photographed by someone with taste. One thing stays while everything else is replaced. The music belongs to the subject. It says less than it could.

Learned by watching four films shot by shot. **What is learnt is why they are good, not what they look like.** Someone who knows those four films must be able to watch yours without thinking of them.

**Where this differs from the motion-director skill, this wins.** The pictures replace each other with cuts, and there is no carrier object. Set `form: 'match'` in film.js, so the checks judge it this way.

## What is theirs, and stays theirs

A film made earlier in this style took their form and changed only the subject. It looked like a cheap copy, because it was one. So none of this, not even one of them "as a nod":

- one shallow arch across the middle of every frame, or a planet's edge, a dune or a sea horizon as that arch
- a light or a small figure that crosses the frame along the line from picture to picture
- cuts that get faster and faster into a dead stop, with a name standing in the silence over the first picture
- a warm serif bent along the line, or one phrase that grows a step at every cut
- three soft piano or mallet notes going round over one held chord that only swells
- their subjects: a leaf's veins, a brain scan, a metronome, a pen tip, a dial, a fingerprint, an aurora, an eclipse
- Anthropic's or Claude's logo, name or sign-off, or an end as if the film were theirs, unless the brief is from them and says so

## What makes them good, and is yours to use

1. **One idea**, small enough for a sentence, that only this subject has. It is a thought and not a list of facts, and it changes how you see the subject.
2. **One thing stays.** The eye has something to hold, so a completely new picture is a surprise and not a jump.
3. **Real matter, very near or very far.** Wear, dust, grain, light from one side. Nothing drawn, nothing glossy.
4. **Restraint.** A picture is held as long as it gives something. Few words or none. No effect.
5. **Sound and picture are one decision**, from the first note.
6. **It ends on its idea**, and you want to see it again.

## 1. The idea

Write ten sentences about the subject that would surprise someone who thinks they know it. Cross out every one that is a fact from an encyclopedia, and every one that would fit another subject. Keep the one that gives you a feeling. The film shows that sentence and nothing else. A list ("the ship, the machine, the map, the city") is not an idea, however fine the pictures.

It has to turn once: something the viewer believed at the start is different at the end. Know which picture does that, and give it the most time.

Write it in film.js as `thread: '…'`, and in PLAN.md with the turn. Then the test: cover the words, and ask what someone would say this film is about.

## 2. What stays

Choose it from the idea, because it means something here, and write it in `line.json` before any picture is made. Every picture is made on it.

```json
{ "line": [0.28, 0.6, 0.34], "why": "The hammock's own curve: rest is what the film is about", "hold": "Everything hangs from it" }
{ "line": null, "hold": "One round thing, a third of the frame high, exactly in the centre", "why": "Bread, a coin, the sun: what a day's work comes to" }
```

- `line`: how high it is at the left edge, in the middle and at the right edge, 0 at the top. It may hang, climb, fall, be level and very low or very high. The engine lays the photographs on it. Real water and ground are level, so a line that hangs or climbs is a thing (a rope, a branch, a sleeve, a road), never a bent sea. `hold` adds what the numbers do not say.
- `"line": null` with `hold`: something else stays. A point, a circle, an upright, a gap in the middle, the same height of the eye, one direction of light, one colour, one gesture. Say exactly where in the frame, for the photographer. This is as good as a line, and often fresher.
- Try three, and draw each as five tiny frames in words. Take the one a viewer would remember.
- It never moves by more than a hair. No zooms, fades, wipes or parallax between pictures. The cut does the work.

## 3. The pictures

- **Five to eight for 12 to 20 seconds.** Fewer, longer and better: each one is a photograph you would hang on a wall, and stays 1.2 to 4 seconds, so there is time for something to happen in it. More only when the idea itself is about number or speed.
- **The whole picture is alive**, and it does what that thing does: water runs over all of it, a flame leans, a weight swings, dusk falls. One small thing sliding through a frozen photograph is dead. Pushing a photograph about is not life, and the check measures the difference.
- They belong to this idea. Write the list as "picture: what it says that the one before did not". If two say the same, one goes.
- Neighbours differ in scale, material and light, and what stays makes them one. Not every film needs all the colours: a film may be nearly without colour until the picture that matters.
- Prefer what people have touched, made and worn, and the view nobody has seen, to the view everybody knows. Never the picture that comes to mind first: it comes to everyone's.

Where they come from, best first:

1. **Photographs made for this film, brought to life.** `node engine/cli.mjs photo films/x` reads `photos.json`, has each one taken on the person's ChatGPT plan, lays it on what the film holds and makes it move. **All of the film should be these when somebody is signed in to ChatGPT.** They are what makes it look filmed. Write it like a director of photography, not like a list of objects:

```json
{ "look": "One sentence that every picture shares: film stock, lens character, how the light falls, how deep the shadows are. Not the background and not one colour: neighbours have to be different worlds",
  "photos": [
    { "name": "bow", "cut": 2, "move": "cross",
      "picture": "Extreme macro, 100 mm. One gut string of an old cello runs along the line, worn grey where the bow meets it, rosin dust lying on it, black hall behind",
      "then": "a low warm light now rakes across the string from the right, every scratch and grain of dust is lit" },
    { "name": "pier", "cut": 4, "move": "still", "flow": { "what": "the water", "to": [0.03, 0], "churn": 0.6, "glint": 0.8 },
      "picture": "…" } ] }
```
   - `picture`: the lens and distance, the one thing that carries what the film holds, its material and its wear, the light, what lies behind. The engine adds the exact composition and asks for a real photograph. People's faces, writing and logos stay out.
   - `then`: the same photograph, and only what is different. It is taken from the first one, so everything else stays in place. A second light is the surest. `move` says how the film goes between them:
     `pass` that light goes across from left to right with the film's progress · `cross` it runs the whole line once · `sweep` dusk to night: the sky goes over evenly, the lamps come on piece by piece from the left · `turn` the whole picture goes over into it · `act` soft things change shape by small steps (a flame, steam, a drop): up to three `then` · `still` only `flow` and `air`.
   - `"move": "carry"`: **one thing is cut out of the photograph and really moves**, over the place it leaves empty. `"carry": { "what": "the small boat", "along": true }` rides along the line; `"to": [.2, 0]` slides it by shares of the frame; `"turn": [-20, 25], "about": [.5, .1]` swings it in degrees about a point of the frame, with `"settle": true` for a needle that finds its rest. Positive degrees go clockwise, so a thing that hangs swings to the left with them. The thing must be whole, sharp, clear of others, and seen square-on if it turns. This is the strongest movement there is: use it in one or two pictures.
   - `flow`: what runs (`"the water"`, `"the smoke"`, or `above`, `below`, `all`), how far in a second as shares of the width, `churn` 0 to 1 for its own turbulence, `glint` 0 to 1 for light breaking on it. `air` 0 to 1: dust or marine snow, lit by the picture.
   - The idea has to be **in** the photographs. What changes from one to the next is named in each `picture`, and `look` stays.
   - Take three first (`photo films/x bow pier hall`), look at `art/photos/photos.jpg` as large as you can, and settle `look` before the rest. A photograph is kept until its words change; `--look` shows moves quickly. Take again whatever is only good: a wrong material, a cluttered top, a cliché, a line that is not where line.json puts it. About 40 photographs is the budget for a film, edits included.
   - If nobody is signed in to ChatGPT the command says so. Then go on with 2 and 3.
2. **Real footage.** `node engine/cli.mjs find films/x "solar flare" "earth in 4K" --moving` looks through NASA's films and shows the moments that sit on the film's line. Superb for the Earth, the Sun, the Moon, storms and launches. Weak for the rest. Never use a moment with people's faces, writing, a logo or a split screen in it.
3. **Drawn by code**, only for what no camera could see (a signal, a scan), or when no photograph can be made. At most one picture in five when photographs can be made. `node engine/cli.mjs scene films/x` lists the scenes that ship; they are bent onto the film's line. Your own go in `films/x/scenes/name.glsl` (read `engine/scenes/_prelude.glsl` and two scenes first). **Draw materials and light, not things.** A whole thing with an outline (a ship, a building, an animal) looks like a toy, and one of those makes the whole film look cheap. If it can be told from a photograph at a glance, it does not go in. `--lens macro`, `long`, `wide` or `scope` puts it through a lens. Do not draw blur, grain or a vignette yourself.

## 4. The words

**Start from none.** The pictures tell it. Then ask what the film still needs, and add only that: often just the name, sometimes one sentence of plain words that the pictures alone could not say.

- A sentence is set once and stays long enough to be read twice. It is not chopped over the pictures like a caption.
- **Choose the typeface for this film**, from the subject and not from habit: a grotesque, a slab, a mono, a sharp serif. One face, one size, one weight in the whole film. Straight, still, small and sure of itself: a word 3 to 6 percent of the frame high in the right place is stronger than a large one in the middle.
- Its place comes from what stays: resting against it, or in the calm side, always the same place. `k.text(k.lay('…', { font, size, wght, align: 'l' }), { x, y, fill: W[name].ink, id, read: true })`. `ink` is the colour that reads there.
- A real mark replaces the name when the brief is from that company. Nothing else is written, except a source in small type when a number is shown.

## 5. The time and the music

- **The music is written for this film's idea and nobody else's.** The composer decides alone what kind it is and who plays it (`skills/score`): this sheet does not hint at any. It has one idea that somebody could hum or tap afterwards, and it is as rich and finished as a record, not a tone and three notes.
- Players come in and leave where the pictures change. **It grows by who joins, not by getting louder.** No orchestra, no trailer swell, no whoosh, wind, sea or riser, no leap from quiet to loud.
- Every picture begins on something the music does, on a beat: a new player, a chord, the first note of a phrase. The picture with the turn gets the largest of them.
- **The lengths of the pictures are a phrase, not a slope.** For example 6, 3, 3, 8, 4 beats: a long look, two quick ones, the turn, a rest. Choose them with the music, whole beats, not shorter than .6 s, and never flashing.
- The end is the idea's own. It may simply go on until the tune is over, stop in the middle of a gesture, or come to rest. Silence only where the idea has one.

**Generated music** is what a film in this style has, whenever Codex is signed in with ChatGPT. Order it in `sound.json` as `skills/score` says, with `"touch": "none"`, because nothing in these pictures is pressed or lands, and with the pictures as its form: `["hands", 1.5, 1, "who plays"], ["thread", 0.75, 1, "who joins"] …`, where the bars are the picture's beats divided by four, and the last one is `"end"`. Then `score.py` lays it as it was composed, and the cuts settle on what it really strikes:

```python
import sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[1] / 'engine/audio'))
from swell import *
song = Scored(HERE, worlds=[6, 3, 3, 8], name=0, mark=8)     # beats of each picture, then of the last one
song.play(); song.map(); song.finish()
```

`name` above 0 makes a real stop of that many beats before the last picture. Use it only when the idea stops there. An effect only for a clean contact that is seen, small, round and close, ordered with `"seen"` and laid with `song.touch(i, name)`. Most films need none.

Nobody signed in: `Swell(HERE, key='E', bpm=100, worlds=[…], name=0, mark=8, notes="5 2' 1'", voice='…')` plays a plain stand-in with your own notes (`piano_soft`, `vibes`, `kalimba` or `marimba`). Say in the handover that the film deserves real music.

## 6. The film

```js
import { world, grain, plates, reels, at, use } from '../../engine/kit/horizon.js';
import W, { line } from './art/worlds/worlds.js'; import music from './music.js'; use(line);
const S = ['hands', 'thread', 'loom', 'field'], stop = music.sections[1].from; // then the last picture, 'end'
const run = (k, T) => { const { i, t } = at(music.cuts, T); world(k, S[i], t); grain(k, T, .35) };
const last = (k, T) => { world(k, 'end', T - stop, { push: 0 }); k.text(k.lay('Name', { font: 'instrument', size: k.h * .05, wght: 500, align: 'l' }), { x: k.w * .08, y: k.h * .8, fill: W.end.ink, id: 'name', read: true }); grain(k, T, .35) };
export default { title: 'x', form: 'match', thread: 'the idea, in one sentence', mark: false, w: 1920, h: 1080, fps: 60, samples: 1, dur: music.dur, bpm: music.bpm, fonts: ['instrument'], images: plates(W), sequences: reels(W),
  shots: [...S.map((p, i) => ({ name: p, from: music.cuts[i], to: music.cuts[i + 1] ?? stop, draw: (k, t, T) => run(k, T) })), { name: 'end', from: stop, to: music.dur, draw: (k, t, T) => last(k, T) }],
  marks: [...music.cuts.slice(1), stop].map(t => ({ t, kind: 'snap' })) };
```

## Order of work

1. The idea and its turn. Then what stays. Then the list of pictures. Write them in PLAN.md with `line.json`, and throw the first version away if it would fit another subject, or if any line of "What is theirs" is in it.
2. The music, then `score.py`, then `node engine/cli.mjs music films/x`. It writes how long every picture stays.
3. Every picture, looked at small first (`--look`), then for its place in the song: `node engine/cli.mjs photo films/x` for all in `photos.json`, each with its `cut`. `scene` and `world` take `--cut 2` as well, and `--cut last` is the one at the end. A change to the song means making them again. Photographs themselves are kept, only their movement is made again. A change to `line.json` means new photographs.
4. `film.js`. Then `node engine/cli.mjs strip films/x 0 <end> --n 48 --cols 8 --sharp`, and look. Which picture is only good? Take it again, or cut it and give its time to a better one.
5. `node engine/cli.mjs check films/x --draft`, then `build`. Look at every `review/watch-*.jpg`: each row is one picture in motion.

## What a good one passes

- Someone who loves the four films would not call it a copy of them.
- Someone who knows nothing can say what it is about, and it is not a list.
- Stop on any frame. It is a photograph worth keeping, and nobody asks whether a computer drew it.
- Watch only one picture. All of it is alive.
- Hum the music an hour later.
- It ends, and you want to see it again.

## What this engine cannot do of it

People and animals acting, filmed. A photograph can hold a hand, a feather or an eye very near, lit or breathing, but nobody walks and nothing speaks. Do not try: show what they make or leave behind.
