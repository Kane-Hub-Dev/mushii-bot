---
name: pdf-packager
version: 1.0.0
scope: shared
status: DRAFT
---

# Approved Script PDF Packager

## Purpose
Create a versioned PDF packet for each video after the final script and included translations/glossary have been approved.

## Use when
The project status is FINAL_SCRIPT_APPROVED.

## Inputs
- Project ID, channel key, title and version
- Final approved script segments
- Kinyarwanda translation
- Glossary and pronunciation guide
- Source/evidence notes where relevant
- Character/scene notes for SIKE Cinema
- Approval record

## Procedure
1. Verify that every segment is explicitly approved and locked.
2. Check that the assembled script matches the approved segment versions.
3. Add channel/project metadata and version number.
4. Include the final script, Kinyarwanda translation, glossary, pronunciation guide and relevant source/continuity notes.
5. Include approval status and revision history.
6. Generate the PDF and retain an editable source document.
7. Re-open the generated PDF and verify page order, text, tables, special characters and links.
8. Mark PDF_READY only after the generated file passes inspection.

## Output
A PDF and editable source with a stable project/version filename.

## Quality checks
- No draft or unapproved wording appears in the final PDF.
- No missing pages, clipped tables or broken special characters.
- Sources and approvals are represented accurately.
- File name includes channel, project ID and version.

## Failure handling
If any segment is unapproved or a file cannot be verified, stop and report what is missing. Do not label an incomplete file final.

## Safety and permissions
This skill packages approved material only. It does not publish or share files externally.
