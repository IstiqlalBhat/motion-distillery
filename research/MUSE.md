# Muse, taken apart

A launch film posted by [@monisburst](https://x.com/monisburst/status/2136502194124034100). It belongs to its maker. This page holds measurements only.

34.4 s, 3840 × 2160, 60 fps, 2,064 frames, media 2136501574864400384. Measured from the file itself with `engine/study.py` (frame sheets, ink boxes, optical-flow camera scale) and by eye on every shot. Fits are least squares on `end + start · e^(−t/τ) + drift · t`. This is what the film *does*. Its pictures, words, characters and sound are not to be reused.

## One curve for the camera

| Shot | Scale at first frame | τ | Then |
|---|---:|---:|---|
| Opening word | about 1.7 (by eye, too blurred to track) | under 60 ms, then slow | −1.7% a second |
| Split pane, left texture | 1.43 | 169 ms | −1.1% a second |
| Orbit of chat bubbles | 1.43 | 213 ms | −1.8% a second |
| Blurred sentence, 12.2 s | 2.46 | 221 ms | still |
| Overlapping windows | 1.24 | 215 ms | −4% a second |
| Person at a desk | 1.24 | 158 ms | −1% a second |
| Button grid | 1.10 | 219 ms | still |
| Disc to full stop, 9.47 s | 3.5 | 164 ms | still |

- Every shot opens closer than it ends, already moving on its first frame, and is settled inside one second. τ sits between 160 and 220 ms, so half the distance is gone in about eight frames.
- Nothing overshoots. After settling, the frame keeps drifting outwards by 1 to 2% a second, so a hold is never frozen.
- The first two or three frames are out of focus and so are the last six before most cuts. The cut is hard and lands between two soft pictures.
- 16 hard cuts, one every 2.1 s on average. 94% of motion events have a sound within 60 ms.

## Words

- Type is one geometric sans, medium weight, tracking about −2%, set small: 4.6% of frame width for a headline, centred within a few pixels, with at least 70% of the frame empty. Only two moments go large, and both are followed immediately by a small one.
- Closest open face: Google Sans Flex, weight 500, width 104. Mean overlap of 13 letters from one settled line is 82% at one common scale; the next best are Host Grotesk 79%, Google Sans 78%, DM Sans 77%.
- A word appears whole, in one frame. It is light blue, 10% of its size too low, slightly soft. It rises in 0.1 s and cools through blue and navy to black in 0.4 s, left to right through its letters. Words are 12 frames apart.
- When a line gains a word, the new word starts on top of its neighbour and the line opens with τ ≈ 50 ms. Four small grey squares hold the line and follow its width.
- Typing: about 6 frames a letter when huge, 3 when small. The caret is a bar 1.4 × the type size, with a gradient.
- The style of the last word flips between sans and script four times, 7 to 10 frames apart. Once in the film.

## Geometry

- A lattice of 3 px dots 13.9 px apart (1/78 of the height) covers four shots. Darker dots switch on in clusters five wide with left-right symmetry and fade in and out over seconds. A clean rectangle is cut for the copy.
- The button grid: outer margin 3.8% of width, gutters 3.1%, equal in both directions, corner radius 23% of the button height, label 32% of it.
- The split is exactly half. Text sits on the centre of its half, 1/2 height.
- Orbit: 12 or 13 discs on an ellipse 1.7 times wider than tall. Discs at the bottom are 1.4 × the ones at the top, which reads as depth. The middle disc is a third of the height. Links are S curves that leave and arrive along the horizontal.
- The ring is born as a diagonal stack and unfolds, turning about half a turn on the way. Later it folds back through itself.
- Objects are lifted by two shadows, one tight and one long. Round tokens glow in the accent, offset down and right.

## Colour and light

- One field: `#EFEEF2` at the top to `#D1D9EE` at the bottom, on nearly every shot. One accent blue at three strengths, near-black type, white surfaces. Colour outside that comes only from photographs and app icons.
- Three photographic plates, 1.3 to 1.5 s each, darkened so white type reads, with hairlines running out of the text boxes to the edges.

## Objects with jobs

A pointer brings attention in before something changes. A selection frame says "this is being edited". A hand presses: the button shrinks 9% in five frames, tints as it returns, and is settled 14 frames after the press. Labels ride on pointers so several agents can be on screen at once.

## Sound

122 bpm. A quiet synth-and-drum bed well behind round, wet pops, short dry slides and small ticks. Each belongs to one event. The bed stops for the last shot.

## What the engine took from this

`engine/kit/studio.js` holds these as rules, not as copies: one module `U`, one camera decay, one text decay, the cooling word, the line that makes room, the lattice, the ring, the grid of cells.
