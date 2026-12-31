# Contributing

The most useful thing you can send is **a film that went wrong**: the brief, the version, and the seconds where it fails. Open an issue with the "A film went wrong" form.

If you change the engine:

1. Say which general gap a film showed you. A fix for one film belongs in that film.
2. `npm run setup`, then `npm test`. The suite takes about six minutes.
3. Render an existing film before and after. It should look the same unless changing it was the point.
4. Put a contact sheet (`node engine/cli.mjs strip`) or a short clip in the pull request. Nobody can review motion from a diff.

Do not commit reference videos, a client's fonts or pictures, or keys. A new sample or typeface needs a licence that allows redistribution, noted beside it.

By contributing you agree that your work is published under the repository's licence.
