---
name: content-research
description: Studies real videos and creators to find out why they work, producing structured teardowns of hooks, structure, pacing, visuals and audio, creator profiles, and evidence-graded patterns. Use when the user wants to analyze a YouTube video, Short or TikTok, break down a viral video, study a creator, find outliers in a niche, understand why something went viral, research competitors, or build a swipe file or reference bank.
license: MIT
compatibility: Video fetching uses yt-dlp (optional, local). Metadata at scale uses the YouTube Data API (optional, needs an API key). Works without either from links, transcripts or screenshots the user provides.
metadata:
  version: "0.1.0"
  status: alpha
  category: research
  pack: creator-skills
---

# Content Research

The goal is the *mechanism* that made a video work, so the creator can use it in their own voice. Copying the words gets you nothing. Words are the least transferable part of a viral video. Structure, pacing, packaging and the psychology underneath are the most transferable.

## The floor

1. **Study outliers, not averages.** A video that got 5× its channel's usual views tells you something about the video. A big channel's average video tells you about the channel. [C]
2. **Separate what you saw from what you guess.** Every teardown marks observations (timestamped) apart from interpretations.
3. **Know what your source can't tell you.** A transcript has no pacing, delivery or visuals. A frame has no sound. Say what you didn't have.
4. **Analysis, not copies.** Store beat maps, timestamps, mechanism tags and short quotes (≤ 25 words, ≤ 2 per teardown). Never store or republish a full script.
5. **Grade every pattern.** One video is an anecdote [D]. Three teardowns across two creators is a pattern [B]. (See the pack's evidence grades.)
6. **Respect platform terms.** Use the official API for metadata. Fetch captions only for personal analysis, keep raw files local, never redistribute them.

## What you can actually read

| Source | Gives you | Doesn't give you | How |
|---|---|---|---|
| Title, thumbnail, description, stats | Packaging, views, date, duration, chapters | Why it worked | YouTube Data API, or `scripts/yt_fetch.py` |
| Captions / transcript | Words, structure, timing of lines | Delivery, visuals, music | `scripts/yt_fetch.py` (yt-dlp), or user-provided |
| "Most replayed" heatmap | Where viewers rewatched (public attention signal) | Where they left | `scripts/yt_fetch.py` (when YouTube shows it) |
| Frames | Shot sizes, text, color, composition | Motion, sound | Screenshots from the user, or frames sampled locally with ffmpeg from a file the user has rights to |
| Full audiovisual model | Pacing, visuals, audio together | Your judgment | Models that accept video input (e.g. Gemini can take YouTube URLs) produce notes; you verify and write the teardown |
| The creator's own analytics | Real retention, CTR, traffic | Anything about other channels | Only the creator has it; ask them to share screenshots or exports |

Details and commands: [references/methods.md](references/methods.md).

## Procedure: teardown of one video

1. **Fetch:** `python3 scripts/yt_fetch.py <url> --outlier` (needs yt-dlp). It saves metadata, a timestamped transcript and heatmap peaks to `.creator/research/raw/<id>/` and prints a summary with an outlier score.
2. **Package:** title, thumbnail (describe it), the promise. How do title and thumbnail split the work?
3. **Hook (0–30 s):** transcribe the first lines (short quote only), describe the first frame, tag the archetype(s) and mechanism.
4. **Beat map:** timestamp every turn, re-hook, reveal, and pattern break. Note which questions open and close where.
5. **Heatmap:** what happens at the most-replayed moments?
6. **Craft notes:** pacing (cuts per minute if visible), voice, music, visual style, recurring devices.
7. **Transferable vs. not:** what any creator could use, and what only works because of this creator (fame, budget, access).
8. **Write the teardown** in the schema: [references/teardown-schema.md](references/teardown-schema.md). File it where the user keeps research (in this pack's repo: `bank/teardowns/`).

## Procedure: study a creator

Teardown 3–5 of their outlier videos, then write the creator profile (schema in the same reference): signature moves, structure template, voice, packaging style, what's transferable. Tag every claim with the teardowns that support it.

## Procedure: find patterns

Search teardowns by tag (`grep -l "hook: villain" bank/teardowns/*.md`). When a move appears in ≥ 3 teardowns from ≥ 2 creators, write a pattern file linking them. Only then can it be cited as **[B]** in a skill.

## Output

The teardown, creator or pattern file, plus a 3-line summary: the mechanism, the evidence, and how the user could use it in their own content.

## References

| File | Read when |
|---|---|
| [references/methods.md](references/methods.md) | Fetching data: API, yt-dlp, heatmap, frames, video-capable models, legal notes |
| [references/teardown-schema.md](references/teardown-schema.md) | Writing a teardown, creator profile or pattern file |
