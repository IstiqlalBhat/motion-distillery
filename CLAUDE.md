# Distillery

An engine that directs, animates, scores and reviews motion films. `engine/` draws, `films/` holds one folder per film, `skills/` is the craft, `research/` is what was measured in the reference films, `styles/` holds manners distilled from videos.

- To make a film, read `skills/motion-director/SKILL.md` first, then `skills/score` and `skills/motion-review`.
- A film only writes inside its own `films/<name>/`. Change `engine/` only when a film shows a general gap, and keep the existing films rendering the same.
- Sound begins with "Think as the composer" in `skills/score`. The song is written first, and the film is placed on its beats with `cue(music)`. Which kind of music, its tempo and its players are the composer's to choose, film by film: nothing in the engine or its examples is a hint. What lands or is pressed on the screen plays into it, in its own notes. No whoosh, wind or riser.
- `cli.mjs beat` checks the rhythm in seconds. `cli.mjs check films/<name> --draft` checks copy, sizes, reading times and the mark, before any render.
- For a product with a site, start with `node engine/cli.mjs take films/<name> <address…>`: its real mark, fonts, colours, pictures and words. Check that you may use them.
- A client's real logo or mascot becomes 3D with `node engine/cli.mjs solid films/<name> site/pictures/logo.svg`: see `skills/solid`. Never draw a stand-in for a real mark.
- A picture that has to look filmed is photographed, not drawn: `photos.json` and `node engine/cli.mjs photo films/<name>` (needs a ChatGPT sign-in).
- A product photo on a plain backdrop is cut out, with its shadow, by `node engine/cli.mjs lift films/<name> site/pictures/a.jpg`.
- The smallest whole film, to read first: `skills/motion-director/example`.
- `engine/kit/studio.js` holds the measured layout and motion rules, from `research/MUSE.md` and `research/REFERENCES.md`. Compose from it before writing a new curve.
- To take a film apart, or compare one with a reference: `node engine/cli.mjs study sheet | read | track | match`. Reference files never go in Git.
- A style is a manner a film can be made in. When a brief names one, its STYLE.md wins over the skills. A style never carries a logo, name or sign-off, and a film takes its principles, never its look.
- Outside such a style, a film is one take, not slides: one object carries it, every scene grows out of the last, one camera. See "One take" in `skills/motion-director`.
- Look at frames with `node engine/cli.mjs strip`. Never report a move as good without having seen it.
- Do not reproduce a reference film's artwork, wording or shot order.
