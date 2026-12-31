---
name: score
description: Write the music for a Distillery film before it is animated, so the picture is cut to a real song, then add a few sounds in key. Use for music, sound design and beat sync, and around a supplied track.
---

# Score

**The song comes first.** Write it before `film.js`. The film is then placed on its bars. A score laid under finished animation always sounds like wallpaper with beeps on it, and nothing lands.

## Think as the composer

Do this before anything else about sound, and before the scene list is final. Sound decided after the picture is decoration. Sit where the person sits who chooses the music for the finest product films, look at the story, and answer eight questions. Write the answers into `composer` in `sound.json`, with `kind`, the kind of music (or at the top of `score.py` for the built-in band).

0. **What does this film show?** Read `PLAN.md` and look at the pictures: the things in it, the place, the light, the speed, who it is for. Write it in `sees`, in plain words. Everything below follows from it. Then change the film's subject in your head: if your music would still do, it is not this film's music.
1. **What must the audience feel, and what changes in them between the first second and the last?** One feeling, not "premium" or "energetic".
2. **What kind of music is it? You decide, alone.** Nobody has chosen it for you, and nothing in this engine is a hint: no kind, tempo or instrument is the usual one here. Think of three that are truly far apart, in tempo, in groove and in what they are played on, and hear each against the first scene and the largest moment. The first that comes to mind is what every other product film has: keep it only if it beats the other two. Write the choice in `kind`, what made it right in `why`, and all three in `weighed`, which is for you and is not sent to the players.
3. **What is the one musical idea?** Small enough to say in a sentence and know again after one hearing: an interval, a turning figure, a rhythm, one note that will not resolve. It comes from the *subject*. If it would suit any other film, find another.
4. **Which few sounds carry it, and why them?** Three to six, each with a reason, and one of them with so much character that it belongs to this film. **Never an orchestra, a choir, or a film or trailer score**: they make a product film sound like a cheap copy of something larger, and the engine refuses them. The one exception: the person asked for it in their own words. Then quote them in `music.asked`.
5. **How does it begin, and who comes in and goes out in each scene?** It begins at its own level, with its most characteristic sound in the first bar, and is at full life by the fifth second. Never nearly silent: that makes the next part a fright. It stays at one level and changes by *who plays*: somebody enters on a change of scene, somebody leaves while the others carry on. One thing each time.
6. **Where does it stop?** Once, where the film turns: the band stops dead and its last notes ring on. Then cut the picture to it. One stop in a film, two at the most; everywhere else use energy 0.
   **Every large moment is led into.** The players before it stay audible and grow towards it over a bar or two. A part that falls silent and is followed by everyone makes people jump. The engine smooths a leap with the level alone, and the review fails one that is left.
7. **What does the ear get for what the eye sees?** Write one line for each part of the form in `PLAN.md`: `what we see → what we hear → why both`. The two must feel like one thing: the same mood, size, speed and warmth. If a line would work as well with another scene's music, it is not finished. If music and picture disagree, change the weaker one, before anything is made.

```json
{ "composer": {
    "sees": "<the things, the place, the light, the speed>",
    "why": "<the feeling, and how it changes>",
    "weighed": ["<one kind>", "<another, far from it>", "<a third>", "<why the chosen one won>"],
    "kind": "<the kind of music, in a few exact words>",
    "idea": "<the one idea, and how the film finishes it>",
    "players": ["<a player, how it is played, its part>", "<…>"],
    "begins": "<who, how>",
    "grows": ["<scene: who comes in or goes out>", "<…>"],
    "stops": "<where, and what rings on>",
    "never": "<what would be wrong here>",
    "room": "<how close, how large, how it is mixed>" },
  "touch": { "tone": <Hz>, "bend": <…>, "ring": <seconds>, "tick": <…>, "dull": <Hz>, "partials": [[<ratio>, <level>]] },
  "music": { "bpm": <n>, "key": "<key>", "form": [["<scene>", <bars>, <energy 0 to 3>, "<optional: what happens here>"], ["<the turn>", <bars>, "stop"], ["<name>", <bars>, "end"]] } }
```
**Keep each line to one short sentence**, about 1,600 characters in all. The sound tool takes 4,000 with the engine's own words, the times and the notes on a take, and the engine sends back an order that is longer. Never name a composer, film or piece, and never ask for something that sounds like one: ask for the qualities. `prompt` in `music` is optional, for anything the plan does not say.

