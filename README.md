# Distillery

Describe a film. Claude directs and animates it, Codex writes its music, and the engine checks the result before you see it. What comes out is a 1080p60 MP4 with real motion blur, and the source to change it.

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/living-pictures.mp4"><img src="docs/media/living-pictures.webp" width="880" alt="The sun, a leaf, the Moon, a porcelain plate and a green acorn share one horizon, under the words Everything has an edge. It ends on the name Distillery."></a>
</p>

<p align="center"><b>Everything has an edge</b>, 15 seconds. Previews are silent, so <a href="https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/living-pictures.mp4">watch it with sound</a>.</p>

| [![A film for OpenClaw. Its round red mascot wakes up and builds a dashboard by hopping](docs/media/openclaw.webp)](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/openclaw.mp4) | [![A film for Hermes Agent, carried by a wing that writes](docs/media/hermes-agent.webp)](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/hermes-agent.mp4) | [![A film for Supabase, where one database row carries the story](docs/media/supabase.webp)](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/supabase.mp4) |
|---|---|---|
| **OpenClaw**, 30 s. [Watch with sound](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/openclaw.mp4) | **Hermes Agent**, 21 s. [Watch with sound](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/hermes-agent.mp4) | **Supabase**, 31 s. [Watch with sound](https://cdn.jsdelivr.net/gh/IstiqlalBhat/motion-distillery@main/docs/films/supabase.mp4), or [read its source](films/supabase) |

Every one is drawn by code that Claude wrote. The first was put together by hand, by the Claude that built its style, to show what the style can do. The studio made the Hermes film from a one-line brief, with music by Codex. Claude made the OpenClaw and Supabase films working with the engine in its repository. The three product films are studies, made without the companies involved.

**[See every film, including the ones that failed](docs/FILMS.md)**, with what was wrong with each.

## Try it

You need [Docker](https://docs.docker.com/get-started/get-docker/), about 8 GB of memory for it, and a Claude or OpenAI account.

```bash
git clone --depth 1 https://github.com/IstiqlalBhat/motion-distillery
cd motion-distillery
docker compose up --build
```

Open http://127.0.0.1:4321, connect an account under **Accounts**, write a brief and press **Make film**.

Good films are slow. Expect one to two hours for a 20 second film, and several hours at the highest care setting. You pay the model's maker directly, on your own account.

**Want to see it draw first?** This renders the example that ships with the engine, with no account:

```bash
npm run setup                       # Node 20.6+, Python 3.10+, FFmpeg
npm run example                     # films/one-dot/film.mp4
```

It takes a few minutes. It is a small teaching film, and the review at the end will tell you what is wrong with it.

![The studio: the film, its scenes, its hits and its sound on one timeline, and a place to say what you don't like](docs/media/studio.webp)

## How a film gets made

Most generated motion looks like slides with transitions between them. Distillery makes one take instead: a single object carries the film, and each scene grows out of the one before. In the Hermes film that object is a wing. It writes, points, turns into the hand of a clock, and ends up where it belongs.

![Eight moments of the Hermes film, carried by the same wing](docs/media/one-take.webp)

1. **It reads the product's own pages.** The real logo, typefaces, colours, pictures and words are saved, so the film is built from them and not from memory.
2. **Claude plans one take.** One object carries the whole film. Every scene grows out of the last, on one camera.
3. **Codex composes.** It chooses the kind of music alone, from the film's subject. The engine measures every take and sends back the weak ones with the reason.
4. **Picture and song are fitted together.** Big moves land on what the band really plays. Things that land or are pressed on screen play into the music, on their exact frame and in its key.
5. **The engine measures the finished file.** How long each line can be read, collisions, dead time, empty frames, sync, loudness, jumps in level.
6. **A second reader looks at the frames** without having made them. The notes go back, and the film is done when it holds up.

Then you watch it, mark the seconds you don't like, and say why. The film is reworked and the old version is kept.

## How it was made

It started with sixteen films by professional motion designers, taken apart frame by frame: camera, easing, spacing, type, cuts and sound. Those measurements became the rules the engine composes from, and [they are here](research/MUSE.md), with credit.

Then came the slow part. A fresh agent got a short brief and nothing else. A person watched the film and said what felt wrong. The engine was changed, never the film, and the film was made again from nothing. That is where these came from:

- **One take, not slides.** One film matched its reference on colour, spacing and pace, and still felt like a slideshow.
- **The real mark, or none.** An early film had an invented logo. Now the real one is fetched first, and the review fails a mark with no source.
- **No whooshes.** A camera makes no sound. Only things you can see landing do.
- **A sync check that can fail.** The first one passed two films that were plainly out of time, at 81% and 73%. The one that replaced it gave them 33% and 17%.

[How I got an agent to direct motion films](docs/how-it-was-built.md) tells the whole story: how to ask, how to correct, how to design the checks, and what failed.

## What it can do

| | |
|---|---|
| **Type** | Every letter is a live outline, at any point on its font's axes. It can be written, make room for a word, or become an object. |
| **Camera and blur** | One continuous camera, 3D planes, shaders, and up to 25 sub-frames averaged in linear light for each frame. |
| **3D from a logo** | [Sculta](https://github.com/wrong-nebula/sculta) turns a real SVG mark into a lit solid, with no Blender and no GPU. For a mascot or a photo, the agent models it by eye. |
| **Music** | Generated by Codex, or played by a built-in band of recorded instruments that needs no account. |
| **Spatial sound** | A sound on the right of the picture is heard on the right, over headphones. |
| **Styles** | Give it a few videos of one kind. It measures and watches them, writes down why they work, and deletes them. New films can then be made in that manner. |
| **Edit by hand** | Export to [EffectCraft](https://github.com/storytold/effectcraft) with shots, markers, sound and text as layers, or to [HyperFrames](https://github.com/heygen-com/hyperframes). See [Exports](docs/EXPORTS.md). |
| **From a terminal** | Every step is a command: `node engine/cli.mjs`. Open the folder in Claude Code or Codex and they find the skills by themselves. |

## What it can't do yet

- Film people or animals acting. It draws, models in 3D, and moves photographs.
- Judge taste. Its checks have passed films that were plainly wrong, and its listener gave our favourite film 5 out of 10. Watch before you publish.
- Check that you may use a client's fonts, logo and pictures. That is on you.
- Promise a good film every time. The styles feature is the least proven part.

### Not tested yet

This is a first release, so here is exactly where it stands. It installs from scratch, passes its tests, renders its example, and builds and starts in Docker on Linux and on a Mac with Apple silicon. These have not been tried:

- A whole film made with real accounts on this exact version. The Hermes film came from an earlier build of the same engine.
- Music from Codex on this exact version.
- Reworking a film from your notes, with Claude on the picture and Codex on the sound. It has only run with stand-in answers.
- Windows, and running it on a hosted server.

If one of these breaks for you, [open an issue](https://github.com/IstiqlalBhat/motion-distillery/issues/new/choose).

## Accounts

The agents work inside the container with their own sign-in, and nothing of your computer is mounted.

- **Claude Code:** paste a Claude API key in **Accounts**, or sign in with your own account: `docker compose exec studio claude auth login`.
- **Codex:** paste an OpenAI API key. It can direct a film as well.
- **Generated music and photographs** need a ChatGPT plan, because OpenAI's sound model isn't available to API keys. Start with `DISTILL_CHATGPT=1 docker compose up` for your own personal use. OpenAI doesn't allow this sign-in in a product you sell or host unless it has [approved it](https://openai.com/form/sign-in-with-chatgpt-interest/). Without it, the built-in band plays.

To keep keys in a file instead, put them in `distillery.env` beside `compose.yaml`. Git and the image ignore it. `docker compose down -v` deletes your films and sign-ins.

<details>
<summary>Without Docker</summary>

This uses the Claude Code or Codex that is installed and signed in on your computer. You need Node 20.6+, Python 3.10+, FFmpeg, and Google Chrome for reading a site and for 3D.

```bash
npm run setup
npm start          # http://127.0.0.1:4321
```

```bash
node engine/cli.mjs make "A launch film for example.com" --agent claude
node engine/cli.mjs note films/example "3.2-5: too slow" "9-11: the logo is small"
node engine/cli.mjs back films/example 1
```

Without Docker, films are kept apart from each other only on Linux with `bubblewrap`.
</details>

<details>
<summary>On a server</summary>

One container is one person's studio.

| | |
|---|---|
| `DISTILL_URL`, `DISTILL_PASSWORD` | The public address, and the password that opens it. Put HTTPS in front. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | Accounts, from a secret. Or connect them in the studio. |
| `/app/films`, `/home/studio`, `/app/work` | Volumes for films, accounts and the render cache, writable by user 1001. |
| `/healthz` on `DISTILL_PORT` | Health check. |
| `DISTILL_LINKS=0` | Styles accept uploaded videos only, no links. |

The container runs without root and without Linux capabilities. `scripts/seccomp.json` is Docker's default filter plus the few calls Codex needs for its own sandbox.
</details>

## Where things are

| | |
|---|---|
| `engine/kit` | Drawing: type, springs, cameras, 3D planes, shaders |
| `engine/audio` | The band, the arranger and the mixer |
| `engine/make.mjs` | The loop that runs the agents |
| `engine/check.py` | The review of a finished film |
| `engine/app` | The studio |
| `skills` | The craft, written for agents: directing, scoring, reviewing |
| `research` | What was measured in films by other people, with credit |

`npm test` runs the tests. [Contributing](CONTRIBUTING.md) says what helps most: a film that went wrong.

## Licence

[AGPL-3.0](LICENSE). Films you make with Distillery are yours, whatever you do with them. If you run a changed version as a service, share your changes.

The typefaces, instrument samples and tools it stands on are listed in [THIRD_PARTY.md](THIRD_PARTY.md). Product names and logos in the films belong to their owners.
