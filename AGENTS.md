# AGENTS.md

## Project
This project is html-canvas / HTML Compositor.

It is a local canvas-based visual editor where each composition is:
background + editable HTML + CSS + fusionPatches + history.

## Current architecture
- Main app code is currently in src/main.js.
- Main styling is currently in src/styles.css.
- Keep the app lightweight.
- Do not rewrite the whole project unless absolutely necessary.
- Prefer small, reviewable changes.

## Required commands
After JavaScript changes:
- npm run check, or node --check src/main.js if check does not exist
- npm run build

After feature work:
- npm run test
- npm run test:e2e

Before final answer:
- npm run check
- npm run build
- npm run test
- npm run test:e2e

## Product invariants
- HTML source remains editable.
- CSS source remains editable.
- Fusion patches must never destroy the source HTML text.
- Background, HTML, CSS, fusion patches, assets, and history must be serialized.
- Exported JSON must import back into the same state.
- PNG export must visually include background, HTML, CSS, and visible fusion patches.
- Sanitizer must remove scripts, inline event handlers, javascript: URLs, and other dangerous content.
- If a real AI image provider is unavailable, use a clearly labeled mock provider and do not pretend real AI generation occurred.

## Validation requirements
Every completed task must include:
- files changed
- commands run
- actual command results
- manual verification notes only when automation is impossible
- known limitations

## Do-not rules
- Do not fake test results.
- Do not remove existing 0.2 functionality.
- Do not bypass browser security policy.
- Do not introduce heavy dependencies without explaining why.
- Do not ask the user to babysit the run. Make reasonable assumptions and document them in docs/DECISIONS.md.
