# The other references, taken apart

Read with `MUSE.md`. Each film was cut into a frame sheet and measured with `engine/study.py read`; the moves with numbers below were fitted frame by frame. The point is what they share, and the few things each does better than anyone else. None of their pictures, words, marks or shot orders are to be reused.

## Measured

| Film | Length | Hard cuts /10 s | Frames moving | Filled area, median | Field | Moves with a sound |
|---|---:|---:|---:|---:|---|---:|
| Muse | 34.5 | 4.6 | 87% | 10% | light | 88 to 94%, by file |
| Grok Bot | 37.6 | 3.2 | 83% | 9% | light, one dark act | 97% |
| Skydive | 34.1 | 0.3 | 90% | 7% | light | 89% |
| Google | 29.7 | 0.7 | 94% | 11% | light, one dark act | 86% |
| Books to audio | 20.1 | 0 | 93% | 6% | light | 88% |
| Sales letters | 14.3 | 0 | 78% | 5% | light | 100% |
| Unsiloed | 11.0 | 2.7 | 87% | 5% | white | 92% |
| Community | 14.9 | 5.4 | 76% | 14% | light | 100% |
| Pointy | 24.2 | 2.1 | 76% | 17% | light | 87% |
| Appara | 34.4 | 1.7 | 89% | 37% | light, gradient act | 86% |
| Note Taker | 18.7 | 2.7 | 89% | 30% | dark | 100% |
| Elyxir | 42.1 | 3.8 | 65% | 17% | black | 91% |
| Swipefast | 15.1 | 0.7 | 97% | 17% | white, black, pink | 91% |
| Toolbox | 8.9 | 12.4 | 87% | 86% | photographs | 100% |
| Clarity (illustrated) | 10.4 | 4.8 | 88% | 28% | paper | 86% |
| Wise | 14.2 | 2.8 | 86% | 20% | two greens | 92% |

"Books to audio", "Sales letters", "Community" and "Clarity" are descriptions, not titles.

## What nearly all of them do

1. **Something is moving in about nine frames of ten, over a very small part of the frame.** The median frame is 5 to 17% filled. Large type is an event, not the default.
2. **One quiet sans, medium weight, near-black.** Colour on type is a moment in time, not a style: it arrives in the accent and cools to ink. Muse, Grok Bot, Skydive and both blue films do exactly this.
3. **The line is a layout that reacts.** New words push the old ones over. An object can land inside a sentence and the sentence parts for it.
4. **Few hard cuts.** Most changes are one thing becoming the next. When there are cuts, both sides are soft and moving.
5. **Every visible move is heard**, 86 to 100% within 60 ms.

## Curves

| Move | Film | Fit |
|---|---|---|
| Panel slides to the half | Grok Bot | remaining distance halves every 2 frames, τ ≈ 48 ms, no overshoot, lands on exactly 1/2 |
| Sentence parts for an object | Grok Bot | 14% of the width in 14 frames, 1% too far, back in 8 more |
| Line makes room for a word | Skydive, Muse | τ ≈ 50 ms per word |
| Full stop opens into the next world | Google | area grows about 1.6 × a frame, edge soft, full frame in 15 frames, type inverts where the edge crosses it |
| Zoom step inside one sentence | Grok Bot | caret word at 2.5 ×, cut to 1 × on a keystroke, again smaller into the field it is typed in |

## One object carries the film

The best three (Grok Bot, Google, Swipefast) hand the whole film to one round thing. It falls into the title, throws cards out, becomes the full stop, the *o*, the pin on the map, the button being pressed, the mark at the end. The viewer never has to look for the subject, and every transition has a reason. Skydive and Pointy do it with a pointer. **Choose the carrier before the shots, and take it from the product's own mark.**

## How they get from one scene to the next

Studied frame by frame in the Grok Bot, Google and Skydive films, which have next to no cuts.

- The carrier stays in frame, sharp, while everything else is changing. In Grok Bot one dot is a full stop, then a caret, then the pill that holds the answer.
- A scene is found inside the last one: an app icon grows into its window, a waveform's pill becomes the screen, a ball on a pin fills the frame and is the next world.
- Google runs one camera along a row of places in a single world. The ground moves with it, so the eye never loses where it is.
- The outgoing thing and the incoming one overlap for 4 to 10 frames and travel the same way.
- The fastest frame sits in the middle of the join. Nothing stops before a change of scene.

Muse itself is cut, every two seconds, and holds together by strength of picture. Copying its cuts without its pictures gives a slideshow.

## What each does best

- **Google:** sentence, then proof, three times: *Ask*, *Go*, *Make*. A conveyor on a diagonal with one caption that changes, so twenty products need one composition. Letters ride a sine wave that dies out from left to right.
- **Grok Bot:** split frames, text at the centre of its half. One word made huge, buried under objects, then replaced by its answer. A night act tells time with a clock while the same ring keeps working.
- **Skydive:** one errand shown from start to finish: say it, it is typed, it is set, it rings. Interface elements appear inside the sentence at the size of a word.
- **Unsiloed:** a flat page tilts open into a stack of layers, then closes back into a bar. A counter eases for a full second.
- **Books, Sales letters:** a folder is picked up from the sentence and dropped into a tilted window. A bar fills while the camera travels with its end.
- **Community:** one person stays while the cards around them change.
- **Pointy:** a list at constant speed, then stillness. Tilted dock close-up.
- **Note Taker:** one light source; outlines are lit only where the light passes. A window splits into two planes in depth.
- **Appara:** a photograph pinned by four corner squares that can each be dragged.
- **Elyxir:** three-quarter views of panels lit from below, a tight type column of model names under a fixed lens.
- **Swipefast:** each word performs its meaning. Letters climb as steps.
- **Toolbox:** the mark never moves while eleven photographs change behind it, then the name slides out from it.
- **Clarity:** two flat colours and paper. Each picture is one idea with one moving part, held for three seconds.
- **Wise:** a strict set of circles and pills, all the same radius, tiled so gutters are equal.

## Whose films these are

They belong to the people who made or posted them, and their work is the reason this engine has any rules at all. Nothing of theirs is in this repository, only measurements: [@theonly_nirmal7](https://x.com/theonly_nirmal7/status/2137576119717228827), [@karankendre](https://x.com/karankendre/status/2137377636175516135), [@suhaib_motion](https://x.com/suhaib_motion/status/2137119217287598084), [@nerdynikhil](https://x.com/nerdynikhil/status/2134994218389279202), [@sanzxcreates](https://x.com/sanzxcreates/status/2134939253918572914), [@bhumimov](https://x.com/bhumimov/status/2014005813564584149), [@bhumimov](https://x.com/bhumimov/status/2029240683996008782), [@octamotions](https://x.com/octamotions/status/2055919496326680619), [@aizal_mp4](https://x.com/aizal_mp4/status/2132015403924926735), [@thejacobpegs](https://x.com/thejacobpegs/status/2135262826205712794), [@abdullah4204k](https://x.com/abdullah4204k/status/2021852533304815653), [@beenspeedd](https://x.com/beenspeedd/status/2137233873159479502), [@ok_swayam](https://x.com/ok_swayam/status/2137097745051836909), [@pallavmac](https://x.com/pallavmac/status/2136847001367265398), [@monisburst](https://x.com/monisburst/status/2136502194124034100).