**Bars may be fractions** (`0.75`), and two energies are not numbers. `"stop"`: the band stops dead and its last notes ring on softly; the engine makes sure of both. Never pure silence for longer than half a beat: whatever comes after it makes people jump. `"end"`: the last chord. After a stop comes an arrival, not a drop.

### What the finest have in common, whatever they are

Measured in sixteen of the best product films, of many kinds. It is craft, and says nothing about which music to choose. **Never take the sound of a film you have studied**: a tune or a colour people recognise from somewhere makes the film a cheap copy.

- **Music carries it.** A film with only small sounds and no music feels unfinished.
- **No copied bars.** Each scene has its own version of the idea: thinner where someone types, wider where light comes.
- **No emptiness between the hits.** Something always breathes under them.
- **Width** above, and the low end in the middle.
- **Half a beat of nothing** right before the one or two largest arrivals, with the room still ringing.
- **One sound with a lot of character** rather than many polite ones, 4 to 7 dB between quiet and loud, a short ending.

## The things play along

The music and the sounds of the things on the screen are **one piece**. `"touch"` in `sound.json` says what this film's things sound like, and `song.foley()` plays every mark of the picture with it: on its exact frame, on a note the music is playing right then, while the music steps back for a tenth of a second. Things that follow each other climb. Typing falls into the groove.

`tone` where it lands in Hz (small things high, heavy ones low) · `bend` how far it slides up into its note, −.6 to .6 · `ring` seconds until it is 12 dB down, .012 to .12 · `tick` how hard the contact is · `dull` where its top ends · `partials` what gives it a material: 2.6 and 4.2 wood, 2.3 and 4.2 glass, 2.0 felt. Make it from the subject. `drop felt wood glass shell rubber` are starting points, `"none"` is for a film where nothing touches.

- **Somebody always sounds under them.** Only the tune makes room; the players who hold and carry go on, from the first instant, through every rest and every stop. A bar in which everybody waits for the picture is a hole, and what follows it makes people jump.
- **Compose for them.** The tune rests where the picture plays: a row of things landing *is* the tune for that bar. Say so in the words of that part of the form: "the idea rests here, the pulse alone". Let one of the players be made of the film's own material, so that music and things are the same stuff.
- **Few.** Five to eight in ten seconds, the ones that carry the story. A mark takes `weight` 1 to 3 (few are 3), `note` (a degree of the key, `"5"`, or `"1'"` an octave up, for a melody you choose; give `music.key`), and `mute: true`: in `film.js`, or by time in `sound.json`, `"marks": [{ "t": 8.4, "note": "5" }, { "t": 13.8, "mute": true }]`. A camera move, a fade or a slide has none.
- **Rows.** When several things appear one after another, icons, cards, letters, mark every one, on eighths. With `note` they are a line of the tune, and the tune itself rests for that bar.
- **Its own material.** `"of": "glass"` gives one thing another body than the film's own: a clock, a letter and a bouncing creature do not sound alike.
- They only sound right in time: marks fall on eighths and sixteenths of the music.

## Order the sound

The music is generated, whenever Codex is signed in with ChatGPT: a real production in any kind of music. Only if nobody can generate, read `skills/score/by-hand.md`, and not otherwise: its examples are somebody else's films.

Write `films/x/sound.json`, then `node engine/cli.mjs compose films/x`. Each piece is asked for on its own, measured for tempo, start and lifts, listened to if there is an API key, judged against the music of the finest product films, sent back with what was wrong, and the best of up to four takes is kept and trimmed so beat one is the first sample.

