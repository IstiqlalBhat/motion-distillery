# Effects that work: one film, two soundtracks

The strongest evidence we have about effects. The picture is the same to the frame (frame-by-frame movement correlates at 1.000), only the sound was replaced.

- **Old**: the Google concept, posted by [@theonly_nirmal7](https://x.com/theonly_nirmal7/status/2137576119717228827)
- **New**: the same picture with new effects, posted by [@muhammedrrabea](https://x.com/muhammedrrabea/status/2138080985619300497). The author did not say how it was made.

Everything here is measured from the two mixes and read off their spectrograms. Nobody listened. There are no stems, so a hit and the soft note under it are measured together.

## What changed, in one paragraph

The old track is a song with effects on it: kick, snare, bass, hats, a mallet note for each bounce, and bright noise that rises into each cut. The new one has **no drums, no bass line and no beat of its own**. Each contact is one small round sound, on its exact frame, over soft held notes in one key, with near silence between. The picture is the rhythm.

## Measured on 42 contacts

Icons bounced on (3.2 to 10.4 s), full stop, pin, split, nine icon flips (23.0 to 24.4 s), six letters and the last full stop.

| | Old | New |
|---|---:|---:|
| Sound against the frame of contact, median | 41 ms late | 1.5 ms early |
| Hit over what sounds just before it, median | 10 dB | 22 dB |
| Time for a hit to fall 12 dB, median | 164 ms | 32 ms |
| What is left 110 ms after the hit | -5 dB | -11 dB |
| Peak of a hit | -11 dB | -11 dB |
| Level between things, 3 to 11 s (20th percentile) | -22 dB | -33 dB |
| Whole mix | -14.5 LUFS | -17.2 LUFS |
| Energy above 2 kHz | -10.9 dB | -13.1 dB |
| Side against middle | -11 dB | -7 dB, so wider |
| Key | A flat major | D major |

**The hits are no louder. Everything around them got quieter and shorter.** That is most of the fix.

**The old lateness is an export fault.** Its file carries 2048 samples of encoder delay (42.7 ms at 48 kHz) that the container does not mark. The new file marks it.

## The sound of one contact

1. **A round pop that bends upward.** A nearly pure tone climbs from about 450 to 650 Hz up to 800 to 900 Hz in 25 to 40 ms, like a drop or a bubble. The old hit did the opposite: a kick drum falling from 200 to 70 Hz.
2. **A tiny tick on top**, a few ms long, around 5 to 12 kHz. It gives the exact moment. Its share varies a lot from hit to hit.
3. **A soft note under it**, D4, F sharp 4 or A4 most often, about 11 dB lower 110 ms later. It is held on into the next contact, so the notes join into a slow quiet chord.

**Never the same twice.** Peak waveform likeness between hits is .33 in the new version and .57 in the old one, which repeats one kick. Pitch, bend and tick change each time, inside one family.

**No scale is climbed.** The old mallet goes up a step for each icon (A flat, B flat, C, E flat, F, A flat…) and again for the letters. The new notes stay around one chord.

## Which moment gets what

| Seconds | Picture | Old | New |
|---|---|---|---|
| 0.0 to 1.0 | sphere drops, icons scatter | falling tone, crash, bright noise | soft low thud at .29, scattered small pops |
| 1.0 to 2.0 | crowd gathers behind the ball | noise rises to a peak at 1.6, then cuts | one held A4, loose pops, a low note at 1.48 |
| 2.0 to 2.8 | the title settles | drums carry on | nearly silent: three tiny ticks |
| 3.2 to 10.4 | ball lands on 23 icons | kick and climbing mallet, hats between | one pop each, own note, silence between |
| 6.4 to 7.2 | ball spins inside Chrome | noise rises into the lift | a run of quick quiet clicks, like a ratchet |
| 10.8 to 11.4 | letters of "Go anywhere" rise | falling sweep | small ticks, one group, then a gap |
| 11.6 | full stop lands, space opens | the biggest crash of the film | a pop and a low D, no crash |
| 12.4 to 13.7 | from orbit to the city | huge bright rise, 99% under 11.3 kHz | dark soft air, 95% under 1.2 kHz, with a held chord |
| 14.3 to 14.7 | buildings spring up | noise | a low hit and a quick rattle |
| 15.0 to 17.7 | street chase | full drum beat | dark soft air and held notes, no beat |
| 18.4 | the pin closes on the ball | crash | one pop, then .7 s of near silence |
| 19.7 to 20.7 | "Make anything" | noise rises | a few ticks, then .6 s near silent |
| 21.0 to 22.4 | sphere splits, colours form | crash and beat | low note, bubbling, a shimmer that gathers |
| 23.0 to 24.7 | icons flip faster and faster | kick each | a pop each, same family, 10 ms after the slot starts |
| 26.8 to 27.8 | ball crosses the six letters | climbing mallet | six different pops, moving slightly to the right |
| 28.2 | the last full stop | chord | the loudest pop, one D chord, left to fade |

About 14 contacts every ten seconds have their own sound. Camera moves have no hit.

## Against the engine's rules at the time

| Rule today | Verdict |
|---|---|
| An effect is left out unless ordered with a visible cause | **Keep.** Every hit here has one |
| "Most films need none" | **Wrong for a film of contacts.** Here every landing, flip and catch has one |
| Effects at least 6 dB under the music | **Contradicted.** The hits stand about 18 to 22 dB above the bed. What must stay low is the bed, and the level of the hit itself does not rise |
| Ask a player of the music to play it first | **Half right.** Each hit has a note in the key, but its body is a made sound, not an instrument |
| Move an effect to the nearest sixteenth | **Contradicted.** It belongs on the frame of contact, within 10 ms |
| No whoosh, wind or riser | **Mostly agrees.** All bright risers are gone, and so are the crashes. But soft air is left under the two flights, at 0.3, 4.4, 11.6 and 19.4 s: slow, dark, no hiss. It stays banned |

## Recipe

- Decide first: **a song with a few effects, or a film of contacts with a quiet bed.** Never a full song with a full set of effects. The old version is that, and so were our early films.
- For a film of contacts: no drums, a bed of held notes around -30 dB, hits peaking near -11 dB.
- One family for the film, built from what the thing is made of. Vary pitch by up to a third, bend by about 30%, tick by 10 dB, and never play one recording twice in a row.
- Fall 12 dB within 20 to 60 ms. Long tails only on the largest moment and the last one.
- Repeated small actions (letters, a spin) are a group of quiet ticks, 10 dB or more under a contact.
- Leave real gaps: after a large moment, .5 s or more with almost nothing.
- Check: median hit at least 15 dB over the 100 ms before it, within 10 ms of its frame, no two hits alike above .8.

One film is one example. The numbers are a target for films like it, not a law for all.
