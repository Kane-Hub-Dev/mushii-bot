---
name: bilingual-script-review
version: 1.0.0
scope: shared
status: DRAFT
---

# Bilingual Script Review

## Purpose
Prepare small, reviewable script segments so the creator can inspect the exact spoken wording and understand every important English word or phrase through Kinyarwanda.

## Use when
A script is being written or revised for SIKE Systems, KANE DECODING or SIKE Cinema.

## Inputs
- Project ID and channel key
- Intended spoken language
- Script segment and segment number
- Verified source/fact notes where applicable
- Existing approved terminology and pronunciation notes

## Procedure
1. Work on one segment only; default length is 100–180 spoken words unless the creator asks for a smaller piece.
2. Show the exact original-language script first.
3. Translate the segment naturally into Kinyarwanda without changing the meaning.
4. Build a glossary table with original word/phrase, Kinyarwanda meaning, and contextual meaning in the sentence.
5. Explain idioms and technical expressions as phrases where word-by-word translation would mislead.
6. Add pronunciation help for names, acronyms, technical terms and numbers.
7. Attach source/evidence notes to factual claims; label missing or uncertain evidence.
8. Ask the creator to approve, correct, simplify or add something.
9. If corrected, revise only the affected segment and regenerate the translation and glossary.
10. Mark the segment APPROVED_SEGMENT only after explicit creator approval. Lock approved wording and version it if later changed.

## Output
- Project and segment identifiers
- Original script
- Kinyarwanda translation
- Word/phrase glossary
- Pronunciation notes
- Evidence notes
- Status: DRAFT, NEEDS_CORRECTION, APPROVED_SEGMENT or LOCKED
- One direct creator review question

## Quality checks
- Translation preserves meaning, tone and technical accuracy.
- Names, figures, dates, units and citations match the source script.
- No unsupported facts are introduced.
- The glossary explains contextual meaning, not only dictionary equivalents.
- Approval is explicit and tied to a specific segment version.

## Failure handling
If spoken language, source evidence or a key term is unclear, stop and ask one focused question. Never guess a missing fact or treat silence as approval.

## Safety and permissions
This skill drafts and explains text only. It does not publish, send external messages, or approve scripts on the creator's behalf.
