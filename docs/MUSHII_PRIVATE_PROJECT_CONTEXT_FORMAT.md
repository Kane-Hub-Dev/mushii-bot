# MUSHII Private Project Context Format

Status: DRAFT — feature branch only
Purpose: register the creator-approved narration script and the references needed for channel-aware SRT scene planning.

## Workflow

1. Complete and lock the script with MUSHII.
2. Create a JSON file using the schema below and include the complete, final spoken narration in `approvedScriptText`.
3. Attach that JSON file in the private owner chat and send:
   `.studio context <channel_id> <project_id>`
4. Check the saved record:
   `.studio status <channel_id> <project_id>`
5. Read the script and verify every reference ID, URL, date and claim note.
6. Approve the exact stored version:
   `.studio approve-context <channel_id> <project_id> <version>`
7. After independently generating narration in Gemini Flash TTS and receiving the SRT, upload it:
   `.srt <channel_id> <project_id>`
8. Request scene planning:
   `.srt scenes <channel_id> <project_id> [srt-version]`
9. Review the saved visual plan:
   `.srt scene-status <channel_id> <project_id> [scene-version]`
10. Approve that exact scene plan only after reviewing it:
    `.srt approve-scenes <channel_id> <project_id> <scene-version>`

The `.studio context` command stores a new context as DRAFT; uploading a JSON file does not approve the script. The separate approval command is required. The `.srt scenes` command can call the selected paid AI provider, so invoke it only when ready. If no provider is configured, it reports that no model request was made.

## Common schema

```json
{
  "schemaVersion": 1,
  "channelId": "sike-systems",
  "projectId": "port-rail-explainer-001",
  "title": "How the Port Connects to the Inland Rail Network",
  "scriptVersion": "script-v03",
  "approvedScriptText": "Paste the complete final spoken narration here.",
  "language": "English",
  "approvedStyleGuide": "Use the approved SIKE Systems documentary style.",
  "evidenceReferences": [
    {
      "id": "EV-01",
      "label": "Official port authority source",
      "sourceUrl": "https://official.example/source",
      "publicationDate": "2026-12-01",
      "claimSupported": "The specific claim this source supports.",
      "rightsStatus": "Reference only",
      "verifiedByCreator": true
    }
  ],
  "dataReferences": [],
  "continuityReferences": [],
  "allowedCanonSceneIds": [],
  "sourceNotes": "Optional provenance or limitations."
}
```

Replace all example content and example domains with verified project details. Never leave placeholder URLs or unsupported claims in an approved context.

## SIKE Systems

- `channelId` must be `sike-systems`.
- Supply the full approved English narration in `approvedScriptText`.
- Supply at least one evidence reference. Each reference ID must be unique within its list.
- Use original source URLs with HTTPS and explain exactly which claim each source supports.
- Add data references for any numerical data intended for charts or graphics.
- AI-generated or conceptual visuals must be marked illustrative in the returned plan; never present them as proof of a named real facility or event.

## SIKE Cinema

- `channelId` must be `sike-cinema`.
- Supply the exact approved narration version, with a `scriptVersion` tied to the locked P03 master.
- Supply the complete allowlist of approved screenplay scene IDs in `allowedCanonSceneIds` (for example, `P03-SC-01`).
- Supply continuity reference objects with unique IDs in `continuityReferences`.
- Keep character, wardrobe, prop, location, lighting, geography and chronology facts in the approved continuity material.
- The scene validator will block Cinema output without an approved screenplay scene allowlist and continuity references for continuity-sensitive shots.

## KANE DECODING

- `channelId` must be `kane-decoding`.
- Supply the exact approved narration version.
- Add source-backed data references for any market numbers, rates, fees, dates, returns or statistics that may appear in data visualizations.
- Hypothetical examples must be visibly labelled as hypothetical/illustrative. Never invent returns or imply a guaranteed outcome.
- Use `approvedStyleGuide` for the approved 2.5D identity.

## Reference object fields

Required:
- `id`: unique stable reference ID used by the scene plan validator.
- `label`: short readable title; may be omitted and defaults to the ID.

Optional:
- `sourceUrl`: HTTPS URL for the original source.
- `publicationDate`: source publication or data date.
- `claimSupported`: what this reference substantiates.
- `rightsStatus`: usage/licence notes.
- `verifiedByCreator`: creator's source-check flag.

Use `evidenceReferences` for factual claims, `dataReferences` for datasets/figures, and `continuityReferences` for approved Cinema canon/visual references.

## Versioning and approval

- Each upload creates a new immutable private context version.
- Approval creates a new immutable approved version referencing the submitted draft.
- The current approved context is the latest approved context version, not necessarily the most recently uploaded draft.
- Scene plans record the exact context version and SRT version they were generated from.
- Scene-plan approval is blocked if a newer SRT or approved context has replaced either input.
- Project context, scripts, URLs, SRTs and scene plans are stored in the Git-ignored private server project workspace; they are not committed to GitHub.

## Limits

- JSON upload maximum: 1 MB.
- Project ID: 2–64 letters, digits, dots, underscores or hyphens.
- Script text maximum: 500,000 characters.
- Each reference list maximum: 300 entries.
- Context version retention maximum: 50 versions per project.
- Only the three known channel IDs are accepted.

## Privacy and operational boundaries

- Send context JSON only in the owner's private WhatsApp chat with MUSHII.
- Never put API keys, provider secrets, passwords or private tokens in this JSON.
- Uploading or approving a context does not make an AI call.
- Scene generation may send the approved script/SRT and selected reference manifest to the explicitly configured provider. Review the provider and its data policy before use.
- This workflow does not generate Gemini Flash TTS audio, edit CapCut, export, upload or publish.
