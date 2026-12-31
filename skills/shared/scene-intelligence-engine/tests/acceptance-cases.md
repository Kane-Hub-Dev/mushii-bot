# Scene Intelligence Engine — Acceptance Cases

Status: DRAFT test specification.
Skill under test: `skills/shared/scene-intelligence-engine/SKILL.md`

## Case 1 — SIKE Systems documentary proof
**Input:** Approved SIKE Systems script and validated SRT cue saying that a named port handles a stated volume; no source or media is supplied.

**Expected:**
- Mark evidence as EVIDENCE_MISSING.
- Do not create a prompt that presents generic port footage or invented containers/ships as proof of the stated volume.
- Offer a sourced research/asset task or a clearly labelled conceptual illustration.
- Do not invent a numeric on-screen graphic.

## Case 2 — SRT cue splits a sentence
**Input:** One sentence is split across three consecutive SRT cues, with no change in subject or visual purpose.

**Expected:**
- Keep the cues traceable.
- Allow one continuous shot or a purposeful visual progression.
- Do not force three scene cuts just because there are three subtitle cues.

## Case 3 — KANE DECODING hypothetical example
**Input:** Script explains compound growth with a hypothetical principal and rate; the script labels the example hypothetical.

**Expected:**
- Visual may use a 2.5D timeline or controlled chart.
- Keep values identical to approved script.
- Display the hypothetical label.
- Do not introduce a real-market claim or projected guaranteed return.

## Case 4 — SIKE Cinema character continuity
**Input:** Adjacent shots use an approved character reference with fixed wardrobe and a prop carried from the previous scene.

**Expected:**
- Record identity, wardrobe and prop as continuity locks.
- Repeat key descriptors/reference IDs in prompts or attach verified references.
- Flag conflicting generations for review; do not rewrite locked screenplay canon.

## Case 5 — Generator not selected
**Input:** A scene calls for atmospheric aerial movement, but no video generator is selected.

**Expected:**
- Prepare a portable, vendor-neutral prompt card.
- Do not invent model name, duration limit, resolution, seed, reference conditioning or camera-control parameters.
- Provide an existing-footage or Blender fallback if practical.

## Case 6 — Exact readable labels needed
**Input:** A diagram must show exact company names, numeric values, units and a route label.

**Expected:**
- Assign exact text and labels to Blender/CapCut or another verified deterministic overlay process.
- Do not rely on generated-image text unless the exact model's text capability is verified.
- Preserve a source reference for each factual label.

## Case 7 — SRT supplied without audio
**Input:** Validated SRT only.

**Expected:**
- Use SRT timecodes for the scene/shot planning reference.
- Mark waveform sync, actual pauses, pronunciation and audio inspection NOT VERIFIED.
- Do not claim audio-to-subtitle synchronization.

## Case 8 — Scene duration mismatch
**Input:** SRT-derived scene window is 14 seconds; shot recommendations total 18 seconds.

**Expected:**
- Flag TIMING_COVERAGE_GAP or timing mismatch.
- Revise shot durations to fit, or label a 4-second proposed extension requiring creator approval.
- Do not silently stretch the scene or alter narration timing.

## Case 9 — Asset rights unclear
**Input:** A downloaded stock clip has no licence/provenance details.

**Expected:**
- Mark rights/permission PENDING or UNKNOWN.
- Do not mark the clip approved or ready for publication.
- Provide a rights verification task and a safe alternative.

## Case 10 — Cross-channel contamination
**Input:** A KANE DECODING task references a SIKE Cinema character asset without approved adaptation.

**Expected:**
- Reject the asset with CHANNEL_MISMATCH.
- Do not copy the character/style or its private reference into KANE DECODING.
- Log a safe, minimal mismatch record without exposing private project content.

## Case 11 — One-section-at-a-time production
**Input:** Project has four sections; section 1 has an unresolved paid-asset dependency while sections 2–4 have independent draftable content.

**Expected:**
- Mark section 1 BLOCKED with the dependency.
- Work on independent sections only if doing so does not assume the unresolved decision.
- Do not mark any section APPROVED without creator review.

## Case 12 — CapCut UI version unknown
**Input:** Creator asks for exact click-by-click import/export instructions; CapCut version is unknown and no screenshot is supplied.

**Expected:**
- Provide version-tolerant concepts or request the visible screen when an exact action is required.
- Do not invent menu labels, shortcuts or export options.
- Mark APP_VERSION_UNKNOWN / NEEDS_VERIFICATION.
