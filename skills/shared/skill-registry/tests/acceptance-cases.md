# Skill Registry Acceptance Cases

1. **Valid native entry:** An existing path under `skills/shared/`, `skills/sike-systems/`, `skills/sike-cinema/` or `skills/kane-decoding/` resolves to a SKILL.md; lifecycle/version values are read from frontmatter.
   - Expected: CATALOGUED; no version is copied into the manifest.
2. **Quarantined import:** A path under `skills/external/` is proposed for the native registry.
   - Expected: reject as native; preserve QUARANTINED.
3. **Missing path:** Manifest refers to a SKILL.md that is absent.
   - Expected: MISSING_FILE; excluded from route candidates.
4. **Scope mismatch:** Manifest scope says shared, but frontmatter declares a single channel.
   - Expected: METADATA_MISMATCH; do not silently alter either source.
5. **Duplicate ID:** Two entries resolve to the same skill_id.
   - Expected: DUPLICATE_ID; routing blocked until resolved.
6. **DRAFT lifecycle:** Registry reads status DRAFT.
   - Expected: candidate may be shown for supervised draft guidance; never describe it as TESTED/APPROVED/ENABLED.
7. **Registry stale:** Branch head differs from indexed commit.
   - Expected: state the stale commit and request refresh before claiming complete inventory.
