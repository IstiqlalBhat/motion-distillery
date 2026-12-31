# When nobody can generate music

Only for a film made without a ChatGPT sign-in. Think as the composer first, as in `SKILL.md`: the choice is the film's own. What stands here are tools and somebody else's examples, never a suggestion. Say in the handover that the film deserves real music.

- **A track written by hand** with `engine/audio/groove.py`: drums, a bass with a filter, chords, a pluck and clacks. `skills/score/track-example.py` is a whole one that was judged great: take its method, never its notes or its sound.
- **The band** (`Song`), recorded acoustic instruments, for a small acoustic film.

Everything after the song, the picture on the beat and the sound that follows it, is the same.

## Write the song for the built-in band

`engine/audio/band.py` is a band: recorded piano, Rhodes, vibes, marimba, kalimba, guitars, basses, strings, choir and drums, a chord voicer, and an arranger that knows how to build and drop. You choose the feel, key, form and tune.

```python
"""Score for X: <the feeling in one line, and why this product sounds like that>"""
import sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[1] / 'engine/audio'))
from band import *
song = Song(HERE, feel='sunny', key='D', bpm=112.5,
            form=[('open', 2, 0), ('meet', 2, 1), ('show', 4, 2), ('hush', 1, 0), ('all', 3, 3), ('name', 1, 'end')],
            hook=('kalimba', "5 . . 3 . 2 . 1 | 2 . 3 - . . 5 . | …"), double='vibes')
song.play(); song.map(); song.foley(); song.finish()
```
Run it with `node engine/cli.mjs music films/x`. It writes `score.wav` and `music.js`.

- **feel** `sunny` bright and hopeful · `house` confident, warm, four on the floor · `pocket` laid back, half time · `garage` quick and clever · `pulse` clean and technical · `night` slow, wide, intimate. Read `FEELS` for what is in each. Any field can be replaced: `chords=`, `bass=`, `comp=`, `drums`, `swing=`.
- **form** is `(section, bars, energy)`. 0 is the tune and chords alone, 1 adds pulse and bass, 2 the full band, 3 the band with the tune doubled, `'end'` one last chord. **Something must build and something must drop.** Start at 0. Reach 2 within 4 to 6 seconds. Go quiet for a bar in the second half, then come back at 3. Every lift gets a fill before it and a crash on it. A level form is a fault the reviewer reports.
- **hook** is eight eighth-notes a bar in scale degrees: `.` holds nothing, `-` lets the last note ring, `'` and `,` move an octave. Make one you can hum: a short figure, the same figure again, then an answer. Leave holes. Do not take the default hook, and do not take one from another film in `films/`.
- Tempo snaps to whole frames a beat. At 120 a bar is 2.0 s, at 100 it is 2.4 s. Choose bars and tempo together so the film is the length you want: the names of the sections are your scenes.
