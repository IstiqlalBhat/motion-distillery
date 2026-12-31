---
name: motion-review
description: Review a rendered motion film for geometry, readability, dead time, transitions and beat sync, then turn what you see into fixes. Use after every render and when someone asks why a film feels off.
---

# Motion review

Measure, then look. Numbers catch what is broken. Your eyes catch what is weak.

1. `python3 engine/check.py films/x` writes `review/report.md`, `report.json`, `cuts.jpg` (8 frames across every cut) and `beats.jpg`. It measures the finished MP4: stillness, empty frames, how long each line is actually readable, text height, margins, overlaps, empty marketing words, decorative labels, violet gradients, one-frame jumps with no mark, true peak, loudness, and the distance from every contact to the nearest real attack in the audio.
2. After any round of fixes, bring `PLAN.md` up to date: its times and scenes must be the film's, or the next person is misled. Treat each P1 as a fault until you can say why it is deliberate. Write that reason in `review/notes.md`, which a new review never touches.
3. Open both sheets. Look for what no measurement sees: something sitting over a face or a mark, a cropped head, a picture that is not the client's. Then strip the three fastest moves and the three quietest holds at 24 frames each.
4. Ask, once per question, over all the sheets:
   - **Professional.** Would a stranger notice the typeface or a letter's movement before the message? Then it is wrong. Stretched or very heavy letters, bounce, wobble and overshoot on copy are P1.
   - **Cause.** Point at what makes each thing move. Anything unexplained goes, and so does anything that is only there to show it could be done.
   - **One film, or slides?** Cover the copy and watch the joins only. For each, name the object that is in frame on both sides and the direction everything moves. A join where the picture is replaced, or where movement stops and starts again, is a P1, even when both pictures are good.
   - **Eye.** Where is the viewer looking on the last frame before the cut, and is the hero within a quarter frame of there on the first frame after?
   - **Shape.** Does each silhouette read as what it is in 100 ms? Do letters align to the geometry, optically and not only by box?
   - **Sameness.** Name the entrance of every word and the device of every cut. Repeats are notes.
   - **Beauty.** Pause on ten random frames. Would each one hold as a poster? Weak ones usually need more scale contrast, fewer colours or more empty space.
   - **Geometry.** Pick three frames and lay a ruler on them: are margins equal, gutters equal, edges shared, the centre really the centre? Nearly aligned is a fault.
   - **Settle.** Does each shot open already moving and come to rest inside a second on one curve? Does the hold still drift?
   - **Sync.** Read `movement_on_the_beat` in the report. Then for each lift in `music.js`, strip a quarter second either side: is the fastest frame of the biggest move on it? Does the quiet bar have the quiet picture? Read `sound_follows_picture`: under .35, sound and picture are two separate things.
   - **Breath.** List the joins as fast or even. If all are fast, change a third of them to even ones.
   - **Theirs.** Put a still beside a screen from `site/screens/`. Same company? Mark drawn right, colours exact, typeface theirs?
5. Write notes as `t · where · problem → exact change`. P0 breaks the read. P1 weakens the film. P2 is polish. Fix P0 and P1, render, check again. Never score the film out of ten: a score fixes nothing.
6. If you can start a fresh agent, give it only the MP4 stills and the question "what is this about, and where did you get bored?" It has not read your code, so it sees what a viewer sees.

## Against a reference

When the brief names a film to match, measure both: `node engine/cli.mjs study match reference.mp4 films/x/film.mp4` lists rhythm, speed, stillness, density, light and sound side by side, the widest gap first. `study sheet` cuts any passage into numbered frames and `study track` gives the ink box of a region per frame, for fitting a curve. Fix the largest gap, render, measure again. Match how it moves. Keep its subjects, words, characters and layouts out.
