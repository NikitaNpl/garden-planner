# Garden Engine PoC — agent instructions

Read docs/product/MVP_SCOPE.md, docs/technical/GARDEN_ENGINE_POC.md and docs/adr/ADR-001-GRAPHICS-ENGINE.md before changes. Work on one POC issue at a time; preserve requirement IDs. Use Russian for user-facing copy and English for identifiers. Keep domain pure TypeScript, integer centimeters, XZ mapping in renderer only; camera must never mutate layout. No backend, database, auth or physics in PoC. Use Three.js/R3F/Drei; do not introduce new dependencies without justification. Prefer small changes and tests; do not overwrite unrelated work. Run npm run lint, npm test, npm run build and relevant E2E; report actual results and blockers, never claim unrun tests passed. Do not commit secrets, generated output or node_modules. Do not push or commit without user instruction. Document assumptions, mobile limitations and changes to architecture. POC-01 is foundation only; placement and nested scenes are later issues.

## Code Review Rules

### Coordinates and camera

- Flag changes that store fractional centimeters or renderer coordinates in the domain. The domain uses integer `xCm`/`yCm`; the renderer maps them to world X/Z in meters. A pick on the same logical cell must produce the same coordinates at different camera azimuths (POC-02, FR-014).
- Flag camera or gesture changes that modify the layout, or allow orbit, pan, pinch or a cancelled pointer gesture to place or move an object. Identify which mouse or touch interaction can trigger the regression (POC-03, FR-020/021/025/067–070).

### Object editing

- For placement, move, rotate and resize, check the candidate's rotated footprint against the active space bounds and incompatible objects. Flag checks that fail on a non-square footprint rotated by 90°, mistake edge contact for overlap, or include the object being edited in its own collision check. Keep stored dimensions unrotated and apply the existing compatibility rules (POC-04, FR-014–019).
- Flag invalid edits that change the committed layout. Check that the preview and the commit validate the same candidate and that cancelling or rejecting an edit preserves the previous object (POC-04).

For each finding, cite the affected rule or requirement, the triggering case and its observable impact. Apply rules only to behavior affected by the diff. Use `docs/technical/GARDEN_ENGINE_POC.md` for the agreed scope and the requirement IDs in `docs/product/MVP_SCOPE.md`.