Beside `composer`, `touch` and `music`, it may hold `sounds`:
```json
"sounds": [ { "name": "<name>", "for": ["<kind of mark>"], "seconds": 1, "seen": "<what on the screen, and when>", "player": "<which of the players>", "prompt": "<what happens, and how it should feel>" } ]
```
- **Music.** The `composer` part leads (above). Instrumental only. The players improvise from words: say who plays, who holds, and what it is like. Single notes with their seconds are not followed, and they leave gaps. The form is `[name, bars, energy, words]`: give its parts the lengths of the scenes. Energy 0 means the pulse and the low end are out while the others carry on, 1 a light pulse, 2 everyone, 3 one more layer.
- **Sounds.** An effect is a moment in the score, played by one of its players, not a recording laid on top. The engine asks for it that way first: say in `prompt` what happens in the picture and how it should feel ("the lid closes, gently and for good"), and in `player` who plays it (one of the `players`, and how). The weight comes from the marks in `for`: a landing is low and round, a press short and close, a word barely a breath. The object itself is tried last, or first with `"real": true` when the audience must recognise it. `touch` already plays what lands and is pressed. Order one or two here only for something that must be recognised: a shutter, a coin.
- **Nothing lies under or over the piece.** The engine adds nothing that is not seen: no bed, no struck chord, no wind, no room. Apart from the touches, a sound is played only if it is ordered here with `"seen"`: what on the screen makes it, and when ("the latch closing at 4 s"). Without `seen` it is left out. **No whoosh, wind, riser, reversed cymbal or swept noise, ever**, not in an effect, not in the music, not even when the picture shows air: what moves is played by the score. A camera is silent. Silence is better than filler.
- **Places.** A workshop, a street, a machine room, never one made of air or surf, which is heard as a whoosh: `{ "name": "workshop", "during": ["deep", "crossing"], "seconds": 12, "seen": "the bench in the first picture", "prompt": "…" }`. `seen` says where it is on the screen. `during` names sections, or gives `[from, to]` in seconds. It lies under the music like one more low section, and crosses into the next. Order one when the picture *is* somewhere.
- Do not order what the music already does. The engine adds the key and the music's own description to each order, refuses takes that are sharp or rough, rounds the ones it keeps, and has them judged on the music and not alone. If a take scores under 6, change the idea and not only the wording. `compose films/x --only press` remakes one.
- In the quiet section keep one thing moving, such as the tune on one instrument. If everything stops, people think the film has ended.
- An effect that still sits on top of the music after its takes is left out, and its moment stays silent. Do not order the same thing again with new words.
- Read `sound/index.json` afterwards. It says what was wrong with each take.

```python
from band import *
song = Track(HERE)          # sound.json and sound/ hold the rest
song.play(); song.map(); song.foley(); song.finish()
```

## Put the picture on it

```js
import music from './music.js'; import { cue } from '../../engine/kit/studio.js';
const c = cue(music);                                   // c.at('show', 2): beat 2 of that section. c.bar(5, 1): beat 1 of bar 5. c.next(t, 2): the next half beat
const x = glide([[0, 0], [c.on(c.at('meet'), .165), 3200, .165]]);     // its fastest frame falls on the downbeat
```
- **Every change of scene lands on a hit you can hear.** The counted beat is not enough: a generated piece may strike nothing on a downbeat, and strike hard just beside it. `music.accents` lists the hits the ear picks out, with their strength, and `c.hit(t)` gives the clearest one near `t`. Put the fastest frame of each scene change on one: `[c.on(c.hit(c.at('show')), .11), …]`. Give the hardest hits of the music to the largest changes, and leave none of the hardest without a picture.
- Where the music strikes nothing on a change, move the change to a hit. If the picture cannot move, write the hit into the music: in `keys.json` for a new take, or in the band's tune and form. Nothing is ever struck on top of a finished piece: it is always heard as stuck on.
- A change that should be felt as a hit is quick: at full speed within .1 s and settled within .35 s. A long ease on both sides has no moment for the ear to agree with. A slow move sets off on a hit and lands on one.
- The eye hears a move at its **fastest frame**, not where it starts. A `glide` key peaks one tau after it begins, so start it with `c.on(beat, tau)`. A press, a landing or a cut falls on the beat itself.
- Every section border is a join, and the biggest joins sit on the lifts. The calm bar is the calm picture.
- Between them, moves fall on beats and half beats. Letters typed, words lighting and rows arriving go on quarters of a beat.
- An even move (`steady`, below) has no peak. It sets off on a beat and lands on a beat.
- Do not put everything on the beat with the same weight. One thing leads each bar.

**Check it before you render.** `node engine/cli.mjs beat films/x` takes under half a minute. It lists every moment the movement peaks, how far each is from the beat, and whether each lift has a picture under it. Run it after every change of timing. It says what luck would give; aim for 70% or more. Even moves have no peak and are left out, and the review of the finished file is within a few points of this number.

If a finished film is off, do not nudge keys one by one. Pin its peaks to beats and let time bend between them: `const { warp, back, dur } = lock([[0, 0], [2.12, 4], [3.76, 8], …], music.beat)`, draw with `fn(k, warp(T))`, and pass marks and scene borders through `back()`. Keep each stretch between .6 and 1.6 times its own speed.

