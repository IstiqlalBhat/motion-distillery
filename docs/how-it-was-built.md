# How I got an agent to direct motion films

*By Istiqlal*

I wanted one thing from Distillery: give it a short brief and get back a film a professional motion designer wouldn't be embarrassed by. The code was the smaller half of the work. The larger half was working out how to ask, how to say what was wrong, and how to know whether it had got better.

This is what I learned, including the parts that failed.

## Ask for the engine, not the film

The first version, built with another agent, used the tools I had named and missed the part that matters: how letters move, how shapes relate, how one scene becomes the next.

What worked better was describing the studio I wanted. Something that works like a veteran After Effects team: it plans, animates, scores, then looks at its own geometry, beauty and timing before showing anyone. The tools are up to the engine.

From then on I kept to one rule: **test the engine, not the agent working on it.** When a film came out wrong, nobody was allowed to repair the film. The engine had to change, and the film had to be made again. Fixing one film gives you one good film and hides the fault.

## Show it the best work, and make it measure

"Make it look professional" is not an instruction. So I collected fifteen posts by motion designers I admire, sixteen films in all, and had them taken apart frame by frame: camera, easing, spacing, type, cuts, sound.

That turned taste into numbers. In one of the best films, every shot opens closer than it ends and settles inside a second, with no overshoot. Headlines are small, and the frame is mostly empty. Something moves in nine frames out of ten, but over a small part of the picture. Those became rules the engine composes from, and [the measurements are here](../research/MUSE.md).

Two warnings about references:

- **Numbers miss the point if you let them.** One rebuild matched its reference closely on colour, spacing and pace. Something moved in 88% of its frames, against 87% in the reference. It still felt like a slideshow, because it had 18 cuts and nothing carried you across them.
- **Learning from a film and copying it are close neighbours.** An early film in a distilled style kept the original's shapes and changed the subject. It was a cheap copy. Now every style has to open with a list of what belongs to the originals, and a new film has to replace each item with something from its own subject.

## Correct what you feel, and let it find the cause

My feedback is what I notice as a viewer, not a fix: the type looks unprofessional, this feels like slides, that sound has no reason to be there.

Then the job is to trace that feeling to a cause in the engine. A few that mattered:

| What felt wrong | What it turned out to be | What changed |
|---|---|---|
| Funky, amateur lettering | Wide display fonts, with squash and wobble on every letter | One quiet typeface. A word arrives, settles once and stays still |
| A slideshow | Every scene replaced the one before | One take: one object, one camera, and each scene grows out of the last |
| A product that wasn't the product | The agent had invented a logo and a mascot | The real mark is fetched first. The review fails a mark with no source |
| Whooshes everywhere | Air was the default sound for any camera move | A camera has no sound. Only things you can see landing do |
| Grand music that suited nothing | A built-in orchestra became the habit | The composer picks the kind of music alone, from the film's subject |
| Effects with no life around them | Taking the music away to make the effects clear | Music and effects are one piece, in one key |

The orchestra is the one I'd point at. I liked it when I first heard it on its own. Under real films it was wrong. A verdict on a part doesn't carry over to the whole.

The other habit worth copying: **when something is right, say so and freeze it.** Once a picture was approved, new music wasn't allowed to move a single frame. The engine learned to lock a film's timing for exactly this.

## Say less in the brief

Every word in a brief leaks into the result. Name an instrument and you get that instrument. A stray hint about tempo in the engine's own instructions is the likeliest reason two separate films came back with the same kind of music.

So the brief is a sentence with no genre, mood or example track in it. The direction lives in the skills, which say how to decide and not what to choose. For music, the composer has to consider three kinds that are far apart, say why one wins, and then pass a test: if the same music would suit a different product, start again.

## Two models, one film

Claude makes the picture and Codex makes the sound. They don't work side by side and hope. They share a plan of keyframes that says which moments hit, which swell and which rest. The song is ordered to that plan, the picture settles on what the band really played, and either can be sent back by the engine with a reason.

## Designing the evals

This was the hardest part, and it's still not finished.

**Blind tests.** A fresh agent gets a short brief, the skills and nothing else. Nobody adds hints. Each film is made in its own sealed folder, because we once caught a run reading an earlier film's plan. That run no longer counted as blind.

**Three layers of review.**

1. *Measurement.* The finished file is checked for reading time, collisions, dead stretches, empty frames, sync, loudness and sudden jumps in level.
2. *A second reader.* A model that didn't make the film looks at its frames and writes notes.
3. *Me, watching it with the sound on.* This is the only layer allowed to say a film is good.

**When the check and I disagree, the check is the bug.** The clearest case was beat sync. Two films passed with scores of 81% and 73%, and to me they were plainly out of time. The check was counting any sound within a few hundredths of a second of a move. In a busy track something is nearly always that close: a random moment passes half the time or more. It was measuring luck. The new check asks whether the *big* changes land on hits you can clearly hear. The same two films scored 33% and 17%, which is what I'd been hearing.

That gave me a test for any eval: feed it a film you know is bad. If it passes, you don't have an eval yet. And work out what chance would score before you celebrate a number.

**Some scores should never decide anything.** The engine has a model that listens to the finished film. It gave the film I like best 5 out of 10, and a mix we had held back a 6. I keep it for what it says, since "the opening is nearly silent" is useful. I ignore the number.

## What I'd tell someone starting

- Collect work you admire before you write a line of the prompt.
- Judge the result as a viewer. Finding the cause is the agent's job.
- Change the system, then make the thing again from nothing.
- Keep the brief short. Put judgement in the skills, as questions to answer.
- Freeze what's right.
- Check your checks against something you know is bad.

The engine still makes films I wouldn't show anyone. But each time that happens there's a cause to find, and the next film starts from a better place.
