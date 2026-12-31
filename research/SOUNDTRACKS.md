# What music the references use, and why it fits

Sixteen soundtracks from the 15 reference posts, split into drums, bass, voice and the rest (htdemucs_6s), then measured and set against the cues in `cues.csv`. For effects, read `SFX.md` first.

Genre names come from the measured patterns, two tagging models. Nobody listened this time. Tempo and key are firm where there is a beat, and guesses where a voice leads. Separated drums include clicks and pops.

## Which film has which music

| Film | What it shows | Music | BPM | Key | Beat enters |
|---|---|---|---:|---|---|
| Grok Bot | an assistant, one black ball, calm type | deep house: kick on every beat, bass between kicks, thin chord | 123 | D minor | 2.95 s, on the first change of scene |
| Muse | an assistant, many small actions | very quiet minimal house under water-like pops | 123 | E flat / G minor | at once |
| Skydive | a phone, voice commands | light house with bells, one chord for two bars | 120 | G major | about 4.5 s |
| Swipefast | a pink character, money | bouncy electro house, mallets, pitch slides | 128 | F minor | at once |
| Google | a ball bouncing on icons | bright synth pop, plucked tune | 150 (feels 75) | A flat major | at once, full from 3.2 s |
| Meeting notes | dark, a call | trap: deep 808 bass, half-time clap | 137 (feels 69) | F minor | about 4.3 s |
| Unsiloed | white, technical, layers | dark half-time beat, stuttering ticks | 90 | unsure | at once |
| Book to audio, Content service | blue, friendly product | one track: chopped voices as the hook, then a beat | 118 | E minor | 4.8 s |
| Community | people | slow trap-soul under a voice | 120 | A minor | under the voice |
| Appara | fashion, portraits | hip-hop beat, scratches, voice | 140 | C minor | 2.3 s |
| Elyxir, Pointy | explained by a voice | a faint pulse 20 dB or more under the voice | unsure | | |
| Wise | money, cards | no song: deep hits and ticks that gather, then a chord | none | | |
| Clarity | drawn metaphors on paper | plucked strings and wooden knocks | about 105 | F minor | no drums |
| Toolbox | photographs swapped in place | nothing but tuned knocks that slow down | none | | |

**Modern electronic or beat music: 11 of 16. Sound design or plucks instead of a song: 3. A voice with a faint pulse: 2. Orchestra: none. Solo piano, strings pad, "corporate" band: none.**

## What they share

1. **Rhythm section first.** Drums and bass hold a median 80% of the energy, and only two films have neither.
2. **It starts at its own level.** The first 2 s are within about 3 dB of the film's median level in 13 of 16. Only Grok Bot, Meeting notes and Skydive begin quiet, by 9 to 13 dB.
3. **It stays even.** Between the 10th and 95th percentile of one-second loudness there are 5.9 dB (median), and 15 of 16 are under 7. Change comes from **who plays**, not from how loud.
4. **Few chords.** Grok Bot changes its bass note 1.3 times in ten seconds, Skydive 1.5, Muse 2.6. The tune is small or absent.
5. **One hole, then the beat returns.** Grok Bot drops drums and bass for 1.7 s at 10.0 s. The thin chord carries on, so nobody jumps. Book to audio does it for 1.2 s at 15.7 s, Google for about .7 s before the globe and .8 s before the street.
6. **Short endings.** The last chord or pop is left alone, and falls away in .1 to 2 s.

## How it fits the picture

- **The arrangement changes on the scenes.** The best case is Grok Bot: all eight entries and exits of drums and bass are within .3 s of a change of scene (chance would give 21%). The beat enters as the title leaves. It drops out when the screen empties to one white line, "Gets the work done." It returns as the frame turns orange. The hats go when the scene goes dark, and return with the light. Google does it for 6 of 9, where chance gives 34%. The other films do not beat chance clearly: there the beat runs on evenly.
- **In two films the picture is cut to the tempo.** In Google 14 of 17 scene starts share one place on the grid, and the bounces are exactly .4 s and .2 s apart. In Grok Bot it is 10 of 13. In Skydive scenes lean to the beat. In Muse, Swipefast and the others there is no measurable lock: the pops follow the picture and the bed only holds the pace.
- **So there are two honest ways to fit.** Cut the picture to the song and let the arrangement mark the scenes. Or keep the song quiet and even, and let small sounds mark the actions. No reference does what our early films did: a score that swells and breaks to imitate each move.
- **"A sound within 50 ms" proves nothing in a busy mix.** With 4 to 7 attacks a second, a random moment passes 50 to 90% of the time. Most references do no better than that. A check built on it passed two of our films that were clearly out of sync. Test which *layer* changes at a scene, or the largest hits only.

## Where ours differed

Our own films from that week were quiet at the start, uneven, dull above 2 kHz, and had little or no beat. Drums and bass held 0 to 30% of the energy, against a median of 80% here. That is why the engine stopped reaching for an orchestra.

## For the composer

| The film shows | Order |
|---|---|
| An assistant or app, calm and clean | minimal or deep house, 118 to 124, kick on each beat, short bass between, one thin chord, minor or modal |
| A playful character, money, a game | bouncy electro or synth pop, 126 to 150, plucked or mallet hook |
| Dark, technical, developer tools | half-time beat, 68 to 92, deep bass, dry ticks |
| Fashion, portraits, people | hip-hop or trap-soul, half time |
| A friendly product with a line to say | chopped voice hook, then the beat at about 5 s |
| One thing touching many things | no song: see `SFX.md` |
| Drawn metaphors, paper, food | plucks and wood, one real sound for each picture |
| A narrator | a faint pulse, 20 dB under the voice |

- Never by default: orchestra, swelling strings, sentimental piano, "corporate" or "cinematic" as a word in an order.
- Drop the demand for 9 dB between the quietest and the loudest part, and the nearly empty start. Ask instead for a steady level (4 to 7 dB of spread) and for players who enter and leave.
- Bring the beat in by 5 s, on a change of scene. Take drums and bass away once, for 1 to 2 s, where the screen empties, and keep the chord going.
- Two to four chords for the whole film. A sound that is good for one bar is worth more than a tune that develops.
- Check: drums and bass over half the energy unless the plan says otherwise, spread under 8 dB, every entry and exit within .3 s of a change of scene.