## Sound that follows the picture

The rule: **whenever the picture rises, the music rises, and whenever it rests, the music rests.** This is composed, not mixed. The players grow into a move and land with it because it is in their parts.

- **keys.json is the plan that picture and sound share.** A list of the keyframes that matter, in order: `{ "scene": "show", "beat": 16, "what": "the case opens", "kind": "land", "weight": 3, "sound": "hit" }`. `beat` counts from the start of the film. `kind`: `cut land move hold`. A move or a hold also has `to`, the beat it ends on. `weight` is 1 to 3, and few are 3. `sound`: `weight` 1 is a light touch that may only be felt; a cut that has to be heard landing needs 2, and only the few largest moments 3.
  - `hit`: the players land on that beat. `cli.mjs music` writes `heard`, the second where the ear really meets it, and the picture's fastest frame or its landing goes there. A hit with no `heard` was not played: the command names it.
  - `swell`: the players grow through a long move, and are largest at `to`, where the move arrives.
  - `rest`: they make room, and the picture is still. The busiest players step back while the last notes ring on, clearly heard. It is not silence, and a large hit after it gets a pickup.
  - `none`: the picture moves and nothing marks it. Not every keyframe needs a sound: if everything is struck, nothing is.
  The review checks the finished film keyframe by keyframe, and lists each in `report.json`.
  Generated music is asked for the plan, and then fitted to it: the bars between two hits are played up to 4% faster or slower, too little to hear, until a hit that came within .17 s stands on its keyframe. So a picture that is already drawn can get new music: keep `bpm`, the form and `keys.json`, order the music again, and move only the keyframes whose `heard` is still elsewhere. `cli.mjs sound films/x` freezes the picture first: `film.js` then runs on `times.js`, the music it was drawn on, so nothing in the new `music.js` can move it, and the parts of its form may have new names. The tempo and the length stay. The band keeps to its form, so there the picture always moves.
- **A sound that was ordered** plays on its marks: `open slide drop land click grab snap key keys tick pop word`. It is heard exactly where it is drawn, so **draw it on a sixteenth**: `lock().on(t)` or `c.next(t, 4)`. `song.foley()` places them where they are seen.
- **Depth is in the playing.** A generated piece keeps the room it was recorded in.

Contacts take an optional `x` and `y` from −1 to 1 for the place on screen. Without them the place is measured. With `"touch": "none"` they are silent, and still tell the reviewer where things touch.

After any change of timing, run `cli.mjs score` again: the old `motion.json` belongs to the old film. The report says how many touches there are, whether they are heard, and how many entrances of the band fall on a change of scene.

**Around the listener.** `finish()` seats the band in a sphere: chords at the sides, the bed behind, the tune ahead and circling slowly, its echo going round. It is heard through a measured head, so it is strongest on headphones. Kick, bass and part of everything stay in the plain mix, so speakers keep the song. `finish(space=1.5)` for more, `.8` for less. To place a sound yourself: `song.space.put(x, sample, (az, el, d), gain)`, or give a function of seconds in place of the three numbers for one that moves.

## Mix

**The music carries, and the touches are heard in it.** `finish()` holds every separately ordered effect 6 dB below the music playing at that moment, and prints where the loudest one ended up. `finish(under=9)` for quieter effects. Do not go under 5: loud effects over quiet music is the first thing people complain about.

`finish()` ends at −14 LUFS with headroom. Levels can be set per bus: `finish(bass=.7, lead=.9)`. Reference films carry most of their energy below 250 Hz, about 10 dB less in the middle, 16 to 20 dB less above 4 kHz. `stems=True` writes a file per bus for the EffectCraft export.

With an API key the reviewer listens to the finished film, music and effects together, and its notes begin with "Heard:". Treat them as a mixer's notes: change the idea or the players first, and levels last. `heard` in `sound/index.json` and `listener_gives_the_sound` in the report say what was listened to. You cannot hear it yourself, so if they are false or empty, say in your handover that the sound was only measured.

## With a supplied track

Decode it to 48 kHz WAV, find its tempo and first downbeat, write `music.js` by hand in the same shape (`bpm`, `beat`, `bars`, `dur`, `sections` with `from`, `to`, `energy`), and move the *film* to the music. Add only Foley. Never stretch a track by more than 3%.

`engine/audio/synth.py` underneath has the mixer, the room and synthesised sounds, for a noise the band does not own. The first bar of any piece still belongs to an instrument.
