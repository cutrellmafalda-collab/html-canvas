# Decisions

## 2026-06-29: Project Root For AGENTS.md

The user asked to create or update `AGENTS.md` in the project root. The active project for this work is the `html-canvas` plugin source directory:

```text
C:\Users\Administrator\plugins\html-canvas
```

So `AGENTS.md` was created there.

## 2026-06-29: JSDOM For Lightweight E2E

The e2e requirement asks for realistic DOM and click behavior without Playwright, Cypress, or any browser automation framework. Node.js does not provide browser DOM APIs such as `document.querySelector`, event dispatch, `localStorage`, or DOM mutation behavior.

`jsdom` was added as a dev dependency to provide the smallest practical DOM/event simulation layer for `scripts/e2e.js`. The test still fetches the running local app at:

```text
http://127.0.0.1:43231/
```

Then it loads and evaluates the app script inside JSDOM to verify DOM mount, click selection, fusion patch overlay, HTML sync, and export shape without controlling a real browser.

## 2026-06-29: Puppeteer For CI Browser E2E

The browser e2e mode uses Puppeteer because JSDOM cannot validate real CSS layout, visibility, canvas/browser rendering behavior, or computed styles. The default command remains lightweight:

```text
npm run test:e2e
```

That default runs the existing JSDOM fallback. CI or explicit browser validation can opt in with:

```text
CI_MODE=true npm run test:e2e
```

Puppeteer is declared as a dev dependency. The local Windows machine already has Chrome at:

```text
C:\Users\Administrator\AppData\Local\google\Chrome\Application\chrome.exe
```

The e2e script prefers that executable when Puppeteer's bundled browser is not installed. During local setup, an interrupted npm install left an empty locked `node_modules\puppeteer` directory, so package-lock was updated without touching that directory. Normal clean installs should install `puppeteer` directly; this local machine can use `PUPPETEER_RESOLVE_FROM` for a temporary runtime package if the stale directory remains locked.

## 2026-06-29: Render Fingerprint Inputs

`renderFingerprint` is computed from the render-determining fields only: background asset identity, HTML source, CSS source, fusion patch queue, and layout metadata. The fusion patch queue includes deterministic object keys and the effective stack order. This means changing the patch order changes the fingerprint, because order affects the visual render.

Imports are represented by the existing state migration path. If a loaded artboard includes a fingerprint and the recomputed fingerprint differs, the app emits a warning and still loads the document.

## 2026-06-29: Mock AI Compositor API

`src/ai/compositorAPI.js` defines the provider-neutral AI compositor API as mock-only JavaScript. It does not call or imply a real AI provider. The mock returns deterministic asset and patch IDs so tests and future integrations can reason about the API shape without network access.

## 2026-06-30: Execution Graph Layer

The execution graph is implemented as an independent core layer under `src/core/execution/`. It does not replace the current UI history or mutation behavior and does not change the export/import schema.

Linear mutation logs can be converted into a graph with one root node and one child node per mutation, preserving order through parent/child links. Replay is reducer-driven: the built-in reducer supports simple `set`, `merge`, `append`, `delete`, and `replaceState` mutations for tests and future integrations, while callers can provide a custom reducer for the existing mutation system later.

Branching is represented by multiple children from the same parent node. Replay APIs operate by node id so callers can replay the main path, a partial path, or a branch without mutating the original graph.

## 2026-06-30: Mock AI Planner Layer

`src/ai/planner.js` is a deterministic mock planner. It maps a small set of natural-language prompts to serializable planner graph nodes, then exposes `toExecutionGraph()` to convert that planner graph into the existing Map-backed execution graph for replay.

The planner does not call a real AI provider and does not touch UI or export/import schema. Replay support for planner mutations is limited to `background_change`, `html_edit`, and `patch_create`, which are interpreted by the existing reducer as state updates.

## 2026-06-30: Converged Runtime Layer

`src/core/system/convergedRuntime.js` is a thin orchestration layer over the existing planner, execution graph, replay, and render fingerprint modules. It does not introduce UI behavior or change export/import schema.

The runtime accepts prompts, mutation logs, or execution graphs and normalizes all of them into the same path: execution graph -> replayed document state -> fingerprinted export. Its analysis output is intentionally derived from existing state and graph data so it stays explainable and deterministic.

## 2026-06-30: Product Runtime API

`src/api/cowartRuntimeAPI.js` is the product-facing API surface. It delegates to `ConvergedRuntime` for prompt, edit, export, and workspace operations. The API does not import UI modules or directly call lower-level planner, graph, mutation, replay, or export helpers.

Product edits are represented internally as runtime mutations, so edited documents still enter the graph and replay pipeline without changing the exported document schema.

## 2026-06-30: Product Shell Layer

The product shell introduces `VisualWorkflow`, `WorkspaceManager`, `visualDSL`, and provider abstractions above the runtime kernel. These modules do not import UI code.

`CowartRuntimeAPI` is now the product-facing runtime API and exposes only `runPrompt`, `edit`, `export`, and `openWorkspace`. It keeps graph, replay, and mutation details behind the API boundary while still delegating all state changes to `ConvergedRuntime`.

`VisualWorkflow` uses `CowartRuntimeAPI` for create, edit, refine, regenerate, and export operations. `WorkspaceManager` only manages product canvas records, and `MockProvider` is the default deterministic provider. `OpenAIProvider` exists only as a future slot and intentionally throws if called.

## 2026-06-30: Phase 12 Product Materialization

The main UI now exposes the existing HTML compositor as a product surface instead of only a runtime demo. The visible artboard is the `cowart-html` shape equivalent: it serializes HTML, CSS, background, fusion patches, history, mode, and metadata.

The UI keeps using the existing editor flow for inline DOM editing and source editing. Product workflow create/edit is connected through `VisualWorkflow`, which delegates to `CowartRuntimeAPI`; the legacy export buttons still export the same artboard document schema.

Fusion patches remain mock provider results. They are visible overlays with editable name/prompt/status metadata and support show, hide, delete, and refresh-region actions. No real AI image provider is called.

Workspace support is an MVP in-memory/persisted product workspace inside the existing local state: users can create, switch, list, and delete canvases without changing the runtime kernel.
