---
name: kane-decoding-2d-visual-director
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Design clean flat 2D finance explainer scenes from approved scripts and creator-returned SRT, with source-accurate diagrams, charts, typography and motion.
---

# KANE DECODING 2D Visual Director

## Purpose

Create clear, premium flat-2D explainer visuals that make finance understandable without relying on 2.5D depth, photorealistic AI imagery or decorative 3D objects. The visual language should feel like a polished educational motion-graphics channel: precise diagrams, animated shapes, typography, icons, timelines, charts and controlled transitions.

This skill creates a production specification and, when a separately installed local renderer is available, may prepare source files for that renderer. It does not claim to render, edit CapCut, upload or publish.

## Required inputs

- channel_id = kane-decoding;
- project_id and deliverable_id;
- creator-approved script and exact script version;
- creator-returned SRT and validated cue timing;
- approved financial research dossier, data ledger and claim IDs;
- source references for all factual values and on-screen statements;
- approved brand palette, typography and visual reference, or clearly marked defaults;
- CapCut Desktop version only when exact UI steps are required.

The creator independently runs Gemini Flash TTS or records narration and returns the SRT. Do not assume MUSHII generates voice audio. SRT is the timing reference until actual audio is supplied and inspected.

## Core 2D visual language

Prefer:
- flat vector shapes and clean line art;
- simple character/icon illustrations only when they improve explanation;
- money-flow diagrams with explicit payer, receiver, amount, fee and timing;
- animated bars, line charts and dot plots using verified data;
- timelines, process maps and cause/effect diagrams;
- balance-sheet blocks and cash-flow maps;
- formula builds with variables and units;
- kinetic typography for definitions and key takeaways;
- simple maps and labelled system diagrams.

Avoid:
- 2.5D parallax as the default;
- 3D coins, glossy banknotes and generic financial stock imagery;
- fake dashboards, fake trading screens and fabricated market tickers;
- decorative motion that does not teach;
- tiny labels or crowded slides;
- generated text for exact numbers, formulas, names or legal disclaimers when deterministic overlays are available.

## Design system

For every project define:
- canvas: 1920×1080 landscape by default, unless the creator selects another format;
- grid: consistent margins, alignment and spacing;
- type scale: headline, body, labels, data labels and footnotes;
- color tokens: background, primary, secondary, positive, negative, neutral and caution;
- stroke weights, corner radii and icon style;
- chart rules and source-footnote placement;
- motion vocabulary: reveal, draw, move, count-up, transform, highlight and settle;
- transition rules and safe areas.

Do not assume the creator's channel palette if no approved style guide exists. Propose a draft palette for approval.

## SRT-to-scene method

1. Preserve every SRT cue ID, start/end time and exact caption text.
2. Group cues by one learning beat, not by arbitrary fixed duration.
3. Identify the viewer question, concept and one-sentence takeaway.
4. Map every factual claim and number to the financial claim/data ledger.
5. Select one primary 2D visual grammar per scene.
6. Write the on-screen copy exactly, including units, date and caveat.
7. Plan motion beats inside the SRT scene window, allowing visual holds for complex concepts.
8. Preserve narration; flag script/SRT mismatch for creator review.
9. If a cue has no useful visual, document why rather than inventing an illustration.

## Chart and finance integrity

For every chart or numeric comparison record:
- source ID and direct source URL;
- observation date or period;
- metric and unit;
- currency and jurisdiction where relevant;
- calculation method and assumptions;
- axis baseline, scale and comparison basis;
- whether the data is historical, current, estimated or hypothetical.

Never invent returns, yields, interest rates, market prices, inflation, fees, tax rates, statistics or forecast values. Clearly label hypothetical examples in narration and on screen. A hypothetical illustration must not resemble an observed investment result. Do not use a truncated axis to exaggerate a movement. Distinguish nominal from real values and revenue from profit, cash flow and wealth.

## Scene card contract

Each scene card contains:
- scene_id and exact SRT cue IDs;
- start/end timecode and duration;
- narration reference;
- learning objective and viewer takeaway;
- visual type: FLOW, TIMELINE, COMPARISON, DATA_CHART, FORMULA, BALANCE_SHEET, PROCESS_MAP, ICON_SEQUENCE, KINETIC_TYPE or VERIFIED_MEDIA;
- layout grid and object IDs;
- vector object description and layer order;
- exact on-screen wording, number, unit and source ID;
- animation beats and timing;
- transition in/out;
- accessibility, contrast and readability notes;
- asset status, licence and production method;
- creator approval state.

## Optional renderer strategy

Primary handoff remains editable 2D graphics and CapCut Desktop. Where a local rendering environment is installed and verified:
- Manim Community Edition may be used for formula builds, mathematical relationships, graph transformations and mechanism demonstrations. It is a Python animation engine with a CLI rendering workflow; do not assume it is installed on Enzonic or the creator's computer.
- Remotion may be evaluated for reusable React-based 2D compositions and programmatic MP4 rendering. Check the current license eligibility before using it commercially or embedding automated rendering in a service.
- SVG/HTML/CSS animations may be prepared as portable vector overlays where the creator's editing workflow supports them.

Never add Python, Manim, Remotion or rendering dependencies to the production bot simply because a scene could benefit from them. Keep renderers optional, isolated and desktop-first until hardware, installation, licensing and test renders are verified.

## CapCut handoff

Provide a scene-by-scene edit plan with:
- narration track and original SRT;
- vector/graphic overlay assets;
- exact text and chart labels;
- music, ambience and SFX as separate logical tracks;
- animation and transition instructions;
- asset filenames only when actually known;
- missing asset list and creator actions.

CapCut Desktop remains the creator's editor. Do not claim that MUSHII has imported, edited, rendered or exported the project.

## Quality gates

- Every financial claim and displayed value traces to the approved ledger.
- Every SRT cue is mapped or explicitly dispositioned.
- Every visual has one clear teaching purpose.
- Numbers and labels are deterministic, legible and exact.
- Hypothetical examples are labelled.
- No misleading financial interface or fabricated performance.
- No personalized investment recommendation.
- Audio sync is NOT VERIFIED unless actual audio is supplied and inspected.
- The creator approves the scene blueprint before it is locked.

## Changelog

- 0.1.0 — Initial flat-2D finance explainer direction. Optional Manim/Remotion evaluation is separated from the core CapCut workflow.
