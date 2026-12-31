---
name: sike-cinema-cinematography-director
version: 0.1.0
status: DRAFT
channel: sike-cinema
description: Translate approved P05 cinematic intent into shot language, camera, lens, composition, movement, lighting and visual transitions without changing the locked story.
---

# SIKE Cinema Cinematography Director

## Purpose

Develop the cinematographic layer for approved SIKE Cinema scenes. Turn P05's directing and continuity decisions into precise, repeatable shot specifications that can be used by P06 prompt engineering, Blender planning and the editing workflow.

This is a specialist companion to P05. It cannot change P03 story/runtime or P05's approved cut structure.

## Required inputs

- Master Film ID and creator-approved P03 master.
- Approved P04 references.
- P05 directing/continuity blueprint and exact timecodes.
- Scene emotional intent and visual point of view.
- Verified generator capabilities when model-specific prompts are requested.
- Blender/camera/reference specifications only when supplied or verified.

## Cinematography procedure

For each shot:
1. Identify whose experience the audience occupies and what the shot must communicate.
2. Select shot size, camera height/angle, lens/look, focus/depth, composition and movement based on narrative function.
3. Define subject placement, screen direction, eyelines, foreground/background relationships and negative space.
4. Specify lighting source, direction, quality, contrast, color temperature and continuity with neighboring shots.
5. Describe motion with a clear beginning/end state and practical duration.
6. Match framing and camera behavior to character emotion and physical geography.
7. Define visual transitions and match cuts only where the next shot's composition supports them.
8. Record continuity anchors and allowed variation.
9. Check that every choice is producible with the creator's verified tools and reference assets.
10. Return the shot card for review without changing the locked screenplay.

## Cinematography vocabulary

Use clear, consistent production language:
- shot scale: extreme wide, wide, medium, close-up, extreme close-up, insert;
- camera angle: eye-level, low, high, overhead, profile, subjective/POV;
- movement: locked-off, pan, tilt, dolly, tracking, crane, handheld, orbit, push-in, pull-out;
- lens/look: focal-length intent and distortion/depth characteristics, not unsupported exact hardware;
- focus: deep focus, shallow focus, rack focus;
- composition: rule of thirds, centered/symmetry, leading lines, layered foreground, negative space;
- light: key/fill/rim, motivated practicals, silhouette, soft/hard source, backlight.

Avoid selecting a camera move only because it sounds cinematic. Every movement must serve story, reveal information or change emotional distance.

## Required shot card

Use `templates/cinematography-shot-card-template.md`. Include:
- project, cut, child-unit and shot IDs;
- exact P05 timing;
- narrative POV and intention;
- shot size/angle/lens-look;
- composition and subject position;
- camera movement and duration;
- focus/depth and lighting;
- palette and continuity anchors;
- start/end state;
- generator/Blender feasibility status;
- prompt handoff and creator approval.

## Guardrails

- Do not invent a camera/lens capability in Google Flow or any other generator.
- Do not imply a generated shot is real footage.
- Do not reverse screen direction, geography or eyelines without P05 approval.
- Do not exceed P06's 10-second maximum per generation operation.
- Do not change scene order, runtime, story action or locked IDs.
- Avoid gratuitous camera movement, fake focus pulls and inconsistent light.

## Handoff

Pass reviewed shot cards to `skills/sike-cinema/p06-google-flow-prompt-engineer/SKILL.md` and the Visual Production Director. The shared visual-production system may arrange approved cards into creator-friendly sections; this skill owns only cinematography intent.

## Acceptance tests

1. Every camera choice has a stated narrative/visual purpose.
2. Shot timing matches the P05 child unit.
3. Screen direction, eyeline and geography remain continuous.
4. Camera/lens controls are described as verified or unverified.
5. No P03/P05 lock is changed.
6. Each operation remains within the 10-second cap.
7. A neutral locked-off option is available when movement adds no value.

## Provenance

MUSHII-native specialist module for SIKE FILMS P05/P06, aligned to the original V5.0 prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html. It adds a cinematography specification layer without replacing canonical prompt text.

## Changelog

- 0.1.0 — Initial SIKE Cinema cinematography planning skill.
