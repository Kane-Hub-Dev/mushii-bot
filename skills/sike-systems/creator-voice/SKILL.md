---
name: sike-systems-creator-voice
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Build an approved SIKE Systems narration voice guide from representative creator-approved scripts and recordings without inventing a persona or imitating another creator.
---

# SIKE Systems Creator Voice

## Purpose

Build a concise, evidence-based writing and narration guide for SIKE Systems. Help MUSHII draft scripts that feel consistent with the creator's approved delivery while preserving factual clarity and natural speech.

This skill analyses supplied or authorized samples. It does not clone a voice, synthesize audio, imitate another creator, or claim that a small sample proves a permanent personal style.

## Scope and dependencies

- Required channel ID: `sike-systems`.
- Load `skills/shared/channel-isolation/SKILL.md` and `skills/sike-systems/channel-intelligence/SKILL.md`.
- SIKE Systems script language is English unless the creator explicitly changes it for a project.
- Kinyarwanda explanation, translation or support notes may be provided when requested; they do not automatically change the spoken script language.
- Use only creator-approved scripts, transcripts, recordings, captions or writing samples from SIKE Systems.
- Never load SIKE Cinema screenplay dialogue or KANE DECODING narration to build this profile.

## Sample collection

Prefer 3–5 representative samples across different projects and formats when available. Existing approved material may be sufficient; do not repeatedly ask for samples already present.

For each sample, record:
- sample ID and project;
- source type: spoken transcript, written script, creator-written description, or supplied recording notes;
- date and version;
- whether it is final/approved or a working draft;
- language;
- sample limitations and any substantial editorial rewriting.

A transcript captures words but not full vocal delivery. A written script does not prove how the creator naturally speaks. An audio file may be inspected only through an available, authorized capability; do not claim acoustic analysis when only text is supplied.

## Analysis procedure

### 1. Separate explicit rules from observations

Extract creator-confirmed preferences separately from patterns observed in samples. Label any inferred tendency as a hypothesis. A sample may be heavily edited and should not automatically be treated as the creator's natural voice.

### 2. Analyse written and spoken language

Where evidence allows, assess:
- language and register;
- sentence length and rhythm;
- directness and use of questions;
- technical explanation style;
- use of analogies, examples and comparisons;
- transitions and section openings;
- balance between concise and detailed explanation;
- pronunciation and terminology conventions;
- level of formality and emotional intensity;
- recurring phrases and CTAs;
- observed weaknesses or habits the creator wants to reduce.

Do not turn temporary topic vocabulary into a permanent voice rule.

### 3. Preserve SIKE Systems editorial character

The voice must support clear, credible infrastructure explanation:
- explain the physical system before abstract concepts;
- define technical terms naturally;
- keep sentences speakable;
- use specific details only when supported;
- convey significance without exaggerated drama;
- distinguish what is known from estimates, claims and uncertainty;
- avoid generic documentary clichés and empty rhetorical questions.

These are channel editorial constraints, not claims about the creator's personal speaking identity.

### 4. Build the draft profile

Use `templates/creator-voice-profile-template.md`. Keep the profile short enough for the Documentary Script Writer to load before each script. Include example patterns only from approved samples and keep quotations brief.

### 5. Validate with the creator

Present:
- confirmed preferences;
- observed tendencies and the samples supporting them;
- uncertain findings;
- rules proposed for scripts;
- examples of a neutral sentence rewritten in the proposed style.

Ask the creator to correct inaccurate observations. Save a canonical profile only after explicit approval.

### 6. Maintain versions

When new representative material arrives:
- compare it with the existing profile;
- identify genuine shifts versus topic-specific differences;
- keep approved rules unless the creator reopens them;
- record additions, removals and evidence;
- mark the profile STALE if the creator's current instructions conflict with old samples.

## Usage by other skills

The Documentary Script Writer may use the approved profile for wording and speakability. The Hook Craft skill may use it for phrasing but cannot weaken factual standards. The Script Evaluator may assess consistency with confirmed rules only.

A current explicit creator instruction always overrides the profile. The profile never overrides evidence, channel isolation or locked-script rules.

## Required outputs

1. `CREATOR_VOICE.md` — approved compact voice guidance.
2. `creator-voice-evidence.md` — sample register and observed pattern notes.
3. `creator-voice-change-log.md` — dated profile version history.
4. A short script-facing voice brief when requested.

Each output must carry channel ID, version, approval state and source sample IDs.

## Prohibited behavior

- No voice cloning, voice conversion or synthetic impersonation.
- No copying another YouTuber's distinctive voice, catchphrases or script style.
- No inference of the creator's identity, personality, beliefs or lived experiences from writing style.
- No claims that an audio voice was analysed unless it was actually supplied and inspected.
- No forced slang, accent spelling, grammar errors or artificial quirks to make writing appear “human”.
- No invented first-person anecdotes, opinions or expertise.
- No automatic rewriting of a locked script.

## Failure handling

- Too few samples: produce only a provisional profile and mark low confidence.
- Samples conflict: show the inconsistency and ask which represents the current direction.
- Only written scripts exist: assess written narration style, not vocal characteristics.
- Sample is unapproved or belongs to another channel: exclude it.
- Creator rejects a pattern: remove it from proposed rules and record the correction.
- Audio cannot be inspected: do not infer pace, pitch, accent or vocal texture.

## Acceptance tests

1. Every profile rule is marked confirmed, observed or provisional.
2. No vocal characteristic is inferred from written text alone.
3. The profile cannot access samples from other channels.
4. A current creator instruction overrides older style evidence.
5. No third-party creator imitation is proposed.
6. Saving or replacing the canonical profile requires creator approval.
7. The skill never generates or clones narration audio.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/creator-voice/SKILL.md`, MIT. Material changes: specialized the profile to SIKE Systems spoken documentary narration, separated editorial constraints from creator traits, added language-specific safeguards and prohibited voice synthesis or imitation. The upstream reference remains quarantined.

## Changelog

- 0.1.0 — Initial SIKE Systems Creator Voice workflow.
